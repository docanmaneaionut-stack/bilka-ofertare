#!/usr/bin/env bash
set -euo pipefail
# Suita de teste a serverului și etaloanele, rulate PE SERVER, într-un container, pe o bază cu „test” în nume
# (docs/FISA-SERVER.md, cap. 5). E dovada că softul se poartă la fel pe Linux. Nu atinge baza aplicației.
#   teste.sh                     toată suita și etaloanele (npm run test:toate)
#   teste.sh npm run test:etalon orice altă comandă, rulată în containerul de teste
# Baza de test se face o singură dată, în același PostgreSQL, deci cu aceeași ordonare ca baza aplicației.
# Containerul de teste e șters la sfârșit, nu rămâne pornit.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

principal() {
  cere_root
  # ca operație: suita ține un sfert de oră, iar rezultatul ei rămâne în jurnal și dacă legătura cade
  ca_operatie teste "$@"
  local utilizator baza_de_test
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  baza_de_test="$(cere_setare BAZA_NUME)_test"
  construieste_imaginea_de_teste
  if [[ "$(compunere exec -T baza psql -U "$utilizator" -d postgres -At -c "SELECT count(*) FROM pg_database WHERE datname = '$baza_de_test'" | tr -d '\r\n ')" == "0" ]]; then
    compunere exec -T baza psql -U "$utilizator" -d postgres -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$baza_de_test\""
    spune "Am făcut baza de test $baza_de_test."
  fi
  # secretul de sesiune al testelor: unul trecător, nu cel al aplicației
  export SECRET_DE_TEST
  SECRET_DE_TEST="$(openssl rand -hex 32)"
  compunere --profile teste run --rm teste "$@"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
