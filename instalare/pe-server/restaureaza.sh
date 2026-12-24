#!/usr/bin/env bash
set -euo pipefail
# Restaurarea unei copii (docs/FISA-SERVER.md, cap. 6). Se face DOAR într-o bază goală și într-un folder de date
# gol — altfel refuză și spune de ce. După restaurare verifică numărul de rânduri pe fiecare tabel și sumele de
# control ale fișierelor, față de ce scrie în copie. Nu se pornește niciodată singură.
#   restaureaza.sh <copie>              în baza și în folderul de date ale aplicației (goale; aplicația oprită)
#   restaureaza.sh --de-proba <copie>   într-o bază și într-un folder de probă, făcute pentru asta și șterse la
#                                       sfârșit: dovada că o copie se poate restaura, fără a atinge datele adevărate
#   restaureaza.sh --pune-deoparte      pregătirea unei restaurări pe un server cu date: face întâi o copie, oprește
#                                       aplicația, copiază fișierele în alt volum și le verifică, redenumește baza
#                                       și face una goală; abia la sfârșit golește folderul de date. Dacă pică
#                                       înaintea golirii, pune serverul cum era. Ce e pus deoparte nu se șterge.
# <copie> e folderul unei copii din locul 1 sau arhiva (.tar) a uneia aduse de la birou, deja decriptată acolo.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

# „1 tabel”, „3 tabele”, „47 de tabele”
cate() {
  local n="$1" unul="$2" multe="$3"
  if [[ "$n" == "1" ]]; then
    printf '1 %s' "$unul"
  elif ((n % 100 >= 1 && n % 100 <= 19)); then
    printf '%s %s' "$n" "$multe"
  else
    printf '%s de %s' "$n" "$multe"
  fi
}

# Spune de ce NU se poate restaura (câte un motiv pe rând) și întoarce 1; fără motive, nu spune nimic și întoarce 0.
motive_de_refuz_restaurare() {
  local tabele="$1" fisiere="$2" refuz=0
  if [[ "$tabele" != "0" ]]; then
    printf 'baza are deja %s: restaurarea se face doar într-o bază goală\n' "$(cate "$tabele" tabel tabele)"
    refuz=1
  fi
  if [[ "$fisiere" != "0" ]]; then
    printf 'folderul de date are deja %s: restaurarea se face doar într-un folder gol\n' "$(cate "$fisiere" fișier fișiere)"
    refuz=1
  fi
  return "$refuz"
}

numara_tabelele() {
  local baza="$1"
  compunere exec -T baza psql -U "$(cere_setare BAZA_UTILIZATOR)" -d "$baza" -At -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
}

numara_fisierele() {
  local volum="$1"
  docker run --rm --network none -v "$volum:/date:ro" "$(imaginea_bazei)" bash -c "find /date -mindepth 1 | wc -l"
}

# folderul copiei: dat ca atare sau despachetat dintr-o arhivă adusă de la birou
folderul_copiei() {
  local copie="$1" aduse="$COPII/aduse" nume
  if [[ -d "$copie" ]]; then
    (cd "$copie" && pwd)
    return 0
  fi
  [[ -f "$copie" && "$copie" == *.tar ]] || opreste "nu găsesc copia: $copie (aștept folderul unei copii sau arhiva .tar a uneia)."
  nume="$(basename "$copie" .tar)"
  nume_de_copie_bun "$nume" || opreste "numele arhivei nu e al unei copii: $nume"
  (
    umask 077
    mkdir -p "$aduse"
  )
  [[ -d "$aduse/$nume" ]] || tar -xf "$copie" -C "$aduse"
  [[ -f "$aduse/$nume/sume.sha256" ]] || opreste "arhiva nu conține copia $nume."
  printf '%s' "$aduse/$nume"
}

restaureaza() {
  local copie="$1" baza="$2" volum="$3" utilizator tabele fisiere motive
  utilizator="$(cere_setare BAZA_UTILIZATOR)"

  spune "1. Verific copia (sumele de control)"
  (cd "$copie" && sha256sum --quiet -c sume.sha256) || opreste "copia e stricată: sumele de control nu se potrivesc."

  spune "2. Verific că baza și folderul de date sunt goale"
  tabele="$(numara_tabelele "$baza" | tr -d '\r\n ')"
  fisiere="$(numara_fisierele "$volum" | tr -d '\r\n ')"
  if ! motive="$(motive_de_refuz_restaurare "$tabele" "$fisiere")"; then
    printf '%s\n' "$motive" >&2
    opreste "nu restaurez peste date existente."
  fi

  spune "3. Restaurez baza"
  compunere exec -T baza pg_restore -U "$utilizator" -d "$baza" --no-owner --exit-on-error --single-transaction < "$copie/baza.dump"

  spune "4. Restaurez folderul de date"
  docker run --rm -i --network none -v "$volum:/date" "$(imaginea_bazei)" tar -C /date -xf - < "$copie/date.tar"

  spune "5. Verific numărul de rânduri pe fiecare tabel"
  diff <(randuri_pe_tabel "$baza") "$copie/randuri.txt" > /dev/null || opreste "numărul de rânduri nu se potrivește cu cel din copie."

  spune "6. Verific sumele de control ale fișierelor"
  diff <(sume_pe_fisiere "$volum") "$copie/date-fisiere.sha256" > /dev/null || opreste "fișierele din folderul de date nu se potrivesc cu cele din copie."

  spune "Restaurat și verificat: $(wc -l < "$copie/randuri.txt") tabele, $(wc -l < "$copie/date-fisiere.sha256") fișiere."
}

# restaurarea de probă: într-o bază și într-un volum făcute acum și șterse la sfârșit (doar cele făcute aici)
restaureaza_de_proba() {
  local copie="$1" utilizator baza_de_proba volum_de_proba cod=0
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  baza_de_proba="$(cere_setare BAZA_NUME)_restaurare_test"
  volum_de_proba="${PROIECT}_restaurare_test"
  [[ "$(compunere exec -T baza psql -U "$utilizator" -d postgres -At -c "SELECT count(*) FROM pg_database WHERE datname = '$baza_de_proba'" | tr -d '\r\n ')" == "0" ]] || opreste "baza de probă $baza_de_proba există deja: nu o ating."
  ! docker volume inspect "$volum_de_proba" > /dev/null 2>&1 || opreste "volumul de probă $volum_de_proba există deja: nu îl ating."
  compunere exec -T baza psql -U "$utilizator" -d postgres -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$baza_de_proba\""
  docker volume create "$volum_de_proba" > /dev/null
  (restaureaza "$copie" "$baza_de_proba" "$volum_de_proba") || cod=$?
  compunere exec -T baza psql -U "$utilizator" -d postgres -q -c "DROP DATABASE \"$baza_de_proba\""
  docker volume rm "$volum_de_proba" > /dev/null
  [[ "$cod" == "0" ]] || opreste "restaurarea de probă NU a reușit."
  spune "Restaurarea de probă a reușit; baza și folderul de probă au fost șterse."
}

# ---------------------------------------------------------------- pune deoparte (decizia 34)
# Pregătirea unei restaurări pe un server cu date: baza și fișierele de acum sunt puse DEOPARTE, ca restaurarea să
# aibă o bază goală și un folder de date gol. Ordinea: copia → oprirea aplicației → fișierele copiate în volumul
# alăturat și verificate (aceleași sume ca în volumul de date) → baza redenumită și cea goală făcută → abia la
# sfârșit, golirea volumului de date. Totul sau nimic: dacă pasul pică oriunde înaintea golirii, serverul rămâne cum
# era (se șterge doar volumul făcut aici, baza își ia numele înapoi, aplicația e repornită). Golirea e singurul lucru
# care nu se mai întoarce: e ultimul și vine doar după verificare. Ce e pus deoparte nu se șterge aici niciodată.
DEOPARTE_FAZA=""       # ce se făcea când a picat pasul
DEOPARTE_VOLUM=""      # volumul făcut de pas (singurul pe care îl șterge întoarcerea)
DEOPARTE_BAZA=""       # baza aplicației
DEOPARTE_BAZA_VECHE="" # numele sub care e pusă deoparte
DEOPARTE_REDENUMITA=0  # baza a fost redenumită
DEOPARTE_DE_REPORNIT=0 # aplicația mergea și a fost oprită de pas
DEOPARTE_GOLIRE=0      # a început golirea folderului de date: de aici nu se mai întoarce nimic
DEOPARTE_COPIE=""      # copia făcută la începutul pasului

in_postgres() {
  compunere exec -T baza psql -U "$(cere_setare BAZA_UTILIZATOR)" -d postgres -At -q -v ON_ERROR_STOP=1 -c "$1"
}

exista_baza() {
  [[ "$(in_postgres "SELECT count(*) FROM pg_database WHERE datname = '$1'" | tr -d '\r\n ')" != "0" ]]
}

# la ieșirea din pas: la un eșec, pune serverul cum era și spune ce n-a mers
intoarce_pusul_deoparte() {
  local cod=$? intors=1
  trap - EXIT
  [[ "$cod" != "0" ]] || exit 0
  set +e
  if [[ "$DEOPARTE_GOLIRE" == "1" ]]; then
    {
      printf 'Oprit: golirea folderului de date a picat la mijloc. De aici nu întorc nimic singur — și nimic nu s-a pierdut:\n'
      printf '   fișierele sunt întregi și verificate în volumul %s;\n' "$DEOPARTE_VOLUM"
      printf '   baza de dinainte e %s; baza %s e goală;\n' "$DEOPARTE_BAZA_VECHE" "$DEOPARTE_BAZA"
      printf '   copia făcută la început: %s;\n' "$DEOPARTE_COPIE"
      printf '   aplicația rămâne oprită. Peste un minut, încă o dată „restaureaza.sh --pune-deoparte”: pune deoparte și ce a rămas.\n'
    } >&2
    exit "$cod"
  fi
  printf 'Pasul a picat la: %s. Pun serverul cum era.\n' "$DEOPARTE_FAZA" >&2
  if [[ "$DEOPARTE_REDENUMITA" == "1" ]]; then
    if in_postgres "ALTER DATABASE \"$DEOPARTE_BAZA_VECHE\" RENAME TO \"$DEOPARTE_BAZA\""; then
      printf '   baza și-a luat numele înapoi: %s\n' "$DEOPARTE_BAZA" >&2
    else
      printf '   ATENȚIE: baza a rămas cu numele %s — nu am putut-o redenumi înapoi în %s.\n' "$DEOPARTE_BAZA_VECHE" "$DEOPARTE_BAZA" >&2
      intors=0
    fi
  fi
  if [[ -n "$DEOPARTE_VOLUM" ]]; then
    if docker volume rm "$DEOPARTE_VOLUM" > /dev/null; then
      printf '   volumul făcut de pas a fost șters: %s\n' "$DEOPARTE_VOLUM" >&2
    else
      printf '   ATENȚIE: volumul făcut de pas a rămas: %s (folderul de date e neatins).\n' "$DEOPARTE_VOLUM" >&2
      intors=0
    fi
  fi
  if [[ "$DEOPARTE_DE_REPORNIT" == "1" && "$intors" == "1" ]]; then
    if compunere start aplicatie > /dev/null; then
      printf '   aplicația a fost repornită.\n' >&2
    else
      printf '   ATENȚIE: aplicația nu a repornit — vezi „intretinere.sh reporneste aplicatie”.\n' >&2
      intors=0
    fi
  fi
  if [[ "$intors" == "1" ]]; then
    printf 'Serverul e cum era: baza și folderul de date sunt neatinse. Copia făcută la început rămâne: %s\n' "$DEOPARTE_COPIE" >&2
  else
    printf 'Serverul NU e întru totul cum era (rândurile cu ATENȚIE de mai sus). Folderul de date e neatins.\n' >&2
  fi
  exit "$cod"
}

pune_deoparte() {
  local baza stampila baza_veche volum_date volum_vechi sume_date sume_deoparte
  baza="$(cere_setare BAZA_NUME)"
  stampila="$(date +%Y%m%d_%H%M)"
  baza_veche="${baza}_deoparte_${stampila}"
  volum_date="${PROIECT}_date"
  volum_vechi="${PROIECT}_date_deoparte_${stampila}"

  # nu atinge ce există: numele poartă minutul, deci o a doua rulare în același minut e refuzată
  ! exista_baza "$baza_veche" || opreste "baza $baza_veche există deja: nu o ating. Încearcă din nou peste un minut."
  ! docker volume inspect "$volum_vechi" > /dev/null 2>&1 || opreste "volumul $volum_vechi există deja: nu îl ating. Încearcă din nou peste un minut."

  spune "1. O copie a datelor de acum, înainte de orice"
  "$AICI/copie.sh" actualizare
  DEOPARTE_COPIE="$(find "$COPII/actualizare" -mindepth 1 -maxdepth 1 -type d ! -name '*.in-lucru' | sort | tail -n 1)"
  [[ -n "$DEOPARTE_COPIE" ]] || opreste "nu găsesc copia abia făcută: nu merg mai departe."
  spune "   copia: $DEOPARTE_COPIE"

  DEOPARTE_BAZA="$baza"
  DEOPARTE_BAZA_VECHE="$baza_veche"
  trap intoarce_pusul_deoparte EXIT

  spune "2. Opresc aplicația"
  DEOPARTE_FAZA="oprirea aplicației"
  if [[ -n "$(compunere ps --quiet --status running aplicatie)" ]]; then DEOPARTE_DE_REPORNIT=1; fi
  compunere stop aplicatie

  spune "3. Copiez fișierele în volumul alăturat $volum_vechi și le verific"
  DEOPARTE_FAZA="copierea fișierelor în volumul alăturat"
  docker volume create "$volum_vechi" > /dev/null
  DEOPARTE_VOLUM="$volum_vechi"
  docker run --rm --network none -v "$volum_date:/din-date:ro" -v "$volum_vechi:/spre-deoparte" "$(imaginea_bazei)" bash -c "cp -a /din-date/. /spre-deoparte/"
  DEOPARTE_FAZA="verificarea fișierelor copiate"
  sume_date="$(sume_pe_fisiere "$volum_date")"
  sume_deoparte="$(sume_pe_fisiere "$volum_vechi")"
  [[ "$sume_date" == "$sume_deoparte" ]] || opreste "fișierele copiate nu sunt aceleași cu cele din folderul de date (sumele de control diferă)."
  [[ "$(numara_fisierele "$volum_date" | tr -d '\r\n ')" == "$(numara_fisierele "$volum_vechi" | tr -d '\r\n ')" ]] || opreste "în volumul alăturat nu a ajuns tot ce e în folderul de date (numărul de fișiere și foldere diferă)."

  spune "4. Pun deoparte baza: $baza devine $baza_veche, iar în locul ei fac una goală"
  DEOPARTE_FAZA="redenumirea bazei"
  in_postgres "ALTER DATABASE \"$baza\" RENAME TO \"$baza_veche\""
  DEOPARTE_REDENUMITA=1
  DEOPARTE_FAZA="facerea bazei goale"
  in_postgres "CREATE DATABASE \"$baza\""

  spune "5. Golesc folderul de date (copia lui din $volum_vechi a fost verificată)"
  DEOPARTE_FAZA="golirea folderului de date"
  DEOPARTE_GOLIRE=1
  docker run --rm --network none -v "$volum_date:/date" "$(imaginea_bazei)" bash -c "find /date -mindepth 1 -delete"
  trap - EXIT

  spune "Gata: baza și folderul de date sunt goale, aplicația e oprită. Urmează: restaureaza.sh <copie>."
  spune "Puse deoparte: baza $baza_veche și volumul $volum_vechi (rămân până hotărăște Ionuț altfel; stare.sh le arată)."
  spune "Copia făcută la începutul pasului: $DEOPARTE_COPIE"
  spune "   (pe ea o restaurezi dacă restaurarea copiei alese nu reușește)."
}

principal() {
  cere_root
  ca_operatie restaureaza "$@"
  umask 077
  if [[ "${1:-}" == "--pune-deoparte" ]]; then
    pune_deoparte
    return 0
  fi
  local de_proba=0 copie
  if [[ "${1:-}" == "--de-proba" ]]; then
    de_proba=1
    shift
  fi
  [[ -n "${1:-}" ]] || opreste "folosire: restaureaza.sh [--de-proba] <copie>"
  copie="$(folderul_copiei "$1")"
  if [[ "$de_proba" == "1" ]]; then
    restaureaza_de_proba "$copie"
    return 0
  fi
  # restaurarea adevărată: aplicația trebuie să fie oprită, ca să nu scrie nimeni în bază în timpul ei
  [[ -z "$(compunere ps --quiet --status running aplicatie)" ]] || opreste "aplicația merge: oprește-o întâi (README, „ce faci când” → restaurare)."
  restaureaza "$copie" "$(cere_setare BAZA_NUME)" "${PROIECT}_date"
  spune "Urmează: instaleaza-versiunea.sh <arhiva> (aplică migrările mai noi decât copia și pornește aplicația)."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
