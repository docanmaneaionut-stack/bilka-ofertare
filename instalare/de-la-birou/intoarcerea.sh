#!/usr/bin/env bash
set -euo pipefail
# Încercarea drumului de întoarcere la birou (docs/FISA-SERVER.md, cap. 8.5; planul S36, punctul 4): un export
# complet făcut pe server (date de probă) e restaurat la birou, pe Windows, într-o schemă de test făcută pentru
# asta, cu folderul ei de date; dovada schemei restaurate e comparată cu dovada scoasă pe server. La sfârșit
# schema și folderul încercării se șterg.
#   intoarcerea.sh <export.zip> <dovada-de-pe-server.json> <rezultat.json> [--ingaduie-gol-necompletat <tabel.coloană>]…
# Exportul și dovada le face pe server export-de-proba.sh și le aduce la birou adu-intoarcerea.sh. Îngăduința „gol /
# necompletat” se dă pe coloane numite, ca la mutare (cap. 10, pct. 53.3).
# Refuză: un export care nu e complet sau nu e de probă; o schemă sau un folder al încercării care există deja
# (nu șterge ce nu a făcut). Nu atinge baza de lucru și schema suitei de teste. Întoarcerea adevărată — pe baza de
# lucru, la hotărârea lui Ionuț — nu e făcută de acest script: drumul ei e scris în README.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

principal() {
  local export="${1:-}" dovada="${2:-}" rezultat="${3:-}"
  [[ -n "$export" && -n "$dovada" && -n "$rezultat" ]] || opreste "folosire: intoarcerea.sh <export.zip> <dovada-de-pe-server.json> <rezultat.json> [--ingaduie-gol-necompletat <tabel.coloană>]…"
  shift 3
  local ingaduie=()
  while (($# > 0)); do
    [[ "$1" == "--ingaduie-gol-necompletat" ]] || opreste "argument necunoscut: $1"
    coloana_numita "${2:-}"
    ingaduie+=(--ingaduie-gol-necompletat "$2")
    shift 2
  done
  [[ -f "$export" ]] || opreste "nu găsesc exportul."
  [[ -f "$dovada" ]] || opreste "nu găsesc dovada de pe server."
  local depozit
  depozit="$(git -C "$AICI" rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."
  export="$(pentru_node "$(cd "$(dirname "$export")" && pwd)/$(basename "$export")")"
  dovada="$(pentru_node "$(cd "$(dirname "$dovada")" && pwd)/$(basename "$dovada")")"
  rezultat="$(pentru_node "$(cd "$(dirname "$rezultat")" && pwd)/$(basename "$rezultat")")"
  cd "$depozit/server"
  node scripts/mutare/proba-de-restaurare.mjs --export "$export" --nume intoarcere --dovada "$dovada" --rezultat "$rezultat" --doar-de-proba "${ingaduie[@]}"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
