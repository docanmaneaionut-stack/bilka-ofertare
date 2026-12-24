#!/usr/bin/env bash
set -euo pipefail
# Prima intrare pe un server nou, la un furnizor care nu pune singur cheia (docs/FISA-SERVER.md, cap. 10, pct. 22).
# Îl rulează IONUȚ (dublu clic pe pune-cheia.cmd), niciodată Code: e singurul script care se leagă cu parolă.
#
# Ce face: adaugă partea PUBLICĂ a cheii lui Code în authorized_keys al lui root, o singură dată, cu drepturile
# cerute de ssh. Nu schimbă nimic altceva pe server. Amprenta serverului o scrie în fișierul proiectului din .ssh
# (known_hosts_roofdata_app) și o arată pe ecran. La sfârșit dovedește că intrarea cu cheia merge fără nicio
# întrebare și scrie „Cheia e pusă” — sau ce n-a mers.
#
# Secretul: îl cere doar programul ssh, la tastatură, o singură dată. Nu trece prin acest script: nu e citit,
# ținut în vreo variabilă, pus pe linia de comandă sau scris în vreun fișier, și nu se folosește nicio unealtă
# care să-l dea în locul omului.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

# ce rulează pe server: citește cheia publică de la intrare și o adaugă doar dacă nu e deja acolo
PE_SERVER='umask 077; mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && IFS= read -r cheie && { grep -qxF -- "$cheie" ~/.ssh/authorized_keys || printf "%s\n" "$cheie" >> ~/.ssh/authorized_keys; }'

nu_a_mers() {
  spune ""
  spune "NU a mers: $*"
  exit 1
}

# amprenta serverului: luată o singură dată, arătată, și pusă în fișierul proiectului doar cu acordul omului
ia_amprenta() {
  local adresa="$1" luata
  if [[ -s "$FISIER_AMPRENTE" ]] && ssh-keygen -F "$adresa" -f "$FISIER_AMPRENTE" > /dev/null 2>&1; then
    spune "Amprenta serverului, ținută deja în $FISIER_AMPRENTE:"
    ssh-keygen -l -F "$adresa" -f "$FISIER_AMPRENTE" | grep -v '^#' | sed 's/^/   /'
    spune "Dacă serverul a fost reinstalat, amprenta lui s-a schimbat și intrarea va fi refuzată: vezi README, „ce faci când”."
    return 0
  fi
  luata="$(mktemp)"
  ssh-keyscan -T 20 -t ed25519 "$adresa" > "$luata" 2> /dev/null || true
  [[ -s "$luata" ]] || {
    rm -f "$luata"
    nu_a_mers "serverul $adresa nu răspunde (nu i-am putut lua amprenta)."
  }
  spune "Amprenta serverului $adresa:"
  ssh-keygen -l -f "$luata" | sed 's/^/   /'
  spune "Compar-o cu cea arătată de furnizor în panoul serverului, dacă o arată."
  local raspuns
  read -r -p "O țin minte și merg mai departe? (da / nu): " raspuns
  if [[ "$raspuns" != "da" ]]; then
    rm -f "$luata"
    nu_a_mers "amprenta nu a fost primită; nu am făcut nimic."
  fi
  mkdir -p "$SETARI_BIROU"
  cat "$luata" >> "$FISIER_AMPRENTE"
  rm -f "$luata"
}

principal() {
  spune "Punerea cheii pe server"
  spune ""
  [[ -f "$CHEIE.pub" ]] || nu_a_mers "lipsește partea publică a cheii ($CHEIE.pub)."
  if [[ ! -f "$CONFIG_SSH" ]]; then
    local adresa_noua
    read -r -p "Adresa serverului (din panoul furnizorului): " adresa_noua
    bash "$AICI/leaga-serverul.sh" "$adresa_noua" || nu_a_mers "adresa nu a fost primită."
  fi
  local adresa
  adresa="$(adresa_serverului)"
  [[ -n "$adresa" ]] || nu_a_mers "fișierul de legătură nu are adresa serverului."
  spune "Serverul: $adresa"
  spune ""
  ia_amprenta "$adresa"
  spune ""

  # dacă cheia merge deja, nu mai e nimic de făcut (și nu se cere nimic la tastatură)
  if ssh -F "$CONFIG_SSH" -o BatchMode=yes "$GAZDA" true > /dev/null 2>&1; then
    spune "Cheia era deja pusă: intrarea merge fără nicio întrebare."
    spune "Cheia e pusă."
    return 0
  fi

  spune "Urmează o singură întrebare, pusă de ssh: cea de intrare a lui root, din panoul furnizorului."
  spune "(Ce tastezi nu se vede pe ecran.)"
  spune ""
  # singura legătură cu întrebare la tastatură: cheile sunt lăsate deoparte, amprenta e verificată strict
  ssh -F /dev/null -o PreferredAuthentications=password,keyboard-interactive -o PubkeyAuthentication=no -o NumberOfPasswordPrompts=3 \
    -o UserKnownHostsFile="$FISIER_AMPRENTE" -o StrictHostKeyChecking=yes -o ConnectTimeout=20 \
    "root@$adresa" "$PE_SERVER" < "$CHEIE.pub" || nu_a_mers "serverul nu a primit intrarea sau nu a putut scrie cheia."

  spune ""
  spune "Verific intrarea cu cheia, fără nicio întrebare…"
  if [[ "$(ssh -F "$CONFIG_SSH" -o BatchMode=yes "$GAZDA" whoami 2> /dev/null)" == "root" ]]; then
    spune "Cheia e pusă."
  else
    nu_a_mers "cheia a fost scrisă, dar intrarea cu ea nu merge. Spune-i lui Code exact acest mesaj."
  fi
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
