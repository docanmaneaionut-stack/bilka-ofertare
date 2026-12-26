# Sesiunea scurtă de după mutare — raport

26 decembrie 2026 · după `FISA-SERVER.md` v1.15, punctele 59.1, 59.2 și 60 · nimic trimis pe server, datele reale necitite

## Ce s-a făcut

| Ce | Commit |
|---|---|
| Cele două teste despre înghețare (59.1): semnul, dacă există, e întreg; proba lasă semnul adevărat neatins | `ffd56b5` |
| Raportul mutării spune doar câte serii sunt și câte diferă, fără nume și numere. Mesajele de la 58.8: versiunea veche e pomenită doar când e ștearsă acum; „copia … există deja: mai încearcă peste un minut” | `082ca78` |
| BUG-46: parola pierdută a unui Admin general | `6cbd4bc` |
| Punctul 60: softul, instalat ca aplicație pe telefon | `2e13f0b` |

## BUG-46

- Ionuț dă dublu clic pe `instalare/de-la-birou/parola-admin-general.cmd`. Merge abia după ce versiunea următoare ajunge pe server; până atunci spune că scriptul nu e încă acolo.
- Face ce cere rândul din `CERERI-BUG-S25.md`. În plus: refuză diacriticele în parolă (fereastra de Windows le poate trimite altfel decât browserul) și refuză cât merge o operație pe server.
- **Încercat**: toate cazurile, cu un server de probă și o bază de test (13 teste). Fereastra `.cmd` pornește și refuză când nu e un om la tastatură. **Neîncercat**: tastarea adevărată în fereastră, până la capăt.
- **De știut**: în timpul lucrului, o rulare de probă fără adresa bazei a ajuns o dată la baza înghețată de la birou, fiindcă biblioteca bazei își citea singură setările. A căutat adresa de probă, nu a găsit-o și nu a schimbat nimic. Acum scriptul refuză dacă adresa bazei nu îi e dată anume; un test o păzește.

## Punctul 60 — verificarea la 390 px

Pe o instanță de probă, cu date de probă: 60 din 60 (`S36-aplicatia-pe-telefon/verificarea.txt`; capturile, în același folder).

- **Instalarea**: Chrome nu găsește niciun motiv pentru care aplicația nu s-ar putea instala. Fără manifest, aceeași întrebare dă motive, deci răspunsul înseamnă ceva.
- **Ieșirea din pagini**: din toate cele 34 de pagini încercate (27 cu Admin general, 7 cu Agent), meniul și „Ieși din cont” sunt la vedere.
- **Documentele**: formularele Bilka se descarcă, PDF-ul se deschide separat; softul rămâne pe pagina lui.
- **Banda**: apare doar la altă versiune, nu reîncarcă singură, nu acoperă sfârșitul paginii. Răspunsul cu altă versiune a fost simulat; cel cu aceeași versiune e al serverului.
- **„Ieși din cont”** duce la intrare.

### Ce nu e acoperit

1. **„Ofertă nouă” nu întreabă înainte să piardă ce e scris.** Pagina ofertei întreabă la „Reîncarcă” dacă e ceva nesalvat; formularul de ofertă nouă, nu. Așa era și până acum la orice reîncărcare. Neschimbat; propunerea: aceeași întrebare și acolo. *Făcut în aceeași noapte, vezi mai jos.*
2. **Telefonul adevărat.** Verificarea s-a făcut în Chrome pe calculator, la mărimea unui telefon. Cum deschide aplicația instalată un PDF, mai ales pe iPhone, se vede doar pe telefon.

### De încercat de Ionuț pe telefon, după ce versiunea ajunge pe server

1. Instalează aplicația din meniul browserului. Pe ecran apare iconița portocalie, cu numele „Roofdata”.
2. Deschide o ofertă și apasă pe PDF. Se poate reveni la ofertă fără să închizi aplicația?
3. La fel, cu un formular Bilka.
4. Generează un PDF nou. Dacă nu se deschide singur, e în lista de documente a ofertei?

## Testele

- Suita întreagă, împărțită în patru părți rulate deodată: **988 de teste, din care unul a căzut** — unul nou, cu cinci instalări la rând, peste limita de 30 de secunde cât calculatorul era încărcat. Singur ține 21 de secunde. Are acum limita de două minute; fișierul lui, rulat din nou: 35 din 35.
- Etaloanele: 14 din 14. Interfața: 351 din 351.

## După verificarea lui Claude chat (punctul 61, 26.12.2026, noaptea)

- **„Ofertă nouă” întreabă** (`830c4cd`) la reîncărcare și la orice plecare din pagină, dacă omul a scris ceva sau a schimbat data. Formularul gol nu întreabă. După o salvare reușită ajunge la ofertă fără întrebare; după una refuzată rămâne în pagină, cu ce era scris. Încercat și în browser, la 390 px, cu o salvare adevărată pe date de probă (`S36-aplicatia-pe-telefon/oferta-noua-intreaba-390.png`).
- **Baza înghețată de la birou: LA FEL** ca după înghețare — 46 de tabele, 14.564 de rânduri, 182 de fișiere, aceleași sume de control (26.12.2026, 23:48; doar citire; `S36-mutarea/9-dovada-din-nou.txt`). Rularea de probă care a ajuns la ea nu a schimbat nimic.

## Ce rămâne

- **C1 și C2**, după 27.12.2026, 16:13.
- Încercările lui Ionuț: pe telefon și în fereastra de parolă.

## Prima versiune trimisă după mutare (punctul 61.3, 27.12.2026)

- Push-ul l-a făcut Code, la cererea lui Ionuț („Fa tu te rog push de data asta”).
- **Versiunea `2e0f970` merge pe server** din 27.12.2026, 00:04. Instalarea a ținut un minut și 3 secunde.
- **Regula `origin/main`** a primit commitul: „Serverul poartă date reale: commitul 2e0f970 e pe origin/main.”
- **Copia dinaintea actualizării**: `2026-12-27_0004_actualizare_4bbf312`, 169 MB, făcută și verificată.
- **Aplicația a stat oprită sub trei secunde** (un singur răspuns 502, la 00:04:21, dintr-o întrebare pe secundă). Trecută ca oprire anunțată la C1.
- Nicio migrare de aplicat. Pe adresa adevărată: manifestul și iconițele sunt la locul lor, iar Chrome nu găsește niciun motiv pentru care aplicația nu s-ar putea instala. Verificat fără intrare în cont; datele reale, necitite.
- Urma întreagă: `S36-mutarea/10-prima-versiune-dupa-mutare.txt`.
