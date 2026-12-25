#!/usr/bin/env bash
set -euo pipefail
# Repetiția mutării, cu date de probă (planul S36, punctul 3): pașii de la birou care au nevoie de contul de
# măsurătoare sau de baza de test a repetiției. Se rulează din depozit.
#   repetitia.sh birou-fa <export.zip> <urme>    R2: instanța de test de la birou (portul 4010), documentele făcute
#                                                prin aplicație, exportul de probă — în folderul mutării
#   repetitia.sh trimite <export.zip>            R4: trimite-exportul.sh --repetitie, cu baza de test a repetiției
#   repetitia.sh server <urme>                   R5: fișierele făcute la birou se descarcă de pe server; fișiere noi
#   repetitia.sh dovada <export.zip>             54.3, în repetiție: ingheata.sh dovada --repetitie (fără înghețare)
#   repetitia.sh birou-sterge                    șterge schema și folderul de test ale repetiției
# Parola contului de măsurătoare e citită de pe server direct în mediul comenzii: nu se afișează, nu ajunge pe linia
# de comandă și nu se scrie în niciun fișier. Adresa bazei de test nu se afișează. Baza de lucru nu e atinsă, iar
# instanța de lucru (4000 / 5173) nu e oprită și nu e pornită.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

SCHEMA="test_proba_mutare"
FOLDER_DATE_REPETITIE="data-test/proba-mutare"

parola_de_masuratoare() {
  export PROBA_PAROLA
  PROBA_PAROLA="$(pe_server "$UNELTE_SERVER/pe-server/proba-b.sh parola" | tr -d '\r\n')"
  [[ -n "$PROBA_PAROLA" ]] || opreste "serverul nu are parola contului de măsurătoare."
}

# baza de test a repetiției, în mediul comenzii: aceeași bază ca a suitei de teste, schema repetiției
baza_repetitiei() {
  local adresa
  adresa="$(din_env DATABASE_URL_TEST server/.env)" || opreste "nu găsesc adresa bazei de test (server/.env)."
  export MUTARE_BAZA_URL="${adresa%%\?*}?schema=$SCHEMA"
  export MUTARE_DATE_DIR="$FOLDER_DATE_REPETITIE"
}

principal() {
  local depozit
  depozit="$(git rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."
  cd "$depozit"
  case "${1:-}" in
    birou-fa)
      [[ -n "${2:-}" && -n "${3:-}" ]] || opreste "folosire: repetitia.sh birou-fa <export.zip> <urme>"
      local mutare nume
      mutare="$(folderul_mutarii)"
      nume="$(basename "$2")"
      [[ "$nume" =~ ^[A-Za-z0-9._-]+\.zip$ ]] || opreste "numele exportului are semne neașteptate (litere, cifre, punct, liniuță; .zip)."
      [[ "$(cd "$(dirname "$2")" && pwd -P)" == "$(cd "$mutare" && pwd -P)" ]] || opreste "exportul repetiției se face în folderul mutării (în folderul de copii, „mutare”)."
      local urme
      mkdir -p "$3"
      urme="$(cd "$3" && pwd -P)"
      cere_legatura
      parola_de_masuratoare
      (cd server && node scripts/mutare/repetitia.mjs birou-fa --export "$(pentru_node "$mutare/$nume")" --urme "$(pentru_node "$urme")")
      unset PROBA_PAROLA
      ;;
    trimite)
      [[ -n "${2:-}" ]] || opreste "folosire: repetitia.sh trimite <export.zip>"
      baza_repetitiei
      "$AICI/trimite-exportul.sh" "$2" --repetitie
      ;;
    dovada)
      [[ -n "${2:-}" ]] || opreste "folosire: repetitia.sh dovada <export.zip>"
      baza_repetitiei
      "$AICI/ingheata.sh" dovada "$2" --repetitie
      ;;
    server)
      [[ -n "${2:-}" && -d "${2:-}" ]] || opreste "folosire: repetitia.sh server <urme>"
      local adresa urme
      urme="$(cd "$2" && pwd -P)"
      adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
      [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
      parola_de_masuratoare
      (cd server && node scripts/mutare/repetitia.mjs server --adresa "https://$adresa" --urme "$(pentru_node "$urme")")
      unset PROBA_PAROLA
      ;;
    birou-sterge)
      (cd server && node scripts/mutare/repetitia.mjs birou-sterge)
      ;;
    *) opreste "folosire: repetitia.sh birou-fa <export.zip> <urme> | trimite <export.zip> | server <urme> | dovada <export.zip> | birou-sterge" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
