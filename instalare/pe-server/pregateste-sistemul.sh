#!/usr/bin/env bash
set -euo pipefail
# Pregătește un server nou (docs/FISA-SERVER.md, cap. 4 și cap. 10, pct. 23). Nu presupune nimic instalat în afară
# de ssh, bash și apt. Se poate rula de mai multe ori: fiecare pas se uită întâi dacă mai are ceva de făcut.
#   pregateste-sistemul.sh [adresa-aplicației]
# Ce face, în ordine: actualizările sistemului; uneltele de bază; fusul României; Docker; firewall-ul (22, 80, 443);
# actualizările de securitate automate; fișierul de schimb, dacă lipsește; folderele și setările (secretele se nasc
# aici și nu se afișează); intrarea doar cu cheia; parola de root înlocuită cu una aleatoare; copia de noapte.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

PACHETE_DE_BAZA=(ca-certificates curl gnupg openssl tar gzip coreutils util-linux tzdata ufw unattended-upgrades fio sysbench)
PACHETE_DOCKER=(docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin)
SCHIMB_FISIER="/swapfile"
SCHIMB_MARIME="2G"

actualizeaza_sistemul() {
  spune "1. Actualizările sistemului și uneltele de bază"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get -y -q -o Dpkg::Options::=--force-confold upgrade
  apt-get -y -q install "${PACHETE_DE_BAZA[@]}"
}

pune_fusul() {
  spune "2. Fusul orar"
  timedatectl set-timezone Europe/Bucharest
}

instaleaza_docker() {
  spune "3. Docker"
  if docker compose version > /dev/null 2>&1; then
    spune "   e deja instalat."
    return 0
  fi
  local nume_versiune arhitectura
  nume_versiune="$(grep -m1 -E '^VERSION_CODENAME=' /etc/os-release | cut -d= -f2)"
  arhitectura="$(dpkg --print-architecture)"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu %s stable\n' "$arhitectura" "$nume_versiune" > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get -y -q install "${PACHETE_DOCKER[@]}"
  systemctl enable --now docker
}

pune_firewallul() {
  spune "4. Firewall-ul: intră doar 22, 80 și 443"
  ufw default deny incoming > /dev/null
  ufw default allow outgoing > /dev/null
  ufw allow 22/tcp > /dev/null
  ufw allow 80/tcp > /dev/null
  ufw allow 443/tcp > /dev/null
  ufw --force enable > /dev/null
}

porneste_actualizarile_automate() {
  spune "5. Actualizările de securitate automate"
  printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades
  systemctl enable --now unattended-upgrades > /dev/null 2>&1 || true
}

pune_fisierul_de_schimb() {
  spune "6. Fișierul de schimb (swap)"
  if [[ -n "$(swapon --noheadings 2> /dev/null)" ]]; then
    spune "   există deja."
    return 0
  fi
  fallocate -l "$SCHIMB_MARIME" "$SCHIMB_FISIER"
  chmod 600 "$SCHIMB_FISIER"
  mkswap "$SCHIMB_FISIER" > /dev/null
  swapon "$SCHIMB_FISIER"
  grep -q -E "^${SCHIMB_FISIER} " /etc/fstab || printf '%s none swap sw 0 0\n' "$SCHIMB_FISIER" >> /etc/fstab
}

pregateste_folderele_si_setarile() {
  local adresa="${1:-}"
  spune "7. Folderele și setările"
  mkdir -p "$VERSIUNI" "$ARHIVE" "$STARE" "$PROBA"
  chmod 755 "$RADACINA" "$STARE"
  (
    umask 077
    mkdir -p "$SETARI" "$COPII"
  )
  chmod 700 "$SETARI" "$COPII" "$ARHIVE" "$PROBA"
  pune_setare_daca_lipseste BAZA_NUME ofertare
  pune_setare_daca_lipseste BAZA_UTILIZATOR ofertare
  # ordonarea bazei (alfabetul listelor): setare a serverului, scrisă la facerea oricărei baze goale (decizia 50 c)
  pune_setare_daca_lipseste BAZA_ORDONARE "$ORDONARE_IMPLICITA"
  # secretele: făcute aici, o singură dată; nu se afișează și nu pleacă de pe server
  pune_setare_daca_lipseste BAZA_PAROLA "$(openssl rand -hex 24)"
  pune_setare_daca_lipseste SESSION_SECRET "$(openssl rand -hex 32)"
  pune_setare_daca_lipseste PROBA_PAROLA "$(openssl rand -hex 12)"
  if [[ -n "$adresa" ]]; then
    [[ "$adresa" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || opreste "adresa aplicației nu arată a nume de site: $adresa"
    pune_setare_daca_lipseste ADRESA_APLICATIEI "$adresa"
  fi
  are_setare ADRESA_APLICATIEI || spune "   ATENȚIE: lipsește ADRESA_APLICATIEI — rulează din nou scriptul cu adresa aplicației ca argument."
}

inchide_intrarea_cu_parola() {
  spune "8. Intrarea pe server: doar cu cheia"
  # întâi dovada că root are o cheie: altfel serverul ar rămâne fără nicio ușă
  local chei="/root/.ssh/authorized_keys"
  [[ -s "$chei" ]] && grep -q -E '^(ssh-|ecdsa-|sk-)' "$chei" || opreste "root nu are nicio cheie în authorized_keys: nu închid intrarea cu parolă."
  local fisier="/etc/ssh/sshd_config.d/00-ofertare.conf"
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\nPubkeyAuthentication yes\n' > "$fisier.nou"
  chmod 644 "$fisier.nou"
  mv -f "$fisier.nou" "$fisier"
  if ! sshd -t; then
    rm -f "$fisier"
    opreste "setările noi ale ssh nu sunt primite: le-am scos și nu am schimbat nimic."
  fi
  systemctl reload ssh || systemctl restart ssh
  sshd -T 2> /dev/null | grep -q -i -E '^passwordauthentication no$' || opreste "ssh încă primește parole: verifică fișierele din /etc/ssh/sshd_config.d."
}

schimba_parola_de_root() {
  spune "9. Parola de root: una aleatoare, pe care n-o știe nimeni"
  local semn="$SETARI/.parola-de-root-schimbata"
  if [[ -f "$semn" ]]; then
    spune "   a fost deja schimbată."
    return 0
  fi
  local parola
  parola="$(openssl rand -base64 30)"
  printf 'root:%s\n' "$parola" | chpasswd
  unset parola
  acum_iso > "$semn"
}

ce_am_pus() {
  spune ""
  spune "Gata. Ce e pe server acum:"
  spune "   sistemul: $(grep -m1 -E '^PRETTY_NAME=' /etc/os-release | cut -d= -f2 | tr -d '"'), nucleul $(uname -r)"
  spune "   fusul: $(timedatectl show --property=Timezone --value)"
  spune "   $(docker --version)"
  spune "   $(docker compose version)"
  spune "   firewall: $(ufw status | head -n 1)"
  spune "   schimb: $(swapon --noheadings --show=NAME,SIZE | tr '\n' ' ')"
  spune "   pachete puse de script: ${PACHETE_DE_BAZA[*]} ${PACHETE_DOCKER[*]}"
  spune "   folderul softului: $RADACINA (setările și copiile, citibile doar de root)"
  spune ""
  if sistemul_cere_repornire; then
    spune "ATENȚIE: sistemul cere o repornire (după actualizarea de la pasul 1). Fă-o acum, înaintea instalării:"
    spune "   intretinere.sh reporneste-serverul"
  else
    spune "Sistemul nu cere repornire."
  fi
}

principal() {
  cere_root
  # ca operație: schimbarea intrării prin SSH nu are voie să rămână la jumătate dacă legătura cade
  ca_operatie pregateste-sistemul "$@"
  actualizeaza_sistemul
  pune_fusul
  instaleaza_docker
  pune_firewallul
  porneste_actualizarile_automate
  pune_fisierul_de_schimb
  pregateste_folderele_si_setarile "${1:-}"
  inchide_intrarea_cu_parola
  schimba_parola_de_root
  spune "10. Copia de noapte"
  "$AICI/copie.sh" programeaza
  ce_am_pus
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
