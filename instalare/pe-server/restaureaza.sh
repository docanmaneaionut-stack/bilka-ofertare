#!/usr/bin/env bash
set -euo pipefail
# Restaurarea unei copii (docs/FISA-SERVER.md, cap. 6). Se face DOAR într-o bază goală și într-un folder de date
# gol — altfel refuză și spune de ce. După restaurare verifică numărul de rânduri pe fiecare tabel și sumele de
# control ale fișierelor, față de ce scrie în copie. Nu se pornește niciodată singură.
#   restaureaza.sh <copie>              în baza și în folderul de date ale aplicației (goale; aplicația oprită)
#   restaureaza.sh --de-proba <copie>   într-o bază și într-un folder de probă, făcute pentru asta și șterse la
#                                       sfârșit: dovada că o copie se poate restaura, fără a atinge datele adevărate
#   restaureaza.sh --pune-deoparte      pregătirea unei restaurări pe un server cu date: face întâi o copie, oprește
#                                       aplicația, apoi pune DEOPARTE baza și fișierele de acum (baza e redenumită,
#                                       fișierele sunt mutate în alt volum). Nu șterge nimic.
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

# Pune deoparte datele de acum, ca restaurarea să aibă o bază goală și un folder de date gol. Nimic nu se șterge:
# baza își schimbă numele, fișierele se mută într-un volum alăturat. Ștergerea lor, mai târziu, e o hotărâre aparte.
pune_deoparte() {
  local utilizator baza stampila baza_veche volum_vechi
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  baza="$(cere_setare BAZA_NUME)"
  stampila="$(date +%Y%m%d_%H%M)"
  baza_veche="${baza}_deoparte_${stampila}"
  volum_vechi="${PROIECT}_date_deoparte_${stampila}"
  spune "1. O copie a datelor de acum, înainte de orice"
  "$AICI/copie.sh" actualizare
  spune "2. Opresc aplicația"
  compunere stop aplicatie
  spune "3. Pun deoparte baza: $baza devine $baza_veche"
  compunere exec -T baza psql -U "$utilizator" -d postgres -q -v ON_ERROR_STOP=1 -c "ALTER DATABASE \"$baza\" RENAME TO \"$baza_veche\"" -c "CREATE DATABASE \"$baza\""
  spune "4. Pun deoparte fișierele: în volumul $volum_vechi"
  docker volume create "$volum_vechi" > /dev/null
  docker run --rm --network none -v "${PROIECT}_date:/din" -v "$volum_vechi:/in" "$(imaginea_bazei)" bash -c "cp -a /din/. /in/ && find /din -mindepth 1 -delete"
  spune "Gata: baza și folderul de date sunt goale. Urmează: restaureaza.sh <copie>."
  spune "Datele puse deoparte: baza $baza_veche și volumul $volum_vechi (rămân până hotărăște Ionuț altfel)."
}

principal() {
  cere_root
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
