#!/usr/bin/env bash
set -euo pipefail
# Proba: PERECHILE birou — server (docs/FISA-SERVER.md, cap. 10, pct. 43 și 44). Aceleași date de probă, în două
# locuri:
#   - cele trei PDF-uri ale ofertei lungi (oferta, oferta detaliată, tabelul de facturare), făcute la birou și pe
#     server, salvate pe perechi și comparate: numărul de pagini și textul, pagină cu pagină;
#   - listele ordonate (produse, clienți, firme, nume „cu probleme”), date de baza de la birou și de cea de pe
#     server, comparate rând cu rând.
#   perechi.sh <folderul-PDF-urilor> <folderul-listelor>
# Se rulează din depozit. Partea de la birou merge pe o instanță de test făcută pe loc (schemă cu „test” în nume,
# portul 4010), ștearsă la sfârșit: baza de lucru nu e atinsă. Pe server se citește doar; singurul lucru scris e
# o ofertă de probă în firma de probă. Parola contului de măsurătoare e citită de pe server direct în mediul
# comenzii: nu se afișează, nu ajunge pe linia de comandă și nu se scrie în niciun fișier.
# Iese cu 0 dacă totul e la fel și cu 3 dacă există diferențe (arătate rând cu rând și scrise lângă perechi).

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONT_DE_MASURATOARE="agent1@proba.local"

principal() {
  local pdf="${1:-}" liste="${2:-}" adresa difera=0
  [[ -n "$pdf" && -n "$liste" ]] || opreste "folosire: perechi.sh <folderul-PDF-urilor> <folderul-listelor>"
  local proba="$AICI/../../server/scripts/proba"
  mkdir -p "$pdf" "$liste"
  pdf="$(cd "$pdf" && pwd)"
  liste="$(cd "$liste" && pwd)"
  cere_legatura

  spune "1. Partea de la birou (instanță de test făcută pe loc, ștearsă la sfârșit)"
  node "$proba/perechea-de-la-birou.mjs" --pdf "$pdf" --liste "$liste/liste-birou.txt"

  spune "2. PDF-urile de pe server"
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
  [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
  export PROBA_PAROLA
  PROBA_PAROLA="$(pe_server "$UNELTE_SERVER/pe-server/proba-b.sh parola" | tr -d '\r\n')"
  [[ -n "$PROBA_PAROLA" ]] || opreste "serverul nu are parola contului de măsurătoare."
  node "$proba/pdf-perechi.mjs" descarca --adresa "https://$adresa" --cont "$CONT_DE_MASURATOARE" --parte server --folder "$pdf"
  unset PROBA_PAROLA

  spune "3. Listele ordonate de pe server"
  pe_server "$UNELTE_SERVER/pe-server/liste-ordonate.sh" | tr -d '\r' > "$liste/liste-server.txt"
  [[ -s "$liste/liste-server.txt" ]] || opreste "serverul nu a dat nicio listă."

  spune "4. Compararea"
  node "$proba/pdf-perechi.mjs" compara --folder "$pdf" || difera=1
  spune ""
  node "$proba/liste-ordonate.mjs" compara "$liste/liste-birou.txt" "$liste/liste-server.txt" > "$liste/comparatie.txt" || difera=1
  cat "$liste/comparatie.txt"
  spune ""
  if [[ "$difera" == "1" ]]; then
    spune "Există diferențe: sunt arătate mai sus și scrise în comparatie.txt, lângă perechi. Ce se face cu ele hotărăsc Claude chat și Ionuț."
    return 3
  fi
  spune "Perechile sunt la fel la birou și pe server."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
