#!/usr/bin/env bash
set -euo pipefail
# Proba C, partea de pe server (docs/FISA-SERVER.md, cap. 7): 48 de ore de urmărire.
#   proba-c.sh porneste [ore]   pornește măsurarea procesorului luat de vecini („steal”), din minut în minut (48 h);
#                               valorile unei rulări dinainte sunt puse deoparte sub alt nume; refuză cât merge una
#   proba-c.sh rezumat          câte minute au fost măsurate, câte peste 1 % și peste 5 %, maximul
#   proba-c.sh opreste          oprește măsurarea și îi scoate programarea — de rulat la sfârșitul probei, ca pe
#                               server să nu rămână nimic programat în afara copiei de noapte
#   proba-c.sh repornire        repornirea intenționată a serverului (timpul până revine se măsoară de la birou)
#   proba-c.sh restaurare       o copie făcută acum și restaurată de probă (într-o bază și un folder de probă)
# Aplicația întrebată din minut în minut din afara serverului: de-la-birou/urmareste-48h.sh.
# Valorile brute rămân în folderul probei: steal.csv (când;procent), repornire.txt.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

SERVICIU="ofertare-proba-c.service"
FISIER_STEAL="$PROBA/steal.csv"
FISIER_INCEPUT="$PROBA/proba-c.inceput"
ORE_IMPLICITE=48

# timpul total și cel luat de vecini, din /proc/stat: „total steal”
citeste_procesorul() {
  awk '$1 == "cpu" { total = 0; for (i = 2; i <= 9; i++) total += $i; print total, $9 }' /proc/stat
}

masoara() {
  local ore="${1:-$ORE_IMPLICITE}" inceput sfarsit total_a steal_a total_b steal_b
  mkdir -p "$PROBA"
  # la o repornire a serverului măsurarea își continuă cele 48 de ore, nu le ia de la capăt
  [[ -s "$FISIER_INCEPUT" ]] || date +%s > "$FISIER_INCEPUT"
  inceput="$(cat "$FISIER_INCEPUT")"
  sfarsit=$((inceput + ore * 3600))
  read -r total_a steal_a < <(citeste_procesorul)
  while (($(date +%s) < sfarsit)); do
    sleep 60
    read -r total_b steal_b < <(citeste_procesorul)
    awk -v cand="$(acum_iso)" -v t="$((total_b - total_a))" -v s="$((steal_b - steal_a))" 'BEGIN { if (t > 0) printf "%s;%.3f\n", cand, 100 * s / t }' >> "$FISIER_STEAL"
    total_a="$total_b"
    steal_a="$steal_b"
  done
}

# Valorile unei rulări dinainte nu se amestecă cu cele noi (decizia 36): sunt puse deoparte sub alt nume, nu șterse.
pune_deoparte_rularea_dinainte() {
  local stampila fisier nou
  stampila="$(date +%Y%m%d_%H%M%S)"
  for fisier in "$FISIER_STEAL" "$FISIER_INCEPUT"; do
    [[ -e "$fisier" ]] || continue
    nou="${fisier%.*}-pana-la-$stampila.${fisier##*.}"
    mv "$fisier" "$nou"
    spune "Valorile rulării dinainte: $nou"
  done
}

porneste() {
  local ore="${1:-$ORE_IMPLICITE}"
  [[ "$ore" =~ ^[0-9]+$ ]] || opreste "numărul de ore nu e un număr: $ore"
  ! systemctl is-active --quiet "$SERVICIU" || opreste "măsurarea merge deja: oprește-o întâi (proba-c.sh opreste), apoi pornește-o din nou."
  mkdir -p "$PROBA"
  pune_deoparte_rularea_dinainte
  printf '[Unit]\nDescription=Proba C: procesorul luat de vecini, din minut in minut\n\n[Service]\nType=simple\nExecStart=%s masoara %s\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\n' "$UNELTE/pe-server/proba-c.sh" "$ore" > "/etc/systemd/system/$SERVICIU"
  systemctl daemon-reload
  systemctl enable --now "$SERVICIU" > /dev/null
  spune "Măsurarea a pornit: $ore ore, câte un rând pe minut în $FISIER_STEAL."
}

opreste_masurarea() {
  systemctl disable --now "$SERVICIU" > /dev/null 2>&1 || true
  rm -f "/etc/systemd/system/$SERVICIU"
  systemctl daemon-reload
  spune "Măsurarea e oprită. Valorile au rămas în $FISIER_STEAL."
}

rezumat() {
  [[ -s "$FISIER_STEAL" ]] || opreste "nu există încă valori măsurate."
  awk -F ';' '
    { n++; if ($2 > 1) peste1++; if ($2 > 5) peste5++; if ($2 > maxim) maxim = $2; suma += $2 }
    END {
      printf "minute măsurate: %d (de la %s)\n", n, prima
      printf "media: %.3f %% · maximul: %.3f %%\n", suma / n, maxim
      printf "minute peste 1 %%: %d (%.2f %% din timp)\n", peste1, 100 * peste1 / n
      printf "minute peste 5 %%: %d (%.2f %% din timp)\n", peste5, 100 * peste5 / n
    }' prima="$(head -n 1 "$FISIER_STEAL" | cut -d';' -f1)" "$FISIER_STEAL"
}

repornire() {
  mkdir -p "$PROBA"
  printf 'repornire ceruta la %s\n' "$(acum_iso)" >> "$PROBA/repornire.txt"
  spune "Repornesc serverul acum."
  systemctl reboot
}

restaurare() {
  "$AICI/copie.sh" noapte
  local ultima
  ultima="$(find "$COPII/noapte" -mindepth 1 -maxdepth 1 -type d ! -name '*.in-lucru' | sort | tail -n 1)"
  [[ -n "$ultima" ]] || opreste "nu găsesc copia abia făcută."
  "$AICI/restaureaza.sh" --de-proba "$ultima"
}

principal() {
  cere_root
  case "${1:-}" in
    porneste) porneste "${2:-}" ;;
    masoara) masoara "${2:-}" ;;
    rezumat) rezumat ;;
    opreste) opreste_masurarea ;;
    repornire) repornire ;;
    restaurare)
      ca_operatie proba-c restaurare
      restaurare
      ;;
    *) opreste "folosire: proba-c.sh porneste [ore] | rezumat | opreste | repornire | restaurare" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
