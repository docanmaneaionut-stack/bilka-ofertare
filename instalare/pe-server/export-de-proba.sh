#!/usr/bin/env bash
set -euo pipefail
# Încercarea drumului de întoarcere la birou, partea de pe server (docs/FISA-SERVER.md, cap. 8.5; planul S36,
# punctul 4, pasul R6): un export complet al datelor DE PROBĂ cu care merge aplicația — făcut de același cod ca
# butonul „Descarcă tot” (scripts/mutare/export-de-proba.ts, care refuză orice bază cu o firmă fără semnul de probă)
# — și dovada serverului, scoasă cu exportul ei (rândul de jurnal al exportului e lăsat deoparte, numit și numărat:
# cap. 10, pct. 53.1).
#   export-de-proba.sh fa        face exportul și dovada, în folderul mutării, în „intoarcere” (citibil doar de root)
#   export-de-proba.sh sterge    șterge ce a lăsat „fa” (după ce adu-intoarcerea.sh le-a adus la birou)
# Refuză: pe un server cu date reale (datele reale se exportă doar din ecran, de Ionuț, cu contul lui); dacă
# aplicația nu merge; dacă un export al întoarcerii există deja. Nu schimbă nimic în date, afară de rândul de jurnal
# al exportului — același pe care îl lasă butonul din ecran. În ieșire nu apare niciun conținut: doar numărători.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

INTOARCERE="$MUTARE/intoarcere"
EXPORT="export-de-proba-server.zip"
DOVADA="dovada-server-intoarcere.json"

principal() {
  cere_root
  refuza_pe_date_reale "exportul de probă"
  case "${1:-}" in
    fa)
      ca_operatie export-de-proba "$@"
      umask 077
      [[ -f "$CURENTA/instalare/compose.yml" ]] || opreste "nu e instalată nicio versiune."
      [[ -n "$(compunere ps --quiet --status running aplicatie)" ]] || opreste "aplicația nu merge: exportul de probă se face din datele cu care merge aplicația."
      [[ ! -e "$INTOARCERE/$EXPORT" ]] || opreste "există deja un export al întoarcerii în folderul mutării: adu-l la birou (adu-intoarcerea.sh) sau șterge-l (export-de-proba.sh sterge)."
      # folderul e, cât lucrează containerul, al utilizatorului fără drepturi al imaginii (1000); apoi doar al lui root
      mkdir -p "$MUTARE"
      chmod 700 "$MUTARE"
      rm -rf "$INTOARCERE"
      install -d -m 700 -o 1000 -g 1000 "$INTOARCERE"
      spune "1. Exportul de probă (același cod ca „Descarcă tot”)"
      compunere run --rm --no-deps -T -v "$INTOARCERE:/mutare:rw" aplicatie npx tsx scripts/mutare/export-de-proba.ts "/mutare/$EXPORT" || opreste "exportul de probă nu a ieșit."
      spune "2. Dovada serverului, cu exportul ei"
      compunere run --rm --no-deps -T -v "$INTOARCERE:/mutare:rw" aplicatie node scripts/mutare/dovada.mjs baza --export "/mutare/$EXPORT" --iesire "/mutare/$DOVADA" || opreste "dovada serverului nu a ieșit sau exportul nu mai e la zi (s-a scris ceva în bază între export și dovadă?)."
      [[ -f "$INTOARCERE/$EXPORT" && -f "$INTOARCERE/$DOVADA" ]] || opreste "exportul sau dovada nu au ajuns în folderul mutării."
      chown -R root:root "$INTOARCERE"
      chmod 700 "$INTOARCERE"
      chmod 600 "$INTOARCERE/$EXPORT" "$INTOARCERE/$DOVADA"
      spune "Gata: exportul de probă ($(du -h "$INTOARCERE/$EXPORT" | cut -f1)) și dovada sunt în folderul mutării, în „intoarcere”."
      spune "Urmează, de la birou: adu-intoarcerea.sh <folder>, apoi intoarcerea.sh; la sfârșit: pe-server.sh export-de-proba sterge."
      ;;
    sterge)
      local in_lucru
      if in_lucru="$(operatia_in_lucru)"; then refuza_operatia "$in_lucru"; fi
      if [[ -d "$INTOARCERE" ]]; then
        if [[ -f "$INTOARCERE/$EXPORT" ]]; then shred -u "$INTOARCERE/$EXPORT" 2> /dev/null || rm -f "$INTOARCERE/$EXPORT"; fi
        rm -rf "$INTOARCERE"
        spune "Am șters exportul de probă și dovada întoarcerii din folderul mutării."
      else
        spune "Nimic de șters: folderul întoarcerii nu există."
      fi
      ;;
    *) opreste "folosire: export-de-proba.sh fa | sterge" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
