#!/usr/bin/env bash
set -euo pipefail
# Partea comună a scripturilor de pe calculatorul din birou (docs/FISA-SERVER.md, cap. 4). Se rulează cu bash-ul
# venit cu Git. Se încarcă cu „source” din celelalte scripturi; rulat singur nu face nimic.
#
# Adresa serverului și cheile NU sunt scrise aici: stau în folderul .ssh al contului, în fișierele proiectului —
#   config_roofdata_app        fișierul de legătură (făcut de leaga-serverul.sh): adresa serverului și felul intrării
#   known_hosts_roofdata_app   amprenta serverului (nu se folosește known_hosts al contului)
#   id_ed25519_roofdata_app    cheia lui Code;   id_ed25519_roofdata_copii — cheia care poate doar trage copii
# Toate legăturile trec prin fișierul de legătură: doar cu cheia, fără parolă, cu amprenta verificată strict.

SETARI_BIROU="${ROOFDATA_SETARI_DIR:-$HOME/.ssh}"
CONFIG_SSH="$SETARI_BIROU/config_roofdata_app"
FISIER_AMPRENTE="$SETARI_BIROU/known_hosts_roofdata_app"
CHEIE="$SETARI_BIROU/id_ed25519_roofdata_app"
CHEIE_TRAGERE="$SETARI_BIROU/id_ed25519_roofdata_copii"
GAZDA="roofdata-app"
GAZDA_COPII="roofdata-copii"

# locurile de pe server (aceleași ca în pe-server/comun.sh)
RADACINA_SERVER="/srv/ofertare"
ARHIVE_SERVER="$RADACINA_SERVER/arhive"
UNELTE_SERVER="$RADACINA_SERVER/unelte"
MUTARE_SERVER="$RADACINA_SERVER/mutare"

# Folderul de copii al calculatorului din birou e ținut minte de cheia-copiilor.sh (calea lui nu e scrisă în depozit).
FISIER_FOLDER_COPII="$SETARI_BIROU/folder_copii_roofdata_app"

# Ce intră în arhiva unei versiuni — și nimic altceva: codul, interfața, fișierele serverului, versiunea și, din
# docs/, doar ce cer seed-ul, importul și calculul de probă. Nu intră restul docs/, datele (server/data), setările
# locale (.env) sau copiile: nu sunt în git, iar arhiva se face doar din commit.
CE_INTRA_IN_ARHIVA=(
  server
  web
  instalare
  VERSIUNE
  docs/import
  docs/etalon
  docs/design/sigle
  "docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM"
)

ZILE_PASTRATE=30
LUNI_PASTRATE=12

spune() { printf '%s\n' "$*"; }
opreste() {
  printf 'Oprit: %s\n' "$*" >&2
  exit 1
}

cere_legatura() {
  [[ -f "$CONFIG_SSH" ]] || opreste "lipsește fișierul de legătură al serverului ($CONFIG_SSH): rulează întâi instalare/de-la-birou/leaga-serverul.sh <adresa-serverului>."
}

# o comandă pe server, cu cheia lui Code
pe_server() {
  cere_legatura
  ssh -F "$CONFIG_SSH" "$GAZDA" "$@"
}

# Folderul mutării: „mutare”, în folderul de copii. Acolo copiază Code exportul făcut de Ionuț (singurul fișier pe
# care îl atinge în Descărcări), iar trimite-exportul.sh primește doar fișiere de acolo (decizia 49.4).
folderul_mutarii() {
  [[ -s "$FISIER_FOLDER_COPII" ]] || opreste "nu știu unde e folderul de copii: rulează întâi cheia-copiilor.sh <folderul-de-copii>."
  local folder
  folder="$(head -n 1 "$FISIER_FOLDER_COPII" | tr -d '\r')/mutare"
  [[ -d "$folder" ]] || opreste "folderul mutării nu există (în folderul de copii, „mutare”)."
  printf '%s' "$folder"
}

# adresa serverului, din fișierul de legătură
adresa_serverului() {
  cere_legatura
  awk 'tolower($1) == "hostname" { print $2; exit }' "$CONFIG_SSH"
}

# Regula de păstrare a copiilor la birou (cap. 6): ultimele 30 de zile, întregi, și prima copie din fiecare lună,
# 12 luni. Primește numele copiilor (unul pe rând; încep cu data) și ziua de azi (AAAA-LL-ZZ) și le dă pe cele de
# șters. Un nume care nu începe cu o dată nu e atins.
de_sters_la_birou() {
  local azi="$1" prag
  prag="$(date -d "$azi - $ZILE_PASTRATE days" +%Y-%m-%d)"
  LC_ALL=C sort | awk -v prag="$prag" -v azi="$azi" -v luni="$LUNI_PASTRATE" '
    /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]_/ {
      zi = substr($0, 1, 10)
      luna = substr($0, 1, 7)
      prima_din_luna = !(luna in vazuta)
      vazuta[luna] = 1
      if (zi >= prag) next
      varsta = (substr(azi, 1, 4) * 12 + substr(azi, 6, 2)) - (substr(zi, 1, 4) * 12 + substr(zi, 6, 2))
      if (prima_din_luna && varsta <= luni) next
      print
    }'
}
