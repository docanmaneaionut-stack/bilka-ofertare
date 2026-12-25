#!/usr/bin/env bash
set -euo pipefail
# Înghețarea softului de la birou, după mutare (docs/FISA-SERVER.md, cap. 8.4, pasul 4, și cap. 10, pct. 49.6 și
# 49.7; planul S36, punctul 5). Se rulează DOAR la cuvântul „Merge” al lui Ionuț, de Code.
#   ingheata.sh stare                                              spune dacă 4000 și 5173 răspund și dacă semnul există
#   ingheata.sh acum <adresa-aplicației> --la-cuvantul-merge       oprește instanța de lucru (serverul de pe 4000 și
#                                                                  interfața de pe 5173, cu ferestrele lor), arată că
#                                                                  nu mai răspund și pune semnul INGHETAT.txt
#   ingheata.sh dovada <fișier.zip> [--repetitie]                  IMEDIAT DUPĂ ÎNGHEȚARE (cap. 10, pct. 54.3): scoate
#                                                                  din nou dovada bazei de la birou — cu același
#                                                                  export și aceeași regulă — și o compară cu cea
#                                                                  păstrată de trimite-exportul.sh în folderul mutării.
#                                                                  Între dovada trimisă și „Merge” softul de la birou
#                                                                  încă mergea: ce s-ar fi scris atunci ar rămâne doar
#                                                                  la birou. La fel → se trece în JURNAL; altfel →
#                                                                  tabelele și numărul de rânduri ajung la Ionuț.
#                                                                  Baza e doar citită.
# Ce NU atinge: baza de date (rămâne întreagă, cu PostgreSQL pornit — dezvoltarea merge mai departe pe baza de
# test), folderul de date, nimic altceva de pe calculator. Oprește doar programele care ascultă pe cele două
# porturi și programele care le-au pornit (fereastra lor), ca supraveghetorul să nu le pornească la loc.
# Cu semnul pus, pornire.cmd nu mai pornește nimic și spune unde s-a mutat softul. Semnul se comite.
# Dezghețarea (doar la întoarcerea la birou): se scoate semnul, cu un commit; pornire.cmd pornește din nou softul.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

PORTURI=(4000 5173)
SEMN="INGHETAT.txt"

# numerele programelor care ascultă pe un port
ascultatorii() {
  netstat -ano -p TCP | tr -d '\r' | awk -v port=":$1" '$1 == "TCP" && $4 == "LISTENING" && substr($2, length($2) - length(port) + 1) == port { print $5 }' | sort -u
}

# „<numărul părintelui> <numele programului>” pentru un program
parintele() {
  powershell -NoProfile -NonInteractive -Command "\$p = Get-CimInstance Win32_Process -Filter 'ProcessId=$1'; if (\$p) { '{0} {1}' -f \$p.ParentProcessId, \$p.Name }" | tr -d '\r'
}

# de la programul care ascultă, în sus: supraveghetorii (node) și fereastra care i-a pornit (cmd) — acolo se oprește
varful() {
  local pid="$1" parinte nume urcat=0
  while ((urcat < 6)); do
    read -r parinte _ <<< "$(parintele "$pid")"
    [[ "$parinte" =~ ^[0-9]+$ && "$parinte" != "0" ]] || break
    read -r _ nume <<< "$(parintele "$parinte")"
    case "${nume,,}" in
      node.exe) pid="$parinte" ;;
      cmd.exe)
        pid="$parinte"
        break
        ;;
      *) break ;;
    esac
    urcat=$((urcat + 1))
  done
  printf '%s' "$pid"
}

raspunde() { curl -s -o /dev/null --max-time 5 "http://localhost:$1/" 2> /dev/null; }

stare() {
  local port
  for port in "${PORTURI[@]}"; do
    if [[ -n "$(ascultatorii "$port")" ]] || raspunde "$port"; then spune "Portul $port: RĂSPUNDE."; else spune "Portul $port: nu răspunde."; fi
  done
  if [[ -f "$1/$SEMN" ]]; then
    spune "Semnul de înghețare: pus."
    sed 's/^/   /' "$1/$SEMN"
  else
    spune "Semnul de înghețare: nu e pus."
  fi
}

principal() {
  local depozit
  depozit="$(git -C "$AICI" rev-parse --show-toplevel 2> /dev/null)" || opreste "scriptul se rulează din depozitul softului."
  case "${1:-}" in
    stare)
      stare "$depozit"
      ;;
    acum)
      local adresa="${2:-}"
      [[ "$adresa" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || opreste "folosire: ingheata.sh acum <adresa-aplicației> --la-cuvantul-merge"
      [[ "${3:-}" == "--la-cuvantul-merge" ]] || opreste "înghețarea se face doar la cuvântul „Merge” al lui Ionuț: ingheata.sh acum <adresa-aplicației> --la-cuvantul-merge"
      local port pid de_oprit
      for port in "${PORTURI[@]}"; do
        while IFS= read -r pid; do
          [[ "$pid" =~ ^[0-9]+$ && "$pid" != "0" ]] || continue
          de_oprit="$(varful "$pid")"
          spune "Portul $port: opresc programul $de_oprit și tot ce a pornit el."
          MSYS_NO_PATHCONV=1 taskkill /PID "$de_oprit" /T /F > /dev/null || opreste "nu am putut opri programul de pe portul $port."
        done < <(ascultatorii "$port")
      done
      sleep 2
      for port in "${PORTURI[@]}"; do
        [[ -z "$(ascultatorii "$port")" ]] || opreste "pe portul $port încă ascultă ceva: nu pun semnul."
        ! raspunde "$port" || opreste "portul $port încă răspunde: nu pun semnul."
        spune "Portul $port: nu mai răspunde."
      done
      printf 'Softul s-a mutat la https://%s, la %s.\r\nPe acest calculator nu se mai lucreaza: datele de aici sunt cele din ziua mutarii.\r\nDezghetarea se face doar la intoarcerea la birou (instalare/README.md).\r\n' "$adresa" "$(date +%d.%m.%Y)" > "$depozit/$SEMN"
      spune "Semnul de înghețare e pus ($SEMN, la rădăcina depozitului): pornire.cmd nu mai pornește nimic. Comite-l."
      ;;
    dovada)
      local fisier="${2:-}" repetitie=0
      [[ -n "$fisier" ]] || opreste "folosire: ingheata.sh dovada <fișier.zip> [--repetitie]"
      [[ -z "${3:-}" || "${3:-}" == "--repetitie" ]] || opreste "argument necunoscut: ${3:-}"
      if [[ "${3:-}" == "--repetitie" ]]; then repetitie=1; fi
      local mutare nume pastrata noua
      mutare="$(folderul_mutarii)"
      fisier="$(exportul_din_folderul_mutarii "$fisier")"
      nume="$(basename "$fisier")"
      pastrata="$mutare/dovada-birou-${nume%.zip}.json"
      noua="$mutare/dovada-dupa-inghetare-${nume%.zip}.json"
      [[ -f "$pastrata" ]] || opreste "nu găsesc dovada păstrată la trimitere (în folderul mutării, $(basename "$pastrata")): o lasă trimite-exportul.sh."
      cd "$depozit"
      if [[ "$repetitie" == "0" ]]; then stare "$depozit"; fi
      spune "1. Dovada bazei de la birou, din nou (doar citire), cu același export"
      local FOLDER_DATE="" cod=0
      baza_dovezii "$repetitie"
      export DATABASE_URL
      (cd server && node scripts/mutare/dovada.mjs baza --date "$FOLDER_DATE" --export "$(pentru_node "$fisier")" --iesire "$(pentru_node "$noua")") || cod=$?
      unset DATABASE_URL
      # „exportul nu mai e la zi” (6) nu oprește aici: tocmai asta se caută; compararea spune ce s-a scris
      [[ "$cod" == "0" || "$cod" == "6" ]] || opreste "dovada bazei de la birou nu a ieșit (cod $cod)."
      spune "2. Compararea cu dovada păstrată la trimitere"
      cod=0
      (cd server && DOVADA_NUME_A="trimitere" DOVADA_NUME_B="înghețare" node scripts/mutare/dovada.mjs compara "$(pentru_node "$pastrata")" "$(pentru_node "$noua")") || cod=$?
      if [[ "$cod" == "0" ]]; then
        spune "LA FEL: între dovada trimisă și înghețare nu s-a scris nimic în baza de la birou. Se trece în JURNAL."
      else
        spune "DIFERĂ: tabelele și numărul de rânduri de mai sus ajung la Ionuț, care hotărăște (se trec de mână pe server). Un curs nou luat singur de soft se spune, dar nu cere nimic."
        exit 3
      fi
      ;;
    *) opreste "folosire: ingheata.sh stare | acum <adresa-aplicației> --la-cuvantul-merge | dovada <fișier.zip> [--repetitie]" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
