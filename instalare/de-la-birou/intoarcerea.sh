#!/usr/bin/env bash
set -euo pipefail
# Încercarea drumului de întoarcere la birou (docs/FISA-SERVER.md, cap. 8.5; planul S36, punctul 4): un export
# complet făcut pe server (date de probă) e restaurat la birou, pe Windows, într-o schemă de test făcută pentru
# asta, cu folderul ei de date; dovada schemei restaurate e comparată cu dovada scoasă pe server. La sfârșit
# schema și folderul încercării se șterg.
#   intoarcerea.sh <export.zip> <dovada-de-pe-server.json> <rezultat.json>
# Refuză: un export care nu e complet sau nu e de probă; o schemă sau un folder al încercării care există deja
# (nu șterge ce nu a făcut). Nu atinge baza de lucru și schema suitei de teste. Întoarcerea adevărată — pe baza de
# lucru, la hotărârea lui Ionuț — nu e făcută de acest script: drumul ei e scris în README.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

# calea, scrisă pentru programele de Windows (în bash-ul venit cu Git); altundeva rămâne cum e
pentru_node() { cygpath -m "$1" 2> /dev/null || printf '%s' "$1"; }

principal() {
  local export="${1:-}" dovada="${2:-}" rezultat="${3:-}"
  [[ -n "$export" && -n "$dovada" && -n "$rezultat" ]] || opreste "folosire: intoarcerea.sh <export.zip> <dovada-de-pe-server.json> <rezultat.json>"
  [[ -f "$export" ]] || opreste "nu găsesc exportul."
  [[ -f "$dovada" ]] || opreste "nu găsesc dovada de pe server."
  local depozit
  depozit="$(git -C "$AICI" rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."
  export="$(pentru_node "$(cd "$(dirname "$export")" && pwd)/$(basename "$export")")"
  dovada="$(pentru_node "$(cd "$(dirname "$dovada")" && pwd)/$(basename "$dovada")")"
  rezultat="$(pentru_node "$(cd "$(dirname "$rezultat")" && pwd)/$(basename "$rezultat")")"
  cd "$depozit/server"
  node scripts/mutare/proba-de-restaurare.mjs --export "$export" --nume intoarcere --dovada "$dovada" --rezultat "$rezultat" --doar-de-proba
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
