# S35, oprirea 2 — aplicația pe server, cu date de probă

25 decembrie 2026, 12:06–12:25 și 15:20–15:50 (ora României) · Scris de Claude Code, după `docs/verificari/S35-plan.md` (oprirea 2) și `docs/FISA-SERVER.md` v1.12, capitolul 10, punctele 56 și 57. Drumul s-a oprit o dată, la pasul 4 (12:25, regula 56.3), și a fost reluat la 15:20, după punctul 57. **Oprirea 2 e făcută întreagă, afară de pasul 10** (cele zece minute ale lui Ionuț, de pe telefon — la sfârșitul drumului, punctul 56.4). Nicio parolă nu a fost cerută, primită sau afișată. Pe server sunt doar date de probă.

## Pe scurt

- **Aplicația merge pe server, cu datele de probă**: `https://app.roofdata.ro`, certificat valid, versiunea `1ca6328`.
- **Suita și etaloanele au trecut pe server, cu cifrele așteptate**: 820 de teste trecute, 0 căzute, 133 sărite (testele depozitului, care nu au ce căuta în imagine); etaloanele 14 / 14. Nicio cădere de explicat.
- **PDF-urile ies la fel la birou și pe server**: aceleași pagini, niciun rând de text diferit, la toate cele trei documente.
- **Listele ordonate**: numele produselor, ale clienților și ale firmelor de probă ies în aceeași ordine; lista celor 51 de nume „cu probleme” diferă în 10 locuri (mai jos) — de hotărât de Ionuț, pe exemple.
- **Capturile**: 8 verificări din 8; la 390 px nimic nu iese din lățimea ecranului.
- **Patru lucruri s-au dovedit greșite în imagine și în scripturi**, toate de felul „nu se putea vedea la birou” (la birou nu există Docker): construirea care nu spunea de ce pică, `unzip` lipsă și două drepturi de scriere în imaginea de teste. Toate îndreptate după regulă, cu testul întâi.
- Softul (`server/src`, `web/`, migrările, `mot/`, etaloanele) nu a fost atins: s-au schimbat doar `instalare/` (imaginea, compunerea, două scripturi de pe server), `README.md` și testele instalării. Imaginea de producție nu a fost slăbită: drepturile mai largi sunt doar în ținta de teste.

## Pașii

| # | Pasul | Cum a ieșit |
|---|---|---|
| 1 | Instalarea | A treia încercare a reușit (mai jos). De atunci, încă trei instalări, toate reușite din prima. |
| — | A4, drumul de la birou (mutat aici din oprirea 1) | 100 din 100, **median 15,77 ms**, maxim 32,46 ms; 94 sub 25 ms. Pragul: jumătate sub 25 ms, niciuna pierdută — **trece**. Valorile brute: `docs/verificari/S35-proba/proba-a4.txt`. |
| 2 | HTTPS, din afară | `200`, certificat valid (verificarea: 0), la 8 secunde după instalare. HTTP e trimis la HTTPS (308). Antetele, mai jos. |
| 3 | Starea, cu versiunile imaginilor | Mai jos. |
| 4 | Suita și etaloanele, pe server | **Trecute**, la a treia pornire (mai jos): 20 de minute și 14 secunde. |
| 5 | Datele de probă + parola de început | Puse în 31 de secunde (15:41:52–15:42:23). Fișierul cu parola de început a ajuns la Ionuț prin aplicație, **necitit de Code**. |
| 6 | PDF-urile pe perechi | La fel: pagini și text. |
| 7 | Listele ordonate | 10 diferențe, toate în lista numelor „cu probleme”. |
| 8 | Capturile | 6 capturi, 8 / 8 verificări. |
| 9 | Versiunea de Caddy fixată, instalare din nou | `caddy:2.11.9` în compunere (`882e377`, cu testul ei); instalarea `1ca6328`, cu copia dinaintea actualizării. |
| 10 | D — cele zece minute ale lui Ionuț | **Așteaptă intrarea lui Ionuț** (la sfârșitul drumului, punctul 56.4). |

## Instalarea — încercările și îndreptările

| Încercarea | Commitul | Ce s-a întâmplat |
|---|---|---|
| 1 | `dad8762` | Construirea imaginii a picat după 36 de secunde. Scriptul chema docker „pe tăcute”: se vedea doar că a picat, nu și de ce. |
| — | `7b2c3f7` | **Îndreptare (de văzut, nu de vindecat):** construirea își ține ieșirea într-un fișier trecător și, la eșec, arată ultimele 80 de rânduri (`comun.sh`, `instaleaza-versiunea.sh`). Testul întâi, văzut roșu (`adm-s34f`: „o imagine care nu se construiește…”). |
| 2 | `7b2c3f7` | A picat la fel — cum era de așteptat, cauza nefiind atinsă — și a arătat-o: puppeteer (25.16.0) despachetează arhiva Chrome-ului cu `unzip` al sistemului, iar imaginea `bookworm-slim` nu îl are. Chrome rămânea adus pe jumătate. |
| — | `ed4bd13` | **Îndreptare:** `unzip` adăugat în imagine; `README.md` îl numește; testul imaginii îl cere (văzut roșu întâi). |
| 3 | `ed4bd13` | **A reușit**, în 1 minut și 45 de secunde: imaginea, baza goală cu ordonarea din setare (`und`), migrările, pornirea, răspunsul sănătos. |
| 4 | `3514b02` | A doua instalare (versiunea cu prima îndreptare a imaginii de teste): **copia dinaintea actualizării făcută și verificată** (`2026-12-25_1222_actualizare_ed4bd13`, 160 KB), migrări — nimic de aplicat, comutare, răspuns sănătos. 23 de secunde. |
| 5 | `8e4ee0a` | După reluare (15:20:56): a doua îndreptare a imaginii de teste. Copia dinaintea actualizării (`…_1521_actualizare_3514b02`), comutare, răspuns sănătos. 24 de secunde. |
| 6 | `1ca6328` | Versiunea cu Caddy fixat (15:49:29): copia dinaintea actualizării — **prima cu date în ea** (`2026-12-25_1549_actualizare_8e4ee0a`, 7,1 MB; înregistrată: 7.361.639 de octeți) —, comutare, răspuns sănătos. 25 de secunde. Regula „ultimele 3 versiuni” a șters versiunea veche `ed4bd13`. |

**Față de regula opririi:** la instalare am rulat pasul de trei ori. Îndreptarea `7b2c3f7` a fost una de diagnostic (fără ea nu se putea afla cauza), iar `ed4bd13`, prima îndreptare a cauzei; după ea pasul a trecut. Punctul 57.2 al fișei a primit această socoteală: o îndreptare făcută doar ca să se vadă cauza nu se numără.

**De îndreptat, găsit pe drum (nefăcut):** o versiune a cărei imagine nu s-a construit rămâne despachetată pe server, în afara regulii „ultimele 3” și a listei versiunilor nepornite. Acum sunt două asemenea foldere: `dad8762` și `7b2c3f7` (câțiva MB fiecare, plus arhivele lor). Nu le-am șters de mână. **Hotărât (punctul 57.4):** la completări, construirea căzută va ține minte versiunea ca „nepornită”, ca următoarea instalare reușită să o curețe — și atunci pleacă și cele două de acum, cu acordul lui Ionuț.

## HTTPS și antetele (`curl -sSI https://app.roofdata.ro/`)

`HTTP/1.1 200` · `Strict-Transport-Security: max-age=31536000` · `X-Content-Type-Options: nosniff` · `X-Frame-Options: DENY` · `Referrer-Policy: same-origin` · `X-Robots-Tag: noindex, nofollow` · `Cache-Control: no-store` (pagina) · `Via: 1.1 Caddy`.

`/api/sanatate`, din afară, la sfârșitul opririi: `{"status":"ok","versiune":{"commit":"1ca6328","data":"2026-12-25T15:49:25+02:00"}}` — `200`, certificat valid.

## Starea (`pe-server.sh stare`, 15:50)

- versiunea `1ca6328`; containerele: aplicația (sănătoasă), baza (sănătoasă, pornită de 4 ore), proxy-ul — toate pornite; **datele: de probă**;
- **versiunile imaginilor care merg:** PostgreSQL 17.11 (Debian 17.11-1.pgdg13+2); Caddy **v2.11.9** — acum cerută întocmai de compunere; Node v24.19.0;
- **ordonarea bazei:** setarea serverului — `und`; baza aplicației a fost făcută cu `icu: und`;
- discul: 96 GB, 11 GB ocupați (12 %); memoria: 7.894 MB, 989 MB folosiți; schimb nefolosit;
- copiile: locul 1 — trei copii dinaintea actualizărilor, toate reușite (7,4 MB cu totul); nicio copie de noapte încă; locurile 2 și 3 — nimic încă (cheile copiilor vin la oprirea 3);
- versiunile de pe disc: `1ca6328`, `8e4ee0a`, `3514b02` (instalate), `7b2c3f7`, `dad8762` (neconstruite — vezi mai sus);
- ultima operație: `instaleaza-versiunea` — încheiată cu bine; copia de noapte: programată la 03:00.

## Suita de teste — două căderi la pornire, apoi rularea întreagă

Cele două căderi au venit înaintea primului test: nu spun nimic despre soft.

1. **Prima** (`ed4bd13`): `EACCES … open '/aplicatie/server/vitest.config.ts.timestamp-….mjs'`. Unealta de teste (vitest 5.0.5) își scrie o copie trecătoare a fișierului de setări lângă el, în folderul serverului; în imagine folderul e al lui root, iar testele rulează fără drepturi de root.
   **Îndreptare** (`9626430`, testul întâi): în ținta de teste — nu și în imaginea de producție — folderul serverului (doar el) e al utilizatorului fără drepturi.
2. **A doua** (`3514b02`): `EACCES … mkdir '/aplicatie/server/node_modules/.vitest-cache'`. Imaginea făcea dinainte două foldere de lucru (`node_modules/.vite`, `node_modules/.vitest`), dar unealta folosește altele: la birou, în `node_modules` se văd `.vitest-cache`, `.vite`, `.vite-temp` și `.cache` (prisma, jiti).
   **Îndreptare** (`8e4ee0a`, testul întâi; trimisă pe server după punctul 57): cele patru foldere sunt făcute dinainte, iar `node_modules` — doar folderul, nu și ce e în el — e, în ținta de teste, al utilizatorului fără drepturi, ca orice unealtă să-și poată face folderul ei.

**A treia pornire (`8e4ee0a`, 15:21:26–15:41:40) a rulat întreagă:**

| | Fișiere | Teste | Trecute | Căzute | Sărite |
|---|---:|---:|---:|---:|---:|
| **Suita, pe server** | 69 (68 trecute, 1 sărit întreg) | 953 | **820** | **0** | 133 |
| **Etaloanele, pe server** | 1 | 14 | **14** | **0** | 0 |
| Așteptat (`S34-suita-din-arhiva.md`, rularea pe `f28d120`) | 69 | 952 | 820 | 0 | 132 |

Diferența de un test e testul adăugat pe drum în `adm-s34f` („o imagine care nu se construiește…”): e un test al depozitului și se sare în imagine, ca celelalte 25 din fișierul lui. Ce se sare e deci exact ce era scris: `adm-s34e` (83, tot fișierul), `adm-s34a` (2), `adm-s34f` (26), `adm-s36a` (22). **Nicio cădere care să țină de Linux** (nume de fișiere, ordonare, căi, Chrome, motoarele Prisma): nu e nimic de explicat. Durata: 1.210 secunde, față de cam 19 minute la birou.

**De ce nu s-a văzut la S34:** „suita din arhivă” rulează la birou în așezarea imaginii, dar pe Windows, unde folderele sunt ale celui care rulează. Drepturile din imagine nu au cum să fie încercate fără Docker; trec pe lista „ce nu s-a putut dovedi la birou”.

## Datele de probă și parola de început (pasul 5)

- `pe-server.sh date-de-proba`, cu toată ieșirea într-un fișier neurmărit de git; am citit doar codul de ieșire (0) și jurnalul operației de pe server, prin care parola nu trece.
- Ce a pus (din jurnal): 2 firme de probă, 7 conturi pe cele cinci roluri, cele două conturi de Admin general (al lui Ionuț, cu „parola trebuie schimbată”, și cel de rezervă), catalogul Bilka (3.425 de produse, lista „Bilka v10 — date de probă”), ofertele-model E01, E02, E04, E08 și E12 — **toate cu totalul din etalon, zero diferențe** — și oferta lungă a probei (68 de linii, cu supliment).
- Fișierul cu parola de început a fost trimis lui Ionuț prin aplicație, necitit de Code. Rămâne la birou până scrie „am intrat”; atunci îl șterg. Pe server, fișierul de parole a fost șters de script.

## PDF-urile pe perechi (pasul 6)

Aceleași trei documente ale ofertei lungi de probă, făcute la birou (instanță de test pe portul 4010, schemă de test ștearsă la sfârșit) și pe server, cu același cont de măsurătoare. Perechile: `docs/verificari/S35-pdf/`.

| Documentul | Pagini (birou / server) | Rânduri de text diferite | Mărimea (birou / server) |
|---|---|---:|---|
| Oferta | 3 / 3 | 0 | 205.151 / 192.663 octeți |
| Oferta detaliată | 4 / 4 | 0 | 237.093 / 224.455 octeți |
| Tabelul de facturare | 3 / 3 | 0 | 220.146 / 208.225 octeți |

Mărimea diferă cu cam 12 KB la fiecare — același text, aceleași pagini. Cauza nu am căutat-o; cel mai probabil ține de felul în care Chrome-ul de pe Linux împachetează fișierul și fonturile. Așezarea, din ochi, e a lui Claude chat.

## Listele ordonate (pasul 7)

- **Numele produselor, ale clienților și ale firmelor de probă: aceeași ordine** la birou și pe server.
- **Lista celor 51 de nume „cu probleme”: 10 locuri diferite**, de trei feluri (`docs/verificari/S35-proba/comparatie.txt`, cu listele întregi lângă):

| Felul | La birou | Pe server |
|---|---|---|
| Â și Ă | Âna, Ână, Ăna | Ăna, Âna, Ână |
| Cratima față de spațiu | Coamă-mică, Coama mica, Coamă mică | Coama mica, Coamă mică, Coamă-mică |
| | Popescu-Ionescu, Popescu Ionescu | Popescu Ionescu, Popescu-Ionescu |
| Apostroful față de spațiu | D'Angelo, D Angelo | D Angelo, D'Angelo |

Nu sunt o greșeală a serverului: sunt cele două feluri de a ordona (Windows la birou, ICU pe server). Ce se face cu ele hotărăște Ionuț, pe exemple (fișa, punctele 48 și 50 c); ordonarea e o setare și se poate schimba fără reinstalare.

## Capturile (pasul 8)

`docs/verificari/S35-capturi/`: pagina de intrare, lista ofertelor și oferta lungă, fiecare pe ecran lat și la 390 px. Verificările scriptului, 8 din 8: pagina răspunde (200), vine pe HTTPS cu certificat primit de browser, intrarea cu contul de măsurătoare merge, oferta lungă e în listă și se deschide, iar la 390 px nimic nu iese din lățimea ecranului (390 / 390, la toate trei). Cele două capturi „Server și copii” sunt ale lui Ionuț, la sfârșitul drumului.

**Văzut în captură, de spus:** oferta lungă poartă pe server avertizarea „curs de ieri / offline: cursul BNR al zilei nu a putut fi preluat”. E 25 decembrie, zi fără curs nou: după ora 13:00 softul caută cursul zilei și nu îl găsește. Seamănă cu purtarea descrisă la BUG-44 (fișa, punctul 54.4); nu am cercetat-o aici — se vede la completări, cu testul cursului.

## Ce a rămas pe server

Sistemul pregătit; aplicația pornită (`1ca6328`), cu datele de probă; trei copii dinaintea actualizărilor; imaginile versiunilor instalate și imaginea de teste a lui `8e4ee0a`; baza de test a suitei (`…_test`); cele două foldere de versiuni neconstruite; citirea procesorului (C2), pornită la 12:09 — **de știut: suita a încărcat procesorul între 15:21 și 15:42**, înainte de fereastra celor 48 de ore. Nimic din datele reale.

## La birou

`/api/sanatate` al instanței de lucru (4000): `ok`, înainte și după fiecare pas; 5173 răspunde. Instanța nu a fost oprită sau pornită. Schema de test a perechilor (`test_proba_perechi`) și folderul ei de date: șterse de script la sfârșit. Testele instalării (`adm-s34e`, `adm-s34f`, `adm-s36a`): 158, verzi după fiecare îndreptare. Fișierul cu parola de început: în folderul proiectului, neurmărit de git, necitit.

## Îndreptările făcute pe drum (toate în `instalare/`, cu testul întâi)

| Commitul | Ce |
|---|---|
| `7b2c3f7` | construirea imaginii arată, la eșec, ultimele 80 de rânduri spuse de docker (diagnostic) |
| `ed4bd13` | `unzip` în imagine (Chrome-ul pentru PDF) |
| `9626430` | ținta de teste: folderul serverului poate fi scris de utilizatorul fără drepturi |
| `8e4ee0a` | ținta de teste: și `node_modules` poate primi folderele de lucru ale uneltelor |
| `882e377` | versiunea de Caddy fixată (pas al planului, nu îndreptare) |

## Ce rămâne

- **Pasul 10 — așteaptă intrarea lui Ionuț** (la sfârșitul drumului): intră cu parola din fișier, își pune parola lui, cele zece minute de pe telefon.
- De hotărât de Ionuț, pe exemple: cele 10 diferențe din lista numelor „cu probleme”.
- Push: `git push origin main` — al lui Ionuț.
