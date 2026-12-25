#!/usr/bin/env bash
set -euo pipefail
# Datele de probă, pe server (docs/FISA-SERVER.md, cap. 4 și cap. 10, pct. 26 și 27): firmele și conturile de probă,
# catalogul Bilka, ofertele-model și oferta lungă a probei — într-o bază goală, cu migrările aplicate. Comanda însăși
# (server/scripts/date-de-proba.ts) refuză dacă baza are deja clienți, oferte sau comenzi.
#   date-de-proba.sh           pune datele de probă, apoi arată parola de început
#   date-de-proba.sh parola    doar arată parola de început rămasă nearătată (dacă legătura a căzut înainte), o
#                              singură dată, și șterge fișierul ei
# Rulează din containerul de teste (comanda se sprijină pe ajutoarele din server/tests, care nu sunt în imaginea de
# producție); containerul e șters la sfârșit, nu rămâne pornit. Parola contului de măsurătoare e cea din fișierul
# de setări (PROBA_PAROLA) și nu se afișează. Parola de început a contului de probă al lui Ionuț se arată O SINGURĂ
# DATĂ, aici, apoi fișierul de parole se șterge; contul e marcat „parola trebuie schimbată”.
# Generarea merge ca operație (decizia 44 a): nu depinde de legătură și își ține jurnalul pe server. Parola de
# început NU trece prin jurnal: e arătată după operație, direct celui care a pornit scriptul.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONTAINER="ofertare-date-de-proba"
FOLDER_PAROLE="$SETARI/parole-de-inceput"
FISIER_PAROLE="$FOLDER_PAROLE/parole-de-inceput.txt"
CONT_IMPLICIT="admin-general@proba.local"

sterge_fisierul_de_parole() {
  if [[ -f "$FISIER_PAROLE" ]]; then shred -u "$FISIER_PAROLE" 2> /dev/null || rm -f "$FISIER_PAROLE"; fi
  rmdir "$FOLDER_PAROLE" 2> /dev/null || true
}

# la ieșirea din generare: containerul nu rămâne; fișierul de parole rămâne doar dacă generarea a reușit — până
# e arătat, o singură dată
la_iesirea_din_generare() {
  local cod=$?
  docker rm -f "$CONTAINER" > /dev/null 2>&1 || true
  if [[ "$cod" != "0" ]]; then sterge_fisierul_de_parole; fi
  exit "$cod"
}

# Generarea datelor: operația. Merge până la capăt și fără legătură; în jurnalul ei nu ajunge nicio parolă.
genereaza() {
  ca_operatie date-de-proba genereaza
  umask 077
  cere_setare PROBA_PAROLA > /dev/null
  construieste_imaginea_de_teste
  [[ ! -e "$FISIER_PAROLE" ]] || opreste "există deja un fișier de parole de la o rulare dinainte (date-de-proba.sh parola îl arată o dată și îl șterge)."
  trap la_iesirea_din_generare EXIT
  # folderul în care comanda își scrie fișierul de parole (PROBA_FISIER_PAROLE): al utilizatorului din container
  install -d -m 700 -o 1000 -g 1000 "$FOLDER_PAROLE"
  compunere --profile teste run --rm --name "$CONTAINER" date-de-proba
  spune "Datele de probă sunt puse. Parola de început a contului de probă al lui Ionuț se arată acum, în afara jurnalului."
}

# Parola de început: arătată O SINGURĂ DATĂ, celui care a pornit scriptul — niciodată în jurnalul operației —,
# apoi fișierul de parole e șters. Dacă legătura a căzut înainte, fișierul a rămas (citibil doar de root):
# „date-de-proba.sh parola” o arată atunci.
arata_parola() {
  [[ -f "$FISIER_PAROLE" ]] || opreste "nu există niciun fișier de parole de arătat: parola de început a fost deja arătată (sau datele de probă nu au fost puse)."
  local cont rand
  cont="$(setare PROBA_ADMIN_EMAIL || true)"
  [[ -n "$cont" ]] || cont="$CONT_IMPLICIT"
  rand="$(awk -F '\t' -v cont="$cont" '$1 == cont { print $1 "   " $2 }' "$FISIER_PAROLE")"
  spune ""
  spune "Contul de probă al lui Ionuț și parola lui de început (se arată o singură dată; la prima intrare se schimbă):"
  spune "   ${rand:-nu am găsit contul $cont în fișierul de parole}"
  spune ""
  # abia după ce a fost arătată: dacă nu mai e cui (legătura a căzut), scriptul se oprește mai sus și fișierul rămâne
  sterge_fisierul_de_parole
  spune "Fișierul de parole e șters. Celelalte conturi de probă au parole aleatoare, pe care nu le arată nimeni:"
  spune "Admin general le poate da parole noi din aplicație."
}

principal() {
  cere_root
  # pe un server cu date reale nu se pun date de probă (planul S36, punctul 1)
  refuza_pe_date_reale "datele de probă"
  case "${1:-}" in
    "")
      # generarea, ca operație (urmărită până la capăt), apoi parola — în afara ei
      "$BASH" "$0" genereaza
      arata_parola
      ;;
    genereaza) genereaza ;;
    parola) arata_parola ;;
    *) opreste "folosire: date-de-proba.sh [parola]" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
