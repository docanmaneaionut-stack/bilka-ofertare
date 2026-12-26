#!/usr/bin/env bash
set -euo pipefail
# Parola unui Admin general, resetată de Ionuț (BUG-46; docs/FISA-SERVER.md, cap. 10, pct. 59.2). Contul Admin
# general și cel de rezervă nu se modifică din ecran: dacă parola se pierde, asta e singura cale.
# Nu se rulează de mână și nici de către Code: îl pornește doar de-la-birou/parola-admin-general.cmd, cu dublu clic,
# de către IONUȚ. Primește pe intrare două rânduri — adresa contului și parola nouă — și le dă mai departe comenzii din
# containerul aplicației (npm run parola-admin-general), tot pe intrare: nu le citește, nu le ține, nu le afișează.
#
# Dinadins NU merge ca operație (comun.sh, „ca_operatie”): o operație e desprinsă de intrare și își scrie ieșirea
# într-un jurnal. Schimbarea e o singură tranzacție a bazei — totul sau nimic —, deci o legătură căzută nu strică
# nimic. Cât merge o operație (o instalare, o copie, o restaurare), refuză.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

principal() {
  [[ $# == 0 ]] || opreste "scriptul nu primește nimic în linia de comandă."
  cere_root
  [[ -f "$CURENTA/instalare/compose.yml" ]] || opreste "nu e instalată nicio versiune."
  [[ -f "$CURENTA/server/scripts/parola-admin-general.ts" ]] || opreste "versiunea care merge ($(versiunea_curenta)) nu are încă resetarea parolei: întâi se instalează una care o are."
  local in_lucru
  if in_lucru="$(operatia_in_lucru)"; then refuza_operatia "$in_lucru"; fi
  # intrarea e doar a comenzii de mai jos
  [[ -n "$(compunere ps --quiet --status running aplicatie < /dev/null)" ]] || opreste "aplicația nu merge (stare.sh spune de ce)."
  compunere exec -T aplicatie npm run --silent parola-admin-general
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
