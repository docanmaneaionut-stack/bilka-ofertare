#!/usr/bin/env bash
set -euo pipefail
# O copie de siguranță (docs/FISA-SERVER.md, cap. 6): baza (pg_dump), arhiva folderului de date și un fișier cu
# versiunea softului, data, numărul de rânduri pe fiecare tabel și sumele de control.
#   copie.sh noapte        copia din fiecare noapte (pornită de programarea de mai jos)
#   copie.sh actualizare   copia dinaintea unei actualizări (pornită de instaleaza-versiunea)
#   copie.sh programeaza   pune programarea de noapte (o singură dată; se poate repeta)
# Locul 1: pe server, în afara volumelor aplicației, citibil doar de root, necriptat. Se păstrează ultimele 7 copii
# de noapte și cele dinaintea ultimelor 3 actualizări. Copia cea mai nouă are o geamănă criptată cu cheia publică a
# copiilor (cheie-copii.pub, în folderul de setări), în folderul de-trimis: doar ea pleacă de pe server.
# O copie eșuată lasă un rând „esuata” și nu șterge nimic din copiile bune.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

ORA_COPIEI="03:00:00"
# cât așteaptă copia de noapte o altă operație aflată în lucru, înainte de a lăsa rând „esuata” (decizia 50 b)
ASTEPTAREA_COPIEI_DE_NOAPTE="${OFERTARE_ASTEPTAREA_COPIEI:-1800}"
INCERCARI=3
COPIE_IN_LUCRU=""
COPIE_REUSITA=0

curata_copiile() {
  local fel cate vechi
  for fel in noapte actualizare; do
    [[ -d "$COPII/$fel" ]] || continue
    if [[ "$fel" == "noapte" ]]; then cate="$COPII_DE_NOAPTE"; else cate="$COPII_DE_ACTUALIZARE"; fi
    # doar copiile întregi intră la numărătoare: una începută și neterminată (.in-lucru) nu
    while IFS= read -r vechi; do
      [[ -n "$vechi" ]] || continue
      nume_de_copie_bun "$vechi" || continue
      rm -rf "${COPII:?}/$fel/$vechi"
    done < <(find "$COPII/$fel" -mindepth 1 -maxdepth 1 -type d ! -name '*.in-lucru' -printf '%f\n' | de_sters_peste "$cate")
  done
}

# geamăna criptată a copiei celei mai noi: singurul lucru care pleacă de pe server
fa_geamana() {
  local fel="$1" nume="$2" trimis="$COPII/de-trimis" vechi
  if [[ ! -f "$CHEIE_COPII" ]]; then
    spune "Fără cheia publică a copiilor (cheie-copii.pub) nu pregătesc nimic de trimis: copia rămâne doar pe server."
    return 0
  fi
  mkdir -p "$trimis"
  tar -C "$COPII/$fel" -cf - "$nume" | cripteaza "$CHEIE_COPII" "$trimis/$nume.tar.gpg.nou"
  sha256sum < "$trimis/$nume.tar.gpg.nou" | cut -d' ' -f1 > "$trimis/$nume.tar.gpg.sha256"
  mv -f "$trimis/$nume.tar.gpg.nou" "$trimis/$nume.tar.gpg"
  # rămâne doar geamăna copiei celei mai noi
  for vechi in "$trimis"/*.tar.gpg "$trimis"/*.tar.gpg.sha256 "$trimis"/*.nou; do
    [[ -e "$vechi" ]] || continue
    [[ "$vechi" == "$trimis/$nume.tar.gpg" || "$vechi" == "$trimis/$nume.tar.gpg.sha256" ]] || rm -f "$vechi"
  done
}

la_iesire() {
  local cod=$?
  if [[ -n "$COPIE_IN_LUCRU" && -d "$COPIE_IN_LUCRU" ]]; then rm -rf "$COPIE_IN_LUCRU"; fi
  if [[ "$cod" != "0" && "$COPIE_REUSITA" == "0" ]]; then
    scrie_stare 1 esuata 0 || true
    printf 'Copia NU s-a făcut. Copiile dinainte au rămas neatinse.\n' >&2
  fi
  exit "$cod"
}

fa_copia() {
  local fel="$1"
  [[ "$fel" == "noapte" || "$fel" == "actualizare" ]] || opreste "fel de copie necunoscut: $fel"
  cere_root
  # înaintea primei instalări (programarea de noapte e pusă de pregateste-sistemul) nu există încă nici bază, nici
  # date: nu e o copie eșuată, deci nu se scrie niciun rând de stare (decizia 44 c)
  if [[ ! -f "$CURENTA/instalare/compose.yml" ]]; then
    spune "Nicio versiune instalată încă: nu am ce copia."
    return 0
  fi
  umask 077
  trap la_iesire EXIT
  exec 8> "$RADACINA/.zavor-copie"
  flock -n 8 || opreste "o altă copie e în lucru."

  local baza utilizator eticheta nume tinta lucru incercare inainte dupa
  baza="$(cere_setare BAZA_NUME)"
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  eticheta="$(versiunea_curenta)"
  nume="$(date +%Y-%m-%d_%H%M)_${fel}_${eticheta}"
  tinta="$COPII/$fel/$nume"
  lucru="$tinta.in-lucru"
  [[ ! -e "$tinta" ]] || opreste "copia $nume există deja: mai încearcă peste un minut."
  mkdir -p "$COPII/$fel"
  chmod 700 "$COPII" "$COPII/$fel"
  rm -rf "$lucru"
  mkdir "$lucru"
  COPIE_IN_LUCRU="$lucru"

  # baza: numărătoarea rândurilor înainte și după; dacă între ele s-a scris ceva, se ia de la capăt
  for incercare in $(seq 1 "$INCERCARI"); do
    inainte="$(randuri_pe_tabel "$baza")"
    compunere exec -T baza pg_dump -U "$utilizator" -d "$baza" --format=custom --no-owner > "$lucru/baza.dump"
    dupa="$(randuri_pe_tabel "$baza")"
    if [[ "$inainte" == "$dupa" ]]; then break; fi
    [[ "$incercare" != "$INCERCARI" ]] || opreste "numărul de rânduri s-a schimbat în timpul copiei, de $INCERCARI ori la rând."
  done
  printf '%s\n' "$dupa" > "$lucru/randuri.txt"

  # folderul de date: arhiva și sumele fișierelor din ea
  docker run --rm --network none -v "${PROIECT}_date:/date:ro" "$(imaginea_bazei)" tar -C /date -cf - . > "$lucru/date.tar"
  sume_pe_fisiere "${PROIECT}_date" > "$lucru/date-fisiere.sha256"

  {
    printf 'copie=%s\n' "$nume"
    printf 'fel=%s\n' "$fel"
    printf 'facuta_la=%s\n' "$(acum_iso)"
    printf 'versiunea_softului=%s\n' "$eticheta"
    printf 'versiunea_softului_din=%s\n' "$(setare DATA "$FISIER_VERSIUNE" || true)"
    printf 'imaginea_bazei=%s\n' "$(imaginea_bazei)"
    printf 'tabele=%s\n' "$(wc -l < "$lucru/randuri.txt")"
    printf 'fisiere_de_date=%s\n' "$(wc -l < "$lucru/date-fisiere.sha256")"
  } > "$lucru/continut.txt"
  (cd "$lucru" && sha256sum baza.dump date.tar randuri.txt date-fisiere.sha256 continut.txt > sume.sha256)

  # verificarea: copia se poate citi de la un capăt la altul și sumele ei se potrivesc
  compunere exec -T baza pg_restore --list < "$lucru/baza.dump" > /dev/null
  tar -tf "$lucru/date.tar" > /dev/null
  (cd "$lucru" && sha256sum --quiet -c sume.sha256)
  [[ -s "$lucru/baza.dump" && -s "$lucru/randuri.txt" ]] || opreste "copia bazei e goală."

  # abia acum copia își primește numele și rândul „reusita”
  mv "$lucru" "$tinta"
  COPIE_IN_LUCRU=""
  COPIE_REUSITA=1
  scrie_stare 1 reusita "$(du -sb "$tinta" | cut -f1)"
  spune "Copia $nume e făcută și verificată ($(du -sh "$tinta" | cut -f1))."
  curata_copiile
  fa_geamana "$fel" "$nume"
}

programeaza() {
  cere_root
  local serviciu="/etc/systemd/system/ofertare-copie.service" ceas="/etc/systemd/system/ofertare-copie.timer"
  printf '[Unit]\nDescription=Copia de noapte a softului de ofertare\nAfter=docker.service\nRequires=docker.service\n\n[Service]\nType=oneshot\nExecStart=%s noapte\n' "$UNELTE/pe-server/copie.sh" > "$serviciu"
  printf '[Unit]\nDescription=Copia de noapte a softului de ofertare\n\n[Timer]\nOnCalendar=*-*-* %s\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n' "$ORA_COPIEI" > "$ceas"
  systemctl daemon-reload
  systemctl enable --now ofertare-copie.timer > /dev/null
  spune "Copia de noapte e programată la $ORA_COPIEI (ora României), în fiecare noapte."
}

principal() {
  case "${1:-}" in
    noapte | actualizare)
      if [[ "$1" == "noapte" && -z "${OFERTARE_OPERATIE:-}" ]]; then
        # o altă operație în lucru (o instalare, o restaurare): copia de noapte o așteaptă puțin; dacă tot nu
        # poate porni, noaptea rămâne fără copie — iar asta se vede: rând „esuata”
        [[ "$ASTEPTAREA_COPIEI_DE_NOAPTE" =~ ^[0-9]+$ ]] || opreste "așteptarea copiei de noapte nu e un număr de secunde."
        ASTEAPTA_OPERATIA="$ASTEPTAREA_COPIEI_DE_NOAPTE"
        la_operatie_refuzata() {
          scrie_stare 1 esuata 0
          spune "Copia de noapte NU s-a făcut: operația „${1:18}” era încă în lucru după $ASTEAPTA_OPERATIA secunde. Am lăsat rând „esuata”."
        }
      fi
      ca_operatie copie "$@"
      fa_copia "$1"
      ;;
    programeaza) programeaza ;;
    *) opreste "folosire: copie.sh noapte | actualizare | programeaza" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
