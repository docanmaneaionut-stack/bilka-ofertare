#!/usr/bin/env bash
set -euo pipefail
# Proba: listele ordonate de baza de pe server (docs/FISA-SERVER.md, cap. 10, pct. 1 și 44) — produsele, clienții,
# firmele și o listă fixă de nume „cu probleme”, în ordinea dată de bază. Același script ca la birou
# (server/scripts/proba/liste-ordonate.mjs), rulat în containerul aplicației. DOAR CITEȘTE: nu e o operație și nu
# schimbă nimic. Listele se scriu pe ieșire; de la birou le ia și le compară instalare/de-la-birou/perechi.sh.
#   liste-ordonate.sh

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

principal() {
  cere_root
  compunere exec -T aplicatie node scripts/proba/liste-ordonate.mjs
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
