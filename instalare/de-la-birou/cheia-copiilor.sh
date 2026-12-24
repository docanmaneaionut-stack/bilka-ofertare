#!/usr/bin/env bash
set -euo pipefail
# Pregătește locul 2 al copiilor — calculatorul din birou (docs/FISA-SERVER.md, cap. 6 și cap. 10, pct. 5).
# Se rulează o singură dată, la S35, după acordul lui Ionuț asupra folderului de copii.
#   cheia-copiilor.sh <folderul-de-copii>
# Folderul de copii e în afara depozitului și nu e scris în niciun fișier din git: scriptul îl primește ca argument
# și îl ține minte în folderul .ssh al contului (folder_copii_roofdata_app), de unde îl ia trage-copia.sh.
# Ce face: (1) cheia de criptare a copiilor — pereche gpg, într-un inel de chei separat, în folderul de copii, fără
# frază de protecție, ca tragerea să nu pună nicio întrebare; (2) cheia ssh care poate doar trage copii;
# (3) trimite pe server cele două părți PUBLICE. Părțile private nu pleacă de pe calculatorul din birou.
# De știut: fără cheia privată din folderul de copii, copiile trase la birou nu mai pot fi citite.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

FISIER_FOLDER_COPII="$SETARI_BIROU/folder_copii_roofdata_app"
NUME_CHEIE="Copiile softului de ofertare"

principal() {
  local folder="${1:-}" depozit inel
  [[ -n "$folder" ]] || opreste "folosire: cheia-copiilor.sh <folderul-de-copii>"
  cere_legatura
  mkdir -p "$folder"
  folder="$(cd "$folder" && pwd)"
  depozit="$(git -C "$AICI" rev-parse --show-toplevel 2> /dev/null || true)"
  if [[ -n "$depozit" ]]; then
    depozit="$(cd "$depozit" && pwd)"
    [[ "$folder/" != "$depozit/"* ]] || opreste "folderul de copii trebuie să fie în afara depozitului."
  fi
  printf '%s\n' "$folder" > "$FISIER_FOLDER_COPII"

  spune "1. Cheia de criptare a copiilor (inel separat, în folderul de copii)"
  inel="$folder/inel"
  mkdir -p "$inel"
  chmod 700 "$inel"
  if [[ -z "$(gpg --homedir "$inel" --batch --quiet --list-secret-keys --with-colons 2> /dev/null)" ]]; then
    gpg --homedir "$inel" --batch --quiet --pinentry-mode loopback --passphrase '' --quick-generate-key "$NUME_CHEIE" default default never
  else
    spune "   există deja."
  fi
  gpg --homedir "$inel" --batch --quiet --armor --export > "$folder/cheie-copii.pub"
  gpg --homedir "$inel" --batch --quiet --fingerprint | sed 's/^/   /'
  gpgconf --homedir "$inel" --kill gpg-agent > /dev/null 2>&1 || true

  spune "2. Cheia ssh care poate doar trage copii"
  if [[ -f "$CHEIE_TRAGERE" ]]; then
    spune "   există deja."
  else
    ssh-keygen -q -t ed25519 -N '' -C roofdata-copii -f "$CHEIE_TRAGERE"
  fi

  spune "3. Trimit pe server cele două părți publice"
  pe_server "$UNELTE_SERVER/pe-server/locul-2.sh cheie-criptare" < "$folder/cheie-copii.pub"
  pe_server "$UNELTE_SERVER/pe-server/locul-2.sh cheie-tragere" < "$CHEIE_TRAGERE.pub"

  spune "Gata. Copiile se trag cu trage-copia.sh, în $folder."
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
