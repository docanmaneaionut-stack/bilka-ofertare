#!/usr/bin/env bash
set -euo pipefail
# Proba B, măsurată de la birou (docs/FISA-SERVER.md, cap. 7 și cap. 10, pct. 27): scriptul de măsurare (M1) rulat
# pe calculatorul din birou, spre aplicația de pe server, prin internet.
#   masoara-b.sh <fișier-de-ieșire.json>
# Se rulează din depozit. Parola contului de măsurătoare e citită de pe server prin SSH direct în mediul comenzii:
# nu se afișează, nu ajunge pe linia de comandă și nu se scrie în niciun fișier.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONT_DE_MASURATOARE="agent1@proba.local"
ETICHETA_MASURATORII="server-de-la-birou"

principal() {
  local iesire="${1:-}" adresa
  [[ -n "$iesire" ]] || opreste "folosire: masoara-b.sh <fișier-de-ieșire.json>"
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
  [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
  export PROBA_PAROLA
  PROBA_PAROLA="$(pe_server "$UNELTE_SERVER/pe-server/proba-b.sh parola" | tr -d '\r\n')"
  [[ -n "$PROBA_PAROLA" ]] || opreste "serverul nu are parola contului de măsurătoare."
  node "$AICI/../../server/scripts/proba/masoara-b.mjs" --adresa "https://$adresa" --cont "$CONT_DE_MASURATOARE" --eticheta "$ETICHETA_MASURATORII" --iesire "$iesire"
  unset PROBA_PAROLA
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
