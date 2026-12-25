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
JURNALE="$RADACINA/jurnale"          # jurnalele operațiilor (ce a spus fiecare și cum s-a încheiat), citibile doar de root
FISIER_SETARI="$SETARI/server.env"
FISIER_VERSIUNE="$SETARI/versiune.env"
FISIER_VERSIUNI_INSTALATE="$SETARI/versiuni-instalate.txt"
FISIER_VERSIUNI_NEPORNITE="$SETARI/versiuni-nepornite.txt"
CHEIE_COPII="$SETARI/cheie-copii.pub"
FISIER_DATE_REALE="$SETARI/date-reale" # semnul că serverul poartă date reale; îl scrie doar muta-datele.sh
MUTARE="$RADACINA/mutare"             # exportul și dovada aduse de la birou; citibil doar de root, golit la sfârșit
ORDONARE_IMPLICITA="und"              # ordonarea bazei, dacă setarea BAZA_ORDONARE lipsește (decizia 50 c)

PROIECT="ofertare"
COPII_DE_NOAPTE=7
COPII_DE_ACTUALIZARE=3
VERSIUNI_PASTRATE=3
RANDURI_DE_STARE=400
JURNALE_PASTRATE=40

# ---------------------------------------------------------------- vorbitul
spune() { printf '%s\n' "$*"; }
opreste() {
  printf 'Oprit: %s\n' "$*" >&2
  exit 1
}
cere_root() { [[ "$(id -u)" == "0" ]] || opreste "scriptul se rulează ca root, pe server."; }
acum_iso() { date +%Y-%m-%dT%H:%M:%S%:z; }

# ---------------------------------------------------------------- operațiile nu depind de legătură (decizia 44 a)
# Un script pornit de la birou scria direct în legătura SSH: dacă ea cădea la mijloc, scriptul murea la următorul
# rând scris — în mijlocul unei instalări sau al unei restaurări —, iar ce spusese se pierdea. De aceea orice
# script care schimbă starea serverului își începe „principal” cu „ca_operatie <nume> "$@"”:
#   - scriptul e pornit din nou, desprins de legătură (sesiune proprie, fără intrare, cu toată ieșirea într-un
#     jurnal de pe server) și merge până la capătul lui — sau până la oprirea lui curată — orice ar păți legătura;
#   - cel care l-a pornit doar urmărește jurnalul și iese cu codul operației; dacă legătura cade, moare doar el;
#   - jurnalul rămâne, cu felul în care s-a încheiat operația: îl arată „intretinere.sh ultima-operatie”.
# Un script chemat dintr-o operație (copia, din instalare) nu își face jurnal aparte: scrie în al ei.
# În jurnal nu ajunge nicio parolă: scripturile nu afișează secrete (cele două parole de probă se dau în afara
# operației — proba-b.sh și date-de-proba.sh).
#
# O SINGURĂ OPERAȚIE ODATĂ (decizia 50 b): cât merge o operație, alta nu pornește — o instalare peste o restaurare
# sau o copie peste o mutare ar lucra pe aceeași bază și pe același folder de date. Cea de-a doua e refuzată și i
# se spune cum se urmărește cea în lucru. Un script care poate aștepta (copia de noapte) își pune înainte
# ASTEAPTA_OPERATIA (secunde); dacă are ceva de lăsat în urmă la refuz, își definește „la_operatie_refuzata”.
ASTEAPTA_OPERATIA=0

# numele jurnalului operației care merge acum, dacă merge vreuna
operatia_in_lucru() {
  local fisier pid
  [[ -d "$JURNALE" ]] || return 1
  for fisier in "$JURNALE"/*.jurnal.pid; do
    [[ -s "$fisier" ]] || continue
    pid="$(tr -d '\r\n ' < "$fisier")"
    [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2> /dev/null || continue
    # numărul poate fi, după o repornire a serverului, al altui program: operația e a acestui jurnal doar dacă
    # programul îl poartă în mediul lui (pe Linux se vede; unde nu se poate vedea, ajunge că programul merge)
    if [[ -r "/proc/$pid/environ" ]] && ! tr '\0' '\n' < "/proc/$pid/environ" 2> /dev/null | grep -q -x -F "OFERTARE_OPERATIE=${fisier%.pid}"; then continue; fi
    basename "$fisier" .pid
    return 0
  done
  return 1
}

refuza_operatia() {
  local in_lucru="$1" nume
  nume="$(basename "$in_lucru" .jurnal)"
  if declare -F la_operatie_refuzata > /dev/null; then la_operatie_refuzata "$nume"; fi
  opreste "o altă operație e în lucru („${nume:18}”, pornită la ${nume:0:17}). O urmărești cu: intretinere.sh ultima-operatie. Încearcă din nou după ce se încheie."
}

ca_operatie() {
  local nume="$1"
  shift
  if [[ -n "${OFERTARE_OPERATIE:-}" ]]; then return 0; fi
  cere_root
  [[ "$nume" =~ ^[a-z0-9-]+$ ]] || opreste "nume de operație neașteptat: $nume"
  mkdir -p "$JURNALE"
  chmod 700 "$JURNALE"
  local jurnal desprins=() vechi in_lucru asteptat=0 zavor="$JURNALE/.porneste" i
  # cât merge altă operație: se așteaptă cel mult ASTEAPTA_OPERATIA secunde, apoi se refuză
  while in_lucru="$(operatia_in_lucru)"; do
    ((asteptat < ASTEAPTA_OPERATIA)) || refuza_operatia "$in_lucru"
    if ((asteptat == 0)); then spune "O altă operație e în lucru (${in_lucru%.jurnal}): aștept cel mult $ASTEAPTA_OPERATIA secunde să se încheie."; fi
    sleep 5
    asteptat=$((asteptat + 5))
  done
  # două porniri în aceeași clipă: doar una trece (facerea unui folder e o singură mișcare); un zăvor rămas de la
  # o pornire întreruptă — o pornire ține câteva secunde — e dat la o parte după un minut
  if ! mkdir "$zavor" 2> /dev/null; then
    [[ -n "$(find "$zavor" -maxdepth 0 -mmin +1 2> /dev/null)" ]] || opreste "o altă operație pornește chiar acum: încearcă din nou peste câteva secunde."
    rmdir "$zavor" 2> /dev/null || true
    mkdir "$zavor" 2> /dev/null || opreste "o altă operație pornește chiar acum: încearcă din nou peste câteva secunde."
  fi
  if in_lucru="$(operatia_in_lucru)"; then
    rmdir "$zavor" 2> /dev/null || true
    refuza_operatia "$in_lucru"
  fi
  jurnal="$JURNALE/$(date +%Y-%m-%d_%H%M%S)_${nume}.jurnal"
  if [[ -e "$jurnal" ]]; then
    rmdir "$zavor" 2> /dev/null || true
    opreste "o operație „$nume” a pornit chiar în această secundă: încearcă din nou."
  fi
  # se păstrează doar ultimele jurnale (cu acesta)
  while IFS= read -r vechi; do
    [[ -n "$vechi" ]] || continue
    rm -f "$JURNALE/$vechi" "$JURNALE/$vechi.pid"
  done < <(find "$JURNALE" -maxdepth 1 -type f -name '*.jurnal' -printf '%f\n' | de_sters_peste "$((JURNALE_PASTRATE - 1))")
  (umask 077 && printf '=== operatia %s · inceputa la %s\n' "$nume" "$(acum_iso)" > "$jurnal")
  # „setsid” îi dă operației sesiunea ei (pe server există mereu; în bash-ul venit cu Git, la teste, lipsește)
  if command -v setsid > /dev/null 2>&1; then desprins=(setsid); fi
  # shellcheck disable=SC2016
  OFERTARE_OPERATIE="$jurnal" nohup "${desprins[@]}" "$BASH" -c '
    jurnal="$1"
    shift
    printf "%s\n" "$$" > "$jurnal.pid"
    cod=0
    "$@" || cod=$?
    rm -f "$jurnal.pid"
    printf "=== incheiat: %s · cod %s\n" "$(date +%Y-%m-%dT%H:%M:%S%:z)" "$cod"
  ' operatie "$jurnal" "$BASH" "$0" "$@" >> "$jurnal" 2>&1 < /dev/null &
  # zăvorul pornirii se ridică abia după ce operația și-a scris numărul (de atunci o vede „operatia_in_lucru”)
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    if [[ -s "$jurnal.pid" ]] || grep -q '^=== incheiat: ' "$jurnal"; then break; fi
    sleep 0.5
  done
  rmdir "$zavor" 2> /dev/null || true
  local cod=0
  urmareste_jurnalul "$jurnal" || cod=$?
  exit "$cod"
}

# Arată un jurnal pe măsură ce se scrie, până la rândul lui de sfârșit, și întoarce codul operației. Se sprijină
# doar pe fișier: merge și pentru o operație pornită de altcineva sau rămasă fără legătură.
urmareste_jurnalul() {
  local jurnal="$1" vazute=0 total cod pid fara_pid=0
  while :; do
    total="$(wc -l < "$jurnal")"
    if ((total > vazute)); then
      # dacă nu mai are cui scrie (legătura a căzut), cel care urmărește se oprește; operația merge mai departe
      sed -n "$((vazute + 1)),${total}p" "$jurnal" || return 141
      vazute="$total"
    fi
    cod="$(sed -n 's/^=== incheiat: .* · cod \([0-9][0-9]*\)$/\1/p' "$jurnal" | tail -n 1)"
    if [[ -n "$cod" ]]; then
      if (("$(wc -l < "$jurnal")" > vazute)); then continue; fi
      return "$cod"
    fi
    # fără rând de sfârșit: operația mai merge? (la început, până își scrie numărul, se așteaptă câteva secunde)
    if [[ -s "$jurnal.pid" ]]; then
      pid="$(tr -d '\r\n ' < "$jurnal.pid")"
      if ! kill -0 "$pid" 2> /dev/null; then
        sleep 1
        if grep -q '^=== incheiat: ' "$jurnal"; then continue; fi
        printf 'Operația a fost întreruptă: jurnalul ei nu are rând de sfârșit, iar ea nu mai merge.\n' >&2
        return 1
      fi
    else
      fara_pid=$((fara_pid + 1))
      if ((fara_pid > 10)); then
        if grep -q '^=== incheiat: ' "$jurnal"; then continue; fi
        printf 'Operația a fost întreruptă: jurnalul ei nu are rând de sfârșit, iar ea nu mai merge.\n' >&2
        return 1
      fi
    fi
    sleep 1
  done
}

# numele ultimelor jurnale, cel mai nou la urmă
jurnalele() {
  [[ -d "$JURNALE" ]] || return 0
  find "$JURNALE" -maxdepth 1 -type f -name '*.jurnal' -printf '%f\n' | sort | tail -n "${1:-10}"
}

# cum s-a încheiat operația unui jurnal, într-un rând
starea_operatiei() {
  local jurnal="$1" nume cod pid
  nume="$(basename "$jurnal" .jurnal)"
  cod="$(sed -n 's/^=== incheiat: .* · cod \([0-9][0-9]*\)$/\1/p' "$jurnal" | tail -n 1)"
  if [[ "$cod" == "0" ]]; then
    printf '%s %s — încheiată cu bine' "${nume:0:17}" "${nume:18}"
  elif [[ -n "$cod" ]]; then
    printf '%s %s — oprită cu eroare (cod %s)' "${nume:0:17}" "${nume:18}" "$cod"
  else
    pid=""
    if [[ -s "$jurnal.pid" ]]; then pid="$(tr -d '\r\n ' < "$jurnal.pid")"; fi
    if [[ -n "$pid" ]] && kill -0 "$pid" 2> /dev/null; then
      printf '%s %s — în lucru' "${nume:0:17}" "${nume:18}"
    else
      printf '%s %s — întreruptă (fără rând de sfârșit)' "${nume:0:17}" "${nume:18}"
    fi
  fi
}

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
# Construirea unei imagini. Tot ce spune docker se ține într-un fișier trecător: la reușită nu se arată nimic; la
# eșec se arată sfârșitul lui — altfel se vede doar că a picat, nu și de ce (S35, oprirea 2). În construire nu intră
# niciun secret: contextul e folderul versiunii, iar setările serverului nu ajung la ea.
construieste() {
  local jurnal cod=0
  jurnal="$(mktemp)"
  docker build --progress=plain "$@" > "$jurnal" 2>&1 || cod=$?
  if [[ "$cod" != "0" ]]; then
    spune "   Construirea imaginii a picat. Ultimele rânduri spuse de docker:"
    tail -n 80 "$jurnal" | sed 's/^/   | /'
  fi
  rm -f "$jurnal"
  return "$cod"
}

construieste_imaginea_de_teste() {
  local eticheta folder
  eticheta="$(versiunea_curenta)"
  folder="$(readlink -f "$CURENTA")"
  if docker image inspect "ofertare-teste:$eticheta" > /dev/null 2>&1; then return 0; fi
  spune "Construiesc imaginea de teste (o singură dată pe versiune)."
  construieste --file "$folder/instalare/Dockerfile" --target teste --tag "ofertare-teste:$eticheta" "$folder"
}

# versiunile exacte ale programelor din imaginile care merg (compunerea cere versiuni fixate; aici se vede ce merge de fapt)
versiunile_imaginilor() {
  printf 'baza:             %s\n' "$(compunere exec -T baza postgres --version 2> /dev/null | tr -d '\r' | head -n 1 || true)"
  printf 'proxy:            %s\n' "$(compunere exec -T proxy caddy version 2> /dev/null | tr -d '\r' | head -n 1 || true)"
  printf 'aplicația (Node): %s\n' "$(compunere exec -T aplicatie node --version 2> /dev/null | tr -d '\r' | head -n 1 || true)"
}

# imaginea bazei, numită o singură dată: în compunere
imaginea_bazei() {
  local rand
  rand="$(grep -m1 -E '^\s+image: postgres:' "$CURENTA/instalare/compose.yml")" || opreste "nu găsesc imaginea bazei în compunere."
  printf '%s' "${rand##*image: }"
}

# ---------------------------------------------------------------- ordonarea bazei (decizia 50 c)
# Ordonarea (alfabetul listelor) e o SETARE A SERVERULUI — BAZA_ORDONARE, o ordonare ICU; în lipsa ei, „und” (cea
# generală, fără regulile unei limbi). Se scrie explicit la facerea ORICĂREI baze goale: la prima instalare
# (compunerea o dă lui initdb), la „restaureaza.sh --pune-deoparte”, la restaurarea de probă, la baza de test. Așa
# ordonarea bazei în care intră datele reale se poate hotărî după listele comparate la S35, fără reinstalarea
# serverului: se schimbă setarea (intretinere.sh ordonarea <valoare>), iar baza goală făcută apoi o poartă.
# O bază care există își păstrează ordonarea cu care a fost făcută.
ordonare_buna() { [[ "$1" =~ ^[A-Za-z]{2,8}([-_][A-Za-z0-9]{1,8})*$ ]]; }

ordonarea_bazei() {
  local ordonare
  ordonare="$(setare BAZA_ORDONARE || true)"
  [[ -n "$ordonare" ]] || ordonare="$ORDONARE_IMPLICITA"
  ordonare_buna "$ordonare" || opreste "setarea BAZA_ORDONARE nu arată a ordonare ICU (de pildă: und, ro, en-US)."
  printf '%s' "$ordonare"
}

# o bază goală, cu ordonarea din setare scrisă explicit (nu moștenită de la baza-tipar)
fa_baza_goala() {
  local nume="$1" utilizator ordonare
  [[ "$nume" =~ ^[A-Za-z0-9_]+$ ]] || opreste "nume de bază neașteptat: $nume"
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  ordonare="$(ordonarea_bazei)"
  compunere exec -T baza psql -U "$utilizator" -d postgres -q -v ON_ERROR_STOP=1 \
    -c "CREATE DATABASE \"$nume\" TEMPLATE template0 ENCODING 'UTF8' LOCALE_PROVIDER icu ICU_LOCALE '$ordonare'"
}

# ordonarea cu care a fost făcută o bază care există
ordonarea_unei_baze() {
  local nume="$1" utilizator
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  compunere exec -T baza psql -U "$utilizator" -d postgres -At \
    -c "SELECT CASE d.datlocprovider WHEN 'i' THEN 'icu: ' || coalesce(to_jsonb(d) ->> 'datlocale', to_jsonb(d) ->> 'daticulocale') ELSE 'libc: ' || d.datcollate END FROM pg_database d WHERE d.datname = '$nume'" | tr -d '\r'
}

# ---------------------------------------------------------------- felul datelor (planul S36, punctul 6)
# Serverul poartă date de probă până la mutare. La mutarea reușită, muta-datele.sh scrie semnul „date reale” (un
# fișier în folderul de setări, citibil doar de root, cu data mutării). De atunci: datele de probă și măsurătoarea
# B sunt refuzate, iar de la birou pleacă spre server doar ce e pe GitHub (trimite-versiunea.sh).
felul_datelor() { if [[ -s "$FISIER_DATE_REALE" ]]; then printf 'reale'; else printf 'de-proba'; fi; }

refuza_pe_date_reale() {
  [[ "$(felul_datelor)" != "reale" ]] || opreste "serverul poartă date reale (mutate la $(setare MUTATE_LA "$FISIER_DATE_REALE" || printf '?')): $1 nu se rulează aici."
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
