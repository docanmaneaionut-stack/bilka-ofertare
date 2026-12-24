#!/usr/bin/env bash
set -euo pipefail
# Proba C, partea de la birou (docs/FISA-SERVER.md, cap. 7): aplicația întrebată din minut în minut, din afara
# serverului.
#   urmareste-48h.sh <fișier-de-ieșire> [ore]       întreabă /api/sanatate din minut în minut (48 de ore)
#   urmareste-48h.sh repornire <fișier-de-ieșire>   cere repornirea serverului și măsoară cât durează până revine
# Rulează într-o fereastră care rămâne deschisă: pe calculatorul din birou nu se pune nicio sarcină programată.
# Fișierul de ieșire: câte un rând „când;cod;secunde” (cod 000 = fără răspuns). Calculatorul trebuie să rămână
# pornit și treaz; golurile din fișier arată când nu a fost.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

ORE_IMPLICITE=48

acum_iso() { date +%Y-%m-%dT%H:%M:%S%:z; }

adresa_aplicatiei() {
  local adresa
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" | tr -d '\r\n ')"
  [[ -n "$adresa" ]] || opreste "serverul nu are pusă adresa aplicației."
  printf '%s' "$adresa"
}

intreaba() {
  curl -s -o /dev/null -w '%{http_code};%{time_total}' --max-time 20 "https://$1/api/sanatate" || true
}

urmareste() {
  local iesire="$1" ore="${2:-$ORE_IMPLICITE}" adresa sfarsit
  [[ -n "$iesire" ]] || opreste "folosire: urmareste-48h.sh <fișier-de-ieșire> [ore]"
  [[ "$ore" =~ ^[0-9]+$ ]] || opreste "numărul de ore nu e un număr: $ore"
  adresa="$(adresa_aplicatiei)"
  sfarsit=$(($(date +%s) + ore * 3600))
  spune "Urmăresc https://$adresa/api/sanatate, din minut în minut, $ore ore. Valorile: $iesire"
  while (($(date +%s) < sfarsit)); do
    printf '%s;%s\n' "$(acum_iso)" "$(intreaba "$adresa")" >> "$iesire"
    sleep 60
  done
  awk -F ';' '{ n++; if ($2 != "200") rele++ } END { printf "întrebări: %d · fără răspuns bun: %d\n", n, rele }' "$iesire"
}

repornire() {
  local iesire="$1" adresa inceput cod cazut=0
  [[ -n "$iesire" ]] || opreste "folosire: urmareste-48h.sh repornire <fișier-de-ieșire>"
  adresa="$(adresa_aplicatiei)"
  spune "Cer repornirea serverului și măsor cât durează până răspunde din nou aplicația."
  inceput="$(date +%s)"
  printf '%s;repornire ceruta\n' "$(acum_iso)" >> "$iesire"
  pe_server "$UNELTE_SERVER/pe-server/proba-c.sh repornire" > /dev/null 2>&1 || true
  while true; do
    cod="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "https://$adresa/api/sanatate" || true)"
    printf '%s;%s\n' "$(acum_iso)" "$cod" >> "$iesire"
    if [[ "$cod" != "200" ]]; then cazut=1; fi
    if [[ "$cazut" == "1" && "$cod" == "200" ]]; then break; fi
    (($(date +%s) - inceput < 900)) || opreste "după 15 minute aplicația tot nu răspunde."
    sleep 2
  done
  printf '%s;a revenit dupa %s secunde\n' "$(acum_iso)" "$(($(date +%s) - inceput))" >> "$iesire"
  spune "Aplicația a revenit după $(($(date +%s) - inceput)) secunde de la cererea de repornire."
}

principal() {
  if [[ "${1:-}" == "repornire" ]]; then
    repornire "${2:-}"
  else
    urmareste "${1:-}" "${2:-}"
  fi
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
