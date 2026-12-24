#!/usr/bin/env bash
set -euo pipefail
# Singura comandă îngăduită cheii cu care calculatorul din birou trage copiile (docs/FISA-SERVER.md, cap. 6 și
# cap. 10, pct. 10). Cheia e legată de acest script în authorized_keys (locul-2.sh), deci orice ar cere cel care
# intră cu ea, rulează doar ce e mai jos. Cererea vine în SSH_ORIGINAL_COMMAND și poate fi doar una din trei:
#   care                      numele, mărimea și suma de control a copiei celei noi („nume;octeți;sumă”)
#   da <nume>                 conținutul copiei (criptat)
#   confirma <nume> <sumă>    calculatorul din birou a primit copia întreagă și i-a verificat suma
# Semnul „trasă la …” (rândul „reusita” din loc2.stare) se scrie doar la o confirmare cu suma bună: o tragere
# întreruptă nu apare ca reușită. Scriptul vede doar folderul de-trimis (gemenele criptate), nimic altceva.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

TRIMIS="$COPII/de-trimis"

refuza() {
  printf 'Refuzat: cheia aceasta poate doar să tragă copia cea nouă.\n' >&2
  exit 1
}

# numele unei gemene: fără cale, cu forma știută, existentă în folderul de-trimis
geamana_buna() {
  local nume="$1"
  [[ "$nume" == *.tar.gpg ]] || return 1
  nume_de_copie_bun "$nume" || return 1
  [[ -f "$TRIMIS/$nume" && -f "$TRIMIS/$nume.sha256" ]]
}

cea_noua() {
  [[ -d "$TRIMIS" ]] || return 0
  find "$TRIMIS" -maxdepth 1 -type f -name '*.tar.gpg' -printf '%f\n' | sort | tail -n 1
}

principal() {
  local cerere="${SSH_ORIGINAL_COMMAND:-}" parti=()
  [[ "$cerere" =~ ^[A-Za-z0-9._\ -]+$ ]] || refuza
  read -r -a parti <<< "$cerere"
  case "${parti[0]:-}" in
    care)
      [[ "${#parti[@]}" == 1 ]] || refuza
      local nume
      nume="$(cea_noua)"
      [[ -n "$nume" ]] || return 0
      geamana_buna "$nume" || refuza
      printf '%s;%s;%s\n' "$nume" "$(stat -c %s "$TRIMIS/$nume")" "$(tr -d '\r\n ' < "$TRIMIS/$nume.sha256")"
      ;;
    da)
      [[ "${#parti[@]}" == 2 ]] || refuza
      geamana_buna "${parti[1]}" || refuza
      cat "$TRIMIS/${parti[1]}"
      ;;
    confirma)
      [[ "${#parti[@]}" == 3 ]] || refuza
      geamana_buna "${parti[1]}" || refuza
      [[ "${parti[2]}" =~ ^[0-9a-f]{64}$ ]] || refuza
      if [[ "${parti[2]}" == "$(tr -d '\r\n ' < "$TRIMIS/${parti[1]}.sha256")" ]]; then
        scrie_stare 2 reusita "$(stat -c %s "$TRIMIS/${parti[1]}")"
        acum_iso > "$TRIMIS/${parti[1]}.trasa"
      else
        scrie_stare 2 esuata 0
        printf 'Suma de control nu se potrivește: copia nu e socotită trasă.\n' >&2
        exit 1
      fi
      ;;
    *) refuza ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
