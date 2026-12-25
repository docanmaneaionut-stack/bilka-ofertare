#!/usr/bin/env bash
set -euo pipefail
# Dovada datelor DE PROBĂ cu care merge aplicația, la cerere (planul S36, punctul 3, pașii R1 și R7): numărul de
# rânduri și suma de control a fiecărui tabel, migrările, contoarele seriilor, fișierele — scoase de același
# scripts/mutare/dovada.mjs ca la mutare. Doar citește. Dovezile (numărători și sume, fără conținut) rămân în
# folderul mutării, în „dovezi”, citibile doar de root.
#   dovada.sh fa <nume>            scoate dovada de acum și o ține minte sub numele dat (litere mici, cifre, liniuță)
#   dovada.sh compara <a> <b>      compară două dovezi ținute minte; iese cu 0 doar dacă sunt la fel
# Refuzat pe un server cu date reale (acolo dovada o scoate doar muta-datele.sh, în ziua mutării). „fa” cere ca
# aplicația să meargă și nu suprascrie o dovadă cu același nume.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

DOVEZI="$MUTARE/dovezi"

nume_bun() {
  [[ "${1:-}" =~ ^[a-z0-9-]+$ ]] || opreste "numele dovezii: doar litere mici, cifre și liniuță."
}

principal() {
  cere_root
  refuza_pe_date_reale "dovada la cerere"
  [[ -f "$CURENTA/instalare/compose.yml" ]] || opreste "nu e instalată nicio versiune."
  case "${1:-}" in
    fa)
      nume_bun "${2:-}"
      local in_lucru lucru fisier="dovada-stare-$2.json"
      if in_lucru="$(operatia_in_lucru)"; then refuza_operatia "$in_lucru"; fi
      [[ -n "$(compunere ps --quiet --status running aplicatie)" ]] || opreste "aplicația nu merge: dovada se scoate din datele cu care merge aplicația."
      [[ ! -e "$DOVEZI/$fisier" ]] || opreste "există deja o dovadă cu numele „$2”: alege alt nume."
      umask 077
      mkdir -p "$MUTARE" "$DOVEZI"
      chmod 700 "$MUTARE" "$DOVEZI"
      # folderul de lucru e, cât lucrează containerul, al utilizatorului fără drepturi al imaginii (1000)
      lucru="$MUTARE/dovada-in-lucru"
      rm -rf "$lucru"
      install -d -m 700 -o 1000 -g 1000 "$lucru"
      if ! compunere run --rm --no-deps -T -v "$lucru:/mutare:rw" aplicatie node scripts/mutare/dovada.mjs baza --iesire "/mutare/$fisier"; then
        rm -rf "$lucru"
        opreste "dovada nu a ieșit."
      fi
      [[ -f "$lucru/$fisier" ]] || { rm -rf "$lucru"; opreste "dovada nu a ajuns în folderul mutării."; }
      mv "$lucru/$fisier" "$DOVEZI/$fisier"
      rm -rf "$lucru"
      chown root:root "$DOVEZI/$fisier"
      chmod 600 "$DOVEZI/$fisier"
      spune "Dovada „$2” e ținută minte (suma ei de control: $(sha256sum "$DOVEZI/$fisier" | cut -c1-16)…)."
      ;;
    compara)
      nume_bun "${2:-}"
      nume_bun "${3:-}"
      local a="dovada-stare-$2.json" b="dovada-stare-$3.json" cod=0
      [[ -f "$DOVEZI/$a" ]] || opreste "nu am nicio dovadă cu numele „$2”."
      [[ -f "$DOVEZI/$b" ]] || opreste "nu am nicio dovadă cu numele „$3”."
      local in_lucru lucru="$MUTARE/dovada-in-lucru"
      if in_lucru="$(operatia_in_lucru)"; then refuza_operatia "$in_lucru"; fi
      # copii ale celor două dovezi, într-un folder al utilizatorului fără drepturi al imaginii, date doar la citit
      rm -rf "$lucru"
      install -d -m 700 -o 1000 -g 1000 "$lucru"
      install -m 600 -o 1000 -g 1000 "$DOVEZI/$a" "$DOVEZI/$b" "$lucru/"
      compunere run --rm --no-deps -T -e "DOVADA_NUME_A=$2" -e "DOVADA_NUME_B=$3" -v "$lucru:/mutare:ro" aplicatie node scripts/mutare/dovada.mjs compara "/mutare/$a" "/mutare/$b" || cod=$?
      rm -rf "$lucru"
      return "$cod"
      ;;
    *) opreste "folosire: dovada.sh fa <nume> | compara <a> <b>" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
