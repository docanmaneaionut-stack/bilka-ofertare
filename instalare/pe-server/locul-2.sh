#!/usr/bin/env bash
set -euo pipefail
# Pregătește serverul pentru locul 2 al copiilor — calculatorul din birou (docs/FISA-SERVER.md, cap. 6). Primește
# la intrare (stdin) o parte PUBLICĂ de cheie și o pune la locul ei, o singură dată:
#   locul-2.sh cheie-criptare < cheia publică gpg a copiilor     → cu ea se criptează tot ce pleacă de pe server
#   locul-2.sh cheie-tragere  < cheia publică ssh a tragerii     → poate rula doar da-copia.sh, nimic altceva
# Părțile private rămân pe calculatorul din birou; pe server nu ajung niciodată.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

pune_cheia_de_criptare() {
  local primita
  primita="$(mktemp)"
  cat > "$primita"
  grep -q -- '-----BEGIN PGP PUBLIC KEY BLOCK-----' "$primita" || {
    rm -f "$primita"
    opreste "ce am primit nu e o cheie publică gpg."
  }
  # dovada că se poate cripta cu ea, înainte de a o pune la loc
  printf 'proba\n' | cripteaza "$primita" "$primita.gpg" || {
    rm -f "$primita" "$primita.gpg"
    opreste "cu cheia primită nu se poate cripta."
  }
  rm -f "$primita.gpg"
  chmod 600 "$primita"
  mv -f "$primita" "$CHEIE_COPII"
  spune "Cheia publică a copiilor e pusă. De la următoarea copie, geamăna criptată apare în $COPII/de-trimis."
}

pune_cheia_de_tragere() {
  local cheie rand chei="/root/.ssh/authorized_keys"
  IFS= read -r cheie || true
  [[ "$cheie" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9._@-]+)?$ ]] || opreste "ce am primit nu e o cheie publică ssh (ed25519)."
  rand="command=\"$UNELTE/pe-server/da-copia.sh\",restrict $cheie"
  (
    umask 077
    mkdir -p /root/.ssh
    touch "$chei"
  )
  if grep -q -F -- "${cheie%% *} $(printf '%s' "$cheie" | cut -d' ' -f2)" "$chei"; then
    grep -q -x -F -- "$rand" "$chei" || opreste "cheia aceasta e deja în authorized_keys cu alte drepturi: nu o ating — vezi README, „ce faci când”."
    spune "Cheia de tragere era deja pusă."
    return 0
  fi
  printf '%s\n' "$rand" >> "$chei"
  chmod 600 "$chei"
  spune "Cheia de tragere e pusă: poate rula doar da-copia.sh."
}

principal() {
  cere_root
  case "${1:-}" in
    cheie-criptare) pune_cheia_de_criptare ;;
    cheie-tragere) pune_cheia_de_tragere ;;
    *) opreste "folosire: locul-2.sh cheie-criptare | cheie-tragere   (cheia publică, la intrare)" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
