#!/usr/bin/env bash
set -euo pipefail
# Mutarea datelor (docs/FISA-SERVER.md, cap. 8.3 și cap. 10, pct. 49; planul S36, punctul 1): restaurează pe server
# un export complet („Descarcă tot”) adus de la birou de trimite-exportul.sh și dovedește că „tot ce e pe calculator
# e și pe server”. Abia apoi pornește aplicația.
#   muta-datele.sh <export.zip>                                mutarea adevărată: la reușită scrie semnul „date reale”
#   muta-datele.sh <export.zip> --repetitie                    repetiția, cu un export de probă: fără semn
#   muta-datele.sh <export.zip> --ingaduie-gol-necompletat     trece și dacă SINGURA diferență e „gol” devenit
#                                                              „necompletat” (îngăduința o dă Claude chat, dinainte,
#                                                              pe raportul repetiției cu datele reale — pct. 49.5)
# Exportul și dovada de la birou stau în folderul mutării (citibil doar de root); exportul poartă parolele criptate
# ale conturilor și se ȘTERGE LA SFÂRȘIT, reușit sau nu.
#
# Refuză: dacă serverul poartă deja date reale; dacă aplicația merge; dacă baza are vreun rând ori folderul de date
# vreun fișier (întâi restaureaza.sh --pune-deoparte); dacă exportul nu e complet; dacă dovada de la birou lipsește;
# un export de probă fără --repetitie și un export cu date reale cu --repetitie.
# Pașii: migrările pe baza goală → restaurarea (npm run restore, din imaginea aplicației) → dovada serverului →
# compararea cu dovada de la birou → pornirea aplicației → semnul.
# Dacă verificarea nu iese: aplicația NU pornește, semnul NU se scrie, iar ce a restaurat scriptul se golește la loc
# (baza și folderul de date erau goale la început) — serverul rămâne fără datele din export (cap. 8.4). Datele de la
# birou n-au fost atinse: mutarea nu costă nimic dacă nu reușește.
# În ieșire și în jurnal nu ajunge niciun conținut: doar numărători, sume de control și nume de tabele și coloane.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

DOVADA_BIROU="dovada-birou.json"
DOVADA_SERVER="dovada-server.json"
PENTRU_CONTAINER=""
EXPORT=""
AM_RESTAURAT=0
REUSIT=0
TERMEN_SANATATE="${OFERTARE_TERMEN_SANATATE:-120}"

# o comandă în imaginea aplicației, cu folderul mutării văzut ca /mutare; rulează ca utilizatorul fără drepturi al
# imaginii — de aceea restaurarea lasă în folderul de date fișiere pe care aplicația le poate scrie
in_aplicatie() {
  local fel="$1"
  shift
  compunere run --rm --no-deps -T -v "$PENTRU_CONTAINER:/mutare:$fel" aplicatie "$@"
}

numara_fisierele_de_date() {
  docker run --rm --network none -v "${PROIECT}_date:/date:ro" "$(imaginea_bazei)" bash -c "find /date -mindepth 1 | wc -l" | tr -d '\r\n '
}

randurile_bazei() {
  randuri_pe_tabel "$1" | tr -d '\r' | awk -F ';' '{ s += $2 } END { print s + 0 }'
}

# golește la loc ce a restaurat scriptul: baza (făcută din nou, goală) și folderul de date
goleste_ce_am_restaurat() {
  local baza utilizator
  baza="$(cere_setare BAZA_NUME)"
  utilizator="$(cere_setare BAZA_UTILIZATOR)"
  spune "Golesc la loc ce am restaurat (baza și folderul de date erau goale la început):"
  compunere exec -T baza psql -U "$utilizator" -d postgres -q -v ON_ERROR_STOP=1 -c "DROP DATABASE \"$baza\"" || return 1
  fa_baza_goala "$baza" || return 1
  docker run --rm --network none -v "${PROIECT}_date:/date" "$(imaginea_bazei)" bash -c "find /date -mindepth 1 -delete" || return 1
  spune "   baza: $(randurile_bazei "$baza") rânduri; folderul de date: $(numara_fisierele_de_date) fișiere."
}

la_iesire() {
  local cod=$?
  trap - EXIT
  if [[ "$REUSIT" != "1" && "$AM_RESTAURAT" == "1" ]]; then
    goleste_ce_am_restaurat || spune "ATENȚIE: nu am putut goli tot ce am restaurat — baza sau folderul de date mai țin date din export. Aplicația e oprită; nu o porni."
  fi
  # exportul poartă parolele criptate ale conturilor: nu rămâne pe server
  if [[ -n "$EXPORT" ]]; then
    rm -f "$MUTARE/$EXPORT"
    if [[ -n "$PENTRU_CONTAINER" && -d "$PENTRU_CONTAINER" ]]; then
      shred -u "$PENTRU_CONTAINER/$EXPORT" 2> /dev/null || rm -f "$PENTRU_CONTAINER/$EXPORT"
      # dovezile (numărători și sume, fără conținut) rămân, pentru raport
      mkdir -p "$MUTARE/dovezi"
      mv -f "$PENTRU_CONTAINER"/dovada-*.json "$MUTARE/dovezi/" 2> /dev/null || true
      chown -R root:root "$MUTARE/dovezi" 2> /dev/null || true
      rm -rf "$PENTRU_CONTAINER"
    fi
    if [[ -e "$MUTARE/$EXPORT" || -e "$PENTRU_CONTAINER/$EXPORT" ]]; then spune "ATENȚIE: exportul NU a putut fi șters de pe server."; else spune "Exportul a fost șters de pe server."; fi
  fi
  if [[ "$REUSIT" != "1" ]]; then spune "MUTAREA NU A REUȘIT: aplicația nu a fost pornită, serverul nu poartă semnul „date reale”. Datele de la birou nu au fost atinse."; fi
  exit "$cod"
}

principal() {
  cere_root
  ca_operatie muta-datele "$@"
  umask 077
  local repetitie=0 ingaduie=() argument
  for argument in "$@"; do
    case "$argument" in
      --repetitie) repetitie=1 ;;
      --ingaduie-gol-necompletat) ingaduie=(--ingaduie-gol-necompletat) ;;
      --*) opreste "argument necunoscut: $argument" ;;
      *)
        [[ -z "$EXPORT" ]] || opreste "un singur export."
        [[ "$argument" =~ ^[A-Za-z0-9._-]+\.zip$ ]] || opreste "numele exportului are semne neașteptate (se dă doar numele fișierului din folderul mutării)."
        EXPORT="$argument"
        ;;
    esac
  done
  [[ -n "$EXPORT" ]] || opreste "folosire: muta-datele.sh <export.zip> [--repetitie] [--ingaduie-gol-necompletat]"
  [[ -f "$MUTARE/$EXPORT" ]] || {
    EXPORT=""
    opreste "nu găsesc exportul în folderul mutării (îl aduce trimite-exportul.sh)."
  }
  # de aici, orice s-ar întâmpla, exportul se șterge la sfârșit
  trap la_iesire EXIT
  [[ -f "$MUTARE/$DOVADA_BIROU" ]] || opreste "lipsește dovada de la birou (o aduce trimite-exportul.sh, odată cu exportul)."

  spune "1. Unde suntem"
  [[ -f "$CURENTA/instalare/compose.yml" ]] || opreste "nu e instalată nicio versiune."
  [[ "$(felul_datelor)" != "reale" ]] || opreste "serverul poartă deja date reale (mutate la $(setare MUTATE_LA "$FISIER_DATE_REALE" || printf '?')): mutarea nu se face a doua oară peste ele."
  [[ -z "$(compunere ps --quiet --status running aplicatie)" ]] || opreste "aplicația merge: întâi restaureaza.sh --pune-deoparte (oprește aplicația și pune deoparte datele de acum)."
  local baza versiune
  baza="$(cere_setare BAZA_NUME)"
  versiune="$(versiunea_curenta)"
  compunere up --detach --no-build --wait baza
  [[ "$(randurile_bazei "$baza")" == "0" ]] || opreste "baza nu e goală: întâi restaureaza.sh --pune-deoparte."
  [[ "$(numara_fisierele_de_date)" == "0" ]] || opreste "folderul de date nu e gol: întâi restaureaza.sh --pune-deoparte."
  spune "   versiunea $versiune; aplicația e oprită; baza și folderul de date sunt goale; ordonarea bazei: $(ordonarea_unei_baze "$baza")"

  # exportul și dovada trec într-un folder pe care îl poate citi doar utilizatorul fără drepturi al imaginii (1000)
  PENTRU_CONTAINER="$MUTARE/pentru-container"
  rm -rf "$PENTRU_CONTAINER"
  install -d -m 700 -o 1000 -g 1000 "$PENTRU_CONTAINER"
  mv "$MUTARE/$EXPORT" "$PENTRU_CONTAINER/$EXPORT"
  cp "$MUTARE/$DOVADA_BIROU" "$PENTRU_CONTAINER/$DOVADA_BIROU"
  chown 1000:1000 "$PENTRU_CONTAINER/$EXPORT" "$PENTRU_CONTAINER/$DOVADA_BIROU"
  chmod 600 "$PENTRU_CONTAINER/$EXPORT" "$PENTRU_CONTAINER/$DOVADA_BIROU"

  spune "2. Exportul"
  if [[ "$repetitie" == "1" ]]; then
    in_aplicatie ro node scripts/mutare/dovada.mjs export "/mutare/$EXPORT" --doar-de-proba || opreste "exportul nu e bun pentru repetiție (trebuie un export complet, de probă)."
  else
    in_aplicatie ro node scripts/mutare/dovada.mjs export "/mutare/$EXPORT" --doar-reale || opreste "exportul nu e bun pentru mutare (trebuie un export complet; un export de probă se dă cu --repetitie)."
  fi

  spune "3. Migrările, pe baza goală"
  AM_RESTAURAT=1
  compunere run --rm --no-deps -T aplicatie npx prisma migrate deploy

  spune "4. Restaurarea (npm run restore)"
  local inceput
  inceput="$(date +%s)"
  in_aplicatie ro npm run --silent restore -- "/mutare/$EXPORT" || opreste "restaurarea nu a reușit."
  spune "   restaurat în $(($(date +%s) - inceput)) secunde."

  spune "5. Dovada serverului"
  in_aplicatie rw node scripts/mutare/dovada.mjs baza --iesire "/mutare/$DOVADA_SERVER" || opreste "dovada serverului nu a ieșit (migrările bazei nu sunt cele ale versiunii?)."

  spune "6. Compararea: tot ce e la birou e și pe server?"
  local cod=0
  in_aplicatie ro node scripts/mutare/dovada.mjs compara "/mutare/$DOVADA_BIROU" "/mutare/$DOVADA_SERVER" "${ingaduie[@]}" || cod=$?
  if [[ "$cod" == "4" ]]; then opreste "singura diferență e „gol” devenit „necompletat”, iar îngăduința nu a fost dată (--ingaduie-gol-necompletat, doar cu hotărârea lui Claude chat)."; fi
  [[ "$cod" == "0" ]] || opreste "verificarea NU a ieșit: serverul nu are întocmai ce e la birou (vezi mai sus ce diferă)."

  spune "7. Pornesc aplicația"
  compunere up --detach --no-build
  local asteptat=0
  until sanatate_din_interior > /dev/null 2>&1; do
    ((asteptat < TERMEN_SANATATE)) || opreste "aplicația nu răspunde la /api/sanatate după $TERMEN_SANATATE secunde (intretinere.sh jurnal aplicatie)."
    sleep 2
    asteptat=$((asteptat + 2))
  done
  spune "   $(sanatate_din_interior | tr -d '\r')"

  # de aici mutarea e făcută: ce s-a restaurat rămâne
  REUSIT=1
  if [[ "$repetitie" == "1" ]]; then
    spune "Gata — REPETIȚIA a reușit: serverul lucrează cu datele de probă aduse de la birou. Semnul „date reale” NU a fost scris."
  else
    (umask 077 && printf 'MUTATE_LA=%s\nVERSIUNE=%s\nEXPORT=%s\n' "$(acum_iso)" "$versiune" "$EXPORT" > "$FISIER_DATE_REALE")
    chmod 600 "$FISIER_DATE_REALE"
    spune "Gata — MUTAREA a reușit: serverul lucrează cu datele reale. De acum: datele de probă și măsurătoarea B sunt refuzate, iar de la birou pleacă spre server doar ce e pe GitHub (origin/main)."
    spune "Urmează, imediat: prima copie a datelor reale (copie.sh actualizare), trasă și la birou."
  fi
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
