#!/usr/bin/env bash
set -euo pipefail
# Întreținerea de zi cu zi, pentru situațiile din README („ce faci când”). Nu atinge datele: nici baza, nici folderul
# de date, nici copiile.
#   intretinere.sh jurnal <baza|aplicatie|proxy> [rânduri]   ultimele rânduri din jurnalul unui serviciu (80)
#   intretinere.sh reporneste <baza|aplicatie|proxy|tot>     repornește un serviciu sau pe toate
#   intretinere.sh reporneste-serverul                       repornește serverul întreg (când sistemul o cere, după
#                                                            o actualizare: stare.sh o spune)
#   intretinere.sh ultima-operatie                           tot ce a spus ultima operație (instalare, copie,
#                                                            restaurare…) și cum s-a încheiat — de aici se află
#                                                            ce s-a întâmplat când legătura a căzut la mijloc
#   intretinere.sh operatii                                  ultimele operații, câte un rând: când, care, cum
#   intretinere.sh spatiu                                    ce ocupă discul: copii, versiuni, Docker
#   intretinere.sh curata-docker                             șterge ce a rămas de la construiri: imagini fără nume
#                                                            și resturi de construire (niciodată volume)

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

serviciu_bun() {
  [[ "$1" == "baza" || "$1" == "aplicatie" || "$1" == "proxy" ]] || opreste "serviciu necunoscut: ${1:-nimic} (baza, aplicatie sau proxy)."
}

principal() {
  cere_root
  case "${1:-}" in
    jurnal)
      serviciu_bun "${2:-}"
      [[ "${3:-80}" =~ ^[0-9]+$ ]] || opreste "numărul de rânduri nu e un număr."
      compunere logs --no-color --tail "${3:-80}" "$2"
      ;;
    reporneste)
      if [[ "${2:-}" == "tot" ]]; then
        compunere up --detach --no-build --force-recreate
      else
        serviciu_bun "${2:-}"
        compunere restart "$2"
      fi
      compunere ps --format 'table {{.Service}}\t{{.Status}}'
      ;;
    reporneste-serverul)
      if sistemul_cere_repornire; then spune "Sistemul cere repornirea."; else spune "Sistemul nu cere repornire; repornesc la cerere."; fi
      spune "Repornesc serverul acum. Containerele pornesc singure după repornire."
      systemctl reboot
      ;;
    ultima-operatie)
      # tot ce a spus ultima operație și cum s-a încheiat; dacă încă merge, o urmărește până la capăt
      local ultimul
      ultimul="$(jurnalele 1)"
      if [[ -z "$ultimul" ]]; then
        spune "Nicio operație încă."
        return 0
      fi
      spune "Jurnalul: $JURNALE/$ultimul"
      local cod=0
      urmareste_jurnalul "$JURNALE/$ultimul" || cod=$?
      return "$cod"
      ;;
    operatii)
      local jurnal
      while IFS= read -r jurnal; do
        [[ -n "$jurnal" ]] || continue
        spune "$(starea_operatiei "$JURNALE/$jurnal")"
      done < <(jurnalele 15)
      ;;
    spatiu)
      df -h --output=target,size,used,avail,pcent /
      spune ""
      du -sh "$COPII" "$VERSIUNI" "$ARHIVE" 2> /dev/null || true
      spune ""
      docker system df
      ;;
    curata-docker)
      docker builder prune --force > /dev/null
      docker image prune --force > /dev/null
      docker system df
      ;;
    *) opreste "folosire: intretinere.sh jurnal <serviciu> [rânduri] | reporneste <serviciu|tot> | reporneste-serverul | ultima-operatie | operatii | spatiu | curata-docker" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
