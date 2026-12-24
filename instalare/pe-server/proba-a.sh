#!/usr/bin/env bash
set -euo pipefail
# Proba A, partea de pe server (docs/FISA-SERVER.md, cap. 7): ce mașină e și cât de repede scrie și socotește.
#   proba-a.sh
# Scrie valorile brute pe ecran și în folderul probei. Nu schimbă nimic pe server (fișierul de încercare al
# scrierilor e șters la sfârșit). Pragurile după care se judecă cifrele sunt în docs/ANALIZA-FURNIZOR-SERVER.md,
# cap. 5 — aici doar se măsoară. Drumul de la birou la server se măsoară de la birou (de-la-birou/proba-a4.sh).

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

DURATA_SCRIERI=30
DURATA_PROCESOR=20

masina() {
  spune "== A1. Mașina =="
  spune "sistemul: $(grep -m1 -E '^PRETTY_NAME=' /etc/os-release | cut -d= -f2 | tr -d '"'), nucleul $(uname -r)"
  spune "virtualizarea: $(systemd-detect-virt 2> /dev/null || printf 'necunoscută')"
  lscpu | grep -E '^(Model name|Vendor ID|CPU family|Model|Stepping|CPU\(s\)|Thread\(s\) per core|Core\(s\) per socket|Socket\(s\)|CPU MHz|BogoMIPS|Hypervisor vendor|L2 cache|L3 cache):' || true
  spune "nuclee văzute: $(nproc)"
  free -m
  df -h --output=source,fstype,size,used,avail,target /
}

scrieri() {
  local folder="$PROBA/scrieri-de-proba"
  spune ""
  spune "== A2. Scrieri mici, sincronizate pe disc, pe secundă ($DURATA_SCRIERI s) =="
  rm -rf "$folder"
  mkdir -p "$folder"
  fio --name=scrieri-sincronizate --directory="$folder" --rw=write --bs=4k --size=64m --fsync=1 --runtime="$DURATA_SCRIERI" --time_based --group_reporting | grep -E 'IOPS=|sync \(|99\.00th|lat \(' || true
  rm -rf "$folder"
}

procesor() {
  spune ""
  spune "== A3. Procesorul, pe un singur fir ($DURATA_PROCESOR s) =="
  sysbench cpu --threads=1 --time="$DURATA_PROCESOR" run | grep -E 'events per second|total number of events|total time' || true
}

principal() {
  cere_root
  mkdir -p "$PROBA"
  {
    spune "Proba A — $(acum_iso)"
    masina
    scrieri
    procesor
  } 2>&1 | tee "$PROBA/proba-a.txt"
  spune ""
  spune "Valorile brute: $PROBA/proba-a.txt"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
