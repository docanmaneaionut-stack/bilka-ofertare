#!/usr/bin/env bash
set -euo pipefail
# Parola unui Admin general, pierdută: o parolă nouă, pusă de Ionuț (BUG-46; docs/FISA-SERVER.md, cap. 10, pct. 59.2).
# Îl rulează IONUȚ (dublu clic pe parola-admin-general.cmd), niciodată Code: fără un om la tastatură, refuză.
#
# Ce face: cere adresa de e-mail a contului și parola nouă, de două ori, fără să o arate, apoi le trimite serverului
# prin legătura cu cheia. Pe server: doar conturi Admin general; ridică blocajul de după încercări greșite; închide
# sesiunile deschise ale contului; lasă un rând în jurnalul softului, fără valori.
#
# Parola trece doar pe intrarea comenzilor: nu ajunge în linia de comandă, în jurnalul operațiilor sau în vreun
# fișier. Se primesc doar litere fără diacritice, cifre și semnele obișnuite: fereastra de Windows poate trimite
# diacriticele altfel decât browserul, iar parola nouă n-ar mai fi primită la intrare.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

LUNGIME_MINIMA=10
INCERCARI=3

e_om_la_tastatura() { [[ -t 0 ]]; }

# spune ce nu e bun la parolă; nimic, dacă e bună
ce_nu_e_bun() {
  local LC_ALL=C
  if [[ "$1" == *[!\ -~]* ]]; then
    printf 'Parola trebuie scrisă fără diacritice (litere simple, cifre și semnele obișnuite).'
  elif ((${#1} < LUNGIME_MINIMA)); then
    printf 'Parola trebuie să aibă cel puțin %s caractere.' "$LUNGIME_MINIMA"
  fi
}

principal() {
  [[ $# == 0 ]] || opreste "scriptul nu primește nimic în linia de comandă: adresa și parola se cer la tastatură."
  e_om_la_tastatura || opreste "scriptul îl pornește doar Ionuț, cu dublu clic pe parola-admin-general.cmd."
  cere_legatura
  local email parola="" inca="" ce buna=0 cod=0 i
  spune "Parolă nouă pentru un cont Admin general"
  spune ""
  read -r -p "Adresa de e-mail a contului: " email || opreste "nu am primit adresa. Nu s-a schimbat nimic."
  email="${email//[[:space:]]/}"
  [[ "$email" =~ ^[^@]+@[^@]+$ ]] || opreste "asta nu arată a adresă de e-mail. Nu s-a schimbat nimic."
  spune ""
  spune "Parola nouă: cel puțin $LUNGIME_MINIMA caractere, fără diacritice. Ce tastezi nu se vede pe ecran."
  for ((i = 1; i <= INCERCARI; i++)); do
    IFS= read -r -s -p "Parola nouă: " parola || break
    spune ""
    ce="$(ce_nu_e_bun "$parola")"
    if [[ -n "$ce" ]]; then
      spune "$ce"
      continue
    fi
    IFS= read -r -s -p "Încă o dată: " inca || break
    spune ""
    if [[ "$parola" == "$inca" ]]; then
      buna=1
      break
    fi
    spune "Cele două parole nu sunt la fel."
  done
  inca=""
  [[ "$buna" == "1" ]] || opreste "nu am primit o parolă bună. Nu s-a schimbat nimic; pornește din nou."

  spune ""
  spune "Trimit serverului…"
  # „printf” e al lui bash: parola nu apare în lista programelor pornite
  printf '%s\n%s\n' "$email" "$parola" | pe_server "$UNELTE_SERVER/pe-server/parola-admin-general.sh" || cod=$?
  parola=""
  spune ""
  case "$cod" in
    0)
      spune "Gata: parola e schimbată. Intră în aplicație cu ea; pe celelalte dispozitive va trebui să intri din nou."
      ;;
    1 | 2) opreste "serverul a refuzat (vezi mai sus de ce). Nu s-a schimbat nimic." ;;
    127) opreste "scriptul de resetare nu e încă pe server: vine odată cu următoarea versiune trimisă. Nu s-a schimbat nimic." ;;
    *) opreste "legătura sau comanda s-a întrerupt (cod $cod). Nu știu sigur dacă parola s-a schimbat: încearcă să intri cu cea nouă; dacă nu merge, pornește din nou." ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
