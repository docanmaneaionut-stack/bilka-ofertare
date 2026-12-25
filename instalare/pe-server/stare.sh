#!/usr/bin/env bash
set -euo pipefail
# Starea serverului, pe scurt (docs/FISA-SERVER.md, cap. 4). Nu schimbă nimic.
#   stare.sh           tot: versiunea, containerele, sănătatea, versiunile exacte ale imaginilor care merg, discul,
#                      copiile, ce e pus deoparte, ultima operație, programarea de noapte; spune și dacă sistemul
#                      cere o repornire
#   stare.sh adresa    doar adresa aplicației (o folosesc scripturile de la birou)
#   stare.sh date      doar felul datelor: „reale” sau „de-proba” (îl întreabă trimite-versiunea.sh)
#   stare.sh mutare    ce trebuie să știe trimite-exportul.sh înainte de a trimite ceva: versiunea, felul datelor,
#                      dacă aplicația merge, câte rânduri are baza și câte fișiere are folderul de date
#   stare.sh exporturi doar dacă în folderul mutării a rămas vreun export (câte și de când, fără nume) — un export
#                      poartă parolele criptate ale conturilor și nu are ce căuta pe server după mutare (pct. 54.2)

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

ultimul_rand() {
  local fisier="$STARE/$1"
  if [[ -s "$fisier" ]]; then tail -n 1 "$fisier"; else printf 'nicio copie încă'; fi
}

# Ce întreabă trimite-exportul.sh înainte de a trimite ceva — câte un rând „nume=valoare”, fără niciun conținut.
inaintea_mutarii() {
  printf 'versiune=%s\n' "$(versiunea_curenta)"
  printf 'date=%s\n' "$(felul_datelor)"
  if [[ ! -f "$CURENTA/instalare/compose.yml" ]]; then
    printf 'aplicatia=neinstalata\n'
    return 0
  fi
  if [[ -n "$(compunere ps --quiet --status running aplicatie 2> /dev/null)" ]]; then printf 'aplicatia=merge\n'; else printf 'aplicatia=oprita\n'; fi
  local randuri fisiere operatie
  # rândurile din toate tabelele bazei aplicației (0 și pentru o bază fără niciun tabel); „?” dacă baza nu răspunde
  randuri="$(randuri_pe_tabel "$(cere_setare BAZA_NUME)" 2> /dev/null | tr -d '\r' | awk -F ';' '{ s += $2 } END { print s + 0 }')" || randuri="?"
  printf 'randuri=%s\n' "${randuri:-?}"
  fisiere="$(docker run --rm --network none -v "${PROIECT}_date:/date:ro" "$(imaginea_bazei)" bash -c "find /date -mindepth 1 | wc -l" 2> /dev/null | tr -d '\r\n ')" || fisiere="?"
  printf 'fisiere=%s\n' "${fisiere:-?}"
  if operatie="$(operatia_in_lucru)"; then printf 'operatie=%s\n' "${operatie%.jurnal}"; else printf 'operatie=niciuna\n'; fi
}

# Un export rămas în folderul mutării după o mutare întreruptă (serverul repornit, scriptul oprit la mijloc) poartă
# parolele criptate ale conturilor: se spune câte sunt și de când e cel mai vechi — fără nume (pct. 54.2).
exporturi_ramase() {
  local cate=0 vechi=""
  if [[ -d "$MUTARE" ]]; then
    cate="$(find "$MUTARE" -type f -name '*.zip' | wc -l | tr -d ' ')"
    vechi="$(find "$MUTARE" -type f -name '*.zip' -printf '%TY-%Tm-%Td %TH:%TM\n' | sort | head -n 1)"
  fi
  if [[ "$cate" == "0" ]]; then
    spune "Exporturi rămase în folderul mutării: niciunul."
  else
    spune "ATENȚIE: în folderul mutării $(if [[ "$cate" == "1" ]]; then printf 'a rămas 1 export'; else printf 'au rămas %s exporturi' "$cate"; fi) (cel mai vechi: din $vechi). Poartă parolele criptate ale conturilor: intretinere.sh scoate-exporturile (README, „un export rămas pe server”)."
  fi
}

principal() {
  cere_root
  if [[ "${1:-}" == "adresa" ]]; then
    setare ADRESA_APLICATIEI || true
    printf '\n'
    return 0
  fi
  if [[ "${1:-}" == "date" ]]; then
    felul_datelor
    printf '\n'
    return 0
  fi
  if [[ "${1:-}" == "mutare" ]]; then
    inaintea_mutarii
    return 0
  fi
  if [[ "${1:-}" == "exporturi" ]]; then
    exporturi_ramase
    return 0
  fi
  spune "Versiunea care merge: $(versiunea_curenta) (din $(setare DATA "$FISIER_VERSIUNE" 2> /dev/null || printf '?'))"
  spune "Adresa: $(setare ADRESA_APLICATIEI || printf 'nepusă')"
  if [[ "$(felul_datelor)" == "reale" ]]; then
    spune "Datele: REALE, mutate la $(setare MUTATE_LA "$FISIER_DATE_REALE" || printf '?') — de la birou pleacă spre server doar ce e pe GitHub (origin/main)."
  else
    spune "Datele: de probă."
  fi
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
    spune ""
    spune "Ordonarea bazei: setarea serverului — $(ordonarea_bazei); baza aplicației a fost făcută cu — $(ordonarea_unei_baze "$(cere_setare BAZA_NUME)" 2> /dev/null || printf '?')"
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
  exporturi_ramase
  spune ""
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
