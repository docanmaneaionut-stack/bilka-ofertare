#!/usr/bin/env bash
set -euo pipefail
# Trimite o versiune a softului pe server și o instalează (docs/FISA-SERVER.md, cap. 4 și cap. 10, pct. 21).
#   trimite-versiunea.sh <commit>                   trimite, instalează, arată rezultatul și sănătatea
#   trimite-versiunea.sh <commit> --doar-uneltele   doar arhiva și scripturile serverului, fără instalare
#                                                   (prima dată, înainte de pregateste-sistemul.sh)
# Se rulează din depozit. Refuză dacă sunt modificări necomise și refuză orice altceva decât un commit: pe server
# pleacă doar arhiva unui commit („git archive”), făcută din folderele hotărâte în comun.sh. Nimic din datele reale
# nu pleacă de pe calculatorul din birou: server/data, fișierele .env și copiile nu sunt în git, deci nu au cum să
# ajungă în arhivă. Arhiva poartă versiunea commitului (fișierul VERSIUNE).
# DUPĂ MUTARE (docs/FISA-SERVER.md, cap. 8.6; planul S36, punctul 6): pe serverul cu date reale ajunge doar ce e pe
# GitHub. Scriptul întreabă întâi serverul ce fel de date poartă (stare.sh date); la „reale” aduce starea de pe
# GitHub și refuză un commit care nu e pe origin/main — și la --doar-uneltele. Dacă serverul nu răspunde limpede
# sau GitHub nu răspunde, refuză: nu presupune.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

FOLDER_DE_LUCRU=""

principal() {
  local cerut="${1:-}" fel="${2:-}"
  [[ -n "$cerut" ]] || opreste "folosire: trimite-versiunea.sh <commit> [--doar-uneltele]"
  [[ -z "$fel" || "$fel" == "--doar-uneltele" ]] || opreste "argument necunoscut: $fel"

  local depozit
  depozit="$(git rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."
  cd "$depozit"
  [[ -z "$(git status --porcelain)" ]] || opreste "sunt modificări necomise în depozit: comite-le sau dă-le la o parte, apoi încearcă din nou."

  local commit scurt
  commit="$(git rev-parse --verify --quiet "${cerut}^{commit}" 2> /dev/null)" || opreste "„$cerut” nu e un commit al acestui depozit."
  [[ "$cerut" != *:* ]] || opreste "„$cerut” nu e un commit."
  scurt="$(git rev-parse --short "$commit")"
  cere_legatura

  local felul
  felul="$(pe_server "if [ -x '$UNELTE_SERVER/pe-server/stare.sh' ]; then '$UNELTE_SERVER/pe-server/stare.sh' date; else echo fara-unelte; fi" | tr -d '\r\n ')" || opreste "serverul nu a spus ce fel de date poartă: nu trimit nimic."
  case "$felul" in
    # un server gol, fără scripturi încă, sau unul cu date de probă: se trimite orice commit
    fara-unelte | de-proba) ;;
    reale)
      git fetch --quiet origin main || opreste "serverul poartă date reale, iar GitHub nu răspunde: nu pot vedea dacă $scurt e pe origin/main, deci nu trimit nimic."
      git merge-base --is-ancestor "$commit" origin/main || opreste "serverul poartă date reale: pe el ajunge doar ce e pe GitHub, iar commitul $scurt nu e pe origin/main (fă întâi push)."
      spune "Serverul poartă date reale: commitul $scurt e pe origin/main."
      ;;
    *) opreste "serverul nu a spus limpede ce fel de date poartă: nu trimit nimic." ;;
  esac

  local arhiva nume
  nume="ofertare-$scurt.tar.gz"
  FOLDER_DE_LUCRU="$(mktemp -d)"
  trap 'rm -rf "$FOLDER_DE_LUCRU"' EXIT
  arhiva="$FOLDER_DE_LUCRU/$nume"
  # arhiva e făcută din commit, cu fișierele așa cum stau în depozit (sfârșit de rând LF, oricum ar fi pus Git aici)
  git -c core.autocrlf=false archive --format=tar.gz --output="$arhiva" "$commit" -- "${CE_INTRA_IN_ARHIVA[@]}" || opreste "nu am putut face arhiva commitului $scurt."
  # versiunea din arhivă trebuie să fie chiar commitul trimis
  [[ "$(tar -xzOf "$arhiva" VERSIUNE | cut -d' ' -f1)" == "$scurt" ]] || opreste "arhiva nu poartă versiunea commitului $scurt (fișierul VERSIUNE)."
  spune "Arhiva commitului $scurt: $(du -h "$arhiva" | cut -f1), $(tar -tzf "$arhiva" | grep -c -v '/$') fișiere."

  spune "O trimit pe server…"
  pe_server "mkdir -p '$ARHIVE_SERVER' && chmod 700 '$ARHIVE_SERVER'"
  scp -q -F "$CONFIG_SSH" "$arhiva" "$GAZDA:$ARHIVE_SERVER/"
  # scripturile serverului (folderul instalare/ din arhivă) se pun la locul lor, mereu cele ale versiunii trimise
  pe_server "set -e; rm -rf '$UNELTE_SERVER.nou'; mkdir -p '$UNELTE_SERVER.nou'; tar -xzf '$ARHIVE_SERVER/$nume' -C '$UNELTE_SERVER.nou' --strip-components=1 instalare; chmod -R go-w '$UNELTE_SERVER.nou'; chmod 755 '$UNELTE_SERVER.nou'/pe-server/*.sh; rm -rf '$UNELTE_SERVER'; mv '$UNELTE_SERVER.nou' '$UNELTE_SERVER'"

  if [[ "$fel" == "--doar-uneltele" ]]; then
    spune "Arhiva și scripturile serverului sunt pe server. Nu am instalat nimic."
    return 0
  fi

  spune "Pornesc instalarea…"
  local cod=0
  pe_server "$UNELTE_SERVER/pe-server/instaleaza-versiunea.sh $ARHIVE_SERVER/$nume" || cod=$?

  # sănătatea, întrebată din afară, prin adresa aplicației
  local adresa
  adresa="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh adresa" 2> /dev/null | tr -d '\r\n ' || true)"
  if [[ -n "$adresa" ]]; then
    spune "Ce răspunde https://$adresa/api/sanatate, de la birou:"
    curl -sS --max-time 20 "https://$adresa/api/sanatate" || spune "   NU răspunde."
    spune ""
  fi
  [[ "$cod" == "0" ]] || opreste "instalarea NU a reușit (vezi mai sus ce a spus serverul)."
  spune "Gata: pe server merge versiunea $scurt."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
