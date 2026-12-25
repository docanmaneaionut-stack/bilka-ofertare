#!/usr/bin/env bash
set -euo pipefail
# Mutarea datelor (docs/FISA-SERVER.md, cap. 8.3 și cap. 10, pct. 49.4; planul S36, punctul 1): trimite pe server
# un export complet („Descarcă tot”) și dovada bazei de la birou. Exportul îl face Ionuț, din ecran, cu contul lui;
# Code îl copiază în folderul de copii, în „mutare”, iar scriptul primește DOAR fișiere din acel folder.
#   trimite-exportul.sh <fișier.zip>               mutarea adevărată: dovada se scoate din baza de lucru (doar citire)
#   trimite-exportul.sh <fișier.zip> --repetitie   repetiția, cu un export de probă: dovada se scoate din baza de
#                                                  test dată în mediul comenzii (MUTARE_BAZA_URL, cu „test” în numele
#                                                  schemei, și MUTARE_DATE_DIR)
#   … --doar-proba                                 aceiași pași, FĂRĂ server: exportul, dovada bazei, proba de la
#                                                  birou — nimic întrebat, nimic trimis (repetiția cu datele reale,
#                                                  cap. 10, pct. 53.5)
#   … --ingaduie-gol-necompletat <tabel.coloană>   îngăduința „gol / necompletat”, pe coloane numite (câte una la
#                                                  fiecare „--ingaduie-…”; pct. 53.3): ajunge la proba de la birou și
#                                                  în comanda care urmează pe server
# PROBA DE LA BIROU (pct. 53.4): înainte de a trimite ceva, exportul e restaurat de probă pe calculatorul din birou —
# într-o schemă de test făcută pentru asta, ștearsă la sfârșit — și comparat cu dovada bazei de la birou, cu aceeași
# regulă ca pe server (rândurile de jurnal ale exporturilor lăsate deoparte; îngăduința doar pe coloanele numite).
# Trece → ACEEAȘI dovadă pleacă pe server, odată cu exportul: baza de la birou e citită o singură dată. Nu trece →
# mutarea se oprește aici, cu serverul neatins. Dovada trimisă se păstrează și la birou, în folderul mutării (poartă
# doar numărători și sume): după înghețare, „ingheata.sh dovada” o compară cu una nouă (pct. 54.3).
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

principal() {
  local fisier="${1:-}"
  [[ -n "$fisier" && "$fisier" != --* ]] || opreste "folosire: trimite-exportul.sh <fișier.zip> [--repetitie] [--doar-proba] [--ingaduie-gol-necompletat <tabel.coloană>]…"
  shift
  local fel="" doar_proba=0 ingaduie=() argument astept_coloana=0
  for argument in "$@"; do
    if [[ "$astept_coloana" == "1" ]]; then
      coloana_numita "$argument"
      ingaduie+=(--ingaduie-gol-necompletat "$argument")
      astept_coloana=0
      continue
    fi
    case "$argument" in
      --repetitie) fel="--repetitie" ;;
      --doar-proba) doar_proba=1 ;;
      --ingaduie-gol-necompletat) astept_coloana=1 ;;
      *) opreste "argument necunoscut: $argument" ;;
    esac
  done
  [[ "$astept_coloana" == "0" ]] || coloana_numita ""

  local depozit
  depozit="$(git rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."

  # 1. fișierul: doar din folderul de copii, din „mutare”
  local mutare nume
  mutare="$(folderul_mutarii)"
  fisier="$(exportul_din_folderul_mutarii "$fisier")"
  nume="$(basename "$fisier")"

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

  if [[ "$doar_proba" == "1" ]]; then
    spune "2. Serverul — sărit: --doar-proba (nimic nu se întreabă și nimic nu se trimite)"
  else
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
  fi

  spune "3. Dovada bazei de la birou (doar citire — o singură dată)"
  local FOLDER_DATE=""
  if [[ "$fel" == "--repetitie" ]]; then baza_dovezii 1; else baza_dovezii 0; fi
  export DATABASE_URL
  FOLDER_DE_LUCRU="$(mktemp -d)"
  trap 'rm -rf "$FOLDER_DE_LUCRU"' EXIT
  local dovada="$FOLDER_DE_LUCRU/dovada-birou.json" cod=0 nu_e_la_zi=0
  (cd server && node scripts/mutare/dovada.mjs baza --date "$FOLDER_DATE" --export "$(pentru_node "$fisier")" --iesire "$(pentru_node "$dovada")") || cod=$?
  unset DATABASE_URL
  [[ "$cod" != "5" ]] || opreste "migrările bazei de la birou nu sunt cele ale versiunii $scurt (vezi mai sus)."
  if [[ "$cod" == "6" && "$doar_proba" == "1" ]]; then
    # la --doar-proba nu se trimite nimic: proba se face oricum, ca să se vadă tot ce diferă
    spune "   Exportul nu mai e la zi (vezi mai sus). Merg mai departe doar pentru că e --doar-proba: rezultatul rămâne „nu trece”."
    nu_e_la_zi=1
    cod=0
  fi
  [[ "$cod" != "6" ]] || opreste "exportul nu mai e la zi (vezi mai sus ce s-a scris după el): fă unul nou, cu nimeni lucrând în soft — nici măcar o intrare în cont —, și trimite-l pe acela."
  [[ "$cod" == "0" ]] || opreste "dovada bazei de la birou nu a ieșit (cod $cod)."

  spune "4. Proba de la birou: exportul, restaurat pe o schemă de test și comparat cu dovada de mai sus"
  local rezultat_proba="$mutare/proba-de-la-birou-${nume%.zip}.json" de_proba=()
  if [[ "$fel" == "--repetitie" ]]; then de_proba=(--doar-de-proba); fi
  cod=0
  (cd server && node scripts/mutare/proba-de-restaurare.mjs --export "$(pentru_node "$fisier")" --nume birou --dovada "$(pentru_node "$dovada")" --numele-dovezii birou --rezultat "$(pentru_node "$rezultat_proba")" "${de_proba[@]}" "${ingaduie[@]}") || cod=$?
  [[ "$cod" == "0" ]] || opreste "proba de la birou NU a trecut: exportul restaurat nu e întocmai baza de la birou (vezi mai sus tabelul, coloanele și numărul de rânduri; rezultatul întreg: $(basename "$rezultat_proba"), în folderul mutării). Nu s-a trimis nimic: serverul e neatins."
  [[ "$nu_e_la_zi" == "0" ]] || opreste "exportul nu mai e la zi (vezi pasul 3): proba a trecut, dar acest export nu se trimite. Nu s-a trimis nimic: serverul e neatins."
  if [[ "$doar_proba" == "1" ]]; then
    spune "Proba de la birou a trecut. Nu s-a trimis nimic (--doar-proba): serverul nu a fost întrebat și nu a fost atins."
    return 0
  fi

  spune "5. Trimit exportul și dovada pe server"
  # aceeași dovadă se păstrează și la birou, pentru compararea de după înghețare (pct. 54.3)
  local pastrata="$mutare/dovada-birou-${nume%.zip}.json"
  cp -f "$dovada" "$pastrata"
  local suma
  suma="$(sha256sum "$fisier" | cut -d' ' -f1)"
  pe_server "install -d -m 700 '$MUTARE_SERVER' && rm -f '$MUTARE_SERVER/$nume' '$MUTARE_SERVER/dovada-birou.json'"
  scp -q -F "$CONFIG_SSH" "$fisier" "$dovada" "$GAZDA:$MUTARE_SERVER/"
  [[ "$(pe_server "chmod 600 '$MUTARE_SERVER/$nume' '$MUTARE_SERVER/dovada-birou.json' && sha256sum '$MUTARE_SERVER/$nume'" | cut -d' ' -f1 | tr -d '\r\n')" == "$suma" ]] || opreste "exportul ajuns pe server nu e întocmai cel trimis (suma de control diferă)."
  spune "   exportul ($(du -h "$fisier" | cut -f1)) și dovada sunt pe server, într-un folder citibil doar de root."
  spune "   Dovada trimisă e păstrată și la birou, în folderul mutării ($(basename "$pastrata")): după înghețare, ingheata.sh dovada o compară cu una nouă."
  local urmeaza="pe-server.sh muta-datele $nume"
  if [[ "$fel" == "--repetitie" ]]; then urmeaza+=" --repetitie"; fi
  if ((${#ingaduie[@]} > 0)); then urmeaza+=" ${ingaduie[*]}"; fi
  spune "Urmează: $urmeaza"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
