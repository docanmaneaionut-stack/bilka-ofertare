#!/usr/bin/env bash
set -euo pipefail
# Proba A, partea de la birou (docs/FISA-SERVER.md, cap. 7): drumul de la birou la server.
#   proba-a4.sh <fișier-de-ieșire>
# 100 de încercări, fiecare cu o legătură nouă; se măsoară timpul unui drum dus-întors până la server (deschiderea
# legăturii, fără căutarea numelui). Scrie valorile brute în fișier (milisecunde, una pe rând; „pierdut” unde serverul
# nu a răspuns) și arată medianul, maximul și câte s-au pierdut. Pragul după care se judecă e în
# docs/ANALIZA-FURNIZOR-SERVER.md, cap. 5 — aici doar se măsoară.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

INCERCARI=100

principal() {
  local iesire="${1:-}" adresa incercare timpi
  [[ -n "$iesire" ]] || opreste "folosire: proba-a4.sh <fișier-de-ieșire>"
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
  [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
  : > "$iesire"
  spune "Măsor drumul până la $adresa: $INCERCARI încercări…"
  for incercare in $(seq 1 "$INCERCARI"); do
    if timpi="$(curl -s -o /dev/null -w '%{time_namelookup} %{time_connect}' --max-time 5 "https://$adresa/api/sanatate")"; then
      awk '{ printf "%.2f\n", ($2 - $1) * 1000 }' <<< "$timpi" >> "$iesire"
    else
      printf 'pierdut\n' >> "$iesire"
    fi
    sleep 0.2
  done
  grep -v '^pierdut$' "$iesire" | sort -n | awk -v toate="$INCERCARI" '
    { v[++n] = $1 }
    END {
      if (n == 0) { print "nicio încercare reușită"; exit }
      median = (n % 2) ? v[(n + 1) / 2] : (v[n / 2] + v[n / 2 + 1]) / 2
      printf "reușite: %d din %d · pierdute: %d\nmedian: %.2f ms · maxim: %.2f ms\n", n, toate, toate - n, median, v[n]
    }'
  spune "Valorile brute: $iesire"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
