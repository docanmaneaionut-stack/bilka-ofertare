#!/usr/bin/env bash
set -euo pipefail
# Proba B, pe server (docs/FISA-SERVER.md, cap. 7 și cap. 10, pct. 27): scriptul de măsurare (M1) rulat chiar pe
# server, din containerul aplicației, spre aplicația însăși — fără drumul prin internet.
#   proba-b.sh           măsoară și lasă valorile brute în folderul probei; cât ține măsurătoarea notează și
#                        memoria (regula lui B5 cere „memoria ocupată sub 75 %”): a serverului — totalul și cel mai
#                        mic „disponibil” — și a containerului aplicației, față de limita lui, cu vârful ținut
#                        de sistem (memory.peak), dacă există
#   proba-b.sh parola    dă parola contului de măsurătoare, pentru măsurătoarea pornită de la birou: e citită prin
#                        SSH direct în mediul comenzii de acolo (de-la-birou/masoara-b.sh) și nu se afișează
# Parola contului de măsurătoare stă doar în fișierul de setări al serverului; ajunge la script prin mediul comenzii,
# niciodată prin linia de comandă.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

CONT_DE_MASURATOARE="agent1@proba.local"
ETICHETA_MASURATORII="server"
INTERVAL_MEMORIE=2

# ---------------------------------------------------------------- memoria, cât ține măsurătoarea (decizia 36)
# un rând: când;memoria serverului (kB);cea disponibilă (kB);cât ocupă containerul aplicației (octeți);limita lui
rand_de_memorie() {
  local meminfo="$1" cgroup="$2" total disponibil container="" limita=""
  total="$(awk '$1 == "MemTotal:" { print $2 }' "$meminfo")"
  disponibil="$(awk '$1 == "MemAvailable:" { print $2 }' "$meminfo")"
  if [[ -r "$cgroup/memory.current" ]]; then container="$(tr -d '\r\n ' < "$cgroup/memory.current")"; fi
  if [[ -r "$cgroup/memory.max" ]]; then limita="$(tr -d '\r\n ' < "$cgroup/memory.max")"; fi
  printf '%s;%s;%s;%s;%s\n' "$(acum_iso)" "$total" "$disponibil" "$container" "$limita"
}

# folderul în care sistemul ține socoteala memoriei containerului aplicației (cgroup), văzut de pe server
cgroup_al_aplicatiei() {
  local id pid cale
  id="$(compunere ps --quiet aplicatie | head -n 1)"
  [[ -n "$id" ]] || return 1
  pid="$(docker inspect --format '{{.State.Pid}}' "$id")"
  cale="$(awk -F ':' '$1 == "0" { print $3 }' "/proc/$pid/cgroup")"
  [[ -n "$cale" ]] || return 1
  printf '/sys/fs/cgroup%s' "$cale"
}

# Vârful ținut de sistem pentru containerul aplicației (memory.peak), dacă sistemul îl ține: citirea din
# INTERVAL_MEMORIE în INTERVAL_MEMORIE secunde poate sări peste vârful unui PDF (decizia 44 d). E vârful de la
# pornirea containerului, nu doar din timpul măsurătorii — de aceea se spune lângă el.
varf_tinut_de_sistem() {
  local cgroup="$1"
  if [[ -r "$cgroup/memory.peak" ]]; then tr -d '\r\n ' < "$cgroup/memory.peak"; fi
}

# rulează în fundal cât ține măsurătoarea: câte un rând la INTERVAL_MEMORIE secunde, până apare semnul de oprire
urmareste_memoria() {
  local iesire="$1" semn="$2" cgroup="$3"
  while [[ ! -e "$semn" ]]; do
    rand_de_memorie /proc/meminfo "$cgroup" >> "$iesire"
    sleep "$INTERVAL_MEMORIE"
  done
}

rezumat_memorie() {
  local csv="$1" varf_sistem="${2:-}"
  awk -F ';' -v varf_sistem="$varf_sistem" '
    NR == 1 { total = $2; minim = $3 }
    {
      n++
      if ($3 + 0 < minim + 0) minim = $3
      if ($4 != "" && $4 + 0 > varf + 0) varf = $4
      if ($5 != "") limita = $5
    }
    END {
      printf "citiri: %d\n", n
      if (n == 0) exit
      printf "memoria serverului: %d MB\n", total / 1024
      printf "cel mai mic „disponibil”: %d MB — memoria ocupată a ajuns la %.1f %%\n", minim / 1024, 100 * (total - minim) / total
      if (varf + 0 > 0 && limita ~ /^[0-9]+$/) printf "vârful containerului aplicației: %d MB din limita de %d MB (%.1f %%)\n", varf / 1048576, limita / 1048576, 100 * varf / limita
      else if (varf + 0 > 0) printf "vârful containerului aplicației: %d MB (fără limită)\n", varf / 1048576
      else printf "memoria containerului aplicației: necitită\n"
      if (varf_sistem ~ /^[0-9]+$/ && limita ~ /^[0-9]+$/) printf "vârful ținut de sistem (memory.peak, de la pornirea containerului): %d MB din limita de %d MB (%.1f %%)\n", varf_sistem / 1048576, limita / 1048576, 100 * varf_sistem / limita
      else if (varf_sistem ~ /^[0-9]+$/) printf "vârful ținut de sistem (memory.peak, de la pornirea containerului): %d MB (fără limită)\n", varf_sistem / 1048576
      else printf "vârful ținut de sistem (memory.peak): nu există pe acest sistem\n"
    }' "$csv"
}

# O măsurătoare nouă nu scrie peste cea dinainte: valorile ei brute rămân, cu clipa lor în nume.
pastreaza_masuratoarea_dinainte() {
  local coada fisier clipa
  [[ -f "$PROBA/$ETICHETA_MASURATORII.json" ]] || return 0
  clipa="$(date -r "$PROBA/$ETICHETA_MASURATORII.json" +%Y-%m-%d_%H%M%S)"
  for coada in .json -memorie.csv -memorie.txt; do
    fisier="$PROBA/$ETICHETA_MASURATORII$coada"
    if [[ -f "$fisier" ]]; then mv -n "$fisier" "$PROBA/$ETICHETA_MASURATORII-$clipa$coada"; fi
  done
}

principal() {
  cere_root
  # contul de măsurătoare și oferta lungă sunt ale datelor de probă: pe date reale nu au ce căuta
  refuza_pe_date_reale "măsurătoarea B"
  if [[ "${1:-}" == "parola" ]]; then
    cere_setare PROBA_PAROLA
    printf '\n'
    return 0
  fi
  # ca operație, abia după ramura „parola”: parola de măsurătoare nu are ce căuta într-un jurnal
  ca_operatie proba-b "$@"
  mkdir -p "$PROBA"
  pastreaza_masuratoarea_dinainte
  local iesire="/tmp/masuratoare-b-$ETICHETA_MASURATORII.json" memorie="$PROBA/$ETICHETA_MASURATORII-memorie.csv" semn urmaritor cod=0 cgroup varf
  export PROBA_PAROLA
  PROBA_PAROLA="$(cere_setare PROBA_PAROLA)"
  semn="$(mktemp -u "$PROBA/.memorie-gata.XXXXXX")"
  : > "$memorie"
  cgroup="$(cgroup_al_aplicatiei)" || cgroup="/nu-exista"
  urmareste_memoria "$memorie" "$semn" "$cgroup" &
  urmaritor=$!
  compunere exec -T -e PROBA_PAROLA aplicatie node scripts/proba/masoara-b.mjs --adresa http://127.0.0.1:4000 --cont "$CONT_DE_MASURATOARE" --eticheta "$ETICHETA_MASURATORII" --iesire "$iesire" || cod=$?
  unset PROBA_PAROLA
  # măsurătoarea s-a încheiat (bine sau rău): citirea memoriei se oprește
  touch "$semn"
  wait "$urmaritor" || true
  rm -f "$semn"
  [[ "$cod" == "0" ]] || opreste "măsurătoarea B nu s-a încheiat (cod $cod)."
  compunere exec -T aplicatie cat "$iesire" > "$PROBA/$ETICHETA_MASURATORII.json"
  compunere exec -T aplicatie rm -f "$iesire"
  varf="$(varf_tinut_de_sistem "$cgroup")"
  rezumat_memorie "$memorie" "$varf" | tee "$PROBA/$ETICHETA_MASURATORII-memorie.txt"
  spune "Valorile brute: $PROBA/$ETICHETA_MASURATORII.json; memoria: $memorie"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
