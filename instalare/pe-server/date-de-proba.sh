#!/usr/bin/env bash
set -euo pipefail
# Datele de probă, pe server (docs/FISA-SERVER.md, cap. 4 și cap. 10, pct. 26 și 27): firmele și conturile de probă,
# catalogul Bilka, ofertele-model și oferta lungă a probei — într-o bază goală, cu migrările aplicate. Comanda însăși
# (server/scripts/date-de-proba.ts) refuză dacă baza are deja clienți, oferte sau comenzi.
#   date-de-proba.sh
# Rulează din containerul de teste (comanda se sprijină pe ajutoarele din server/tests, care nu sunt în imaginea de
# producție); containerul e șters la sfârșit, nu rămâne pornit. Parola contului de măsurătoare e cea din fișierul
# de setări (PROBA_PAROLA) și nu se afișează. Parola de început a contului de probă al lui Ionuț se arată O SINGURĂ
# DATĂ, aici, apoi fișierul de parole se șterge; contul e marcat „parola trebuie schimbată”.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONTAINER="ofertare-date-de-proba"
FOLDER_PAROLE="$SETARI/parole-de-inceput"
FISIER_PAROLE="$FOLDER_PAROLE/parole-de-inceput.txt"
CONT_IMPLICIT="admin-general@proba.local"

sterge_urmele() {
  docker rm -f "$CONTAINER" > /dev/null 2>&1 || true
  if [[ -f "$FISIER_PAROLE" ]]; then shred -u "$FISIER_PAROLE" 2> /dev/null || rm -f "$FISIER_PAROLE"; fi
  rmdir "$FOLDER_PAROLE" 2> /dev/null || true
}

principal() {
  cere_root
  umask 077
  cere_setare PROBA_PAROLA > /dev/null
  construieste_imaginea_de_teste
  [[ ! -e "$FISIER_PAROLE" ]] || opreste "există deja un fișier de parole de la o rulare dinainte: $FISIER_PAROLE"
  trap sterge_urmele EXIT
  # folderul în care comanda își scrie fișierul de parole (PROBA_FISIER_PAROLE): al utilizatorului din container
  install -d -m 700 -o 1000 -g 1000 "$FOLDER_PAROLE"

  compunere --profile teste run --rm --name "$CONTAINER" date-de-proba

  local cont rand
  cont="$(setare PROBA_ADMIN_EMAIL || true)"
  [[ -n "$cont" ]] || cont="$CONT_IMPLICIT"
  rand="$(awk -F '\t' -v cont="$cont" '$1 == cont { print $1 "   " $2 }' "$FISIER_PAROLE")"
  spune ""
  spune "Contul de probă al lui Ionuț și parola lui de început (se arată o singură dată; la prima intrare se schimbă):"
  spune "   ${rand:-nu am găsit contul $cont în fișierul de parole}"
  spune ""
  spune "Fișierul de parole se șterge acum. Celelalte conturi de probă au parole aleatoare, pe care nu le arată nimeni:"
  spune "Admin general le poate da parole noi din aplicație."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
