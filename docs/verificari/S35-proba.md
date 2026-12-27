# S35, oprirea 3 — copiile și proba

25 decembrie 2026, 15:51–16:14 (ora României) · Scris de Claude Code, după `docs/verificari/S35-plan.md` (oprirea 3 și punctele 4, 5, 9 și 13) și `docs/FISA-SERVER.md` v1.12, capitolul 10, punctele 56 și 57. Pragurile sunt cele din `docs/ANALIZA-FURNIZOR-SERVER.md`, capitolul 5; cifrele de la birou, cele din `docs/verificari/S34-proba-birou.md`. „Trece” / „nu trece” e aritmetică: hotărârea e a lui Claude chat și a lui Ionuț. Nicio parolă nu a fost cerută, primită sau afișată; cheile private nu au fost afișate. Pe server sunt doar date de probă.

## Pe scurt

- **Copiile merg în cele două locuri puse acum**: pe server (copia de noapte și cea dinaintea actualizării) și la birou (`D:\ROOFDATA-COPII\`, trasă criptată, verificată și confirmată). Sarcina zilnică de la 07:30 e pusă. Locul 3 nu e încă făcut — nu ține de S35.
- **Restaurarea de probă (C4)**: 48 de tabele și 19 fișiere, ieșite identic — trece.
- **Repornirea intenționată (C3)**: aplicația a revenit singură în **18 secunde** (pragul: 2 minute) — trece.
- **Revenirea singură a instalării**, cu o versiune stricată cu bună știință: instalarea a revenit singură la versiunea bună; din cea stricată nu a rămas nimic. **Regula „merge și fără legătură”** e dovedită pe server: legătura a fost închisă în timpul construirii, iar instalarea a mers până la capăt, cu jurnalul întreg. **Regula „o singură operație odată”**: a doua operație a fost refuzată și a spus care e în lucru.
- **Măsurătoarea B**: măsurat pe server, toate patru trec, două dintre ele la limită (deschiderea și salvarea: de 1,46 și de 1,48 ori mai încet decât la birou, față de pragul de 1,5). Măsurat de la birou, prin internet: salvarea cade între praguri, iar formularul Bilka iese peste pragul de sus. **A doua rulare, la 23:28, a ieșit la fel pe server**; de la birou, formularul Bilka a coborât între praguri, iar deschiderea a urcat puțin peste al ei (mai jos).
- **Cele 48 de ore s-au împlinit pe 27.12.2026, la 16:13. C1**: nicio oprire neanunțată în timpul urmărit; aplicația nu a fost însă urmărită 9 ore și 37 de minute, cât a fost închis tab-ul de la birou. **C2**: trece — niciun minut peste 5 %, trei minute puțin peste 1 % din 3.133.
- **Două lucruri de spus cinstit**: dovada cu legătura închisă mi-a ieșit abia la a treia trimitere a versiunii stricate (primele două ori n-am oprit procesul potrivit) — aplicația a fost deci oprită de trei ori câte un minut și jumătate, nu o dată; iar restaurarea de probă a pornit abia la a treia comandă (primele două au căzut în același minut cu copia dinainte).

## Pașii

| # | Pasul | Cum a ieșit |
|---|---|---|
| 1 | Cheile copiilor și folderul de copii | `D:\ROOFDATA-COPII\`: cheia de criptare (pereche gpg, în inelul ei separat, `inel\`) și cheia ssh care poate doar trage copii (în `.ssh`, lângă cheia lui Code). Pe server au plecat doar cele două părți publice. |
| 2 | O copie de noapte, pornită de mână | `2026-12-25_1552_noapte_1ca6328`, făcută și verificată (7,1 MB), în 2 secunde. |
| 3 | Tragerea la birou, cu confirmare | Copia criptată (5.395.146 de octeți) trasă, verificată și confirmată; pe server apare semnul de la locul 2 (`2026-12-25T15:52:31`). |
| 4 | Sarcina programată zilnică | Pusă: „Roofdata - trage copia”, zilnic la 07:30; Windows a primit-o din prima. Următoarea rulare: 26.12.2026, 07:30. |
| 5 | Restaurarea de probă (C4) | Reușită la a treia comandă (mai jos): 48 de tabele, 19 fișiere, numărul de rânduri și sumele de control la fel. |
| 6 | Măsurătoarea B, pe server | 15:53:53–15:56:47. Mai jos. |
| 7 | Măsurătoarea B, de la birou | 15:56:55–16:00:01. Mai jos. |
| — | Cele două capturi „Server și copii” | Făcute de Ionuț la 26.12.2026: de pe telefon la 00:38, pe ecran lat la 09:43 (`S35-capturi/server-si-copii-telefon.png`, `server-si-copii-lat.webp`). Pe a doua se văd copia de noapte (03:01) și tragerea la birou (07:30), făcute singure. |
| 8 | Versiunea stricată cu bună știință | Mai jos. Trei trimiteri; a treia, cu legătura închisă. |
| 9 | Repornirea intenționată (C3) | 16:04:10 — aplicația a răspuns din nou după 18 secunde. Făcută între prima și a doua trimitere a versiunii stricate (mai jos, de ce). |
| 10 | Pornirea celor 48 de ore (C1) | 16:13:09, într-un tab al panoului Terminal din aplicația Claude. |

## Tabelul probei

| | Ce s-a măsurat | Valoarea | Pragul | |
|---|---|---|---|---|
| A1 | Mașina | AMD EPYC 7543 (KVM), 4 nuclee, 7.894 MB, 96 GB, Ubuntu 24.04.5 | 4 nuclee, 8 GB, KVM, Ubuntu | **trece** |
| A2 | Scrieri mici, sincronizate, pe secundă | 2.430 | cel puțin 500 | **trece** |
| A3 | Procesorul, pe un singur fir | 4.149,92 operații pe secundă | se notează | notat |
| A4 | Drumul de la birou, 100 de încercări | median 15,77 ms; 94 sub 25 ms; niciuna pierdută | jumătate sub 25 ms, niciuna pierdută | **trece** |
| B1 | Deschiderea ofertei lungi — pe server | 959,2 ms · de 1,46 ori | până la 0,99 s (de 1,5 ori) | **trece**, la limită |
| B2 | Salvarea produselor, cu tot calculul — pe server | 1.073,2 ms · de 1,48 ori | până la 1,08 s | **trece**, la limită |
| B3 | PDF-ul ofertei — pe server | 1.105,6 ms · de 1,30 ori | până la 1,27 s | **trece** |
| B4 | Formularul Bilka (6 formulare) — pe server | 679,4 ms · de 1,29 ori | până la 0,79 s | **trece** |
| B5 | 5 PDF-uri cerute deodată | toate gata, fără eroare, în 2.760 ms; memoria aplicației: vârf 1.339 MB din 3.072 (43,6 %); `memory.peak`: 1.433 MB (46,7 %); memoria serverului: 26,3 % | fără eroare, memoria sub 75 % | **trece** |
| C1 | Aplicația, întrebată din minut în minut, 48 de ore (25.12, 16:13 – 27.12, 16:13) | 2.293 de întrebări: 1.962 cu răspuns bun, 331 fără — toate în opririle anunțate. **Neurmărit: 9 ore și 37 de minute** | nicio oprire neanunțată | **nicio oprire neanunțată în timpul urmărit**; fereastra nu e întreagă |
| C2 | Procesorul luat de vecini, din minut în minut (25.12, 12:07 – 27.12, 16:21) | 3.133 de minute: media 0,24 %, maximul 1,08 %; 3 minute peste 1 % (0,10 % din timp), niciunul peste 5 % | de regulă sub 1 %; peste 5 % în cel mult 5 % din timp | **trece** |
| C3 | Repornirea intenționată | 18 secunde | revine singură în 2 minute | **trece** |
| C4 | O copie făcută și restaurată de probă | 48 de tabele, 19 fișiere, identic | identic | **trece** |

## Măsurătoarea B — cifrele, lângă cele de la birou

Mediana a 20 de rulări, în milisecunde; „la birou” e rularea de referință din `S34-proba-birou.md` (cea din care analiza a scos pragurile: 0,66 / 0,72 / 0,85 / 0,53 s). Serverul era liniștit: nicio construire, nicio suită, nicio copie în mers.

| | La birou | Pe server (15:53) | Raport | De la birou, prin internet (15:57) | Raport | Trece până la | Hotărâm între | Nu trece peste |
|---|---:|---:|---:|---:|---:|---|---|---|
| B1 — deschiderea | 659,1 | 959,2 | 1,46 | 989,9 | 1,50 | 0,99 s | 0,99 – 1,32 s | 1,32 s |
| B2 — salvarea | 722,7 | 1.073,2 | 1,48 | 1.088,7 | 1,51 | 1,08 s | 1,08 – 1,45 s | 1,45 s |
| B3 — PDF-ul | 849,9 | 1.105,6 | 1,30 | 1.177,1 | 1,38 | 1,27 s | 1,27 – 1,70 s | 1,70 s |
| B4 — formularul Bilka | 526,3 | 679,4 | 1,29 | 1.109,5 | 2,11 | 0,79 s | 0,79 – 1,05 s | 1,05 s |
| B5 — 5 PDF-uri deodată | 1.776,4 | 2.760,2 | 1,55 | 2.708,0 | 1,52 | — | — | — |
| B3, prima rulare | 1.271,1 | 1.386,9 | | 1.224,8 | | | | |

Ce arată aritmetica, fără judecată:

- **Pe server** (regula analizei e scrisă pentru „pe server”): toate patru sub pragul de 1,5 ori. B1 și B2 sunt la 3 și la 7 milisecunde sub prag, la al 95-lea procent îl trec (1.002,5 și 1.115,2 ms).
- **De la birou, prin internet** — adică ce simte omul: B1 e pe prag (989,9 ms față de 0,99 s); **B2 cade între praguri** (1.088,7 ms, peste 1,08 s cu 9 ms); B3 trece; **B4 iese peste pragul de sus** (1.109,5 ms față de 1,05 s). La B4 drumul adaugă 430 ms față de măsurătoarea de pe server, mult mai mult decât la celelalte (15–70 ms): cererea aduce cele 6 formulare, deci cel mai probabil e timpul descărcării lor — nu am cercetat mai departe. Analiza spune că la formular (făcut rar) „între 1,5 și 2 ori, aici trece”; peste 2 ori nu spune.
### A doua rulare, la altă oră (25.12.2026, 23:28–23:34)

Versiunea `91473aa`, aceleași date de probă (restaurate la repetiția S36), serverul liniștit. Mediane, în milisecunde.

| | Pe server (23:28) | Raport | Față de prag | De la birou, prin internet (23:31) | Raport | Față de prag |
|---|---:|---:|---|---:|---:|---|
| B1 — deschiderea | 967,1 | 1,47 | **trece**, la limită | 995,0 | 1,51 | între praguri |
| B2 — salvarea | 1.079,6 | 1,49 | **trece**, la 0,4 ms sub prag | 1.094,2 | 1,51 | între praguri |
| B3 — PDF-ul | 1.132,0 | 1,33 | **trece** | 1.176,5 | 1,38 | **trece** |
| B4 — formularul Bilka | 677,9 | 1,29 | **trece** | 997,4 | 1,90 | între praguri |
| B5 — 5 PDF-uri deodată | 2.707,0 | 1,52 | fără eroare; memoria serverului 26,2 %, a aplicației 44,5 % | 2.778,3 | 1,56 | fără eroare |
| B3, prima rulare | 1.477,5 | | | 1.258,8 | | |

- **Pe server cifrele se repetă** (diferențe de cel mult 2,5 %): toate patru trec în amândouă rulările, B1 și B2 mereu chiar sub prag.
- **De la birou**, nimic nu mai iese peste pragul de sus: B4 a fost 1.109,5 ms după-amiaza și 997,4 ms seara. Ce diferă e drumul prin internet, nu serverul.
- Nu aleg eu rularea mai bună: hotărârea e a lui Claude chat și a lui Ionuț.

Valorile brute: `docs/verificari/S35-proba/proba-b-server.txt` (ce a spus scriptul pe server; toate rulările au rămas pe server, în `/srv/ofertare/proba/`; cele ale primei rulări, cu clipa lor în nume) și `b-de-la-birou.json`; la a doua rulare, `proba-b-server-2.txt` și `b-de-la-birou-2.json`.

**De știut despre B:** măsurătoarea face documente adevărate (PDF-uri și formulare Bilka), care rămân în folderul de date. După cele două rulări, copia serverului a crescut de la 7,1 MB la **714 MB**. Datele sunt de probă și se pun deoparte la repetiția mutării; până atunci fiecare copie are această mărime (pe disc: 15 GB din 96).

## Copiile (pașii 1–5)

- **Starea, la sfârșit** (`pe-server.sh stare`): locul 1 — reușită (748.417.485 de octeți, 16:10:41); locul 2 — reușită (5.395.146 de octeți, 15:52:31); locul 3 — nimic încă. Pe disc: 2 copii de noapte și 3 dinaintea actualizărilor, 2,7 GB cu totul.
- **Regula „ultimele 3 dinaintea actualizărilor”** s-a văzut lucrând: cele trei de acum sunt toate de după măsurătoarea B (16:01, 16:06, 16:10); cele mici de la prânz au ieșit.
- **Sarcina zilnică** (`programeaza-tragerea.sh stare`): există, „Ready”, „Interactive only”; jurnalul tragerilor e gol — nu a mers încă. **Merge doar cât e cineva intrat în contul Windows**; după o repornire a calculatorului din birou, tragerile se opresc până intră cineva în cont (ora pierdută se recuperează la prima ocazie). Cât ține o tragere, pe ecran stă o fereastră neagră. **Prima tragere de la 07:30 va aduce o copie de peste 700 MB** (din cauza documentelor lui B) — de urmărit mâine dimineață.
- **Cheia de criptare a copiilor** e în `D:\ROOFDATA-COPII\inel\`, fără frază. Fără ea, copiile trase la birou nu mai pot fi citite: înaintea etapei B, o copie a ei trebuie să ajungă într-un loc sigur al lui Ionuț (fișa, capitolul 6). Folderul nu trebuie sincronizat în vreun nor.
- **Restaurarea de probă, a treia comandă.** `proba-c restaurare` face întâi o copie de noapte, iar numele copiei poartă ora și minutul. Am pornit-o la 15:52:44, în același minut cu copia de la pasul 2 (15:52:27): „copia … există deja”, oprit curat, nimic atins. Am pornit-o din nou după 6 secunde — tot în același minut, greșeala mea. La 15:53:43 a mers: 5 secunde. Nu e o stricăciune a scriptului (refuzul e corect: nu suprascrie o copie), dar două copii cerute în același minut se ciocnesc; se poate întâmpla și în ziua mutării. **Propunere, la completări** (cea mai simplă): mesajul să spună „mai încearcă peste un minut”. Nu am schimbat nimic.

## Versiunea stricată cu bună știință (pasul 8)

Ramura `proba/versiune-stricata`, din commitul care merge pe server (`1ca6328`), cu un singur commit (`b489501`): în `instalare/Dockerfile`, comanda de pornire arată spre un fișier care nu există. Fără migrări, fără nicio schimbare în soft. Ramura a fost ștearsă la sfârșit și nu a fost împinsă.

| Trimiterea | Ce s-a întâmplat pe server | Legătura |
|---|---|---|
| 1 — 16:00:51–16:03:42 | Imaginea construită; copia dinaintea actualizării făcută (714 MB); migrări — nimic de aplicat; comutare; aplicația nu a răspuns sănătos în 90 de secunde (`Cannot find module … nu-exista.js`); **revenire singură la `1ca6328`**, care a răspuns din nou; folderul, imaginea și arhiva versiunii stricate — șterse. Comanda a ieșit cu eroare, cum trebuie. | **A rămas întreagă** — fără voie: am oprit alt proces decât cel al legăturii. |
| 2 — 16:06:50–16:09:27 | La fel, întocmai. | A rămas întreagă și a doua oară: procesul legăturii nu apărea sub numele căutat. |
| 3 — 16:10:07–16:12:45 | La fel, întocmai. | **Închisă la 16:10:09, în timpul construirii imaginii** (verificat întâi pe o comandă care doar citește starea). Biroul a văzut jurnalul doar până la „2. Construiesc imaginea”. |

**Ce dovedește a treia trimitere:**

- **Regula 44 a — operația merge și fără legătură.** Instalarea a mers până la capăt după închiderea legăturii: copia, migrările, comutarea, cele 90 de secunde, revenirea, curățenia. Jurnalul ei de pe server e întreg, de la „începută” la „încheiat … cod 1” (`pe-server.sh intretinere ultima-operatie`).
- **Regula „o singură operație odată” (punctul 50 b).** La 16:10:11, cu instalarea în mers, `pe-server.sh copie actualizare` a fost refuzată: „o altă operație e în lucru („instaleaza-versiunea”, pornită la 2026-12-25_161007). O urmărești cu: intretinere.sh ultima-operatie. Încearcă din nou după ce se încheie.” La fel a fost refuzată și la primele două trimiteri.

**Ce a rămas pe server după versiunea stricată** (`stare`, `intretinere spatiu`):

| | Înainte (15:58) | După (16:13) |
|---|---|---|
| Versiunea care merge | `1ca6328` | `1ca6328`, sănătoasă |
| Folderul versiunii stricate în `versiuni/` | — | **nu e** (versiunile: `3514b02`, `7b2c3f7`, `dad8762`, `1ca6328`, `8e4ee0a` — aceleași) |
| Imaginea ei | — | **nu e** (7 imagini, 3,033 GB — la fel ca înainte) |
| Arhiva ei | — | **nu e** (`arhive/`: 21 MB, la fel) |
| Versiuni nepornite ținute minte | niciuna | niciuna |
| Copiile dinaintea actualizării | 3 | 3 (cele trei de la trimiterile versiunii stricate) |
| Folderul copiilor | 27 MB | 2,7 GB (documentele lui B, de trei ori) |
| Discul | 12 GB din 96 (13 %) | 15 GB din 96 (15 %) |

Uneltele de pe server au fost aduse la loc cu `trimite-versiunea.sh 1ca6328 --doar-uneltele`. Nu am șters nimic de mână.

**De spus cinstit:** planul cerea o singură trimitere, înaintea repornirii și a celor 48 de ore. Au fost trei, fiindcă închiderea legăturii nu mi-a ieșit din prima: aplicația a fost oprită de trei ori, câte un minut și jumătate – două (16:01–16:03, 16:07–16:09, 16:10–16:12). Repornirea intenționată (C3) am făcut-o după prima trimitere, crezând-o bună; urmărirea de 48 de ore, pornită la 16:05, am oprit-o la 16:06 (două rânduri, rămase în fișier) și am pornit-o din nou la 16:13, după a treia trimitere — **fereastra celor 48 de ore începe la 16:13**, cu nicio versiune stricată în ea. Softul și scripturile de pe server s-au purtat la fel de trei ori; greșeala a fost doar în felul în care am oprit legătura de la birou.

## Cele 48 de ore (pasul 10)

- **Rezultatul, 27.12.2026, 16:21.** Fereastra de 48 de ore, împărțită:

  | | Cât |
  |---|---|
  | Urmărită, în afara opririlor anunțate — toate cele 1.962 de întrebări au primit răspuns bun | cam 32 de ore și 45 de minute |
  | Oprită, anunțat: repetiția mutării și ziua mutării — toate cele 331 de întrebări fără răspuns bun | cam 5 ore și 37 de minute |
  | Neurmărită: 26.12, 00:14 – 09:50 | 9 ore și 37 de minute |

  Răspunsul a venit de regulă în 0,07 s; cel mai lent, în 0,33 s. Opririle de câteva secunde de la instalarea versiunilor nu se văd în urmărirea din minut în minut; sunt trecute la opriri anunțate. Pentru gol: măsurarea procesorului, care merge chiar pe server, are 3.133 de minute din cele aproximativ 3.134 posibile, deci **serverul a fost pornit și în gol**; că răspundea și aplicația, nu a verificat nimeni din afară. Măsurarea procesorului e oprită și scoasă din programare; valorile au rămas pe server. Fereastra nu se prelungește (FISA-SERVER, 58).
- **C1**: tab-ul „C1 - urmarirea de 48 de ore” din panoul Terminal al aplicației Claude, pe calculatorul din birou; scrie în `docs/verificari/S35-proba/c1-urmarire.log` (pus în git la sfârșit; ultimul rând, 27.12, 16:50), câte un rând pe minut. Primul rând al ferestrei: `2026-12-25T16:13:09`. Se oprește singură pe 27.12.2026, la 16:13. Ține cât e deschisă aplicația și cât calculatorul e treaz; golurile se raportează ca „calculatorul din birou oprit”.
- **C2**: pornită la 12:07 pentru 96 de ore; a trecut peste repornirea serverului și și-a continuat numărătoarea (238 de minute la 16:05, 246 la 16:13). De știut: suita de teste a încărcat procesorul între 15:21 și 15:42, înaintea ferestrei.
- **Opriri anunțate în fereastră**: cele de la S36, în `docs/verificari/S35-proba/c1-opriri-anuntate.txt`. Cea mai lungă: 5 ore și 23 de minute (25.12, 17:47–23:10), la repetiția mutării — lucrul lui Code s-a întrerupt cu datele puse deoparte. Dacă fereastra se lungește cu acest timp e de hotărât (`S36-repetitia.md`).
- **Gol în urmărire**: 26.12.2026, 00:14 – 09:50. Aplicația Claude de pe calculatorul din birou s-a repornit la 00:15 și a închis și tab-ul urmăririi. Repornită dimineața, în același fișier, până după sfârșitul ferestrei. În gol nimeni nu a întrebat aplicația din afară; de pe server se știe doar că ea merge fără oprire din 25.12, 23:16. Golul nu se pune pe seama serverului, dar nici nu se numără ca timp urmărit.
- **Împlinite**: rezumatul luat și măsurarea oprită la 27.12.2026, 16:21. Hotărârea asupra furnizorului: Claude chat și Ionuț, înaintea plății a doua (23.01.2027).

## Ce a rămas

- **Pe server**: aplicația (`1ca6328`) cu datele de probă; copia de noapte programată (03:00); citirea procesorului, programată până se împlinește fereastra; copiile de mai sus; cheia publică a copiilor și cheia care poate doar trage copii; cele două foldere de versiuni neconstruite de la prânz (se curăță la completări, punctul 57.4); jurnalele operațiilor. Nimic din datele reale.
- **La birou**: `D:\ROOFDATA-COPII\` (o copie trasă, inelul de chei, `mutare\` cu exportul din 24.12 — neatins); sarcina zilnică; în `.ssh`, cheia de tragere și locul folderului de copii; tab-ul urmăririi. Instanța de lucru (4000 / 5173) răspunde `ok` și nu a fost oprită sau pornită. Discul D: are 513 GB liberi din 684.

## Ce rămâne

- Ionuț a intrat la 26.12.2026, cu parola lui, și a trimis cele două capturi. **D — cele zece minute de pe telefon: „Merge ca la birou”** (răspunsul lui, 26.12.2026).
- C1 și C2: completate la 27.12.2026, 16:21 (mai sus).
- Cifrele lui B: primite de Claude chat la 26.12.2026 (FISA-SERVER v1.13, punctul 58.2).
