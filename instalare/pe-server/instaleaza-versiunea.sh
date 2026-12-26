#!/usr/bin/env bash
set -euo pipefail
# Instalează o versiune primită de la birou (docs/FISA-SERVER.md, cap. 4).
#   instaleaza-versiunea.sh <arhiva>                    instalarea obișnuită
#   instaleaza-versiunea.sh <arhiva> --doar-pregatire   despachetează, construiește și pornește doar baza
#                                                       (pentru restaurarea pe un server nou: README, „ce faci când”)
# Pașii: despachetează într-un folder nou; construiește imaginea cât merge versiunea veche; face o copie; aplică
# migrările; comută; așteaptă cel mult 90 de secunde ca versiunea nouă să răspundă sănătos; dacă nu răspunde, revine
# singură la versiunea dinainte și spune de ce. Păstrează ultimele 3 versiuni; versiunea la care a revenit nu
# rămâne pe disc.
# Revenirea se sprijină pe faptul că migrările sunt doar aditive: versiunea veche merge și pe baza migrată. Copia de
# dinaintea actualizării rămâne plasa de siguranță; o restaurare nu se face niciodată singură.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

TERMEN_SANATATE="${OFERTARE_TERMEN_SANATATE:-90}"

# compunerea unei versiuni anume (nu neapărat a celei care merge)
compunere_a() {
  local folder="$1" fisier_versiune="$2"
  shift 2
  RADACINA_SERVER="$RADACINA" docker compose -p "$PROIECT" -f "$folder/instalare/compose.yml" --env-file "$FISIER_SETARI" --env-file "$fisier_versiune" "$@"
}

scrie_versiunea() {
  local fisier="$1" eticheta="$2" data="$3"
  printf 'ETICHETA=%s\nDATA=%s\n' "$eticheta" "$data" > "$fisier.nou"
  chmod 600 "$fisier.nou"
  mv -f "$fisier.nou" "$fisier"
}

despacheteaza() {
  local arhiva="$1" folder="$2"
  if [[ -d "$folder" ]]; then
    spune "   versiunea e deja despachetată."
    return 0
  fi
  rm -rf "$folder.nou"
  mkdir -p "$folder.nou"
  tar -xzf "$arhiva" -C "$folder.nou"
  mv "$folder.nou" "$folder"
}

construieste_imaginea() {
  local folder="$1" eticheta="$2"
  if docker image inspect "ofertare-aplicatie:$eticheta" > /dev/null 2>&1; then
    spune "   imaginea e deja construită."
    return 0
  fi
  construieste --file "$folder/instalare/Dockerfile" --target aplicatie --tag "ofertare-aplicatie:$eticheta" "$folder"
}

comuta_la() {
  local folder="$1" eticheta="$2" data="$3"
  scrie_versiunea "$FISIER_VERSIUNE" "$eticheta" "$data"
  ln -sfn "$folder" "$CURENTA"
  compunere up --detach --no-build --remove-orphans
}

asteapta_sanatatea() {
  local asteptata="$1" inceput="$SECONDS" raspuns
  while ((SECONDS - inceput < TERMEN_SANATATE)); do
    raspuns="$(sanatate_din_interior 2> /dev/null || true)"
    if [[ "$raspuns" == *'"status":"ok"'* && "$raspuns" == *"\"commit\":\"$asteptata\""* ]]; then return 0; fi
    sleep 3
  done
  return 1
}

sterge_versiunile_vechi() {
  local veche era
  while IFS= read -r veche; do
    [[ -n "$veche" && "$veche" =~ ^[A-Za-z0-9]+$ ]] || continue
    [[ "$veche" != "$(versiunea_curenta)" ]] || continue
    # lista ține minte toate versiunile instalate vreodată: se spune doar despre cele care mai aveau ceva pe disc
    era=0
    if [[ -e "$VERSIUNI/$veche" || -e "$ARHIVE/ofertare-$veche.tar.gz" ]] || docker image inspect "ofertare-aplicatie:$veche" > /dev/null 2>&1 || docker image inspect "ofertare-teste:$veche" > /dev/null 2>&1; then era=1; fi
    rm -rf "${VERSIUNI:?}/$veche"
    docker image rm "ofertare-aplicatie:$veche" "ofertare-teste:$veche" > /dev/null 2>&1 || true
    rm -f "$ARHIVE/ofertare-$veche.tar.gz"
    if [[ "$era" == "1" ]]; then spune "   am șters versiunea veche $veche."; fi
  done < <(versiuni_de_sters < "$FISIER_VERSIUNI_INSTALATE")
}

# Versiunea care n-a pornit nu rămâne pe disc (decizia 44 b). Folderul, imaginea și arhiva unei versiuni la care
# instalarea a revenit nu ajung pe lista versiunilor instalate, deci regula „ultimele 3” nu le-ar șterge niciodată.
# Se șterg în două locuri: chiar la revenire, după ce versiunea dinainte răspunde din nou sănătos; și la următoarea
# instalare reușită, pentru cele care n-au putut fi șterse atunci (prima instalare; revenirea care n-a reușit) —
# acelea rămân între timp pe disc, de cercetat, ținute minte în versiuni-nepornite.txt.
# Nu se atinge niciodată versiunea care merge și nici una care a mai fost instalată cu bine (e a regulii de mai sus).
# La fel versiunea a cărei imagine NU S-A CONSTRUIT (FISA-SERVER, cap. 10, pct. 57.4): instalarea se oprește înainte
# de a atinge ceva, versiunea care mergea merge mai departe, iar cea nouă e ținută minte ca „nepornită” — folderul și
# arhiva ei se șterg la următoarea instalare reușită. Tot atunci se șterg folderele de versiuni neconstruite rămase
# dinaintea acestei reguli (fără imagine, niciodată instalate, neținute minte nicăieri).
tine_minte_nepornita() {
  local eticheta="$1"
  if [[ -f "$FISIER_VERSIUNI_INSTALATE" ]] && grep -q -x "$eticheta" "$FISIER_VERSIUNI_INSTALATE"; then return 0; fi
  if [[ -f "$FISIER_VERSIUNI_NEPORNITE" ]] && grep -q -x "$eticheta" "$FISIER_VERSIUNI_NEPORNITE"; then return 0; fi
  printf '%s\n' "$eticheta" >> "$FISIER_VERSIUNI_NEPORNITE"
}

# folderele de versiuni rămase fără imagine și fără să fi fost vreodată instalate: sunt ale unor construiri căzute
tine_minte_neconstruitele() {
  local folder eticheta
  for folder in "$VERSIUNI"/*/; do
    [[ -d "$folder" ]] || continue
    eticheta="$(basename "$folder")"
    [[ "$eticheta" =~ ^[0-9a-f]{7,40}$ ]] || continue
    [[ "$eticheta" != "$(versiunea_curenta)" ]] || continue
    if [[ -f "$FISIER_VERSIUNI_INSTALATE" ]] && grep -q -x "$eticheta" "$FISIER_VERSIUNI_INSTALATE"; then continue; fi
    if docker image inspect "ofertare-aplicatie:$eticheta" > /dev/null 2>&1; then continue; fi
    tine_minte_nepornita "$eticheta"
  done
}

sterge_versiunile_nepornite() {
  [[ -s "$FISIER_VERSIUNI_NEPORNITE" ]] || return 0
  local nepornita ramase=""
  while IFS= read -r nepornita; do
    [[ -n "$nepornita" && "$nepornita" =~ ^[0-9a-f]{7,40}$ ]] || continue
    if [[ -f "$FISIER_VERSIUNI_INSTALATE" ]] && grep -q -x "$nepornita" "$FISIER_VERSIUNI_INSTALATE"; then continue; fi
    if [[ "$nepornita" == "$(versiunea_curenta)" ]]; then
      ramase+="$nepornita"$'\n'
      continue
    fi
    rm -rf "${VERSIUNI:?}/$nepornita"
    docker image rm "ofertare-aplicatie:$nepornita" "ofertare-teste:$nepornita" > /dev/null 2>&1 || true
    rm -f "$ARHIVE/ofertare-$nepornita.tar.gz"
    spune "   am șters versiunea $nepornita, care n-a pornit (folderul, imaginea și arhiva ei)."
  done < "$FISIER_VERSIUNI_NEPORNITE"
  printf '%s' "$ramase" > "$FISIER_VERSIUNI_NEPORNITE.nou"
  mv -f "$FISIER_VERSIUNI_NEPORNITE.nou" "$FISIER_VERSIUNI_NEPORNITE"
}

principal() {
  local arhiva="${1:-}" doar_pregatire="${2:-}"
  cere_root
  [[ -n "$arhiva" && -f "$arhiva" ]] || opreste "folosire: instaleaza-versiunea.sh <arhiva> [--doar-pregatire]"
  [[ -z "$doar_pregatire" || "$doar_pregatire" == "--doar-pregatire" ]] || opreste "argument necunoscut: $doar_pregatire"
  # ca operație: o instalare nu rămâne la jumătate dacă legătura cade (decizia 44 a)
  ca_operatie instaleaza-versiunea "$@"
  [[ -f "$FISIER_SETARI" ]] || opreste "lipsește fișierul de setări: rulează întâi pregateste-sistemul.sh."
  cere_setare ADRESA_APLICATIEI > /dev/null
  exec 9> "$RADACINA/.zavor-instalare"
  flock -n 9 || opreste "o altă instalare e în lucru."
  # fișierul trecător cu versiunea nouă nu rămâne în urmă, orice s-ar întâmpla
  trap 'rm -f "$SETARI"/versiune-noua.*' EXIT

  # versiunea se citește din arhivă: fișierul VERSIUNE, completat de „git archive” cu commitul și data lui
  local versiune eticheta data folder
  versiune="$(tar -xzOf "$arhiva" VERSIUNE)" || opreste "arhiva nu are fișierul VERSIUNE: nu e arhiva unui commit."
  eticheta="${versiune%% *}"
  data="$(printf '%s' "${versiune#* }" | tr -d '\r\n')"
  [[ "$eticheta" =~ ^[0-9a-f]{7,40}$ ]] || opreste "fișierul VERSIUNE din arhivă nu poartă un commit: arhiva nu a fost făcută de trimite-versiunea."
  folder="$VERSIUNI/$eticheta"

  local veche_eticheta="" veche_data="" veche_folder=""
  if [[ -L "$CURENTA" && -f "$FISIER_VERSIUNE" ]]; then
    veche_eticheta="$(setare ETICHETA "$FISIER_VERSIUNE")"
    veche_data="$(setare DATA "$FISIER_VERSIUNE" || true)"
    veche_folder="$(readlink -f "$CURENTA")"
  fi

  spune "Versiunea $eticheta (din $data)"
  spune "1. Despachetez"
  despacheteaza "$arhiva" "$folder"

  spune "2. Construiesc imaginea (versiunea veche merge în continuare)"
  if ! construieste_imaginea "$folder" "$eticheta"; then
    # pct. 57.4: versiunea neconstruită e ținută minte ca „nepornită”; nimic altceva nu a fost atins
    tine_minte_nepornita "$eticheta"
    opreste "imaginea versiunii $eticheta nu s-a construit: $(if [[ -n "$veche_eticheta" ]]; then printf 'versiunea care mergea (%s) merge în continuare, neatinsă' "$veche_eticheta"; else printf 'nu s-a instalat nimic'; fi). Ce a rămas pe disc din versiunea nouă (folderul și arhiva ei) se șterge la următoarea instalare reușită."
  fi

  local versiune_noua
  versiune_noua="$(mktemp "$SETARI/versiune-noua.XXXXXX")"
  scrie_versiunea "$versiune_noua" "$eticheta" "$data"

  if [[ "$doar_pregatire" == "--doar-pregatire" ]]; then
    [[ -z "$veche_folder" ]] || opreste "pe acest server merge deja o versiune: „--doar-pregatire” e doar pentru un server gol."
    rm -f "$versiune_noua"
    scrie_versiunea "$FISIER_VERSIUNE" "$eticheta" "$data"
    ln -sfn "$folder" "$CURENTA"
    compunere up --detach --no-build --wait baza
    spune "Versiunea e despachetată și construită; merge doar baza (goală). Urmează restaurarea sau instalarea obișnuită."
    return 0
  fi

  spune "3. Copia dinaintea actualizării"
  if [[ -n "$veche_folder" ]]; then
    "$AICI/copie.sh" actualizare
  else
    spune "   prima instalare: nu e nimic de copiat."
    compunere_a "$folder" "$versiune_noua" up --detach --no-build --wait baza
  fi

  spune "4. Migrările bazei"
  compunere_a "$folder" "$versiune_noua" run --rm --no-deps aplicatie npx prisma migrate deploy
  rm -f "$versiune_noua"

  spune "5. Comut la versiunea nouă"
  comuta_la "$folder" "$eticheta" "$data"

  spune "6. Aștept răspunsul sănătos (cel mult $TERMEN_SANATATE de secunde)"
  if ! asteapta_sanatatea "$eticheta"; then
    spune "Versiunea nouă NU a răspuns sănătos în $TERMEN_SANATATE de secunde. Ultimele rânduri din jurnalul ei:"
    compunere logs --no-color --tail 40 aplicatie || true
    tine_minte_nepornita "$eticheta"
    if [[ -n "$veche_folder" ]]; then
      spune "Revin la versiunea dinainte ($veche_eticheta)."
      comuta_la "$veche_folder" "$veche_eticheta" "$veche_data"
      if asteapta_sanatatea "$veche_eticheta"; then
        spune "Versiunea dinainte merge din nou. Baza a rămas cu migrările noi (sunt doar aditive); copia dinaintea actualizării e în $COPII/actualizare."
        sterge_versiunile_nepornite
      else
        spune "ATENȚIE: nici versiunea dinainte nu răspunde. Rulează stare.sh și vezi README, „ce faci când”."
      fi
    else
      spune "E prima instalare: nu există o versiune dinainte la care să revin. Aplicația a rămas pornită, ca să i se poată citi jurnalul."
      spune "Ce a rămas pe disc din această versiune se șterge la următoarea instalare reușită."
    fi
    exit 1
  fi

  printf '%s\n' "$eticheta" >> "$FISIER_VERSIUNI_INSTALATE"
  spune "7. Păstrez ultimele $VERSIUNI_PASTRATE versiuni"
  sterge_versiunile_vechi
  tine_minte_neconstruitele
  sterge_versiunile_nepornite
  spune "Gata: merge versiunea $eticheta."
  sanatate_din_interior || true
  spune ""
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
