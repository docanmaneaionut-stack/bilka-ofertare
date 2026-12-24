#!/usr/bin/env bash
set -euo pipefail
# Scrie fișierul de legătură al serverului (config_roofdata_app, în folderul .ssh al contului): singurul loc în care
# stă adresa serverului. Din el o iau toate celelalte scripturi. Nu se leagă la server și nu schimbă nimic pe el.
#   leaga-serverul.sh <adresa-serverului>
# Se rulează o dată — și din nou doar când serverul își schimbă adresa (alt furnizor).

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

# calea unui fișier din folderul .ssh al contului, scrisă cum o înțelege orice ssh (cu „~”); altundeva, întreagă
cale_pentru_ssh() {
  local cale="$1"
  if [[ "$SETARI_BIROU" == "$HOME/.ssh" ]]; then printf "~/.ssh/%s" "$(basename "$cale")"; else printf "%s" "$cale"; fi
}

scrie_legatura() {
  local adresa="$1"
  [[ "$adresa" =~ ^[A-Za-z0-9]([A-Za-z0-9.:-]*[A-Za-z0-9])?$ ]] || opreste "adresa serverului nu arată a adresă: $adresa"
  mkdir -p "$SETARI_BIROU"
  {
    printf '# Legătura softului de ofertare cu serverul lui. Făcut de instalare/de-la-birou/leaga-serverul.sh.\n'
    printf 'Host %s %s\n' "$GAZDA" "$GAZDA_COPII"
    printf '  HostName %s\n' "$adresa"
    printf '  User root\n'
    printf '  IdentitiesOnly yes\n'
    printf '  UserKnownHostsFile "%s"\n' "$(cale_pentru_ssh "$FISIER_AMPRENTE")"
    printf '  StrictHostKeyChecking yes\n'
    printf '  PasswordAuthentication no\n'
    printf '  KbdInteractiveAuthentication no\n'
    printf '  BatchMode yes\n'
    printf '  ConnectTimeout 20\n'
    printf '  ServerAliveInterval 30\n'
    printf 'Host %s\n' "$GAZDA"
    printf '  IdentityFile "%s"\n' "$(cale_pentru_ssh "$CHEIE")"
    printf 'Host %s\n' "$GAZDA_COPII"
    printf '  IdentityFile "%s"\n' "$(cale_pentru_ssh "$CHEIE_TRAGERE")"
  } > "$CONFIG_SSH.nou"
  mv -f "$CONFIG_SSH.nou" "$CONFIG_SSH"
}

principal() {
  [[ -n "${1:-}" ]] || opreste "folosire: leaga-serverul.sh <adresa-serverului>"
  scrie_legatura "$1"
  spune "Fișierul de legătură e scris: $CONFIG_SSH"
  spune "Serverul: $(adresa_serverului). Amprenta lui se ține în $FISIER_AMPRENTE."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
