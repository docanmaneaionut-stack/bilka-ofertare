#!/usr/bin/env bash
set -euo pipefail
# Încercarea drumului de întoarcere la birou (docs/FISA-SERVER.md, cap. 8.5; planul S36, punctul 4, pasul R6): aduce
# de pe server, prin legătura criptată, exportul DE PROBĂ făcut de „pe-server.sh export-de-proba fa” și dovada
# serverului scoasă odată cu el.
#   adu-intoarcerea.sh <folder>      folderul de la birou în care ajung cele două fișiere (trebuie să existe)
# Refuză: de pe un server cu date reale (de acolo nu se aduce nimic cu acest script: datele reale se exportă doar
# din ecran, de Ionuț); dacă fișierele există deja în folder (nu scrie peste ele); dacă ce a ajuns nu e întocmai ce
# e pe server (sumele de control). Nu șterge nimic de pe server: la sfârșit, „pe-server.sh export-de-proba sterge”.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

EXPORT="export-de-proba-server.zip"
DOVADA="dovada-server-intoarcere.json"

principal() {
  local folder="${1:-}"
  [[ -n "$folder" ]] || opreste "folosire: adu-intoarcerea.sh <folder>"
  [[ -d "$folder" ]] || opreste "folderul nu există: $folder"
  folder="$(cd "$folder" && pwd -P)"
  [[ ! -e "$folder/$EXPORT" && ! -e "$folder/$DOVADA" ]] || opreste "în folder există deja exportul sau dovada întoarcerii: nu scriu peste ele."
  cere_legatura
  local fel
  fel="$(pe_server "'$UNELTE_SERVER/pe-server/stare.sh' date" | tr -d '\r\n ')" || opreste "serverul nu a răspuns la întrebarea despre felul datelor."
  [[ "$fel" != "reale" ]] || opreste "serverul poartă date reale: de acolo nu se aduce nimic cu acest script."
  [[ "$fel" == "de-proba" ]] || opreste "serverul nu a spus limpede ce fel de date poartă („$fel”)."
  local de_pe_server="$MUTARE_SERVER/intoarcere"
  scp -q -F "$CONFIG_SSH" "$GAZDA:$de_pe_server/$EXPORT" "$GAZDA:$de_pe_server/$DOVADA" "$folder/"
  local fisier
  for fisier in "$EXPORT" "$DOVADA"; do
    [[ -f "$folder/$fisier" ]] || opreste "$fisier nu a ajuns la birou."
    [[ "$(pe_server "sha256sum '$de_pe_server/$fisier'" | cut -d' ' -f1 | tr -d '\r\n')" == "$(sha256sum "$folder/$fisier" | cut -d' ' -f1)" ]] || opreste "$fisier ajuns la birou nu e întocmai cel de pe server (suma de control diferă)."
  done
  spune "Exportul de probă ($(du -h "$folder/$EXPORT" | cut -f1)) și dovada serverului sunt la birou, întocmai ca pe server."
  spune "Urmează: intoarcerea.sh $folder/$EXPORT $folder/$DOVADA <rezultat.json>; apoi pe-server.sh export-de-proba sterge"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
