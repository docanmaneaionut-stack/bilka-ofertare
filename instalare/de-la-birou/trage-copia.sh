#!/usr/bin/env bash
set -euo pipefail
# Locul 2 al copiilor: calculatorul din birou trage copia cea nouă de pe server (docs/FISA-SERVER.md, cap. 6 și
# cap. 10, pct. 10 și 25). Se rulează o dată pe zi.
#   trage-copia.sh
# Copia vine criptată și rămâne criptată pe disc. Se leagă cu cheia care poate doar trage copii (pe server rulează
# doar da-copia.sh). Pașii: întreabă care e copia nouă; o trage într-un fișier alăturat; îi verifică suma de control;
# abia apoi îi dă numele adevărat și confirmă serverului — doar atunci apare acolo semnul „trasă la …”. O tragere
# întreruptă sau cu suma greșită nu lasă nimic în urmă și nu șterge nicio copie bună.
# Păstrarea: ultimele 30 de zile și prima copie din fiecare lună, 12 luni.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

FISIER_FOLDER_COPII="$SETARI_BIROU/folder_copii_roofdata_app"
PARTIAL=""

din_server() {
  ssh -F "$CONFIG_SSH" "$GAZDA_COPII" "$@"
}

la_iesire() {
  if [[ -n "$PARTIAL" ]]; then rm -f "$PARTIAL"; fi
}

curata() {
  local folder="$1" vechi
  while IFS= read -r vechi; do
    [[ -n "$vechi" ]] || continue
    rm -f "$folder/$vechi" "$folder/$vechi.confirmata"
    spune "   am șters copia veche $vechi."
  done < <(find "$folder" -maxdepth 1 -type f -name '*.tar.gpg' -printf '%f\n' | de_sters_la_birou "$(date +%Y-%m-%d)")
}

principal() {
  cere_legatura
  [[ -s "$FISIER_FOLDER_COPII" ]] || opreste "nu știu unde e folderul de copii: rulează întâi cheia-copiilor.sh <folderul-de-copii>."
  local folder raspuns nume marime suma primita
  folder="$(head -n 1 "$FISIER_FOLDER_COPII")"
  [[ -d "$folder" ]] || opreste "folderul de copii nu există: $folder"
  trap la_iesire EXIT

  raspuns="$(din_server care | tr -d '\r')" || opreste "serverul nu a răspuns la întrebarea „care e copia nouă”."
  if [[ -z "$raspuns" ]]; then
    spune "Pe server nu e nicio copie de tras."
    return 0
  fi
  IFS=';' read -r nume marime suma <<< "$raspuns"
  [[ "$nume" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{4}_(noapte|actualizare)_[A-Za-z0-9-]+\.tar\.gpg$ && "$marime" =~ ^[0-9]+$ && "$suma" =~ ^[0-9a-f]{64}$ ]] || opreste "răspunsul serverului nu are forma așteptată."

  if [[ -f "$folder/$nume.confirmata" ]]; then
    spune "Copia $nume e deja trasă și confirmată."
    return 0
  fi

  if [[ ! -f "$folder/$nume" ]]; then
    spune "Trag copia $nume ($marime octeți)…"
    PARTIAL="$folder/$nume.partial"
    din_server "da $nume" > "$PARTIAL" || opreste "tragerea s-a întrerupt; nu am păstrat nimic din ea."
    primita="$(sha256sum < "$PARTIAL" | cut -d' ' -f1)"
    if [[ "$primita" != "$suma" ]]; then
      din_server "confirma $nume $primita" > /dev/null 2>&1 || true
      opreste "suma de control a copiei primite nu se potrivește cu cea de pe server; nu am păstrat-o."
    fi
    mv "$PARTIAL" "$folder/$nume"
    PARTIAL=""
  else
    primita="$(sha256sum < "$folder/$nume" | cut -d' ' -f1)"
    [[ "$primita" == "$suma" ]] || opreste "copia $nume de pe disc nu are suma celei de pe server: nu o confirm."
  fi

  din_server "confirma $nume $suma" || opreste "copia e trasă și verificată, dar serverul nu a primit confirmarea."
  date +%Y-%m-%dT%H:%M:%S%:z > "$folder/$nume.confirmata"
  spune "Copia $nume e trasă, verificată și confirmată."
  curata "$folder"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
