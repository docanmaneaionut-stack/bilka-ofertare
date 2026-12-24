#!/usr/bin/env bash
set -euo pipefail
# Locul 2 al copiilor, în fiecare zi: sarcina programată a calculatorului din birou care rulează trage-copia.sh
# (docs/FISA-SERVER.md, cap. 6 și cap. 10, pct. 43.1 și 44). Se pune DOAR cu acordul lui Ionuț (dat la 24.12.2026,
# pentru ora 07:30) și doar după cheia-copiilor.sh, care hotărăște folderul de copii.
#   programeaza-tragerea.sh pune      pune (sau pune din nou) sarcina zilnică de la 07:30
#   programeaza-tragerea.sh stare     spune dacă sarcina există, când a mers ultima dată și ultimele trageri
#   programeaza-tragerea.sh scoate    scoate sarcina; copiile și jurnalul tragerilor rămân
# Sarcina merge sub contul Windows care o pune, fără nicio parolă ținută de Windows: de aceea merge DOAR CÂT E
# CINEVA INTRAT ÎN CONT. După o repornire a calculatorului, tragerile se opresc până intră cineva în cont; ora
# pierdută se recuperează la prima ocazie. Cât ține tragerea, pe ecran stă o fereastră neagră.
# Ce scrie fiecare tragere se adună în trageri.log, în folderul de copii. Nimic din acest script nu cere drepturi
# de administrator și nu instalează nimic.

AICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$AICI/comun.sh"

FISIER_FOLDER_COPII="$SETARI_BIROU/folder_copii_roofdata_app"
NUME_SARCINA="Roofdata - trage copia"
ORA="07:30"
JURNAL_TRAGERI="trageri.log"
FISIER_TRECATOR=""

# schtasks e un program Windows: argumentele care încep cu „/” trebuie să-i ajungă neschimbate (bash-ul venit cu
# Git le-ar lua drept căi și le-ar rescrie)
sarcini() {
  MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' schtasks "$@"
}

cere_windows() {
  command -v schtasks > /dev/null 2>&1 || opreste "acest script se rulează doar pe calculatorul din birou (Windows), în bash-ul venit cu Git."
  command -v cygpath > /dev/null 2>&1 || opreste "lipsește cygpath: scriptul se rulează în bash-ul venit cu Git."
}

folderul_de_copii() {
  [[ -s "$FISIER_FOLDER_COPII" ]] || opreste "nu știu unde e folderul de copii: rulează întâi cheia-copiilor.sh <folderul-de-copii>."
  local folder
  folder="$(head -n 1 "$FISIER_FOLDER_COPII")"
  [[ -d "$folder" ]] || opreste "folderul de copii nu există: $folder"
  (cd "$folder" && pwd)
}

exista() {
  sarcini /Query /TN "$NUME_SARCINA" > /dev/null 2>&1
}

pentru_xml() {
  sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g'
}

# bash-ul venit cu Git, cu numele lui de Windows: cel din „bin”, care își pregătește singur mediul
bash_pentru_windows() {
  local radacina candidat
  radacina="$(cygpath -w /)"
  candidat="${radacina%\\}\\bin\\bash.exe"
  if [[ -f "$(cygpath -u "$candidat")" ]]; then printf '%s' "$candidat"; else cygpath -w "$(command -v bash)"; fi
}

# fișierul sarcinii, pe ieșire (UTF-8; „pune” îl trece în scrierea cerută de Windows)
fisierul_sarcinii() {
  local folder="$1" comanda argumente
  [[ "$AICI" != *"'"* && "$folder" != *"'"* ]] || opreste "calea depozitului sau a folderului de copii are un apostrof în ea."
  comanda="$(bash_pentru_windows | pentru_xml)"
  argumente="$(printf '%s' "-l -c \"{ date '+=== %Y-%m-%d %H:%M'; bash '$AICI/trage-copia.sh'; } >> '$folder/$JURNAL_TRAGERI' 2>&1\"" | pentru_xml)"
  cat << XML
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Trage in fiecare zi copia de siguranta a softului de ofertare de pe server (instalare/de-la-birou/trage-copia.sh).</Description>
  </RegistrationInfo>
  <Triggers>
    <CalendarTrigger>
      <StartBoundary>$(date +%Y-%m-%d)T$ORA:00</StartBoundary>
      <Enabled>true</Enabled>
      <ScheduleByDay>
        <DaysInterval>1</DaysInterval>
      </ScheduleByDay>
    </CalendarTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <Enabled>true</Enabled>
    <ExecutionTimeLimit>PT2H</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>$comanda</Command>
      <Arguments>$argumente</Arguments>
    </Exec>
  </Actions>
</Task>
XML
}

la_iesire() {
  if [[ -n "$FISIER_TRECATOR" ]]; then rm -f "$FISIER_TRECATOR"; fi
}

pune() {
  local folder
  folder="$(folderul_de_copii)"
  cere_windows
  trap la_iesire EXIT
  # fișierul sarcinii stă o clipă în folderul de copii și e șters la ieșire
  FISIER_TRECATOR="$folder/sarcina-de-pus.$$.xml"
  {
    printf '\xff\xfe'
    fisierul_sarcinii "$folder" | iconv -f UTF-8 -t UTF-16LE
  } > "$FISIER_TRECATOR"
  sarcini /Create /TN "$NUME_SARCINA" /XML "$(cygpath -w "$FISIER_TRECATOR")" /F > /dev/null || opreste "Windows nu a primit sarcina."
  spune "Sarcina zilnică e pusă: „$NUME_SARCINA”, în fiecare zi la $ORA."
  spune "Ce scrie fiecare tragere se adună în $JURNAL_TRAGERI, în folderul de copii."
  spune "De știut: sarcina merge doar cât e cineva intrat în contul Windows. După o repornire a calculatorului,"
  spune "tragerile se opresc până intră cineva în cont; ora pierdută se recuperează la prima ocazie."
}

stare() {
  cere_windows
  if ! exista; then
    spune "Sarcina zilnică nu e pusă."
    return 0
  fi
  spune "Sarcina zilnică există: „$NUME_SARCINA”."
  sarcini /Query /TN "$NUME_SARCINA" /FO LIST 2> /dev/null | tr -d '\r' | sed -e '/^$/d' -e 's/^/   /' || true
  local folder
  if [[ -s "$FISIER_FOLDER_COPII" ]]; then
    folder="$(head -n 1 "$FISIER_FOLDER_COPII")"
    if [[ -f "$folder/$JURNAL_TRAGERI" ]]; then
      spune "Ultimele rânduri din jurnalul tragerilor:"
      tail -n 12 "$folder/$JURNAL_TRAGERI" | sed 's/^/   /'
    else
      spune "Jurnalul tragerilor e gol: sarcina nu a mers încă."
    fi
  fi
}

scoate() {
  cere_windows
  if ! exista; then
    spune "Sarcina zilnică nu e pusă: nu am ce scoate."
    return 0
  fi
  sarcini /Delete /TN "$NUME_SARCINA" /F > /dev/null || opreste "Windows nu a scos sarcina."
  spune "Sarcina zilnică e scoasă. Copiile și jurnalul tragerilor au rămas neatinse."
}

principal() {
  case "${1:-}" in
    pune) pune ;;
    stare) stare ;;
    scoate) scoate ;;
    *) opreste "folosire: programeaza-tragerea.sh pune | stare | scoate" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then principal "$@"; fi
