#!/usr/bin/env bash
set -euo pipefail
# Mutarea datelor (docs/FISA-SERVER.md, cap. 8.3 și cap. 10, pct. 49.4; planul S36, punctul 1): trimite pe server
# un export complet („Descarcă tot”) și dovada bazei de la birou. Exportul îl face Ionuț, din ecran, cu contul lui;
# Code îl copiază în folderul de copii, în „mutare”, iar scriptul primește DOAR fișiere din acel folder.
#   trimite-exportul.sh <fișier.zip>               mutarea adevărată: dovada se scoate din baza de lucru (doar citire)
#   trimite-exportul.sh <fișier.zip> --repetitie   repetiția, cu un export de probă: dovada se scoate din baza de
#                                                  test dată în mediul comenzii (MUTARE_BAZA_URL, cu „test” în numele
#                                                  schemei, și MUTARE_DATE_DIR)
# Se rulează din depozit. Nu trimite nimic înainte ca TOATE verificările să fi trecut. Refuză:
#   - un fișier din afara folderului hotărât; un fișier care nu e un export complet; un export de probă la mutare
#     și unul cu date reale la repetiție;
#   - un depozit cu modificări necomise; alt commit la birou decât versiunea care merge pe server;
#   - o bază de la birou ale cărei migrări nu sunt cele ale versiunii; un export care nu mai e la zi (baza sau
#     folderul de date s-au schimbat de când a fost făcut);
#   - un server care poartă deja date reale, pe care aplicația merge, a cărui bază nu e goală ori al cărui folder
#     de date nu e gol (întâi restaureaza.sh --pune-deoparte), sau pe care e o operație în lucru.
# Baza de la birou e doar citită (o singură tranzacție „doar citire”). În ieșire nu apare niciun conținut: doar
# numărători, sume de control și nume de tabele. Pe server exportul ajunge într-un folder citibil doar de root și
# e șters de muta-datele.sh la sfârșit, reușit sau nu.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

FOLDER_DE_LUCRU=""

# o valoare din server/.env, fără a o afișa
din_env() {
  local nume="$1" rand
  rand="$(grep -m1 -E "^${nume}=" "$2" | tr -d '\r')" || return 1
  rand="${rand#*=}"
  rand="${rand#\"}"
  rand="${rand%\"}"
  printf '%s' "$rand"
}

principal() {
  local fisier="${1:-}" fel="${2:-}"
  [[ -n "$fisier" ]] || opreste "folosire: trimite-exportul.sh <fișier.zip> [--repetitie]"
  [[ -z "$fel" || "$fel" == "--repetitie" ]] || opreste "argument necunoscut: $fel"

  local depozit
  depozit="$(git rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."

  # 1. fișierul: doar din folderul de copii, din „mutare”
  local mutare nume
  mutare="$(folderul_mutarii)"
  [[ -f "$fisier" ]] || opreste "nu găsesc fișierul."
  nume="$(basename "$fisier")"
  [[ "$nume" =~ ^[A-Za-z0-9._-]+\.zip$ ]] || opreste "numele fișierului are semne neașteptate (litere, cifre, punct, liniuță; .zip)."
  [[ "$(cd "$(dirname "$fisier")" && pwd -P)" == "$(cd "$mutare" && pwd -P)" ]] || opreste "scriptul primește doar fișiere din folderul mutării (în folderul de copii, „mutare”)."
  fisier="$(cd "$mutare" && pwd -P)/$nume"

  cd "$depozit"
  [[ -z "$(git status --porcelain)" ]] || opreste "sunt modificări necomise în depozit: softul de la birou trebuie să fie exact un commit."
  local scurt
  scurt="$(git rev-parse --short HEAD)"

  spune "1. Exportul"
  if [[ "$fel" == "--repetitie" ]]; then
    (cd server && node scripts/mutare/dovada.mjs export "$(cygpath -m "$fisier" 2> /dev/null || printf '%s' "$fisier")" --doar-de-proba) || opreste "fișierul nu e bun pentru repetiție (trebuie un export complet, de probă)."
  else
    (cd server && node scripts/mutare/dovada.mjs export "$(cygpath -m "$fisier" 2> /dev/null || printf '%s' "$fisier")" --doar-reale) || opreste "fișierul nu e bun pentru mutare (trebuie un export complet, făcut din ecran cu „Descarcă tot”)."
  fi

  spune "2. Serverul"
  cere_legatura
  local raspuns
  raspuns="$(pe_server "$UNELTE_SERVER/pe-server/stare.sh mutare" | tr -d '\r')" || opreste "serverul nu a răspuns la întrebarea dinaintea mutării."
  local versiune fel_date aplicatia randuri fisiere operatie
  versiune="$(sed -n 's/^versiune=//p' <<< "$raspuns")"
  fel_date="$(sed -n 's/^date=//p' <<< "$raspuns")"
  aplicatia="$(sed -n 's/^aplicatia=//p' <<< "$raspuns")"
  randuri="$(sed -n 's/^randuri=//p' <<< "$raspuns")"
  fisiere="$(sed -n 's/^fisiere=//p' <<< "$raspuns")"
  operatie="$(sed -n 's/^operatie=//p' <<< "$raspuns")"
  spune "   versiunea $versiune · date: $fel_date · aplicația: $aplicatia · rânduri în bază: $randuri · fișiere de date: $fisiere · operație în lucru: $operatie"
  [[ "$versiune" == "$scurt" ]] || opreste "softul de la birou e la commitul $scurt, iar pe server merge versiunea „$versiune”: trebuie să fie același commit."
  [[ "$fel_date" == "de-proba" ]] || opreste "serverul poartă deja date reale: mutarea nu se face a doua oară peste ele."
  [[ "$aplicatia" == "oprita" ]] || opreste "aplicația de pe server nu e oprită ($aplicatia): întâi pe-server.sh restaureaza --pune-deoparte."
  [[ "$randuri" == "0" ]] || opreste "baza de pe server nu e goală ($randuri rânduri): întâi pe-server.sh restaureaza --pune-deoparte."
  [[ "$fisiere" == "0" ]] || opreste "folderul de date de pe server nu e gol ($fisiere): întâi pe-server.sh restaureaza --pune-deoparte."
  [[ "$operatie" == "niciuna" ]] || opreste "pe server e o operație în lucru ($operatie): pe-server.sh intretinere ultima-operatie."

  spune "3. Dovada bazei de la birou (doar citire)"
  local folder_date
  export DATABASE_URL
  if [[ "$fel" == "--repetitie" ]]; then
    [[ -n "${MUTARE_BAZA_URL:-}" && -n "${MUTARE_DATE_DIR:-}" ]] || opreste "la repetiție, baza de test și folderul ei de date se dau în mediul comenzii (MUTARE_BAZA_URL, MUTARE_DATE_DIR)."
    [[ "$MUTARE_BAZA_URL" =~ [?\&]schema=[A-Za-z0-9_]*test[A-Za-z0-9_]* ]] || opreste "la repetiție, schema bazei trebuie să aibă „test” în nume."
    DATABASE_URL="$MUTARE_BAZA_URL"
    folder_date="$MUTARE_DATE_DIR"
  else
    [[ -z "${MUTARE_BAZA_URL:-}" && -z "${MUTARE_DATE_DIR:-}" ]] || opreste "la mutarea adevărată, baza e cea de lucru: MUTARE_BAZA_URL și MUTARE_DATE_DIR nu se dau."
    DATABASE_URL="$(din_env DATABASE_URL server/.env)" || opreste "nu găsesc adresa bazei de lucru (server/.env)."
    folder_date="$(din_env DATE_DIR server/.env || true)"
    [[ -n "$folder_date" ]] || folder_date="data"
  fi
  FOLDER_DE_LUCRU="$(mktemp -d)"
  trap 'rm -rf "$FOLDER_DE_LUCRU"' EXIT
  local dovada="$FOLDER_DE_LUCRU/dovada-birou.json" cod=0
  (cd server && node scripts/mutare/dovada.mjs baza --date "$folder_date" --export "$(cygpath -m "$fisier" 2> /dev/null || printf '%s' "$fisier")" --iesire "$(cygpath -m "$dovada" 2> /dev/null || printf '%s' "$dovada")") || cod=$?
  unset DATABASE_URL
  [[ "$cod" != "5" ]] || opreste "migrările bazei de la birou nu sunt cele ale versiunii $scurt (vezi mai sus)."
  [[ "$cod" != "6" ]] || opreste "exportul nu mai e la zi: fă unul nou, cu nimeni lucrând în soft, și trimite-l pe acela."
  [[ "$cod" == "0" ]] || opreste "dovada bazei de la birou nu a ieșit (cod $cod)."

  spune "4. Trimit exportul și dovada pe server"
  local suma
  suma="$(sha256sum "$fisier" | cut -d' ' -f1)"
  pe_server "install -d -m 700 '$MUTARE_SERVER' && rm -f '$MUTARE_SERVER/$nume' '$MUTARE_SERVER/dovada-birou.json'"
  scp -q -F "$CONFIG_SSH" "$fisier" "$dovada" "$GAZDA:$MUTARE_SERVER/"
  [[ "$(pe_server "chmod 600 '$MUTARE_SERVER/$nume' '$MUTARE_SERVER/dovada-birou.json' && sha256sum '$MUTARE_SERVER/$nume'" | cut -d' ' -f1 | tr -d '\r\n')" == "$suma" ]] || opreste "exportul ajuns pe server nu e întocmai cel trimis (suma de control diferă)."
  spune "   exportul ($(du -h "$fisier" | cut -f1)) și dovada sunt pe server, într-un folder citibil doar de root."
  if [[ "$fel" == "--repetitie" ]]; then
    spune "Urmează: pe-server.sh muta-datele $nume --repetitie"
  else
    spune "Urmează: pe-server.sh muta-datele $nume"
  fi
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
