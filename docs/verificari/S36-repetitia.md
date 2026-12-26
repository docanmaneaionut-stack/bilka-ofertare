# S36, oprirea 1 — completările și repetiția pe server

25 decembrie 2026, 17:21–23:34 (ora României) · Scris de Claude Code, după `docs/verificari/S36-plan.md` (punctele 3 și 4) și `docs/FISA-SERVER.md` v1.12, capitolul 10, punctele 53, 54, 56 și 57. Pe server au fost doar date de probă. Nicio parolă nu a fost cerută, primită sau afișată. Mutarea datelor reale nu a început.

## Pe scurt

- **Drumul mutării merge, întreg**: un export făcut la birou, pe Windows, a fost verificat la birou, trimis, restaurat pe server, pe Linux, și dovedit la fel până la ultimul caracter: 46 de tabele, 12.075 de rânduri, 26 de fișiere. De la pornirea comenzii la birou până la aplicația pornită pe server: **37 de secunde** cu exportul de probă (18 MB; cel real are 149 MB).
- **Documentele făcute la birou se deschid pe server**: toate cele 10 (3 PDF-uri, 1 atașament, 6 formulare Bilka) se descarcă întocmai. Cele noi se scriu.
- **Întoarcerea de pe server la birou merge**, cu dovezi egale.
- **Restaurarea adevărată a unei copii merge**: la sfârșit serverul e exact ca la început (dovada S0).
- **Suita și etaloanele au trecut pe server**: 828 de teste trecute, 141 sărite cum era scris, niciunul căzut; etaloanele 14 din 14.
- **Repetiția a găsit o greșeală în verificarea mea**, pe care testele „pe uscat” nu o văzuseră: un export bun era refuzat. Îndreptată (mai jos).
- **De spus cinstit:** aplicația de pe server a stat oprită **5 ore și 23 de minute** (17:47–23:10), pentru că lucrul meu s-a întrerupt chiar când datele erau puse deoparte. Nu e o cădere a serverului, dar cade în fereastra celor 48 de ore.

## Completările (în depozit, fără server) — commitul `44a374e`

| Punctul | Ce s-a făcut |
|---|---|
| 53.1 | Dovada lasă deoparte rândurile de jurnal ale exporturilor scrise la sau după clipa exportului, numite și numărate. Orice alt rând scris după export oprește mutarea. |
| 53.2 | BUG-42 (`dcc0045`). |
| 53.3 | Îngăduința „gol / necompletat” se dă doar pe coloane numite, câte una; un „da” general e refuzat. |
| 53.4 | `trimite-exportul.sh` face întâi proba la birou; dacă nu trece, nu trimite nimic. Aceeași dovadă pleacă pe server: baza de lucru e citită o singură dată. |
| 53.5 | Repetiția cu datele reale, din nou: `S36-proba-cu-datele-reale.md`, capitolul 8. |
| 54.1 | Aplicația pornită care nu răspunde: întâi e oprită, apoi se golește ce s-a restaurat. |
| 54.2 | `stare` spune dacă a rămas vreun export pe server; `intretinere scoate-exporturile` îl scoate. |
| 54.3 | Dovada trimisă rămâne și la birou; `ingheata.sh dovada` o compară cu una nouă, după înghețare. |
| 54.4 | BUG-44 (`ec463a3`): testul a arătat rescrierea, deci s-a îndreptat. |
| 54.5 | Pasul lui Ionuț din ziua mutării, scris în `instalare/README.md`. |
| 57.4 | Versiunile neconstruite sunt ținute minte și curățate la următoarea instalare reușită. **Văzut pe server**: `dad8762` și `7b2c3f7` au fost șterse de script la instalarea lui `c495759`. |

**Ce am ales eu, unde fișa lăsa alegerea** (varianta mai simplă): proba de la birou e un pas al lui `trimite-exportul.sh`, nu un script aparte; `--doar-proba` oprește aceeași comandă înaintea serverului; dovada de după înghețare e o comandă a lui `ingheata.sh`. Scripturi noi, cerute de repetiție: `export-de-proba.sh` și `dovada.sh` pe server, `adu-intoarcerea.sh` și `repetitia.sh` la birou.

## Repetiția

| # | Pasul | Cum a ieșit | Cât a ținut |
|---|---|---|---|
| — | Versiunea cu completările (`c495759`), cu copia dinaintea actualizării | instalată | 1 min 20 s |
| — | Suita și etaloanele, pe server | 828 trecute, 141 sărite, 0 căzute; etaloanele 14 din 14 | 20 min 47 s |
| R1 | Dovada S0 a datelor de probă de pe server | 46 de tabele, 13.453 de rânduri, 573 de fișiere | câteva secunde |
| R2 | La birou: instanța de test, 10 documente făcute prin aplicație, exportul E | 12.075 de rânduri, 26 de fișiere, 18 MB | 44 s |
| R3 | Pe server: datele de probă puse deoparte, cu copia K1 | baza și folderul goale, aplicația oprită | 1 min |
| R4 | La birou: exportul, dovada, proba de la birou, trimiterea | trece | 16 s |
| R4 | Pe server: `muta-datele --repetitie` | **la fel, la toate tabelele și fișierele**; aplicația pornită; semnul „date reale” nescris; exportul șters de pe server | 16 s |
| R5 | Prin aplicație: documentele de la birou, un PDF nou, un atașament nou | 10 din 10 întocmai; cele noi se scriu | 4 s |
| 54.3 | Dovada „de după înghețare”, încercată fără înghețare | la fel | 3 s |
| R6 | Întoarcerea: export pe server → la birou, pe schemă de test | la fel: 12.078 de rânduri, 28 de fișiere, scrise și ca pe Windows, și ca pe Linux — toate găsite | 20 s |
| R7 | Datele aduse de la birou puse deoparte, copia restaurată, aplicația pornită | **dovada = S0**, la toate tabelele și fișierele | 2 min |

Valorile brute: folderul `docs/verificari/S36-repetitia/`.

## Ce am îndreptat pe drum

1. **Contorul seriei, luat drept „scris după export”** (`e4a644d`). Softul scrie data contorului de oferte cu ora României, iar restul datelor cu ora universală. O ofertă nouă făcută cu mai puțin de două ore înaintea exportului (vara, trei) părea scrisă după el, iar scriptul cerea un export nou. În ziua mutării putea opri un export bun. Verificarea nu mai întreabă de data contorului și o spune în ieșire; numărul contorului se compară mai departe. Softul nu a fost atins.
2. **Exportul de probă luat drept „date reale”** (`44a374e`): dovada citea lista firmelor cu virgulă în loc de punct și virgulă.
3. **Măsurătoarea B nu mai scrie peste cea dinainte** (`4cc604a`): a doua rulare ar fi șters valorile brute ale primeia.
4. `repetitia.sh` nu își găsea folderul urmelor (`1d22fc3`).

Fiecare cauză a apărut o singură dată (regula 57.2); la 1–3 testul a fost scris întâi.

## Abateri de la plan

- **Între primul R3 și R4 s-a făcut un ocol**: ca să pun pe server îndreptarea 1, am restaurat K1, am instalat `e4a644d` și am refăcut R3. Restaurarea a ieșit tot egală cu S0, deci e dovedită de două ori. Din cauza ocolului sunt puse deoparte trei seturi de date de probă, nu două.
- **R2 s-a făcut de două ori**: testele rulate după îndreptare golesc folderul de date de test. De știut: între R2 și R4 nu se rulează teste.
- **Două comenzi refuzate la R7, din vina mea**: instalarea pornită în același minut cu o altă copie, apoi pornită cu un fișier necomis. Scripturile au refuzat corect și nu au schimbat nimic.
- **Aplicația oprită 5 ore și 23 de minute**, spus mai sus. Toate opririle: `S35-proba/c1-opriri-anuntate.txt`.

## Ce a rămas

- **Pe server**: aplicația, versiunea `91473aa`, sănătoasă, cu datele de probă de la S35 (și cu ce a scris a doua rulare a lui B, făcută după R7). Puse deoparte: trei baze și trei foldere de date, toate de probă, cam 1,5 GB. Niciun export rămas. Disc ocupat: 15 GB din 96.
- **La birou**: schema și folderul de test, exporturile de probă și dovezile lor — șterse. În folderul mutării: exportul din 24.12, neatins, și urmele repetiției cu datele reale. **Discul D: 513 GB liberi din 684.** Instanța de lucru (4000 / 5173) nu a fost oprită sau pornită.

## De hotărât

1. **Cele 48 de ore**: se lungește fereastra cu timpul cât aplicația a stat oprită? Propun da: până pe 27.12.2026, la 21:40. Altfel rămân cam 42 de ore și jumătate de urmărire adevărată.
2. **Datele de probă puse deoparte pe server**: rămân până hotărăște Ionuț. Nu încurcă și nu ocupă mult.
3. **Data contorului de serie, scrisă cu altă oră decât restul** — o nepotrivire a softului, fără urmări pentru oameni. Nu am atins-o; dacă se vrea îndreptată, cere un BUG.
4. **Un mesaj al instalării**: spune „am șters versiunea veche …” și pentru versiuni șterse demult. Nu greșește nimic, doar textul; de îndreptat la următoarea lucrare pe scripturi.

**De știut pentru ziua mutării:** softul de la birou și cel de pe server trebuie să fie la același commit, deci înaintea exportului se trimite pe server ultima versiune. După mutare, pe server pleacă doar ce e pe GitHub: push-ul trebuie făcut înainte.

**R8 — Ionuț a intrat la 26.12.2026** (punctul 56.4), cu parola lui; capturile „Server și copii” sunt în `S35-capturi/`. Așteaptă răspunsul lui la cele zece minute de pe telefon.

**Hotărât la 26.12.2026** (FISA-SERVER v1.13, punctul 58): fereastra de 48 de ore nu se prelungește; datele puse deoparte rămân până după mutare; data contorului de serie e BUG-45, fără grabă; mesajul instalării, la următoarea lucrare pe scripturi.
