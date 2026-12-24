#!/usr/bin/env bash
set -euo pipefail
# Starea serverului, pe scurt (docs/FISA-SERVER.md, cap. 4). Nu schimbă nimic.
#   stare.sh           tot: versiunea, containerele, sănătatea, versiunile exacte ale imaginilor care merg, discul,
#                      copiile, ce e pus deoparte, ultima operație, programarea de noapte; spune și dacă sistemul
#                      cere o repornire
#   stare.sh adresa    doar adresa aplicației (o folosesc scripturile de la birou)

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

ultimul_rand() {
  local fisier="$STARE/$1"
  if [[ -s "$fisier" ]]; then tail -n 1 "$fisier"; else printf 'nicio copie încă'; fi
}

principal() {
  cere_root
  if [[ "${1:-}" == "adresa" ]]; then
    setare ADRESA_APLICATIEI || true
    printf '\n'
    return 0
  fi
  spune "Versiunea care merge: $(versiunea_curenta) (din $(setare DATA "$FISIER_VERSIUNE" 2> /dev/null || printf '?'))"
  spune "Adresa: $(setare ADRESA_APLICATIEI || printf 'nepusă')"
  spune "Ora serverului: $(acum_iso) · pornit de la $(uptime -s)"
  if sistemul_cere_repornire; then spune "ATENȚIE: sistemul cere o repornire (după o actualizare): intretinere.sh reporneste-serverul"; fi
  spune ""
  # pe un server gol (înaintea primei instalări) nu există încă nici compunere, nici containere
  local instalat=0
  if [[ -f "$CURENTA/instalare/compose.yml" ]]; then instalat=1; fi
  if [[ "$instalat" == "1" ]]; then
    spune "Containerele:"
    compunere ps --format 'table {{.Service}}\t{{.Status}}' || true
    spune ""
    spune "Ce răspunde aplicația la /api/sanatate:"
    sanatate_din_interior || spune "   NU răspunde."
    spune ""
    spune "Versiunile imaginilor care merg:"
    versiunile_imaginilor | sed 's/^/   /'
  else
    spune "Nicio versiune instalată încă: fără containere și fără aplicație."
  fi
  spune ""
  spune "Discul:"
  df -h --output=target,size,used,avail,pcent / | sed 's/^/   /'
  spune "Memoria:"
  free -m | sed 's/^/   /'
  spune ""
  spune "Copiile (ultimul rând din fiecare fișier de stare: când;fel;octeți):"
  spune "   locul 1 (server):    $(ultimul_rand loc1.stare)"
  spune "   locul 2 (birou):     $(ultimul_rand loc2.stare)"
  spune "   locul 3 (al treilea): $(ultimul_rand loc3.stare)"
  spune "   pe disc: $(find "$COPII/noapte" -mindepth 1 -maxdepth 1 -type d 2> /dev/null | wc -l) de noapte, $(find "$COPII/actualizare" -mindepth 1 -maxdepth 1 -type d 2> /dev/null | wc -l) dinaintea actualizărilor, $(du -sh "$COPII" 2> /dev/null | cut -f1) cu totul"
  spune "   cele mai noi: $(find "$COPII/noapte" "$COPII/actualizare" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2> /dev/null | sort | tail -n 4 | tr '\n' ' ')"
  spune ""
  if [[ "$instalat" == "1" ]]; then
    spune "Puse deoparte de „restaureaza.sh --pune-deoparte” (rămân până hotărăște Ionuț ce se face cu ele):"
    local deoparte
    deoparte="$(puse_deoparte 2> /dev/null || true)"
    if [[ -n "$deoparte" ]]; then printf '%s\n' "$deoparte" | sed 's/^/   /'; else spune "   nimic"; fi
    spune ""
  fi
  spune "Ultima operație:"
  local ultimul
  ultimul="$(jurnalele 1)"
  if [[ -n "$ultimul" ]]; then spune "   $(starea_operatiei "$JURNALE/$ultimul")   (tot ce a spus: intretinere.sh ultima-operatie)"; else spune "   niciuna încă"; fi
  spune ""
  spune "Programarea copiei de noapte:"
  systemctl list-timers ofertare-copie.timer --no-pager 2> /dev/null | sed -n '1,2p' | sed 's/^/   /' || true
  spune "Versiunile păstrate: $(find "$VERSIUNI" -mindepth 1 -maxdepth 1 -type d -printf '%f ' 2> /dev/null)"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
