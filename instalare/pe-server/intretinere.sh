#!/usr/bin/env bash
set -euo pipefail
# Întreținerea de zi cu zi, pentru situațiile din README („ce faci când”). Nu atinge datele: nici baza, nici folderul
# de date, nici copiile. (Singurul lucru pe care îl șterge: un export rămas în folderul mutării — „scoate-exporturile”.)
#   intretinere.sh jurnal <baza|aplicatie|proxy> [rânduri]   ultimele rânduri din jurnalul unui serviciu (80)
#   intretinere.sh reporneste <baza|aplicatie|proxy|tot>     repornește un serviciu sau pe toate
#   intretinere.sh reporneste-serverul                       repornește serverul întreg (când sistemul o cere, după
#                                                            o actualizare: stare.sh o spune)
#   intretinere.sh ultima-operatie                           tot ce a spus ultima operație (instalare, copie,
#                                                            restaurare…) și cum s-a încheiat — de aici se află
#                                                            ce s-a întâmplat când legătura a căzut la mijloc
#   intretinere.sh operatii                                  ultimele operații, câte un rând: când, care, cum
#   intretinere.sh ordonarea [valoare]                       arată ordonarea bazei (setarea și ce poartă baza
#                                                            aplicației); cu o valoare (und, ro, en-US…) schimbă
#                                                            SETAREA — o primesc bazele goale făcute de acum
#                                                            încolo; baza care există rămâne cum e
#   intretinere.sh spatiu                                    ce ocupă discul: copii, versiuni, Docker
#   intretinere.sh curata-docker                             șterge ce a rămas de la construiri: imagini fără nume
#                                                            și resturi de construire (niciodată volume)
#   intretinere.sh scoate-exporturile                        șterge exporturile rămase în folderul mutării după o
#                                                            mutare întreruptă (poartă parolele criptate ale
#                                                            conturilor; stare.sh spune dacă a rămas vreunul);
#                                                            dovezile — numărători și sume — rămân. Nu cât merge o
#                                                            operație (pct. 54.2)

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
    ordonarea)
      if [[ -n "${2:-}" ]]; then
        ordonare_buna "$2" || opreste "„$2” nu arată a ordonare ICU (de pildă: und, ro, en-US)."
        # baza trebuie să o cunoască: altfel prima bază goală făcută cu ea ar da greș, în mijlocul unei mutări
        local utilizator cunoscuta
        utilizator="$(cere_setare BAZA_UTILIZATOR)"
        cunoscuta="$(compunere exec -T baza psql -U "$utilizator" -d postgres -At -c "SELECT count(*) FROM pg_collation WHERE collprovider = 'i' AND collname = '$2-x-icu'" | tr -d '\r\n ')"
        [[ "$cunoscuta" == "1" ]] || opreste "baza nu cunoaște ordonarea „$2” (nu e printre ordonările ICU ale acestui PostgreSQL)."
        pune_setare_daca_lipseste BAZA_ORDONARE "$ORDONARE_IMPLICITA"
        local alaturat="$FISIER_SETARI.nou.$$"
        (umask 077 && sed "s/^BAZA_ORDONARE=.*$/BAZA_ORDONARE=$2/" "$FISIER_SETARI" > "$alaturat")
        chmod 600 "$alaturat"
        mv -f "$alaturat" "$FISIER_SETARI"
        spune "Setarea e acum: $2. O primesc bazele goale făcute de acum încolo (restaureaza.sh --pune-deoparte, restaurarea de probă, baza de test)."
      fi
      spune "Ordonarea bazei — setarea serverului: $(ordonarea_bazei)"
      spune "Baza aplicației a fost făcută cu: $(ordonarea_unei_baze "$(cere_setare BAZA_NUME)" 2> /dev/null || printf '?')"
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
    scoate-exporturile)
      # nu cât merge o operație: mutarea își citește exportul chiar din acest folder
      local in_lucru
      if in_lucru="$(operatia_in_lucru)"; then refuza_operatia "$in_lucru"; fi
      local export scoase=0
      if [[ -d "$MUTARE" ]]; then
        while IFS= read -r -d '' export; do
          shred -u "$export" 2> /dev/null || rm -f "$export"
          [[ ! -e "$export" ]] || opreste "un export nu a putut fi șters din folderul mutării."
          scoase=$((scoase + 1))
        done < <(find "$MUTARE" -type f -name '*.zip' -print0)
      fi
      if [[ "$scoase" == "0" ]]; then spune "Niciun export de scos: folderul mutării nu ține niciunul."; else spune "Am scos $(if [[ "$scoase" == "1" ]]; then printf '1 export'; else printf '%s exporturi' "$scoase"; fi) din folderul mutării. Dovezile (numărători și sume) au rămas."; fi
      ;;
    *) opreste "folosire: intretinere.sh jurnal <serviciu> [rânduri] | reporneste <serviciu|tot> | reporneste-serverul | ultima-operatie | operatii | ordonarea [valoare] | spatiu | curata-docker | scoate-exporturile" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
