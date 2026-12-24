#!/usr/bin/env bash
set -euo pipefail
# Proba B, pe server (docs/FISA-SERVER.md, cap. 7 și cap. 10, pct. 27): scriptul de măsurare (M1) rulat chiar pe
# server, din containerul aplicației, spre aplicația însăși — fără drumul prin internet.
#   proba-b.sh           măsoară și lasă valorile brute în folderul probei
#   proba-b.sh parola    dă parola contului de măsurătoare, pentru măsurătoarea pornită de la birou: e citită prin
#                        SSH direct în mediul comenzii de acolo (de-la-birou/masoara-b.sh) și nu se afișează
# Parola contului de măsurătoare stă doar în fișierul de setări al serverului; ajunge la script prin mediul comenzii,
# niciodată prin linia de comandă.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONT_DE_MASURATOARE="agent1@proba.local"
ETICHETA_MASURATORII="server"

principal() {
  cere_root
  if [[ "${1:-}" == "parola" ]]; then
    cere_setare PROBA_PAROLA
    printf '\n'
    return 0
  fi
  mkdir -p "$PROBA"
  local iesire="/tmp/masuratoare-b-$ETICHETA_MASURATORII.json"
  export PROBA_PAROLA
  PROBA_PAROLA="$(cere_setare PROBA_PAROLA)"
  compunere exec -T -e PROBA_PAROLA aplicatie node scripts/proba/masoara-b.mjs --adresa http://127.0.0.1:4000 --cont "$CONT_DE_MASURATOARE" --eticheta "$ETICHETA_MASURATORII" --iesire "$iesire"
  compunere exec -T aplicatie cat "$iesire" > "$PROBA/$ETICHETA_MASURATORII.json"
  compunere exec -T aplicatie rm -f "$iesire"
  unset PROBA_PAROLA
  spune "Valorile brute: $PROBA/$ETICHETA_MASURATORII.json"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
