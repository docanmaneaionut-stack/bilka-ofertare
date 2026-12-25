# S35, oprirea 2 — aplicația pe server (oprită la pasul 4)

25 decembrie 2026, 12:06–12:25 (ora României) · Scris de Claude Code, după `docs/verificari/S35-plan.md` (oprirea 2) și `docs/FISA-SERVER.md` v1.11, capitolul 10, punctul 56. **Raport de oprire**: drumul s-a oprit la pasul 4 (suita de teste pe server), după regula 56.3 — „același pas picat a doua oară după o îndreptare”. Nicio parolă nu a fost cerută, primită sau afișată. Pe server sunt doar date de probă — de fapt, încă nici ele: baza aplicației e goală, cu migrările aplicate.

## Pe scurt

- **Aplicația merge pe server**: `https://app.roofdata.ro` răspunde, cu certificat valid, versiunea `3514b02`. Instalarea a fost făcută de două ori (a doua, cu copia dinaintea actualizării — văzută reușind).
- **Trei lucruri s-au dovedit greșite în imagine**, toate de felul „nu se putea vedea la birou” (la birou nu există Docker): lipsea `unzip` (Chrome-ul pentru PDF nu se putea despacheta), iar imaginea de teste nu lăsa unealta de teste să-și scrie fișierele de lucru — în două locuri, găsite pe rând.
- **Suita de teste nu a pornit încă pe server.** A picat de două ori la pornire, de fiecare dată înaintea primului test, din lipsa unui drept de scriere în imaginea de teste. A doua cădere a venit după o îndreptare — de aceea m-am oprit.
- **A treia îndreptare e pregătită și comisă la birou (`8e4ee0a`), netrimisă pe server.** Întrebarea e la sfârșit.
- Softul (`server/src`, `web/`, migrările, `mot/`, etaloanele) nu a fost atins: s-au schimbat doar `instalare/Dockerfile`, două scripturi de pe server, `README.md` și testele instalării.

## Pașii

| # | Pasul | Cum a ieșit |
|---|---|---|
| 1 | Instalarea | A treia încercare a reușit (mai jos). Versiunea `ed4bd13`, apoi `3514b02`. |
| — | A4, drumul de la birou (mutat aici din oprirea 1) | 100 din 100, **median 15,77 ms**, maxim 32,46 ms; 94 sub 25 ms. Pragul: jumătate sub 25 ms, niciuna pierdută — **trece**. Valorile brute: `docs/verificari/S35-proba/proba-a4.txt`. |
| 2 | HTTPS, din afară | `200`, certificat valid (verificarea: 0), la 8 secunde după instalare. HTTP e trimis la HTTPS (308). Antetele, mai jos. |
| 3 | Starea, cu versiunile imaginilor | Mai jos. |
| 4 | Suita și etaloanele, pe server | **Nu a pornit — de două ori.** Oprit aici. |
| 5–10 | Datele de probă, perechile, listele, capturile, Caddy fixat, D | Nefăcute. |

## Instalarea — trei încercări, două îndreptări

| Încercarea | Commitul | Ce s-a întâmplat |
|---|---|---|
| 1 | `dad8762` | Construirea imaginii a picat după 36 de secunde. Scriptul chema docker „pe tăcute”: se vedea doar că a picat, nu și de ce. |
| — | `7b2c3f7` | **Îndreptare (de văzut, nu de vindecat):** construirea își ține ieșirea într-un fișier trecător și, la eșec, arată ultimele 80 de rânduri (`comun.sh`, `instaleaza-versiunea.sh`). Testul întâi, văzut roșu (`adm-s34f`: „o imagine care nu se construiește…”). |
| 2 | `7b2c3f7` | A picat la fel — cum era de așteptat, cauza nefiind atinsă — și a arătat-o: puppeteer (25.16.0) despachetează arhiva Chrome-ului cu `unzip` al sistemului, iar imaginea `bookworm-slim` nu îl are. Chrome rămânea adus pe jumătate. |
| — | `ed4bd13` | **Îndreptare:** `unzip` adăugat în imagine; `README.md` îl numește; testul imaginii îl cere (văzut roșu întâi). |
| 3 | `ed4bd13` | **A reușit**, în 1 minut și 45 de secunde: imaginea, baza goală cu ordonarea din setare (`und`), migrările, pornirea, răspunsul sănătos. |
| 4 | `3514b02` | A doua instalare (versiunea cu prima îndreptare a imaginii de teste): **copia dinaintea actualizării făcută și verificată** (`2026-12-25_1222_actualizare_ed4bd13`, 160 KB), migrări — nimic de aplicat, comutare, răspuns sănătos. 23 de secunde. |

**De spus cinstit, față de regula 56.3:** la instalare am rulat pasul de trei ori. Am socotit îndreptarea `7b2c3f7` drept una de diagnostic (fără ea nu se putea afla cauza), iar `ed4bd13` drept prima îndreptare a cauzei; după ea pasul a trecut. Dacă Claude chat socotește altfel, oprirea trebuia să vină cu o încercare mai devreme.

**De îndreptat, găsit pe drum (nefăcut):** o versiune a cărei imagine nu s-a construit rămâne despachetată pe server, în afara regulii „ultimele 3” și a listei versiunilor nepornite. Acum sunt două asemenea foldere: `dad8762` și `7b2c3f7` (câțiva MB fiecare, plus arhivele lor). Nu le-am șters de mână. Propun, la completări: construirea căzută ține minte versiunea ca „nepornită”, ca următoarea instalare reușită să o curețe; pentru cele două de acum, hotărăște Ionuț.

## HTTPS și antetele (`curl -sSI https://app.roofdata.ro/`)

`HTTP/1.1 200` · `Strict-Transport-Security: max-age=31536000` · `X-Content-Type-Options: nosniff` · `X-Frame-Options: DENY` · `Referrer-Policy: same-origin` · `X-Robots-Tag: noindex, nofollow` · `Cache-Control: no-store` (pagina) · `Via: 1.1 Caddy`.

`/api/sanatate`, din afară: `{"status":"ok","versiune":{"commit":"3514b02","data":"2026-12-25T12:21:41+02:00"}}`.

## Starea (`pe-server.sh stare`, 12:25)

- versiunea `3514b02`; containerele: aplicația (sănătoasă), baza (sănătoasă), proxy-ul — toate pornite; **datele: de probă** (baza e goală: datele de probă se pun la pasul 5);
- **versiunile imaginilor care merg:** PostgreSQL 17.11 (Debian 17.11-1.pgdg13+2); Caddy **v2.11.9**; Node v24.19.0;
- **ordonarea bazei:** setarea serverului — `und`; baza aplicației a fost făcută cu `icu: und`;
- discul: 96 GB, 11 GB ocupați (11 %); memoria: 7.894 MB, 926 MB folosiți; schimb nefolosit;
- copiile: locul 1 — o copie dinaintea actualizării, reușită (143.186 octeți); locurile 2 și 3 — nimic încă (cheile copiilor vin la oprirea 3);
- versiunile de pe disc: `3514b02`, `ed4bd13` (instalate), `7b2c3f7`, `dad8762` (neconstruite — vezi mai sus);
- ultima operație: `teste` — oprită cu eroare.

## Suita de teste — cele două căderi

Amândouă înaintea primului test; niciun test nu a rulat, deci nu e nimic de spus despre soft.

1. **Prima** (`ed4bd13`): `EACCES … open '/aplicatie/server/vitest.config.ts.timestamp-….mjs'`. Unealta de teste (vitest 5.0.5) își scrie o copie trecătoare a fișierului de setări lângă el, în folderul serverului; în imagine folderul e al lui root, iar testele rulează fără drepturi de root.
   **Îndreptare** (`9626430`, testul întâi): în ținta de teste — nu și în imaginea de producție — folderul serverului (doar el) e al utilizatorului fără drepturi.
2. **A doua** (`3514b02`): `EACCES … mkdir '/aplicatie/server/node_modules/.vitest-cache'`. Imaginea făcea dinainte două foldere de lucru (`node_modules/.vite`, `node_modules/.vitest`), dar unealta folosește altele: la birou, în `node_modules` se văd `.vitest-cache`, `.vite`, `.vite-temp` și `.cache` (prisma, jiti).
   **Îndreptare pregătită** (`8e4ee0a`, testul întâi, **netrimisă**): cele patru foldere sunt făcute dinainte, iar `node_modules` — doar folderul, nu și ce e în el — e, în ținta de teste, al utilizatorului fără drepturi, ca orice unealtă să-și poată face folderul ei.

**Ce am verificat ca să nu mai urmeze o a treia cădere de același fel:** toate testele care scriu fișiere scriu în `server/data-test` (făcut dinainte, al utilizatorului fără drepturi) sau în folderul trecător al sistemului (9 fișiere de test, citite); în afară de ele scriu doar uneltele, în cele două foldere de mai sus. Nu pot dovedi la birou că lista e întreagă: aici nu există Docker.

**De ce nu s-a văzut la S34:** „suita din arhivă” rulează la birou în așezarea imaginii, dar pe Windows, unde folderele sunt ale celui care rulează. Drepturile din imagine nu au cum să fie încercate fără Docker; trec pe lista „ce nu s-a putut dovedi la birou”.

## Ce a rămas pe server

Sistemul pregătit; aplicația pornită, pe o bază goală (migrările aplicate, niciun cont, nicio dată); o copie dinaintea actualizării; imaginile celor două versiuni instalate și imaginea de teste a lui `3514b02`; baza de test a suitei (`…_test`, goală); cele două foldere de versiuni neconstruite; citirea procesorului (C2), pornită la 12:09. Nimic din datele reale.

## La birou

`/api/sanatate` al instanței de lucru (4000): `ok`; 5173 răspunde. Instanța nu a fost oprită sau pornită. Discul D: are **513 GB liberi** din 684. Depozitul e curat; suitele instalării (`adm-s34e`, `adm-s34f`, `adm-s36a`): 159 de teste, verzi după fiecare îndreptare.

## Întrebarea

**Trimit pe server îndreptarea pregătită (`8e4ee0a`) și merg mai departe pe drum, de la pasul 4?** Dacă da: instalez versiunea, rulez suita și etaloanele și continui cu oprirea 2, apoi cu restul drumului de la punctul 56. Dacă suita ar pica a treia oară la pornire din aceeași cauză (un drept de scriere în imaginea de teste), propun să am voie s-o îndrept o dată în plus — e singurul fel de greșeală care nu se poate încerca la birou —, cu oprire la orice altă cauză.
