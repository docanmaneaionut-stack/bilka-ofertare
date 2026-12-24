#!/usr/bin/env bash
set -euo pipefail
# Partea comună a scripturilor de pe server (docs/FISA-SERVER.md): locurile, citirea setărilor fără a le afișa,
# compunerea, fișierele de stare ale copiilor, regulile de păstrare, criptarea.
# Se încarcă cu „source” din celelalte scripturi; rulat singur nu face nimic.

# ---------------------------------------------------------------- locurile de pe server
# Totul stă sub un singur folder, în afara folderului versiunii (hotărârea 5): o actualizare nu atinge datele.
RADACINA="${OFERTARE_RADACINA:-/srv/ofertare}"
VERSIUNI="$RADACINA/versiuni"        # câte un folder pe versiune (arhiva despachetată)
CURENTA="$RADACINA/curenta"          # legătură spre versiunea care merge
ARHIVE="$RADACINA/arhive"            # arhivele primite de la birou
UNELTE="$RADACINA/unelte"            # folderul instalare/ al ultimei arhive primite (cale fixă pentru scripturi)
SETARI="$RADACINA/setari"            # fișierul de setări (secretele), citibil doar de root
COPII="$RADACINA/copii"              # locul 1 al copiilor, citibil doar de root
STARE="$RADACINA/stare"              # fișierele de stare ale copiilor, citite de pagina „Server și copii”
PROBA="$RADACINA/proba"              # valorile brute ale probei
FISIER_SETARI="$SETARI/server.env"
FISIER_VERSIUNE="$SETARI/versiune.env"
FISIER_VERSIUNI_INSTALATE="$SETARI/versiuni-instalate.txt"
CHEIE_COPII="$SETARI/cheie-copii.pub"

PROIECT="ofertare"
COPII_DE_NOAPTE=7
COPII_DE_ACTUALIZARE=3
VERSIUNI_PASTRATE=3
RANDURI_DE_STARE=400

# ---------------------------------------------------------------- vorbitul
spune() { printf '%s\n' "$*"; }
opreste() {
  printf 'Oprit: %s\n' "$*" >&2
  exit 1
}
cere_root() { [[ "$(id -u)" == "0" ]] || opreste "scriptul se rulează ca root, pe server."; }
acum_iso() { date +%Y-%m-%dT%H:%M:%S%:z; }

# ---------------------------------------------------------------- setările
# Fișierul de setări e citit ca text, rând cu rând: nu e încărcat ca script și nu e afișat niciodată.
setare() {
  local nume="$1" fisier="${2:-$FISIER_SETARI}" rand
  [[ -f "$fisier" ]] || return 1
  rand="$(grep -m1 -E "^${nume}=" "$fisier")" || return 1
  printf '%s' "${rand#*=}"
}

are_setare() {
  local valoare
  valoare="$(setare "$1" "${2:-$FISIER_SETARI}")" || return 1
  [[ -n "$valoare" ]]
}

cere_setare() {
  are_setare "$1" || opreste "lipsește setarea $1 din fișierul de setări al serverului (instalare/server.env.exemplu spune ce e)."
  setare "$1"
}

# adaugă o setare doar dacă nu există: o valoare deja pusă (un secret născut la prima rulare) nu se schimbă
pune_setare_daca_lipseste() {
  local nume="$1" valoare="$2"
  (
    umask 077
    mkdir -p "$SETARI"
    touch "$FISIER_SETARI"
  )
  chmod 700 "$SETARI"
  chmod 600 "$FISIER_SETARI"
  if grep -q -E "^${nume}=" "$FISIER_SETARI"; then return 0; fi
  printf '%s=%s\n' "$nume" "$valoare" >> "$FISIER_SETARI"
}

# ---------------------------------------------------------------- versiunea și compunerea
versiunea_curenta() {
  if [[ -f "$FISIER_VERSIUNE" ]] && are_setare ETICHETA "$FISIER_VERSIUNE"; then
    setare ETICHETA "$FISIER_VERSIUNE"
  else
    printf 'fara-versiune'
  fi
}

# compunerea versiunii care merge; setările vin din cele două fișiere, nu din linia de comandă.
# Se dă calea adevărată a versiunii (nu legătura „curenta”): la o versiune nouă proxy-ul își ia fișierul nou.
compunere() {
  [[ -f "$CURENTA/instalare/compose.yml" ]] || opreste "nu e instalată nicio versiune (lipsește $CURENTA)."
  local folder
  folder="$(readlink -f "$CURENTA")"
  RADACINA_SERVER="$RADACINA" docker compose -p "$PROIECT" -f "$folder/instalare/compose.yml" --env-file "$FISIER_SETARI" --env-file "$FISIER_VERSIUNE" "$@"
}

# ce răspunde aplicația la /api/sanatate, întrebată din containerul ei (fără proxy și fără internet)
sanatate_din_interior() {
  compunere exec -T aplicatie node -e "fetch('http://127.0.0.1:4000/api/sanatate').then(async (r) => { console.log(await r.text()); process.exit(r.ok ? 0 : 1); }).catch(() => process.exit(1))"
}

# imaginea de teste a versiunii care merge (ținta „teste” din Dockerfile): se construiește doar când e cerută
construieste_imaginea_de_teste() {
  local eticheta folder
  eticheta="$(versiunea_curenta)"
  folder="$(readlink -f "$CURENTA")"
  if docker image inspect "ofertare-teste:$eticheta" > /dev/null 2>&1; then return 0; fi
  spune "Construiesc imaginea de teste (o singură dată pe versiune)."
  docker build --quiet --file "$folder/instalare/Dockerfile" --target teste --tag "ofertare-teste:$eticheta" "$folder" > /dev/null
}

# imaginea bazei, numită o singură dată: în compunere
imaginea_bazei() {
  local rand
  rand="$(grep -m1 -E '^\s+image: postgres:' "$CURENTA/instalare/compose.yml")" || opreste "nu găsesc imaginea bazei în compunere."
  printf '%s' "${rand##*image: }"
}

# ---------------------------------------------------------------- ce se numără la o copie și la o restaurare
# numărul de rânduri al fiecărui tabel al aplicației, câte un rând „tabel;număr”, în ordine alfabetică
randuri_pe_tabel() {
  local baza="$1" utilizator
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  compunere exec -T baza psql -U "$utilizator" -d "$baza" -At -F ';' -v ON_ERROR_STOP=1 -c "
    SELECT table_name, (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
    FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
}

# sumele de control ale fișierelor dintr-un volum de date, în ordine alfabetică
sume_pe_fisiere() {
  local volum="$1"
  docker run --rm --network none -v "$volum:/date:ro" "$(imaginea_bazei)" \
    bash -c "cd /date && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum"
}

# ---------------------------------------------------------------- ce e pus deoparte; repornirea cerută de sistem
# Bazele și volumele puse deoparte de „restaureaza.sh --pune-deoparte”, câte una pe rând. Rămân pe disc până
# hotărăște Ionuț altfel: stare.sh le arată, ca să nu fie uitate. Script care să le șteargă nu există.
puse_deoparte() {
  local utilizator volum loc marime
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  compunere exec -T baza psql -U "$utilizator" -d postgres -At -c "SELECT datname || ';' || pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE '%\\_deoparte\\_%' ORDER BY datname" \
    | tr -d '\r' | awk -F ';' 'NF == 2 { printf "baza %s (%s)\n", $1, $2 }'
  while IFS= read -r volum; do
    [[ -n "$volum" ]] || continue
    loc="$(docker volume inspect --format '{{.Mountpoint}}' "$volum" 2> /dev/null || true)"
    marime=""
    if [[ -n "$loc" && -d "$loc" ]]; then marime="$(du -sh "$loc" 2> /dev/null | cut -f1 || true)"; fi
    printf 'volumul %s%s\n' "$volum" "${marime:+ ($marime)}"
  done < <(docker volume ls --quiet --filter "name=${PROIECT}_date_deoparte_")
}

# După o actualizare a nucleului, sistemul lasă un semn că cere repornire (Ubuntu: /var/run/reboot-required).
SEMN_REPORNIRE="${OFERTARE_SEMN_REPORNIRE:-/var/run/reboot-required}"
sistemul_cere_repornire() { [[ -f "$SEMN_REPORNIRE" ]]; }

# ---------------------------------------------------------------- fișierele de stare ale copiilor
# Câte un fișier pe loc (loc1.stare — pe server, loc2.stare — calculatorul din birou, loc3.stare — al treilea loc),
# un rând pe copie: <când, ISO cu fus>;<reusita|esuata>;<octeți>. Regulile (decizia 25): rândul „reusita” se scrie
# abia după ce copia e întreagă și verificată; fișierul se scrie dintr-o mișcare (fișier alăturat, apoi redenumire),
# ca pagina să nu citească un rând pe jumătate; se păstrează doar ultimele RANDURI_DE_STARE rânduri.
scrie_stare() {
  local loc="$1" fel="$2" octeti="$3" cand="${4:-}"
  [[ "$loc" =~ ^[123]$ ]] || opreste "loc de copii necunoscut: $loc"
  [[ "$fel" == "reusita" || "$fel" == "esuata" ]] || opreste "fel de rând necunoscut: $fel"
  [[ "$octeti" =~ ^[0-9]+$ ]] || opreste "mărimea copiei nu e un număr: $octeti"
  [[ -n "$cand" ]] || cand="$(acum_iso)"
  local fisier="$STARE/loc${loc}.stare"
  local alaturat="$fisier.nou.$$"
  mkdir -p "$STARE"
  {
    if [[ -f "$fisier" ]]; then tail -n "$((RANDURI_DE_STARE - 1))" "$fisier"; fi
    printf '%s;%s;%s\n' "$cand" "$fel" "$octeti"
  } > "$alaturat"
  chmod 644 "$alaturat"
  mv -f "$alaturat" "$fisier"
}

# ---------------------------------------------------------------- regulile de păstrare
# Numele copiilor și ale versiunilor încep cu data, deci ordinea alfabetică e ordinea în timp.
# Primește nume (unul pe rând) și le dă pe cele de șters: tot ce e mai vechi decât ultimele <câte>.
de_sters_peste() {
  local cate="$1"
  sort | head -n "-${cate}"
}

# Primește etichetele versiunilor instalate, în ordinea instalării (cea mai veche prima; una poate apărea de mai
# multe ori) și le dă pe cele care nu sunt printre ultimele VERSIUNI_PASTRATE diferite.
versiuni_de_sters() {
  awk -v pastrate="$VERSIUNI_PASTRATE" '
    NF { linie[++n] = $0 }
    END {
      for (i = n; i >= 1 && gasite < pastrate; i--) if (!(linie[i] in tin)) { tin[linie[i]] = 1; gasite++ }
      for (i = 1; i <= n; i++) if (!(linie[i] in tin) && !(linie[i] in spus)) { spus[linie[i]] = 1; print linie[i] }
    }'
}

# ---------------------------------------------------------------- numele
nume_de_copie_bun() { [[ "$1" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{4}_(noapte|actualizare)_[A-Za-z0-9-]+(\.tar\.gpg)?$ ]]; }

# ---------------------------------------------------------------- criptarea
# Criptează ce primește la intrare cu cheia publică dată, în fișierul dat. Inelul de chei e unul trecător, șters
# după: nu se folosește inelul contului și nu se pune nicio întrebare (decizia 5). Decriptarea se poate face doar
# cu perechea privată, care stă pe calculatorul din birou.
cripteaza() {
  local cheie="$1" iesire="$2" inel cod=0
  [[ -f "$cheie" ]] || opreste "lipsește cheia publică a copiilor."
  inel="$(mktemp -d)"
  chmod 700 "$inel"
  gpg --homedir "$inel" --batch --yes --quiet --no-tty --trust-model always --recipient-file "$cheie" --encrypt --output "$iesire" || cod=$?
  gpgconf --homedir "$inel" --kill gpg-agent > /dev/null 2>&1 || true
  rm -rf "$inel"
  return "$cod"
}
