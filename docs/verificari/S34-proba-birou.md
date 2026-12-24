# S34 — proba B, rularea de referință de la birou

**Data:** 24.12.2026 · **Făcută de:** Code, la oprirea 2 din S34 · **Cerința:** `docs/FISA-SERVER.md`, capitolul 4 (M1, M2) și capitolul 10, „Decizii la planul S34”, punctele 4 și 9.

Cifrele de mai jos spun cât durează, **pe calculatorul din birou**, cinci lucruri pe care le face softul cu o ofertă mare. La S35 aceeași măsurătoare, cu același script și aceleași date de probă, se rulează pe server; cifrele serverului se pun lângă acestea. Toate timpii sunt în **milisecunde** (1000 ms = o secundă).

## Calculatorul

| | |
|---|---|
| Procesor | 12th Gen Intel(R) Core(TM) **i7-1260P** (16 fire de execuție) |
| Memorie | 16 GB (15,7 GB văzuți de sistem) |
| Sistem | Windows 11 Pro (10.0.26300) |
| Node | 24.19.0 |
| PostgreSQL | 17.11, pe același calculator |
| Motorul de PDF | Chrome adus de puppeteer 25.16.0 |

Programul măsurat și scriptul de măsurare au mers pe același calculator (fără drum prin rețea). Cât a durat rularea, pe calculator nu a mers altceva de-al meu: nici teste, nici alte porniri. Instanța de lucru (4000 / 5173) era pornită, dar nefolosită.

## Ce s-a măsurat

Scriptul: `server/scripts/proba/masoara-b.mjs`. Oferta: „oferta lungă de probă” din `server/scripts/proba/oferta-lunga.json` — acoperișul ofertei-model E01 (două învelitori, 26 de accesorii) plus 40 de accesorii și un supliment: **68 de linii**, cu anexă.

- **B1** — deschiderea ofertei (cererea pe care o face pagina ofertei când o deschizi);
- **B2** — salvarea produselor ofertei, cu tot calculul;
- **B3** — PDF-ul ofertei: făcut și descărcat. Prima rulare de după pornirea programului e notată separat (atunci pornește și Chrome-ul care face PDF-urile);
- **B4** — formularul Bilka pe șablonul de referință din depozit (`docs/Liste/Bilka/2026-09/`): făcut și descărcat. Pentru oferta lungă softul face **6 formulare** la o cerere; timpul le cuprinde pe toate;
- **B5** — cinci PDF-uri cerute în aceeași clipă, câte unul pe cinci oferte lungi la fel, până e gata și descărcat ultimul.

Fiecare: **3 rulări de încălzire** (nenumărate), apoi **20 măsurate**. Din cele 20: medianul (mijlocul), al 95-lea procent (a 19-a valoare, în ordine crescătoare) și maximul.

## Rezultatul

### Modul de lucru — cum merge softul azi la birou (18:23:15 – 18:25:15)

Pornit cu `tsx`, fără `NODE_ENV`.

| | Ce se măsoară | Median | Al 95-lea procent | Maxim | Minim |
|---|---|---:|---:|---:|---:|
| B1 | deschiderea ofertei lungi | 655,6 | 683,9 | 685,9 | 636,0 |
| B2 | salvarea produselor ei, cu tot calculul | 730,3 | 748,0 | 765,1 | 713,3 |
| B3 | PDF-ul ofertei (făcut și descărcat) | 842,5 | 883,0 | 884,1 | 819,0 |
| B4 | formularul Bilka (făcut și descărcat) | 543,2 | 569,3 | 579,8 | 511,6 |
| B5 | 5 PDF-uri cerute deodată, pe 5 oferte | 1816,7 | 1862,9 | 1866,7 | 1747,5 |
| B3 | prima rulare de după pornire (notată separat) | 1463,8 | | | |

### Modul de producție — cum va merge pe server (18:25:46 – 18:27:44)

Programul compilat (`npm run build`, apoi `node dist/index.js`), cu `NODE_ENV=production`, fără Docker; interfața construită (`vite build`) servită de același program — pagina de intrare a răspuns cu 200, titlul „Ofertare Bilka”, `Cache-Control: no-store`.

| | Ce se măsoară | Median | Al 95-lea procent | Maxim | Minim |
|---|---|---:|---:|---:|---:|
| B1 | deschiderea ofertei lungi | 659,1 | 702,6 | 704,1 | 637,3 |
| B2 | salvarea produselor ei, cu tot calculul | 722,7 | 755,4 | 758,7 | 703,7 |
| B3 | PDF-ul ofertei (făcut și descărcat) | 849,9 | 893,8 | 909,5 | 817,7 |
| B4 | formularul Bilka (făcut și descărcat) | 526,3 | 580,0 | 582,3 | 480,7 |
| B5 | 5 PDF-uri cerute deodată, pe 5 oferte | 1776,4 | 1799,2 | 1834,3 | 1746,0 |
| B3 | prima rulare de după pornire (notată separat) | 1271,1 | | | |

### Cele două feluri, față în față (medianul)

| | Modul de lucru | Modul de producție | Diferența |
|---|---:|---:|---:|
| B1 | 655,6 | 659,1 | +0,5 % |
| B2 | 730,3 | 722,7 | −1,0 % |
| B3 | 842,5 | 849,9 | +0,9 % |
| B4 | 543,2 | 526,3 | −3,1 % |
| B5 | 1816,7 | 1776,4 | −2,2 % |

**Ce se vede:** cele două feluri dau practic aceleași cifre — diferențele dintre mediane sunt sub 4 %, cât împrăștierea dintre două rulări. Compilarea nu aduce și nu costă timp la aceste operații; timpul e al calculului, al bazei și al Chrome-ului, nu al felului în care e pornit programul. Cifrele sunt strânse: între median și maxim sunt cel mult 60 ms la fiecare măsurătoare. Cinci PDF-uri deodată durează cam cât două făcute pe rând (1,8 s față de 5 × 0,85 s = 4,2 s).

Nu am tras nicio concluzie despre ce e „repede” sau „încet”: asta se hotărăște la S35, cu cifrele serverului alături (capitolul 7 din fișă).

## Condițiile rulării (decizia 4)

- **Baza:** pentru fiecare fel, o schemă goală, făcută pentru rulare și **ștearsă la sfârșit** — `ofertare_dev · schema test_proba_referinta_lucru`, apoi `ofertare_dev · schema test_proba_referinta_productie`. Nu schema suitei de teste (`test`) și nu baza de lucru (`public`). Înainte de pornire rularea a arătat numele bazei, fără utilizator și parolă, și ar fi refuzat un nume fără „test”. După rulare am verificat: schemele nu mai există.
- **Datele:** puse de `npm run date-de-proba` (două firme de probă, conturi pe roluri, catalogul Bilka din `docs/import/Bilka`, cinci oferte-model cu totalurile etaloanelor la zero diferență, oferta lungă, șablonul de referință). Niciun rând din datele reale.
- **Folderul de date:** al rulării, cu „test” în nume (`server/data-test/proba-referinta-…`), șters la sfârșit.
- **Setările:** doar din mediul comenzii; citirea fișierului `.env` al instanței de lucru a fost oprită pentru programele pornite de rulare.
- **Portul:** 4010.
- **Instanța de lucru:** `/api/sanatate` întrebat înainte și după — `200 {"status":"ok",…}` de fiecare dată.
- **Parola contului de măsurătoare** (`agent1@proba.local`, agent al unei firme de probă): făcută pe loc de rulare, ținută doar în memoria ei și dată programelor prin variabila de mediu `PROBA_PAROLA`; a dispărut odată cu schema. Nu a fost afișată și nu e în niciun fișier.
- **Jurnalul programului măsurat:** nicio eroare, în niciunul dintre feluri.

Comanda (din `server/`; adresa bazei de test vine din mediul comenzii, nu se scrie aici):

```
PROBA_BAZA_URL="<adresa bazei de test>" node scripts/proba/rulare-de-referinta.mjs --iesire ../docs/verificari/S34-proba-birou
```

## De știut

1. **Versiunea** apare „dezvoltare” în ambele feluri: programul a pornit din folderul de lucru, nu dintr-o arhivă împachetată (acolo fișierul `VERSIUNE` poartă commitul). Codul măsurat e cel de la sfârșitul opririi 2 din S34.
2. **B5 se face pe cinci oferte, nu pe una.** Prima încercare cerea cinci PDF-uri deodată pe aceeași ofertă și s-a oprit: două PDF-uri de același fel ale aceleiași oferte, făcute în aceeași secundă, primesc **același nume de fișier** (numele ține ora până la secundă), așa că unul îl rescrie pe celălalt chiar când e descărcat. E o slăbiciune veche a softului, în zona înghețată — nu am atins-o; o semnalez aici și în raportul opririi. În folosirea obișnuită ar apărea doar la două cereri în aceeași secundă pentru aceeași ofertă (un dublu-clic foarte rapid, de pildă), iar cele două fișiere ar avea oricum același conținut. Cele două încercări oprite au lucrat tot pe scheme de test proprii, șterse la oprire.
3. **Un singur om.** Măsurătoarea e a unui singur cont care lucrează singur (în afară de B5). Nu spune cum se poartă softul cu mulți oameni deodată.
4. **Baza e pe același calculator** cu programul, în același PostgreSQL ca baza de lucru (altă schemă). Pe server baza va sta tot pe aceeași mașină cu programul (capitolul 2 din fișă, hotărârea 1), deci se compară același fel de așezare.
5. **Îndreptare la „baza de lucru n-a fost atinsă” (adăugat la verificarea opririi 2; BUG-40, `docs/FISA-SERVER.md`, capitolul 10, punctul 28):** ofertele, clienții, comenzile, conturile și fișierele bazei de lucru n-au fost atinse — dar **tabelul de sesiuni al schemei de lucru a primit rânduri**. Tabelul sesiunilor era deschis printr-o legătură care nu ținea seama de schema din adresa bazei, așa că fiecare intrare în cont făcută de rulare (patru la fiecare fel rulat: trei la punerea datelor de probă, una la măsurătoare — 16 în cele trei porniri de la 24.12.2026) și-a scris sesiunea în `public.session`, nu în schema rulării. La fel făcea, de la început, suita de teste. Citirea de confirmare (doar citire, la 24.12.2026, seara): 2097 de rânduri în `public.session`, dintre care 2096 cu un utilizator care nu există în schema de lucru și unul al instanței de lucru; 0 rânduri în `test.session`. Rândurile străine nu deschid niciun cont (utilizatorul lor nu există acolo) și expiră singure în 12 ore; nu am șters nimic. **Îndreptat la începutul opririi 3**: depozitul sesiunilor folosește schema din adresa bazei (pentru `public` se construiește exact ca înainte), cu test; de atunci o rulare de referință sau o suită de teste nu mai scrie nimic în schema de lucru. Cifrele măsurătorii nu sunt atinse de asta.
6. **Ce rămâne în urma rulării (punctul 32):** nimic făcut de ea. Felul „producție” construiește `server/dist` și `web/dist` (niciunul nu intră în git); la sfârșit rularea șterge folderul pe care l-a făcut ea, iar unul care exista dinainte rămâne, cu conținutul refăcut, și rularea o spune. După rularea din 24.12.2026 rămăsese `server/dist` (regula a fost adăugată după); l-am șters la începutul opririi 3. `web/dist` exista dinainte și a rămas.

## Toate valorile

Fișierele cu tot ce a ieșit din script: `docs/verificari/S34-proba-birou/birou-lucru.json` și `birou-productie.json`. Mai jos, aceleași valori, în ordinea în care au fost măsurate (ms).

### Modul de lucru

- **B1** — încălzire: 711,2 · 691,8 · 808,3
  măsurate: 679,8 · 685,9 · 661,3 · 652,0 · 671,8 · 655,4 · 655,2 · 672,5 · 669,2 · 654,1 · 655,8 · 668,1 · 646,5 · 644,1 · 650,1 · 666,8 · 648,3 · 683,9 · 636,0 · 652,8
- **B2** — încălzire: 740,0 · 738,2 · 746,9
  măsurate: 727,9 · 748,0 · 730,9 · 713,3 · 724,7 · 734,4 · 722,5 · 721,3 · 732,2 · 724,0 · 733,3 · 743,5 · 729,8 · 732,0 · 715,7 · 765,1 · 746,0 · 724,9 · 714,0 · 743,7
- **B3** — încălzire: 893,0 · 850,2 · 919,4
  măsurate: 881,0 · 829,6 · 831,9 · 837,0 · 861,0 · 853,2 · 846,1 · 833,2 · 848,4 · 848,1 · 837,3 · 832,9 · 833,3 · 866,4 · 883,0 · 884,1 · 858,5 · 819,0 · 838,9 · 832,5
- **B4** — încălzire: 558,3 · 523,9 · 542,7
  măsurate: 540,3 · 543,3 · 544,0 · 540,0 · 579,8 · 567,6 · 537,3 · 559,3 · 528,1 · 547,0 · 559,7 · 543,1 · 531,2 · 541,0 · 544,0 · 526,1 · 558,3 · 537,1 · 511,6 · 569,3
- **B5** — încălzire: 1771,4 · 1890,3 · 1874,2
  măsurate: 1826,6 · 1844,6 · 1826,2 · 1815,9 · 1830,2 · 1817,4 · 1789,9 · 1804,9 · 1816,2 · 1747,5 · 1828,6 · 1778,5 · 1850,2 · 1866,7 · 1800,5 · 1802,8 · 1796,6 · 1862,9 · 1806,4 · 1817,2

### Modul de producție

- **B1** — încălzire: 687,0 · 726,1 · 708,6
  măsurate: 704,1 · 686,4 · 702,6 · 684,6 · 690,5 · 638,2 · 666,8 · 643,4 · 637,3 · 642,0 · 659,4 · 659,5 · 651,9 · 653,1 · 650,0 · 658,8 · 659,6 · 665,1 · 643,4 · 651,2
- **B2** — încălzire: 719,1 · 734,4 · 725,5
  măsurate: 742,6 · 723,4 · 713,8 · 743,5 · 719,0 · 721,6 · 737,1 · 720,3 · 703,7 · 713,4 · 749,6 · 714,7 · 755,4 · 758,7 · 726,6 · 722,0 · 719,6 · 739,5 · 716,6 · 733,6
- **B3** — încălzire: 914,8 · 840,3 · 899,8
  măsurate: 847,3 · 876,6 · 817,7 · 893,8 · 857,4 · 890,9 · 842,3 · 839,7 · 877,4 · 909,5 · 862,1 · 846,8 · 875,7 · 878,3 · 846,3 · 822,8 · 824,2 · 849,5 · 833,8 · 850,2
- **B4** — încălzire: 572,5 · 537,3 · 544,6
  măsurate: 580,0 · 527,7 · 530,6 · 551,1 · 524,8 · 518,5 · 578,3 · 489,1 · 517,7 · 567,1 · 497,2 · 495,1 · 538,0 · 520,9 · 514,0 · 582,3 · 513,1 · 480,7 · 578,1 · 533,8
- **B5** — încălzire: 1637,0 · 1791,0 · 1838,9
  măsurate: 1788,1 · 1768,5 · 1793,8 · 1755,9 · 1786,7 · 1768,7 · 1768,2 · 1797,5 · 1788,4 · 1786,0 · 1746,0 · 1834,3 · 1747,0 · 1777,7 · 1787,7 · 1772,1 · 1799,2 · 1775,0 · 1769,6 · 1763,7
