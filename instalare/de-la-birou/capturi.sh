#!/usr/bin/env bash
set -euo pipefail
# Proba D: capturi pe adresa publică a serverului (docs/FISA-SERVER.md, cap. 5 și cap. 10, pct. 43–44) — pagina de
# intrare, lista ofertelor și oferta lungă de probă, la lat și la 390 px —, făcute de la birou, cu contul de
# măsurătoare (un cont de probă).
#   capturi.sh <folderul-capturilor>
# Se rulează din depozit. Parola contului e citită de pe server direct în mediul comenzii: nu se afișează, nu
# ajunge pe linia de comandă și nu se scrie în niciun fișier. Pagina „Server și copii” nu e aici: o vede doar
# Admin general, iar capturile ei le face Ionuț.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONT_DE_MASURATOARE="agent1@proba.local"

principal() {
  local folder="${1:-}" adresa
  [[ -n "$folder" ]] || opreste "folosire: capturi.sh <folderul-capturilor>"
  cere_legatura
  mkdir -p "$folder"
  folder="$(cd "$folder" && pwd)"
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
  [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
  export PROBA_PAROLA
  PROBA_PAROLA="$(pe_server "$UNELTE_SERVER/pe-server/proba-b.sh parola" | tr -d '\r\n')"
  [[ -n "$PROBA_PAROLA" ]] || opreste "serverul nu are parola contului de măsurătoare."
  local cod=0
  node "$AICI/../../server/scripts/verificari-browser/s35-adresa-publica.cjs" "https://$adresa" "$CONT_DE_MASURATOARE" "$folder" || cod=$?
  unset PROBA_PAROLA
  return "$cod"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
