#!/usr/bin/env bash
set -euo pipefail
# Rulează, de la birou, unul dintre scripturile de pe server (docs/FISA-SERVER.md, hotărârea 14: tot ce se face pe
# server se face prin scripturile din depozit).
#   pe-server.sh <script> [argumente]      de exemplu:  pe-server.sh stare
#                                                       pe-server.sh pregateste-sistemul <adresa-aplicației>
# Scripturile sunt cele din instalare/pe-server/, puse pe server de trimite-versiunea.sh.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

principal() {
  local script="${1:-}" argument comanda
  [[ "$script" =~ ^[a-z0-9-]+$ && -f "$AICI/../pe-server/$script.sh" ]] || opreste "folosire: pe-server.sh <script> [argumente] — scripturile sunt cele din instalare/pe-server/."
  [[ "$script" != "comun" && "$script" != "da-copia" ]] || opreste "„$script” nu se rulează de mână."
  [[ "$script" != "parola-admin-general" ]] || opreste "scriptul acesta îl pornește doar Ionuț, cu dublu clic pe parola-admin-general.cmd."
  shift
  # parola contului de măsurătoare nu se cere pe ecran: o citește doar masoara-b.sh, direct în mediul comenzii
  [[ "$script" != "proba-b" || "${1:-}" != "parola" ]] || opreste "parola contului de măsurătoare nu se afișează."
  comanda="$UNELTE_SERVER/pe-server/$script.sh"
  for argument in "$@"; do
    [[ "$argument" =~ ^[A-Za-z0-9._/:@=+-]+$ ]] || opreste "argument cu semne neașteptate: $argument"
    comanda+=" $argument"
  done
  pe_server "$comanda"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
