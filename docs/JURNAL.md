# JURNAL — istoricul sesiunilor de lucru

Fiecare intrare: data, obiectivul sesiunii, rezultatul, următorul pas propus.

---

## 2026-09-03 — Inițializarea proiectului

**Obiectiv:** inițializarea proiectului, fără cod de aplicație.

**Rezultat:**
- Verificate uneltele instalate: Git prezent (2.55.0); Node.js și PostgreSQL lipsesc — instrucțiuni de instalare transmise lui Ionuț.
- Corectat numele fișierului de arhitectură: `docs/ARH.md.md` → `docs/ARH.md` (conținut neschimbat).
- Creată structura de foldere conform ARH §7 și §9: `server/src/modules/` (câte un folder per modul: cat, lp, mot, ofe, doc, accounts, com, sto, not, adm, imp), `server/src/db/migrations/`, `server/tests/etalon/`, `web/src/` — toate goale, doar schelet.
- Modulul CON (Conturi) are folderul numit `accounts`, nu `con` — `con` este nume rezervat de Windows (device consolă) și nu poate fi folder pe disc. Codul de modul din glosar (ARH §2) rămâne CON; doar numele de folder diferă.
- Adăugat `.gitignore` (exclude `.env`, `node_modules`, build-uri, loguri).
- Inițializat depozitul Git local, primul commit, legat la depozitul GitHub al lui Ionuț, push.

**Următorul pas propus:** instalarea Node.js și PostgreSQL de către Ionuț; apoi începerea Fazei 2 din ARH §10 — baza de date + CON minim + CAT / LP / ADM (secțiunea 4 din ARH, model de date pentru configurare).

---

## 2026-09-10 — Catalog Bilka: liste 01–09 și fișa CATALOG ȘI PREȚURI

**Obiectiv:** punerea în git a întregii documentații de catalog Bilka lucrate în 04–10.09.2026, fără nicio modificare de conținut.

**Rezultat:**
- Adăugate în git, sub `docs/`:
  - fișele listelor 01–09 (rezidențial, auxiliare, pluvial 03–04, retro / fălțuită, industrial, șipcă gard, accesorii speciale 08–09) și fișa de modul CATALOG ȘI PREȚURI (CAT / LP / ADM), versiunea 1.0, propusă spre închidere;
  - fișa CONTURI, analizele listelor și ale formularului Bilka, regulile de culori, verificarea prețurilor din formular față de listele PDF;
  - `docs/import/Bilka/`: fișierele CSV de import pentru listele 01–09, pluvial Aluzinc (04b), culori finisaj × grosime, garanții finisaj × grosime, variante de profil, plus README;
  - `docs/Liste/Bilka/2026-09/`: listele de preț PDF 01–09, formularul de comandă v10 și tabelul tehnic rezidențial (sursele originale);
  - `docs/tools/compara_pdf_listapret.py`: scriptul de comparare PDF ↔ ListaPret, de refolosit la fiecare actualizare de listă.
- Niciun fișier existent nu a fost modificat; nu există încă teste (folderul de teste e gol), deci nu a fost nimic de rulat.

**Următorul pas propus:** confirmarea („ok") fișei CATALOG ȘI PREȚURI de către Ionuț, ca să treacă în stare închisă; apoi Faza 2 din ARH §10 — baza de date + CON minim + CAT / LP / ADM, folosind fișierele din `docs/import/Bilka/` ca prim set de date de import.

---

## 2026-10-16 — Fișa OFERTARE v1.0, fișa COMENZI v0.2, machete, PLAN, ARH v0.2

**Obiectiv:** aplicarea deltei `docs/ARH-delta-v0.2.md` în `docs/ARH.md` și punerea în git a documentației de proces scrise între timp (fișele OFERTARE și COMENZI, machetele de documente și ecrane, PLAN), fără nicio altă modificare.

**Rezultat:**
- `docs/ARH.md` actualizat la v0.2: glosar (SCH / GEO / PAN), entitățile Schiță și Panotaj în §4.3, regulile de panotaj de completat în §5, ordinea de construcție SCH/GEO/PAN și granițele cu MOT în §7, Etalon PAN în §8, intrare nouă în §13 Istoric. Fișierul `docs/ARH-delta-v0.2.md` a fost șters după aplicare, conform instrucțiunii din el.
- Adăugate în git: `docs/FISA-OFERTARE.md` (v1.0, închisă pentru oferta clasică), `docs/FISA-COMENZI.md` (v0.2, în lucru), `docs/PLAN.md` (v0.1, foaia de parcurs a construcției), `docs/design/` (machetele de documente și ecrane — oferte, tabel facturare, fișa șoferului, lista de oferte, tabelul de comenzi), modificările din `docs/FISA-CATALOG-PRETURI.md` și `docs/import/Bilka/garantii-finisaj-grosime.csv`, plus fișierul nou `docs/import/Bilka/liste-implicite-oferta.csv`.
- Niciun cod de aplicație încă; nu există teste de rulat.

**Următorul pas propus:** Ionuț confirmă fișa COMENZI (capitolele rămase PROPUS/de descris); apoi se poate trece la Faza 2 din ARH §10 / Etapa 1 din PLAN — sesiunea S2 (schelet aplicație + bază de date + autentificare).

---

## 2026-10-16 — Etapa 1, sesiunea S2: schelet aplicație + bază de date + autentificare

**Obiectiv:** scheletul aplicației (server Express/TypeScript, conexiune PostgreSQL prin Prisma, unealta de migrări), migrarea 1 cu tabelele pentru Etapa 1 (conform FISA-CONTURI și FISA-CATALOG-PRETURI, care au prioritate față de ARH §3/§4 — vezi ARH §13), contul Admin general, pagina de login și pagina goală „Zona tehnică".

**Rezultat:**
- Server Express + TypeScript în `server/` (deja schelet din S1): sesiune pe cookie stocată în Postgres (`connect-pg-simple`), parole cu `bcryptjs`, rute `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/adm` (Zona tehnică, acces doar Admin general).
- Prisma 6.19.3 ca unealtă de migrări (nu 8.x „latest", care s-a dovedit a fi un release-candidate cu un lanț de dependențe nesigur). Schema migrarii 1: Firmă, Utilizator (cele șase roluri, serie de ofertă, adaos %, ierarhie Administrator → Agent/Colaborator), Jurnal de modificări (cu numele utilizatorului la momentul acțiunii) și Jurnal de autentificări separat, Compartiment, Categorie de ofertă, Grup, Familie, Produs (cu toate coloanele din CSV-urile Bilka, inclusiv treapta / desfășurata / sistem / lățimi / modul — ca importul din S4 să nu piardă nimic), Listă de preț (versiune) și Preț de listă — schelet, fără date. Index unic parțial adăugat manual în migrare: o singură listă de preț ACTIVĂ per compartiment (FISA-CATALOG regula 6).
- Bază de date locală dedicată: rol `ofertare` (fără drept CREATEDB) + baza `ofertare_dev`, plus `ofertare_shadow` pentru calculul migrărilor — create cu parola lui `postgres` folosită o singură dată, niciodată salvată. Migrarea `20261016132528_init` e strict aditivă (verificată înainte de aplicare) și e în git.
- Pagina de login și pagina goală „Zona tehnică" în `web/` (React + Vite), verificate manual în browser: autentificare reușită, afișarea Zonei tehnice, logout, respingerea parolei greșite — toate funcționează.
- Scriptul de seed (`server/prisma/seed.ts`) creează contul Admin general al lui Ionuț și contul lui de rezervă (FISA-CONTURI §8.1) din variabilele de mediu `ADMIN_*` / `ADMIN_REZERVA_*` din `server/.env` — **nu a fost încă rulat**: fișierul are valori provizorii la parole, pe care Ionuț le înlocuiește el însuși înainte de rulare.
- Teste: 10 verzi (`npm test` în `server/`) — hash/verificare parolă, login cu parolă corectă/greșită, logout, acces Zona tehnică doar pentru Admin general.
- ARH §13: notată diferența dintre ARH §3/§4 și fișele FISA-CONTURI / FISA-CATALOG-PRETURI (care au prioritate); §3/§4 rămân nescrise.
- Lăsat neatins (nu e al acestei sesiuni): o modificare găsită deja în `docs/ANALIZA-FORMULAR-BILKA.md`, necomisă.

**Următorul pas propus:** Ionuț completează în `server/.env` cele patru valori provizorii (`ADMIN_EMAIL`, `ADMIN_PAROLA`, `ADMIN_REZERVA_EMAIL`, `ADMIN_REZERVA_PAROLA`) și confirmă; se rulează `npm run prisma:seed` ca să existe efectiv contul de login. Apoi Etapa 1, sesiunea S3 — Catalog (CAT): ecrane pentru compartimente, grupuri, familii, produse, culori, profil furnizor.

*Completare 16.10.2026:* Ionuț a completat `.env`; seed-ul a rulat, ambele conturi Admin general există, testele au rămas verzi (10/10). S2 e GATA.

---

## 2026-10-19 — Etapa 1, sesiunea S3: ecranele de Catalog în Zona tehnică + migrarea 2

**Obiectiv:** ecranele de Catalog pentru Admin general (compartimente cu contactul furnizorului, grupuri și familii, produse cu căutare / filtre / formular complet / cascada de culori ca verificare), migrarea 2 aditivă cu tabelele pentru variante de profil, culori finisaj × grosime, garanții, liste implicite pe rubrică și trepte D, ecranele lor simple de vizualizare / editare; orice modificare în jurnal. Plan aprobat de Ionuț cu cinci corecturi (ordinea rubricilor decisă 19.10, `activ` pe tabelele de referință, codul intern determinist definit acum și folosit și la manual, excepțiile de culoare cu prioritate, aspectul după Capitolul 0).

**Rezultat:**
- **Migrarea 2** (`20261019113659_catalog_referinte`): cinci tabele noi care copiază coloanele CSV-urilor cu același nume, fiecare cu `activ` (nimic nu se șterge; o culoare greșită se dezactivează și iese din cascadă), plus `codScurt` pe Compartiment. Generată cu `prisma migrate diff` (promptul interactiv al `migrate dev` nu merge în acest mediu), citită integral înainte de aplicare — strict aditivă — aplicată cu `migrate deploy`.
- **Codul intern determinist** (decizie în ARH §13): `COD_SCURT-` + 10 caractere din SHA-256 peste (cod furnizor, denumire). Formularul îl completează automat când e lăsat gol; importul din S4 va folosi aceeași funcție (`server/src/modules/cat/codIntern.ts`). Verificat în browser: produsul creat manual a primit exact codul dat de formulă.
- **Server** (`server/src/modules/cat/`, montat la `/api/adm/cat`, doar Admin general): compartimente, grupuri / familii, produse (listă cu căutare și filtre pe compartiment / grup / familie / finisaj / grosime, paginată; creare / editare cu toate câmpurile; `culori-verificare` — excepțiile produsului au prioritate față de tabelul general), cele cinci tabele de referință + categoriile de ofertă printr-un singur tipar (listă / adăugare / editare, fără ștergere). Validare cu `zod`; erorile (validare, dubluri, inexistent) întoarse uniform. **Jurnal**: la creare un rând; la editare câte un rând pe câmp schimbat, cu valoarea dinainte / după și numele persoanei la momentul acțiunii (`server/src/modules/adm/jurnal.ts`).
- **Seed**: cele nouă categorii de ofertă în ordinea decisă 19.10 (Învelitori → Accesorii standard → Accesorii speciale 2 ML → Fixare și etanșare → Sistem pluvial → Șipcă gard → Accesorii speciale ML → Ferestre → Zona B); doar inițializare, rămân editabile din ecranul „Rubrici ofertă”.
- **Web** (`react-router-dom` adăugat): meniul Zonei tehnice; Compartimente (listă + formular, detaliu cu grupuri și familii inline); Produse (listă filtrabilă, formular pe secțiuni, panou „culorile care vor apărea la ofertă”, notă neblocantă la cod furnizor repetat); un ecran generic pentru cele șase tabele de referință — celule editabile, **Tab** și **săgeți** între căsuțe (sus / jos pe coloană, stânga / dreapta la marginea textului), „Salvează” se aprinde pe rândul modificat, rândul gol de jos adaugă, inactivele ascunse cu buton „Arată și inactivele”. Stilul de bază după Capitolul 0 (`web/src/index.css`): aerisit, contrast puternic, literă mare, laptop întâi, o singură culoare de accent (focus), galben doar la avertizări, roșu doar la erori. Acesta devine tiparul ecranelor următoare — de ajustat cu Ionuț pe ecrane reale (Capitolul 0, pct. 9).
- **Verificat în browser**, numai din tastatură unde se putea: login → compartiment → grup → familie → produs (cod intern automat, moneda preluată de la compartiment, avertizare „nicio culoare” până există rânduri) → două culori în tabelul editabil → săgeți între rânduri confirmate pe elementul focalizat → dezactivarea unei culori → produsul arată doar culoarea activă. Toate acțiunile au apărut în jurnal (creare × 4, modificare `activ` true → false). Datele de test au fost șterse la final; baza rămâne doar cu cele două conturi reale și cele nouă rubrici.
- **Teste**: 29 verzi (`npm test` în `server/`) — cod intern determinist (4), compartimente / grupuri / familii cu jurnal și acces interzis agentului (5), produse: validare, cod automat, „un cod, două produse”, jurnal pe câmp, filtre, verificarea culorilor în ambele variante (7), tabel de referință: jurnal la adăugare și dezactivare, dublură respinsă, acces (3), plus cele 10 din S2.
- ARH §13: notată decizia despre codul intern și `codScurt`, tabelele de referință independente până la S4, prioritatea excepțiilor de culoare, regula de jurnalizare pe câmp.
- Neatins, ca și în S2: modificarea deja existentă în `docs/ANALIZA-FORMULAR-BILKA.md` (nu e a acestor sesiuni, rămâne necomisă).
- Lăsat deliberat pentru mai târziu: ștergerea de rânduri (nu există cerere; există `activ`), legarea strictă a tabelelor de referință de produse (S4), avertismentele de stil `react(set-state-in-effect)` din lint (nu afectează funcționarea).

**Următorul pas propus:** Etapa 1, sesiunea S4 — liste de preț și import: versiuni cu dată de valabilitate; import din CSV-urile `docs/import/Bilka/` (cele 9 liste + cele 5 auxiliare) cu ecran de diferențe (preț modificat / produs nou / dispărut / culori), folosind `genereazaCodIntern` pentru identitatea produselor și `compartiment.denumire` ca cheie `furnizor` pentru tabelele de referință; activare; prețuri Stoc manuale. Înainte de S4, Ionuț poate crea din ecran compartimentul Bilka (cod scurt BIL, moneda EUR, listă de achiziție) și poate verifica aspectul ecranelor pe laptopul lui.

---

## 2026-10-19 — După S3: specificația în git, compartimentul Bilka, două ajustări înainte de S4

**Obiectiv:** (a) commit separat pentru modificările din `docs/` venite din sesiunile de specificație; (b) crearea compartimentului Bilka din ecran; (c) două ajustări cerute de Ionuț după primele ecrane reale: textele explicative mutate într-o secțiune „Ajutor pentru această pagină” pliată, și acces din rețeaua locală (tabletă) cu login funcțional.

**Rezultat:**
- `docs/` comis separat (`2fc107e`: COMENZI v1.2, NOTIȚE, OFERTARE — ordinea rubricilor, PLAN v0.3, `import/firme.csv`, sigla, macheta de aviz, ANALIZA-FORMULAR); `firme.csv` verificat înainte — doar date de identificare ale firmelor, fără parole sau chei.
- **Compartimentul Bilka** creat din ecran, din tastatură: BIL · furnizor · EUR · listă de achiziție · format import `bilka-v1` · agent de vânzări Vișan Alexandru Ionuț, 0728 192 569 · director zonal Tănase Cosmin-Andrei, 0726 298 747 (e-mail lipsă deocamdată). Creat cu un cont temporar „Configurare inițială (Claude, S3)”, șters după; jurnalul păstrează numele autorului cu `utilizatorId` gol — exact comportamentul proiectat.
- **Ajutorul paginii** (FISA-OFERTARE Capitolul 0, pct. 10, nou): componenta `Ajutor` (`<details>` pliat implicit) la finalul fiecărei pagini; scoase toate textele explicative din Compartimente, detaliul compartimentului, Produse, formularul de produs (toate indicațiile din etichetele câmpurilor, inclusiv la bifa „Activ”) și tabelele de referință (descrierea și regulile de tastatură). Rămân vizibile doar validările și avertizările (cod furnizor repetat, „nicio culoare”, erori). Proprietatea `ajutor` a componentei `Camp` a fost eliminată, ca regula să nu poată fi ocolită din neatenție.
- **Acces din rețea**: Vite ascultă pe toate interfețele (`host: true`) și face proxy `/api` către Express — aplicația și API-ul au același origin, deci cookie-ul de sesiune merge de pe orice dispozitiv fără CORS; aplicația apelează API-ul relativ (`VITE_API_URL` gol implicit). Serverul are `trust proxy` pe loopback și proxy-ul trimite `X-Forwarded-For`, ca jurnalul de autentificări să rețină adresa reală a dispozitivului (normalizată fără prefixul `::ffff:`). **Verificat de pe adresa din rețea (192.168.8.163), nu localhost**: login prin `curl` → cookie → `/api/auth/me` 200 (401 fără cookie); login și navigare și în browser pe același origin; jurnalul a reținut `192.168.8.163` și dispozitivul. **Firewall**: nu a fost nevoie de modificare — există deja reguli „Node.js JavaScript Runtime” (TCP + UDP, `C:\Program Files\nodejs\node.exe`) pe profilul Public, iar Wi-Fi-ul calculatorului e pe profilul Public. Dacă rețeaua trece pe Private, e nevoie de o regulă nouă (comanda e în mesajul către Ionuț; se rulează de el, ca administrator — Claude nu modifică setări de sistem).
- Adresa de tastat pe tabletă (același Wi-Fi): `http://192.168.8.163:5173` — cât timp ambele servere rulează pe calculator și adresa IP nu se schimbă (DHCP).
- Teste: 29 verzi; build și lint web curate. ARH §13 completat cu tiparul de ecran și cu arhitectura de acces din rețea.

**Următorul pas propus:** neschimbat — S4 (liste de preț și import CSV cu ecran de diferențe). Ionuț verifică ecranele de pe tabletă și laptop; orice ajustare de aspect se face înainte de S4, pentru că ecranele acestea sunt tiparul.

---

## 2026-10-19 — Etapa 1, sesiunea S4: liste de preț și importul CSV

**Obiectiv:** versiuni de listă de preț pe compartiment (schiță / activă / arhivată, una activă), importul CSV din Zona tehnică în trei pași (analiză → ecran de diferențe → confirmare, apoi activare), raport pe fișier, prețuri manuale pentru Stoc. Plan aprobat cu șapte corecturi (categoriile pe potrivire exactă, erorile blochează / avertizările nu, set complet, împerecherea redenumirilor pe cod + rubrică + UM, raport comparat cu versiunea anterioară și fișierele brute păstrate, testele pe o bază separată, mărunte: loturi, formatul de import, secțiuni pliate și paginate, schiță anulabilă, istoric liniar).

**Rezultat:**
- **Migrarea 3** (`liste_pret_import`): pe listă — data activării / arhivării / anulării, fișierele sursă, raportul; status `ANULATA`; tabelul **propunere de import** (fișiere, diferențe, raport, erori, avertizări, rândurile normalizate, status propusă / confirmată / anulată, versiunea rezultată); **trigger de imutabilitate**: o listă arhivată nu acceptă nimic — nici pe prețurile ei (INSERT / UPDATE / DELETE), nici pe ea (UPDATE / DELETE); fără schemă hardcodată. **Migrarea 4** (`garantii_optionale`): `grosime` și `garantie_culoare_ani` opționale la garanții — rândurile de pluvial n-au grosime (se potrivesc pe finisaj), iar lipsa garanției la culoare (Magnelis, Aluzinc) înseamnă „fără garanție”, nu zero. Ambele generate cu `migrate diff`, citite integral, aplicate cu `migrate deploy` pe dezvoltare și pe schema de test.
- **Importul** (`server/src/modules/imp/`): formatul `bilka-v1` ales după `compartiment.formatImport`; fișierele recunoscute după coloane; citire CSV cu BOM și „;”, numere cu virgulă sau punct; rubricile potrivite exact pe denumire + două echivalențe (listele 08 / 09) + categoria dublă a tablei plane (două produse pe același cod: mp la Învelitori și coală de 2,5 mp, UM BUC, preț 2,5 × preț/mp, la Accesorii standard); identitatea produsului = `genereazaCodIntern`. **Analiza** nu scrie nimic: calculează diferențele față de catalog și față de lista activă (noi · prețuri modificate cu vechi → nou și % · câmpuri modificate · dispărute → inactive · redenumiri împerecheate pe cod furnizor + rubrică + UM, 1-la-1 · reapărute · grupuri / familii noi · tabelele de referință: apărute / dispărute / modificate / reapărute), raportul pe fișier (comparat cu versiunea anterioară; abaterile = avertizări), erorile (rubrică necunoscută, același produs de două ori, preț / UM necitibile, coloane lipsă, fișier nerecunoscut, set incomplet față de versiunea activă) și păstrează fișierele brute pe disc (`server/data/import/<propunere>/`, în afara git-ului). **Confirmarea**: o singură tranzacție (loturi de 500, timeout 180 s) — grupuri / familii noi, produse noi, redenumiri (denumire **și cod intern** noi, cu jurnal „codIntern: vechi → nou”, id și istoric păstrate), câmpuri modificate, dispărute inactive, reapărute active, tabelele de referință, versiunea ca schiță cu toate prețurile. Tabelele de referință se pot importa și singure (fără versiune).
- **Listele de preț** (`server/src/modules/lp/`): activare (arhivează automat versiunea activă; istoric liniar — o arhivată nu redevine niciodată activă; revenirea = reimport ca versiune nouă), anulare schiță, istoricul prețurilor unui produs, **preț manual** în versiunea activă (la Stoc se creează automat „Prețuri manuale”), totul în jurnal.
- **Ecrane**: „Liste de preț” (versiuni pe compartiment, activare / anulare, raport), „Import” (compartiment + fișiere, istoricul importurilor), **ecranul de diferențe** (erori blocante / avertizări, secțiuni pliate cu numărătoarea în titlu, tabele randate la deschidere și paginate câte 100, raportul pe fișier cu totaluri, formularul de confirmare cu denumire + valabilă de la, butonul „Activează versiunea”), raportul unei versiuni, secțiunea **„Preț de bază”** pe produs (prețul din versiunea activă, modificare manuală, istoric pe versiuni), „—” la grosimea lipsă în Garanții. Ajutorul paginii peste tot, după Capitolul 0 pct. 10.
- **Testele rulează numai pe o bază de test** (`DATABASE_URL_TEST`, cu „test” obligatoriu în numele bazei sau al schemei; migrări + TRUNCATE la pornire; refuz altfel). `ofertare_test` nu exista, deci s-a folosit varianta aprobată de rezervă: schema `test` din aceeași bază. **41 de teste verzi**, între care: importul celor 14 fișiere reale pe compartiment gol ⇒ 3.399 rânduri, **3.425 rânduri de preț**, 3.247 coduri distincte, 5 fără cod, 26 de perechi tablă plană, 2 inactive, 13 / 118 / **22** / 86 / 25 rânduri de referință (cele 4 garanții de pluvial recunoscute ca atare); reimport ⇒ zero diferențe și zero avertizări; un preț schimbat ⇒ exact o diferență (7,37 → 7,99); produs redenumit ⇒ pereche, același id, cod intern nou în jurnal, istoric de preț pe ambele versiuni; două active imposibil (prin activare și direct în bază); arhivata nemodificabilă (preț: update / delete / insert; listă: update, inclusiv reactivare); set incomplet ⇒ eroare blocantă; rubrică necunoscută / produs dublat / preț necitibil ⇒ erori; culori importate singure (dispărută → inactivă → reapărută); ruta de încărcare (agent 403); Stoc: preț manual cu „Prețuri manuale” și jurnal vechi → nou. Suita completă durează ~19 s.
- **Catalogul real e în aplicație**: `07-sipca-gard.csv` curățat de Ionuț (83 de rânduri „Șipcă gard”, inclus în commit); importul pe baza de dezvoltare a mers prin aceleași rute ca ecranul (analiza 1 s, confirmarea 2 s): 3.425 de produse, versiunea **„Bilka v10 — septembrie 2026”** activă, cele 5 tabele de referință încărcate. Prima confirmare a eșuat cu „eroare neașteptată”: serverul pornit rula clientul Prisma dinainte de migrarea 4 (nu se repornise) și respingea grosimea goală; tranzacția s-a derulat înapoi integral, serverul a fost repornit cu clientul regenerat, a doua confirmare a reușit. Lecție: după o migrare, serverul de dezvoltare se repornește.
- ARH §13: istoric liniar și imutabilitate în bază, cei trei pași ai importului, set complet, identitatea și redenumirea, prețurile numai în versiuni, garanțiile opționale, testele doar pe bază de test.
- Lăsat deliberat: răspunsurile 404 ale serverului pentru rute API inexistente sunt HTML (Express implicit), nu JSON — de uniformizat când apare nevoia; avertismentele de stil din lint rămân cele din S3.

**Următorul pas propus:** Etapa 1, sesiunea S5 — firme și utilizatori (CON minim): firme cu date și siglă (`docs/import/firme.csv`, `docs/design/sigle/`), utilizatori cu rol, firmă, serie de ofertă, adaos % cu istoric; export „descarcă tot”. Înainte: Ionuț se uită la catalogul real în aplicație (produse, liste, raportul importului) și la ecranul „Garanții” cu rândurile de pluvial.

---

## 2026-10-22 — Etapa 1, sesiunea S5: firme, utilizatori (CON minim), export „descarcă tot”, pornire cu dublu-clic

**Obiectiv:** firme (cu siglă), utilizatori pe cele șase roluri cu regulile din FISA-CONTURI, pagina proprie a contului, blocarea după încercări greșite, exportul „descarcă tot” cu restaurare, `pornire.cmd`. Plan aprobat cu cinci completări (exportul ia tot folderul de date; jurnal pe orice câmp de firmă / utilizator și fără valori la parole; sigla după id-ul firmei; firma nu se dezactivează cu utilizatori activi; restore acceptă exporturi mai vechi și refuză mai noi).

**Rezultat:**
- **Migrarea 5** (`firme_utilizatori_securitate`, aditivă): la firmă — plătitor TVA, localitate, județ, bancă, observații (ce lipsea față de `firme.csv`); la utilizator — „parola trebuie schimbată”, contor de încercări eșuate, „blocat până la”; rezultatul „BLOCAT” în jurnalul de autentificări. Generată cu `migrate diff`, citită integral, aplicată pe dezvoltare și pe schema de test.
- **Login** (`accounts/routes.ts`): blocare 15 minute după 5 încercări greșite consecutive (răspuns 423 cu mesaj clar; contorul se șterge la conectare reușită; blocările în jurnal); răspunsul către cont nu conține adaosul %. **Pagina proprie** (`/api/cont`, orice rol): schimbarea parolei (cu cea veche, minim 10) și ultimele 10 conectări; parola pusă de altcineva **se schimbă obligatoriu la prima conectare** (ecran dedicat, înainte de orice).
- **Firme** (`accounts/firme.ts`): Admin general — creare / editare integrală, sigla JPG / PNG ≤ 2 MB în `server/data/sigle/<id>.<ext>`; Administratorul — doar firma lui, doar datele de contact; dezactivarea refuzată cât timp există utilizatori activi (409, nu cascadă); jurnal pe fiecare câmp.
- **Utilizatori** (`accounts/utilizatori.ts`): Admin general creează orice rol în afară de Admin general (unic, din seed); Administratorul doar Agenți / Colaboratori pe firma lui (firma impusă de server, legătura administrator → subordonat automată) și adaosul propriu; Contabilitate / Gestiune cu acces general sau pe firme; seria 2–3 litere unică și obligatorie la cine face oferte; e-mail unic; parola inițială ≥ 10 pusă de creator (apoi schimbată la prima conectare); resetarea parolei de superior; conturile se dezactivează (login refuzat, sesiune moartă), nu se șterg; contul de rezervă (`ADMIN_REZERVA_EMAIL`) marcat și neatins din ecran; jurnal pe fiecare câmp (inclusiv accesul pe firme), fără valori la parole. Zona tehnică: Admin general integral; Administratorul doar „Firma mea” și „Utilizatori”; restul rolurilor — 403 pe tot `/api/adm`, cu doar „Contul meu”.
- **Export „descarcă tot”** (`adm/exportDate.ts`, buton în Zona tehnică): ZIP cu câte un CSV per tabel (coloanele luate din schema Prisma, 18 tabele; utilizatorii fără parole; propunerile de import fără rândurile brute), `_sistem/parole.csv` cu hash-urile, tot folderul de date (sigle + fișierele brute ale importurilor), README cu data, formatul (1), versiunea softului și numărătorile; fiecare export în jurnal. **Restaurare** (`npm run restore -- <zip>`, `adm/restaurare.ts`): numai pe bază goală, refuză exporturi mai noi, acceptă mai vechi (coloanele noi iau valorile implicite), păstrează id-urile, pune statusurile listelor după prețuri (trigger-ul de imutabilitate), repune fișierele.
- **`pornire.cmd`** în `D:\SOFT` (fără drepturi de administrator): verifică serviciul `postgresql-x64-17`, pornește serverul și interfața în două ferestre cu titlu doar dacă porturile 4000 / 5173 sunt libere, deschide browserul după 6 secunde; CRLF, fără diacritice (fișier de consolă). **De încercat de Ionuț cu dublu-clic.**
- **Ecrane**: Firme (listă, formular complet / de contact, sigla), Utilizatori (listă pe roluri, formular dependent de rol, resetare parolă, dezactivare), Contul meu (parolă, conectări), Export, ecranul de schimbare obligatorie a parolei; meniul pe roluri; utilizatorul conectat într-un context React (`contextUtilizator.tsx`) — prima variantă, prin contextul rutelor, dădea pagini albe. Verificat în browser: listele de utilizatori (cu contul de rezervă marcat) și de firme, contul meu.
- **Teste: 54 verzi** (13 noi): Agent / Colaborator → 403 pe toate rutele Zonei tehnice și fără adaos în răspunsuri; Administratorul nu creează firme / Administratori, nu vede utilizatorii și firmele altei firme (nici prin id), își modifică doar contactul firmei (cu jurnal); serie 2–3 litere unică, e-mail unic, parolă scurtă refuzată, serie obligatorie; Agent creat de Administrator → prima conectare cere parola nouă; adaosul (pe subordonat și pe sine) lasă jurnal dinainte / după; cont dezactivat → 401, nimic șters, jurnal; firma cu utilizatori activi → 409; blocare după 5 încercări (și cu parola corectă), deblocare după expirare; contul de rezervă → 409, al doilea Admin general → 400; Contabilitate cu acces pe două firme, firmă cu toate câmpurile; export cu toate tabelele și numărătorile egale cu baza, parolele separat, fișierele; **export → bază goală → restore** pe schema `test_restore` ⇒ aceleași numărători, firme, utilizatori (cu hash-uri), produse, liste (cu statusuri), suma prețurilor, jurnal; refuz pe bază negoală și pe export mai nou. Suita: ~35 s.
- Lecții: `archiver` 8 e un rescris ESM cu alt API — fixat pe 7.x (clasic, CommonJS); contextul `Outlet` din react-router nu ajungea la pagini — înlocuit cu un context React propriu.
- ARH §13: conturile și securitatea, sigla pe id, exportul / restaurarea (Administratorii — Etapa 3, fără parole), pornirea cu dublu-clic. PLAN v0.5 (scris de Claude chat) inclus în commit.

**Următorul pas propus:** Ionuț încearcă `pornire.cmd`, își creează din ecran cele două firme (cu sigla Roofshop) și conturile reale; apoi Etapa 1, sesiunea S6 — verificare și înghețare: lista de acceptare, backup local de probă + restaurare de probă (cu `npm run restore`), eticheta `v0.1-fundatie`, ARH §4.1 / §4.2 / §6 → ÎNGHEȚAT.

---

## 2026-10-22 — BUG · ADM · „Descarcă tot” nu se termina

**Acum:** butonul rămânea pe „se încarcă”; în `server/data/_temp/` s-a găsit un ZIP de 2,96 GB încă în creștere.
**Cauza:** ZIP-ul temporar se scria în folderul de date, iar exportul arhivează tot folderul de date — se citea pe sine la nesfârșit. În teste nu s-a văzut pentru că acolo ZIP-ul se scria în folderul temporar al sistemului.
**Reparat:** ZIP-ul se scrie în folderul temporar al sistemului și se șterge după descărcare; `_temp` e exclus oricum din export; numele fișierului e `export-AAAA-LL-ZZ.zip`. Verificat cu client real (curl), direct pe 4000 și prin proxy-ul interfeței: 752 KB în sub o secundă, `Content-Disposition: attachment; filename=export-2026-10-22.zip`, `Content-Type: application/zip`, `Content-Length` egal cu dimensiunea, ZIP valid (48 de intrări, fără ZIP în ZIP), nimic rămas în folderul de date. Test nou care descarcă ZIP-ul prin HTTP și îi verifică antetele și conținutul (și 403 pentru agent); pus ultimul în fișier, pentru că descărcarea scrie în jurnal și ar strica comparația restaurării. 55 de teste verzi.

---

## 2026-10-22 — Etapa 1, sesiunea S6: verificare și înghețare (`v0.1-fundatie`)

**Obiectiv:** parcurgerea listei de acceptare (`docs/ACCEPTARE-ETAPA-1.md`, rândurile „Code (S6)”), secretele, restaurarea exportului real, documentația la zi, înghețarea ARH §4.1 / §4.2 / §6, eticheta. Nimic nou construit.

**Rezultat:**
- **A3 — secrete:** niciun fișier `.env` comis vreodată (toate ramurile); nicio parolă, cheie privată, token sau adresă de conectare cu parolă în fișierele curente sau în tot istoricul git — singurele potriviri sunt în `server/.env.example`, cu `PAROLA` ca substituent; cele două parole reale văzute în sesiune (cea a lui `postgres`, cea din `.env`), rolul `ofertare` și secretul de sesiune: zero potriviri în depozit și în istoric. `server/data/` și `server/data-test/` ignorate. ✔
- **A6:** lecția „serverul de dezvoltare se repornește după migrare” e în JURNAL (S4); `pornire.cmd` pornește direct serverul și interfața, fără pași în plus. ✔
- **E2 — restaurarea exportului real** `D:\SOFT-BACKUP\export-2026-10-22.zip` (752 KB, descărcat de Ionuț la 15:54), pe schema goală `test_restore_real`, cu folderul de date într-un loc temporar. Comparație tabel cu tabel cu baza de dezvoltare: firma 2 / 2 · utilizator 5 / 5 · utilizator_firma 0 / 0 · compartiment 1 / 1 · categorie_oferta 9 / 9 · grup 27 / 27 · familie 279 / 279 · produs 3.425 / 3.425 · lista_pret 1 / 1 · pret_lista_produs 3.425 / 3.425 · varianta_profil 13 / 13 · culoare_finisaj_grosime 118 / 118 · garantie_finisaj_grosime 22 / 22 · lista_implicita_oferta 86 / 86 · treapta_desfasurata 25 / 25 · import_propunere 2 / 2 · jurnal_autentificare 16 / 16 · **jurnal_intrare 4.012 / 4.011** — diferența e rândul pe care exportul îl scrie despre sine (12:54:39.826) după ce ZIP-ul e gata (12:54:39.850), deci nu poate fi în ZIP: așteptat, nu defect. Eșantion: 20 de produse (din 20 în 20, pe cod intern) cu prețul din versiunea activă — identice; firmele cu toate câmpurile — identice; utilizatorii fără parole (e-mail, rol, firmă, administrator, serie, adaos, acces, activ) — identici, și hash-urile — identice; versiunea „Bilka v10 — septembrie 2026” ACTIVĂ — identică; suma tuturor prețurilor 26.468,73 — identică; 28 de fișiere repuse. ✔
- **BUG găsit la E2 și reparat** (mic, cu test): prima restaurare a căzut la tabelul propunerilor de import — coloana `randuri` (rândurile brute, mari) e exclusă din export, dar e obligatorie în schemă. Acum la restaurare primește o valoare goală marcată „restaurat”, iar confirmarea unei asemenea propuneri e refuzată explicit (se reîncarcă fișierele). Testul automat de restaurare nu prindea sigur cazul (depindea de ordinea fișierelor de test); acum își creează mereu o propunere. Lista de acceptare și-a făcut treaba.
- **Observație pentru D1 (rând al lui Ionuț):** nici baza, nici exportul nu conțin vreo siglă — `logo` gol la ambele firme, fără `data/sigle/`, fără rând de jurnal; încărcarea siglei Roofshop nu a ajuns pe server. Ruta e verificată separat prin test automat nou cu sigla reală din `docs/design/sigle/` (fișier pe disc sub id-ul firmei, jurnal, tip greșit refuzat, Administrator 403): funcționează. De reîncărcat de Ionuț din ecran („Firme” → „Editează” → „Încarcă sigla”); dacă nu merge din ecran, e cerere BUG pe interfață.
- **F1 / F2:** JURNAL are intrări pentru S1–S6; PLAN v0.6 cu S6 GATA; ARH §4.1, §4.2, §6 → **ÎNGHEȚAT** cu nota „doar prin cerere MODIFICARE: întâi testul, apoi codul”, decizia și constatările în §13.
- **F3:** 56 de teste verzi (una nouă pentru siglă, una întărită pentru restaurare); commit; eticheta adnotată `v0.1-fundatie`; push cu etichete.
- Curățenie, la cererea explicită a lui Ionuț: schema `test_restore_real` și folderul temporar de date (copie a datelor reale, cu hash-uri) șterse după scrierea acestui raport.
- Rămâne deschis (nu blochează): căile absolute din `fisiere` la propuneri și versiuni (informative) — de trecut pe căi relative înainte de VPS; rândurile „Ionuț” rămase ○ în lista de acceptare (A1 la rece, B5, C4, D5, D9 conectări, E1, E4) se bifează de el.

**Următorul pas propus:** Etapa 2 — Motorul de calcul (MOT + ETALON), sesiunea S7: formatul ofertelor etalon și primele 3 oferte transcrise ca teste. Precondiții de la Ionuț: ofertele etalon (document v4.1 + intrări), adaosurile țintă implicite pe categorie, formula de achiziție confirmată.

---

## 2026-10-23 — Verificare: baza de date = CSV-urile Bilka = facturile (doar citire)

**Obiectiv:** aceeași verificare pe care Claude chat a făcut-o pe CSV-uri (`docs/VERIFICARE-FACTURI-BILKA.md`), repetată pe baza de date reală, ca să fim siguri că baza e exact CSV-ul. Nimic modificat în bază, fără migrări, fără schimbări în aplicație.

**Rezultat:** script reutilizabil `server/scripts/verifica-catalog.ts` (`npm run verifica:catalog`), doar SELECT pe baza de dezvoltare. Valorile (preț, denumire, UM, activ) se compară din textul brut al CSV-urilor, citit separat; din cititorul de import se folosesc doar regulile structurale (rubrica, codul intern, derivarea coalei) — ca o eventuală greșeală a cititorului să fie vizibilă, nu ascunsă în ambele părți.
- **Catalog ↔ bază:** 3.399 rânduri CSV → 3.399 produse găsite după codul intern + 26 de produse-coală (Accesorii standard, BUC, 2,5 × preț/mp) = 3.425, exact câte sunt în bază, fără produse în plus; denumire, UM, rubrică, activ și prețul din versiunea activă „Bilka v10 — septembrie 2026” (3.425 prețuri) identice pe toate; cele 5 tabele de referință rând cu rând (13 + 118 + 22 + 86 + 25 = 264) identice. **Zero diferențe.**
- **Facturi ↔ bază:** 259 de rânduri din 21 de facturi (246 produse + 13 ambalaj); produsul găsit după cod furnizor + denumire (la `multiplicator = 2.5`, produsul-coală); preț așteptat = preț activ × cursul facturii, rotunjit la ban. **237 identice · 2 la 1 ban (coala, rotunjirea Bilka) · 7 diferite, toate pe factura 9002504593 (eroarea Bilka la accesoriile 8019 mat) · 0 negăsite** — exact raportul lui Claude chat. Rezultatul rând cu rând, cu codul intern, prețul din bază în EUR și lei, diferența și verdictul: `docs/verificari/facturi-bilka-2026-10-verificare-baza.csv`.
- Concluzie: baza de date reproduce CSV-urile la literă, iar prețurile din bază înmulțite cu cursul facturii dau prețul plătit — baza de achiziție pentru Etapa 2 e certă. Scriptul se reia la fiecare listă nouă, cu facturi proaspete. Testele existente: 56 verzi.

## 2026-10-27 — S7: fundația motorului de calcul (MOT) și etalonul ca teste

**Obiectiv:** structura motorului de calcul ca funcții pure, aritmetica zecimală cu rotunjirile din ETALON, încărcătorul ofertelor-model și câte un test pentru fiecare din cele 11 etaloane aprobate (E01–E11). Nicio regulă de preț încă — acestea vin la S8–S10.

**Rezultat:**
- `server/src/modules/mot/`: `zecimal.ts` (decimal.js 10.6.0, half-up, 2 / 3 / 4 zecimale, curs de achiziție BNR × 1,01, conversii EUR ↔ lei, desfacerea TVA), `tipuri.ts` (intrarea și ieșirea motorului, derivate din fișierele etalon v1.1, cu validare zod), `calcul.ts` (schelet: validare, curs de achiziție, cantități declarate, baza din catalog; prețurile „0.00”).
- Încărcătorul etalon (`server/tests/etalon/`): prețurile de bază și lățimile vin din CSV-urile Bilka (cod + denumire exactă, coala derivată), nu din blocul „asteptat”; rezultatul motorului se traduce în forma blocului „asteptat” și se compară cifră cu cifră, cu raport pe cale (așteptat | obținut). Toate cele 58 de coduri din etalon s-au găsit în catalog, prețurile și lățimile coincid; câmpurile v1.1 (`invelitoare`, `culoare`, `pret_fix`) sunt citite.
- Teste: `npm test` — **92 verzi** (56 existente + 24 rotunjiri / conversii + 12 încărcare etalon, printre care cursul de achiziție din „asteptat” se regăsește la toate cele 11). `npm run test:etalon` — **11 roșii, așteptat**, cu numărul diferențelor rămase: E01 128 · E02 126 · E03 65 · E04 128 · E05 127 · E06 29 · E07 138 · E08 181 · E09 126 · E10 18 · E11 144. `npm run test:toate` le rulează pe amândouă.
- ARH §13: intrarea S7 (prioritatea fișei și a etalonului peste §5, cu diferențele a–h, inclusiv decizia din 04.09.2026: ml → buc abandonat, accesoriile strict la bucată). Fără migrări, fără schimbări în catalog, prețuri sau conturi; serverele au rămas oprite.
- În commit intră și `docs/ETALON.md`, `docs/etalon/E01–E11.json` (v1.1) și `docs/FISA-OFERTARE.md` v1.1, scrise de Claude chat, neatinse.

**Următorul pas propus:** S8 — cantitățile: mp din panotaj (Σ lungime × bucăți × lățime totală, 3 zecimale), suprafață directă și combinată, ml din lungime × bucăți, șipca în ambele variante (Comandă / Calcul); primele diferențe din raportul etalon („intrari.*”) trebuie să dispară.

## 2026-10-27 — S8: cantitățile și structura ofertei în MOT

**Obiectiv:** S8 din PLAN v0.8 — cantitățile (învelitori, accesorii la lungimi, șipcă), comandabil, dripstop, UM normalizată, validarea intrărilor, pachetele și formularele Bilka. Nicio regulă de preț (S9–S10).

**Rezultat:**
- `server/src/modules/mot/cantitati.ts`: mp din panotaj (Σ lungime × bucăți × lățime, 3 zecimale half-up, o singură rotunjire), coli, suprafață directă și combinată, ml din poziții, șipca în ambele variante (Calcul: 11.000 ÷ 117,9 = 93,3 → 94; 0,70 m → 6; E06: 100 buc, 120,000 ml), comandabil cu motive, avertizarea dripstop (T18 / T35 / T45 sub 40 mp, pe câmpul `optiune`), UM normalizată. Lățimea tablei plane (1,25) o dă apelantul, din varianta din catalog.
- `server/src/modules/mot/pachete.ts`: cele trei reguli de împachetare, pluvialul per finisaj + culoare, secțiunile de sine stătătoare, formularele cu textul pentru agent; numele pachetelor derivate din catalog („P2 — Retro Plus 7016 mat”, cum s-a decis). `tipuri.ts`: validare zod cu intrări imposibile refuzate; `calcul.ts` leagă cantități → pachete.
- Etaloanele v1.2 (panotajul din E01 și în E02 / E04 / E05 / E07 / E08 / E09, `asteptat.comandabil`, `mp_invelitori`) se citesc; încărcătorul dă motorului grup / familie / opțiune din CSV.
- Teste: `npm test` — **127 verzi** (92 + 24 cantități + 11 pachete; încărcarea etalonului actualizată la v1.2). `npm run test:etalon` — 11 roșii, **numai diferențe de preț** (cantitățile, mp-ul învelitorilor, șipca, comandabil, pachetul fiecărei linii, pachetele și formularele din E11 coincid): E01 126 · E02 126 · E03 62 · E04 128 · E05 127 · E06 23 · E07 138 · E08 181 · E09 126 · E10 18 · E11 106.
- ARH §13: intrarea S8. În commit: PLAN v0.8, ETALON.md v1.1, etalon/E01–E11 v1.2 (Claude chat, neatinse). Fără migrări, fără schimbări în catalog, prețuri sau conturi; serverele oprite.

**Următorul pas propus:** S9 — cele trei straturi de preț (achiziția contului cu grupa, ținta în lei, prezentarea în cele trei moduri cu calculul invers la leu, restul de rotunjire și abaterea, garda) și ecranul tehnic „Calcul de probă”; numărătorile de mai sus trebuie să ajungă la zero pe E01, E04, E05, E08, E11 (fără preț fix, variantă, completare sau colaborator).

## 2026-10-27 — S9: cele trei straturi de preț în MOT și ecranul „Calcul de probă”

**Obiectiv:** S9 din PLAN v0.9 — achiziția contului cu grupa, ținta în lei, documentul în euro, prezentarea în cele trei moduri cu prețuri fixe, restul de rotunjire și abaterea, totalul în lei, garda, vânzările; plus ecranul tehnic „Calcul de probă” pe catalogul real.

**Rezultat:**
- Înainte de cod, regulile au fost verificate numeric pe toate etaloanele; au ieșit două precizări acceptate de Ionuț și scrise de Claude chat în ETALON R2 / R4 (rotunjirea o singură dată la achiziția în lei cu TVA; documentul în euro derivat din lei-ul fără TVA), plus corectarea E09 (adaosul păstrat ca procent cu 4 zecimale pe lanțul rotunjit: țintă 20.972,64).
- `server/src/modules/mot/preturi.ts` (achiziție, totaluri pe linie, țintă, document, total în lei, gardă, vânzări), `prezentare.ts` (trei moduri, prețuri fixe, repartizarea restului, abaterea), `etalon.ts` (maparea etalon → intrare, comună testelor și ecranului), `routes.ts` (`/api/mot`, doar Admin general), `calcul.ts` leagă tot lanțul.
- Ecranul `web/src/pages/CalculProba.tsx` (Zona tehnică → „Calcul de probă”): curs BNR manual, cont, grupă, mod de prezentare, țintă, produse căutate în catalogul activ cu cantități (panotaj sau mp direct, buc, ml), învelitoarea de care aparțin, RAL, preț fix, discount pe linie; „Încarcă etalonul E0x” umple formularul din fișier cu prețurile din bază; rezultatul pe loc (linii, totaluri, marjă, abatere, gardă, pachete, textul formularelor). Nimic nu se salvează.
- Teste: `npm test` — **168 verzi** (127 + 17 prețuri + 13 prezentare + 11 API; testul E01 prin API dă 17.000,00 lei când catalogul Bilka e în baza de test). `npm run test:etalon` — **8 la zero** (E01, E02, E04, E05, E06, E08, E09, E11); rămân E03 4 (vânzările colaboratorului) · E07 11 (zona B în factură) · E10 4 (lucrarea recalculată) — toate pe partea de S10.
- ARH §13: intrarea S9. În commit: PLAN v0.9, ETALON.md v1.2, etaloanele rescrise (Claude chat, neatinse). Fără migrări, fără schimbări în catalog, prețuri sau conturi. Serverele pornite la final (`pornire.cmd` / preview).

**Următorul pas propus:** S10 — vânzările colaboratorului (cap. 19), zona B în tabelul de facturare și suplimentul (cap. 9), lucrarea cu completări (cap. 2b), variantele și „preia prețuri din oferta …” (11.7, 11.11); E03, E07, E10 la zero.

## 2026-10-28 — S10: restul regulilor motorului — toate cele 11 oferte-model la zero

**Obiectiv:** S10 din PLAN v0.10 — vânzările colaboratorului (E03), zona B cu supliment și tabel de facturare (E07), completarea și lucrarea recalculată (E10), varianta cu adaosul păstrat (E01 → E09), „preia prețuri din oferta …” (fără etalon, test propriu).

**Rezultat:**
- `server/src/modules/mot/`: `zonaB.ts`, `lucrare.ts`, `varianta.ts`, `preluare.ts` noi; `preturi.ts` cu baza pe linie și rândul Administratorului la colaborator; `prezentare.ts` cu modul fără țintă (preluare) și discountul explicit pe prețurile fixe; `tipuri.ts` cu ținta `preluata`, `completareLa`, `motivCompletare`, `preluataDin`, `pretFix.preluat`, `vanzari.tabel`; `calcul.ts` leagă tot.
- Regula totalului în lei al facturii (oferta + liniile preluate în lei cu TVA) confirmată de Ionuț și notată în ARH §13.
- Teste: `npm test` — **182 verzi** (168 + 14 pentru cele cinci puncte: colaborator, zona B inclusiv linia cu „conține TVA”, gardă refuzată pe o ofertă obișnuită la 0, lucrarea E01 + E10, varianta E01 → E09 cifră cu cifră, preluarea din E01 cu jumătate din cantități + coamă mare, preluarea din E08 cu discount per linie, renunțarea la preluare). `npm run test:etalon` — **11 la zero**.
- ARH §13: intrarea S10. În commit: PLAN v0.10 (Claude chat, neatins). Fără migrări, fără schimbări în catalog, prețuri sau conturi; serverele au rămas pornite.

**Următorul pas propus:** S11 — toate etaloanele verzi sunt; rămâne rescrierea ARH §5 după FISA-OFERTARE v1.1 și ETALON (R1–R8 + deciziile S7–S10), trecerea §5 în ÎNGHEȚAT și eticheta `v0.2-motor`; de hotărât cu Ionuț dacă S11 include și verificarea manuală prin „Calcul de probă” înainte de Etapa 3.

## 2026-10-28 — S11: ARH §5 rescris și înghețat, eticheta `v0.2-motor`

**Obiectiv:** sesiune de documentare și înghețare, fără modificări în codul motorului: ARH §5 rescris după FISA-OFERTARE v1.1 și ETALON v1.3 (deciziile S7–S10), harta funcțiilor publice din `mot/` pentru Etapa 3, §5 → ÎNGHEȚAT, eticheta `v0.2-motor`.

**Rezultat:**
- ARH §5 (5.1–5.9): regulile scrise ca reguli, cu trimitere la capitolul din fișă care le decide și la exemplul etalon care le probează; ce a fost abandonat sau înlocuit (ml → buc, „+1 % la curs +1 % [de confirmat]”) a dispărut; harta motorului listează `calculeazaOferta`, `agregaLucrare`, `construiesteVarianta`, `preiaPreturi` / `renuntaLaPreluare`, `construiesteIntrare`, tipurile de intrare / ieșire, aritmetica comună și `/api/mot`.
- §5 ÎNGHEȚAT cu aceeași regulă ca §4.1 / §4.2 / §6. ARH §13: intrarea S11.
- Dovada, rulată în sesiune: `npm test` **182 verzi**, `npm run test:etalon` **11 la zero**.
- În commit: ETALON.md v1.3 și PLAN v0.11 (Claude chat, neatinse). Eticheta `v0.2-motor` pe commit-ul sesiunii. Serverele au rămas pornite.

**Următorul pas propus:** Etapa 3 — ofertarea și documentele (OFE + DOC): ecranul de ofertă apelează motorul prin harta din §5.9; preluarea automată a cursului BNR; testele manuale ale lui Ionuț încep acolo.

## 2026-10-28 — S12: modelul ofertei și lista de oferte

**Obiectiv:** S12 din PLAN v0.12 — migrarea 6 (clienți, oferte, învelitori, linii cu snapshot, zona B, versiuni, istoric, atașamente, cursuri, contor pe serie), numerotarea continuă pe serie, cursul BNR cu regula orei 13:00, clienții cu deduplicare după telefon, ecranul „Oferte” și „+ Ofertă nouă”, ARH §4.3 rescris.

**Rezultat:**
- Migrarea 6 `20261028090000_ofertare_clienti_curs`: SQL-ul generat cu baza-umbră, citit integral (doar CREATE TYPE / TABLE / INDEX și chei străine), aplicat, clientul Prisma regenerat cu serverele oprite. Test care verifică pe textul migrării că e aditivă.
- Server: `modules/curs/` (regula 13:00 pură, preluare BNR + rezervă + istoric, planificator, `/api/curs`), `modules/ofe/` (clienți cu telefon normalizat, numerotare atomică pe serie cu contor setabil, vizibilitate pe roluri, `/api/oferte`, `/api/clienti`). Setări noi în `.env.example`: `TVA_PCT`, `ADAOS_TINTA_IMPLICIT_PCT`.
- Web: zona „Ofertare” (`Ofertare.tsx`), paginile `Oferte`, `OfertaNoua`, `OfertaDetaliu` (antet + client; produsele „vin în S13”, prețurile „în S14”), `ClientFisa`, `CursBnr` în Zona tehnică, contorul seriei în Utilizatori (Admin general). Agentul / Colaboratorul / Administratorul intră direct pe „Oferte”.
- Teste: `npm test` — **208 verzi** (182 + 10 regula cursului, parsare, telefon + 16 API: numerotare cu 10 creări simultane, cursuri înghețate și cazul offline, deduplicare după telefon, vizibilitate pe toate rolurile, răspuns fără adaos / preț de bază la Agent, antet și client cu jurnal, fișa clientului, contorul seriei, cursul prin API, migrarea aditivă). `npm run test:etalon` — 11 la zero (neschimbat).
- ARH §4.3 rescris, §13 intrarea S12. În commit: PLAN v0.12 (Claude chat, neatins). Nimic din `mot/`, catalog, prețuri sau conturi nu s-a modificat. Serverele repornite la final.

**De verificat de Ionuț:** conectare cu un cont de Administrator / Agent → „Oferte” → „+ Ofertă nouă” (clientul se autocompletează după telefon); Zona tehnică → „Curs BNR” → „Preia și istoricul” (prima preluare umple tabelul; până atunci oferta nouă cere un curs).

**Următorul pas propus:** S13 — editorul ofertei, zona produselor (cap. 3–10): cascada învelitorii din catalog, cele trei moduri de cantitate, rubricile cu listele implicite, rezultatul motorului pe loc (mp, coli, pachete, formulare, comandabil), salvarea cu snapshot.

## 2026-10-28 — S13: editorul ofertei — zona produselor (reluat după pana de curent)

**Obiectiv:** S13 din PLAN v0.13 — cascada învelitorii din catalog, cele trei moduri de cantitate, rubricile în ordinea decisă cu listele implicite, accesoriile speciale, pluvialul, șipca, la lungimi, zona B, rezultatul motorului pe loc, salvarea automată cu snapshot, grupa, adresa lucrării pe ofertă (migrarea 7). Fără prețuri pe ecran.

**Pana de curent (~14:10):** fișierele scrise înainte erau întregi (compilau), migrarea 7 era aplicată; lipseau potrivirea a patru nume din lista de fixare (spray, corector, foliile — finisajul lor stă în „variantă”), apelurile API din web și toate ecranele. Reluat de acolo, fără a reface nimic.

**Rezultat:**
- Migrarea 7 (SQL citit integral: doar ADD COLUMN), catalogul pentru editor (`ofe/catalog.ts`), salvarea produselor cu snapshot pe server (`ofe/produse.ts`), mapperul ofertă → intrarea motorului (`ofe/intrareMot.ts`), rezultatul doar cu cantități și structură.
- Web: `pages/oferta/` — `Produse` (container cu salvare automată și indicator), `Invelitori`, `Rubrica` (standard și fixare, cu secțiuni pentru secundare și de sine stătătoare), `Speciale2ML`, `Pluvial`, `Sipca`, `Lungimi`, `ZonaB`, `Structura`; antetul primește adresa lucrării și localitatea.
- Corectura aprobată: capacul de coamă prin `categorie_oferta` (CSV-ul 01 corectat, în commit); Ionuț mută categoria celor 3 produse din Zona tehnică (Produse → Capac coamă lucios / mat / Grande Mat → categoria „Fixare și etanșare”).
- Teste: `npm test` — **219 verzi** (208 + 11: E01 prin API → 180,481 mp, 48 de coli, P1 cu 17 linii și Pluvial A, 2 formulare, snapshot cu preț de bază în bază dar nu în răspuns; a doua salvare fără dubluri; E06 → 100 buc, 120,000 ml; E11 → P1 / P2 / Pluvial A / Pluvial B și 4 formulare; cele 86 de rânduri din listele implicite rezolvate pentru cheile reale; cascada, căutarea, treptele, pluvialul, șipca fără prețuri; validări; drepturi; grupa și precizările; migrarea 7 aditivă). `npm run test:etalon` — 11 la zero.
- ARH §4.3 completat (adresa pe ofertă, mapperul 1:1, limitele motorului), §13 intrarea S13. În commit: PLAN v0.13 (Claude chat, neatins), CSV-ul 01 corectat. Nimic din `mot/`, catalog (din cod), prețuri sau conturi nu s-a modificat. Serverele repornite.

**De decis / de cerut ca MODIFICARE la nevoie (motorul e înghețat):** două învelitori cu același produs pe aceeași ofertă (culori diferite) nu se disting în motor; o singură rubrică de șipcă pe ofertă.

**De verificat de Ionuț:** o ofertă nouă → zona produselor: alege învelitoarea în cascadă, completează panotajul, listele implicite apar pe rubrici; totul se salvează singur; rezultatul de jos arată mp, coli, pachetele și formularele.

**Următorul pas propus:** S14 — prețurile în ofertă (cap. 11, 21): zona de țintă, modul de prezentare, prețurile fixe, garda, abaterea, totalurile, „Creează variantă”, „Preia prețuri din oferta…”, „Completare la…”, reîmprospătarea cursului, ecranul „Află preț”; testul de capăt E01 din ecran = etalon — prima verificare manuală a lui Ionuț.

## 2026-10-28 — S13b: MODIFICAREA M1 la motor (învelitori pe id, mai multe rubrici de șipcă) — `v0.2.1-motor`

**Obiectiv:** PLAN v0.14 S13b — cele două limite găsite la S13, rezolvate după regula ARH §8: întâi testul (ETALON v1.4: R9, E12, fișierele etalon în format v1.3, scrise de Claude chat), apoi codul. §5 rămâne ÎNGHEȚAT, cu M1 notată.

**Rezultat:**
- Pasul 1 (testul primul): încărcătorul etalon și cel al testelor pe formatul v1.3 — legătura prin id e singurul drum (linia învelitorii poartă și ea id-ul, fără căutare după cod). Baseline: 12 etaloane, toate roșii (motorul vechi nu știa id-urile și `sipci`).
- Pasul 2 (motorul, strict M1): învelitorile și rubricile de șipcă pe id, `sipci[]`, pachete de șipcă „Șipcă A — Oslo 7016 mat”, prima rubrică în primul formular, următoarele formular separat, validările legăturilor. **12 etaloane la zero** — E01–E11 cu cifrele neschimbate, E12 nou. Nimic altceva din motor nu s-a atins.
- Pasul 3 (baza, mapperul, editorul): migrarea 8 (indexul unic de pe șipcă → index simplu + coloana `ordine`; SQL citit integral, serverele oprite, nimic șters); oferta ține oricâte rubrici de șipcă; linia fiecărei învelitori e legată de ea prin id; editorul are „+ Adaugă rubrică șipcă” pentru fiecare model în plus, iar două învelitori cu același produs în culori diferite au fiecare secțiunile ei.
- Teste: `npm run test:etalon` — 12 la zero; `npm test` — **228 verzi** (219 + testele M1: motor și E12 prin API).
- ARH: §5.3 / 5.4 / 5.9 completate, §13 intrarea „MODIFICAREA M1”, paranteza din §4.3. În commit: PLAN v0.14, ETALON v1.4, cele 12 fișiere etalon (neatinse de Code). Eticheta `v0.2.1-motor`.

**De semnalat lui Claude chat (cosmetic, nu blochează):** în E01–E11 câmpul `format` începe tot cu „v1.1 (27.10.2026)” și descrie conversia v1.3 la coadă; E12 începe cu „v1.3”. Testul acceptă ambele.

**De verificat de Ionuț:** pe o ofertă „În lucru”: adaugă a doua învelitoare cu același produs în altă culoare, cu accesorii proprii → rezultatul arată P1 și P2; la Șipcă gard apasă „+ Adaugă rubrică șipcă” și completează al doilea model → „Șipcă A” și „Șipcă B”, textul formularelor spune că a doua merge pe formular separat.

**Următorul pas propus:** S14 — prețurile în ofertă (cap. 11, 21): zona de țintă, modul de prezentare, prețurile fixe, garda, abaterea, totalurile, „Creează variantă”, „Preia prețuri din oferta…”, „Completare la…”, reîmprospătarea cursului, ecranul „Află preț”; testul de capăt E01 din ecran = etalon — prima verificare manuală a lui Ionuț.

## 2026-10-28 — S14: prețurile în ofertă (zona de țintă, prezentarea, garda, varianta, preluarea, completarea, cursul, „Află preț”)

**Obiectiv:** PLAN v0.15 S14 — prețurile în ofertă prin API-ul real al ecranului, cu motorul neatins (apelat prin ARH §5.9); testul de capăt: ofertele-model construite din editor + prețuri dau exact cifrele etalon.

**Rezultat:**
- Migrarea 9 (doar tabelul `optiune_lista`), `npm run seed` idempotent din `docs/import/configurare/optiuni-liste.csv` (rulat pe baza de dezvoltare: 10 valori), README de instalare (migrări → seed → prima pornire; seed după restaurare), tabelul în export și în Zona tehnică → Referințe.
- Serverul: zona de prețuri cu normalizarea prețului fix, garda ca refuz 409 cu liniile vinovate, blocul `preturi` filtrat pe rol, varianta, preluarea și renunțarea, completarea, cursul, „prețuri vechi · recalculează”, „Află preț”.
- Ecranul: panoul „Prețuri” în pagina ofertei, „Creează variantă”, „Completare la această ofertă” (motiv din listă), versiunile cu „Fă-o curentă”, sursa clientului din listă, pagina „Află preț” lângă lista de oferte.
- Teste: `npm test` — **245 verzi**; `npm run test:etalon` — 12 la zero. Prin API: E01, E02, E04, E05, E08, E12 exact; E09 ca variantă; E10 ca completare cu lucrarea agregată; garda; filtrarea pe rol; preluarea; cursul; „Află preț”; listele.
- ARH §4.3 (Completări S14), §13; în commit PLAN v0.15 și etaloanele cu câmpul `format` aranjat (neatinse de Code).

**De semnalat:** legarea ulterioară a unei oferte existente ca completare (cap. 2b, „sau ulterior”) nu e făcută — se poate adăuga la S15, odată cu statusurile.

**De verificat de Ionuț (nu a existat cont de test în sesiune):** pe o ofertă cu produse: scrie totalul discutat (ex. 17.000) → totalurile și prețurile pe linii se refac pe loc; pune un preț fix pe țiglă („achiziție + 5 %”); încearcă o țintă sub achiziție → mesaj cu liniile colorate, valoarea revine; schimbă modul pe „listă + discount general” cu 25 %; „Creează variantă” și schimbă modelul; „Completare la această ofertă”; „Află preț” cu „clasic mat”.

**Următorul pas propus:** S15 — statusurile, istoricul, montatorul și trecerea în comandă (minim): cele 8 statusuri cu regula de ordine, „Acceptată” face varianta curentă, istoricul de la „Transmisă”, notițe și atașamente, montatori cu autocompletare, recomandarea, „Comandat” îngheață produsele și salvează rezultatul motorului + rândul de comandă minim.

## 2026-10-29 — S14b: MODIFICAREA M2 la motor (formularele Bilka) + repararea preluării cursului BNR — `v0.2.2-motor`

**Obiectiv:** PLAN v0.17 S14b — R10 (șase locuri de pluvial pe formular, o variantă de șipcă pe formular, lungimile fără formulare în plus), după regula §8: întâi testul, apoi codul; plus cauza reală a cursului BNR nepreluat.

**Rezultat:**
- Testul primul: etalonul cu fișierele v1.5 — 11 din 12 roșii pe `formulare_bilka`. Apoi `pachete.ts`, strict pasul formularelor; pachetele neschimbate. **12 etaloane la zero**: familia E01 1 formular, E11 2, E12 2, E06 / E10 1 formular fără învelitoare.
- `sistem` în contractul de intrare și în snapshot: migrarea 10 (coloana + UPDATE din catalog pentru liniile existente, nimic șters). Piesele comune „125 / 90 și 150 / 100” urmează grupul finisajului și culorii lor; singure, locul 125/90 — scris în ARH §5.4 ca regulă.
- **Cursul BNR — ce am găsit:** de pe server, `https://www.bnr.ro/nbrfxrates.xml` răspunde cu 200, dar cu **pagina HTML a BNR** (302 pe pagina principală pentru identitatea noastră; „Request Rejected” pentru cereri care imită un browser) — la fel fișierele anuale. Site-ul BNR refuză cererile automate; nu e internetul, firewall-ul sau un certificat. În codul nostru: (1) HTML-ul trecea prin parserul XML cu 0 cursuri și nu era eșec → rezerva nu pornea niciodată; (2) parserul rezervei lua **USD 4,8088** în loc de EUR 5,3495 (pagina are „EUR” într-un meniu înaintea valorii dolarului). Reparat: răspuns care nu e XML = eșec cu mesaj → rezerva cursbnr.ro, parser strict pe rândul EUR; pagina „Curs BNR” arată ultima încercare (când, sursa, reușit / eșuat, mesajul); manualul rămâne plasa de siguranță. Ordinea rămâne BNR întâi — când BNR redeschide XML-ul, revenim singuri la sursa oficială. Fișierele de diagnostic au fost șterse; concluzia e aici.
- Ecranul: rezultatul arată lista formularelor cu conținutul fiecăruia.
- Teste: `npm test` — **257 verzi**; `npm run test:etalon` — 12 la zero. ARH §5.4 rescris pe R10, §13 „MODIFICAREA M2”; în commit FISA-OFERTARE v1.2, ETALON v1.5, PLAN v0.17, etaloanele.

**De verificat de Ionuț:** Zona tehnică → Curs BNR → „Preia acum”: trebuie să apară „Preluate 1 cursuri (cursbnr.ro)” și, la „Ultima încercare”, mesajul că BNR n-a răspuns cu XML; pe o ofertă cu pluvial și o singură învelitoare, rezultatul spune „Se va genera 1 formular”.

**Următorul pas propus:** S15 — statusurile, istoricul, montatorul și trecerea în comandă (minim); odată cu statusurile, legarea ulterioară a unei oferte existente ca completare (cap. 2b).

## 2026-10-29 — S15: statusuri, istoric, montator, trecerea în comandă (minim) + lucrările de ecran

**Obiectiv:** PLAN v0.18 S15 — cele 8 statusuri cu istoric de la „Transmisă”, montatorul / recomandarea, notițe și atașamente, „Comandat” cu rezultatul motorului salvat și rândul de comandă minim, legarea ulterioară ca completare, meniul ⋯ din listă, lucrările de ecran cerute la verificarea E01. Motorul neatins.

**Rezultat:**
- Migrarea 11 (aditivă, nimic șters): avans, montator / recomandare și comision pe ofertă, rezultatul motorului salvat, tabelele montator, comanda (rândul minim), oferta_notita.
- Statusurile: orice ordine, cu revenire, cu istoric; doar „Comandat” ireversibil; „Avans luat” cere suma (0 permis); „Acceptată” face varianta curentă; alt agent primește 403.
- Istoricul: nimic cât e „În lucru”; de la „Transmisă” orice modificare (status, antet, client, produse, cantități, prețuri, sume, montator, legare) cu cine, când, înainte / după și mențiunile scrise sus pe pagină; intervențiile Administratorului cu numele lui; asteriscul roșu la sumele modificate, cu „Vezi istoric”.
- „Comandat”: blocat cât o învelitoare e în mp direct (cu motivele), îngheață antetul, clientul, produsele, cantitățile și prețurile; salvează rezultatul complet al motorului (de atunci se citește de acolo); creează rândul de comandă cu rezumatul după cap. 16 („Iberic 3005 mat 0,50 — 180.481 mp + T8 3005 mat 0,50 — 6.000 mp; sistem pluvial 3005 colorat (lucios); accesorii standard + …”), totalul, avansul și restul; avansul, montatorul, notițele și atașamentele rămân editabile.
- Montatori: lista fiecărui agent (nume și telefon obligatorii), văzută de el și de toți Administratorii, autocompletare pe ofertă, adăugare pe loc; comisionul ca sumă fixă cu istoric; nimic pe documente.
- Notițe (se adaugă, nu se rescriu) și atașamente (în folderul de date, cu nume, mărime, cine, când, descărcabile).
- Legarea ulterioară ca completare, din orice ofertă și după comandă, cu motivul; lucrarea agregată (E01 + E10 prin API). Copierea ofertei (număr nou, aceleași produse și prețuri, clientul schimbabil).
- Lista: totalul cu TVA și învelitoarea pe fiecare rând, eticheta „Avans luat” cu suma, meniul ⋯ funcțional; „PDF ▾” explică „vine în S16”.
- Ecran: săgețile ↑ ↓ și Enter între căsuțele de cantitate și rândurile de panotaj (Tab rămâne), zona produselor comprimată, niciun buton gri fără explicație, mesaj clar la „Ofertă nouă” fără curs.
- Teste: `npm test` — **266 verzi**; etalon — 12 la zero. ARH §4.3 (Completări S15), §13; în commit PLAN v0.18.

**De verificat de Ionuț:** pe o ofertă cu produse: pune „Transmisă” cu o mențiune → apare istoricul; schimbă o cantitate → intrarea cu înainte / după; „Avans luat” cere suma; „Comandat” pe o ofertă cu mp direct → mesajul cu motivele; pe una panotată → oferta devine doar citire, cu rezumatul comenzii; în listă, meniul ⋯ și avansul pe rând; în zona produselor, săgețile ↑ ↓ între cantități.

**Următorul pas propus:** S16 — documentele (cap. 13): PDF-ul de ofertă, rezumatul, oferta detaliată, tabelul de facturare, din rezultatul motorului (sau din cel salvat la „Comandat”), cu machetele din `docs/design/`; istoricul documentelor transmise.

## 2026-10-29 — S16: documentele PDF (ofertă, rezumat, detaliată, tabel de facturare, anexa „Supliment la ofertă”)

**Obiectiv:** PLAN v0.19 S16 — cele patru documente + anexa, după machetele aprobate și cap. 13, generate pe server din rezultatul motorului (sau din cel salvat la „Comandat”), păstrate ca documente ale ofertei, cu „Marchează ca transmis” în istoric. Motorul neatins; formularul Bilka rămâne S16b.

**Rezultat:**
- Motorul de PDF: Chrome-ul lui puppeteer (25.16.0, pinned), descărcat o dată la instalare; pe Windows fără descărcare, Edge-ul din sistem ca rezervă. Fonturile vin din proiect (Arimo, OFL, în `server/fonturi`), încorporate în șabloane — randare identică pe orice aparat, diacriticele nu depind de sistem.
- Migrarea 12 (aditivă): tabelul documentelor (tip, variantă, fișier, mărime, pagini, cine / când, transmis / canal). Fișierele în folderul de date al ofertei.
- Cele patru documente și anexa, după machete: antetul cu sigle, firma, agentul, clientul, SERIE-NR / DATA, fără valabilitate; benzile pe rubrică + cheie de culoare cu subtotal; coloanele după modul de prezentare; totalurile cu „Total în lei” (R6); subsolul cu garanțiile compuse din tabelul de garanții și „Curs EURO”; zona B doar în anexă, pe pagină nouă numerotată în continuare; detaliata cu panotaj și „Primit”; rezumatul pe blocuri; tabelul de facturare intern în lei cu liniile preluate și totalul din motor (E07: 19.238,50). Fără coduri, fără semnătură, fără ștampilă.
- Ecran: panoul „Documente” pe ofertă (generare, listă, descărcare, „Marchează ca transmis”), „PDF ▾” funcțional pe listă și pe ofertă.
- README și ARH §9: pasul `npx puppeteer browsers install chrome` la instalare și bibliotecile de sistem ale serverului Linux pentru Faza 3 (doar scrise).
- Teste: `npm test` — **277 verzi**; etalon — 12 la zero. Documentele verificate pe textul extras din PDF (totaluri, pagini, „Pagina x din y”, lipsa codurilor, anexa, rezultatul salvat, permisiunile).

**De verificat de Ionuț:** pe o ofertă cu produse, „PDF ▾” → Ofertă: se deschide PDF-ul (sigla firmei dacă e încărcată, benzile, totalurile, garanțiile în subsol); Rezumat; Ofertă detaliată (panotajul și căsuțele „Primit”); Tabel de facturare; pe o ofertă cu zona B, anexa pe ultima pagină; în panoul „Documente”, „WhatsApp” la un document → intrarea în istoric. Sigla furnizorului apare când există `docs/design/sigle/bilka.png` (sau .jpg).

**Următorul pas propus:** S16b — formularul de comandă Bilka (XLSM completat din pachetele și formularele motorului, cu macro-urile păstrate), după analiza hărții celulelor.

## 2026-10-29 — S16b: formularul de comandă Bilka (XLSM completat per formular, macro-urile păstrate)

**Obiectiv:** PLAN v0.20 S16b — un fișier .xlsm completat per formular (R10), din șablonul firmei, cu macro-urile Bilka intacte; harta celulelor derivată din șablon; produsele fără loc în avertizări; generarea de la „De comandat” și la „Comandat”; fișierele ca documente ale ofertei. Motorul neatins.

**Rezultat:**
- Pasul 0 (analiză): harta completă a șablonului v10 în `docs/FORMULAR-BILKA-HARTA.md` — celulele antetului, cele 28 de sloturi ale fiecărei învelitori și ale șipcii, rândurile de tinichigerie / auxiliare cu listele lor derulante, blocurile de pluvial (codul = numele definit al celulei de preț), foaia accesoriilor la lungimi, listele de finisaje / grosimi / culori / modele. Concluzia care a schimbat planul: formularul lucrează cu **nume SAP prescurtate**, nu cu codurile noastre, și regula nume → cod stă doar în VBA; potrivirea liberă a numelor nu e sigură → **tabela de corespondență** (aprobată de Ionuț).
- Migrarea 13 (aditivă): tipul de document „formular Bilka”, șablonul pe firmă (fișier, versiune, când, cine), numărul formularului și avertizările pe document, câmpul „montaj” pe învelitoare, tabela de corespondență.
- Scrierea arhivei fără bibliotecă: doar valorile celulelor de intrare și `fullCalcOnLoad`; tot restul, inclusiv `vbaProject.bin`, identic octet cu octet (hash în teste).
- Harta derivată din șablonul încărcat la fiecare generare; un șablon fără numele așteptate oprește generarea cu mesaj clar. Pluvialul după cod (138 / 138), specialele după treaptă, restul prin tabela de corespondență verificată pe listele șablonului.
- Conținutul per formular din pachetele și formularele motorului (la „Comandat” din rezultatul salvat); antetul cu SERIE-NR, localitatea lucrării și telefonul clientului; „Mesaj pt producție” rămâne al agentului.
- Șablonul per firmă: Zona tehnică → Firme → „Șablon formular Bilka” (.xlsm, verificat, versiunea din numele fișierului și data modificării, jurnal). Firma fără șablon → mesaj clar.
- Tabla cutată: câmpul „Montaj” (acoperiș / perete) pe învelitoare, dus în formular ca „T xx A / P”.
- Ecran: „Formulare Bilka (n)” pe ofertă de la „De comandat”, „Formulare Bilka” în meniul ⋯ al listei, panoul „Documente” cu formularele F1, F2… și avertizările, descărcare .xlsm; Referințe → „Formular Bilka” (tabela de corespondență).
- Teste: `npm test` — **284 verzi**; etalon — 12 la zero. Formularele verificate pe XML-ul citit din arhiva rezultată: E01, E11, E12, E03 (cu montaj), produs fără loc, „Comandat”, firmă fără șablon, permisiuni, fișier străin refuzat.

**De verificat de Ionuț (în Excel, fără trimitere reală):** Zona tehnică → Firme → încarcă șablonul (v10 din `docs/Liste` pentru Roofshop; `FORMULAR_PROROOF_COMP.XLSM` pentru Proroof); pe o ofertă „De comandat”, „Formulare Bilka (n)” → panoul „Documente” → descarcă `SERIE-NR-F1.xlsm` → deschide în Excel (acceptă macro-urile; recalculează singur): învelitoarea, lungimile, rândurile de accesorii, pluvialul cu culoarea blocului, șipca, foaia de accesorii speciale; apoi validarea codurilor cu macro-ul Bilka, **fără** trimiterea comenzii. Avertizările („Nu au loc în formularul Bilka: …”) apar pe ecran și pe document.

**De controlat în Referințe → „Formular Bilka” — cele 46 de rânduri „de verificat”** (hotărâte de Code, nu de Bilka): tabla cutată T 8 P / T 8 P VENTILAT / T 12 / T 18 / T 35 / T 45 (litera A / P din „Montaj”; TDT18 / 35 / 45 cu membrană dripstop); TPLAN cu cuvântul BUC → „TABLA PLANA 2.00*1.25” (tabla plană ca accesoriu); AOZ12 / AOZ20 → „OPRITOR ZAPADA 1.25 ML” / „2 ML” (lățimea 208 lipsește din numele Bilka); ACI31 / ACI41 → „COAMA UNG. INDUSTRIALA …”; ACL25 / 31 / 41 exterior / interior → „COLTAR EXT. / INT. INDUSTRIAL …”; ASTR2 / ASTR3 → „BORD. STREASINA RETRO …”; ABPO3 → „BORD. PER. ORIZ. RETRO 312MM”; ABPL2 → „BORD. PER. LATERAL RETRO 250MM”; ARPR3 convex / concav → „RUP. PANTA CONV. / CONC. RETRO 312MM”; AES60 / AES80 → „ELEMENT MIC / MARE SUPRAP. RETRO …”; APCOZ → „PIESA CONEC. OPR. ZAPADA RETRO”; AXSPRMAT400 → „SPRAY RETUS” (formularul alege lucios / mat după finisajul învelitorii); numele cu culoarea în ele, „{RAL}” = culoarea liniei: AXPIESTRUNI, BANDAAER501, BANDABCO531 / 523, BANDABIC075 / 100 / 150 / 300, BANDAFUM529, AXCOSVEN UNI / CLS / BLC / IBE / GOT / ROM / PLT (formularul are doar câteva culori pe fiecare; alta → avertizare).

**Fără loc în formular (avertizare, de completat manual în Excel):** pluvialul Aluzinc (37 de coduri), holțșuruburile zincate pe un formular cu învelitoare colorată, corectorul colorat, banda de etanșare expandabilă, a doua învelitoare secundară, peste 28 de lungimi sau 35 de rânduri la lungimi.

**Următorul pas propus:** după verificarea lui Ionuț în Excel: corecturile din Referințe (nu în cod); eventual MODIFICAREA M3 la motor (locurile de pluvial structurate pe formular); apoi Etapa 4 / 5 după PLAN.

## 2026-10-29 — S17a: pregătirea înghețării Etapei 3 (M3, exportul, lista de acceptare)

**Obiectiv:** PLAN v0.23 S17a — MODIFICAREA M3 la motor (conținutul structurat al formularelor), exportul cu toate tabelele noi și exportul de firmă pentru Administratori, rândurile „Code (S17)” din lista de acceptare; fără etichetă (vine la S17b, după verificările lui Ionuț).

**Rezultat:**
- **M3**, după §8: întâi testul pe structură (`mot-m3.test.ts`, 7 cazuri), apoi codul — fiecare formular Bilka poartă acum învelitorile, liniile, locurile de pluvial cu liniile lor, blocul de șipcă și foaia de lungimi, pe id-uri; textul rămâne pentru agent, etaloanele neschimbate. Generatorul formularului citește structura; împărțirea după text a rămas doar ca rezervă pentru rezultatele salvate la „Comandat” înainte de M3 (cu avertizare). Găsit cu ocazia asta și reparat în M3: linia unei șipci comandate pe lungimi era numărată la „accesorii la lungimi” în textul formularului.
- **G6 reparat** (cum ai hotărât): un nume din tabela de corespondență care lipsește din șablonul încărcat oprește generarea cu mesaj — numele lipsă și unde se corectează (Referințe → „Formular Bilka” sau șablonul potrivit în Zona tehnică → Firme); niciun fișier nu se creează. „Nu au loc în formularul Bilka” rămâne doar pentru produsele care prin natura lor n-au loc. Test pentru amândouă.
- **Exportul, formatul 2**: clienții, cursurile, contoarele, montatorii, ofertele cu toți copiii, documentele și comenzile intră în „descarcă tot” și în restaurare (legăturile ofertei către ea însăși în doi pași). Testul export → bază goală → restaurare → comparație acoperă toate tabelele noi, pe două firme.
- **Exportul de firmă** pentru Administratori: Zona tehnică → Export → „Descarcă datele firmei (ZIP)” — doar firma lor, fără parole, fără propunerile de import și jurnalul de autentificare, din fișiere doar ale firmei; restaurarea îl refuză (e copie de siguranță a firmei, nu a softului).
- **Lista de acceptare**: 31 de rânduri „Code (S17)” completate în coloana Status (✔ cu testul sau citirea care le acoperă); rândurile „Ionuț” neatinse; H6 rămâne pentru S17b. Nimic nu a picat în afară de G6, reparat în sesiune.
- Testul nou `migrari-aditive.test.ts` (H1): SQL-ul migrărilor 6–13 fără instrucțiuni distructive; seed-ul idempotent.
- Teste: `npm test` — **297 verzi**; etalon — 12 la zero.

**De verificat de Ionuț (rândurile lui din lista de acceptare):** G3 (formularul în Excel, celulă cu celulă, validarea codurilor fără trimitere), G6 (cele 46 de corespondențe în Referințe), H5 (3–5 oferte reale), documentele (F1–F4), restul rândurilor „Ionuț”. Dacă un nume din tabelă nu se potrivește cu formularul, generarea spune acum exact ce lipsește.

**Următorul pas propus:** S17b — remedierile găsite de Ionuț (ca cereri BUG), ARH §4.3 → ÎNGHEȚAT, eticheta `v0.3-ofertare` (și eticheta motorului pentru M3).

## 2026-11-03 — S17b: bugurile din verificarea lui Ionuț și foaia de import a formularului Bilka

**Obiectiv:** PLAN v0.25 S17b — lămurirea foii „Portal” (formule sau VBA), BUG-1…4 din `docs/CERERI-BUG-S17B.md`, textul butonului „Formulare Bilka”. Motorul neatins.

**Rezultat:**
- **Lămurirea VBA (doar citire, programul în folderul temporar; codul Bilka nu intră în depozit):** foaia „Portal” se umple din **cod VBA la salvare** (`Workbook_BeforeSave` → `ExportToPortal`: golește foaia și o rescrie din celulele formularului, un rând per produs cu codul de ierarhie compus de macro și perechile lungime / bucăți), nu din formule. Evenimente care rulează singure: la deschidere (bara de butoane, FORMULAR COMANDA activată), la salvare (Portal), la schimbarea **modelului de mână** în E23 (macro-ul rescrie numele accesoriilor pe coloana C după model și golește câteva rânduri), la modificarea foii Preturi (cache-ul prețurilor). Macro-urile cu nume: „Get Date SAP” (datele clientului din SAP), „Save Oferta / Comanda SAP” (trimit în SAP **direct din celule**, prin clasificare; nu citesc Portal), LogSap e doar foaia-jurnal; **nu există un macro „validare coduri”**. Prețul pe mp (R23) e o funcție VBA care compune codul de ierarhie din modelul scurt + finisaj + grosime și îl caută în ListaPret, după ce verifică combinația cu culoarea în COMBCUL; modelul scurt vine din AUX!B23 = model + **modul** + membrană. **Concluzie:** fișierul nostru e complet pentru butonul SAP din fișier (celulele se recalculează la deschidere cu macro-urile active), dar foaia Portal e la zi doar după o salvare din Excel → regula „deschide, verifică, salvează, trimite” (pe buton și mai jos). **Propunere, neconstruită:** la generare golim rândurile de date din Portal (ca un fișier trimis fără salvare să nu poarte comanda veche din șablon); S17c verifică prin automatizarea Excel ce ajunge în Portal după salvare. Detaliile în ARH §13.
- **BUG-2** — cauza era la noi (b): celula **modulului** (O22 / O35) rămânea goală la învelitorile plate și la tabla cutată (modele fără listă de modul în șablon), iar macro-ul Bilka nu formează cheia modelului fără modul → fără preț și fără clasificare SAP, nici la alegerea manuală (în șablonul gol O22 păstra „35 cm” de la modelul dinainte, de aceea acolo mergea). Listele de prețuri nu erau cauza: șablonul din 20.10 (acum la ambele firme) și copia „de zi” sunt identice pe ListaPret, COMBCUL și VBA; v10 din `docs/Liste` diferă pe ListaPret, dar are și el codul Retro Plus lucios 0,50. Reparat: modulul implicit al șablonului („35 cm”, cel mai mic din listele lui) scris când modelul n-are listă sau modulul catalogului lipsește din ea; test pe lanțul formulei prețului (R23 → `_FC_MODEL` → AUX1!E1 → AUX!B23 → E23 și O22) și pe valoare (Retro Plus, T 8 P, T 35 A). Pagina Firme arăta deja fișierul, data modificării, când și cine l-a încărcat. **Prețul real îl confirmă doar Excel — S17c.**
- **BUG-1** — tabela de corespondență are a treia cheie, **numele familiei**: „Corector colorat pentru acoperiș → CORECTOR” (rândul „SPRAY RETUS”, lista SPRAY RETUS / CORECTOR), ambele rânduri din catalog pe același rând, fără avertizare; spray + corector pe aceeași ofertă → al doilea la „Nu au loc în formularul Bilka … același rând în formular” (regula „pe alt formular” = **M4**, la S17d). De clarificat cu Bilka (d): macro-ul de export dă spray-ului și corectorului același cod (`AXSPR…000`).
- **BUG-3** — tabelul listelor implicite adus la CSV-ul din 30.10 prin import de referință (86 → 81: zincatele inactive, rândul Retro Panel nou, nimic șters); în cod: rândurile generale („toate învelitorile”) + rândurile categoriei învelitorii, editorul trimite categoria și la Fixare (secundarele cu categoria lor); teste pe 81, Retro Panel → `SURLINOX000` primul la plate, fără zincate, ordinea 35 / 20 / 55 / 70 / 19 / 35.
- **BUG-4** — răspunsul 400 spune **câmpul și motivul**, în română („Client · Telefon: conține litere”), și întoarce lista câmpurilor; ecranul arată motivul **sub câmp** (clientul la „Ofertă nouă” și pe ofertă, antetul, suma avansului, montatorul, discounturile și ținta la prețuri), restul formularelor mesajul compus. Verificat prin test pe API și prin compilarea ecranului; afișarea la câmp nu a fost văzută în browser (autentificarea de probă n-a fost permisă în sesiune) — **de verificat de Ionuț**.
- Butonul „Formulare Bilka”, panoul Documente și meniul listei: „Deschide fișierul în Excel, verifică-l și salvează-l înainte de a-l trimite”.
- Teste: `npm test` — **301 verzi** (297 + testele BUG-1…4); etalon — 12 la zero. Reparat pe drum: folderul de date al testelor (`data-test`) se golește la pornirea testelor, ca baza — se adunase la 485 MB și exportul „descarcă tot” din teste depășea limita de descărcare. În commit: PLAN v0.25, FISA-OFERTARE v1.3, CSV-ul listelor, CERERI-BUG-S17B (coloana Status), șablonul „de zi” din `docs/verificari/`, ARH §13.

**Pașii pentru agent (formularul de comandă Bilka):**
1. Pe oferta „De comandat”: „Formulare Bilka (n)” → panoul „Documente” → descarcă `SERIE-NR-F1.xlsm` (și F2… dacă sunt mai multe).
2. Deschide fișierul în Excel. Dacă apare bara galbenă „Activează conținutul / Enable content”, apas-o: fără macro-uri nu se calculează nici prețurile, nici foaia de import.
3. Verifică FORMULAR COMANDA: învelitoarea (tip, model, modul, finisaj, culoare, grosime), lungimile × coli, rândurile de accesorii și cantitățile, culoarea și cantitățile pluvialului pe foaia lui, șipca, foaia de accesorii speciale. Completează de mână ce scrie la „Nu au loc în formularul Bilka” în panoul Documente. **Nu schimba modelul din E23 de mână** — macro-ul Bilka rescrie atunci numele accesoriilor pe coloana C și pierzi rândurile puse de soft; dacă trebuie alt model, corectează oferta în soft și generează din nou.
4. Salvează (Ctrl+S) și închide: la salvare macro-ul Bilka umple foaia „Portal” din celule. Un fișier nesalvat în Excel are foaia Portal cu conținutul vechi din șablon.
5. Atașează fișierul salvat la e-mailul către Bilka. Nu apăsa „Save Comanda SAP” (trimite comanda direct în SAP).

**Următorul pas propus:** S17c — Excel ca arbitru, pe toate produsele (plan separat, aprobat separat): buclă în fundal pe calculatorul lui Ionuț, formular generat → deschis în Excel → recalculat → prețul pe rând și foaia Portal comparate cu catalogul; raport în `docs/verificari/formular-bilka-raport.md`. Apoi S17d: M4 (spray + corector pe formulare separate), golirea rândurilor din Portal la generare, ARH §4.3 → ÎNGHEȚAT, eticheta `v0.3-ofertare`.

## 2026-11-03 — S17c: Excel ca arbitru — scriptul și proba pe trei formulare

**Obiectiv:** PLAN v0.26 S17c — bucla „ofertă de test → formular → Excel (deschis, salvat) → Portal și prețuri → comparație cu catalogul”, ca script reluabil în fundal, cu raport pe patru categorii; întâi confirmarea că macro-urile automate nu ies pe rețea, apoi proba pe trei formulare, apoi bucla completă la ora dată de Ionuț. Motorul neatins.

**Rezultat:**
- **Confirmat în VBA** (codul extras în S17b, în afara depozitului): la deschidere rulează doar bara de butoane și activarea foii; la salvare doar rescrierea foii „Portal” din celule și funcțiile de calcul; evenimentele de foaie lucrează doar pe celule. Singurele apeluri în afara registrului sunt conectările SAP din „Get Date SAP” / „Save Oferta / Comanda SAP”, pornite numai din butoane. Nicio îndoială; concluzia stă și în raport.
- **`npm run verifica:formular`** (README): schema de test cu firmă, agent și catalog proprii; șablonul din folderul de date; planul pe chei de culoare cu loturi care încap pe formular și trecerea a doua pentru produsele de la avertizări; Excel invizibil cu macro-urile active doar pe instanța lui, deschidere, recalcul, **salvare**, citire, închidere cu limită de timp; comparația pe cod / cantitate / lungimi / cheie / preț; starea în `formular-bilka-stare.json`, raportul rescris din stare, reluabil; `--proba`, `--de-la-zero` (șablon nou), `--sablon`, `--toate-culorile`, `--limita`.
- **Găsit la probă și ocolit:** `CalculateFullRebuild` evaluează funcțiile VBA înaintea precedentelor și `pretts()` scoate un `MsgBox` („INTRODUCETI CURSUL VALUTAR”) care blochează instanța (T 35 a stat 90 s). Scriptul lasă Excel să calculeze la deschidere (fișierul are `fullCalcOnLoad`) și folosește `Calculate`; un formular durează acum ≈ 11 s (E01, cu pluvial: ≈ 50 s).
- **Proba (E01; Retro Plus Double Line lucios 0,50; T 35 acoperiș și perete):** 33 de produse corecte (cod în Portal, cantitate, lungimi, preț = catalog), printre care **BUG-2 confirmat în Excel**: REPROLUC050 → prețul 7,78 apare, modelul scurt „RETROPLUS DLINE”, Portal cu codul, 9,539 mp, 4,2 × 3 și 2,5 × 2. T 35: codul TCT35LUC050, modelul „T 35 A”, prețul 6,68. **(d) de clarificat cu Bilka:** spray-ul de retuș ajunge în Portal sub `AXSPRMAT000` (catalog `AXSPRMAT400`, preț egal 4,50); „SET COS FUM ( 4 PIESE )” ajunge în Portal **fără cod de ierarhie** — macro-ul Bilka n-are regulă pentru acest nume. **(c):** cele două coame industriale (312 și 417 mm) cer același rând al formularului. Nimic în (a) sau (b). Raportul probei: `docs/verificari/formular-bilka-proba.md`.
- Teste: neschimbate (scriptul nu e test vitest); `npm test` nu se rulează în același timp cu scriptul.

**De la Ionuț:** ora la care pot porni bucla completă (≈ 400 de oferte; estimat 1,5–2 ore, în fundal; Excel nu trebuie folosit în acel timp — orice dialog al unui macro blochează doar instanța scriptului, care e oprită după limita de timp, dar fiecare oprire costă 90 s).

**Următorul pas propus:** bucla completă, apoi raportul citit și S17d: BUG-urile noi din (b) în `CERERI-BUG-S17B.md`, numele propuse din (a) în Referințe, lista (c), întrebările (d) pentru Bilka; M4 (spray + corector pe formulare separate), golirea rândurilor din Portal la generare; ARH §4.3 → ÎNGHEȚAT, eticheta `v0.3-ofertare`.

## 2026-11-04 — S17c (continuare): bucla completă cu Excel ca arbitru

**Obiectiv:** bucla completă pe toate produsele active, în fundal (aprobată de Ionuț pe 03.11, 16:00: Excel închis până la final); raportul final cu rezumatul pe categorii și excepțiile; BUG-urile noi numerotate; ARH §13, JURNAL, PLAN; commit.

**Rezultat:**
- **938 de oferte de test, 4330 de verificări de produs** (fiecare produs activ, cu prima culoare a cheii; învelitorile pe variantă de profil și montaj, șipcile pe profil × capăt): **3612 corecte**, (a) 4, **(b) 0**, (c) 82, (d) 632, erori 0. Raportul: `docs/verificari/formular-bilka-raport.md` (rescris de script din stare; concluziile scrise de mână în `formular-bilka-concluzii.md`, pe care scriptul le include).
- **Reluări pe drum** (toate din stare, nu de la zero): (1) cele 106 oferte de șipcă erau refuzate de motor — scriptul trimitea pozițiile pe rubrica de șipcă, nu pe linie; (2) 224 de învelitori cu „nu apare în Portal” reluate cu diagnostic (celulele scrise + modelul compus de șablon) — toate completate corect, prețul 0 vine din tabelele șablonului; (3) trecerea a doua regrupată pe cheie de culoare, în loturi fără conflict de rând — rândul cerut se citește acum din segmentul produsului din avertizare (la început se lua primul segment), iar loturile cu listă de mărimi pe un rând (profil U, borduri Retro, calote, dolii Retro) s-au rezolvat strat cu strat, până la zero conflicte; (4) peste noapte calculatorul a intrat în repaus de câteva ori și sesiunea agentului a expirat → 139 de oferte „Autentificare necesară”; scriptul se re-autentifică singur și ține calculatorul treaz; (5) șipcile Berna / Haga / Sofia erau planificate de script fără tipul de capăt (fișa: profil × capăt, 8 modele) → reverificate pe ambele capete: 130 corecte, 36 la (d).
- **Niciun BUG nou în cod** (`CERERI-BUG-S17B.md` rămâne la BUG-1…4). Ce părea (b) avea cauze în script, în șablonul Bilka sau în catalog (produse fără cod Bilka).
- **(a)** 4 rânduri de Referințe: bandă etanșare expandabilă → `BANDA ETANSARE UNIVERSALA`; bordurile la perete SSAB 0,60 (coduri interne `BIL-…`, fără prefix Bilka) → `BORDURA LA PERETE 178 / 208 / 250 MM`.
- **(d)** opt tipare ale macro-ului Bilka (detaliate în raport): codul fără segmentul culorii la RAL 8003 (78, preț egal); specialele 2 ML și tabla plană Magnelis cu preț 0 (26); AML în RAL 8003 / Wood / Magnelis fără cod și preț (100); preț 0 la Wood, Magnelis, T12 DPL 0,40 / zincat 0,37–0,40, T35 / T45 DPL 0,40, Retro Panel Micro-Ribs / Flat cu dripstop / soundcontrol, Retro Duo Micro-Ribs dripstop, șipcile în RAL 8003 / Wood / Magnelis / SSAB 0,60 — combinațiile lipsesc din COMBCUL (336); Retro Duo dripstop mapat pe Retro Panel dripstop, cod și preț greșite în macro (41); set coș fum și colțar interior 312 fără cod de ierarhie (40); spray / corector cu `AXSPR…000` (4); sufixe diferite la închideri de coamă și opritoare omega (8).
- **(c)** pluvial Aluzinc (35, fără foaie), numele cu culoarea în ele (16, verificate doar cu culoarea cheii — neacoperite), subcoama industrială 312 (25, toate finisajele — nume acceptat de macro, dar pe niciun rând al formularului), holțșuruburi zincate pe formular colorat (6).
- Teste: `npm test` verde — 28 fișiere, 301 teste; scriptul nu e test.

**Următorul pas propus:** S17d — rândurile (a) în Referințe; întrebările (d) la Bilka (tiparele 1–8); M4 (spray + corector și a doua mărime a unui rând cu listă — pe formulare separate); golirea rândurilor din Portal la generare; ARH §4.3 → ÎNGHEȚAT; eticheta `v0.3-ofertare`.

## 2026-11-05 — S17d: închiderea Etapei 3 (M4, avertizări la trimitere, datele, Portal, înghețarea §4.3)

**Obiectiv:** PLAN v0.28 S17d — M4 la motor (întâi testul, apoi `pachete.ts`), avertizări pe produs din tabela de corespondență, rândurile (a) și corecțiile de date (Aluzinc, banda expandabilă), golirea rândurilor din Portal la generare, lista de acceptare (H6), ARH §4.3 → ÎNGHEȚAT, eticheta `v0.3-ofertare`. Aprobat de Ionuț cu cele cinci presupuneri (rândul cu listă e cel din șablon; etaloanele neatinse — altfel îi spun înainte; avertizările pe ecran, nu în Excel; dezactivare cu jurnal, nu reimport; nimic șters).

**Rezultat:**
- **M4** (`mot-m4.test.ts` întâi roșu — 6 din 7 —, apoi `pachete.ts`): orice rând cu listă ține o variantă pe formular; a doua pleacă pe primul formular cu aceeași cheie și rândul liber, altfel pe un formular nou cu cheia secțiunii; textul spune de ce. Ofertarea dă motorului rândul fiecărei linii din șablonul firmei (citit o dată, ținut în memorie) și tabela de corespondență, cu capacitatea rândurilor identice (specialele 2 ML). **Etaloanele neschimbate** (E01 → 1, E11 → 2, E12 → 2; 12 etaloane la zero) — niciunul n-are două variante pe același rând. Prin API: spray + corector → două fișiere, corectorul pe al doilea (formular fără învelitoare, cheia 3005 mat 0,50), fără avertizare.
- **Avertizări „atenție la trimitere”**: coloană nouă în tabela de corespondență (migrare aditivă, CSV, seed, Referințe); textul apare în răspunsul generării și în panoul Documente, sub formular — nu în Excel. Valori pentru Retro Duo dripstop (ambele variante), închiderea de coamă lucios / Grande Mat, spray-ul lucios.
- **(a)** cele trei borduri la perete SSAB 0,60 pe rândurile „BORDURA LA PERETE … MM”, cheiate pe codul intern. **Date**: `npm run date:activ -- --aplica` pe baza de lucru → **36 de produse inactive, fiecare cu intrare în jurnal** (banda expandabilă + 35 pluvial Aluzinc); a doua rulare: 0. Testele de import la 38 inactive; test propriu pentru sincronizare (idempotentă, fără reactivări automate).
- **Portal**: fișierul generat pleacă cu foaia „Portal” doar cu antetul; testul de arhivă verifică un singur rând și restul fișierului neschimbat octet cu octet (vbaProject.bin inclusiv).
- **Reverificare** cu `verifica:formular -- --doar-acelasi-rand`: cele 72 de oferte care avuseseră „același rând” ies acum pe 2–7 formulare, zero conflicte, zero erori; raportul final: 4318 verificări — 3623 corecte, (a) 0, (b) 0, (c) 47, (d) 648; avertizările „Atenție la trimitere” sunt informative pentru script (nu scot produsul din comparație). Testul „produs fără loc” folosește acum subcoama industrială 312 (Aluzinc nu mai există).
- **ARH §4.3 → ÎNGHEȚAT** (05.11.2026, `v0.3-ofertare`), §5 cu M3 / M4 în titlu, §5.4 cu regula M4, §13; H6 ✔ în lista de acceptare; BUG-1 cu M4 făcută. Rămân deschise rândurile „Ionuț” (H5 — ofertele reale) până la punerea în funcțiune.

## 2026-11-05 — S19: tabelul de comenzi (Etapa 5)

**Obiectiv:** PLAN v0.30 S19 — modelul complet al comenzii (extinderea aditivă a rândului din S15), comenzile manuale, ecranul „Comenzi” după machetă, cine vede / cine face după FISA-CONTURI §2–3, „Doc. ▾” din documentele ofertei, teste, ARH §4.4. Motorul și oferta (ÎNGHEȚATĂ la `v0.3-ofertare`) neatinse. Aprobat de Ionuț cu corectura: lista de comenzi e **comună** — Admin general și orice Administrator văd toate comenzile și schimbă statusul logistic pe toate; agentul lista firmei lui; colaboratorul ale lui; Contabilitatea și Gestiunea pe firmele setării lor; banii rămân pe firmă (S20); notițele și atașamentele ofertei se văd din comandă în citire.

**Rezultat:**
- **Migrarea 15** (aditivă; singura lărgire: legătura cu oferta devine opțională, cheia străină neschimbată): tip (din ofertă / manuală), contul alocat, clientul, momentul statusului, nota lipsurilor, momentul livrării, indicațiile de livrare cu cine și când, ziua livrării, datele de facturare; tabele noi pentru istoric, observații și atașamente. Aplicată pe baza de lucru.
- **Modulul `com`** (`vizibilitate.ts`, `comenzi.ts`): lista cu numărătorile din cap, căutarea (client, telefon, număr, localitate, montator), filtrele (status, perioadă, agent / neidentificate, firmă, „Arată și comenzile închise”), ordinea (invers cronologic; Livrat la sfârșit, ascuns implicit); detaliul cu istoric, observații, atașamente, documentele ofertei (formulare Bilka, detaliata, tabel de facturare — colaboratorul fără tabel), notițele și atașamentele ofertei în citire; comanda manuală (seria CM, un contor pentru tot softul; clientul în baza comună; contul alocat sau „neidentificată”); tranzițiile logistice Comandat → Recepționat / parțial (cu nota lipsurilor) → Livrat, cu istoric; livrarea, facturarea, contactele, alocarea (doar Administratori), observațiile (se adaugă), atașamentele. Exportul de date (complet și de firmă) cuprinde tabelele și fișierele noi.
- **Ecranul „Comenzi”** după machetă: cap, căutare, selecție pe rând (fișa șoferului la S23), „+ Comandă manuală” (Administratori, Gestiune, Admin general), filtre, coloanele din fișă, rândul desfășurat cu cele patru casete (Încasări — S20), varianta pe telefon; Contabilitatea și Gestiunea au meniul „Comenzi”.
- **Teste**: `com-comenzi.test.ts` (11 cazuri: vizibilitatea pe toate rolurile, inclusiv Contabilitate cu acces pe o firmă și Gestiune cu acces general; coloanele și căutarea; tranzițiile cu istoric și refuzurile; Administratorul altei firme schimbă statusul, agentul / colaboratorul / Contabilitatea nu; ordinea, închisele, filtrele, numărătorile; livrarea; facturarea, contactele, observațiile, notițele ofertei; documentele prin comandă; comanda manuală cu și fără cont, CM-0001 / CM-0002, numărătoarea neidentificatelor; realocarea doar de Administrator, nu la comenzile din ofertă); migrarea 15 în testul migrărilor; exportul cu tabelele noi. `npm test` verde — 31 de fișiere, 323 de teste; 12 etaloane la zero. Ecranul e verificat prin tipuri și build, nu în browser (contul de probă îl pune Ionuț).
- Decizii notate în ARH §13: „închis” = Livrat până la S20; comenzile dinainte de S19 n-au cont alocat (corecție de date la S20, cu jurnal).

**Următorul pas propus:** S20 — încasările și comisioanele (cap. 2, 4): „+ Notează încasare”, statusul încasării derivat, avansul ca prima încasare propusă, comisionul montatorului / recomandării cu istoric și „achitat”, „închis” = Livrat și încasat, contul alocat la comenzile vechi.

## 2026-11-05 — S20: încasările și comisioanele pe comandă (Etapa 5)

**Obiectiv:** PLAN v0.30 S20 — încasările cu statusul derivat, avansul propus, anularea cu motiv; comisionul montatorului / recomandării pe comandă cu istoric și „achitat”; drepturile din CONTURI §3; ecranul; corecția de date pentru comenzile vechi; teste, export, ARH §4.4. Motorul, oferta (ÎNGHEȚATĂ) și tabelul de vânzări neatinse. Aprobat de Ionuț cu cele șase decizii (restul din încasările confirmate și `restLei` actualizat la fiecare mișcare; avansul propus în afara sumei până la confirmare; definițiile numărătorilor; la manuale Administratorul firmei alese; corecția de date cu contul alocat + comisionul + avansul propus; Admin general vede banii, nu-i scrie).

**Rezultat:**
- **Migrarea 16** (aditivă): `comanda_incasare` (sumă, dată, ce reprezintă, stare propusă / confirmată / anulată, cine și când a notat / confirmat / anulat, motivul anulării); pe comandă comisionul cu „achitat”, cine și când. Aplicată pe baza de lucru.
- **Regulile**: statusul încasării (neîncasat · parțial · încasat) și restul din încasările **confirmate**; la „Comandat” avansul intră ca încasare **propusă**, confirmată de Administratorul firmei când banii ajung la birou; anularea cu motiv, nimic șters, totul în istoric; comisionul copiat din ofertă la „Comandat” (comanda e copia vie, oferta rămâne neschimbată), modificat de contul ofertei și Administratorul lui cu istoric și asterisc, „achitat” doar de Administratorul firmei; **„închis” = Livrat și încasat**; numărătorile „neîncasate complet” și „comisioane neachitate” reale; filtrul pe încasare funcțional.
- **Ecranul**: caseta „Încasări” (lista cu stări, „Confirmă” / „Anulează” cu motiv, „+ Notează încasare”, restul de încasat), coloana „Încasat” reală, comisionul cu „achitat” în coloana Montator și în caseta Statusuri.
- **Corecția de date** `npm run date:comenzi -- --aplica` pe baza de lucru: comenzile din ofertă mai vechi primesc contul alocat și clientul din ofertă, comisionul copiat și avansul ca încasare propusă, cu jurnal; idempotentă (pe baza de lucru era o singură comandă veche: cont alocat + client).
- **Teste**: `com-incasari.test.ts` (10 cazuri), testul S19 adus la regula „închis”, migrarea 16 în testul migrărilor, exportul cu `comanda_incasare`; `npm test` verde — 32 de fișiere, 332 de teste; 12 etaloane la zero. Ecranul verificat prin tipuri și build, nu în browser.

**Următorul pas propus:** S21 — tabelul de vânzări (OFERTARE cap. 19): coloanele și definițiile, lucrările cu completări, comisionul agentului scris de Administrator cu „achitat”, filtrul încasat / neîncasat, statisticile; colaboratorii ca vânzare în tabelul Administratorului.


## 2026-11-06 — S21: tabelul de vânzări (Etapa 5)

**Obiectiv:** PLAN v0.30 S21 — ecran de lucru alimentat automat din comenzi (OFERTARE cap. 19, COMENZI cap. 7): cifrele din rezultatul salvat la „Comandat”, rândul colaboratorului în tabelul Administratorului, lucrările una sub alta, coloanele în ordinea lui Ionuț, comisionul agentului, filtrele, statisticile, cine vede ce. Motorul, oferta (ÎNGHEȚATĂ), retururile și paleții neatinse. Aprobat de Ionuț cu cele șase decizii (sumele manuale doar cu cont alocat; filtrul încasat / neîncasat ignoră perioada; procentul = net ÷ cost; rândurile fără sume în afara totalurilor; completarea fără inițiala în selecție ca rând de sine stătător; data comenzii în prima coloană).

**Rezultat:**
- **Migrarea 17** (aditivă): comisionul agentului cu „achitat” (cine, când) și sumele manuale de vânzare pe comandă. Aplicată pe baza de lucru.
- **`/api/vanzari`**: rândurile din blocul `vanzari` al rezultatului salvat — niciun recalcul (E01: 17.000 · 14.337,77 · 2.662,23 · 2.200,19; E05 costul fără grupă; E03 vânzare = achiziția colaboratorului, cost = baza, în tabelul Administratorului); comenzile manuale fără sume până le completează Administratorul firmei (doar cu cont alocat); lucrările una sub alta cu adaosul pe lucrare (`agregaLucrare`: E01 + E10 = 17.000 · 14.539,82 · 2.460,18 · 2.033,21); filtrele (încasat / neîncasat traversând lunile, lună / an / interval, agenți combinat, firmă); statisticile pe selecție (totaluri, comisioane, procent de adaos). Comisionul agentului scris de Administrator cu istoric și asterisc, „achitat” cu cine și când; comisionul recomandării rămâne cel de pe comandă.
- **Ecranul „Vânzări”**: coloanele în ordinea din cap. 19, rândul lucrării sub comenzile legate, statisticile (Administrator, Admin general), scrierea comisionului și a bifelor inline, „Completează sumele” la comenzile manuale; meniul doar la Administratori, Admin general și agenți (agentul vede tabelul lui, fără statistici, fără să scrie).
- **Teste**: `com-vanzari.test.ts` (9 cazuri) — toate cifrele etalon ies din prima; migrarea 17 în testul migrărilor; `npm test` verde — 33 de fișiere, 341 de teste; 12 etaloane la zero. Ecranul verificat prin tipuri și build, nu în browser.

**Următorul pas propus:** S22 — retururile și nota de retur (COMENZI cap. 5): calculul la prețurile din ofertă, rândul de retur legat în tabelul de vânzări (cu minus când comisionul era achitat), nota de retur pentru client; evidența paleților (cap. 8).


## 2026-11-06 — S22: retururile cu nota de retur și evidența paleților (Etapa 5)

**Obiectiv:** PLAN v0.30 S22 — returul din comandă la prețurile ofertei comandate (COMENZI cap. 5, OFERTARE cap. 19), nota de retur PDF, efectul în vânzări, nota de palet și evidența paleților (cap. 8). Motorul, oferta (ÎNGHEȚATĂ), avizul și fișa șoferului neatinse. Aprobat de Ionuț cu cele șapte decizii și completarea pentru comenzile manuale (returul = corecția sumelor manuale, cu istoric).

**Rezultat:**
- **Migrarea 18** (aditivă): `comanda_retur` + `comanda_retur_linie`, `NOTA_RETUR` în enumul documentelor, nota și statusul paletului pe comandă. Aplicată pe baza de lucru.
- **Returul** (`com/retururi.ts`): orice cont care vede comanda alege liniile și cantitățile din rezultatul salvat la „Comandat” (cel mult cantitatea comandată, peste retururile active); suma de restituit cu aritmetica R4 / R6 din `mot/zecimal.ts` (E01, 2 coame mici + 1 opritor: 15,81 € · TVA 3,32 · 19,13 € · **102,32 lei**), achiziția mărfii returnate pas cu pas (**86,29 lei**); numerotat, cu istoric; anularea cu motiv de Administratorul firmei (nimic șters, cantitatea se eliberează); **nota de retur** PDF pe șablonul ofertei, generată la salvare ca document al ofertei comandate, în „Doc.” al comenzii. Comenzile manuale: „retur: corectează sumele” (cost și vânzare, cu istoric), în ARH §4.4 și pe ecran.
- **Vânzări**: rândul de retur cu minus sub comandă („Retur n la …”, data returului, fără comision), lucrarea îl cuprinde (E01 cu retur: 16.897,68 · 14.251,48 · 2.646,20 · 2.186,94), statisticile scad; **„de regularizat”** când un comision era deja achitat, până bifează Administratorul firmei.
- **Paleții**: nota de palet pe orice comandă (Gestiune / Administratori, cu istoric), statusul nerecuperat / recuperat (orice Administrator și Admin general, cu istoric și data), ecranul „Evidența paleților” (nerecuperații cei mai vechi sus, filtre recuperați / client), „n paleți nerecuperați” în capul tabelului de comenzi peste toate comenzile vizibile.
- **Teste**: `com-retururi.test.ts` (8 cazuri) — cifrele pe hârtie au ieșit din prima, inclusiv textul PDF-ului; migrarea 18 în testul migrărilor; exportul cu cele două tabele; `npm test` verde — 34 de fișiere, 349 de teste; 13 etaloane la zero. Ecranele verificate prin tipuri (`tsc -b`, care a scos la iveală un tip dublat din S21, corectat) și build, nu în browser.

**Următorul pas propus:** S23 — documentele comenzii (COMENZI cap. 4c, 6, 9): avizul de însoțire a mărfii după machetă (un aviz per livrare, cantități ajustabile la livrări parțiale), fișa șoferului după machetă (selecția de comenzi, telefoane apelabile, linkul la locație), tipărirea avizului / tabelului de facturare din fișă.


## 2026-11-06 — S23: avizul de însoțire a mărfii și fișa șoferului (Etapa 5)

**Obiectiv:** PLAN v0.30 S23 — avizul după machetă (COMENZI cap. 9: dublu exemplar, fără valori, căsuțe pe rând și pe lungime, semnături, un aviz per livrare cu cantități ajustabile), fișa șoferului după machetă (cap. 4c: selecția de comenzi, ordinea traseului, telefoanele apelabile, linkul la locație, nereținută), tipărirea avizului / tabelului de facturare din fișă, drepturile din CONTURI §2–3. Motorul, oferta (ÎNGHEȚATĂ), catalogul, conturile și FGO neatinse. Aprobat de Ionuț cu cele șapte decizii, cu corectura la agent (FISA-CONTURI decide: agentul generează și printează avizul, tabelul de facturare și detaliata pe comenzile pe care le vede; colaboratorul nu generează și nu vede avizul).

**Rezultat:**
- **Migrarea 19** (aditivă): `AVIZ` în enumul documentelor, `comanda_aviz` + `comanda_aviz_linie`, linkul la locație pe comandă. Aplicată pe baza de lucru.
- **Avizul** (`com/avize.ts`): din „Doc. ▾” sau din fișă, de orice cont care vede comanda în afara colaboratorului; conținutul = detaliata fără valori din rezultatul salvat, cu panotajul, o căsuță pe fiecare rând și lungime, totalul în cuvinte („50 coli de învelitoare (186,481 mp) · n piese …”), casetele de semnături; ambele exemplare în același PDF, fiecare pe pagina lui, pe șablonul ofertei (CSS-ul în plus injectat în pagină, șablonul ofertei neatins). Un aviz per livrare: cantitățile propuse = restul de livrat, orice valoare până la cea comandată, liniile cu zero lipsesc, „livrare parțială”; identificat prin numărul comenzii + data livrării; nu se anulează (se înlocuiește cu altul, amândouă rămân); nu schimbă statusul logistic; istoric.
- **Fișa șoferului** (`com/fisaSoferului.ts`, ecranul „Fișa șoferului” din comenzile bifate): Gestiune, Administratori, Admin general; ordinea blocurilor = ordinea traseului (săgeți), data, mașina (text neținut minte), telefonul Gestiunii = telefonul contului (avertizare dacă lipsește); pe fiecare comandă clientul cu telefonul apelabil (`tel:` în PDF + text), adresa cu „locația pe hartă”, marfa (rezumat, coli pe lungimi, piese pe categorii), livrarea, montatorul apelabil, „de încasat” mare, căsuțele „predat”; „Deschide PDF”, „Descarcă pentru WhatsApp”, avizul și tabelul de facturare pe fiecare bloc. Nereținută: nimic în bază, nimic în istoric.
- **Pe lângă**: linkul la locație pe comandă (http / https, cu istoric, în „Livrare și facturare”); detaliata și tabelul de facturare se generează și din comandă (`POST /api/comenzi/:id/documente`), ca Gestiunea și Contabilitatea să le tipărească fără acces la ofertă.
- **Teste**: `com-documente-aviz-fisa.test.ts` (6 cazuri, pe textul extras din PDF: avizul E01 cu ambele exemplare și fără valori, căsuțele = rânduri + lungimi, livrarea parțială cu două avize și restul propus, drepturile, linkul la locație, fișa pentru două comenzi cu `tel:` și locația, nereținută, drepturile fișei); migrarea 19 în testul migrărilor; exportul cu cele două tabele; `npm test` verde — 35 de fișiere, 355 de teste; 13 cazuri etalon la zero. Ecranele verificate prin tipuri (`tsc -b`) și build, nu în browser.

**Următorul pas propus:** S24 — verificare și înghețare Etapa 5: lista de acceptare `docs/ACCEPTARE-ETAPA-5.md`, Ionuț și testerii pe comenzi reale (inclusiv o comandă manuală, un retur, un aviz și o fișă a șoferului), ARH §4.4 (COM) → ÎNGHEȚAT, eticheta `v0.4-comenzi`.


## 2026-11-06 — S24: verificarea și înghețarea Etapei 5 (`v0.4-comenzi`)

**Obiectiv:** PLAN v0.31 S24 — nicio funcționalitate nouă: rândurile „Code (S24)” din `docs/ACCEPTARE-ETAPA-5.md` bifate cu testul sau citirea care le acoperă (rândurile „Ionuț / testeri” neatinse), F1–F4 verificate, ARH §4.4 (COM) → ÎNGHEȚAT, eticheta. Aprobat de Ionuț, inclusiv interpretarea la F3 (cele trei fișiere din `ofe/` = legarea comenzii, nu modificări ale ofertei).

**Rezultat:**
- **A–E**: toate cele 22 de rânduri „Code (S24)” acoperite de testele existente (`com-comenzi`, `com-incasari`, `com-vanzari`, `com-retururi`, `com-documente-aviz-fisa`, `ofe-statusuri`), bifate cu ✔ și referința testului. Nimic picat, nimic de reparat.
- **F3**: `mot/` neatins față de `v0.3-ofertare` (diff gol); `ofe/` cu trei fișiere, toate legarea comenzii — `statusuri.ts` (crearea comenzii la „Comandat”: tipul, contul alocat, clientul, comisionul copiat, istoricul inițial, avansul ca încasare propusă), `documente/continut.ts` (antetul exportat, fără schimbare de conținut), `documente/index.ts` (etichetele notei de retur și avizului, regula colaboratorului); 13 etaloane la zero.
- **F1**: migrările 15–19 se aplică de la zero la fiecare rulare (`prisma migrate deploy` pe baza de test goală); SQL-ul citit — singura lărgire e legătura la ofertă devenită opțională (migrarea 15), restul clauze standard ale cheilor străine; `date:comenzi` idempotentă, cu jurnal (test existent).
- **F2**: testul export → bază goală → restaurare compară acum și copiii comenzii (istoric, observație, atașament, încasare, retur cu linie, aviz cu linii, linkul la locație) și fișierul atașat pe disc; exportul de firmă cuprinde fișierul comenzii firmei. Așteptări adăugate doar în test, verzi din prima.
- **F4**: depozitul fără fișiere de probă sau diagnostic; `npm test` verde — 35 de fișiere, 355 de teste.
- **F6**: ARH §4.4 (COM) → **ÎNGHEȚAT** (aceeași regulă ca §4.1–§4.3 / §5 / §6: schimbări doar prin MODIFICARE, întâi testul, apoi codul, migrări aditive); §13 cu intrarea S24; PLAN v0.31 cu S24 GATA și **Etapa 5 închisă**; eticheta `v0.4-comenzi`.

**Rămân deschise** (Ionuț și testerii, până la punerea în funcțiune): A4, A6, C3, D4, F5 și partea „Ionuț / tester” a celorlalte rânduri — o comandă cap-coadă (ofertă → Comandat → formulare → Recepționat → aviz → Livrat → încasare → comision → vânzări), o comandă manuală, un retur, fișa șoferului pe telefon.

**Următorul pas propus:** după decizia lui Ionuț — S18 (finisajul vizual, cu observațiile din `docs/OBSERVATII-ECRAN.md`) sau Faza 3 (punerea în funcțiune: VPS, domeniul `roofdata.ro`, backup, conturile reale), conform PLAN.


## 2026-11-10 — S25: corecții din lucrul în paralel (BUG-5…11)

**Obiectiv:** PLAN v0.32 S25 — cele șapte cereri din `docs/CERERI-BUG-S25.md` v1.3, în ordinea cauză → efecte (BUG-8, 7, 6, 9, 11, 10, 5), fiecare cu test automat **și** verificare în browser; schimbări de ecran, nu de calcul: motorul, ofertarea (§4.3) și comenzile (§4.4) neatinse. Aprobat de Ionuț cu precizările: textul căsuței nu e rescris la tastare și parsarea e separată; o singură componentă de bloc cu două instanțe, în fiecare mod pleacă spre motor ce pleca și înainte, rândul „Variantă” duce la același produs, formatul ofertei neschimbat, pozițiile peste 16 doar sub coloana a treia; textul căutat doar ca parametru în SQL, test cu „ȚIGLĂ” → „tigla”; BUG-5 pe trei comenzi (din ofertă, manuală, cu aviz anterior); nicio ștergere de la taste.

**Rezultat (pe fiecare BUG, cu verificarea în browser):**
- **BUG-8** — cauza găsită în cod: la accesoriile speciale 2 ML rândul „presetat” și rândul cu cantitate erau două rânduri React diferite, deci la prima cifră căsuța se reconstruia. Acum rândul își păstrează cheia și locul, iar toate cantitățile folosesc `CasutaCantitate` (textul neschimbat la tastare, virgula acceptată). Test de componentă (vitest + testing-library, nou în web). În browser: „12”, „125” la speciale, „1,5” la accesorii standard, scrise dintr-o mișcare.
- **BUG-7** — blocul învelitorii pe trei coloane, după simularea v2, o componentă cu două instanțe; selecția cu rândul „Variantă” mereu prezent (variantele de profil sau opțiunile din catalog — la Iberic „Standard” / „dripstop”; altfel „Standard” inactiv), comutatorul Panotaj / mp direct, pozițiile 1…8 și 9…16, peste 16 sub coloana a treia, totalurile sub coloane, stilul compact din variabile CSS. În browser, cu măsurători: poziția 1 la înălțimea rândului „Furnizor”, 8 la a ultimului, 9 la a primului, capetele pe aceeași linie, rând de 28 px; cu 6 și cu 17 lungimi, pe principală și pe secundară, pe telefon una sub alta; mp-ul din motor (3 zecimale), 13 etaloane la zero. Capturi: `docs/verificari/S25-capturi/`.
- **BUG-6** — Enter trece pe lungimea poziției următoare (8 → 9, 16 → 17 cu adăugare), la panotaj, șipcă și lungimi. În browser: 17 + 17 poziții fără mouse, cursorul verificat la fiecare Enter.
- **BUG-9** — rândul în care scrii primește fond și contur pe toate celulele (`:focus-within`). În browser: fondul și conturul măsurate pe rândul cu „1,5”.
- **BUG-11** — coșul în loc de „×” (gri, roșu la mouse), `tabIndex=-1` pe tot ce nu e căsuță; nicio tastă nu șterge. În browser: Tab prin 8 căsuțe fără oprire pe coș, Enter / Delete / Backspace pe coș lasă cantitatea, clicul o șterge.
- **BUG-10** — `normalizeazaText` pe server și în web; pe server potrivirea în SQL cu `translate` + `lower`, textul doar ca parametru, id-urile filtrate cu Prisma (fără coloană persistată, argumentul în ARH §13); rutele: cascadă / „+ Adaugă…”, catalogul din Zona tehnică, clienți, montatori, oferte, surse de preluare, comenzi, paleți; „Află preț” în memorie; pluvialul local. Test `ofe-cautare-diacritice.test.ts` (6 cazuri, inclusiv „ȚIGLĂ IBERIC” și „Ţiglă”, fiecare caracter al listei, LIKE scăpat). În browser: „fronton 360” și „COAMĂ MICĂ” la „+ Adaugă…”, „tigla iberic” la Află preț, „campineanca” în oferte, „asociatia” în comenzi. Un defect găsit pe drum și reparat înainte de commit: lista de caractere din `translate` avea un caracter lipsă (ţ se ducea în „a”).
- **BUG-5** — formularul avizului se deschide cu propunerea de pe API (restul de livrat); la comanda manuală caseta spune că nu există cantități de propus. Drumul lui Ionuț reprodus cu contul de Gestiune pe baza de test, tabel de comenzi → Deschide → „+ Aviz pentru o livrare”, pe trei comenzi: VAG (din ofertă E01): 13 coame, 15 coli de 4,20, nicio căsuță goală; CM (manuală): mesajul; VAG (cu aviz anterior de 5 coame + 10 coli de 4,20): 8 coame și 5 coli; „Generează” direct → avizul 1 fără „livrare parțială”. Dacă Ionuț a văzut căsuțe goale pe baza lui, de comparat cu acești pași.

**Verificarea în browser** s-a făcut cu puppeteer-ul din `server/`, pe o instanță separată (web 5174 → server 4010 → baza de test, `VITE_API_PROXY`), cu conturi de test create acolo: 36 de verificări trecute (`S25-capturi/rezultate.json`). **Contul de probă de pe baza de lucru** (test@roofshop.ro) cere parolă nouă la prima conectare, iar Code nu modifică contul: rămâne ca Ionuț să se conecteze o dată el și să parcurgă scenariile pe baza lui (serverele lui rulau cu reîncărcare automată, deci codul nou e deja acolo).

**Teste:** `npm test` verde — 36 de fișiere, 361 de teste; `test:etalon` 13 la zero; `npm test` în web — 3 teste; `git diff v0.4-comenzi..HEAD -- server/src/modules/mot` gol. Status completat în `CERERI-BUG-S25.md`; ARH §13 cu diferențele față de fișe (varianta din catalog, comutatorul fără suprafață combinată la oferte noi, lățimea la totaluri).

**Următorul pas propus:** S18 — finisajul vizual pe tot softul în stilul compact (variabilele din S25), cu `docs/OBSERVATII-ECRAN.md`; între timp, Ionuț verifică S25 pe contul lui.

**Verificarea pe baza de lucru (10.11.2026, după conectarea lui Ionuț):** aceleași scenarii rulate cu puppeteer pe `http://localhost:5173`, cu contul de probă `test@roofshop.ro` (Agent, Roofshop), pe o ofertă de probă nouă `TST-0001` (rămasă „În lucru”): 33 din 35 de verificări trecute — toate cele de editor (BUG-6, 7, 8, 9, 11) și „+ Adaugă…” / „Află preț” (BUG-10); cele două nereușite caută clienți care există doar pe baza de test („Câmpineanca”, „Asociația”), nu sunt defecte; pe baza de lucru, în tabelul de comenzi, „COTEȘTI” (cu diacritice) găsește clientul scris „Cotesti” — sensul invers. **BUG-5 pe comenzile reale ale lui Ionuț**, fără nicio generare: IDM-0007 se deschide cu 22 de căsuțe pline (3,65 m = 22, 3,10 m = 22, 2,60 m = 16…), IDM-0006 cu 13 pline (0,42 m = 8, 1,12 m = 8, 0,28 m = 18…), iar IDM-0005 cu toate pe 0 pentru că are deja avizul 1 din 09.11.2026 (24 coli, 132 piese) — restul de livrat e zero, ceea ce e corect.


## 2026-11-10 — S25b: modul combinat readus (BUG-12)

**Obiectiv:** BUG-12 din `docs/CERERI-BUG-S25.md` v1.4 — suprafața combinată din FISA-OFERTARE 3.2 (fișa are prioritate față de simularea S25): comutatorul de cantitate primește a treia poziție, „Combinat”. Schimbare de ecran, `mot/` neatins.

**Rezultat:** în „Combinat” rămân cele două coloane de poziții și apare la totaluri căsuța „Suprafață directă (mp)” (aceeași `CasutaCantitate`, virgula acceptată, 3 zecimale la deschidere); suprafața afișată = panotaj + mp direct, din motor, cu nota „nu se poate comanda așa (mp direct)” — regula motorului, neschimbată. Spre motor pleacă, în fiecare mod, exact ce pleca și înainte de S25 (combinat = amândouă); ofertele vechi cu amândouă se deschid de la sine în „Combinat”; comutarea Panotaj → Combinat → mp direct → Combinat nu pierde nimic din stare (pleacă doar ce aparține modului ales). Pe telefon căsuța vine sub poziții; așezarea din simularea v2 neschimbată. Test pe stare `web/src/pages/oferta/editor.test.ts` (4 cazuri). În browser, pe baza de lucru cu contul de probă, oferta `TST-0001`: 10 verificări trecute — 255,647 + 48,500 = 304,147 mp din motor, comutarea păstrează pozițiile și mp-ul, după reîncărcare se deschide în „Combinat”, pe telefon căsuța sub poziții; captura `docs/verificari/S25-capturi/principala-combinat.png` trimisă lui Ionuț. Oferta TST-0001 a rămas „În lucru”, în modul Panotaj. Verificarea S25 pe baza lui Ionuț n-a scos nimic de reparat în afară de BUG-12.

**Teste:** `npm test` verde — 36 de fișiere, 361 de teste; `test:etalon` 13 la zero (inclusiv etalonul cu suprafață combinată); web `npm test` — 7 teste; `git diff v0.4-comenzi..HEAD -- server/src/modules/mot` gol. Status BUG-12 ✔; PLAN rândul S25 completat cu S25b; ARH §13 corectat.


## 2026-11-10 — S18: finisaj vizual — stilul compact pe tot softul

**Obiectiv:** PLAN v0.33 S18 — o singură trecere pe toate ecranele după `docs/design/simulari/S18-simulare-stil-compact.pdf` (aprobată de Ionuț) și `docs/OBSERVATII-ECRAN.md` V1–V11, fără nicio schimbare de funcționalitate sau de calcul; serverul și documentele PDF neatinse. Aprobat cu răspunsurile la clarificări (zona tehnică pe baza de test; text 13 px pe desktop, 14 pe telefon; cardurile pe telefon din CSS; meniul pe bandă închisă cu activul pe antracit) și, pe drum, numerele în format românesc, „Perioadă” la lățimea unui câmp, pastilele pe un rând derulabil pe telefon.

**Rezultat, pe componente comune** (`web/src/index.css`, rescris într-o singură definiție): variabilele ghidului (culori, rând 28 / 30 px, căsuță 24, 2 / 6 / 10 px, cardul cu 10 px, text 13 / 11,5 / 11, pe telefon 14); titlurile de zonă pe banda închisă (`h2`), categoriile și capetele de tabel pe banda deschisă (`h3`, `.banda`, `th`, `.caseta h4`); nicio linie de tabel — rândurile despărțite de 2 px, zebra pe liste, rândul activ cu fond și contur; butoanele pe antracit (albastru la mouse), gri (secundar), roșu la mouse la ștergere / anulare (`.buton.sterge`), contur punctat la „+ Adaugă…” (`.buton.adauga`), dezactivat gri cu motivul alături; pastilele de status cu aceleași culori peste tot (`.status-*`, `.eticheta-*`); coșul pe toate rândurile (cele două „×” rămase, din Calcul de probă și fișa șoferului, au trecut pe `BtnSterge`); meniul de sus bandă închisă cu elementul activ pe antracit; pe telefon listele ca carduri scurte din CSS (celulele esențiale, `.col-optional` ascuns), coloanele una sub alta, pastilele de filtrare pe un rând derulabil. **Numerele** (`web/src/lib/numere.ts`: `nr`, `lei`, `euro`, `mp`, `cantitate`, `textRo`, `cuVirgula`): o singură funcție de formatare, folosită de toate ecranele; rezumatele venite ca text de pe server trec prin `textRo` la afișare; căsuțele editorului se deschid cu virgulă (lungimile cu două zecimale, mp cu trei); cursurile cu patru zecimale; valorile din spate neschimbate.

**Pe ecrane:** lista de oferte (pastile, zebra, card pe telefon); pagina ofertei (status, antet, client, prețuri, montator, documente, notițe, istoric — zonele pe benzi); editorul (V1 compact; V5 — selecția ~340 px și coloanele de poziții care umplu lățimea; V6 — lățimea cu două zecimale; rubricile cu produsul pe un singur rând, numele complet și codul în gri, tăiate cu „…”, textul întreg la mouse; Combinat din S25b neschimbat); comenzile (rândul desfășurat pe fundal abia mai închis cu casetele pe benzi, avizul, fișa șoferului, paleții); vânzările; zona tehnică (Produse fără bold pe denumiri, Compartimente, Firme, Conturi, Liste, Import, Curs BNR, Export, Calcul de probă — pe instanța de pe baza de test, cu contul de Admin general de acolo); Contul meu; autentificarea (adusă în același stil). Capturile pe desktop și 390 px în `docs/verificari/S18-capturi/`, trimise lui Ionuț pe grupe și aprobate, cu cele patru retușuri aplicate înainte de commit.

**Verificare:** `npm test` verde — 36 de fișiere, 361 de teste; `test:etalon` 13 la zero; web `npm test` — 7 teste; `git diff -- server/` gol, `mot/` neatins; scenariile S25 rulate din nou după restilizare: 36 / 36 pe instanța de test, 33 / 35 pe baza de lucru (cele două doar din date), 10 / 10 modul combinat. Un lucru de semnalat lui Ionuț: numele listei de preț de pe baza de lucru conține un caracter stricat („Bilka v10 � septembrie 2026”), de corectat din Zona tehnică — nu ține de S18.

**Următorul pas propus:** Faza 3 — punerea în funcțiune (VPS, domeniul `roofdata.ro`, backup, conturile reale), cu lista de acceptare Etapa 5 închisă de Ionuț și testeri pe drum.


## 2026-11-19 — S26a: telefon opțional la ofertă, livrarea Bilka la „De comandat”, BUG-13 / BUG-14

**Obiectiv:** PLAN v0.34 S26a — modificările din testarea în paralel, lotul 1 (`docs/MODIFICARI-S26.md`): **M6** (telefonul clientului opțional la ofertă, obligatoriu la „Comandat”), **M7** (livrarea de la Bilka: la depozit sau direct în șantier, aleasă la „De comandat”), **BUG-14** (ofertele „Neacceptată” la sfârșitul listei) și confirmarea **BUG-13**. Oferta (§4.3) și comenzile (§4.4) modificate doar în aceste puncte, prin MODIFICARE scrisă, testele înaintea codului; motorul neatins; M5 și M8 rămân pentru S26b. Planul aprobat de Ionuț cu cele șase decizii (indexul unic parțial în bază; propunerea de legare doar la completarea telefonului; „Comandat” fără alegere deschide același dialog, iar după „Comandat” alegerea se schimbă pe comandă; în PDF doar linia „Tel.”; ordinea active → Comandat → Neacceptată; comenzile manuale cu telefon obligatoriu).

**Rezultat:**
- **Migrarea 20** (aditivă): telefonul clientului opțional, „telefon dublat”, livrarea Bilka pe ofertă și pe comandă; indexul unic de pe telefonul normalizat înlocuit cu unul **unic parțial** scris în SQL — baza garantează în continuare că doi clienți nemarcați nu au același număr. Aplicată pe baza de lucru; fără diferențe între schemă și migrări.
- **M6**: oferta se salvează fără telefon (client nou, fără telefon; semnul „fără telefon” pe pagină și în listă); „Comandat” fără telefon e refuzat cu „Telefonul clientului lipsește — completează-l înainte de comandă.”, pe ecran și sub câmpul Telefon; la completarea unui telefon care e deja al altui client apare propunerea „Este același client?” — „Da” mută oferta pe clientul existent și îi actualizează fișa, „Nu” păstrează clientul nou, marcat „telefon dublat” (îl vede Admin general în listă); o singură funcție de creare a clientului, cu lacăt pe număr (două creări simultane → un singur client).
- **M7**: la „De comandat” se deschide dialogul „Livrarea de la Bilka” (depozitul implicit; la șantier localitatea și telefonul de contact, precompletate și obligatorii); același dialog la „Comandat” fără alegere și la generarea formularului fără alegere. Formularul pleacă **fără localitate și telefon la depozit** și cu cele alese la șantier (hash-urile VBA neschimbate). Alegerea se schimbă pe ofertă până la „Comandat”, apoi pe comandă (Administrator, Gestiune, Admin general), cu istoric; formularele generate înainte rămân, marcate „generat înainte de schimbarea livrării”. Pe comandă: „Livrare Bilka — șantier: Cotești · 0787 877 989” în coloana Livrare și în caseta „Livrare și facturare” (la depozit nimic în plus); mențiunea și pe fișa șoferului. Statusurile logistice neschimbate.
- **BUG-14**: lista de oferte — active → „Comandat” → „Neacceptate — la sfârșitul listei”. **BUG-13**: confirmat (lungimile cu două zecimale la redeschidere).

**Verificare:** `npm test` verde — **37 de fișiere, 372 de teste** (11 noi: 9 în `ofe-s26a.test.ts`, câte unul în testul generatorului și al migrărilor); `test:etalon` 13 la zero; web `npm test` 7 teste, `tsc` și build curate; `git diff v0.4-comenzi..HEAD -- server/src/modules/mot` gol. **În browser**: pe baza de lucru, cu contul de probă, oferta de probă **TST-0004** — 28 de verificări în două rulări, 26 trecute; cele două căzute țin de scriptul de verificare, nu de soft (antetul blocului „Neacceptate” comparat cu majuscule — reverificat și trecut la a doua rulare; presupunerea greșită că telefonul corectat rămâne pe același client) (ofertă fără telefon, semnul în listă, dialogul cu depozitul implicit și localitatea precompletată, „De comandat” cu alegerea pe pagină, „Comandat” refuzat cu mesajul sub câmp, propunerea de legare, telefon nou, schimbarea alegerii, BUG-14 dus-întors, BUG-13 pe TST-0001); **niciun formular generat, nicio comandă creată, nicio comandă reală atinsă**. Partea de comandă (textul, schimbarea cu mențiune și istoric, fișa șoferului, „telefon dublat” la Admin general) pe instanța de pe baza de test — 11 verificări. Capturi în `docs/verificari/S26a-capturi/` (19; `08-…` e dinaintea retușului de aliniere, `08b-…` după).

**De știut:**
- Oferta de probă **TST-0004** a rămas pe „Neacceptată” (livrare: la depozit). La prima rulare scriptul de verificare a scris pe clientul ei un telefon greșit (câmpul nu fusese golit înainte de tastare); corectarea lui a creat, după regula de dinainte de S26a (alt număr → alt client), un client nou — în baza de lucru a rămas un client de probă fără oferte, „Probă S26a Fără Telefon”, cu un număr lung, inexistent. Nu s-a șters nimic; dacă deranjează la sugestiile de telefon, se hotărăște separat ce se face cu el.
- Numele listei de preț de pe baza de lucru are în continuare un caracter stricat („Bilka v10 � septembrie 2026”) — se corectează din Zona tehnică, nu ține de sesiune.
- Formularul cu livrare la depozit / în șantier a fost verificat prin testele automate (celulele și hash-urile VBA), nu prin generare pe baza de lucru (regula „niciun formular” a sesiunii) — prima generare reală o face Ionuț pe o ofertă adevărată.

**Următorul pas propus:** S26b — M5 (ajustarea prețului de vânzare după „Comandat”) și M8 (recomandarea și montatorul ca două rubrici).


## 2026-11-19 — S26b: ajustarea prețului de vânzare pe comandă (M5), recomandare și montator (M8)

**Obiectiv:** PLAN v0.34 S26b — modificările din testarea în paralel, lotul 2 (`docs/MODIFICARI-S26.md`): **M5** (ajustarea prețului de vânzare după „Comandat”) și **M8** (recomandarea și montatorul ca două rubrici), plus corecția de date cerută de Ionuț (ștergerea clientului de probă rămas din S26a). Motorul neatins (M5 îl apelează); oferta (§4.3) și comenzile (§4.4) modificate doar în aceste puncte, testele înaintea codului. Planul aprobat de Ionuț cu cele șapte decizii și completările lui (telefonul obligatoriu când montatorul e completat; butonul simetric „același ca montatorul”; căutarea sumei minime mărginită; ambele rubrici, neobligatorii, la comanda manuală).

**Rezultat:**
- **Migrarea 21** (aditivă), aplicată pe baza de lucru, fără diferențe față de schemă: tabelul ajustărilor de preț, intrarea motorului salvată pe ofertă, montatorul de execuție pe ofertă și pe comandă, tipul „colaborator”.
- **M5**: pe comandă, în caseta Încasări, butonul **„Ajustează prețul de vânzare”** — doar Administratorul firmei comenzii; cere suma nouă (total cu TVA, lei) și motivul. Motorul rulează neschimbat pe intrarea înghețată, cu ținta = suma nouă; rezultatul se salvează ca versiune (cine, când, total vechi → nou, motivul), cel de la „Comandat” rămâne. Se actualizează totalul și restul comenzii, vânzările (costul neschimbat, adaosul recalculat, lucrarea), tabelul de facturare (totalul la ban = suma nouă), retururile de după. Refuzuri cu mesaj clar: sub achiziție (cu suma minimă posibilă și butonul „folosește …”), suma care nu iese la ban (cu cea mai apropiată sumă), sub ce s-a încasat deja, comanda încasată integral (buton oprit cu motivul alături), comandă manuală, adaosul contului schimbat de la comandă (la comenzile dinainte de S26b). Asterisc roșu pe total în comenzi și în vânzări, „Vezi istoric”, nota pe pagina ofertei.
- **M8**: pe ofertă, secțiunea „Montator și recomandare” cu două rubrici — **Recomandare — comision** (persoana din listă sau nouă, acum și de tip „colaborator”; comisionul; merge în vânzări) și **Montator (execuție)** (nume + telefon, din listă sau scris de mână; telefonul obligatoriu; merge în coloana Montator și pe fișa șoferului). Butoanele „același ca recomandarea”, „clientul este montatorul”, „același ca montatorul”. Pe comandă: montatorul îl schimbă contul comenzii, orice Administrator și Gestiunea; recomandarea doar contul ofertei și Administratorul firmei; ambele cu istoric. Comenzile existente au coloana Montator goală (nimic migrat) — se completează la un clic cu „același ca recomandarea”. Comanda manuală cere ambele rubrici, neobligatorii.
- **Corecția de date**: clientul de probă „Probă S26a Fără Telefon” fără oferte și fără comenzi (cel cu numărul lung, inexistent) — **șters** de pe baza de lucru la cererea explicită a lui Ionuț, după verificare, cu intrare în jurnalul bazei. A rămas clientul cu același nume de pe TST-0004. Singura ștergere.

**Verificare:** `npm test` verde — **38 de fișiere, 387 de teste** (15 noi: 14 în `ofe-s26b.test.ts` + testul migrării 21; înainte de modificări: 37 / 372, verzi); `test:etalon` 13 la zero; web `npm test` 7 teste, `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol. **În browser**: pe baza de lucru, cu contul de probă, cele două rubrici pe **TST-0004** — 11 / 11 (fără „Comandat”, fără formular; la final montatorul scos, oferta cum era); partea de Administrator (ajustarea cu refuzul sub achiziție, 16.500,00 scris „16.500,00”, istoricul, butonul oprit la încasată integral), vânzările, pagina ofertei, montatorul și recomandarea pe comandă, fișa șoferului, comanda manuală — pe instanța de pe baza de test, 24 / 24. Capturi în `docs/verificari/S26b-capturi/` (17). Nicio comandă reală atinsă, niciun formular generat.

**De știut:**
- **Exemplul M5 din `MODIFICARI-S26.md` nu se potrivește cu E01**: fișa scrie „total 14.297,83 lei → 14.000,00”, dar E01 are 17.000,00 lei și costul 14.337,77 lei — 14.000,00 e sub achiziție și se refuză (regula din aceeași fișă). Testul de reușită e pe **16.500,00**; 14.000,00 e testul de refuz, cu suma minimă 14.337,62 lei. Exemplul rămâne de corectat de Claude (chat); regulile sunt cele cerute.
- Suma minimă propusă e una care trece garda linie cu linie (la cursul documentului); costul din vânzări, calculat la cursul de achiziție, poate fi cu câțiva bani peste ea (pe E01: 14.337,62 față de 14.337,77).
- **Serverul de lucru de pe portul 4000 nu mai răspundea** când am ajuns la verificarea în browser (pagina de pe 5173 era sus). Am pornit eu unul pentru verificare și l-am oprit la final — serverul trebuie pornit din nou de Ionuț, ca de obicei. Posibil să-l fi oprit o eroare de încărcare din timpul lucrului (corectată imediat).
- Instanța de test pornită la S26a rămăsese în picioare (oprirea din unealtă nu închisese procesele); am închis-o și am verificat la final că porturile 4000, 4010 și 5175 sunt libere.
- La comenzile reale existente (IDM-…) persoana trecută azi la „montator” apare acum ca **recomandare**, iar coloana Montator e goală până se completează.

**Următorul pas propus:** Faza 3 — punerea în funcțiune (`docs/PREGATIRE-FAZA-3.md`), după ce Ionuț verifică S26a și S26b pe baza lui.


## 2026-11-20 — S27: speciale 2 ML de sine stătătoare (M9, E13), tabelul de comenzi (M10), BUG-15 / BUG-16

**Obiectiv:** PLAN v0.35 S27 — lotul 3 din testarea în paralel (`docs/MODIFICARI-S27.md` v0.3): **M9** (accesorii speciale 2 ML de sine stătătoare, cu etalonul E13), **M10** (tabelul de comenzi), **BUG-15** (sugestii pe numele clientului), **BUG-16** (montatorul scris de mână reținut în listă). Planul aprobat de Ionuț cu varianta A la M9 și cele cinci decizii la BUG-15 / BUG-16.

**Rezultat:**
- **M9 — motorul n-a trebuit atins.** Proba făcută înaintea oricărui cod: motorul de azi primește deja liniile de speciale 2 ML cu cheia lor și fără învelitoare, le pune pe cheie și face câte un formular fără învelitoare; E13 ieșea la ban (1.396,23 lei), cu cele două formulare. E13.json pica doar pe forma pachetelor — l-a corectat Claude (chat); eu nu l-am modificat. **De acum: 13 oferte-model (E01–E13) la zero, 14 teste în suita de etaloane.** Fără etichetă nouă pe motor.
- **M9 în editor**: butonul „+ Accesorii speciale 2 ML de sine stătătoare”, cu alegerea finisaj → grosime → culoare, 6 rânduri presetate pe D01 și „+”; o rubrică per cheie, și fără învelitoare pe ofertă, și pe lângă ea. Generatorul Bilka și PDF-urile n-au cerut nicio schimbare — confirmate prin teste: pe E13 ies două fișiere fără învelitoare, fiecare cu cheia lui și cu specialele pe rândul treptei (fixarea cu aceeași cheie pe primul), cu hash-urile VBA neschimbate; în PDF specialele apar la locul lor, câte o bandă pe cheie.
- **M10**: coloana 1 a tabelului de comenzi are doar numărul și data (pastila „neidentificată” rămâne acolo); responsabilul e prima linie din rândul desfășurat; clientul apare cu localitatea și adresa lucrării; căutarea găsește și după adresă; pe telefon cardul are localitatea și adresa.
- **BUG-15**: la ofertă nouă și pe pagina ofertei, numele propune clienții contului (de la 3 litere, fără diacritice, cu telefonul și localitatea); alegerea completează datele și leagă oferta — și când clientul ales n-are telefon.
- **BUG-16** (migrarea 22, o coloană): montatorul de execuție scris de mână intră singur în lista autorului ofertei; de pe comandă, scris de Gestiune sau de un Administrator, intră tot acolo, cu „adăugat de …”.

**Verificare:** `npm test` verde — **40 de fișiere, 400 de teste** (13 noi; ultima rulare curată dinainte: 38 / 387, la S26b, pe același cod); suita de etaloane — **13 oferte-model la zero, 14 teste**; web `npm test` 7 teste, `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol. **În browser**: pe baza de lucru, cu contul de probă — sugestiile pe nume, oferta de probă **TST-0005** fără învelitoare cu două rubrici de speciale (8017 mat: D05 × 16, D08 × 6; 9005 lucios: D06 × 10 → „Se vor genera 2 formulare Bilka”), rubrica de sine stătătoare pe lângă învelitoare pe TST-0001 (rândul de probă scos la final), montatorul reținut și propus: 20 din 21 la prima rulare (a căzut numărul de rânduri presetate — 12 în loc de 6, vezi mai jos), apoi 3 din 3 după corecție. Tabelul de comenzi pe instanța de pe baza de test, desktop și 390 px: 11 din 11. Capturi în `docs/verificari/S27-capturi/` (`06-m9-dupa-reincarcare-…` și `08-…` sunt dinaintea corecției, cu 12 rânduri). Niciun formular generat pe baza de lucru, nicio comandă creată sau atinsă acolo.

**De știut:**
- **Rânduri presetate dublate**: în modul de dezvoltare (cel pe care rulează softul acum) rubricile de speciale arătau 12 rânduri goale în loc de 6 — și cea legată de învelitoare, dinainte de S27. Corectat.
- **Pe baza de lucru au rămas date de probă**: oferta TST-0005 („Neacceptată”, legată de clientul de probă „Client Verificare Browser”) și persoana „Montator Probă S27” în lista contului de probă.
- **Rularea de dinainte a suitei** a fost stricată de mine (am pornit un test separat cât rula, iar pornirea goleşte baza de test) — de aceea reperul de dinainte e rularea S26b.
- **Generarea clientului Prisma** a dat eroare la ultimul pas, fiindcă serverul de lucru ținea ocupat un fișier; partea necesară s-a generat și tot ce urmează a mers. În `server/node_modules/.prisma/client` au rămas câteva fișiere temporare (nu sunt în git; nu le-am șters).
- **Observat pe drum, neatins**: la o comandă manuală introdusă fără adresă pentru un client care există deja, fișa clientului primește localitatea în locul adresei (din S19). Acum că adresa apare în tabel, merită o corecție separată.
- Exemplul M5 din `MODIFICARI-S26.md` a fost corectat de Claude (chat) între timp (fișierul e modificat pe disc și intră în acest commit).

**Următorul pas propus:** verificarea lui Ionuț pe baza lui (S26a, S26b, S27), apoi Faza 3 — punerea în funcțiune.

## 2026-11-20 — S27b: comanda manuală fără adresă nu mai suprascrie fișa clientului (BUG-17)

**Obiectiv:** BUG-17 din `docs/CERERI-BUG-S25.md` v1.9 (observat de Code la S27): un câmp lăsat gol nu atinge fișa unui client existent; adresa nu se completează niciodată din localitate; aceeași regulă pe toate drumurile care scriu în fișa clientului; lista clienților deja atinși pe baza de lucru, fără nicio modificare făcută singur.

**Rezultat:**
- **Regula e într-un singur loc** — funcția care actualizează fișa unui client existent scrie acum doar ce a fost scris efectiv, cu jurnal. Un câmp lipsă sau gol (adresă, localitate, telefon, e-mail, observații) nu mai șterge și nu mai înlocuiește nimic.
- **Problema era mai largă decât adresa**: testele scrise înaintea codului au arătat că un câmp gol ștergea și localitatea, e-mailul și observațiile clientului existent — la comanda manuală de fiecare dată (formularul ei are doar nume, telefon, localitate), la ofertă când telefonul era scris fără alegerea clientului din listă, la legare și la copierea ofertei. 9 din cele 10 teste noi cădeau pe codul vechi.
- **Comanda manuală**: fără adresă, clientul existent rămâne cum e; clientul nou rămâne cu adresa necompletată („-”) — tabelul de comenzi nu o arată, iar formularul de ofertă o lasă goală, de completat.
- **Baza de lucru (doar citită)**: o singură comandă manuală, CM-0001 (19.11.2026), pentru un client **nou** — nicio fișă existentă n-a fost suprascrisă și jurnalul fișelor nu are nicio golire de câmp. Nimic de readus. Clientul comenzii CM-0001 a fost creat cu adresa egală cu localitatea („Vulturu”); nu există o valoare veche — adresa reală o scrie Ionuț, dacă o vrea.

**Verificare:** `npm test` verde — **41 de fișiere, 410 teste** (10 noi; înainte, pe același cod: 40 / 400, rulare curată la începutul sesiunii); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` 7 teste, `tsc` curat; `git diff v0.4-comenzi -- server/src/modules/mot` gol. **În browser**, pe instanța de pe baza de test: comandă manuală din ecran (fără adresă — ecranul nici nu are câmpul) pentru un client existent → adresa, localitatea, e-mailul și observațiile lui rămân; a doua, cu localitatea goală → localitatea rămâne; client nou → fără adresă inventată; ofertă nouă pentru el → „Adresa lucrării” goală, de completat: 15 din 15. Capturi în `docs/verificari/S27b-capturi/`. Baza de lucru: doar citită.

**De știut:**
- **De pe pagina ofertei un câmp al fișei nu se mai poate goli, doar înlocui** — e urmarea directă a regulii (softul nu poate deosebi „lăsat gol” de „golit”). Dacă e nevoie de ștergerea unui e-mail sau a unei observații greșite, se hotărăște separat (un buton anume, nu un câmp gol).
- **Rândul unei comenzi manuale arată adresa din fișa clientului** (M10: „adresa dacă a fost scrisă”). Comanda manuală nu are o adresă a ei; dacă clientul are în fișă adresa altei lucrări, aceea apare. De hotărât dacă deranjează.
- Pe baza de lucru, 12 clienți au adresa egală cu localitatea — scrisă așa de agenți la ofertă, nu de vreo comandă manuală (în afară de clientul comenzii CM-0001).
- La prima rulare a verificării în browser scriptul meu a căutat greșit butonul „Adaugă comanda”; corectat, baza de test reîncărcată, rulat din nou de la capăt.

**Următorul pas propus:** verificarea lui Ionuț pe baza lui (S26a, S26b, S27, S27b), apoi Faza 3 — punerea în funcțiune.

## 2026-11-25 — S28: agentul vede toate comenzile (M11), adresa lucrării pe comanda manuală (BUG-18), coșul de pe fișa clientului (BUG-19)

**Obiectiv:** PLAN v0.39 S28 — lotul 4 din testarea în paralel: **M11** (`docs/MODIFICARI-S28.md` v1.2), **BUG-18** și **BUG-19** (`docs/CERERI-BUG-S25.md` v2.3). Planul aprobat de Ionuț cu trei decizii și o completare: documentele, avizul și returul rămân după regula „cine vede comanda”, fără condiție pe firmă; adresa scrisă pe comanda manuală ajunge și în fișa clientului; coșul îl au conturile care fac oferte, pe clienții lor, și Admin general; comanda manuală ține perechea localitate + adresă a lucrării.

**Rezultat:**
- **M11**: agentul vede aceeași listă de comenzi ca Administratorii — ambele firme, colegii, colaboratorii, comenzile manuale și cele neidentificate —, cu detaliul și cu evidența paleților. Are filtrul **Firma** și comutatorul **„Doar ale mele”** (implicit oprit); numărătorile din cap urmează ce e afișat. Pe comanda altuia vede tot, inclusiv comisionul recomandării, și nu are niciun buton de modificare a detaliilor; „Doc. ▾”, avizul și returul rămân, ca pe orice comandă pe care o vede. Colaboratorul, Contabilitatea, Gestiunea, ofertele și tabelul de vânzări sunt neatinse.
- **BUG-18** (migrarea 23, două coloane pe comandă, aplicată și pe baza de lucru): formularul comenzii manuale are „Localitatea lucrării” (pornește de la localitatea clientului) și „Adresa lucrării”. Tabelul de comenzi, căutarea și fișa șoferului arată localitatea și adresa comenzii, niciodată pe cele din fișa clientului; fără adresă apare doar localitatea. Adresa scrisă ajunge și în fișa clientului, cu jurnal.
- **BUG-19**: pe fișa clientului, adresa, e-mailul și observațiile au fiecare un coș; clicul cere confirmare, iar ștergerea rămâne în jurnal. Telefonul nu are coș. Adresa ștearsă apare „fără adresă”; ofertele își păstrează adresa lor.

**Verificare:** `npm test` verde — **42 de fișiere, 426 de teste** (16 noi; înainte, pe codul neschimbat: 41 / 410, rulare curată la începutul sesiunii); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` 7 teste, `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. Înaintea codului: 16 teste cădeau (12 noi și 4 vechi aduse la regula nouă). **În browser**, pe instanța de pe baza de test: lista agentului cu ambele firme, filtrul Firma, „Doar ale mele”, rândul desfășurat pe comanda altuia (comisionul la vedere, fără butoane de modificare, cu „+ Retur”, avizul și „Doc. ▾”), 390 px; comanda manuală cu localitatea și adresa lucrării, rândul ei, fișa șoferului; coșul cu confirmare pe fișa clientului, „Nu” / „Da, șterge”, fișa fără coș la agentul altei firme: **28 din 28**, din prima rulare. Capturi în `docs/verificari/S28-capturi/`. **Pe baza de lucru**, cu contul de probă, doar citit: agentul de probă (Roofshop) vede 32 de comenzi — 26 Roofshop și 6 Proroof —, are filtrul Firma cu ambele firme și „Doar ale mele”; CM-0001 arată doar „Vulturu”. Niciun cont creat, nicio parolă schimbată, nicio comandă creată sau atinsă acolo.

**De știut:**
- **Corectarea ulterioară a localității și adresei lucrării nu s-a făcut**, după regula din decizie: azi, după creare, la o comandă manuală nu se pot corecta nici numele clientului, nici localitatea, rezumatul sau totalul. Se pot schimba doar telefonul de contact, alocarea, montatorul, recomandarea și sumele de vânzare.
- **Când lucrarea e în altă localitate decât clientul**, fișa clientului primește adresa lucrării lângă localitatea clientului (ex.: clientul din Golești, lucrarea în Mărășești, Str. Probei nr. 4 → fișa: „Str. Probei nr. 4, Golești”). E aceeași regulă ca la ofertă (câmpurile clientului merg în fișă); comanda arată corect „Mărășești · Str. Probei nr. 4”.
- **Șapte teste vechi au fost schimbate**, toate din cauza regulilor noi. Patru înaintea codului: lista agentului (acum toate firmele) și trei care trimiteau adresa comenzii manuale în datele clientului (acum în „Adresa lucrării”). Trei după prima rulare a suitei complete, care a arătat că numărau comenzile văzute de agent: acum rămân pe firma lui, prin filtrul Firma. Prima rulare completă după cod a avut deci un test roșu (425 din 426); a doua e verde.
- **Câmpul vechi al cererii** (adresa în datele clientului, la comanda manuală) nu mai există; ecranul nu l-a folosit niciodată.
- Generarea clientului Prisma a dat din nou eroare la ultimul pas (serverul de lucru ține ocupat un fișier); partea necesară s-a generat. Serverul de lucru n-a fost atins.

**Următorul pas propus:** S29 — BUG-20 și BUG-21, apoi pagina ofertei pe trei file (M12), după `docs/MODIFICARI-S29.md`.

## 2026-11-26 — S29: rândul gol de la „+ Adaugă” (BUG-20), ordinea pe documente (BUG-21), pagina ofertei pe trei file (M12)

**Obiectiv:** PLAN v0.39 S29 — corecțiile **BUG-20** și **BUG-21** (`docs/CERERI-BUG-S25.md`), cu commit separat, apoi **M12**, pagina ofertei pe trei file (`docs/MODIFICARI-S29.md` v1.3, simularea v3). Planul aprobat de Ionuț cu opt propuneri și precizările lui; ecranele M12 aprobate pe capturi, cu trei retușuri.

**Rezultat:**
- **BUG-20** (commit „S29a: rândul adăugat cu „+” rămâne fără cantitate (BUG-20), produsele pe documente în ordinea de pe ecran (BUG-21)”, 25.11; migrarea 24 — un tabel nou, aplicată și pe baza de lucru): „+ Adaugă…” creează rândul fără cantitate, cu cursorul în căsuța lui; golirea cantității nu-l mai scoate, îl scoate doar coșul; rămâne după salvare și redeschidere, la locul lui. Rândurile goale se țin separat de liniile ofertei, deci nu ajung la motor, pe documente sau în formularul Bilka. Merg și la „Copiază oferta” / „Creează variantă”, în exportul „descarcă tot” și în restaurare.
- **BUG-21** (același commit): o singură funcție dă ordinea de afișare — rubrica în ordinea clasică, secțiunea ca pe ecran, lista implicită în ordinea ei, apoi produsele adăugate cu „+”. O folosesc toate documentele, lista de la retur și lista „Prețuri pe linii”. Până acum și rubricile, nu doar produsele, apăreau în ordinea completării. Ordinea salvată și cea în care liniile pleacă spre motor nu s-au schimbat.
- **M12** (commit „S29: pagina ofertei pe trei file (M12)”, 26.11): pagina ofertei are trei rânduri fixe — rândul ofertei, rândul statusurilor (toate la vedere, un clic schimbă statusul), rândul filelor — și trei file: Date generale, Produse, Prețuri și documente. Fiecare filă își ține locul; ce blochează te duce la filă și la câmp; Alt + 1 / 2 / 3; adresa ține fila. În Produse toate rubricile sunt deschise la intrare, cu lista lor întreagă; un clic pe bandă strânge / deschide, fără nicio schimbare în ofertă; bara de rubrici arată câte produse au cantitate și sare la rubrică. „Salvează” din rândul ofertei salvează tot ce e nesalvat, din orice filă. E doar așezarea ecranului: calculul, datele, statusurile și drepturile sunt cele de până acum.
- **Retușurile de la aprobare**: lista de sugestii pe nume se deschide doar cât scrii în câmpul Nume, se închide la ieșire sau la alegere și nu propune clientul de care oferta e deja legată; pe telefon fila a treia se numește „Prețuri”; în caseta „Comandă” data e 25.11.2026, nu 2026-11-25.

**Verificare:** `npm test` verde — **43 de fișiere, 434 de teste** (8 noi; înainte: 42 / 426, rulare curată la începutul sesiunii); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` 20 de teste (13 noi), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. **Inventarul paginii**, comparat automat înainte / după M12 pe cinci oferte (TST-0001 și TST-0005 pe baza de lucru, doar citite; o ofertă nouă goală, una cu produse și una comandată pe instanța de test): aceleași rubrici, aceleași rânduri în aceeași ordine, aceleași câmpuri, butoane și mesaje; de pe pagină lipsesc doar titlul „Status”, titlul „Produse” și butonul „Salvează antetul și clientul”, mutate cu bună știință. **În browser, pe instanța de test**: BUG-20 / BUG-21 18 din 18; M12 49 din 49 (rândurile fixe, filele, benzile, bara, statusul dintr-un clic, saltul la câmp, „Grupă %”, oferta comandată, 390 px); scenariile de pagina ofertei din S25–S27, cu sugestiile pe nume după retuș, 26 din 26; scenariile vechi rulate din nou: S26a 11/11, S26b 24/24, S27 11/11, S27b 15/15, S28 28/28. Pe telefon rândurile fixe ocupă 11 % din ecran (14 % în fila Produse, cu bara de rubrici). Capturi în `docs/verificari/S29-capturi/`. Pe baza de lucru: doar citit, cu contul de probă, zero scrieri.

**De știut:**
- **Rezultatul motorului pleacă spre ecran neatins**, cu ordinea de afișare alături — altfel decât în plan, ca testele care compară ofertele-model „prin ecran” să nu fie schimbate. Prima rulare completă după BUG-21 a avut șase teste roșii din cauza asta; după corecție, verde.
- **Accesorii la lungimi**: poziția fără lungimi completate e acum rând gol; până acum pleca în ofertă drept cantitate 1. Atinge zona BUG-24 din S29b; n-am mers mai departe.
- **Speciale 2 ML**: rândul golit rămâne rând și se păstrează la redeschidere (înainte redevenea rând presetat).
- **Texte noi pe pagină**: în „Livrarea de la Bilka” — „Se alege la «De comandat»…” cât nu e aleasă; sub Antet — cum se salvează.
- **Scenariile vechi**: scripturile S26a, S26b și S27 de pe baza de lucru creau oferte de probă acolo, deci nu le-am rulat din nou; purtările lor de pagina ofertei, plus cele din S25 (al cărui script nu mai exista), sunt într-un script nou, pe instanța de test. Trei scripturi vechi au fost aduse la zi (S26a — folderul de capturi; S26b — navigarea pe file; S27b — regulile din S28). Toate stau acum în `server/scripts/verificari-browser/`, fără parole în ele.
- **Defecte vechi observate, neatinse** (Claude chat le trece în lista de corecții pentru S29b): treapta afișată „D01” la rândurile salvate de speciale 2 ML după redeschidere; sistemul pluvial afișat „125 / 90” după redeschidere (văzut în cod, neverificat pe ecran).
- **Serverele de lucru** (4000 și 5173) erau oprite pe 26.11: pentru capturile cu TST-0001 am pornit o instanță temporară pe 4011 / 5176, doar pentru citire, și am oprit-o.
- Generarea clientului Prisma a dat din nou eroare la ultimul pas (serverul de lucru ținea ocupat un fișier); partea necesară s-a generat.

**Următorul pas propus:** S29b — BUG-24, BUG-25 și M14 (`docs/MODIFICARI-S29B.md`), apoi S30.

## 2026-11-26 — S29b: corecții la editorul ofertei (BUG-24, BUG-25, BUG-26, BUG-27) și ordinea finisajelor (M14)

**Obiectiv:** PLAN v0.41 S29b — corecțiile **BUG-24**, **BUG-26**, **BUG-27**, **BUG-25** (`docs/CERERI-BUG-S25.md`) și **M14**, ordinea finisajelor în listele de selecție (`docs/MODIFICARI-S29B.md` v1.4). Planul aprobat de Ionuț cu patru decizii (secțiunea „Ce a găsit Code la planul S29b și ce s-a hotărât”, 8 puncte). Două commit-uri: corecțiile, apoi M14.

**Rezultat:**
- **BUG-24 — cauza era în editor, nu în calcul** (motorul neatins). Patru defecte, toate reproduse la plan și corectate:
  - *(a) Salvarea refuzată bloca tot ce se scria după ea.* Rămâne „totul sau nimic”, dar la vedere: rândul neterminat e marcat pe loc, la ieșirea din el; cât ține refuzul, starea din rândul ofertei spune „NU e salvată”, o bandă de sub ea spune ce e de corectat și unde, un clic duce la rând, fila Produse are punctul roșu. Înainte de schimbarea statusului, de orice document (PDF-uri, formulare Bilka) și de copiere / variantă / completare / legare / preluare de prețuri, pagina trimite întâi ce e nesalvat și se oprește la rând dacă salvarea e refuzată. La plecarea din pagină apare avertizarea.
  - *(b) Două poziții cu aceeași desfășurată și culoare arătau amândouă metrii primei.* Fiecare poziție își arată metrii ei.
  - *(c) După redeschidere lista de trepte arăta „D01”, iar Finisajul sau Grosimea schimbau pe tăcute produsul în D01.* Oferta deschisă își aduce produsele din catalog ale liniilor; treapta salvată rămâne.
  - *(d) Rândul cu lungime și fără bucăți era sărit fără semn.* E marcat „incomplet” și oprește statusul, documentele și acțiunile din „⋯”. Rândurile goale de produs (BUG-20) nu opresc nimic.
  - La fel la panotajul învelitorii și la șipcă.
- **BUG-26** — rândul salvat de speciale 2 ML arată treapta lui (D05, 201–250 mm), nu D01.
- **BUG-27** — sistemul pluvial salvat apare cum e (150 / 100), iar o piesă adăugată după redeschidere intră în același sistem. Fiecare sistem își ține doar piesele lui.
- **BUG-25** — coș pe fiecare rând la lungimi, la pozițiile de șipcă și la tronsoane; coșul scoate doar rândul (ultimul rămas se golește). Eliminarea blocului întreg e în antetul lui — „Scoate accesoriul / rubrica / sistemul / învelitoarea” — și cere confirmare când blocul are ceva completat. Butonul de rând se numește „+ Adaugă rând”. Panotajul învelitorii a rămas fără coș pe rând.
- **M14** — ordinea finisajelor vine din lista de referință `ordine_finisaj` (lista de opțiuni din bază, fără migrare), schimbată din Zona tehnică → Referințe. O singură funcție o aplică în cascada învelitorii, secțiunile de sine stătătoare, accesoriile la lungimi, șipcă, sistemul pluvial și „Află preț”. Un finisaj care nu e în listă apare la sfârșit, alfabetic. **Lista nu e încă încărcată pe baza de lucru** — vezi „De știut”.

**Verificare:** `npm test` verde — **45 de fișiere, 443 de teste** (9 noi: 5 pentru corecții, 4 pentru M14; înainte: 43 / 434, rulare curată la începutul sesiunii); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **55 de teste** (35 noi; înainte 20), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. Testele au fost scrise înaintea codului și rulate întâi roșii (cele de ecran: 8 din 9 roșii pe ecranele vechi). **Formularul Bilka generat și citit înapoi** are toate rândurile de lungime × bucăți — în testul de server (`tests/ofe-s29b.test.ts`) și în browser. **În browser, pe instanța de test**: corecțiile 45 din 45 (`s29b-editor.cjs`: rândurile adăugate fără reîncărcare și după redeschidere, două poziții cu aceeași desfășurată, treapta păstrată la schimbarea finisajului, salvarea refuzată — starea, banda, punctul roșu, clicul spre rând —, oprirea la status, la PDF, la „Creează variantă” și la „Copiază oferta”, avertizarea la plecare, rândul incomplet, poziția goală care nu oprește nimic, coșul și confirmările, șipca, speciale 2 ML și pluvialul după redeschidere, telefonul la 390 px); M14 12 din 12 (`s29b-m14-finisaje.cjs`: cascada unei țigle și a unei table cutate, pluvialul, lungimile, secțiunea de sine stătătoare, șipca, „Află preț”, ordinea schimbată de Admin general). Capturile sunt în `docs/verificari/S29b-capturi/`. Baza de lucru a fost doar citită (listele din raport); nimic scris în ea.

**Listele de pe baza de lucru (doar citite, 26.11.2026):**
- *Accesorii la lungimi:* 5 oferte (IDM-0018, IDM-0026, IDM-0032, IDM-0033, MGM-0004, toate „Comandat”) — metrii salvați egali cu suma rândurilor; formularele citite înapoi au toate rândurile; nicio poziție pe D01, nicio poziție fără lungimi.
- *Sistem pluvial:* 31 de oferte; **niciun sistem cu piese de 125 și de 150 amestecate**; un singur sistem pe 150 / 100, curat.
- *Accesorii speciale pe D01:* 5 linii, toate la speciale 2 ML — **MGM-0001** („Comandat”): `ASP01MAT050` × 2 buc și × 23 buc; TST-0001, TST-0002, TST-0003 (ofertele de probă, „În lucru”): câte 125 buc. La 2 ML, D01 e și treapta pe care pornesc rândurile presetate, deci liniile MGM-0001 pot fi corecte — le compară Ionuț cu comanda făcută clasic.

**Pe ce alte căi s-ar fi putut schimba un produs pe tăcute până acum** (am căutat la toate rubricile unde selectoarele se refac la redeschidere):
- *Accesorii la lungimi* — singura cale reală: Finisajul sau Grosimea atinse după redeschidere duceau produsul pe D01. Corectată.
- *Sistem pluvial* — produsele salvate nu se schimbau, dar piesele adăugate după redeschidere intrau la 125 / 90. Corectată.
- *Speciale 2 ML* — produsul nu se schimba singur; lista arăta însă „D01”, deci cine „corecta” treapta după ochi o putea schimba cu mâna lui. Corectată afișarea.
- *Cascada învelitorii, învelitoarea secundară, secțiunile de sine stătătoare (standard, fixare), șipca* — selectoarele se refac din produsul din catalog sau din cheia salvată; **nu am găsit nicio schimbare tăcută**. La șipcă lipseau doar lățimea („? mm”) și culorile proprii ale produsului după redeschidere — vin acum din catalog.
- *Rămân, cu bună știință:* o poziție nouă la lungimi și rândurile presetate de la speciale 2 ML **pornesc pe D01** — cine scrie cantitatea fără să aleagă treapta comandă D01. Și: când se schimbă finisajul învelitorii, accesoriile deja completate **rămân pe finisajul vechi** (apar sub lista nouă, cu numele lor). Niciuna nu e schimbare tăcută, dar amândouă pot duce la un produs nedorit; le-am semnalat, nu le-am atins.

**De știut:**
- **Primele probe de la plan au ieșit greșit de curate**: „redeschiderea” din scripturile mele deschidea aceeași adresă cu „#produse”, care nu reîncarcă pagina. Refăcute cu o reîncărcare adevărată, au arătat defectul (c) și au confirmat BUG-26 și BUG-27. Scriptul nou (`s29b-editor.cjs`) reîncarcă de fiecare dată.
- **Un defect vechi al etichetei de stare**, găsit în verificare și corectat: dacă anulai o modificare (ecranul revenea exact la ce era salvat), starea rămânea „nesalvat”, deși oferta era salvată.
- **Texte schimbate pe ecran**: „eroare la salvare” → „NU e salvată”; „+ poziție” → „+ Adaugă rând”; „Scoate rândul” (care scotea toată poziția) → „Scoate accesoriul”, în antetul poziției; coșul rândului — „Scoate rândul N”.
- **Poarta salvează și Datele generale**: înainte de status / document / acțiune din „⋯”, pagina trimite și antetul și clientul, dacă erau modificate. Dacă salvarea lor se oprește (un câmp greșit, propunerea de legare a clientului), acțiunea se oprește și pagina trece în fila Date generale.
- **Avertizarea la plecare nu prinde butonul „Înapoi” al browserului** (aplicația nu poate opri acel pas fără o schimbare mai mare a rutării); prinde legăturile din aplicație, „← Oferte” și închiderea / reîncărcarea filei.
- **Secțiunile de sine stătătoare** (standard, fixare, speciale 2 ML) nu au buton de eliminare a blocului — dispar când nu mai au linii —, deci la ele n-a fost nimic de mutat sau de confirmat.
- **Sistemul pluvial cu două sisteme în aceeași culoare**: până acum fiecare secțiune își lua toate piesele cu finisajul și culoarea ei, indiferent de sistem, iar „Scoate sistemul” le scotea pe toate. Acum fiecare ține doar piesele sistemului ei.
- **Lista `ordine_finisaj` nu e încă pe baza de lucru** (26.11.2026): încărcarea celor 13 rânduri e o scriere în baza de lucru și nu mi-a fost permisă în sesiune, deci n-am făcut-o. Cât lista lipsește, finisajele apar în ordinea de până acum — nimic nu se strică, dar nici ordinea nouă nu se vede. Se încarcă de Ionuț (sau de Code, cu acordul lui) cu `npm run optiuni-liste` din `server/`: adaugă doar valorile care lipsesc din listele de opțiuni și nu atinge nimic altceva. Se poate și de mână, din Zona tehnică → Referințe → Liste de opțiuni.
- **În Zona tehnică finisajul se scrie ca text** (filtrul listei de produse, formularul produsului), nu se alege dintr-o listă — acolo n-a fost nimic de ordonat, deși fișa M14 pomenește „filtrele din Zona tehnică”.
- **După această sesiune, serverul de lucru trebuie repornit** ca să trimită ordinea finisajelor și produsele din catalog ale liniilor (dacă rulează cu `npm run dev`, se repornește singur).
- **Documentele lui Claude chat** intrate în commit: `CERERI-BUG-S25.md`, `MODIFICARI-S29B.md`, `MODIFICARI-S30.md`, `MODIFICARI-S31.md` (nou), `OBSERVATII-ECRAN.md`, `PLAN.md`.

**Următorul pas propus:** S30 (`docs/MODIFICARI-S30.md`), cu BUG-28 dacă Ionuț îl hotărăște.

## 2026-11-26 — S30, prima oprire: formularele pe necesarul vechi (BUG-28), „Înapoi” prins de avertizare (BUG-29), adresa lucrării în fișa clientului (BUG-22), corectarea comenzii manuale (BUG-23)

**Obiectiv:** PLAN S30, prima din cele două opriri hotărâte la plan (`docs/MODIFICARI-S30.md` v1.5, „Decizii la planul S30”): corecțiile **BUG-28**, **BUG-29**, **BUG-22**, **BUG-23** (`docs/CERERI-BUG-S25.md`), închise complet. **M13 (locația lucrării) pornește doar după ce spune Ionuț.**

**Rezultat:**
- **BUG-28** — la generare, fiecare formular Bilka își notează „amprenta” necesarului (produsele, culorile, cantitățile, rândurile lungime × bucăți, panotajul, tronsoanele de șipcă). Când produsele ofertei nu mai sunt cele de la generare, formularul apare în listă cu **„⚠ generat pe necesarul vechi”**, iar ecranul cere regenerarea cât niciun formular nu e la zi. O cantitate schimbată și adusă înapoi (10 → 12 → 10) nu marchează; zona B, prețurile, discounturile și rândurile goale nu contează; marcajul schimbării de livrare (M7) rămâne separat. Marcajul apare și pe comandă, în lista de documente. **La „Comandat”**, dacă formularele din listă sunt pe necesarul vechi, pagina întreabă întâi: „Regenerează” (face formulare noi și rămâne în „De comandat”) / „Continui așa” (merge mai departe). Regulile statusurilor nu s-au schimbat. Formularele dinainte de S30 rămân nemarcate. La PDF-urile de ofertă nu s-a schimbat nimic.
- **BUG-29** — (a) „Înapoi” — butonul browserului, butonul sau gestul de pe telefon — e prins de aceeași avertizare ca restul plecărilor din pagină. Întrebarea o pune acum pagina, într-o fereastră cu **„Rămân” / „Plec”**; „Rămân” lasă totul exact cum era. Legăturile, meniul și „← Oferte” trec prin același loc. (b) Un rând incomplet pune **punctul roșu** pe fila Produse, iar lângă „salvat” apare **„1 rând incomplet”**, cu clic spre rând.
- **BUG-22** — la comanda manuală, adresa lucrării intră în fișa clientului doar când localitatea lucrării e aceeași cu a clientului (fără diacritice și majuscule) sau nu e scrisă. Când diferă — și când lucrarea are localitate, iar clientul nu are — fișa rămâne cum era, iar clientul nou rămâne „fără adresă”. Comanda își ține oricum perechea ei.
- **BUG-23** — comanda manuală se corectează după creare din caseta nouă „Datele comenzii manuale” (rândul desfășurat): rezumatul, totalul în lei și în euro, localitatea și adresa lucrării, de către Administratori, Gestiune și Admin general, cât comanda nu e livrată și încasată integral. Ce s-a corectat poartă asterisc roșu în tabel; „Vezi istoric” arată valoarea inițială și fiecare schimbare, cu cine, când și de ce. Totalul nu coboară sub ce s-a încasat (refuz cu suma); restul de încasat se recalculează. Dacă există un preț de vânzare scris, ecranul spune pe loc că acela a rămas neschimbat și că se corectează din Vânzări.

**Verificare:** server `npm test` **47 de fișiere, 459 de teste** (16 noi: 6 pentru BUG-28 în `tests/ofe-s30.test.ts`, 10 pentru BUG-22 și BUG-23 în `tests/com-s30.test.ts`; înainte: 45 / 443, rulare curată la începutul sesiunii); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **70 de teste** (15 noi; înainte 55), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. Testele au fost scrise înaintea codului și rulate întâi roșii (cele 16 de server: toate roșii pe codul vechi). **În browser, pe instanța de test**, desktop și 390 px: scenariul lotului 46 din 46 (`s30-corectii.cjs` — formularul marcat după o modificare din ecran, cererea de regenerare, 10 → 12 → 10, întrebarea de la „Comandat” cu „Regenerează” și cu „Continui așa”, marcajul pe comandă; „Înapoi” fără modificări, cu salvare refuzată („Rămân”, „Plec”) și cu un rând incomplet, legătura din pagină prin aceeași fereastră, punctul roșu și mențiunea cu clic spre rând; comanda manuală introdusă din dialog cu lucrarea în localitatea clientului și în alta, fișa clientului; corectarea din ecran cu asteriscuri și „Vezi istoric”, totalul sub încasat refuzat, prețul de vânzare rămas neschimbat, agentul fără buton) și trecerea prin toate paginile 59 din 59 (`s30-toate-paginile.cjs` — fiecare legătură din meniurile Zonei tehnice și ale ofertării, cu „Înapoi” și „Înainte”, paginile cu adresă proprie încărcate direct și din listă, oferta pe fiecare filă, fișa clientului, adresele necunoscute, telefonul). Capturile sunt în `docs/verificari/S30-capturi/` (16). Baza de lucru: citită în verificări; singura scriere e migrarea 25 (o coloană goală în plus).

**Scripturile de browser dinainte (S25–S29b), rulate din nou** (cerut la plan, fiindcă BUG-29 umblă la navigarea întregii aplicații):
- `s25-s27-pagina-ofertei.cjs` 26 din 26 · `s29-bug20-21.cjs` 18 din 18 · `s29-m12.cjs` 49 din 49 · `s26a-comenzi-livrare.cjs` 11 din 11 · `s26b-ajustare-montator.cjs` 24 din 24 · `s27-tabel-comenzi.cjs` 11 din 11 · `s27b-comanda-manuala.cjs` 15 din 15 · `s29b-m14-finisaje.cjs` 12 din 12 — toate neschimbate.
- `s29b-editor.cjs` 45 din 45, cu **o verificare adaptată**: avertizarea la plecare era fereastra browserului, acum e fereastra paginii („Rămân” / „Plec”) — scriptul apasă „Rămân” în ea.
- `s28-comenzi-clienti.cjs`: la prima rulare **27 din 28** — verificarea „adresa scrisă pe comandă a ajuns și în fișa clientului” cerea regula veche, pe care BUG-22 o schimbă (lucrare în Mărășești, client din Golești). Aliniată la regula nouă („fișa clientului rămâne cum era”): **28 din 28**.

**De știut:**
- **Serverul de lucru preia singur codul în lucru** (rulează cu `npm run dev` din același folder, la fel și ecranul). De aceea **migrarea 25 a fost aplicată pe baza de lucru în timpul sesiunii, înaintea codului care o cere**, nu la final: fără coloana nouă, listele de documente de pe instanța de lucru ar fi dat eroare până la sfârșitul sesiunii. E o coloană goală în plus, inofensivă pentru codul vechi. Tot din acest motiv, cât durează o sesiune, instanța de lucru rulează cod neterminat — de hotărât dacă se ține așa.
- **Două teste vechi au fost actualizate întâi**, pe cererea scrisă a lotului: `com-s28` (BUG-18 cerea ca adresa lucrării să ajungă mereu în fișa clientului) și `com-comenzi` (lista exactă a drepturilor de pe comandă, care primește `corectie`).
- **Formularele generate până azi nu au amprentă** și nu se marchează niciodată; pe baza de lucru, la niciuna din cele 31 de oferte cu formulare istoricul nu arată o modificare de produse după generare (citit la plan).
- **Amprenta se uită doar la produsele ofertei**: dacă se schimbă șablonul Bilka al firmei sau tabela de corespondență, formularele vechi nu se marchează.
- **„Înapoi” care scoate din aplicație cu totul** (oferta deschisă direct într-o filă nouă) rămâne la avertizarea browserului, care pe telefon nu apare mereu — limita acceptată la plan. La fel închiderea și reîncărcarea filei.
- **Întrebarea de la „Comandat”** are și un al treilea buton, „Renunță” (închide fereastra fără nimic). Colaboratorul nu primește întrebarea: nu vede formularele Bilka.
- **La corectarea comenzii manuale**: sumele de vânzare, avansul și încasările rămân după regulile de azi; o adresă golită nu atinge fișa clientului; comanda încasată integral, dar nelivrată încă, se mai poate corecta (totalul nu sub încasat).
- **Texte noi pe ecran**: „⚠ generat pe necesarul vechi”; fereastra „Modificări nesalvate” cu „Rămân” / „Plec” (în locul ferestrei browserului cu OK / Anulează); „1 rând incomplet”; caseta „Datele comenzii manuale” cu „Corectează comanda”.
- **Documentele lui Claude chat** intrate în commit: `CERERI-BUG-S25.md`, `FISA-COMENZI.md`, `FISA-CONTURI.md`, `FISA-OFERTARE.md`, `MODIFICARI-S30.md`, `MODIFICARI-S31.md`, `MODIFICARI-S32.md` (nou), `PLAN.md` și simularea `design/simulari/S32-simulare-ciorna*`.

**Următorul pas propus:** a doua oprire a S30 — **M13**, locația lucrării pe ofertă, cu fila Date generale pe trei casete (V13, de hotărât de Ionuț pe capturi). Pornește când spune Ionuț.

## 2026-12-11 — S30, a doua oprire: locația lucrării pe ofertă (M13) și fila Date generale pe trei casete (V13)

**Obiectiv:** a doua oprire a S30 (`docs/MODIFICARI-S30.md` v1.5 — M13 și „Decizii la planul S30”, punctele 6 și 7), pornită de Ionuț după ce a urcat pe GitHub commit-ul primei opriri.

**Rezultat:**
- **Fila Date generale are trei casete**: **Client** (câmpul de adresă se numește acum „Adresa clientului”), **Lucrarea** (localitatea lucrării, adresa lucrării, locația lucrării) și **Antet** (data, cursurile, sursa clientului, note, lista de preț). La „Ofertă nouă” câmpul rămâne „Adresa lucrării”: acolo adresa scrisă e și a clientului, și a lucrării. **Așezarea o hotărăște Ionuț pe capturi (V13).**
- **Locația lucrării** se pune în trei feluri, cu același rezultat:
  - *link de hartă lipit* — doar http / https; altceva e refuzat cu mesaj;
  - *coordonate scrise* — `45.69612, 27.18446`, `45,69612 27,18446` sau cu grade, minute și secunde; softul face el linkul de hartă; valorile imposibile sunt refuzate; în afara României se salvează, cu avertizare;
  - *„Ia locația de aici”* — poziția aparatului apare întâi cu precizia ei („± 6 m”), apoi se salvează; peste 100 m nu se salvează și ecranul spune de ce. Butonul e stins pe adresă nesecurizată, cu explicația dedesubt; permisiunea refuzată are mesajul ei.
- **După salvare** se văd coordonatele (sau linkul), de unde vine („lipită”, „scrisă”, „GPS ± 6 m”), cine și când, „Deschide pe hartă” și coșul. Se salvează pe loc, cu butonul ei; câmpurile nesalvate din filă rămân cum sunt scrise.
- **Istoric**: de la „Transmisă”, fiecare schimbare a locației intră în istoricul ofertei; cât e „În lucru” se văd doar cine și când.
- **La „Comandat”** locația trece pe comandă, în câmpul din S23: apare în „Livrare și facturare” și pe fișa șoferului. De atunci se corectează din comandă, iar pagina ofertei o arată pe aceea, fără coș.
- **Locația merge cu adresa lucrării**: o preiau varianta și completarea; copia doar când păstrează clientul; completarea la o ofertă deja comandată o ia de pe comandă.
- Nu apare pe niciun document pentru client. Motorul e neatins.

**Verificare:** server `npm test` **48 de fișiere, 474 de teste** (15 noi, în `tests/ofe-s30-m13.test.ts`; înainte: 47 / 459, rulare curată la începutul opririi); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **83 de teste** (13 noi; înainte 70), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. Testele de server au fost scrise înaintea codului și rulate întâi roșii (13 din 15; cele două rămase verificau doar citirea coordonatelor, scrisă între timp — unul dintre ele a prins o greșeală la emisfera sudică, corectată). Testele de ecran au fost scrise înaintea componentei, dar nu au fost rulate separat roșii. **În browser, pe instanța de test**, desktop și 390 px: scenariul M13 30 din 30 (`s30-m13-locatie.cjs` — cele trei casete; linkul lipit și refuzul a ce nu e http / https; coordonatele cu virgulă zecimală, salvate cu Enter, cu linkul făcut de soft; avertizarea „în afara României”; valorile imposibile; poziția simulată a aparatului, afișată cu precizia ei și apoi salvată; poziția prea aproximativă, refuzată și de ecran, și de server; permisiunea refuzată; butonul stins pe adresa din rețea a calculatorului, nesecurizată pentru browser; coșul; câmpurile nesalvate ale filei, care rămân; locația ajunsă pe comandă și pe fișa șoferului; pagina ofertei comandate cu locația comenzii, și după corectarea ei din comandă). Capturile sunt în `docs/verificari/S30-capturi/` (17 noi, `d-01` … `d-17`). Baza de lucru: singura scriere e migrarea 26 (șapte coloane goale pe ofertă), aplicată înaintea codului.

**Scripturile de browser dinainte, rulate din nou** (se schimbă fila Date generale):
- `s25-s27-pagina-ofertei.cjs` 26 din 26 · `s29-bug20-21.cjs` 18 din 18 · `s29-m12.cjs` 49 din 49 · `s26a-comenzi-livrare.cjs` 11 din 11 · `s26b-ajustare-montator.cjs` 24 din 24 · `s27-tabel-comenzi.cjs` 11 din 11 · `s27b-comanda-manuala.cjs` 15 din 15 · `s28-comenzi-clienti.cjs` 28 din 28 · `s29b-m14-finisaje.cjs` 12 din 12 · `s30-toate-paginile.cjs` 59 din 59 · `s30-corectii.cjs` 46 din 46 — toate neschimbate.
- `s29b-editor.cjs`: la prima rulare **s-a oprit cu o eroare** la sistemul pluvial din fila Produse (lista de piese nu apăruse încă atunci când scriptul a vrut să scrie în ea) — o zonă pe care M13 nu o atinge. Rulat din nou, singur: **45 din 45**. E o întârziere a scriptului, nu o regresie; scriptul nu a fost modificat.

**De știut:**
- **V13 e construită, nu hotărâtă**: așezarea pe trei casete o decide Ionuț pe capturile `d-01` (desktop) și `d-09` (telefon). Dacă rămâne varianta veche, mutarea câmpurilor înapoi în Antet e mică.
- **„Ia locația de aici” lucrează doar pe adresă securizată**: pe adresa din rețeaua biroului (`http://…`) butonul e stins, cu explicația dedesubt; va lucra de când softul e pe `roofdata.ro`. Pe `localhost` lucrează (browserul îl socotește securizat) — acolo a fost verificat, cu poziția simulată.
- **Linkul făcut din coordonate** e de Google Maps (`https://www.google.com/maps?q=…`); pe telefon deschide aplicația de hărți. Coordonatele se țin cu 5 zecimale (cam un metru).
- **Dintr-un link lipit nu se scot coordonate**, nici când se văd în el: rămâne link.
- **Avertizarea „în afara României”** nu oprește salvarea; când perechea inversată ar pica în țară, avertizarea spune și „poate latitudinea și longitudinea sunt inversate”.
- **După „Comandat”**, dacă locația e corectată din comandă, pagina ofertei arată linkul de acolo, cu „de pe comandă” și cine a corectat-o; coordonatele și sursa inițială rămân în datele ofertei, dar nu se mai afișează.
- **Completarea la o ofertă comandată a cărei comandă nu mai are locație** pornește fără locație.
- **„Leagă ca completare la…”** (o ofertă existentă legată ulterior) nu preia locația, cum nu preia nici adresa lucrării.
- **Migrarea 26 a fost aplicată pe baza de lucru înaintea codului**, cum s-a cerut; serverul de lucru a preluat singur codul nou.
- **Documentele lui Claude chat** intrate în commit (țin de S31 și de mai târziu; nimic construit din ele): `PLAN.md` (v0.51), `CERERI-BUG-S25.md` (v2.17, BUG-33), `MODIFICARI-S31.md` (v1.3), `INTREBARI-BILKA.md`.

**Următorul pas propus:** hotărârea lui Ionuț pe capturile V13 (cele trei casete); apoi S31 (`docs/MODIFICARI-S31.md`).

## 2026-12-16 — S31, prima oprire: holțșuruburile zincate (M20), culoarea unică și „fără culoare nu se comandă” (BUG-33), lungimile pe „alege…” (BUG-30)

**Obiectiv:** prima din cele patru opriri ale S31 (`docs/MODIFICARI-S31.md` v1.5, „Decizii la planul S31”): **BUG-33**, **M20**, **BUG-30**. Următoarea (BUG-31, M18) pornește când spune Ionuț.

**Rezultat:**
- **M20** — într-o secțiune cu finisajul zincat, lista de fixare are **holțșuruburile zincate** (aceleași dimensiuni, aceeași ordine); la celelalte finisaje rămân cele în culoare. Regula stă în date: coloana `finisaj` din lista implicită (șase rânduri noi, pe ordinea 2–7). Pe formularul Bilka cele zincate merg pe aceleași rânduri ca cele în culoare, **numai pe un formular zincat**; pe unul colorat rămân „Nu au loc”. Holțșuruburile în culoare ajunse pe un formular zincat rămân pe rândul lor, cu mențiunea că se comandă pe finisajul formularului.
- **BUG-33 (a)** — unde finisajul și grosimea au o singură culoare (zincat → ZINC, Magnelis, RAL 8003, Wood 0,50), softul o pune singur, în toate cele cinci locuri cu culoare. La o ofertă salvată nimic nu se completează de la sine.
- **BUG-33 (b)** — învelitoarea fără culoare e marcată pe ecran și oprește **doar** „Comandat” și formularul Bilka, cu mesajul care o numește. Celelalte statusuri și PDF-urile merg.
- **BUG-33 (c), propunere** — secțiunea de sine stătătoare cu chiar cheia învelitorii principale nu se mai deschide; una salvată așa e semnalată și se mută la învelitoare cu un clic.
- **BUG-33 (d), propunere** — pe documente, „RAL” apare doar în fața numerelor, iar ZINC / MAGNELIS nu se mai repetă lângă finisaj.
- **BUG-30** — poziția nouă la lungimi pornește cu treapta, finisajul și grosimea pe „alege…”; cu rânduri completate și fără ele e „incomplet”.
- **Scriptul `s29b-editor`** așteaptă acum căsuța în care scrie (până la 30 de secunde), cu eroare limpede dacă nu apare.

**Verificare:** server `npm test` **49 de fișiere, 481 de teste** (7 noi, în `tests/ofe-s31a.test.ts`; înainte: 48 / 474, rulare curată la începutul opririi); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **91 de teste** (8 noi; înainte 83), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. Testele de server au fost scrise înaintea codului și rulate întâi roșii (7 din 7); cele de ecran au fost scrise înaintea componentelor, dar nu rulate separat roșii. **În browser, pe instanța de test**, desktop și 390 px: scenariul opririi 33 din 33 (`s31a-chei-culori.cjs` — IDM-0047 refăcută din ecran: T18 zincat 0,50 cu ZINC pus singur, lista de fixare cu holțșuruburile zincate, 5 cutii, o ofertă și un singur formular fără avertizări; învelitoarea fără culoare marcată, cu „Transmisă” și PDF-ul posibile și cu formularul și „Comandat” refuzate; oferta salvată fără culoare, necompletată de la sine; secțiunea de sine stătătoare cu cheia învelitorii, refuzată la deschidere și mutată la învelitoare când e deja salvată; poziția nouă la lungimi pe „alege…”, poziția incompletă, apoi ZINC pus singur; coloanele noi în Zona tehnică → Referințe). Textele PDF-ului zincat au fost citite înapoi: „T18 · zincat · 0,50 mm”, „Fixare și etanșare · zincat 0,50 mm”. Capturile sunt în `docs/verificari/S31-capturi/` (15 imagini, `e-01` … `e-16`, și PDF-ul `e-03`).

**Scripturile de browser dinainte, rulate din nou:**
- `s25-s27-pagina-ofertei.cjs` 26 din 26 · `s29-bug20-21.cjs` 18 din 18 · `s29-m12.cjs` 49 din 49 · `s26a-comenzi-livrare.cjs` 11 din 11 · `s26b-ajustare-montator.cjs` 24 din 24 · `s27-tabel-comenzi.cjs` 11 din 11 · `s27b-comanda-manuala.cjs` 15 din 15 · `s28-comenzi-clienti.cjs` 28 din 28 · `s29b-m14-finisaje.cjs` 12 din 12 · `s30-toate-paginile.cjs` 59 din 59 · `s30-m13-locatie.cjs` 30 din 30 — neschimbate.
- `s29b-editor.cjs` 45 din 45, cu așteptarea nouă (căsuța în care scrie, până la 30 de secunde) și cu pașii adaptați la BUG-30: la o poziție nouă alege și finisajul și grosimea.
- `s30-corectii.cjs`: la prima rulare **a picat** (5 verificări și o oprire) — adăuga o poziție la lungimi fără să aleagă finisajul și grosimea, pe care până la S31 le alegea softul. Cu cei doi pași adăugați (verificările neschimbate): **46 din 46**.

**De știut:**
- **Lista implicită de pe baza de lucru NU e încă la zi.** Cele șase rânduri „Holțșuruburi zincate, …” există acolo din octombrie, dar **dezactivate**, cu alt număr de ordine și fără finisaj; comanda care „adaugă doar ce lipsește” nu le atinge, iar Code nu a modificat rânduri existente fără acord. Până sunt aduse la zi, pe baza de lucru lista de fixare arată tot holțșuruburile în culoare și la zincat. Două căi: Zona tehnică → Import, cu fișierul `liste-implicite-oferta.csv` (propunerea le arată „reapărute” și „modificate”), sau Zona tehnică → Referințe → Liste implicite, de mână (ordinea 2–7, „Doar la finisajul” = zincat, activ).
- **Tabela de corespondență e încărcată pe baza de lucru**: cele șase coduri `SUZ…`, doar pe formular zincat (`npm run corespondenta-formular`, 6 rânduri adăugate).
- **Migrarea 27** a fost aplicată pe baza de lucru înaintea codului.
- **BUG-33 (c) și (d) sunt propuneri**: se hotărăsc pe capturile `e-07` … `e-09` și pe PDF-ul `e-03`.
- **Formularul Bilka al unei oferte deja comandate** se regenerează și dacă învelitoarea n-are culoare (cazul IDM-0047): oprirea e doar pentru ofertele necomandate.
- **Poziția nouă la lungimi, cât nu are treapta, finisajul și grosimea alese, nu se salvează**: dacă pleci din pagină cu ea goală, dispare; cu rânduri completate, pagina avertizează („rând incomplet”).
- **Mesajul vechi „Din lista implicită nu s-au găsit în catalog pentru această cheie: Capac coamă”** apare la cheia zincată și înainte de S31 — nu ține de acest lot.
- **Holțșuruburile în culoare pe un formular zincat** rămân pe rândul lor; mențiunea de la generare e „…pe rândul „HOLTS. …” se comandă pe finisajul formularului (zincat)”.
- **Documentele lui Claude chat** intrate în commit: `MODIFICARI-S31.md` (v1.5), `PLAN.md` (v0.53, cu hotărârea V13 notată în statusul S30), `OBSERVATII-ECRAN.md` (v1.8), `CERERI-BUG-S25.md`, `FISA-OFERTARE.md` (v1.13), `docs/import/Bilka/README.md`.

**Următorul pas propus:** hotărârea lui Ionuț pe capturi pentru BUG-33 (c) și (d); apoi oprirea 2 (BUG-31, M18), care începe cu lista ofertelor de pe baza de lucru cu accesorii pe altă cheie decât învelitoarea.

## 2026-12-21 — S31, după prima oprire: hotărârile lui Ionuț și lista implicită de pe baza de lucru

**Obiectiv:** răspunsurile lui Ionuț la raportul primei opriri — aducerea la zi a celor șase rânduri de holțșuruburi zincate din lista implicită de pe baza de lucru și notarea hotărârilor. Fără cod nou; oprirea 2 nu a pornit.

**Rezultat:**
- **Lista implicită de pe baza de lucru, adusă la zi** (cerere scrisă a lui Ionuț: doar cele șase rânduri, doar trei câmpuri). Întâi, doar citind: cele șase „Holțșuruburi în culoare, …” erau pe ordinea 2–7, active, fără finisaj. Apoi, într-o singură tranzacție, rândurile „Holțșuruburi zincate, …” (rubrica „Fixare și etanșare”, „toate învelitorile”):

  | Rândul | Înainte (ordine · finisaj · stare) | După |
  |---|---|---|
  | lemn 4,8 × 35 | 7 · — · dezactivat | 2 · zincat · activ |
  | lemn 4,8 × 20 | 8 · — · dezactivat | 3 · zincat · activ |
  | lemn 4,8 × 55 | 6 · — · dezactivat | 4 · zincat · activ |
  | lemn 4,8 × 70 | 5 · — · dezactivat | 5 · zincat · activ |
  | metal 4,8 × 19 | 11 · — · dezactivat | 6 · zincat · activ |
  | metal 4,8 × 35 | 12 · — · dezactivat | 7 · zincat · activ |

  Lista are tot 87 de rânduri; nimic altceva nu a fost atins (nici oferte, nici alte rânduri).
- **BUG-33 (c)** și **BUG-33 (d)**: hotărâte de Ionuț pe capturi — **rămân așa**.
- **BUG-33 (b) se strânge** (hotărârea lui Ionuț din 21.12.2026; `CERERI-BUG-S25.md` v2.20, `MODIFICARI-S31.md` v1.7 punctul 13, `FISA-OFERTARE.md` v1.14): învelitoarea fără culoare e „incompletă”, ca un rând incomplet — oprește toate statusurile și toate documentele. **Neconstruit**: intră la începutul opririi 2. Până atunci softul oprește doar „Comandat” și formularul Bilka.

**Verificare:** pe baza de lucru, doar citind, cu aceeași funcție din care își ia lista ecranul ofertei: la cheia **zincat · 0,50** lista de fixare are pe ordinea 2–7 cele șase holțșuruburi zincate (codurile `SUZLE408035`, `SUZLE408020`, `SUZLE408055`, `SUZLE408070`, `SUZME408019`, `SUZME408035`), iar la **mat · 0,50** pe cele în culoare (`SUC…`), ca înainte. Nicio ofertă nu a fost creată sau schimbată pentru verificare; în ecranul bazei de lucru nu s-a verificat. Testele nu au fost rulate din nou: de la suita verde a primei opriri nu s-a schimbat niciun fișier de cod.

**De știut:**
- La cheia zincată, „Capac coamă” rămâne negăsit în catalog (mesajul vechi, dinainte de S31).
- Documentele lui Claude chat intrate în commit: `CERERI-BUG-S25.md` (v2.20), `MODIFICARI-S31.md` (v1.7), `FISA-OFERTARE.md` (v1.14), `PLAN.md` (v0.54), `MODIFICARI-S33.md` (nou).

**Următorul pas propus:** oprirea 2 (BUG-31, M18), la cuvântul lui Ionuț; începe cu BUG-33 (b) strâns și cu lista, doar citită, a ofertelor de pe baza de lucru cu accesorii pe altă cheie decât învelitoarea.

## 2026-12-21 — S31, oprirea 2: accesoriile urmează cheia învelitorii (BUG-31), întrebarea la altă culoare (M18), fără culoare oferta nu merge mai departe (BUG-33 b strâns)

**Obiectiv:** a doua din cele patru opriri ale S31 (`docs/MODIFICARI-S31.md` v1.7, „Decizii la planul S31” punctele 6–8, 12 și 13): **BUG-33 (b) strâns**, **BUG-31**, **M18** și completarea de la punctul 12. Următoarea (BUG-32, M19) pornește când spune Ionuț.

**Pasul 1 (doar citire, pe baza de lucru):** cele două liste cerute — oferte necomandate cu accesorii pe altă cheie decât învelitoarea: IDM-0056 varianta 2 („Capac coamă – mat” la Gotic Grande Mat 0,50); învelitori fără culoare: IDM-0047 varianta 2 (necomandată), IDM-0047 varianta 1 și MGM-0002 (comandate, rămân neatinse); în plus MGM-0008, cu două accesorii speciale 2 ML rămase fără cheie de culoare.

**Rezultat:**
- **BUG-33 (b) strâns** — învelitoarea fără culoare e „incompletă”: oferta se salvează și se lucrează mai departe, dar **niciun status, niciun PDF și formularul Bilka** nu merg până nu se alege culoarea; mesajul numește învelitoarea. La fel accesoriul (standard, special 2 ML, de fixare) rămas fără cheie de culoare: apare acum pe ecran într-o secțiune a lui, „fără culoare”, cu alegerea culorii și „Mută la învelitoarea principală” (până acum nu se vedea deloc în editor). Ofertele comandate nu se opresc: documentele lor merg ca până acum.
- **Unde era deja așa:** la sistemul pluvial, la accesoriile la lungimi, la șipcă și la secțiunile de sine stătătoare culoarea e cerută încă de la salvare (mai strict decât regula nouă) — acolo nu a fost nimic de construit. **Corectare:** semnalarea de la pasul 1 despre șipca din IDM-0021 a fost greșită — șipca aceea are culoarea pe linie.
- **BUG-31** — la schimbarea finisajului sau a grosimii unei învelitori cu accesorii completate apare fereastra „Învelitoarea se schimbă”: „Cele N accesorii completate trec și ele pe …” · „M nu există pe cheia nouă și rămân pe loc, marcate: …” · rubricile cu culoarea lor; „Da, continuă” / „Nu” (la „Nu” învelitoarea rămâne cum era). Accesoriile trec pe același produs de pe cheia nouă, cu cantitatea lor; holțșuruburile pe perechea de pe același rând al listei; specialele 2 ML pe aceeași treaptă. Ce nu există pe cheia nouă rămâne pe loc, marcat, și oprește statusul și documentele. La schimbarea doar a culorii, accesoriile legate urmează singure.
- **Ofertele salvate cu accesorii pe altă cheie** apar marcate la deschidere (banda de sub învelitoare, rândurile din rubrică, punctul roșu pe fila Produse); cele necomandate sunt oprite și au butonul „Trece accesoriile pe cheia învelitorii” (aceeași fereastră). Nimic nu se corectează de la sine; comandatele nu se marchează și nu se schimbă. Spray-ul și corectorul nu se marchează.
- **M18** — când într-o rubrică independentă (sistem pluvial, poziție la lungimi, șipcă, secțiune de sine stătătoare, învelitoare secundară) se alege altă culoare decât a învelitorii, softul întreabă o dată: „Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa? — Da, rămâne / Nu, schimb”. După „Da”, rubrica poartă eticheta „altă culoare decât învelitoarea”, calculată din date. Nu oprește nimic. În fereastra livrării de la „De comandat”, când oferta are mai multe culori, apare rândul „Culori în comandă: …”.
- **Punctul 12** — la schimbarea culorii învelitorii, fereastra întreabă pentru fiecare rubrică independentă aflată pe altă culoare decât cea nouă, cu bifa „trece și pe RAL …”: pusă din start la cele care aveau culoarea învelitorii, nepusă la cele alese anume pe altă culoare; unde culoarea nouă nu există la rubrica aceea, rândul o spune și rubrica rămâne.

**Verificare:** server `npm test` **50 de fișiere, 489 de teste** (8 noi, în `tests/ofe-s31b.test.ts`; înainte: 49 / 481, rulare curată la începutul opririi); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **110 teste** (19 noi, în `s31b.test.tsx`; înainte 91), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` gol, fișierele etalon neatinse. **În browser, pe instanța de test**, desktop și 390 px: scenariul opririi **58 din 58** (`s31b-cheie-culoare.cjs` — învelitoarea fără culoare cu statusul și PDF-ul oprite, apoi libere cu culoarea aleasă; accesoriul special 2 ML rămas fără culoare; fereastra la schimbarea finisajului, cu rândul fără echivalent, „Nu” și „Da, continuă”; oferta salvată cu accesorii pe altă cheie, marcată, oprită, cu butonul; întrebarea și eticheta „altă culoare decât învelitoarea”; fereastra cu bife la schimbarea culorii; „Culori în comandă” la „De comandat”; oferta comandată fără marcaje); capturile `f-01` … `f-12` (cu variantele `-390`) în `docs/verificari/S31-capturi/`. Testele de ecran au fost scrise odată cu componentele; o rulare separată „întâi roșii” a testelor noi de server nu am consemnat-o, deci nu o afirm. La prima rulare completă de după partea de server a picat **un test vechi** (`ofe-formular-bilka`, BUG-1: corector lucios și mat pe aceeași ofertă) — regula mea marca spray-ul și corectorul, contrar hotărârii; am corectat regula (nu testul), apoi suita a trecut întreagă.

**Scripturile de browser dinainte, rulate din nou:**
- `s25-s27-pagina-ofertei.cjs` 26 din 26 · `s29-bug20-21.cjs` 18 din 18 · `s29-m12.cjs` 49 din 49 · `s26a-comenzi-livrare.cjs` 11 din 11 · `s26b-ajustare-montator.cjs` 24 din 24 · `s27-tabel-comenzi.cjs` 11 din 11 · `s27b-comanda-manuala.cjs` 15 din 15 · `s28-comenzi-clienti.cjs` 28 din 28 · `s29b-editor.cjs` 45 din 45 · `s29b-m14-finisaje.cjs` 12 din 12 · `s30-toate-paginile.cjs` 59 din 59 · `s30-corectii.cjs` 46 din 46 · `s30-m13-locatie.cjs` 30 din 30 — neschimbate.
- `s31a-chei-culori.cjs` (prima oprire) **33 din 33, adus la regula strânsă**: verificările lui pentru învelitoarea fără culoare spuneau regula veche („Transmisă” și PDF-ul trec, doar „Comandat” și formularul sunt refuzate); acum verifică regula nouă (niciun status, niciun PDF). La prima rulare după schimbare a picat o verificare scrisă greșit de mine (aștepta mesajul despre culoare de la formularul Bilka, dar oferta fără culoare nu mai ajunge la „De comandat”, deci formularul e oprit mai devreme, cu alt mesaj); corectată, apoi 33 din 33. Oprirea formularului la o ofertă ajunsă deja în „De comandat” e în testul de server.

**Teste vechi actualizate, pe cererea scrisă (punctul 13):** în `tests/ofe-s31a.test.ts`, testul BUG-33 (b) spune acum regula strânsă; testul M20 al holțșuruburilor în culoare pe formular zincat le pune într-o secțiune de sine stătătoare (legate de o învelitoare zincată ar fi acum „pe altă cheie” și ar opri oferta).

**De știut:**
- **Pe baza de lucru** (verificat doar citind, cu regula finală): din 34 de oferte necomandate, **trei apar oprite** — IDM-0047 varianta 2 (învelitoare fără culoare), IDM-0056 varianta 2 („Capac coamă – mat” pe altă cheie; se rezolvă din buton), MGM-0008 (două accesorii speciale 2 ML fără culoare; se alege culoarea sau se mută la învelitoare). Cele 49 de oferte comandate rămân neatinse. Nicio ofertă nu a fost schimbată.
- **Fără migrare.** Serverul de lucru preia singur codul.
- **Holțșuruburile legate de o învelitoare, dar de pe perechea cealaltă** (zincate la învelitoare în culoare sau invers) contează ca „pe altă cheie”: oferta necomandată e oprită până sunt trecute pe perechea lor (din buton).
- **Tabla / accesoriul fără produs pe cheia nouă nu se ghicește**: rămâne „fără echivalent”, marcat. La fel când pe cheia nouă ar fi mai mulți candidați.
- **Spray-ul și corectorul** nu se marchează și nu opresc nimic, dar la schimbarea finisajului învelitorii își urmează perechea (mat ↔ lucios), în fereastră — alegerea lui Code, de confirmat.
- **Întrebarea M18 vine doar la o alegere făcută de om.** Când culoarea unică a finisajului se pune singură (zincat → ZINC), softul nu întreabă; rubrica primește doar eticheta — alegerea lui Code, de confirmat.
- **Oferta fără învelitoare:** „prima culoare aleasă” e prima rubrică cu culoare în ordinea de pe ecran, nu prima în timp (ordinea în timp nu se păstrează în date).
- **Rândul „Culori în comandă”** apare și la „Comandat” apăsat direct, fără alegerea livrării (e aceeași fereastră).
- **Un accesoriu rămas fără culoare, la care se alege chiar culoarea învelitorii principale**, trece la învelitoare (nu se deschide o secțiune de sine stătătoare pe cheia ei — regula BUG-33 c).
- **Cât învelitoarea e la mijlocul alegerii** (fără produs), accesoriile ei ajung pentru moment pe server fără cheie — comportament dinainte de S31; serverul oprește statusul și documentele cu mesajul lui.

**Următorul pas propus:** oprirea 3 (BUG-32, M19), la cuvântul lui Ionuț.

## 2026-12-21 — S31, oprirea 3: PDF-urile generate pe oferta veche (BUG-32), întrebarea pe oferta transmisă (M19), totalul de pe PDF față de cel de acum (M21 c), cele două texte de pe ecran (BUG-34)

**Obiectiv:** a treia din cele patru opriri ale S31 (`docs/MODIFICARI-S31.md` v1.8, „Decizii la planul S31” punctele 9 și 14; secțiunea „M21 (c)”; `docs/CERERI-BUG-S25.md` v2.21): **BUG-34** la început, apoi **BUG-32**, **M19** și **M21 (c)**. Oprirea 4 (M16, M17) pornește doar la cuvântul lui Ionuț.

**Înainte:** cele patru fișiere din `docs/` aduse la zi de Claude chat (MODIFICARI-S31 v1.8, CERERI-BUG-S25 v2.21, FISA-OFERTARE v1.15, MODIFICARI-S33 v0.2) au fost citite și comise separat („docs: S31 după oprirea 2 — hotărârile lui Ionuț (punctul 14), BUG-34, M21 (c) în oprirea 3”). Testele „dinainte” nu au mai fost rulate o dată: față de commitul opririi 2, pe care suita completă a trecut în aceeași zi (50 de fișiere / 489 de teste, 14 etaloane, 110 teste de ecran), s-au schimbat doar aceste patru fișiere de documentație.

**Rezultat:**
- **BUG-34 (a)** — cât oferta e oprită (învelitoare fără culoare, accesorii fără culoare, accesorii pe altă cheie, rând incomplet, salvare refuzată), rândul de jos al filei Produse spune ce o oprește, cu numele de pe marcajul de sus: „Oferta e oprită: accesorii pe altă cheie — statusul și documentele nu merg până e corectat.”, cu clicul care duce la loc; la fel rezultatul din fila Prețuri („Du-mă acolo →”). „Oferta se poate comanda” apare doar când nimic nu o oprește. Numărul de formulare rămâne scris. **(b)** — „Culori în comandă: învelitoare (mat) și accesorii RAL 7016 · sistem pluvial RAL 3011”: finisajul stă lângă „învelitoare”.
- **BUG-32** — un PDF de ofertă (ofertă, rezumat, ofertă detaliată, tabel de facturare) generat înainte de o modificare apare în lista de documente cu **„⚠ generat pe oferta veche”** — pe ofertă și pe comandă. Schimbarea adusă înapoi scoate marcajul; un PDF nou e la zi, iar cel vechi rămâne marcat; cel marcat „transmis” arată ambele mențiuni. Nimic nu se șterge și nimic nu se oprește. PDF-urile dinainte de azi nu au amprentă și rămân nemarcate (pe baza de lucru: toate cele 80).
- **M21 (c)** — la generare, softul ține minte pe document totalul final scris pe el. La un PDF marcat, lista scrie lângă marcaj: „pe document: 1.520,79 lei · acum: 2.452,72 lei (+931,93 lei · +61 %)”; dacă totalul e același — „total neschimbat”; documentul fără total ținut minte primește doar marcajul. Nu oprește nimic.
- **M19** — pe o ofertă transmisă (statusul nu mai e „În lucru”, sau are un PDF marcat „transmis”), la prima modificare de produse, cantități sau prețuri softul întreabă o dată: „Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?” — **Creează variantă** / **Modific aici**. La „Modific aici” modificarea începută se face și întrebarea nu se mai repetă cât pagina rămâne deschisă (nici în fila Prețuri). La „Creează variantă” modificarea începută nu se aplică: pagina trece la varianta nouă („În lucru”, netransmisă), iar oferta transmisă rămâne neatinsă. Oferta „În lucru”, netransmisă, nu întreabă nimic.
- **Ordinea ferestrelor (punctul 14)** — când prima modificare e schimbarea finisajului, a grosimii sau a culorii învelitorii, altă culoare într-o rubrică sau „Trece accesoriile pe cheia învelitorii”, întâi vine întrebarea M19; la „Modific aici” urmează fereastra opririi 2; la „Creează variantă” nu mai urmează nimic. Niciodată două ferestre deodată.

**Migrarea 28** (aditivă): o coloană nouă, opțională, pe document — totalul de la generare. **Aplicată pe baza de lucru înaintea codului** (`prisma migrate deploy`, din sesiune; verificat apoi doar citind: coloana există, niciun document atins). Intră singură în export și în restaurare. BUG-32 nu a cerut migrare: amprenta PDF-urilor stă în coloana de la BUG-28.

**Verificare:** server `npm test` **51 de fișiere, 502 teste** (13 noi, în `tests/ofe-s31c.test.ts`, scrise și văzute roșii înaintea codului; înainte: 50 / 489); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **127 de teste** (17 noi: 13 în `s31c.test.tsx`, 4 în `s31b.test.tsx` — ordinea ferestrelor; înainte 110), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii, fișierele etalon neatinse. În browser, pe instanța de test: `s31c-pdf-vechi-transmisa.cjs` **49 din 49**, desktop și 390 px; capturile `g-01` … `g-12` (cu variantele `-390`) în `docs/verificari/S31-capturi/`.

**Scripturile de browser dinainte, rulate din nou:** `s25-s27-pagina-ofertei` 26 din 26 · `s29-bug20-21` 18 din 18 · `s29-m12` 49 din 49 · `s26a-comenzi-livrare` 11 din 11 · `s26b-ajustare-montator` 24 din 24 · `s27-tabel-comenzi` 11 din 11 · `s27b-comanda-manuala` 15 din 15 · `s28-comenzi-clienti` 28 din 28 · `s29b-m14-finisaje` 12 din 12 · `s30-toate-paginile` 59 din 59 · `s30-m13-locatie` 30 din 30 · `s31a-chei-culori` 33 din 33 — neschimbate. **Trei au fost aduse la regula M19** (modificau din ecran oferte deja transmise, iar softul întreabă acum întâi; la prima rulare au picat exact acolo): `s29b-editor` 46 din 46, `s30-corectii` 47 din 47, `s31b-cheie-culoare` 59 din 59 — răspund „Modific aici” și au câte o verificare în plus (întrebarea a venit o singură dată). În `s31b-cheie-culoare`, textul „Culori în comandă” e cel nou (BUG-34 b).

**Test vechi actualizat, pe cererea scrisă (BUG-34 b):** în `web/src/pages/oferta/s31b.test.tsx`, textele „Culori în comandă” sunt cele noi („învelitoare (mat) și accesorii RAL 7016 …”).

**Găsit și corectat pe parcurs:** când modificarea pornea cu **Enter** într-un câmp de preț, aceeași apăsare „apăsa” și butonul „Creează variantă” din fereastra abia deschisă (prins de verificarea din browser). Fereastra M19 nu mai pune cursorul pe niciun buton — se răspunde cu clic sau cu Tab; test de ecran adăugat.

**Alegerile lui Code, de confirmat:**
- **Ce intră în amprenta fiecărui PDF** (regula scrisă: „ce apare pe el din ofertă, pe tipul lui”): pe **ofertă** — clientul și lucrarea, numărul, data, varianta, cursul, TVA-ul, produsele cu cantități, prețuri, discounturi și valori, totalurile, nota, suplimentul; pe **oferta detaliată** — în plus panotajul (lungime × bucăți); pe **rezumat** — suprafețele, ce cuprinde fiecare bandă și totalul de piese, totalurile; pe **tabelul de facturare** — liniile cu prețul lor, liniile preluate din supliment, totalul de facturat. Urmare: un panotaj rescris cu aceeași suprafață (2 m × 10 → 4 m × 5) marchează doar oferta detaliată. Datele firmei, ale agentului, garanțiile și textele șablonului nu marchează nimic; nici ordinea liniilor.
- **„A fost transmisă”** = orice status în afară de „În lucru” (și „Neacceptată”, „De comandat” …) sau un PDF marcat „transmis” (formularul Bilka nu contează aici). Pe baza de lucru, doar citind: din 34 de oferte necomandate, **22** ar întreba la prima modificare (8 „Transmisă”, 9 „Neacceptată”, 4 „De comandat”, 1 „În lucru” cu PDF transmis).
- **M19 întreabă doar la produse, cantități și prețuri** (fila Produse cu tot cu zona B și grupa %, fila Prețuri). Datele din „Date generale” (client, lucrare, dată) nu întreabă — dar schimbarea lor marchează PDF-urile („total neschimbat”).
- **M19 e numai pe ecran**: serverul nu refuză modificarea unei oferte transmise (regulile statusurilor nu s-au schimbat).
- **Numele clientului corectat în fișa lui** marchează și PDF-urile comenzilor lui („generat pe oferta veche · total neschimbat”) — numele e pe document.
- **Oferta care nu se mai poate calcula** (sau a rămas fără produse): PDF-urile ei apar marcate, fără totaluri.
- **Procentul** e rotunjit la întreg; o diferență sub jumătate de procent se scrie „sub 1 %”, nu „+0 %”.
- **La tabelul de facturare** totalul ținut minte e „Total de facturat” (cu liniile preluate din supliment).
- **La salvarea refuzată**, rândul de jos spune „Oferta e oprită: oferta nu e salvată — …” (același nume ca pe marcajul de sus).

**De știut:**
- Serverul de lucru a preluat singur codul; migrarea era deja aplicată. `origin/main` era încă la `d7e7bf7` la închidere — push-ul (cu commiturile opririi 2 și 3) îl face Ionuț: `git push origin main`.
- La regenerarea clientului bazei de date, redenumirea motorului a fost refuzată (fișierul e ținut de serverul de lucru, care rulează); clientul are câmpul nou și totul merge. În `server/node_modules/.prisma/client` au rămas fișiere temporare `query_engine-windows.dll.node.tmp*` (nu sunt în git); se pot șterge când serverul de lucru e oprit.

**Următorul pas propus:** oprirea 4 (M16, M17), la cuvântul lui Ionuț.

## 2026-12-22 — S31, oprirea 4 (ultima): metoda de plată (M16), felul încasării (M17)

**Obiectiv:** a patra și ultima oprire a S31 (`docs/MODIFICARI-S31.md` v1.9: M16, M17; „Decizii la planul S31” punctele 2, 10, 11 și 16): metoda de plată pe comandă și pe fiecare sumă încasată, felul încasării, fereastra paginii la „Comandat”.

**Înainte:** cele patru fișiere din `docs/` aduse la zi de Claude chat (MODIFICARI-S31 v1.9, FISA-OFERTARE v1.16, MODIFICARI-S33 v0.3, PLAN v0.55) au fost citite și comise separat („docs: S31 după oprirea 3 — cele șapte alegeri confirmate (punctul 15), precizările pentru oprirea 4 (punctul 16)”). Testele „dinainte” nu au mai fost rulate o dată: față de commitul opririi 3, pe care suita completă a trecut cu o zi înainte (51 de fișiere / 502 teste, 14 etaloane, 127 de teste de ecran), s-au schimbat doar aceste patru fișiere de documentație.

**Rezultat:**
- **M16, lista** — numerar · card · transfer bancar (OP) e listă de referință (`metoda_plata`), nu cod: Admin general o schimbă din Zona tehnică → Referințe. Cele trei rânduri le-a scris Code în `docs/import/configurare/optiuni-liste.csv` (excepția punctuală din M16).
- **M16, la „Comandat”** — întrebarea browserului e înlocuită de o fereastră a paginii, cu textul de până acum („„Comandat” e ireversibil: oferta se îngheață …”) și câmpul opțional „Metoda de plată”. Fără alegere nu se oprește nimic. Ferestrele vin una câte una: livrarea de la Bilka → întrebarea de la BUG-28 → fereastra aceasta.
- **M16, pe comandă** — în caseta Încasări, deasupra listei: „Metoda de plată: transfer bancar (OP) [Schimbă]” — cum plătește clientul ce a rămas de plătit. O schimbă contul comenzii și Administratorul firmei, cu istoric (cine, când, ce era înainte); ceilalți o văd. La comanda manuală e câmp opțional. În tabelul de comenzi, metoda stă pe rândul mic din coloana „Încasat” („plată: transfer bancar (OP)”) — propunerea de la punctul 16.
- **M16, pe fiecare sumă** — la „+ Notează încasare” metoda pornește de la cea a comenzii și se poate schimba; la confirmarea avansului propus se alege atunci. În listă: „4.000,00 lei · Avans · numerar”.
- **M16, fișa șoferului** (ecran și PDF) — numerar: „De încasat: 8.000,00 lei · numerar”, mare; card sau transfer: „Rest: 8.000,00 lei · transfer bancar (OP) — nu se încasează la livrare”, fără evidențiere; fără metodă: ca până acum.
- **M17** — trei bife rapide lângă sumă: Avans · Plată parțială · Rest de plată (cel mult una; al doilea clic o scoate). Bifa completează singură „Ce reprezintă”; fără bifă textul se scrie de mână; fără bifă și fără text încasarea e refuzată. „Rest de plată” pe o sumă necompletată pune restul de încasat, iar sub sumă se vede cât rămâne („rămâne după această încasare: 8.000,00 lei”) — propunerea de la punctul 16. Avansul de la „Avans luat” primește singur felul „Avans”. Încasările de până acum rămân neschimbate.
- **Nu s-au atins:** statusul încasării (tot din sumele confirmate), cine notează / confirmă / anulează încasările (doar Administratorul firmei), documentele pentru client, motorul.

**Migrarea 29** (`20261222100000_metoda_plata_felul_incasarii`, aditivă): trei coloane opționale — metoda pe comandă, metoda și felul pe încasare. **Aplicată pe baza de lucru înaintea codului** (`prisma migrate deploy`, din sesiune). Înainte: 51 de comenzi, 34 de încasări, suma încasărilor 229.098,36 lei, niciuna dintre coloane; după: aceleași 51 / 34 / 229.098,36 lei, aceeași ultimă modificare de comandă, cele trei coloane goale. Intră singure în export și în restaurare (test).

**Cele trei rânduri `metoda_plata` pe baza de lucru** (încărcate din sesiune, doar rândurile acestei liste care lipseau): **înainte** — 0 rânduri `metoda_plata` (23 de rânduri în toate listele de opțiuni); **după** — 3 rânduri: 1 · numerar · activ | 2 · card · activ | 3 · transfer bancar (OP) · activ (26 în total). Celelalte liste, neatinse.

**Verificare:** server `npm test` **52 de fișiere, 525 de teste** (23 noi, în `tests/com-s31d.test.ts`; 22 scrise și văzute roșii înaintea codului, al 23-lea doar lasă datele pentru browser; înainte: 51 / 502); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **150 de teste** (23 noi, în `web/src/pages/comenzi/s31d.test.tsx`; înainte 127), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii, fișierele etalon neatinse. În browser, pe instanța de test: `s31d-plati.cjs` **36 din 36**, desktop și 390 px; capturile `h-01` … `h-12` (cu variantele `-390`) și PDF-ul fișei șoferului (`h-08-….pdf`) în `docs/verificari/S31-capturi/`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 16): `s25-s27-pagina-ofertei` 26 din 26 · `s29-bug20-21` 18 din 18 · `s26a-comenzi-livrare` 11 din 11 · `s26b-ajustare-montator` 24 din 24 · `s27-tabel-comenzi` 11 din 11 · `s27b-comanda-manuala` 15 din 15 · `s28-comenzi-clienti` 28 din 28 · `s29b-editor` 46 din 46 · `s29b-m14-finisaje` 12 din 12 · `s30-toate-paginile` 59 din 59 · `s30-m13-locatie` 30 din 30 · `s31b-cheie-culoare` 59 din 59 · `s31c-pdf-vechi-transmisa` 49 din 49 — neschimbate. **Trei au fost aduse la fereastra nouă de la „Comandat”** (apăsau „Comandat” din ecran și răspundeau întrebării browserului): `s29-m12` 50 din 50, `s30-corectii` 48 din 48 — fiecare cu o verificare în plus (fereastra a venit o singură dată; la `s30-corectii`, după întrebarea de la BUG-28) — și `s31a-chei-culori` 33 din 33. Răspund printr-un ajutor comun (`comun.cjs`: `raspundeComandat`).

**Teste vechi actualizate, pe cererea scrisă (M16):** `tests/export-restore.test.ts` — încasarea și comanda de probă poartă felul și metoda, verificate după restaurare; `tests/com-comenzi.test.ts` — lista exactă a drepturilor de pe comandă are un drept în plus (schimbarea metodei de plată; Contabilitatea nu îl are). La prima rulare completă acest test a picat exact acolo (523 din 524); adus la zi, suita e verde.

**Alegerile lui Code, de confirmat:**
- **Ce se încasează la livrare** e hotărât într-un singur loc: valoarea „numerar” a listei. Orice altă metodă — și una adăugată mai târziu de Admin general — apare pe fișă „nu se încasează la livrare”. Dacă „numerar” e redenumit în Referințe, fișa nu îl mai recunoaște: numele acesta trebuie păstrat.
- **Colaboratorul** schimbă metoda pe comenzile lui, ca agentul (fișa spune „agentul pe comenzile lui”). Admin general, Gestiunea și Contabilitatea o văd, nu o schimbă.
- **La confirmarea avansului** e un pas în plus: „Confirmă” → metoda sumei → „Confirmă încasarea”. Nimic nu e ales de la sine (metoda comenzii e pentru ce a rămas de plătit, nu pentru avans); se poate confirma și fără metodă.
- **Fereastra de la „Comandat” nu are buton implicit**: Enter nu confirmă, se răspunde cu clic (ca la fereastra M19).
- **O metodă dezactivată în Referințe** rămâne scrisă pe comenzile și încasările care o aveau, dar nu mai poate fi aleasă.
- **„depășește restul de încasat cu …”** sub sumă e doar înștiințare; nu oprește notarea (ca până acum).
- **Comanda încasată integral** rămâne pe fișa șoferului „De încasat: 0,00 lei”, ca până acum, oricare ar fi metoda.
- **Metoda pusă la „Comandat” și la comanda manuală** intră în istoricul comenzii, ca orice schimbare a ei.
- **Bifa nu calcă textul scris de mână** la „Ce reprezintă”: îl completează doar când câmpul e gol sau are numele altei bife. Când textul e chiar numele felului, în listă nu se scrie de două ori.
- **Felul încasării** e ținut ca text, cu cele trei valori fixe în cod — așa migrarea are exact cele trei coloane de la punctul 11.
- **Pe baza de lucru** s-au încărcat doar rândurile `metoda_plata`, nu tot fișierul de opțiuni (celelalte liste sunt schimbate de mână acolo).

**Găsit pe parcurs, lăsat neatins (nu ține de M16 / M17):** pe telefon (390 px), bara fixă de sus a paginii ofertei (de la M12, S29) iese cu 4 px din lățimea ecranului — pagina se poate trage puțin în lateral. E așa și fără fereastra nouă; scenariul din browser măsoară de aceea fereastra, nu pagina. De hotărât dacă intră ca BUG într-o sesiune următoare.

**De știut:**
- Serverul de lucru a preluat singur codul; migrarea era deja aplicată. După migrare, pe baza de lucru nicio comandă nu avea metodă și nicio încasare nu avea fel — nimic nu s-a completat de la sine.
- `origin/main` era la `d7e7bf7` la închidere — push-ul (cu commiturile opririlor 2, 3 și 4 și cele două de documentație) îl face Ionuț: `git push origin main`.
- La regenerarea clientului bazei de date, redenumirea motorului a fost din nou refuzată (fișierul e ținut de serverul de lucru); clientul are câmpurile noi. Fișierele temporare `query_engine-windows.dll.node.tmp*` din `server/node_modules/.prisma/client` (nu sunt în git) se pot șterge când serverul de lucru e oprit.

**Ce a rămas deschis din S31** (toate cele patru opriri sunt construite):
- alegerile de mai sus, de confirmat de Ionuț;
- **de urmărit în folosire** (punctul 15): întrebarea M19 vine și pe ofertele „Acceptată”, „Avans luat”, „De comandat” și „Neacceptată”; dacă deranjează, se restrânge la „Transmisă” și „De revizionat”, la cuvântul lui Ionuț;
- bara fixă a ofertei pe telefon (cei 4 px de mai sus);
- `docs/FISA-COMENZI.md` spune încă „de construit în S31” la M16 și M17 — o aduce la zi Claude chat;
- celelalte propuneri M21 rămân în `MODIFICARI-S33.md`; ciorna (M15) e în S32.

**Următorul pas propus:** verificarea opririi 4 de către Claude chat și Ionuț (capturile `h-01` … `h-12`), apoi S32 (ciorna), la cuvântul lui Ionuț.

## 2026-12-22 — S32, oprirea 1: ce se încasează la livrare se hotărăște din lista metodelor (M22), bara ofertei pe telefon (V14)

**Obiectiv:** prima dintre cele trei opriri ale S32 (`docs/MODIFICARI-S32.md` v1.3: M22; „Decizii la planul S32” punctele 1 și 5; `docs/OBSERVATII-ECRAN.md`: V14). Opririle 2 și 3 sunt ciorna (M15) și pornesc doar la cuvântul lui Ionuț.

**Înainte:** `docs/MODIFICARI-S32.md` v1.3 (deciziile la plan), adus la zi de Claude chat, a fost citit și comis separat („docs: S32 — deciziile la plan (trei opriri, cele șase alegeri, precizările lui Claude chat, propunerile 7 și 8)”). Testele dinainte, pe acel commit: server **52 de fișiere / 525 de teste**, **14 teste** de etalon, **150** de teste de ecran — toate verzi.

**Rezultat:**
- **M22, lista** — fiecare metodă de plată are acum, în Zona tehnică → Referințe → Liste de opțiuni, coloana **„Se încasează la livrare”**: da / nu / necompletat. Coloana apare doar pe rândurile `metoda_plata`; la celelalte liste celula e goală („—”). La pornire: numerar — da, card — nu, transfer bancar (OP) — nu. Schimbarea intră în jurnalul de modificări, ca orice schimbare din Referințe.
- **M22, fișa șoferului** (ecran și PDF) — citește bifa, nu numele metodei: **da** → „De încasat: 12.400,00 lei · numerar”, mare; **nu** → „Rest: 12.400,00 lei · transfer bancar (OP) — nu se încasează la livrare”, fără evidențiere; **softul nu știe** (comandă fără metodă, bifă necompletată, metodă care nu mai e în listă) → „De încasat: 12.400,00 lei”, mare — șoferul întreabă de bani, nu pleacă fără ei. Bifa se citește și de pe metodele dezactivate, ca o comandă veche să-și păstreze regula. Probat și invers: cu „nu” pe rândul „numerar”, fișa scrie „Rest: … · numerar — nu se încasează la livrare”; cu „da” pe „CEC”, scrie „De încasat: … · CEC”.
- **M22, rândul „Predat” din PDF** — căsuța „bani” lipsește doar unde softul știe sigur că nu se încasează la livrare (bifa „nu”): rămân „marfă” și „aviz semnat”. Unde nu știe și la comanda încasată integral, căsuța rămâne.
- **M22, redenumirea** — o metodă folosită pe o comandă sau pe o sumă încasată nu se mai poate redenumi: „Metoda e folosită pe 4 comenzi: dezactiveaz-o și adaugă alta.” (mesajul apare pe rând, sub metodă). Ordinea, bifa și dezactivarea ei se schimbă în continuare; o metodă nefolosită se redenumește; celelalte liste se redenumesc ca până acum.
- **M22, fișierul de pornire** — `docs/import/configurare/optiuni-liste.csv` are coloana opțională `incasat_la_livrare` (da / nu / gol), completată doar pe cele trei rânduri `metoda_plata` (excepția punctuală din M22). Fișierul fără coloană se citește ca până acum; o valoare greșită oprește încărcarea cu numărul rândului. Încărcarea doar adaugă ce lipsește: nu rescrie o bifă schimbată de Admin general.
- **V14** — pe telefon (390 px), bara fixă de sus a paginii ofertei nu mai iese din ecran: ține exact de la 0 la 390, pe toate cele trei file; pagina nu se mai poate trage în lateral. Pe desktop bara a rămas cum era.
- **Nu s-au atins:** metoda pe comandă și pe fiecare sumă, fereastra de la „Comandat”, felul încasării (M16 și M17), statusul încasării, documentele pentru client, motorul.

**Migrarea 30** (`20261222110000_incasat_la_livrare`, aditivă): o coloană opțională pe lista de opțiuni. **Aplicată pe baza de lucru înaintea codului** (`prisma migrate deploy`, din sesiune). Înainte: coloanele id, lista, valoare, ordine, activ; 26 de rânduri (metoda_plata 3, motiv_completare 4, ordine_finisaj 13, sursa_client 6); comenzi cu metodă: transfer bancar (OP) 1, fără metodă 50; încasări cu metodă: transfer bancar (OP) 2, fără metodă 34. După: aceleași 26 de rânduri și aceleași numărători, plus coloana nouă, goală.

**Valorile celor trei rânduri `metoda_plata` pe baza de lucru** (puse din sesiune imediat după migrare, înaintea codului; doar aceste trei rânduri, doar unde bifa era necompletată):
- **înainte** — 1 · numerar · activ · necompletat | 2 · card · activ · necompletat | 3 · transfer bancar (OP) · activ · necompletat;
- **după** — 1 · numerar · activ · **da** | 2 · card · activ · **nu** | 3 · transfer bancar (OP) · activ · **nu**.
Restul listelor și numărătorile de comenzi și încasări, neschimbate (citite din nou după).

**Verificare:** server `npm test` **53 de fișiere, 548 de teste** (23 noi, în `tests/com-s32a.test.ts`: 22 scrise înaintea codului — 17 roșii și 5 verzi de la început, adică cele în care regula veche, pe nume, dădea întâmplător același răspuns și cel care doar lasă datele pentru browser —, toate 22 verzi după cod; al 23-lea lasă oferta pentru verificarea V14; înainte: 52 / 525); **13 oferte-model la zero, 14 teste** în suita de etaloane; web `npm test` **160 de teste** (10 noi, în `web/src/pages/s32a.test.tsx`, 5 roșii înaintea codului; înainte 150), `tsc` și build curate; `git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii, fișierele etalon neatinse. În browser, pe instanța de test: `s32a-incasat-la-livrare.cjs` **25 din 25**, desktop și 390 px; capturile `a-01` … `a-07` (cu variantele `-390`) și două PDF-uri ale fișei șoferului (`a-03-….pdf`: da / nu / necompletat; `a-06-….pdf`: „numerar” trecut pe „nu”, fără căsuța „bani”) în `docs/verificari/S32-capturi/`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 17): `s25-s27-pagina-ofertei` 26 din 26 · `s29-bug20-21` 18 din 18 · `s29-m12` 50 din 50 · `s26a-comenzi-livrare` 11 din 11 · `s26b-ajustare-montator` 24 din 24 · `s27-tabel-comenzi` 11 din 11 · `s27b-comanda-manuala` 15 din 15 · `s28-comenzi-clienti` 28 din 28 · `s29b-editor` 46 din 46 · `s29b-m14-finisaje` 12 din 12 · `s30-toate-paginile` 59 din 59 · `s30-corectii` 48 din 48 · `s30-m13-locatie` 30 din 30 · `s31a-chei-culori` 33 din 33 · `s31b-cheie-culoare` 59 din 59 · `s31c-pdf-vechi-transmisa` 49 din 49 · `s31d-plati` 36 din 36. Unul singur a fost atins: în `s31d-plati`, verificarea „fereastra de la „Comandat” încape în ecran” măsoară din nou și pagina, nu doar fereastra (ocolea cei 4 px de la V14).

**Teste vechi:** `tests/com-s31d.test.ts` (cele trei cazuri ale fișei de la S31) a rămas verde **fără nicio schimbare** — în plan anunțasem că îl aduc la zi; n-a fost nevoie, fiindcă cele trei metode de pornire își poartă bifa din fișier. `tests/export-restore.test.ts` a primit trei metode de probă (da / nu / necompletat), verificate după restaurare.

**La prima rulare completă au picat două teste** (546 din 548), amândouă din cauza testului nou, nu a codului: în suita completă toate fișierele de test lucrează pe aceeași bază, unul după altul, iar testul nou (a) cerea ca lista metodelor să aibă exact cele trei rânduri de pornire, deși testul de la S31 lasă înaintea lui o metodă de probă, și (b) lăsa un rând de probă în lista „sursa clientului”, pe care `tests/ofe-preturi.test.ts` îl număra apoi. Testul nou a fost adus la zi (se uită doar la cele trei rânduri de pornire; își șterge rândul de probă), iar suita a fost rulată din nou, întreagă: verde.

**Alegerile lui Code, de confirmat:**
- **Unde softul nu știe, fișa scrie doar suma**, fără numele metodei („De încasat: 12.400,00 lei”, nu „… · CEC”) — exact ca până la S31. Numele apare lângă sumă doar când softul știe (da sau nu).
- **Refuzul redenumirii numără comenzile**, nu încasările: o comandă cu metoda pe ea și pe două sume e una singură. Se numără toate comenzile care o poartă, și cele anulate. La una singură mesajul spune „pe o comandă”; de la 20 în sus, „pe 20 de comenzi”.
- **Mutarea unei metode folosite în altă listă** e refuzată la fel ca redenumirea (ar dispărea din lista metodelor cu numele ei).
- **Bifa pe altă listă decât metodele de plată** e refuzată de server („se completează doar la metodele de plată”); pe ecran nici nu apare acolo.
- **Încărcarea fișierului de pornire nu rescrie nicio bifă** deja aflată în bază — nici una pusă de Admin general pe „necompletat”.
- **Căsuța „bani” lipsește doar în PDF**: pe ecranul fișei nu există rândul „Predat”.
- **Orice schimbare a numelui** unei metode folosite e redenumire, și una doar de literă mare / mică.

**De știut:**
- Serverul de lucru a preluat singur codul; migrarea și cele trei valori erau deja pe baza de lucru. Pentru cele trei metode de acolo fișa șoferului arată exact ca înainte (numerar se încasează, card și transfer nu).
- O metodă nouă adăugată în Referințe pornește „necompletat”: până i se pune bifa, fișa scrie „De încasat”, mare.
- La regenerarea clientului bazei de date, redenumirea motorului a fost din nou refuzată (fișierul e ținut de serverul de lucru); clientul are câmpul nou.
- Push-ul îl face Ionuț: `git push origin main` (commitul de documentație „docs: S32 — deciziile la plan…” și commitul acestei opriri).

**Următorul pas propus:** verificarea opririi 1 de către Claude chat și Ionuț (capturile `a-01` … `a-07`), apoi oprirea 2 (ciorna, partea 1 — migrarea 31), la cuvântul lui Ionuț; opririle 2 și 3 se rulează una după alta, când nu lucrează nimeni în soft.

## 2026-12-22 — S32, oprirea 2: ciorna, partea 1 (M15) și numele metodei pe fișă unde softul nu știe (punctul 9)

**Obiectiv:** a doua dintre cele trei opriri ale S32 (`docs/MODIFICARI-S32.md` v1.4: M15 — ciorna; „Decizii la planul S32” punctele 3, 4, 6, 7, 8 și 9). Întâi punctul 9, apoi ciorna: regulile de pe server (toate, inclusiv trecerea și ștergerea), butonul „Ciornă”, pagina ciornei, „Șterge ciorna”, „Ciornele mele”. Fereastra „Treci la ofertă” e la oprirea 3, care pornește doar la cuvântul lui Ionuț.

**Înainte:** cele două fișiere aduse la zi de Claude chat (`MODIFICARI-S32.md` v1.4, `FISA-COMENZI.md` v2.0) au fost citite și comise separat („docs: S32 după oprirea 1 — alegerile 2–7 confirmate, numele metodei pe fișă unde softul nu știe (punctul 9); FISA-COMENZI v2.0”). Testele dinainte: suita completă a trecut la închiderea opririi 1 (53 de fișiere / 548 de teste, 14 de etalon, 160 de ecran); de atunci s-au schimbat doar documente, așa că nu am rulat-o încă o dată înaintea lucrului.

**Rezultat — punctul 9:**
- Unde softul nu știe dacă se încasează la livrare (bifa necompletată sau metoda nu mai e în listă), dar comanda are o metodă, fișa șoferului scrie acum și numele ei: **„De încasat: 12.400,00 lei · CEC”**, mare, pe ecran și în PDF. La comanda fără metodă rămâne doar suma. Întâi testele (văzute roșii: 2 pe server, 1 pe ecran), apoi codul. Capturile: `b-01-pct9-fisa-soferului-necompletat-cu-numele-metodei` (ecran, 390 px și PDF).

**Rezultat — ciorna (M15, partea 1):**
- **Butonul „Ciornă”**, între „Află preț” și „+ Ofertă nouă” (îl au aceleași conturi care au „+ Ofertă nouă”): un clic și ești direct la produse și prețuri — fără client, fără număr. Contul fără serie de ofertă poate face ciorne. Numărul contului nu se consumă și în baza de clienți nu apare nimeni.
- **Pagina ciornei**: în locul numărului scrie „Ciornă”; rândul statusurilor lipsește — în locul lui: „Fără client, fără număr; nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după „Treci la ofertă”.” Filele rămân trei: Date generale („clientul, la trecere”), Produse, iar a treia se numește „Prețuri”. În rândul de sus: totalul, starea salvării, „← Oferte”, „Află preț”, „Șterge ciorna”; pe telefon ultimele trei stau în „⋯”. Butonul „Salvează”, „PDF ▾”, formularele și meniul ofertei nu există în ciornă (produsele se salvează singure).
- **Se lucrează ca într-o ofertă**: toate rubricile de produse, prețurile, „Grupă %”, „Află preț”, „Reîmprospătează cursul”. Totalul unei ciorne e exact totalul unei oferte cu aceleași produse (test).
- **Ce nu există până la trecere** — statusurile, PDF-urile, formularele Bilka, copierea, variantele, completările, preluarea de prețuri din altă ofertă, notițele, atașamentele, istoricul, clientul, lucrarea, antetul, montatorul — lipsește de pe ecran, iar locul lor spune „după „Treci la ofertă””. Serverul le refuză pe toate dintr-un singur loc (21 de cereri încercate în test, toate refuzate cu același mesaj; ciorna rămâne neatinsă).
- **„Pentru cine e”** (pct. 7): câmp opțional în fila Date generale („dl. Popescu, Mărășești — sună joi”), se salvează la ieșirea din câmp; apare primul pe rândul din „Ciornele mele” și lângă „Ciornă” în rândul de sus. Nu creează client și nu intră în sugestii.
- **„Ciornele mele (n)”**, sub rândul butoanelor din lista de oferte: pe fiecare rând — pentru cine e, când a fost începută (azi cu ora, altfel data), ce conține (învelitoarea și suprafața, cu cuvintele din lista de oferte), totalul, „Deschide” și coșul. Fiecare cont își vede doar ciornele lui; fără ciorne, caseta nu apare. O ciornă goală nu apare în listă, iar butonul „Ciornă” o redeschide pe ea în loc să facă alta.
- **„Șterge ciorna”** (din pagină sau coșul din listă): întreabă doar când ciorna are ceva în ea — „Ștergi ciorna (dna Ionescu, Panciu — revine luni · T18 · mat 0,50 · 7016 · 23,000 mp)? Da, șterge / Nu”; ciorna goală se șterge fără întrebare. Din bază nu se șterge nimic: ciorna rămâne marcată și nevăzută. Ofertele nu se șterg (ruta le refuză).
- **În afara tuturor listelor**: lista de oferte, numărătorile, căutarea, „Client cu mai multe oferte”, fișele clienților, sugestiile de clienți, „Preia prețuri din oferta…”, legarea ca completare, comenzile — nici pentru autor, nici pentru Administratorul firmei, nici pentru Admin general. Clientul tehnic al ciornelor nu apare la nicio căutare și n-are fișă.
- **Ciorna altui cont nu se deschide nici cu adresa ei directă**: „Oferta nu există” — și pentru Administratorul firmei și pentru Admin general.
- **„Treci la ofertă” — regula de pe server e gata și testată; butonul și fereastra vin la oprirea 3.** Ce face: clientul căutat sau creat după regulile de la „+ Ofertă nouă”, seria și numărul următor al contului (fără gol, fără dublură la două treceri deodată — testat și cu aceeași ciornă trecută de două ori în același timp: una singură reușește, un singur număr, un singur client), data și cursurile zilei, lista de prețuri a ciornei păstrată, oferta „În lucru” în listă cu aceleași produse; contul fără serie primește mesajul de azi; merge și cu o ciornă oprită (învelitoare fără culoare). Răspunsul dă totalul din ciornă lângă cel de la trecere (pct. 8).
- **Până la oprirea 3, pe ecran ciorna se folosește pentru calcul și se șterge** — nu poate deveni ofertă din ecran.
- **Nu s-au atins:** motorul și calculul prețurilor, documentele, comenzile și vânzările, numerotarea ofertelor, drumul butonului „+ Ofertă nouă”, ofertele existente.

**Migrarea 31** (`20261222120000_ciorna`, aditivă): trei coloane pe ofertă — semnul „ciornă” (implicit „nu”), momentul ștergerii, „Pentru cine e”. **Aplicată pe baza de lucru înaintea codului** (`prisma migrate deploy`, din sesiune). Starea bazei de lucru, citită înainte și după:
- **înainte** — 57 de coloane pe ofertă, niciuna a ciornei; 87 de oferte (Comandat 49, De comandat 4, În lucru 15, Neacceptată 9, Transmisă 10), ultima modificare 22.12.2026 12:12; 56 de clienți; contoarele BFL 2, CM 2, IDM 58, MGM 17, TST 5;
- **după** — 60 de coloane (cele trei noi); aceleași 87 de oferte, pe aceleași statusuri, cu aceeași ultimă modificare; 0 ciorne, 0 ciorne șterse, 0 cu „Pentru cine e”; 56 de clienți; aceleași contoare.
Din sesiune nu s-a scris nimic altceva pe baza de lucru. Clientul tehnic și contorul seriei `CIORNA` apar acolo la prima ciornă făcută din soft.

**Verificare:** server `npm test` **54 de fișiere, 573 de teste** (25 noi, în `tests/ofe-s32b.test.ts`, scrise înaintea codului și văzute roșii — toate 25; `tests/export-restore.test.ts` a primit două ciorne, una ștearsă, pe clientul tehnic); **14 teste de etalon** (cele 13 oferte-model la zero); **175 de teste de ecran** (15 noi: 14 în `s32b.test.tsx`, 1 în `s32a.test.tsx`), `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil fără avertismente noi; motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii), fișierele etalon neatinse. **În browser**, pe instanța de test, desktop și 390 px: `s32b-ciorna.cjs` **43 din 43**; capturile `docs/verificari/S32-capturi/b-01` … `b-11`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 18): `s25-s27-pagina-ofertei` 26 din 26 · `s29-bug20-21` 18 din 18 · `s29-m12` 50 din 50 · `s26a-comenzi-livrare` 11 din 11 · `s26b-ajustare-montator` 24 din 24 · `s27-tabel-comenzi` 11 din 11 · `s27b-comanda-manuala` 15 din 15 · `s28-comenzi-clienti` 28 din 28 · `s29b-editor` 46 din 46 · `s29b-m14-finisaje` 12 din 12 · `s30-toate-paginile` 59 din 59 · `s30-corectii` 48 din 48 · `s30-m13-locatie` 30 din 30 · `s31a-chei-culori` 33 din 33 · `s31b-cheie-culoare` 59 din 59 · `s31c-pdf-vechi-transmisa` 49 din 49 · `s31d-plati` 36 din 36 · `s32a-incasat-la-livrare` 25 din 25 (cu verificarea de la punctul 9).

**Alegerile lui Code, de confirmat:**
- **Exportul de firmă (Administrator) nu ia ciornele** și nici clientul tehnic — ciorna o vede doar autorul ei. Exportul complet (Admin general, copia de siguranță) și restaurarea le duc pe toate.
- **Preluarea de prețuri nu există în ciornă**, în niciun sens: nici „Preia prețuri din oferta…” în ciornă, nici ciorna ca sursă pentru o ofertă. Vine după trecere.
- **Ciorna nu scrie nimic în jurnal** (nici crearea, nici ștergerea). La trecere, jurnalul primește o singură „creare”, iar momentul creării ofertei e cel al trecerii, nu al ciornei.
- **Ciorna goală redeschisă** de buton primește data, cursul și lista de prețuri de azi; setările de preț rămase în ea (ținta de adaos) nu se ating.
- **„Pentru cine e” se salvează la ieșirea din câmp**, fără buton; cel mult 200 de caractere.
- **Întrebarea de ștergere spune ce e în ciornă cu cuvintele din lista de oferte** („T18 · mat 0,50 · 7016 · 23,000 mp + pluvial”), nu în forma din exemplul fișei („Iberic · 150 mp, sistem pluvial”) — un singur loc care descrie o ofertă, același text ca pe rândul din „Ciornele mele”.
- **În ciornă nu există butonul „Salvează”** (ca în simulare): produsele se salvează singure, iar „Pentru cine e” la ieșirea din câmp.
- **Ciorna care are doar „Pentru cine e”** apare în „Ciornele mele” cu „fără produse încă” și fără total.
- **Contul fără firmă** nu poate face ciorne („Contul nu are firmă”), ca la ofertă.
- **Punctul 9, comanda încasată integral**: „De încasat: 0,00 lei” rămâne fără numele metodei (nu mai e nimic de încasat).

**De știut:**
- **Un test de la oprirea 1 verifica baza greșită**: în `tests/export-restore.test.ts`, verificarea bifei „se încasează la livrare” după restaurare citea baza de pornire, nu pe cea restaurată — ar fi trecut și dacă restaurarea pierdea bifa. L-am îndreptat (citește baza restaurată) și trece: bifa se restaurează corect.
- **Seria „CIORNA” ca nume de rută**: cererea „pune contorul seriei CIORNA” nimerea în ruta „Pentru cine e” a ciornei; ruta se numește de aceea `/pentru-cine`, iar contorul seriei rezervate nu se poate seta (regula de 2–3 litere).
- Formatatorul automat rulat din greșeală pe patru fișiere de ecran le-a rearanjat în întregime; le-am readus la forma din git și am reaplicat doar schimbările ciornei (diferențele sunt punctuale). Cele două fișiere noi de ecran (`oferta/Ciorna.tsx`, `s32b.test.tsx`) au rămas în forma formatatorului.
- Serverul de lucru a preluat singur codul; migrarea era deja pe baza de lucru. Butonul „Ciornă” e deci la vedere și acolo: până la oprirea 3, o ciornă făcută acolo se poate doar lucra și șterge.
- La regenerarea clientului bazei de date, redenumirea motorului a fost din nou refuzată (fișierul e ținut de serverul de lucru); clientul are câmpurile noi.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 2 de către Claude chat și Ionuț (capturile `b-01` … `b-11`), apoi oprirea 3, la cuvântul lui Ionuț: fereastra „Treci la ofertă” (cu reamintirea „Pentru cine e”), telefonul, totalul din ciornă față de cel de la trecere pe ecran, închiderea sesiunii.

## 2026-12-22 — S32, oprirea 3: fereastra „Treci la ofertă”, telefonul, totalul din ciornă față de cel de la trecere — S32 închisă

**Obiectiv:** a treia și ultima oprire a S32 (`docs/MODIFICARI-S32.md` v1.5: M15 — ciorna, partea 2; „Decizii la planul S32” punctele 6, 7, 8): fereastra „Treci la ofertă” (cu reamintirea „Pentru cine e”), telefonul, totalul din ciornă față de cel de la trecere pe ecran, închiderea sesiunii.

**Înainte:** `MODIFICARI-S32.md` v1.5 (punctul 10 — cele opt alegeri de la oprirea 2, confirmate), adus la zi de Claude chat, a fost citit și comis separat („docs: S32 după oprirea 2 — cele opt alegeri confirmate (punctul 10); MODIFICARI-S32 v1.5”). Testele dinainte: suita completă a trecut la închiderea opririi 2 (54 de fișiere / 573 de teste, 14 de etalon, 175 de ecran); de atunci s-a schimbat doar acel document, așa că nu am rulat-o încă o dată înaintea lucrului.

**Rezultat:**
- **Butonul „Treci la ofertă”** e în rândul de sus al ciornei, ultimul, albastru. Pe telefon rămâne la vedere, lângă „⋯” (în „⋯”: „← Oferte”, „Află preț”, „Șterge ciorna”); bara nu iese din ecran.
- **Înainte de fereastră, pagina salvează ce e nesalvat.** Dacă salvarea e refuzată sau există un rând incomplet (lungime fără bucăți — rândul nu e în ciornă), trecerea se oprește și pagina duce la rând: „… Completează rândul sau golește-l, apoi reia „Treci la ofertă”.” Ciorna oprită din alt motiv (învelitoare fără culoare, accesorii pe altă cheie) trece — oprirea rămâne pe ofertă, ca la orice ofertă salvată.
- **Fereastra „Treci la ofertă”** („Aceleași câmpuri și aceleași reguli ca la „+ Ofertă nouă””): telefonul, numele (obligatoriu), adresa lucrării (obligatorie), localitatea, sursa clientului. E chiar formularul de client de la „+ Ofertă nouă”: la un telefon care există deja propune clientul existent; numele propune clienții contului de la 3 litere; alegerea completează datele și leagă oferta de el („Oferta se leagă de clientul existent …; datele scrise aici îi actualizează fișa”). Fără nume și adresă nu pleacă nimic.
- **Reamintirea „Pentru cine e”**, sus în fereastră, pe galben („Pentru cine e: dl. Popescu, Golești — sună joi”). Nu completează nimic în locul omului; după trecere nu se mai arată.
- **„Oferta primește”**, în fereastră, înainte de trecere: numărul următor pe seria contului („numărul IDM-0042 — următorul pe seria ta”), data de azi și cursul zilei, iar despre prețuri — „recalculate la cursul acesta — ciorna era pe 5,0000 (total în ciornă: 1.741,15 lei)” când ciorna a fost începută pe alt curs, sau „rămân cele din ciornă — cursul e același”. Citirea nu consumă niciun număr.
- **„Înapoi la ciornă”** (și tasta Esc) închide fereastra fără nimic schimbat: tot ciornă, niciun număr consumat, niciun client creat.
- **După „Treci la ofertă →”** pagina rămâne pe loc și devine pagina ofertei: numărul în titlu (cel arătat în fereastră), clientul, rândul statusurilor cu „În lucru”, „Prețuri și documente”, „PDF ▾”, „Salvează”. Sus: „Ciorna a devenit oferta ZCG-0007, „În lucru”: e în lista de oferte, cu tot ce ai lucrat în ea.” Oferta e în lista de oferte și nu mai e în „Ciornele mele”.
- **Totalul din ciornă față de cel de la trecere** (pct. 8): când diferă, oferta o spune o singură dată, sus, pe galben — „Totalul din ciornă era 1.741,15 lei; pe cursul de azi e 1.862,51 lei (+121,36 lei).” — cu „Am văzut”. La redeschiderea ofertei nu mai apare. Pe același curs nu apare deloc.
- **Contul fără serie de ofertă** deschide fereastra și își află acolo mesajul de azi („Contul nu are serie de ofertă; Administratorul o setează în Utilizatori. Ciorna rămâne în „Ciornele mele” până primești seria.”), fără număr, cu „Treci la ofertă →” oprit — înainte să completeze clientul.
- **Nu s-au atins:** regulile trecerii de pe server (cele de la oprirea 2), motorul și calculul prețurilor, documentele, comenzile și vânzările, numerotarea, drumul butonului „+ Ofertă nouă” (formularul lui de client a primit doar o formă scurtă, folosită numai în fereastră), ofertele existente.

**Fără migrare. Pe baza de lucru nu s-a scris nimic din sesiune la această oprire.** Serverul de lucru preia singur codul: de acum, ciorna făcută acolo are și „Treci la ofertă”.

**Verificare:** server `npm test` **55 de fișiere, 582 de teste** (9 noi, în `tests/ofe-s32c.test.ts`, scrise înaintea codului: 8 văzute roșii, 1 verde de la început — „după trecere «Pentru cine e» nu mai e pe ofertă”, regulă de la oprirea 2); **14 teste de etalon** (cele 13 oferte-model la zero); **185 de teste de ecran** (10 noi, în `s32c.test.tsx`), `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil fără avertismente noi (40, ca înainte); motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii), fișierele etalon neatinse. **În browser**, pe instanța de test, desktop și 390 px: `s32c-treci-la-oferta.cjs` **37 din 37**; capturile `docs/verificari/S32-capturi/c-01` … `c-08`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 19): `s25-s27-pagina-ofertei` 26 din 26 · `s29-bug20-21` 18 din 18 · `s29-m12` 50 din 50 · `s26a-comenzi-livrare` 11 din 11 · `s26b-ajustare-montator` 24 din 24 · `s27-tabel-comenzi` 11 din 11 · `s27b-comanda-manuala` 15 din 15 · `s28-comenzi-clienti` 28 din 28 · `s29b-editor` 46 din 46 · `s29b-m14-finisaje` 12 din 12 · `s30-toate-paginile` 59 din 59 · `s30-corectii` 48 din 48 · `s30-m13-locatie` 30 din 30 · `s31a-chei-culori` 33 din 33 · `s31b-cheie-culoare` 59 din 59 · `s31c-pdf-vechi-transmisa` 49 din 49 · `s31d-plati` 36 din 36 · `s32a-incasat-la-livrare` 25 din 25 · `s32b-ciorna` 43 din 43. Scriptul opririi 2 (`s32b-ciorna.cjs`) a fost adus la zi în două locuri: rândul de sus al ciornei are acum și „Treci la ofertă” (desktop și telefon). Capturile `b-03` și `b-07` din `docs/verificari/S32-capturi/` sunt cele de la oprirea 2 (fără buton) — n-au fost refăcute.

**Alegerile lui Code, de confirmat:**
- **Câmpurile ferestrei sunt cele din simulare** (telefon, nume, adresa lucrării, localitate, sursa clientului), în ordinea de la „+ Ofertă nouă” (telefonul primul), nu în cea din simulare (numele primul) — e același formular. E-mailul și observațiile clientului se completează apoi, pe ofertă.
- **Rândul despre prețuri din „Oferta primește” spune adevărul zilei**: „recalculate …” doar când cursul ciornei e altul decât cel de azi (cu cursul ciornei și totalul din ciornă alături); altfel „rămân cele din ciornă”. Simularea avea un singur text („prețurile recalculate la cursul acesta”).
- **După trecere pagina rămâne pe loc**, în fila în care erai — nu pleacă în lista de oferte și nu sare la Date generale.
- **Mențiunea totalului se închide cu „Am văzut”** sau la plecarea din pagină; nu se ține minte nicăieri (nici în istoric).
- **Contul fără serie vede fereastra cu butonul oprit** și mesajul lui, în loc să completeze clientul și să fie refuzat la sfârșit.
- **Rândul incomplet oprește trecerea** (ca la schimbarea statusului unei oferte); ciorna oprită din alt motiv trece.
- **Enter în fereastră trimite formularul** (ca la „+ Ofertă nouă”); Esc o închide.

**Ce a rămas deschis din S32:**
- **Trecerea nu are cale de întoarcere**: după „Treci la ofertă →” numărul e consumat și oferta nu se mai șterge (regula din FISA-CONTURI §6). Fereastra o spune doar în indiciul butonului („de aici nu se mai șterge”) și în Ajutor — de hotărât dacă trebuie scris la vedere, în fereastră.
- **Numărul arătat în fereastră e cel al momentului**: dacă același cont salvează altă ofertă (în altă filă) cât fereastra e deschisă, oferta primește numărul următor real, nu pe cel arătat. Fără gol și fără dublură — doar textul din fereastră rămâne în urmă.
- **Textul opririi din ciornă** e cel de la ofertă: cu un rând incomplet, în josul filei Produse scrie „Oferta e oprită: 1 rând incomplet — statusul și documentele nu merg până e corectat”, deși ciorna n-are statusuri și documente. De reformulat pentru ciornă, dacă deranjează.
- **Ciornele șterse rămân în bază** (marcate, nevăzute), la fel clientul tehnic și contorul seriei rezervate; nu există curățare — după specificație („nimic nu se șterge fizic”).
- **Ciornele nu au termen**: rămân în „Ciornele mele” până sunt șterse sau trecute; lista poate crește. Fără sortare sau căutare în ea.
- **Schimbarea filei prin ancora din adresă** (scrisă de mână, pe aceeași pagină) nu schimbă fila — comportament vechi, neatins.
- **Modul offline** (legătura din M15: „ofertă fără număr, care îl primește mai târziu”) rămâne pentru după Faza 3.
- **Capturile `b-03` și `b-07`** arată rândul de sus al ciornei fără „Treci la ofertă” (starea de la oprirea 2); starea de acum e în `c-01` și `c-05`.

**De știut:**
- **Două teste depindeau de oră**: testul de la oprirea 2 care verifica data cursului după trecere cerea „azi”, dar până la ora 13:00 cursul zilei e cel publicat în ziua precedentă — ar fi picat dimineața. Îndreptat acolo și ținut minte în testul nou (data cursului e azi sau ieri, după oră). Codul era corect.
- **Testele de ecran ale ferestrei** au fost scrise înaintea ei, dar „roșul” lor a fost doar lipsa fișierului; după scrierea ferestrei au trecut din prima, cu o singură corectură de tip în test.
- **Prima rulare a scriptului de browser: 35 din 37** — cele două picate erau așteptări greșite ale scriptului (telefonul clientului se arată cum a fost scris, cu spații); corectat scriptul, nu softul.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 3 de către Claude chat și Ionuț (capturile `c-01` … `c-08`), confirmarea alegerilor, apoi S33 — atenționări lângă preț (M21, `docs/MODIFICARI-S33.md`), cu planul întâi.

## 2026-12-23 — S32, pasul scurt de după închidere: „nu mai e cale de întoarcere” la vedere, cursorul în primul câmp, BUG-35

**Obiectiv:** cele trei lucruri hotărâte de Ionuț la închiderea S32 (`docs/MODIFICARI-S32.md` v1.6, „Decizii la planul S32” punctul 11; `docs/CERERI-BUG-S25.md` v2.22, BUG-35) — doar pe ecran: fără migrare, fără server, nimic scris pe baza de lucru, motorul neatins.

**Înainte:** cele patru documente aduse la zi de Claude chat (`MODIFICARI-S32.md` v1.6, `FISA-OFERTARE.md` v1.17, `CERERI-BUG-S25.md` v2.22, `PLAN.md` v0.58) au fost citite și comise separat („docs: S32 după oprirea 3 — cele șapte alegeri confirmate, pasul scurt de după închidere (punctul 11), BUG-35 …”). Testele dinainte: suita completă a trecut la închiderea opririi 3 (55 de fișiere / 582 de teste, 14 de etalon, 185 de ecran); de atunci s-au schimbat doar documente.

**Rezultat:**
- **„Nu mai e cale de întoarcere”, scris la vedere.** În fereastra „Treci la ofertă”, în caseta „Oferta primește”, sub listă: „După trecere nu mai e cale de întoarcere: oferta rămâne în listă, cu numărul ei, și nu se mai șterge.” — un rând obișnuit (culoarea textului din listă, nu roșu), fără bifă și fără clic în plus. Contului fără serie nu i se arată (nu are ce trece).
- **Cursorul ferestrei pornește în primul câmp — telefonul** (până acum pornea în „Nume”). Telefonul e cel care propune clientul existent.
- **BUG-35.** După trecere pagina rămâne în fila în care erai, dar urcă la începutul ei: mesajul „Ciorna a devenit oferta …” și mențiunea totalului („Totalul din ciornă era …; pe cursul de azi e … (+ …)”) sunt în ecran, pe desktop și pe telefon, oricât era derulată pagina. Urcă și când totalul e același (fără mențiune): mesajul trecerii se vede oricum.
- **Nu s-au atins:** serverul (niciun fișier de cod), regulile trecerii, motorul, documentele, comenzile, „+ Ofertă nouă”.

**Verificare:** **189 de teste de ecran** (4 noi, în `s32c.test.tsx`, scrise înaintea codului și văzute roșii — toate 4), `tsc` curat, `vite build` curat, verificarea de stil fără avertismente noi (40, ca înainte). Server `npm test` **55 de fișiere, 582 de teste** și **14 teste de etalon** — rulate din nou, deși codul de server nu s-a schimbat: s-a schimbat un fișier de test (vezi „De știut”). Motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii), fișierele etalon neatinse. **În browser**, pe instanța de test, desktop și 390 px: `s32c-treci-la-oferta.cjs` **47 din 47** (10 verificări noi). Pentru BUG-35: ciornă începută pe alt curs, pagina derulată în jos cu 900 px înaintea trecerii; după trecere pagina e la început (derularea 0), iar scriptul măsoară **poziția** celor două mesaje — amândouă întregi între marginea de jos a rândurilor fixe și marginea de jos a ecranului: pe desktop la 183–215 și 221–259 px (rândurile fixe se termină la 173, ecranul are 900), pe telefon la 193–246 și 252–310 px (rândurile fixe la 183, ecranul are 844). Capturile noi: `docs/verificari/S32-capturi/d-01` … `d-05` (`d-03` — pe telefon, pagina derulată înaintea trecerii; `d-04` — pe telefon, după trecere, cu mențiunea totalului la vedere).

**Scripturile de browser dinainte, rulate din nou** (toate cele 19): s25-s27-pagina-ofertei 26/26, s29-bug20-21 18/18, s29-m12 50/50, s26a-comenzi-livrare 11/11, s26b-ajustare-montator 24/24, s27-tabel-comenzi 11/11, s27b-comanda-manuala 15/15, s28-comenzi-clienti 28/28, s29b-editor 46/46, s29b-m14-finisaje 12/12, s30-toate-paginile 59/59, s30-corectii 48/48, s30-m13-locatie 30/30, s31a-chei-culori 33/33, s31b-cheie-culoare 59/59, s31c-pdf-vechi-transmisa 49/49, s31d-plati 36/36, s32a-incasat-la-livrare 25/25, s32b-ciorna 43/43.

**De știut:**
- **Un fișier de test de server s-a schimbat, fără niciun cod de server**: `tests/ofe-s32c.test.ts` lasă acum pentru browser trei ciorne în loc de două — a doua ciornă „pe alt curs” era necesară ca verificarea BUG-35 să se facă și pe telefon cu mențiunea totalului (o ciornă se poate trece o singură dată).
- **Verificarea din browser a BUG-35 n-a fost văzută „roșie” pe codul vechi** (nu am rulat scriptul nou pe pagina dinaintea corecturii); greșeala e cea din captura `c-07` de la oprirea 3. Testele de ecran au fost văzute roșii.
- **Capturile `c-01` … `c-08`** din `docs/verificari/S32-capturi/` au rămas cele de la oprirea 3 (fără rândul nou, cu cursorul în „Nume”); starea de acum e în `d-01` … `d-05`.
- **Data.** Codul și verificările din browser s-au făcut în seara de 22.12 (capturile arată „data de azi, 22.12.2026”); suita completă de server s-a încheiat după miezul nopții, de aceea intrarea și commitul poartă data de 23.12.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea pasului de către Claude chat și Ionuț (capturile `d-01` … `d-05`), apoi S33 — atenționări lângă preț (M21, `docs/MODIFICARI-S33.md`), cu planul întâi.

## 2026-12-23 — S33, oprirea 1 din trei: „Din ce e compus prețul” (M21 a)

**Obiectiv:** prima dintre cele trei opriri ale S33 (`docs/MODIFICARI-S33.md` v1.1, secțiunea „M21 (a)”; planul `docs/verificari/S33-plan.md`, aprobat de Ionuț cu „Decizii la planul S33”): totalul din capul paginii se poate deschide și arată din ce e compus prețul — rubrică cu rubrică, cu sumele care dau exact totalul —, cu semnul galben unde rubrica e pe altă culoare decât învelitoarea și cu rândul roșu unde rubrica oprește oferta. Fără migrare, nimic scris pe baza de lucru, motorul neatins.

**Înainte:** documentele aduse la zi de Claude chat (`MODIFICARI-S33.md` v1.1, `FISA-OFERTARE.md` v1.20, `CERERI-BUG-S25.md` v2.23 — cu BUG-36, de hotărât separat) au fost citite și comise separat („docs: planul S33 aprobat — „Decizii la planul S33”, BUG-36 …”). Testele dinainte: suita completă a trecut la ultimul commit de cod (55 de fișiere / 582 de teste, 14 de etalon, 189 de ecran); de atunci s-au schimbat doar documente.

**Rezultat:**
- **Totalul din capul paginii e buton.** Clic pe el deschide lista „Din ce e compus prețul” sub rândurile fixe, peste conținut, din orice filă; al doilea clic, clicul în afara ei sau Esc o închid. Pe telefon, atingerea totalului o deschide peste pagină, pe toată lățimea.
- **În fila „Prețuri și documente” aceeași listă stă deschisă, prima**, înaintea blocului „Rezultat”.
- **Rândurile**: câte unul pe fiecare învelitoare („Învelitoare principală”, „Învelitoare secundară 2”) și pe fiecare rubrică / grupă cu ceva în ea — accesoriile fiecărei învelitori, fiecare secțiune de sine stătătoare, fiecare sistem pluvial („Sistem pluvial A”, „B”), fiecare rubrică de șipcă, accesoriile la lungimi —, în ordinea rubricilor de pe ecran. Pe rând: numele · pe ce e (model, finisaj, grosime, culoare; „ca învelitoarea” la accesoriile ei) · cât e (mp la învelitoare, numărul de produse la rest, cantitatea cu unitatea ei la șipcă) · cât face, cu TVA, în lei.
- **Adunate, rândurile dau exact totalul din capul paginii.** Sumele sunt părți din totalul motorului (totalul nu se recalculează și nu se schimbă); restul de rotunjire se așază prin metoda celor mai mari resturi. Verificat pe cele 13 oferte-model, în cele trei moduri de prezentare, cu preț fix, cu „Grupă %” și cu ținta ca total în lei.
- **Zona B** nu e rând în adunare: stă sub total — „În afara totalului — Zona B (supliment): N linii · X lei”.
- **Semnul galben** — „altă culoare decât învelitoarea” — pe rândul rubricii și, lângă total, cu numărul rubricilor („⚠ 2 pe altă culoare”; pe telefon doar semnul, pe total). E regula din S31 (M18), judecată pe oferta salvată.
- **Rândul roșu** — rubrica ce oprește oferta, cu numele opririi („învelitoare fără culoare”, „accesorii fără culoare”, „accesorii pe altă cheie”), cu ce e de corectat și cu „Du-mă acolo”. Sunt opririle din S31, arătate și lângă preț; nu s-a adăugat și nu s-a schimbat niciuna.
- **Clic pe un rând** duce la rubrica lui, în fila Produse (o deschide dacă era strânsă).
- **Cât produsele nu sunt încă salvate**, lista o spune pe un rând („Lista arată oferta salvată — se aduce la zi după salvare.”) și arată cifrele ofertei salvate, care se adună; după salvare e la zi.
- **Unde apare**: pe ofertă în orice status (pe cea comandată doar de citit, din rezultatul salvat, fără rânduri roșii) și pe ciornă. Nu apare pe documente și nici în lista de oferte.
- **Nu s-au atins:** motorul și calculul prețurilor, totalul, documentele, regulile opririlor, statusurile.

**Verificare:** server `npm test` **56 de fișiere, 612 de teste** (30 noi, în `tests/ofe-s33a.test.ts`, scrise înaintea codului și văzute roșii) și **14 teste de etalon**; **210 de teste de ecran** (21 noi, în `s33a.test.tsx`, scrise înaintea codului și văzute roșii), `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil fără avertismente noi (40, ca înainte). Motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii), fișierele etalon neatinse. **În browser**, pe instanța de test, desktop și 390 px: `s33a-compunere.cjs` **46 / 46 verificări** — totalul ca buton, deschiderea din fiecare filă, închiderea (al doilea clic, Esc, clic în afară), suma rândurilor citită de pe ecran față de totalul din capul paginii, semnul galben, clicul pe rând, lista din fila Prețuri, mențiunea „nesalvat”, rândul roșu cu „Du-mă acolo”, Zona B, oferta comandată, ciorna, lista de oferte. Capturile: `docs/verificari/S33-capturi/a-01` … `a-08` (prima e cea de telefon).

**Scripturile de browser dinainte, rulate din nou** (toate cele 20): `s25-s27-pagina-ofertei` 26/26, `s29-bug20-21` 18/18, `s29-m12` 50/50, `s26a-comenzi-livrare` 11/11, `s26b-ajustare-montator` 24/24, `s27-tabel-comenzi` 11/11, `s27b-comanda-manuala` 15/15, `s28-comenzi-clienti` 28/28, `s29b-editor` 46/46, `s29b-m14-finisaje` 12/12, `s30-toate-paginile` 59/59, `s30-corectii` 48/48, `s30-m13-locatie` 30/30, `s31a-chei-culori` 33/33, `s31b-cheie-culoare` 59/59, `s31c-pdf-vechi-transmisa` 49/49, `s31d-plati` 36/36, `s32a-incasat-la-livrare` 25/25, `s32b-ciorna` 43/43, `s32c-treci-la-oferta` 47/47.

**De știut:**
- **Abateri mici de la plan, spuse aici:** (1) sistemul pluvial se numește mereu cu literă („Sistem pluvial A”), și când e unul singur — așa e titlul lui în fila Produse și așa e în exemplul din specificație (în plan scrisesem „fără literă când e unul singur”); (2) la două sau mai multe învelitori, accesoriile spun a cui sunt: „ca învelitoarea principală”, „ca învelitoarea secundară 2” (la una singură: „ca învelitoarea”); (3) rândul unei secțiuni de sine stătătoare se numește „Accesorii standard — de sine stătătoare”.
- **Cât costă:** lista adaugă cam 0,13 secunde la deschiderea și la fiecare salvare a unei oferte cu accesorii legate de învelitoare (verificarea opririlor citește catalogul). Măsurat pe instanța de test, pe oferta-model E11: deschiderea durează cam 0,8 s, din care cam 0,7 s erau dinainte (ordinea de afișare a liniilor, `rangDeAfisare`). Nu am atins partea veche; dacă salvarea automată pare lentă pe ofertele mari, acolo e de căutat.
- **Găsit în trecere, neatins (nu ține de S33):** pe telefon (390 px), în fila Produse, la ofertele cu învelitoare secundară, butonul „+ Adaugă accesorii speciale pentru învelitoarea secundară …” e mai lat decât ecranul (pagina se poate trage în lateral cu 28 px). Există dinainte; de trecut în `OBSERVATII-ECRAN.md` de Claude chat, dacă se hotărăște așa.
- **De văzut la oprirea 3 (d):** la o ofertă cu ținta „total cu TVA în lei”, schimbarea unei cantități nu mută totalul (rămâne suma discutată) — se mută doar părțile rubricilor. Mesajul de salt nu are deci ce spune pe asemenea oferte; e de la sine, dar merită știut.
- **Scripturile vechi, la prima rulare:** cinci dintre ele au picat, din două pricini care țineau de felul în care citeau pagina, nu de vreo regulă: totalul devenise buton (săgeata „▾” lipită de sumă, butonul numărat printre cele din rândul de sus) și eticheta galbenă din listă purta aceeași clasă ca eticheta rubricii din editor. Am potrivit ecranul, nu scripturile: suma își păstrează numele vechi înăuntrul butonului, butonul stă într-un cadru, iar eticheta din listă are numele ei. Un singur script vechi s-a schimbat, cu o singură citire: `s31c-pdf-vechi-transmisa.cjs` lua „primul bloc al filei Prețuri” drept blocul „Rezultat”; de la S33 primul bloc e lista, așa că acum ia primul bloc de după ea. După aceea lotul a fost rulat din nou în întregime, pe codul final.
- **Găsit în trecere, neatins (ține de comenzi, zonă înghețată — de hotărât de Ionuț, ca BUG):** între miezul nopții și ora 2 (ora 3 pe timp de vară), formularul „Notează încasare” propune ca dată **ziua de ieri** (`web/src/pages/comenzi/Incasari.tsx` ia data după ora universală, nu după ora României; avansul de la „Avans luat” o ia corect). Așa am dat de el: verificarea plăților din S31 (`s31d-plati.cjs`) a picat la 01:50 — suma nouă, datată cu o zi înainte, s-a așezat deasupra avansului — și a trecut neschimbată la 02:01.
- **Datele pentru browser** le lasă `tests/ofe-s33a.test.ts` (ofertele-model construite din ecran, „Rosu Alta Cheie”, „Comandata S33a”, o ciornă); scriptul schimbă o cantitate pe „Model E11”, pe baza de test.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 1 de către Claude chat și Ionuț (capturile `a-01` … `a-08`), apoi, la cuvântul lui Ionuț, oprirea 2 — M21 (b), „Față de varianta N” (cu migrarea aditivă, aplicată pe baza de lucru înaintea codului).

## 2026-12-23 — S33, trei lucruri mici, apoi oprirea 2 din trei: „Față de varianta N” (M21 b)

**Obiectiv:** după verificarea opririi 1 de către Claude chat (`docs/MODIFICARI-S33.md` v1.2, „Decizii la planul S33”, punctul 7): trei lucruri mici, cu testul înaintea codului — precizarea la (a), BUG-37, V15 —, apoi a doua oprire a S33: pe pagina unei variante, cu cât diferă de varianta din care a fost făcută și din ce vine diferența, rubrică cu rubrică. Cu migrarea aditivă, aplicată pe baza de lucru înaintea codului.

**Înainte:** documentele aduse la zi de Claude chat (`MODIFICARI-S33.md` v1.2, `FISA-OFERTARE.md` v1.21, `CERERI-BUG-S25.md` v2.24, `OBSERVATII-ECRAN.md` v1.10, `PLAN.md` v0.61) au fost citite și comise separat („docs: S33 după oprirea 1 — punctul 7 din „Decizii la planul S33” …”). Testele dinainte: suita completă verde la commitul opririi 1 (56 de fișiere / 612 teste, 14 de etalon, 210 de ecran).

### Cele trei lucruri mici (commit „S33, înaintea opririi 2: rândul fără culoare spune a cui e (precizarea la M21 a), formularele propun data după ora României (BUG-37), butoanele lungi din fila Produse încap pe telefon (V15)”)

- **Precizarea la (a):** la două sau mai multe învelitori, rândul unei grupe legate de o învelitoare spune a cui e și când nu are nicio piesă colorată — „pentru învelitoarea secundară 2” în loc de liniuță. La o singură învelitoare rămâne liniuța. Test nou în `tests/ofe-s33a.test.ts`, văzut roșu întâi.
- **BUG-37:** „Notează încasare” propune ziua după ora României, la orice oră. **Aceeași citire a datei era în alte trei formulare care propun „azi”, reparate la fel:** „Data ofertei” (Ofertă nouă), data cursului introdus de mână (Curs BNR), „Valabilă de la” (propunerea de listă de la import). Regula stă într-un singur loc (`web/src/lib/dataAzi.ts`); testul (`dataAzi.test.tsx`, 27) pune ceasul în jurul miezului nopții, iarna și vara, și păzește ca niciun ecran să nu mai ia „azi” din ora universală.
  **Nereparate, de hotărât de Ionuț** (nu propun o dată într-un formular): filtrele de perioadă din **Oferte, Comenzi și Vânzări** — „Luna aceasta” și „Anul acesta” pornesc de la **ultima zi a lunii trecute** (30.11 în loc de 01.12), la orice oră, iar între miezul nopții și ora 2 (3 vara) „până la” e ziua de ieri; „acum 5 minute / ieri” din liste și numele propus al listei de la import merg după ceasul aparatului (corecte pe un aparat pus pe ora României). Serverul ia peste tot „azi” după ora României.
- **V15:** pe telefon, butoanele „+ Adaugă accesorii speciale pentru învelitoarea secundară (…)” și „+ Adaugă accesorii pentru învelitoarea secundară (…)” (al doilea ieșea și mai mult, până la 458 px) nu mai ies din ecran — textul se rupe pe două rânduri. Captura `a-09`.
- Verificat la commit: 56 de fișiere / 613 teste de server, 14 de etalon, 237 de teste de ecran, `s33a-compunere.cjs` 49 din 49.

### Migrarea 32, pe baza de lucru — înainte și după

`20261223100000_varianta_din` — o coloană nouă pe ofertă (`variantaDinId`: din ce variantă a fost făcută), indexul ei și legătura spre ofertă. Aditivă; aplicată cu `npx prisma migrate deploy` înaintea codului care o cere (serverul de lucru preia singur codul în lucru).

| | Înainte | După |
|---|---|---|
| Coloane pe tabela ofertelor | 60 (fără `variantaDinId`) | 61 (ultima: `variantaDinId`) |
| Oferte | 87 | 87 |
| Variante (versiune peste 1) | 5 | 5 |
| Ultima modificare a unei oferte | 2026-12-22T12:12:51.044Z | aceeași |
| Oferte cu `variantaDinId` completat | — | 0 |
| Migrări aplicate | 31 (ultima: `20261222120000_ciorna`) | 32 (ultima: `20261223100000_varianta_din`) |

Nimic altceva nu s-a scris pe baza de lucru. Cele 5 variante existente rămân cu coloana goală: se compară cu varianta dinainte, iar caseta o spune.

### Oprirea 2 — rezultat

- **Lângă total, pe pagina unei variante:** „+1.980,20 lei față de varianta 1” (sau „−…”, sau „același total ca varianta 1”). Clicul duce la casetă, în fila „Prețuri și documente”.
- **Pe telefon:** diferența stă pe al doilea rând al butonului de total („+1.980,20 · față de v1”); atingerea totalului deschide lista de la (a), care pe o variantă are deasupra legătura „Față de varianta 1 — vezi diferențele” (duce la casetă).
- **Caseta „Față de varianta N”** stă prima în fila „Prețuri și documente”, înaintea listei „Din ce e compus prețul”. Rândurile sunt cele de la (a), din amândouă variantele: rubrica · varianta de bază (pe ce e, cât e, suma) · aceasta · diferența în lei. Pe telefon cele două variante stau una sub alta („v1” / „v2”).
- **Ce s-a schimbat e scos în evidență** pe galben, pe amândouă părțile (model, finisaj, grosime, culoare, suprafață, număr de produse). Sub accesoriile legate de învelitoarea căreia i s-a schimbat cheia: „au urmat învelitoarea”.
- **„Neschimbat” doar când rândul e la fel la ban** (aceleași produse și cantități, același „pe ce e”, aceeași sumă). Altfel: „aceleași produse și cantități — alt preț”, „alte cantități”, „alte produse”. Rubricile care sunt doar într-una dintre variante: „nu era în varianta 1 → adăugat”, respectiv „scos”.
- **Rândul de total:** totalul variantei de bază, al acesteia, diferența în lei și în procente (întreg, ca la M21 (c); „sub 1 %”). **Diferențele de pe rânduri, adunate, dau diferența de total — la ban**, iar aceasta e diferența dintre totalurile din capul celor două pagini.
- **Rând roșu** când rubrica din varianta aceasta oprește oferta (cazul din 19.12: accesoriile rămase pe finisajul vechi), cu „Du-mă acolo”.
- **Rânduri galbene** când o parte din diferență nu vine din produse: variantele sunt pe curs sau pe dată de curs diferite („Varianta 1 e pe cursul 5,0921 (12.12.2026), varianta 2 pe 5,3485 (22.12.2026): …”); același produs are alt preț de bază în cele două variante (fără cifre — prețul de bază nu pleacă spre agent); adaosul real diferă cu peste 0,05 puncte procentuale.
- **Cu ce se compară:** cu varianta din care a fost făcută (varianta 3 făcută din a 2-a — cu a 2-a; făcută din prima — cu prima). Variantele făcute înainte de azi: cu varianta dinainte, iar caseta o spune — „softul nu știe din ce variantă a fost făcută; compar cu varianta 1” (fără dată în text). „Deschide varianta N” duce la ea. Pe varianta 1 și pe ciornă nu apare nimic.
- **Doar compară:** nimic nu se scrie în niciuna dintre variante (verificat: aceeași „ultimă modificare” înainte și după).
- **Coloana nouă intră în export și în restaurare** (`tests/export-restore.test.ts`: o variantă care își ține minte baza trece prin export și restaurare).
- **Nu s-au atins:** motorul și calculul prețurilor, totalurile, regula „Creează variantă” (în afara coloanei noi) și întrebarea de la oferta transmisă (M19), documentele.

**Verificare:** server `npm test` **57 de fișiere, 636 de teste** (23 noi în `tests/ofe-s33b.test.ts`, scrise înaintea codului; o completare în `tests/export-restore.test.ts`) și **14 teste de etalon**; **250 de teste de ecran** (13 noi, în `s33b.test.tsx`, scrise înaintea codului), `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil cu 38 de avertismente (ca după cele trei lucruri mici; niciunul nou). Motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii), fișierele etalon neatinse. **În browser**, pe instanța de test, desktop și 390 px: `s33b-fata-de-varianta.cjs` **48 din 48** — prima captură e cea de telefon (`b-01`); diferența de lângă total, legătura din listă, caseta (prima în filă, sub rândurile fixe), evidențierile, „au urmat învelitoarea”, „neschimbat”, suma diferențelor citită de pe ecran față de totalurile celor două pagini, „Deschide varianta 1”, nimic pe varianta 1, varianta 3 față de a 2-a, rândul roșu cu „Du-mă acolo”, rubrica scoasă, varianta veche cu mențiunea ei, rândul galben al cursului, „doar compară”. Capturile `b-01` … `b-08` în `docs/verificari/S33-capturi/`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 20, plus cel de la oprirea 1): `s25-s27-pagina-ofertei` 26 din 26; `s29-bug20-21` 18 din 18; `s29-m12` 50 din 50; `s26a-comenzi-livrare` 11 din 11; `s26b-ajustare-montator` 24 din 24; `s27-tabel-comenzi` 11 din 11; `s27b-comanda-manuala` 15 din 15; `s28-comenzi-clienti` 28 din 28; `s29b-editor` 46 din 46; `s29b-m14-finisaje` 12 din 12; `s30-toate-paginile` 59 din 59; `s30-corectii` 48 din 48; `s30-m13-locatie` 30 din 30; `s31a-chei-culori` 33 din 33; `s31b-cheie-culoare` 59 din 59; `s31c-pdf-vechi-transmisa` 49 din 49; `s31d-plati` 36 din 36; `s32a-incasat-la-livrare` 25 din 25; `s32b-ciorna` 43 din 43; `s32c-treci-la-oferta` 47 din 47; `s33a-compunere` 49 din 49.

**De știut:**
- **Abateri mici de la simulare, spuse aici:** (1) subsolul casetei spune „Curs și prețuri de bază: aceleași în amândouă variantele (…)”, nu „Curs și listă de preț …” — după alegerea 11 din plan, softul verifică prețurile de bază ale produselor, nu numele listei (care azi nu spune adevărul, BUG-36); (2) legătura „Față de varianta 1 — vezi diferențele” stă deasupra listei de la (a) și pe desktop, nu doar pe telefon; (3) pe rândul „neschimbat”, coloana variantei acesteia spune „neschimbat” și suma, fără să repete „pe ce e” (ca în simulare).
- **Rândul roșu și „pe ce e”:** la accesoriile rămase pe finisajul vechi, coloana variantei arată cheia învelitorii (așa e rândul și în lista de la (a) — grupa e „a învelitorii”); ce e greșit spune textul roșu de sub rând (care accesorii, pe ce cheie).
- **Diferențe de câțiva bani la rubrici neatinse:** o variantă păstrează adaosul real al bazei, nu prețurile ei; după ce se schimbă învelitoarea, și celelalte rubrici se pot muta cu câțiva bani. Caseta le arată cinstit — „aceleași produse și cantități — alt preț” —, nu „neschimbat”.
- **Restaurarea în doi pași** a coloanei noi urmează regula celorlalte legături ale ofertei spre ea însăși; testul verifică drumul întreg (export → restaurare), dar nu a putut fi văzut roșu pentru ordinea pașilor — la puține oferte baza primește totul într-o singură instrucțiune.
- **Cât costă:** comparația nu se vede la măsurătoare — pe instanța de test, deschiderea variantei 2 (cu comparație) durează cam 0,57 s, a variantei 1 (fără) cam 0,58 s (mediana a 8 deschideri; diferențele sunt sub zgomotul măsurătorii). Pentru comparație se mai calculează o dată varianta de bază; partea scumpă a deschiderii rămâne cea veche (ordinea de afișare a liniilor).
- **Găsit la verificarea de 390 px, neatins — de hotărât (ca V14 / V15):** pe telefon, la o ofertă **oprită** (mențiunea roșie „accesorii pe altă cheie” în rândul de sus), rândul de sus e mai lat decât ecranul și butonul „Salvează” iese în parte din el; numărul ofertei nu mai are loc deloc. Există dinainte de oprirea 2 (măsurat fără rândul nou: pagina are 425 px pe un ecran de 390); al doilea rând al butonului de total o mai lățește cu 13 px (438 px) când diferența e mai lată decât totalul. La variantele care nu sunt oprite rândul de sus ține exact cât ecranul (390 px, verificat). Se vede în captura `b-03`. Propunere: pe telefon mențiunea roșie se scurtează (rămâne punctul roșu de pe fila „Produse”, care există deja).
- **BUG-36 nu s-a construit** (prețurile de bază la salvarea produselor) — rămâne de hotărât separat; rândul galben „alt preț de bază” îl face vizibil pe o variantă.
- **De hotărât înaintea opririi 3 (d):** la o ofertă cu ținta „total cu TVA în lei”, schimbarea unei cantități nu mută totalul — mesajul de salt nu are ce spune pe asemenea oferte.
- **Datele pentru browser** le lasă `tests/ofe-s33b.test.ts` („Variante S33b” cu trei variante, „Varianta Veche S33b”).
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 2 de către Claude chat și Ionuț (capturile `b-01` … `b-08`), hotărârile de mai sus, apoi, la cuvântul lui Ionuț, oprirea 3 — M21 (d), mesajul de salt al totalului.

## 2026-12-23 — S33, două lucruri mici, apoi oprirea 3 din trei: mesajul de salt al totalului (M21 d)

**Obiectiv:** după verificarea opririi 2 de către Claude chat (`docs/MODIFICARI-S33.md` v1.3, „Decizii la planul S33”, punctul 8): două lucruri mici, cu testul înaintea codului — V16 și BUG-38 —, apoi a treia oprire a S33: când o cantitate care era deja completată e schimbată și totalul sare cu peste prag, pagina o spune sus, cu rândul și cu cifrele. La ofertele cu ținta „total cu TVA în lei”, saltul se judecă pe costul de achiziție. Pragul stă doar în bază.

**Înainte:** documentele aduse la zi de Claude chat (`MODIFICARI-S33.md` v1.3, `FISA-OFERTARE.md` v1.22, `CERERI-BUG-S25.md` v2.25, `OBSERVATII-ECRAN.md` v1.11) au fost citite și comise separat („docs: S33 după oprirea 2 — punctul 8 din „Decizii la planul S33” …”). Testele dinainte: suita completă verde la commitul opririi 2 (57 de fișiere / 636 de teste, 14 de etalon, 250 de ecran).

### Cele două lucruri mici (commit „S33, înaintea opririi 3: pe telefon rândul de sus al ofertei oprite ține cât ecranul (V16), filtrele „Luna aceasta / Anul acesta” după ora României (BUG-38)”)

- **V16:** pe telefon, la oferta oprită, în rândul de sus rămâne doar semnul roșu „●”, pe butonul de total; mențiunea roșie cu numele opririi („accesorii pe altă cheie”) nu mai stă acolo — numele se citește pe rândul roșu al listei deschise din total și în fila „Produse”, care își păstrează punctul roșu. Tot pe telefon, varianta se scrie scurt lângă număr („· v3”). Pe desktop nu s-a schimbat nimic. Testul de ecran (`s33v16.test.tsx`, 3) a fost văzut roșu întâi; ce se vede pe fiecare lățime hotărăște foaia de stil și e măsurat în browser.
  **Abatere mică, de știut:** doar scurtarea variantei nu ajungea — la varianta 2, „ZEG-0012 · v2” rămânea tăiat cu 9 px lângă un total cu semnul galben. Am strâns spațiul dintre cele două jumătăți ale rândului (12 → 6 px) și am scris numărul unei variante cu un punct mai mic; ofertele fără variante arată ca înainte. Măsurat la 390 px, în toate cele trei file, la toate cele trei variante de probă: pagina ține exact cât ecranul, „Salvează” e întreg, numărul și varianta se văd tot. La un total de cinci cifre cu semnul galben, varianta mai pierde un pixel; de la șase cifre în sus începe să fie tăiată — rândul nu mai iese însă din ecran. Captura `b-09`.
- **BUG-38:** în Oferte și Comenzi, „Luna aceasta” cere perioada de la 1 ale lunii până azi, iar „Anul acesta” de la 1 ianuarie până azi, după ora României; în Vânzări, „Anul acesta” la fel. Regula e în același loc cu cea de la BUG-37 (`web/src/lib/dataAzi.ts`). Testul (`perioada.test.tsx`, 25) pune ceasul pe 1 ale lunii la 00:30, pe ultima zi a lunii la 23:30 și pe 1 ianuarie la 00:30, iarna și vara, alege filtrul în fiecare dintre cele trei pagini și citește ce se cere serverului; văzut roșu întâi (22 de teste picate pe codul vechi).
  **Două precizări față de descrierea din CERERI-BUG (și față de ce am scris eu în intrarea trecută), citite din cod:** „Anul acesta” pornea corect de la 1 ianuarie — greșit îi era doar capătul „până la” (ziua de ieri, între miezul nopții și ora 2; 3 vara); iar în Vânzări „Luna aceasta” era deja corectă, fiindcă luna o hotărăște acolo serverul, după ora României. Deci o vânzare din ultima zi a lunii trecute **nu** intra în luna aceasta la Vânzări; începutul greșit (30.11 în loc de 01.12) era la „Luna aceasta” din Oferte și Comenzi.
- Verificat la commit: testele de ecran — 23 de fișiere / 278 de teste, `tsc` curat, oxlint 38, `vite build` curat; serverul neatins (doar scriptul de browser). În browser, pe instanța de test: `s33b-fata-de-varianta.cjs` 65 din 65 (cu cele 17 verificări noi: V16 la 390 px și pe desktop, BUG-38 în cele trei pagini); scripturile vechi care citesc rândul de sus al ofertei, rulate din nou — `s25-s27-pagina-ofertei` 26 din 26, `s31b-cheie-culoare` 59 din 59, `s31c-pdf-vechi-transmisa` 49 din 49, `s32b-ciorna` 43 din 43, `s33a-compunere` 49 din 49 (lotul întreg se rulează din nou la închiderea opririi 3).

### Oprirea 3 — M21 (d), mesajul de salt al totalului (commit „S33, oprirea 3: mesajul de salt al totalului (M21 d) — o cantitate schimbată care mută totalul cu peste prag e spusă sus, cu rândul și cifrele; la ținta „total în lei” se judecă pe costul de achiziție; pragul stă în bază (lista prag_salt_total)”)

**Rezultat:**
- **Ce face.** Când schimbi o cantitate care era deja completată și ieși din căsuță, oferta se salvează pe loc; dacă totalul a ajuns să difere cu peste 20 % de cât era la intrarea în căsuță — în sus sau în jos —, sus apare o bandă galbenă: „**Totalul a crescut cu 68 %** după ultima schimbare — **Bordură fronton – 250 mm / 2 m – mat – 0,50 mm: 14 → 140 buc** (5.757,29 → 9.671,05 lei). Verifică rândul.”, cu „Du-mă la rând →” și „E corect”. Banda stă în zona fixă de sus, sub rândul ofertei: se vede oricât e derulată pagina, din orice filă, pe desktop și pe telefon.
- **Ținta „total cu TVA în lei”.** Totalul nu se mișcă (rămâne suma discutată), așa că saltul se judecă pe costul de achiziție, cu același prag: „**Costul de achiziție a crescut cu 68 %** după ultima schimbare — … (4.797,80 → 8.059,21 lei); totalul rămâne cel discutat. Verifică rândul.”. Costul e „Total achiziție (lei cu TVA)” din fila „Prețuri și documente”.
- **„Du-mă la rând”** duce la căsuța schimbată (trece în fila Produse dacă erai în alta, deschide rubrica dacă era strânsă, pune cursorul în căsuță). **„E corect”** închide mesajul. Se închide singur când corectezi același rând (140 → 14) și când pleci din pagină. Un salt nou îl înlocuiește pe cel vechi. Același rând schimbat din nou, cu saltul rămas (140 → 150), aduce mesajul la zi („14 → 150 buc”).
- **Care căsuțe.** Toate cantitățile din editor: lungimile și bucățile din panotaj, suprafața în mp, lățimea totală a învelitorii, cantitățile din rubrici, pluvialul, specialele 2 ML, pozițiile accesoriilor la lungimi, șipca (și tronsoanele). Zona B nu.
- **Când nu apare:** la rândurile noi (căsuța era goală la intrare) — acolo salvarea a rămas exact cea automată, la 0,6 secunde; la golirea sau ștergerea unui rând; la schimbarea modelului, a finisajului, a culorii, a prețurilor, a țintei, a „Grupă %”; când oferta nu avea total înainte; când salvarea e refuzată; exact la prag (20,00 % nu dă mesaj — doar „peste”).
- **Nu oprește nimic și nu se ține minte nicăieri**: nu e în bază, nu e în istoricul ofertei, nu atinge statusul sau documentele. Lucrează la fel în ciornă.
- **Pragul** e în Zona tehnică → Referințe → „Liste de opțiuni”, lista `prag_salt_total`: un singur rând, un număr întreg între 1 și 99, schimbat doar de Admin general. Softul îl citește doar din bază — nu din fișierul de configurare și nu din cod. Cât rândul e dezactivat (sau lipsește), mesajul nu apare deloc. Valorile greșite („0”, „100”, „abc”, „12,5”) și al doilea rând activ sunt refuzate la salvare, cu mesaj.
- **„Ajutor”** din fila Produse are un rând despre mesaj (cu pragul de acum).
- **Nu s-au atins:** motorul, ce și cum salvează salvarea automată, regulile statusurilor, documentele.

**Rândul scris pe baza de lucru** (singura scriere, cu acordul lui Ionuț din „Decizii la planul S33”; scris țintit, nu prin încărcarea întregului fișier):
- **Înainte:** lista `prag_salt_total` — 0 rânduri; opțiuni în total: 26 (`metoda_plata` 3, `motiv_completare` 4, `ordine_finisaj` 13, `sursa_client` 6).
- **Scris:** `prag_salt_total` · valoarea „20” · ordinea 1 · activ.
- **După:** lista `prag_salt_total` — 1 rând („20”, activ); opțiuni în total: 27 (celelalte liste neschimbate).
- Serverul de lucru preia singur codul, deci mesajul e activ acolo de acum, cu pragul 20.

**Verificare:** server `npm test` **58 de fișiere, 646 de teste** (10 noi, în `tests/ofe-s33d.test.ts`, scrise înaintea codului și văzute roșii — 9 din 10) și **14 teste de etalon**; **308 teste de ecran** în 25 de fișiere (30 noi: 13 pe regulă, în `saltTotal.test.ts`, și 17 pe editorul întreg, în `s33d.test.tsx`); `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil fără avertismente noi (38, ca înainte). Motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii), fișierele etalon neatinse, cele 13 oferte-model la zero. În browser, pe instanța de test, desktop și 390 px: `s33d-salt-total.cjs` **46 din 46** — cu pagina derulată în clipa schimbării (1.394 px pe telefon, 671 px pe desktop), poziția mesajului măsurată: e întreg în ecran, în zona fixă de sus, cu amândouă butoanele, fără să lățească pagina; salvarea pleacă la 13–36 ms după ieșirea din căsuță, iar la rândul nou la 0,6 s după ultima tastă. Capturile `d-01` … `d-07` în `docs/verificari/S33-capturi/`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 22, după cod): `s25-s27-pagina-ofertei` 26/26, `s29-bug20-21` 18/18, `s29-m12` 50/50, `s26a-comenzi-livrare` 11/11, `s26b-ajustare-montator` 24/24, `s27-tabel-comenzi` 11/11, `s27b-comanda-manuala` 15/15, `s28-comenzi-clienti` 28/28, `s29b-editor` 46/46, `s29b-m14-finisaje` 12/12, `s30-toate-paginile` 59/59, `s30-corectii` 48/48, `s30-m13-locatie` 30/30, `s31a-chei-culori` 33/33, `s31b-cheie-culoare` 59/59, `s31c-pdf-vechi-transmisa` 49/49, `s31d-plati` 36/36, `s32a-incasat-la-livrare` 25/25, `s32b-ciorna` 43/43, `s32c-treci-la-oferta` 47/47, `s33a-compunere` 49/49, `s33b-fata-de-varianta` 65/65 — toate verzi din prima rulare.

**De știut:**
- **Testele de ecran pe editorul întreg au fost scrise după o parte din cod.** Regula saltului și serverul pragului au avut testul înainte (văzute roșii). Legarea căsuțelor în editor (intrarea / ieșirea din căsuță, salvarea pe loc) am scris-o însă înaintea testului de ecran `s33d.test.tsx`; ca să nu rămână un test care n-a fost văzut roșu, am scos apoi pe rând legarea și l-am rulat: 12 din 17 pică fără ea. Banda mesajului și legarea în pagină au fost scrise după test.
- **Numele rândului din mesaj** e cel de pe ecran: numele scurt din lista rubricii când rândul îl are („Coamă mică”), altfel denumirea întreagă a produsului („Bordură fronton – 250 mm / 2 m – mat – 0,50 mm”); la panotaj „Învelitoare principală, poziția 1”, la suprafață „Învelitoare principală”, la șipcă „…, tronsonul 2 — lungimea șipcii”.
- **Valorile din mesaj** sunt scrise la fel pe amândouă părțile săgeții: bucățile întregi („14 → 140 buc”), metrii și mp cu două zecimale („150,00 → 15,00 mp”, ca în specificație; a treia zecimală doar când există).
- **Pe telefon mesajul ține cam 100 px** (trei rânduri de text și butoanele dedesubt, cu numele lung al bordurii): cât stă pe ecran, zona fixă de sus crește de la ~120 la ~223 px din 844. Dispare la „E corect” sau la corectare.
- **O salvare în plus, într-un singur caz:** dacă intri într-o căsuță completată cât ceva scris chiar înainte nu apucase să se salveze (de pildă un rând nou), la ieșire pleacă întâi acel ceva, singur, apoi schimbarea ta — două salvări în loc de una, ca saltul să fie pus pe rândul bun.
- **După „E corect”, o nouă schimbare pe același rând se judecă din nou**, față de totalul de la intrarea în căsuță (140 → 14 după „E corect” dă „Totalul a scăzut cu 40 %”). E corect după regulă, dar poate surprinde.
- **Fișierul de configurare** (`optiuni-liste.csv`) a primit rândul de pornire `prag_salt_total;20` (aprobat prin plan). Încărcarea lui adaugă rândul doar cât lista e goală în bază: dacă Admin general schimbă pragul în 35, o nouă încărcare nu mai pune „20” alături (două rânduri active ar fi însemnat „fără prag”).
- **Datele pentru browser** le lasă `tests/ofe-s33d.test.ts` (ofertele „Salt S33d” și „Salt Total Fix S33d”); scriptul schimbă pragul pe baza de test și îl pune la loc.
- **Documentele aduse la zi de Claude chat în timpul lucrului** (`MODIFICARI-S33.md` v1.4, `CERERI-BUG-S25.md` v2.26, `PLAN.md` v0.62 — BUG-36 aprobat, oprirea 4) au fost comise separat („docs: S33 — BUG-36 aprobat de Ionuț, devine oprirea 4 a S33 …”).
- **Planul scurt pentru BUG-36**, fără cod, e în `docs/verificari/S33-plan-bug36.md` (comis separat), cu cinci lucruri de hotărât de Ionuț.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 3 de către Claude chat și Ionuț (capturile `d-01` … `d-07`; pe baza de lucru mesajul e activ, cu pragul 20), hotărârile la planul BUG-36, apoi, la cuvântul lui Ionuț, oprirea 4 — BUG-36.

## 2026-12-23 — S33, un test de pază, apoi oprirea 4: BUG-36 — prețurile de bază la salvarea produselor

**Obiectiv:** după verificarea opririi 3 de către Claude chat (`docs/MODIFICARI-S33.md` v1.5, „Decizii la planul S33”, punctul 10) și aprobarea planului scurt pentru BUG-36 cu hotărârile lui Ionuț (punctul 11): întâi testul de ecran care păzește legătura mesajului de salt pe toate căsuțele de cantitate; apoi oprirea 4 — într-o ofertă, un produs își păstrează prețul de bază cu care a intrat în ea, la orice salvare; oferta ține minte prețurile produselor ei (migrarea 33); produsul scos din lista activă sau dezactivat rămâne în ofertă și e spus pe nume; copia și „Treci la ofertă” pornesc pe lista activă; atenționarea „⚠ prețuri vechi” spune câte produse și pe ce listă.

**Înainte:** documentele aduse la zi de Claude chat (`MODIFICARI-S33.md` v1.5, `FISA-OFERTARE.md` v1.23, `CERERI-BUG-S25.md` v2.27, `PLAN.md` v0.63) au fost citite și comise separat („docs: S33 după oprirea 3 — punctele 10 și 11 din „Decizii la planul S33” …”). Testele dinainte: suita completă verde la commitul opririi 3 (58 de fișiere / 646 de teste, 14 de etalon, 308 de ecran).

### Testul de pază (commit „S33, înaintea opririi 4: testul care păzește că toate căsuțele de cantitate din editor poartă legătura mesajului de salt …”)

- Testul (`web/src/pages/s33d.test.tsx`, 2 teste noi) citește sursele editorului, găsește toate căsuțele de cantitate și cere ca fiecare, în afară de cele două din Zona B, să poarte legătura mesajului de salt; al doilea verifică același lucru pe ecranul unei oferte de probă.
- **A ieșit roșu din prima, pe bune:** în editor sunt **16** căsuțe în afara Zonei B, nu 15 — a 16-a e cea a produselor „rămase fără culoare” (`FaraCuloare.tsx`), care nu purta legătura. Am legat-o și pe ea; de acum o căsuță nouă fără legătură pică testul.

### Înaintea codului, doar citit, pe baza de lucru

Numărătoarea cerută (baza `ofertare_dev`, schema de lucru; doar citire): 87 de oferte, 83 cu produse (82 de rânduri de învelitori, 900 de linii); **o singură listă de preț** — „Bilka v10 — septembrie 2026”, activă din 19.10.2026, cu 3.425 de prețuri. **Oferte cu vreo linie cu alt preț de bază decât cel din lista activă: 0.** Cu vreun produs fără preț în lista activă: 0. Cu vreun produs dezactivat în catalog: 0. Deci azi nicio ofertă de lucru nu e atinsă de BUG-36; defectul ar fi apărut la prima listă nouă (cea din ianuarie).

### Migrarea 33, pe baza de lucru — înainte și după

Aplicată înaintea codului, cu acordul lui Ionuț (serverul de lucru preia singur codul). O singură instrucțiune, aditivă: coloana `oferta.preturiBazaProduse` (goală la toate ofertele).
- **Înainte:** tabela `oferta` — 61 de coloane, coloana nu există; 32 de migrări aplicate (ultima `20261223100000_varianta_din`); 87 de oferte.
- **După:** 62 de coloane, coloana există; 33 de migrări (ultima `20261223110000_preturi_baza_produse`); 87 de oferte, 0 cu memoria completată; restul numărătorilor neschimbate.
- A fost singura scriere pe baza de lucru. Nimic nu s-a corectat de la sine pe ofertele existente.

### Oprirea 4 — BUG-36

**Rezultat:**
- **Regula.** Într-o ofertă, un produs are un singur preț de bază — cel cu care a intrat în ea. Îl păstrează la orice salvare a produselor (o cantitate schimbată, un rând adăugat alături, salvarea automată), în orice status, și pe variantă, și în ciornă. Se schimbă doar la „recalculează”. Înainte, orice salvare trecea pe tăcute **toate** liniile pe lista activă: la testul cu două liste, o ofertă de 15.266,81 lei, salvată din nou fără nicio schimbare, ajungea la 16.961,86 lei.
- **Produsul nou** (care n-a fost în ofertă) ia prețul listei active. Același produs adăugat într-o a doua grupă ia prețul lui din ofertă.
- **Oferta ține minte** prețurile produselor care au fost în ea: rândul golit și completat din nou (cu salvarea automată plecată între ele), produsul scos și pus la loc, piesele întoarse odată cu cheia învelitorii revin cu prețul lor, nu cu al listei active. „Recalculează” golește memoria; varianta o moștenește; copia și oferta născută din ciornă pornesc cu ea goală. Memoria nu pleacă niciodată spre ecran; trece prin export și restaurare (test).
- **Produsul scos din lista activă sau dezactivat în catalog, deja în ofertă:** rămâne cu datele și prețul lui, iar salvarea merge (înainte, salvarea întregii oferte era refuzată). Adăugat acum într-o ofertă în care n-a fost, e refuzat ca până acum. Nu e oprire — statusurile și documentele merg. „Recalculează” rămâne refuzat pe o asemenea ofertă, cu mesajul de până acum („Fără preț în lista activă: …”). Editorul arată învelitoarea dezactivată ca pe oricare alta.
- **Copia** pornește pe lista activă: prețurile de bază se iau din ea chiar la copiere, „Lista de preț” e cea activă.
- **„Treci la ofertă”** pornește pe lista activă (se schimbă alegerea 4 de la planul S32): odată cu data și cursul zilei, prețurile de bază trec pe lista activă și „Lista de preț” devine cea activă. Când lista ar schimba vreun preț, fereastra o spune înainte — „prețurile **recalculate** la cursul și la lista de prețuri de azi — ciorna era pe 5,0412 (total în ciornă: …)” sau, cu același curs, „… la lista de prețuri de azi — cursul e același (total în ciornă: …)” —, iar mențiunea de după trecere spune ce s-a schimbat: „Totalul din ciornă era …; pe cursul și lista de prețuri de azi e … (+…)” / „…; pe lista de prețuri de azi e …” / textul de până acum când s-a schimbat doar cursul. Cu lista neschimbată, nimic nou. În amândouă (copie și trecere), produsul fără preț în lista activă sau dezactivat rămâne cu prețul lui și e numit de atenționare.
- **Atenționarea** din fila „Prețuri și documente”, în cuvintele agentului: „⚠ prețuri vechi: **12 din 15 produse** sunt pe prețurile listei „Bilka septembrie 2026”; lista de acum e „Bilka ianuarie 2027”. · recalculează” (oferta făcută pe altă listă) sau „⚠ prețuri vechi: **2 din 15 produse** au alt preț decât cel de acum din lista activă. · recalculează” (lista e tot cea activă, dar un preț din ea a fost corectat). Pe rândul următor, când e cazul: „Nu mai sunt în lista activă: … — „recalculează” merge doar după ce sunt scoase sau înlocuite.” Se numără produsele, nu liniile. Pe oferta care nu mai e „În lucru”: același text, fără buton. Marcajul din lista de oferte a rămas cel de până acum; niciun semn pe rândurile din editor.
- **Nu s-au atins:** motorul, regula și butonul „recalculează” (doar golește în plus memoria), oferta comandată, statusurile, documentele, ce trimite editorul la salvare.

**Verificare:** server `npm test` **59 de fișiere, 673 de teste** (27 noi, în `tests/ofe-s33e.test.ts`, cu două liste de preț — scrise înaintea codului și văzute roșii, 20 din 27; plus memoria în `export-restore.test.ts`) și **14 teste de etalon**; **326 de teste de ecran** în 26 de fișiere (16 noi: 12 pe textul și pe ecranul atenționării, 3 pe fereastra „Treci la ofertă” și mențiunea de după, 1 pe învelitoarea dezactivată în editor); `tsc` curat pe server și pe ecran, `vite build` curat, verificarea de stil fără avertismente noi (38, ca înainte). Motorul neatins (`git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii), fișierele etalon neatinse, cele 13 oferte-model la zero. În browser, pe instanța de test, desktop și 390 px: `s33e-preturi-de-baza.cjs` **51 din 51** — atenționarea în cele două forme și pe oferta transmisă (fără buton); o cantitate schimbată din editor pe o ofertă veche nu mișcă niciun preț de bază; (i) oferta veche cu un accesoriu scos din listă și cu învelitoarea dezactivată, redeschisă, cu o cantitate schimbată pe alt rând și salvată — amândouă rămân, cu prețul lor, pagina le arată și după reîncărcare, „recalculează” refuzat cu mesajul lui; (ii) rândul golit și completat din nou, cu salvarea plecată între ele — prețul din ofertă; (iii) copia și „Treci la ofertă” cu lista schimbată — prețurile și „Lista de preț” ale listei active, fereastra și mențiunea cu textele noi; cu lista neschimbată, nimic nou în fereastră; Agentul nu primește prețurile de bază și nici memoria. Capturile `e-01` … `e-09` (și la 390 px) sunt în `docs/verificari/S33-capturi/`.

**Scripturile de browser dinainte, rulate din nou** (toate cele 22 + `s33d-salt-total`, după cod, fiecare cu datele lui reîncărcate): `s25-s27-pagina-ofertei` 26/26, `s29-bug20-21` 18/18, `s29-m12` 50/50, `s26a-comenzi-livrare` 11/11, `s26b-ajustare-montator` 24/24, `s27-tabel-comenzi` 11/11, `s27b-comanda-manuala` 15/15, `s28-comenzi-clienti` 28/28, `s29b-editor` 46/46, `s29b-m14-finisaje` 12/12, `s30-toate-paginile` 59/59, `s30-corectii` 48/48, `s30-m13-locatie` 30/30, `s31a-chei-culori` 33/33, `s31b-cheie-culoare` 59/59, `s31c-pdf-vechi-transmisa` 49/49, `s31d-plati` 36/36, `s32a-incasat-la-livrare` 25/25, `s32b-ciorna` 43/43, `s32c-treci-la-oferta` 47/47, `s33a-compunere` 49/49, `s33b-fata-de-varianta` 65/65, `s33d-salt-total` 46/46 — toate verzi din prima rulare, fără nicio schimbare în ele.

**De știut:**
- **O interpretare a mea, de confirmat:** produsul pe care oferta îl ține minte, dar care nu e acum pe nicio linie (rândul golit, produsul scos), revine cu prețul lui **și** când între timp a ieșit din lista activă sau a fost dezactivat — fiindcă „a fost în ofertă”. Altfel, golirea din greșeală a rândului unui produs scos din listă l-ar fi pierdut definitiv din ofertă. Cine n-a fost niciodată în ofertă e refuzat ca până acum.
- **Un rând în plus față de textul de la punctul 11:** produsul dezactivat în catalog care mai are preț în lista activă e spus pe rândul lui — „Dezactivat în catalog: … — rămâne în ofertă, dar nu mai poate fi adăugat.” Textul „Nu mai sunt în lista activă … „recalculează” merge doar după ce sunt scoase” ar fi fost neadevărat pentru el (are preț în listă, iar „recalculează” merge). Formularea e a mea — de văzut de Claude chat.
- **Singularul și „de”:** „1 din 15 produse e pe prețurile…”, „1 din 15 produse are alt preț…”, „Nu mai e în lista activă: … — … după ce e scos sau înlocuit.”, „12 din 20 de produse”.
- **Forma atenționării după copie sau trecere, cu un produs scos din listă:** oferta e pe lista activă, deci se spune „1 din 5 produse are alt preț decât cel de acum din lista activă.”, iar rândul următor îl numește („Nu mai e în lista activă: …”). Prima propoziție e puțin nepotrivită pentru un produs care nu mai are deloc preț; am păstrat cele două forme din specificație.
- **Textul din panoul „Copiază oferta”** spune în continuare „aceleași produse și prețuri”. După BUG-36 copia pornește pe lista activă, deci totalul ei poate diferi de al ofertei copiate. Nu l-am schimbat (nu era cerut) — de hotărât de Claude chat dacă primește alt text.
- **Ofertele dinaintea migrării au memoria goală:** prima salvare pornește de la liniile pe care le are oferta. Un produs scos dintr-o asemenea ofertă înaintea migrării și pus la loc acum ia prețul listei active (prețul lui vechi nu mai e nicăieri).
- **Învelitoarea dezactivată** apare în listele editorului („Model”) doar pe oferta care o are; pe celelalte oferte nu poate fi aleasă.
- **Oferta de completare** (de pe o comandă) nu a fost atinsă: nu era în plan.
- **Teste aduse la zi în zona înghețată:** cinci comparații exacte ale răspunsului de la „Treci la ofertă” din `ofe-s32b.test.ts` și `ofe-s32c.test.ts` (răspunsul spune de acum și ce s-a schimbat — cursul, lista). Una am adus-o la zi înaintea codului; pe celelalte patru le-a găsit suita completă, după cod, și le-am adus la zi atunci.
- **Testele de ecran** au fost scrise înaintea codului de ecran; ca să fie văzute roșii, am pus apoi codul deoparte și le-am rulat: 4 pică fără el (cele pe fișierele noi nu pornesc deloc fără ele).
- **Datele testului:** `tests/ofe-s33e.test.ts` lasă în baza de test două liste „Bilka probă S33e” (cea nouă, activă, are la produsele reale exact prețurile de la import — testele de după nu văd nicio diferență) și trei produse de probă cu nume „Probă S33e …”, care nu intră în nicio listă implicită a editorului.
- **Pe baza de lucru** codul e activ de acum (serverul de lucru îl preia singur); cu o singură listă și nicio ofertă pe prețuri vechi, nu se vede nimic schimbat până la activarea listei din ianuarie.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 4 de către Claude chat și Ionuț (capturile `e-01` … `e-09`); hotărârile la cele de mai sus (rândul „Dezactivat în catalog”, textul panoului „Copiază oferta”, interpretarea despre produsul ținut minte); apoi închiderea S33 și pasul următor din PLAN (serverul ca loc de probă, înaintea listei Bilka din ianuarie).

## 2026-12-23 — S33, pasul scurt de după oprirea 4 — S33 închisă

**Obiectiv:** după verificarea testului de pază și a opririi 4 de către Claude chat (`docs/MODIFICARI-S33.md` v1.6, „Decizii la planul S33”, punctul 12): pasul scurt cu trei lucruri mici, cu testul înaintea codului și fără migrare — (1) fereastra „Treci la ofertă” arată și totalul de după trecere; (2) forma a doua a atenționării „⚠ prețuri vechi” numără doar produsele care au preț în lista activă; (3) cele două texte de la „Copiază oferta”. Cu el, S33 se închide.

**Înainte:** documentele aduse la zi de Claude chat (`MODIFICARI-S33.md` v1.6, `FISA-OFERTARE.md` v1.24, `CERERI-BUG-S25.md` v2.28, `OBSERVATII-ECRAN.md` v1.12 — V17 doar notat, `PLAN.md` v0.64) au fost citite și comise separat („docs: S33 după oprirea 4 — punctul 12 din „Decizii la planul S33” …”). Testele dinainte: cele de la sfârșitul opririi 4, toate verzi.

**Ce s-a făcut** (commit „S33, pasul scurt de după oprirea 4: fereastra „Treci la ofertă” arată și totalul de după trecere; forma a doua a atenționării numără doar produsele cu preț în lista activă; textele de la „Copiază oferta” — S33 închisă”):
- **Întâi testele și scripturile vechi care compară exact rândul din fereastră, aduse la zi înaintea codului:** `server/tests/ofe-s32c.test.ts` (răspunsul ferestrei, două locuri), `server/tests/ofe-s33e.test.ts` (fereastra și cele cinci comparații exacte ale atenționării), `web/src/pages/s32c.test.tsx` (trei rânduri), `web/src/pages/oferta/preturiVechi.test.tsx`, scripturile `s32c-treci-la-oferta.cjs` și `s33e-preturi-de-baza.cjs`. Testele noi, alături de ele. **Văzute roșii înaintea codului:** 10 teste de server și 6 de ecran pică fără el, iar testul textelor „Copiază oferta” nu pornește (fișierul lui încă nu exista).
- **(1) Totalul de după trecere, în fereastră.** Serverul îl calculează **doar în citire**: aceeași ciornă, în memorie, cu cursul zilei și cu prețurile de bază ale listei active (aceeași alegere a prețurilor ca la trecerea adevărată), trecută prin același calcul ca orice ofertă — nimic nu se scrie. Testele arată că e **exact** totalul pe care îl are oferta imediat după trecere: cu lista schimbată, cu cursul schimbat, cu amândouă; cu nimic schimbat e egal cu cel din ciornă; ciorna fără produse nu are total. Pe ecran: „(totalul: 15.266,81 → **16.961,86 lei**, +1.695,05 lei)” în locul lui „(total în ciornă: …)”, cu „−” când scade; când cele două totaluri sunt egale sau al doilea lipsește, rândul rămâne cum era. Mențiunea de după trecere nu s-a schimbat.
- **(2) Forma a doua a atenționării.** Serverul numără separat produsele care **au** preț în lista activă, dar altul decât cel din ofertă; forma a doua („… au alt preț decât cel de acum din lista activă”) le numără doar pe ele. Când nu rămâne niciunul, propoziția și butonul „recalculează” lipsesc, iar rândurile cu numele rămân. Forma întâi („… sunt pe prețurile listei …”) nu s-a schimbat.
- **(3) „Copiază oferta”.** În meniul „⋯”: „ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi”; în panou: textul de la punctul 12, întocmai. „aceleași produse și prețuri” nu mai apare nicăieri pe ecran (test).
- **Fără migrare.** Motorul (`mot/`) neatins: 0 linii față de `v0.4-comenzi`; fișierele etalon neatinse; cele 13 oferte-model la zero (14 teste din 14).

**Verificări:**
- Server: 59 de fișiere, **674 de teste verzi**; etalon 14/14; verificarea de tipuri curată.
- Ecran: 27 de fișiere, **333 de teste verzi**; verificarea de tipuri curată; oxlint 38 de avertismente (pragul, neschimbat); construirea curată.
- Browser, pe instanța de test (pornită și oprită de Code), desktop și 390 px: `s33e-preturi-de-baza` **59/59** (8 verificări noi), `s32c-treci-la-oferta` **48/48** (una nouă); toate celelalte scripturi vechi rulate din nou, fără nicio picare și fără nicio schimbare în ele: s25-s27 26, s29-bug20-21 18, s29-m12 50, s26a 11, s26b 24, s27 11, s27b 15, s28 28, s29b-editor 46, s29b-m14 12, s30-toate-paginile 59, s30-corectii 48, s30-m13 30, s31a 33, s31b 59, s31c 49, s31d 36, s32a 25, s32b 43, s33a 49, s33b 65, s33d 46.
- Capturile, în `docs/verificari/S33-capturi/`: `f-01` fereastra cu cele două totaluri, `f-02` atenționarea de după o copie cu un produs scos din listă (doar rândul cu numele), `f-03` panoul „Copiază oferta” — fiecare și la 390 px.
- Nicio parolă în cod sau în scripturi. Pe baza de lucru nu s-a scris nimic.

**De știut:**
- **Ținta „total cu TVA în lei”:** totalul rămâne cel discutat, dar restul de rotunjire se poate mișca cu câțiva bani când se schimbă lista (în test: 20.000,39 → 20.000,29 lei). Fereastra arată atunci cele două totaluri, cu „−0,10 lei” — e adevărul, la ban. Rândul rămâne „cum e azi” doar când totalurile sunt egale la ban. N-am pus niciun prag sub care diferența să fie ascunsă (nu era cerut) — de hotărât de Claude chat dacă e nevoie de unul.
- **Două câmpuri noi în răspunsurile serverului** (fără migrare): `totalDupaLei` în răspunsul ferestrei și `produseAltPret` în atenționare. De aici comparațiile exacte aduse la zi, de data aceasta toate înaintea codului.
- **Forma întâi cu toate produsele vechi fără preț în lista activă:** propoziția și butonul rămân (forma întâi nu se schimbă), iar „recalculează” e refuzat cu mesajul de până acum, până când produsele sunt scoase sau înlocuite.
- **Capturile `e-07`** (fereastra cu „(total în ciornă: …)”, de la oprirea 4) au rămas în folder ca istoric; fereastra de acum e în `f-01`. Capturile `b-…` și `e-…` regenerate de rularea lotului au fost readuse la versiunea comisă.
- **Datele testului:** `tests/ofe-s33e.test.ts` lasă în plus oferta „Preturi S33e Piesa Scoasa” (pentru captura `f-02`) și o ciornă cu ținta „total cu TVA în lei”.
- **V17** (mesajul despre restul de rotunjire scrie cifrele cu punct) — doar notat, neatins.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** S33 e închisă. Urmează pasul din PLAN: serverul ca loc de probă, fără datele reale, înaintea listei Bilka din ianuarie.

## 2026-12-24 — Pregătirea pentru server: documentele, cheia de acces, planul S34 (fără cod)

**Obiectiv:** trei lucruri cerute de Ionuț, fără nicio schimbare de cod: (1) comiterea documentelor lui Claude chat despre server; (2) cheia de acces la server (`docs/PREGATIRE-FAZA-3.md`, pasul 3); (3) planul sesiunii S34 — pregătirea pentru server, în depozit (F0).

**Ce s-a făcut:**
- **Documentele**, citite și comise separat, neschimbate (commit „docs: serverul ca loc de probă — FISA-SERVER v1.0 …”): `FISA-SERVER.md` v1.0 (nou), `ANALIZA-FURNIZOR-SERVER.md` v1.1 (nou), `PREGATIRE-FAZA-3.md` v2.5, `PLAN.md` v0.71.
- **Cheia de acces la server există.** O pereche SSH nouă, ed25519, doar pentru serverul aplicației, fără parolă pe cheie, în folderul `.ssh` al contului Windows de pe calculatorul din birou (în afara depozitului): `%USERPROFILE%\.ssh\id_ed25519_roofdata_app` (partea privată) și `id_ed25519_roofdata_app.pub` (partea publică). Folderul `.ssh` nu exista; l-am creat. Amprenta cheii: `SHA256:yrcqj5WJO0/qCiroZNLj6qExFKpKgOfUFOPIUPhLUfM`. Partea privată nu a fost afișată și nu a fost copiată nicăieri; partea publică i-a fost arătată lui Ionuț în chat, pentru pasul 4b. Conținutul cheii nu e în depozit. Lucrul în afara proiectului s-a făcut cu acordul dat de Ionuț în mesajul de pornire, doar în acest folder.
- **Planul S34**: `docs/verificari/S34-plan.md` — cele trei opriri, cu fișierele atinse și testele scrise întâi, ce rămâne neschimbat în modul de lucru de acum și răspunsurile la cele nouă puncte din „Ce trebuie să spună planul S34”.

**Constatări (doar citit; nimic instalat, instanța de lucru neatinsă):**
- Pe calculatorul din birou nu există Docker și nici WSL; există `ssh`, `scp`, `git archive`, `bash`, `tar`, `gpg`.
- Versiunile de la birou: Node 24.19.0, PostgreSQL 17.11, `puppeteer` 25.16.0 cu Chrome 156.0.8078.47.
- Baza de la birou (citită de pe schema de test): UTF-8, cu ordonarea „English_United States.1252”, nu românească — diacriticele sunt așezate ca variante ale literei de bază. Cu ordonarea românească hotărâtă pentru server, listele cu ă, â, î, ș, ț se așază altfel decât la birou.
- Arhiva unei versiuni (folderele de care are nevoie serverul): 3,3 MB.
- Compilarea de producție a serverului trece azi (făcută în afara proiectului, doar ca verificare).

**De știut:**
- Nu s-a schimbat niciun rând de cod, deci suita de teste nu a fost rulată în această sesiune; starea e cea de la ultimul commit de cod (S33, toate verzi).
- De hotărât înainte de construcție (în plan, la sfârșit): ordonarea bazei de pe server; răspunsul la o adresă `/api/…` necunoscută (fișa spune „404 JSON, ca azi”, dar azi nu e JSON); două condiții în plus la pornirea refuzată; `date-de-proba` adus la oprirea 2 și rularea de referință în două feluri; unealta de criptare a copiilor (`gpg` sau `age`).
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea planului S34 de către Claude chat; apoi construcția, pe opriri.

## 2026-12-24 — S34, oprirea 1 din trei: modul de producție al aplicației

**Obiectiv:** oprirea 1 din planul S34 (`docs/verificari/S34-plan.md`), după `docs/FISA-SERVER.md` v1.1 — capitolul 4 (P1–P9) și „Decizii la planul S34” (pentru oprirea 1: punctele 2, 3, 6, 13, 14). Întâi testele care fixează ziua de azi, apoi codul. Fără migrare; `mot/` neatins.

**Înainte de cod:**
- Documentele lui Claude chat, citite și comise separat, neschimbate: `FISA-SERVER.md` v1.1 și `PLAN.md` v0.72 (commit „docs: planul S34 verificat și aprobat …”); apoi, sosite în timpul lucrului, `FISA-SERVER.md` v1.2, `PREGATIRE-FAZA-3.md` v2.6 și `PLAN.md` v0.74 (commit „docs: ordonarea bazei de pe server rămâne ca la birou …”). Schimbarea din v1.2 (ordonarea bazei) nu ține de oprirea 1.
- Suita dinaintea modificărilor: server 59 de fișiere / 674 de teste verzi, etalon 14/14, verificarea de tipuri curată.
- Testele zilei de azi (`server/tests/adm-s34a-azi.test.ts`, 8) — văzute **verzi pe codul neschimbat**. Testele modului de producție (`server/tests/adm-s34a.test.ts`, 46) — văzute **roșii** înaintea codului (23 picau; celelalte 23 treceau deja: cele ale celor patru module noi, scrise dar încă nefolosite de program, și câteva care cer un răspuns pe care îl dă și codul de azi, de felul „404 la un fișier care lipsește”).

**Ce s-a făcut** (comutatorul e `NODE_ENV=production`; fără el softul se poartă ca până acum):
- **P2 — interfața.** În producție serverul dă și interfața construită, din folderul setării `WEB_DIST`, înaintea sesiunii (un fișier al interfeței nu atinge baza). Fișierele din `assets/` se țin minte un an; pagina de intrare, deloc; celelalte fișiere se verifică la fiecare cerere. O adresă a aplicației încărcată direct primește pagina de intrare; un fișier care lipsește primește 404, nu pagina. O adresă `/api/…` necunoscută: în producție 404 JSON; în modul de lucru, ca azi (punctul 2).
- **P3 — sesiunea.** Cookie `Secure`, `HttpOnly`, `SameSite=Lax`, 12 ore; încredere în exact un proxy. O cerere venită pe HTTP simplu nu primește cookie. Jurnalul de autentificări notează adresa dată de proxy; o adresă falsă pusă de client înaintea ei nu e crezută.
- **P4 — fără CORS** în producție.
- **P5 — pornirea refuzată** (doar în producție), cu toate greșelile spuse deodată, fiecare cu setarea și valoarea așteptată, fără secret și fără adresa bazei în mesaj: `DATABASE_URL` lipsă; `SESSION_SECRET` lipsă, sub 32 de caractere sau cel din `.env.example`; `DATE_DIR` lipsă sau cale relativă; `WEB_DIST` lipsă sau fără `index.html`; fusul mașinii altul decât `Europe/Bucharest` (punctul 3). Un test pornește chiar programul cu setări greșite și vede că se oprește cu cod de eroare, fără să asculte pe port.
- **P6 — `/api/sanatate`**: `status: "ok"` rămâne; în plus `versiune` (commitul scurt și data lui) și o întrebare pusă bazei, cu termen de 3 secunde. Baza care nu răspunde: 503 cu `status: "eroare"` și nimic altceva. Versiunea vine din fișierul `VERSIUNE` de la rădăcină, pe care `git archive` îl completează (punctul 6); în depozit e „dezvoltare”. `.gitattributes` are o singură regulă (`VERSIUNE export-subst`); regula de sfârșit de rând pentru `instalare/` vine la oprirea 3, odată cu folderul.
- **P7 — oprirea curată**: la semnalul de oprire, cererile în curs se termină (cel mult 20 de secunde), apoi se închid, în ordine: planificatorul cursului BNR (punctul 13), Chrome-ul de PDF, sesiunile, baza. Fără cereri în curs, oprirea e imediată.
- **P8 — ora**: numele fișierului de export poartă ziua din România, oricare ar fi fusul mașinii. Numele importului (`imp/`) și numerotarea ofertelor (zone înghețate) rămân neatinse și se bazează pe fusul mașinii — de aceea pornirea e refuzată pe alt fus.
- **P9 — jurnalul de erori**, în producție: ora, metoda, adresa fără partea de după „?”, felul erorii, codul erorii bazei când există (de felul `P2002`, punctul 14) și locul din cod. Niciodată mesajul erorii, corpul cererii sau cookie-urile. În modul de lucru, eroarea întreagă, ca până acum.

**Fișiere.** Noi: `server/src/setariProductie.ts`, `versiune.ts`, `interfata.ts`, `oprire.ts`; `VERSIUNE` și `.gitattributes` la rădăcină; cele două fișiere de test. Atinse: `server/src/app.ts`, `env.ts`, `index.ts`, `modules/accounts/session.ts`, `middleware/erori.ts`, `modules/adm/routes.ts` (doar numele exportului), `server/.env.example` (explicația setărilor de producție, comentată). `web/` neatins.

**Ce s-a schimbat în modul de lucru de la birou** (cele două lucruri spuse în plan, cerute de fișă și pentru el): `/api/sanatate` întoarce și `versiune` („dezvoltare”) și întreabă baza; la `Ctrl+C` programul se oprește curat. Restul e fixat de testele zilei de azi.

**Verificări la sfârșit:**
- Server: **61 de fișiere / 728 de teste verzi** (674 + 54 noi); etalon **14/14**; verificarea de tipuri curată; compilarea de producție trece (făcută în afara proiectului). Ecran: 27 de fișiere / 333 de teste verzi (neatins).
- `mot/` față de `v0.4-comenzi`: 0 linii; `docs/etalon` neatins; nicio parolă sau cheie în modificări (șirurile din teste sunt născocite).
- **Instanța de lucru** (4000): întrebată la `/api/sanatate` după fiecare salvare a fișierelor citite la pornire — a răspuns de fiecare dată; la sfârșit: `{"status":"ok","versiune":{"commit":"dezvoltare","data":null}}`. Nu a fost nevoie de nicio revenire.
- **O pornire scurtă în modul de producție**, pe portul 4010, pe baza de test, cu folderul de date de test și cu un secret făcut pe loc (neafișat): programul a pornit, a dat pagina de intrare (`no-store`) la `/` și la `/oferte/abc`, fișierul din `assets/` cu „un an”, 404 la un fișier lipsă, 404 JSON la `/api/nu-exista`, 401 la `/api/auth/me`, niciun antet CORS. Apoi l-am oprit. Nu e rularea de referință (aceea e la oprirea 2, pe o bază făcută pentru ea).
- Am verificat, doar citind, că fiecare import din cod numește fișierul cu literele exacte de pe disc (1316 importuri, 0 probleme) — contează pe Linux.

**De știut:**
- **Ce nu am putut dovedi la birou:** oprirea la semnal a programului întreg. Pe Windows un program nu poate primi `SIGTERM` de la altul; testele dovedesc mecanismul (cererea în curs, termenul, ordinea pașilor, planificatorul), nu și semnalul trimis de sistemul serverului. Rămâne pentru S35.
- Antetul „un an” se pune pe tot ce e în `assets/`; Vite pune acolo doar fișiere cu amprentă în nume.
- În modul de producție, o adresă a aplicației cu punct în ultima parte (de felul `/ceva/nume.ext`) e tratată ca fișier și primește 404. Adresele de azi ale aplicației nu au așa ceva.
- `STARE_DIR` și legătura „Server și copii” țin de oprirea 2 — neatinse.
- Push-ul îl face Ionuț: `git push origin main`.

**Următorul pas propus:** verificarea opririi 1 de către Claude chat. Oprirea 2 (măsurătoarea probei, datele de probă, pagina „Server și copii”) nu se începe până atunci.

## 2026-12-24 — Prima legătură la server (o singură probă, la cererea lui Ionuț)

**Obiectiv:** excepție de la „nu te lega la server până la S35”, cerută de Ionuț în timpul opririi 2 din S34: prima legătură la serverul ROMARG (`docs/FISA-SERVER.md`, capitolul 5), după ce Ionuț a pus cheia lui Code în panoul furnizorului și a reinstalat serverul cu ea (Ubuntu Server 24.04 LTS Minimal).

**Rezultat: a mers.**
- Legătura s-a făcut cu cheia proiectului (`%USERPROFILE%\.ssh\id_ed25519_roofdata_app`), **fără parolă** (`BatchMode`, cu intrarea pe parolă oprită în comandă), ca `root`, la adresa din fișă.
- **Amprenta serverului** (cheia lui ED25519): `SHA256:TjkwA7tflDxEjzf/GI1R+m/FAqNFlTpJM/pXQvEb0RE`. E scrisă în fișierul proiectului din `.ssh` — `%USERPROFILE%\.ssh\known_hosts_roofdata_app` (în afara depozitului) —, nu în `known_hosts` al contului Windows. De acum legăturile o verifică strict, cu acest fișier.
- S-a rulat o singură comandă, care nu schimbă nimic: `whoami` (`root`) și versiunea sistemului (Ubuntu 24.04.5 LTS, nucleul 6.8.0-155-generic).

**De știut:**
- Pe server nu s-a schimbat nimic și nu s-a mai făcut nimic. Intrarea cu parolă a lui root, dată de furnizor, rămâne de închis la S35 (`pregateste-sistemul`).
- Fiindcă intrarea cu cheia merge, scriptul `pune-cheia` (decizia 22) rămâne pentru cazul în care n-ar merge și pentru un server nou.
- Dacă serverul e reinstalat din nou, amprenta lui se schimbă și legătura va fi refuzată până când Ionuț hotărăște înlocuirea ei în fișierul proiectului.

## 2026-12-24 — S34, oprirea 2 din trei: măsurătoarea probei, datele de probă, pagina „Server și copii”

**Obiectiv:** oprirea 2 din planul S34 (`docs/verificari/S34-plan.md`; `docs/FISA-SERVER.md` v1.3, capitolul 4 — M1, M2, M3, „date-de-proba” — și capitolul 10, punctele 4, 9, 12), după îndreptarea mică de la punctul 19. Fără migrare; `mot/` neatins; serverul neatins (în afară de proba de legătură cerută de Ionuț, intrarea de mai sus).

**Rezultat:**
- **Punctul 19 (commitul `c4ad19f`)** — `/api/sanatate` e legată înaintea sesiunii: cu sau fără cookie răspunde la fel, depozitul sesiunilor nu e întrebat, iar cu baza picată dă 503, nu 500. Testul întâi, văzut roșu (4 din 5), apoi codul.
- **Pagina „Server și copii”** (Zona tehnică, doar Admin general; `GET /api/adm/server`): versiunea softului, ora serverului și fusul mașinii, de când merge, spațiul liber pe discul folderului de date, ultima copie reușită din fiecare dintre cele trei locuri — cu semnul roșu „mai veche de 36 de ore” — și ultima eșuată, dacă e mai nouă. Pagina doar citește; de aici nu se pornește nicio copie. Fără migrare.
- **Fișierele de stare ale copiilor** (format hotărât acum, de mine; scripturile de la oprirea 3 îl scriu): în folderul din setarea nouă `STARE_DIR`, câte un fișier pe loc — `loc1.stare`, `loc2.stare`, `loc3.stare` —, un rând pe copie: `<când, ISO cu fus>;<reusita|esuata>;<octeți>`. Rândurile goale, cu `#` sau stricate sunt sărite. Fără `STARE_DIR`: „Pe această instalare copiile automate nu sunt pornite.”
- **Scriptul de măsurare** — `server/scripts/proba/masoara-b.mjs` (Node simplu): B1 deschiderea ofertei, B2 salvarea produselor, B3 PDF-ul ofertei (prima rulare separat), B4 formularul Bilka, B5 cinci PDF-uri deodată; 3 rulări de încălzire, 20 măsurate; tabel cu median, al 95-lea procent, maxim și un fișier cu toate valorile. Lucrează doar cu un cont al unei firme de probă (firma poartă în denumire „(firmă de probă)”; altfel refuză) și refuză parola în linia de comandă.
- **Oferta lungă de probă** — `server/scripts/proba/oferta-lunga.json`: acoperișul ofertei-model E01 + 40 de accesorii + un supliment = 68 de linii, scrisă pe codurile produselor (aceeași pe orice mașină cu catalogul din `docs/import/Bilka`).
- **Datele de probă** — `npm run date-de-proba` (`server/scripts/proba/dateDeProba.ts`): listele din seed, contul de probă al lui Ionuț (Admin general, parolă de început aleatoare, „trebuie schimbată”) și contul de rezervă (parolă aleatoare, pe care n-o arată nimeni), catalogul Bilka importat și activat (3425 de produse), două firme de probă cu șablonul de referință al formularului Bilka, șapte conturi pe roluri, cinci oferte-model (E01, E02, E04, E08, E12) cu cifrele etaloanelor la zero diferență — scriptul se oprește cu eroare la orice diferență — și oferta lungă.
- **Rularea de referință de la birou** — `server/scripts/proba/rulare-de-referinta.mjs`; raportul, cu toate valorile: `docs/verificari/S34-proba-birou.md` (și `S34-proba-birou/*.json`). Medianele, în milisecunde, modul de lucru / modul de producție: B1 655,6 / 659,1 · B2 730,3 / 722,7 · B3 842,5 / 849,9 (prima rulare 1463,8 / 1271,1) · B4 543,2 / 526,3 · B5 1816,7 / 1776,4. Cele două feluri dau practic aceleași cifre (sub 4 % între mediane). Calculatorul: Intel Core i7-1260P, 16 GB.
- **Condițiile rulării (punctul 4), ținute:** fiecare fel pe o schemă goală făcută pentru rulare și ștearsă la sfârșit (`ofertare_dev · schema test_proba_referinta_lucru`, apoi `…_productie`) — nu schema suitei și nu baza de lucru; numele bazei arătat înainte, fără utilizator și parolă; setările doar din mediul comenzii (citirea lui `.env` oprită pentru programele pornite de rulare); folder de date propriu, cu „test” în nume, șters la sfârșit; portul 4010; `/api/sanatate` al instanței de lucru întrebat înainte și după — `ok` de fiecare dată. După rulare am verificat că schemele nu mai există.

**De unde vine parola contului de măsurătoare (punctul 9):**
- *La birou:* o face rularea de referință, pe loc (aleatoare), o ține doar în memoria ei și o dă programelor prin variabila de mediu `PROBA_PAROLA` — întâi lui `date-de-proba` (care o pune contului `agent1@proba.local`), apoi scriptului de măsurare. Dispare odată cu schema rulării. Nu e afișată și nu ajunge în niciun fișier.
- *Pe server (propunere, se construiește la oprirea 3):* o face scriptul de instalare, pe server, și o ține în fișierul de setări al serverului, citibil doar de root, lângă celelalte secrete; `date-de-proba` și scriptul de măsurare o primesc tot prin `PROBA_PAROLA`, din mediul comenzii. Dacă măsurătoarea se rulează de la birou spre server, valoarea e citită prin SSH direct în mediul comenzii, fără afișare. În niciun caz nu trece prin chat, JURNAL sau git.
- Parolele de început ale celorlalte conturi de probă nu se afișează: se scriu doar dacă se cere, într-un fișier nou (`PROBA_FISIER_PAROLE`, cale întreagă, niciodată suprascris), de unde Ionuț își ia parola contului lui și apoi șterge fișierul.

**Ce ajunge în instanța de lucru de la birou (punctul 12):** doar legătura „Server și copii” din Zona tehnică, vizibilă numai pentru Admin general; pagina arată versiunea („dezvoltare”), ora, de când merge programul, spațiul liber și propoziția „Pe această instalare copiile automate nu sunt pornite.” Nimic altceva nu se schimbă la birou: scripturile de probă nu sunt rulate de nimeni singure, iar `date-de-proba` refuză baza de lucru.

**Hotărâri luate la construcție, de verificat de Claude chat:**
1. `date-de-proba` **refuză mai strict decât cere fișa**: nu doar pe o bază cu clienți, oferte sau comenzi, ci și cu firme sau conturi (deci și a doua rulare); în afara producției refuză și dacă baza (ori schema) sau folderul de date nu au „test” în nume.
2. **Ofertele-model sunt construite cu funcțiile testelor** (`server/tests/etalonApi.ts`, `server/tests/etalon/incarcaEtalon.ts`), ca să nu existe o a doua scriere a aceleiași logici. Urmare pentru oprirea 3: pe server, `date-de-proba` are nevoie de folderele `server/tests/`, `docs/etalon/`, `docs/import/Bilka/`, `docs/Liste/Bilka/2026-09/` și de `tsx` — deci se rulează din containerul de teste (cel în care rulează și suita pe server), nu din imaginea de producție.
3. **B5 se face pe cinci oferte lungi la fel, nu pe una** (motivul, mai jos). Scriptul de măsurare creează deci cinci oferte lungi la fiecare rulare — doar în firma de probă.
4. Contul de măsurătoare (`agent1@proba.local`) **nu e marcat „trebuie schimbată”** (îl folosește un script); toate celelalte conturi de probă sunt marcate.
5. Testul datelor de probă (`adm-s34c`) își ține schema lui în baza de test, `test_date_proba` (ca `test_restore`), golită la fiecare rulare; schema rămâne în bază între rulări.

**Observație — o slăbiciune veche, în zona înghețată, neatinsă:** două PDF-uri de același fel ale **aceleiași** oferte, făcute în aceeași secundă, primesc același nume de fișier (numele ține ora până la secundă), iar al doilea îl rescrie pe primul — și dacă primul tocmai se descarcă, descărcarea se rupe. Am dat de ea la prima încercare a rulării de referință (B5 pe o singură ofertă s-a oprit de două ori; ambele încercări au lucrat pe scheme de test proprii, șterse la oprire). În folosirea obișnuită ar cere două apăsări în aceeași secundă pe aceeași ofertă, iar cele două fișiere ar avea același conținut. Nu am schimbat nimic: e de hotărât de Ionuț și Claude chat dacă intră ca BUG.

**Verificări:**
- testele noi, văzute roșii înaintea codului: `server/tests/adm-s34b.test.ts` (16 — pagina), `server/tests/adm-s34c.test.ts` (24 — datele de probă și scriptul de măsurare), `web/src/pages/serverSiCopii.test.tsx` (13); cele 5 teste de la punctul 19 sunt în `adm-s34a.test.ts`;
- suita întreagă de server: **63 de fișiere, 773 de teste verzi**; etaloanele **14 / 14**; `tsc --noEmit` curat. La prima rulare întreagă un fișier vechi (`ofe-s26b`) a picat din vina testului nou `adm-s34b`, care luase două serii de ofertă folosite acolo; i-am dat serii proprii și am rulat din nou toată suita;
- ecran: **28 de fișiere, 346 de teste verzi**; `tsc -b` curat; oxlint 38 de avertismente (pragul); `vite build` trece;
- în browser, pe instanța de test (4010 / 5175): `server/scripts/verificari-browser/s34b-server-si-copii.cjs` — 17 / 17 fără fișiere de stare, 23 / 23 cu fișiere de stare de probă; capturile, pe ecran lat și la 390 px, în `docs/verificari/S34-capturi/`;
- `git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii; `docs/etalon`: neatins; niciun secret în ce s-a comis (doar valori inventate în teste);
- instanța de lucru (4000 / 5173) a răspuns `ok` la `/api/sanatate` după fiecare salvare și la sfârșit; instanța de test a fost oprită.

**Documentele lui Claude chat**, comise separat, neschimbate: `a87190e` (FISA-SERVER v1.3, PREGATIRE-FAZA-3 v2.7, PLAN v0.75) și `e75def4` (FISA-SERVER v1.4, PREGATIRE-FAZA-3 v2.8, PLAN v0.76 — apărute pe disc în timpul opririi).

**Următorul pas:** Claude chat verifică oprirea 2. Oprirea 3 (fișierele serverului: imaginea, compunerea, scripturile de pe server și de pe calculatorul din birou) **nu e începută**. De ținut minte pentru ea: punctele 21, 22 și 23 din capitolul 10 și cele două urmări de mai sus (formatul fișierelor de stare; unde rulează `date-de-proba` pe server).

## 2026-12-24 — S34, începutul opririi 3: sesiunile și schema (BUG-40), numele bazei din testul `adm-s34c`, ce lasă rularea de referință

**Obiectivul:** cele trei îndreptări cerute de Claude chat la verificarea opririi 2 (`docs/FISA-SERVER.md` v1.5, capitolul 10, punctele 28, 29 și 32), înaintea fișierelor serverului. Commitul `450a6b1`.

**Punctul 28 — BUG-40, sesiunile și schema.**
- **Citirea de confirmare, fără nicio scriere pe baza de lucru:** tabelul `session` din schema `public` (a instanței de lucru) avea **2097 de rânduri**, dintre care **2096 ale unor utilizatori care nu există în `public`** — 483 ai schemei de test, 3 ai schemei testului datelor de probă, 1610 ai unor scheme golite sau șterse între timp — și **1** al instanței de lucru; tabelul `session` din schema de test avea **0 rânduri**. Se confirmă: orice instanță pornită pe altă schemă decât `public` își scria sesiunile în `public`.
- **Testul întâi, văzut roșu** (`server/tests/adm-s34d.test.ts`, 6 teste; 5 roșii înaintea codului): schema sesiunilor se ia din adresa bazei; pentru `public` opțiunile depozitului sunt exact cele de până acum; după intrare, rândul sesiunii e în schema aplicației și nu în `public`; „cine sunt” merge; ieșirea șterge rândul. Rularea roșie a mai scris 3 rânduri în `public.session` (2100) — era chiar greșeala de dovedit.
- **Codul** (`server/src/modules/accounts/session.ts`): `schemaSesiunilor` și `optiuniDepozitSesiuni`; pentru `public` depozitul sesiunilor rămâne exact ca înainte.
- **Verificat:** după salvarea fișierului, instanța de lucru răspunde `ok` la `/api/sanatate`; pe instanța de test intrarea în cont merge (intrare 200, „cine sunt” 200, ieșire 204, apoi 401), iar rândul sesiunii apare și dispare în schema de test, cu `public.session` neschimbat (2100, dintre care 1 al lucrului). **Din tabelul de sesiuni al bazei de lucru nu s-a șters nimic.**

**Punctul 29:** în `server/tests/adm-s34c.test.ts` numele bazei vine din adresa bazei de test, nu mai e scris.

**Punctul 32:** rularea de referință (`server/scripts/proba/rulare-de-referinta.mjs`) șterge la sfârșit folderele pe care le-a construit ea (`server/dist`, `web/dist`) — și doar dacă nu existau dinainte. Folderul `server/dist` rămas de la rularea din oprirea 2 a fost șters; `web/dist` exista dinainte și a rămas.

**Verificări:** `adm-s34d` + `adm-s34a` + `adm-s34a-azi` 65 / 65; `adm-s34c` 24 / 24; `adm-s34b` + `adm-s34d` 22 / 22; `tsc --noEmit` curat. Suita întreagă a fost rulată la sfârșitul opririi 3 (intrarea următoare).

**Documentele lui Claude chat**, comise separat, neschimbate: `481c2b5` (FISA-SERVER v1.5, ANALIZA-FURNIZOR-SERVER v1.2, CERERI-BUG-S25 v2.29, PLAN v0.77, PREGATIRE-FAZA-3 v2.9).

## 2026-12-24 — S34, oprirea 3 din trei: fișierele serverului

**Obiectivul:** tot ce trebuie ca softul să fie pus pe server la S35 — imaginea, compunerea, proxy-ul și scripturile —, doar în depozit, cu verificarea „pe uscat” (`docs/FISA-SERVER.md` v1.5, capitolul 4 „Oprirea 3”, capitolele 6 și 7, capitolul 10 — punctele 1, 5, 6, 7, 8, 10, 11, 15, 16, 21, 22, 23, 25, 26, 27). **Nimic nu s-a instalat pe calculatorul din birou; serverul a rămas neatins** (nicio legătură la el); BUG-39 neatins.

**Ce s-a făcut — folderul `instalare/`** (31 de fișiere; ordinea de rulare și „ce faci când” în `instalare/README.md`):
- `Dockerfile` (Node 24.19.0; Chrome-ul fixat de puppeteer 25.16.0; bibliotecile din `README.md`; fonturile din proiect; fără root; aceeași așezare a folderelor ca în depozit; ținte `aplicatie` și `teste`), `Dockerfile.dockerignore`, `compose.yml` (PostgreSQL 17.11 fără port publicat, cu ordonarea generală ICU pusă o singură dată; aplicația; Caddy; serviciile de teste și de date de probă, doar la cerere), `Caddyfile`, `server.env.exemplu` (doar numele setărilor);
- `pe-server/` (14 scripturi): `comun.sh`, `pregateste-sistemul.sh`, `instaleaza-versiunea.sh`, `copie.sh`, `da-copia.sh`, `locul-2.sh`, `restaureaza.sh`, `stare.sh`, `intretinere.sh`, `date-de-proba.sh`, `teste.sh`, `proba-a.sh`, `proba-b.sh`, `proba-c.sh`;
- `de-la-birou/` (10 scripturi și fișierul de pornire): `comun.sh`, `leaga-serverul.sh`, `pune-cheia.sh` + `pune-cheia.cmd`, `trimite-versiunea.sh`, `pe-server.sh`, `cheia-copiilor.sh`, `trage-copia.sh`, `urmareste-48h.sh`, `proba-a4.sh`, `masoara-b.sh`;
- în afara folderului: `.gitattributes` (regula LF pentru `instalare/`, CRLF pentru `.cmd`), `.gitignore` (fișierul de setări al serverului, copiile, fișierele criptate), `README.md` (trimiterea la `instalare/README.md`).

**Față de planul din `docs/verificari/S34-plan.md`:**
- testele sunt în `server/tests/adm-s34e.test.ts` (planul spunea `adm-s34d`; numele l-a luat între timp testul de la BUG-40);
- în plus față de lista din plan: `locul-2.sh` (primește părțile publice ale cheilor copiilor), `intretinere.sh` (jurnal, repornire, spațiu — pentru „ce faci când”), `teste.sh`, `proba-b.sh`, `leaga-serverul.sh` (singurul loc în care se scrie adresa serverului: fișierul de legătură din `.ssh`), `pe-server.sh`, `cheia-copiilor.sh`, `proba-a4.sh`, `masoara-b.sh`, `Dockerfile.dockerignore`;
- **regula LF și fișierul de pornire al lui `pune-cheia`** (punctul 22): fișierul `.cmd` e al Windows-ului și are nevoie de CRLF. Am împăcat-o cu o a doua regulă în `.gitattributes`, doar pentru `instalare/**/*.cmd` (CRLF); testul cere LF peste tot în `instalare/` și CRLF doar acolo. Fișierul de pornire e ținut la minimum (fără etichete), iar tot ce face e în `pune-cheia.sh`, cu LF;
- **arhiva unei versiuni** se face cu fișierele așa cum stau în depozit (LF), oricum ar fi pus Git pe calculatorul din birou — altfel sumele migrărilor ar depinde de calculatorul de pe care se trimite;
- **restaurarea pe un server cu date** are un pas aparte, `restaureaza.sh --pune-deoparte`: face o copie, oprește aplicația, redenumește baza și mută fișierele în alt volum — nu șterge nimic; restaurarea însăși refuză în continuare orice bază sau folder care nu sunt goale;
- versiunile imaginilor (Node 24.19.0, PostgreSQL 17.11, Caddy 2) există în registrul public (întrebat de la birou); construirea lor nu a putut fi încercată fără Docker.

**Verificarea „pe uscat”** — `server/tests/adm-s34e.test.ts`, 62 de teste, scrise întâi și văzute roșii (44 din 44 câte erau atunci, cu folderul lipsă), rulate cu `bash`-ul venit cu Git, găsit explicit (dacă lipsește, testele pică și spun de ce):
- fiecare script trece `bash -n`, pornește cu oprirea la prima eroare și nu afișează comenzile rulate; niciun sfârșit de rând de Windows; nicio adresă IP, nicio cale de pe calculatorul din birou, nimic care arată a parolă sau cheie; fișierul de setări are doar nume;
- imaginea, compunerea și proxy-ul, citite ca text și ca structură (cerințele din capitolul 4 și punctul 15);
- fișierele de stare: formatul citit de pagina „Server și copii”, înlocuirea dintr-o mișcare, ultimele 400 de rânduri;
- regulile de păstrare: pe server (7 de noapte, 3 dinaintea actualizărilor), la birou (30 de zile și prima din lună, 12 luni), versiunile (ultimele 3);
- `da-copia`: cele trei cereri îngăduite, 11 cereri refuzate, semnul „trasă la …” doar după confirmarea cu suma bună;
- tragerea copiei la birou, cu `ssh` înlocuit de un martor care rulează `da-copia`: legătură ruptă, copie stricată pe drum, copie bună, a doua tragere;
- copia și restaurarea de la un capăt la altul, cu `docker` înlocuit de un martor: copie eșuată (rândul „esuata”, nimic șters), copie reușită, geamăna criptată și decriptată cu perechea ei, restaurarea de probă, o copie stricată, refuzul pe o bază cu tabele;
- criptarea cu o cheie publică de probă, într-un inel separat; `trimite-versiunea` pe un depozit de probă, cu `ssh` și `scp` înlocuite de martori (refuzurile; ce intră în arhivă; versiunea din arhivă e commitul trimis);
- `pune-cheia`: nicio parolă și nicio unealtă de dat parola; `leaga-serverul` și `pe-server`; pachetele de platformă pentru Linux din `package-lock.json`.

**Verificări:**
- suita întreagă de server: **65 de fișiere, 841 de teste verzi**; etaloanele **14 / 14**; `tsc --noEmit` curat. La prima rulare întreagă a picat un test din oprirea 1 (`adm-s34a`), care cerea ca `.gitattributes` să aibă doar regula fișierului `VERSIUNE`; l-am adus la punctul 6 din capitolul 10 (reguli doar pentru `VERSIUNE` și pentru `instalare/`, nicio regulă generală) și am rulat din nou toată suita;
- ecran (neatins în această oprire): **28 de fișiere, 346 de teste verzi**; `tsc -b` curat; oxlint 38 de avertismente (pragul); `vite build` trece;
- `git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii; `docs/etalon`: neatins; niciun secret, nicio adresă de server și nicio cale de pe calculatorul din birou în ce s-a comis;
- în git, fișierele din `instalare/` au sfârșit de rând LF (`pune-cheia.cmd`, CRLF), iar scripturile sunt marcate ca rulabile;
- instanța de lucru (4000 / 5173) răspunde `ok` la `/api/sanatate` la sfârșit; nicio instanță de test nu a fost pornită în această oprire.

**Ce nu a putut fi dovedit înainte de server** (lista întreagă e în `instalare/README.md`, ultimul capitol): construirea imaginii pe Linux din `package-lock.json` făcut pe Windows și motoarele Prisma; compunerea primită de Docker, sănătatea, limitele de memorie sub cinci PDF-uri deodată, fusul din containere; migrările, seed-ul, restore și datele de probă rulate în imagine; Chrome pe Linux și PDF-urile la fel; suita pe Linux; ordonarea bazei; certificatul, antetele și jurnalul proxy-ului; `pregateste-sistemul` de la un capăt la altul; instalarea, revenirea singură și revenirea la o versiune dinainte; oprirea la semnal a programului întreg; copia de noapte programată, tragerea cu confirmare, restaurarea adevărată; cifrele probei A, B și C.

**Următorul pas:** Claude chat verifică oprirea 3 (fiecare fișier, citit; scripturile față de capitolele 6 și 7; că nicio cale și niciun secret nu sunt scrise în ele). **S35 nu începe** până la verificare și până nu pornește Ionuț serverul.

## 2026-12-24 — S34, completarea opririi 3 și planul S35

**Obiectivul:** pasul scurt dinaintea serverului (`docs/FISA-SERVER.md` v1.6, capitolul 10, punctele 34–37): `restaureaza --pune-deoparte` îndreptat, testele care cer fișiere din afara imaginii — cu suita rulată din arhivă —, completările probei și planul S35. **Nicio legătură la server; nimic instalat pe calculatorul din birou; `mot/`, zona documentelor (BUG-39) și baza de lucru, neatinse; testele, doar pe baza de test. Fără migrare.**

**Punctul 34 — `restaureaza.sh --pune-deoparte`, totul sau nimic** (testele întâi: 8 noi, cu martorul de Docker lărgit ca să poată face un pas să pice la comandă):
- ordinea: refuză dacă există deja o bază sau un volum puse deoparte cu același nume → o copie nouă (`copie actualizare`, cu numele spus) → oprește aplicația → **copiază** fișierele într-un volum alăturat (nu le mută) → verifică copia (sumele fiecărui fișier și numărul lor, egale) → redenumește baza → face o bază goală → **abia la urmă** golește folderul de date;
- dacă pică ceva înaintea golirii, pasul întoarce ce a apucat să facă: baza își ia numele înapoi, volumul făcut de el e scos, aplicația e repornită dacă mergea — și spune „Serverul e cum era”. Dacă pică chiar golirea, nu mai întoarce nimic și spune unde sunt fișierele, baza și copia;
- `stare.sh` arată ce e pus deoparte (bazele, cu mărimea; volumele). Nu există script care să șteargă ce e pus deoparte: rămâne hotărârea lui Ionuț;
- `instalare/README.md`: „restaurare pe același server” rescrisă (ordinea, ce se face dacă restaurarea nu reușește, ce se face dacă pasul s-a oprit la jumătate).

**Punctul 35 — testele din afara imaginii:**
- `adm-s34a`: testele pentru `server/.env.example` și `.gitattributes` verifică depozitul, nu softul — se sar când nu există folderul `.git`; la fel, tot fișierul `adm-s34e`;
- `ofe-s33a` cere `web/src/pages/oferta/s33-alta-culoare.cazuri.json`: fișierul e copiat acum în ținta `teste` a imaginii, iar un test nou citește `Dockerfile` și cere să fie acolo;
- **dovada:** `server/scripts/proba/suita-din-arhiva.mjs` — arhiva unui commit, despachetată, din care rămâne doar ce copiază `Dockerfile` în ținta `teste` (lista scoasă din `Dockerfile`), cu mediul serviciului `teste` din compunere și fără `git` în cale. Pe commitul `9e160bc`: **65 de fișiere, 862 de teste — 777 trecute, 0 căzute, 85 sărite** (83 din `adm-s34e`, 2 din `adm-s34a`); **etaloanele 14 / 14**. Raportul: `docs/verificari/S34-suita-din-arhiva.md` (cu prima rulare, de dinaintea îndreptărilor, care a arătat cele trei căderi așteptate și una făcută de folderul meu de lucru).

**Punctul 36 — completările probei** (teste noi în `adm-s34e`):
- `proba-b.sh` notează memoria cât ține măsurătoarea: a serverului (totalul și cel mai mic „disponibil”) și a containerului aplicației, față de limita lui — pentru regula lui B5;
- `urmareste-48h.sh`: la un răspuns rău întreabă pe loc și o adresă publică cunoscută și scrie în rând dacă biroul avea internet;
- `proba-c.sh porneste` refuză cât merge o măsurare și pune deoparte, sub alt nume, valorile unei rulări dinainte; `proba-c opreste` e trecut în README la sfârșitul probei;
- repornirea cerută de sistem: o spun `pregateste-sistemul.sh` (la sfârșit) și `stare.sh`.

**Peste ce cerea fișa** (găsite pregătind planul S35; fiecare cu test):
- `stare.sh` se oprea pe un server fără nicio versiune instalată — exact starea de la oprirea 1 din S35; acum spune „Nicio versiune instalată încă” și arată restul;
- comandă nouă, `intretinere.sh reporneste-serverul`, ca și repornirea să se facă printr-un script din depozit.

**De știut, spus și în raport:**
- adresa publică de control din `urmareste-48h.sh` e `https://www.google.com/generate_204` (se poate schimba prin mediu, fără a atinge scriptul);
- a doua copie cerută în același minut e refuzată („există deja”): numele copiei poartă minutul;
- o a doua rulare a lui `--pune-deoparte`, după una oprită la jumătate, face o copie a stării rămase — copia bună e cea a primei rulări (README o spune);
- memoria containerului se citește din fișierele sistemului (cgroup v2): de dovedit pe server;
- regula „test” din numele folderului de date caută în toată calea, nu doar în nume. Neschimbat.

**Planul S35** — `docs/verificari/S35-plan.md`, cu cele 12 lucruri de la punctul 37. **Cât îl scriam, fișa a ajuns la v1.7** (hotărârea lui Ionuț despre ordine: după S35 vine S36, mutarea datelor reale; cele 48 de ore merg în fundal). Planul S35 e adus la v1.7, punctul 40. **Planul S36** (punctul 41) **nu e scris**: nu a fost cerut în mesajul lui Ionuț — aștept cuvântul lui. De hotărât, din plan: acordul pentru folderul de copii `D:\ROOFDATA-COPII\` și pentru sarcina programată zilnică; „oprirea 0” (cinci unelte mici de verificare, în depozit, înaintea serverului); drumul parolei de început; cine face capturile paginii „Server și copii”.

**Verificări:**
- suita întreagă de server: **65 de fișiere, 862 de teste verzi** (21 noi față de oprirea 3, în `adm-s34e`); etaloanele **14 / 14**; `tsc --noEmit` curat;
- suita rulată din arhivă: mai sus;
- ecran (neatins): **28 de fișiere, 346 de teste verzi**; `tsc -b` curat; oxlint 38 de avertismente (pragul); `vite build` trece;
- `git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii; `docs/etalon`: neatins; niciun secret, nicio adresă de server și nicio cale de pe calculatorul din birou în ce s-a comis (în planul S35 apare, ca propunere, doar numele folderului de copii);
- instanța de lucru (4000 / 5173) răspunde `ok` la `/api/sanatate` la sfârșit; nicio instanță de test nu a fost pornită.

**Commituri:** `74f3e0c` (documentele lui Claude chat, v1.6, neschimbate), `9e160bc` (punctele 34–36), `7b57fe5` (documentele lui Claude chat, v1.7, neschimbate), apoi raportul, planul și documentele de sfârșit. **Push-ul rămâne al lui Ionuț.**

**Următorul pas:** Claude chat verifică completarea opririi 3 și planul S35; Ionuț hotărăște dacă scriu acum planul S36. **S35 nu începe** până la verificare și până nu pornește Ionuț serverul.

## 2026-12-25 — S34, a doua completare; planul S35 adus la hotărâri; planul S36

**Obiectivul:** ultimul pas dinaintea serverului (`docs/FISA-SERVER.md` v1.8, capitolul 10, punctele 42–46): a doua completare (punctul 44 — cele cinci unelte de verificare ale lui S35 și patru îndreptări găsite la verificare), planul S35 adus la cele opt hotărâri (punctul 43) și planul S36 (capitolul 8.7 și punctul 45). **Nicio legătură la server; nimic instalat pe calculatorul din birou; baza de lucru, `mot/` și zona documentelor, neatinse; nimic din datele reale nu a plecat de pe calculator; testele, doar pe baza de test. Fără migrare.**

**Întâi documentele lui Claude chat, neschimbate** (commitul `04f2e7c`): FISA-SERVER v1.8, PLAN v0.80, PREGATIRE-FAZA-3 v2.11.

**A doua completare — commitul `168196f`, testele întâi** (fișier nou, `server/tests/adm-s34f.test.ts`, 31 de teste, văzute roșii; `adm-s34e` adus la zi):

- **(a) Operațiile de pe server nu depind de legătură.** Până acum un script pornit de la birou scria direct în legătura SSH: dacă ea cădea, scriptul murea la mijloc. Acum orice script care schimbă starea serverului pornește ca **operație** (`ca_operatie`, în `pe-server/comun.sh`): e repornit desprins de legătură, cu toată ieșirea într-un jurnal de pe server (`/srv/ofertare/jurnale/`, doar root, ultimele 40), încheiat cu `=== incheiat: <când> · cod <cod>`; cel care l-a pornit doar urmărește jurnalul. Comenzi noi: `intretinere ultima-operatie` (arată jurnalul; dacă operația încă merge, o urmărește) și `intretinere operatii`; `stare` arată ultima operație. Testul cerut: cu ieșirea închisă la mijloc, operația se încheie, iar jurnalul e întreg. Operații: `pregateste-sistemul`, `instaleaza-versiunea`, `copie`, `restaureaza` (toate felurile), `date-de-proba`, `teste`, `proba-b`, `proba-c restaurare`.
- **Parolele nu ajung în jurnal.** `proba-b parola` răspunde înainte de a deveni operație. `date-de-proba` s-a despărțit în două: generarea datelor (operația) și arătarea parolei de început — după operație, direct celui care a pornit scriptul, o singură dată, cu fișierul de parole șters abia după. Dacă legătura cade înainte, `date-de-proba parola` o arată o dată.
- **(b) Versiunea care n-a pornit nu rămâne pe disc.** Am ales amândouă locurile: când versiunea dinainte răspunde din nou sănătos, **revenirea însăși** șterge folderul, imaginea și arhiva versiunii căzute; când nu poate (prima instalare, la care aplicația rămâne pornită pentru jurnal; revenirea care n-a reușit), versiunea e ținută minte în `versiuni-nepornite.txt` și o șterge **următoarea instalare reușită**. O versiune care a mai mers cândva nu e ștearsă așa. Testele rulează instalarea de la un capăt la altul, cu Docker înlocuit de un martor (în bash-ul venit cu Git, legătura „curenta” se poate face cu `MSYS=winsymlinks:lnk`).
- **(c)** Copia de noapte pe un server fără nicio versiune instalată spune „nu am ce copia” și iese curat, fără rând „esuata”.
- **(d)** `proba-b` notează și `memory.peak`. De știut: e vârful de la pornirea containerului, nu doar din timpul măsurătorii — raportul o spune lângă cifră; pe un sistem fără acest fișier spune că lipsește.
- **Uneltele lui S35:** `stare.sh` arată versiunile exacte ale imaginilor care merg (PostgreSQL, Caddy, Node); `de-la-birou/perechi.sh` (PDF-urile pe perechi și listele ordonate — `pdf-perechi.mjs`, `liste-ordonate.mjs`, `perechea-de-la-birou.mjs`, `instanta-de-proba.mjs`; pe server `pe-server/liste-ordonate.sh`, doar citire); `de-la-birou/capturi.sh` cu `verificari-browser/s35-adresa-publica.cjs`; `de-la-birou/programeaza-tragerea.sh pune | stare | scoate` — **scris și testat cu un martor, nerulat**.

**Încercate de-adevăratelea la birou, fără server** (instanță de test făcută pe loc: schemă cu „test” în nume, portul 4010; ștearsă la sfârșit; baza de lucru neatinsă):
- partea de la birou a perechilor: cele trei PDF-uri ale ofertei lungi (oferta 3 pagini, oferta detaliată 4, tabelul de facturare 3) și cele patru liste (3425 de produse, 6 clienți, 2 firme, 51 de nume „cu probleme”); două rulări la rând dau același text, pagină cu pagină;
- capturile: 7 din 7 verificări, șase capturi (intrarea, lista ofertelor, oferta lungă; la lat și la 390 px).

**Găsite pe drum, spuse în raport:**
- **Baza de la birou ordonează după regulile Windows-ului pentru engleză** (`English_United States.1252`), nu după ICU: la listele ordonate ale lui S35 sunt de așteptat diferențe față de server. Trecut în planul S35.
- **Locul fișierelor e scris în bază ca pe Windows** (`oferte\<id>\documente\…`), în trei tabele (documentele ofertei, atașamentele ofertei și ale comenzii). Pe Linux softul nu le-ar găsi: după mutare, documentele și atașamentele făcute la birou nu s-ar deschide, deși numărătorile ar ieși egale. **Nu am îndreptat nimic** (zonă înghețată): e în planul S36, punctul 9, cu trei feluri de îndreptare și propunerea mea; hotărârea e a lui Claude chat și a lui Ionuț.
- După o instalare căzută, uneltele de pe server rămân cele ale versiunii trimise (se aduc la loc cu `trimite-versiunea <commitul-bun> --doar-uneltele`) — în README și în planul S35.
- Mesajele de eroare ale unei operații vin acum pe aceeași ieșire cu restul (jurnalul le ține împreună); codul de ieșire rămâne al operației.
- Sarcina zilnică de la birou: cât ține tragerea, pe ecran stă o fereastră neagră; merge doar cât e cineva intrat în contul Windows.

**Planul S35** (`docs/verificari/S35-plan.md`), adus la punctul 43: oprirea 1 legată de oprirea 2 dacă iese fără nicio abatere (cu ce înseamnă „abatere”); măsurătoarea B la rând, cu ora notată, fără orele 10–17; pas nou la oprirea 3 — revenirea singură a instalării, cu o versiune stricată cu bună știință pe o ramură de probă (punctul 13 al planului); acordul pentru copii, dat; capturile „Server și copii”, ale lui Ionuț; „oprirea 0”, făcută. **Un singur lucru nou de hotărât:** dovada regulii 44 a pe serverul adevărat, prin închiderea legăturii în timpul instalării versiunii stricate.

**Planul S36** (`docs/verificari/S36-plan.md`) — cele opt lucruri din capitolul 8.7 și punctul 45; doar plan, niciun script al mutării și nimic din BUG-39. Pe scurt: sumele de control se calculează în PostgreSQL, la fel la amândouă capetele; exportul repetiției vine de la birou (date de probă scrise pe Windows); repetiția face drumul dus, întoarcerea și restaurarea adevărată a unei copii, apoi lasă serverul cum l-a lăsat S35; înghețarea vine abia după „Merge”; `trimite-versiunea` află de datele reale dintr-un semn scris de mutare. Zece lucruri de hotărât, în frunte cu locul fișierelor.

**Verificări:**
- suita întreagă de server: **66 de fișiere, 893 de teste verzi** (31 noi, în `adm-s34f`); etaloanele **14 / 14**; `tsc --noEmit` curat;
- suita rulată din arhivă, pe commitul nou: pe `168196f`, **66 de fișiere, 893 de teste — 783 trecute, 0 căzute, 110 sărite** (83 din `adm-s34e`, 2 din `adm-s34a`, 25 din `adm-s34f` — toate, teste ale depozitului); etaloanele **14 / 14** (`docs/verificari/S34-suita-din-arhiva.md`);
- ecran (neatins): **28 de fișiere, 346 de teste verzi**; oxlint 38 de avertismente (pragul) — cifrele rulării dinainte, `web/` neavând nicio schimbare;
- `git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii; `docs/etalon`: neatins; `server/src` și `web/`: nicio schimbare; niciun secret, nicio adresă de server și nicio cale de pe calculatorul din birou în cod;
- instanța de lucru (4000 / 5173) răspunde `ok` la `/api/sanatate` înainte și după fiecare instanță de test pornită.

**Următorul pas propus:** Claude chat verifică a doua completare și cele două planuri; hotărârile la planul S36 (întâi locul fișierelor) și la singurul lucru nou din planul S35; apoi „Boot” și S35.

## 2026-12-25 — S36, oprirea 0: BUG-39, BUG-41, scripturile mutării, repetiția cu datele reale la birou

**Obiectivul:** oprirea 0 a lui S36, făcută înaintea lui S35 (`docs/FISA-SERVER.md` v1.9, capitolul 10, punctele 47–51): BUG-39, BUG-41, scripturile mutării datelor cu testele lor „pe uscat”, cele patru lucruri de la punctul 50 și planurile S35 și S36 aduse la hotărâri. **Nicio legătură la server (rămâne oprit); nimic instalat pe calculatorul din birou; `mot/` și fișierele etalon neatinse; zona înghețată deschisă doar pentru BUG-39 și BUG-41, cu acordul lui Ionuț; baza de lucru doar citită, doar pentru repetiția cu datele reale; nimic din datele reale în git, în JURNAL, în rapoarte sau în sesiune.**

**Pasul 0 — exportul lui Ionuț.** Fișierul numit de el (exportul din 24.12.2026) a fost copiat din Descărcări în folderul de copii, în `mutare` — copie identică, 148.819.975 de octeți; originalul și restul folderului Descărcări, neatinse.

**Pasul 1 — documentele lui Claude chat, neschimbate** (commitul `0dcd49f`): FISA-SERVER v1.9, PLAN v0.81, PREGATIRE-FAZA-3 v2.12, CERERI-BUG-S25 v2.32.

**BUG-39 — commitul `8907c7c`, testul întâi** (`server/tests/ofe-s36a.test.ts`, văzut roșu): un fișier scris nu mai e rescris niciodată. PDF-urile ofertei, avizul, nota de retur și formularul Bilka se scriu printr-un singur ajutor (`scrieFisierNou`, în `server/src/lib/fisiereDate.ts`): „doar dacă nu există”; dacă numele e luat (două cereri în aceeași secundă), al doilea document primește același nume cu un adaos (`-2`, `-3`…). În cazul obișnuit numele rămâne cel dinainte. Fără migrare; etaloanele neatinse.

**BUG-41 — commitul `8d7dd74`, testul întâi** (`server/tests/ofe-s36b.test.ts`): softul găsește fișierul oricum ar fi scris locul lui în bază — cu „\” (cum l-a scris softul de la birou) sau cu „/”. Cele **cinci** locuri de citire (documentele ofertei, atașamentele notițelor, două la atașamentele comenzii, documentele comenzii) trec prin același ajutor (`caleInDate`), care refuză un loc ce ar ieși din folderul de date (`..`, cale absolută). Datele nu se rescriu. De știut: pe Windows testele de descărcare nu pot fi văzute roșii (acolo „\” desparte oricum) — dovada pentru Linux e testul ajutorului cu regulile de cale ale Linuxului; un loc greșit dădea eroare a serverului (500) și dă acum „fișierul nu există” (404), printr-o ramură nouă în `middleware/erori.ts`.

**Scripturile mutării — commitul `d481f50`** (`server/tests/adm-s36a.test.ts`, 43 de teste, cu `docker`, `ssh`, `scp` și uneltele Windows înlocuite de martori; `adm-s34e` adus la zi):

- `server/scripts/mutare/dovada.mjs` — „dovada” unei baze și a unui folder de date: pe tabel numărul de rânduri și suma de control, calculate de PostgreSQL; migrările; contoarele; fișierele; fiecare fișier numit în bază căutat pe disc. Doar citește; nu poartă conținut. Compararea numește tabelul, coloana și numărul de rânduri.
- `proba-de-restaurare.mjs` (motorul repetiției de la birou și al încercării întoarcerii), `export-de-proba.ts` (exportul repetiției; refuză o bază cu vreo firmă care nu e de probă).
- `de-la-birou/trimite-exportul.sh`, `pe-server/muta-datele.sh` (migrări → restaurare → dovadă → comparare → abia apoi pornirea și semnul „date reale”; exportul e șters de pe server oricum), `de-la-birou/intoarcerea.sh`, `de-la-birou/ingheata.sh` și semnul `INGHETAT.txt`, pe care îl ascultă `pornire.cmd`.
- După mutare: `stare.sh` arată felul datelor; datele de probă și măsurătoarea B sunt refuzate; `trimite-versiunea` trimite doar commituri de pe `origin/main`.
- **50 b** — o singură operație odată (a doua e refuzată și i se spune care e în lucru); copia de noapte așteaptă cel mult 30 de minute, apoi lasă rând „esuata”. **50 c** — ordonarea bazei e o setare a serverului (`BAZA_ORDONARE`, implicit `und`), scrisă explicit la facerea oricărei baze goale; `intretinere.sh ordonarea`. **50 d** — numărul propunerilor de import neconfirmate se arată înaintea mutării.

**Repetiția cu datele reale, la birou (50 a) — commitul `0606866`**, raportul `docs/verificari/S36-proba-cu-datele-reale.md` (doar numărători, sume și nume de coloane). Exportul a fost restaurat într-o schemă de test făcută pentru asta și comparat cu baza de lucru, citită într-o tranzacție „doar citire”; schema și folderul repetiției au fost șterse la sfârșit (verificat de două ori).

- **Restaurarea reușește**: 46 de tabele, 14.560 de rânduri, 182 de fișiere, 3 secunde, nicio avertizare; numărătorile restaurate = cele ale exportului; fișierele aceleași, cu aceleași sume; 153 de fișiere numite în bază, toate găsite (150 scrise ca pe Windows — cazul BUG-41); propuneri de import neconfirmate: 0.
- **Verificarea strictă nu trece** (42 de tabele din 46 la fel), din trei cauze care nu sunt pierderi de date, dar care ar opri mutarea în ziua ei: (1) `jurnal_intrare` are la birou 2 rânduri în plus — rândurile de jurnal ale exporturilor înseși, scrise după ce exportul a citit datele (am numărat: amândouă sunt „descarcă tot”); așa cum sunt scrise scripturile, `trimite-exportul` ar refuza orice export făcut din ecran; (2) `updatedAt` diferă la 1 ofertă și 2 conturi — restaurarea își pune singură „data ultimei modificări” la rândurile legate de alt rând din același tabel; (3) `comanda.clientLocalitate`, 1 rând: „gol” devenit „necompletat”.
- **Nu am îndreptat nimic**, nici în date, nici în regula verificării: propunerile sunt în raport (capitolul 7) și în planul S36; hotărârea e a lui Claude chat.

**Planurile — commitul `3a5f648`:** `S35-plan.md` adus la punctele 48 și 51 („da” la dovada regulii 44 a prin închiderea legăturii; ordonarea ca setare; ordinea nouă); `S36-plan.md` adus la punctele 49–51 (cele zece hotărâri la locul lor; oprirea 0 făcută; scripturile cum au ieșit; ce e de hotărât după repetiția cu datele reale).

**Găsite pe drum, spuse și în raport:**
- **Un export scris în folderul de date se arhivează pe sine.** La prima rulare a suitei întregi, testul mutării își scria exportul în folderul de date al testelor; fișierul s-a citit pe sine și a ajuns la 14 GB. Am oprit rularea (pornită de mine), am șters fișierul și am îndreptat (commitul `4930908`): exporturile testului stau în folderul temporar al sistemului, iar `export-de-proba.ts` refuză un fișier de ieșire din folderul de date. „Descarcă tot” din ecran era deja ferit de asta. A doua rulare a arătat urmarea: testul lăsa în folderul de date al testelor câteva exporturi false (`.zip` mici), iar un test vechi de export cere ca un export să nu cuprindă niciun `.zip` — testul mutării își șterge acum folderul de lucru la sfârșit (commitul `f28d120`). Suita întreagă a trecut la a treia rulare.
- **Abatere de la „testele întâi”:** la scripturile mutării am scris întâi scripturile și apoi testul lor (la BUG-39 și BUG-41 testul a fost întâi).
- Două teste vechi din `adm-s34e` țineau regula dinainte („ordonarea scrisă într-un singur loc, fix `und`”); le-am adus la hotărârea 50 c.
- Ce nu se poate dovedi la birou (facerea unei baze cu ordonarea din setare, `muta-datele` pe Docker adevărat, recunoașterea operației în lucru pe Linux) e trecut în `instalare/README.md`, punctele 16–19, și se dovedește la S35 și la repetiția de pe server.
- La o verificare care nu iese, `muta-datele` golește la loc ce a restaurat (capitolul 8.4: „serverul rămâne fără date reale”) — alegerea mea, spusă în plan.
- `trimite-exportul` are nevoie de folderul de copii notat de `cheia-copiilor.sh`, care se rulează abia la S35.
- `ingheata.sh acum` **nu a fost rulat**: doar testul lui, pe o copie, cu martori. Instanța de lucru nu a fost oprită.

**Verificări:**
- suita întreagă de server: **69 de fișiere, 952 de teste verzi** (59 noi: 8 în `ofe-s36a`, 8 în `ofe-s36b`, 43 în `adm-s36a`); etaloanele **14 / 14**; `tsc --noEmit` curat; oxlint 5 avertismente (cele dinainte), 0 erori. Primele două rulări ale suitei întregi au fost oprite de mine, din cauza testului nou (mai sus); a treia a trecut întreagă;
- suita rulată din arhivă, pe commitul nou (`f28d120`): **69 de fișiere, 952 de teste — 820 trecute, 0 căzute, 132 sărite** (83 din `adm-s34e`, 2 din `adm-s34a`, 25 din `adm-s34f`, 22 din `adm-s36a` — toate, teste ale depozitului, care nu ajung în imagine); etaloanele **14 / 14** (`docs/verificari/S34-suita-din-arhiva.md`, ultimul capitol). Cele 21 de teste din `adm-s36a` care rulează și în așezarea imaginii — dovada, exportul, motorul repetiției — au trecut;
- ecran (neatins): **28 de fișiere, 346 de teste verzi**; `tsc -b` curat; oxlint 38 de avertismente (pragul); `vite build` trece;
- `git diff v0.4-comenzi -- server/src/modules/mot`: 0 linii; `docs/etalon`, `web/` și `server/prisma`: nicio schimbare (fără migrare); în `server/src` s-au schimbat doar cele opt fișiere ale lui BUG-39 și BUG-41; niciun secret, nicio adresă de bază și nicio adresă de server în ce s-a comis;
- instanța de lucru (4000 / 5173) răspunde `ok` la `/api/sanatate` — înainte și după repetiția cu datele reale și la sfârșit; nu a fost oprită sau repornită; nicio legătură la server.

**Commituri:** `0dcd49f` (documentele lui Claude chat), `8907c7c` (BUG-39), `8d7dd74` (BUG-41), `d481f50` (scripturile mutării), `0606866` (repetiția cu datele reale), `3a5f648` (planurile), `4930908` și `f28d120` (cele două îndreptări ale testului mutării), apoi documentele de sfârșit. **Push-ul rămâne al lui Ionuț.**

**Următorul pas propus:** Claude chat verifică oprirea 0 și hotărăște cele trei lucruri de după repetiția cu datele reale (rândul de jurnal al exportului, `updatedAt` la restaurare, îngăduința „gol / necompletat”); apoi „Boot” și **S35**; opririle 1–3 ale lui S36, după S35.

## 2026-12-25 — S35: serverul pornit; oprirea 1 făcută; oprirea 2 oprită la suita de pe server

**Obiectivul:** drumul de la punctul 56 al fișei (`docs/FISA-SERVER.md` v1.11): S35 întreg, completările de la punctele 53 și 54, S36 oprirea 1 — într-o singură sesiune. **Drumul s-a oprit la S35, oprirea 2, pasul 4**, după regula 56.3 (același pas picat a doua oară după o îndreptare).

**Ce s-a făcut:**
- documentele lui Claude chat (FISA-SERVER v1.11, CERERI-BUG-S25 v2.33, PLAN v0.83, PREGATIRE-FAZA-3 v2.14), comise neschimbate (`b4672ba`);
- **oprirea 1 — serverul gol** (`docs/verificari/S35-server-gol.md`): legătura (amprenta e cea notată la 24.12.2026); `pregateste-sistemul` în 28 de secunde, fără repornire; dovada „cu parolă nu, cu cheia da”; proba A — mașina e cea comandată, 2.430 de scrieri sincronizate pe secundă (pragul: 500); citirea procesorului luat de vecini, pornită la 12:09 pentru 96 de ore. A doua sesiune de siguranță a stat deschisă într-un tab al panoului Terminal și a fost închisă după dovadă;
- **oprirea 2 — până la pasul 4** (`docs/verificari/S35-aplicatia.md`): aplicația merge la `https://app.roofdata.ro` (certificat valid, antetele de siguranță), versiunea `3514b02`; două instalări reușite, a doua cu copia dinaintea actualizării; A4 — median 15,77 ms, nimic pierdut; versiunile imaginilor: PostgreSQL 17.11, Caddy v2.11.9, Node v24.19.0; ordonarea bazei `und`.

**Ce s-a îndreptat pe drum** (doar `instalare/`, `README.md` și testele instalării; softul neatins), fiecare cu testul întâi:
- `7b2c3f7` — construirea imaginii arată ce a spus docker când pică (înainte se vedea doar că a picat);
- `ed4bd13` — imaginea primește `unzip`: fără el puppeteer nu putea despacheta Chrome-ul;
- `9626430` — imaginea de teste: folderul serverului poate fi scris de utilizatorul fără drepturi;
- `8e4ee0a` — imaginea de teste: și `node_modules` poate primi folderele de lucru ale uneltelor — **pregătită, netrimisă pe server**.

**Unde s-a oprit și de ce:** suita de teste nu a pornit pe server — de două ori, înaintea primului test, din lipsa unui drept de scriere în imaginea de teste (întâi lângă fișierul de setări, apoi în `node_modules`). A doua cădere a venit după o îndreptare. Drepturile din imagine nu se pot încerca la birou: aici nu există Docker.

**Abateri și lucruri de știut:** A4 nu se poate măsura pe serverul gol (nu ascultă nimeni la 443) — s-a măsurat după instalare; la instalare pasul a rulat de trei ori (o îndreptare de diagnostic, apoi una a cauzei) — spus în raport; două foldere de versiuni neconstruite (`dad8762`, `7b2c3f7`) au rămas pe server, în afara regulii „ultimele 3” — neșterse, de îndreptat la completări; `git push` a fost refuzat de sistemul de permisiuni — comanda rămâne lui Ionuț.

**Verificări:** suitele instalării (`adm-s34e`, `adm-s34f`, `adm-s36a`) — 159 de teste, verzi după fiecare îndreptare; suita întreagă nu a fost rulată din nou (nu s-a atins nimic din soft); instanța de lucru (4000 / 5173) răspunde `ok`, neoprită și nepornită; discul D: — 513 GB liberi. Nicio parolă cerută, primită sau afișată; nimic din datele reale nu a plecat de pe calculator; baza de lucru nu a fost citită.

**Pe server rămân:** sistemul pregătit; aplicația pornită pe o bază goală (fără date de probă încă); o copie dinaintea actualizării; citirea procesorului. Serverul rămâne pornit.

**Următorul pas propus:** cu „da”-ul lui Ionuț (întrebarea din `S35-aplicatia.md`): trimiterea lui `8e4ee0a`, suita pe server și restul drumului de la punctul 56 — de la oprirea 2, pasul 4.

## 2026-12-25 — S35 încheiată (opririle 2 și 3), completările, S36 oprirea 1: repetiția mutării pe server

**Obiectivul:** restul drumului de la punctul 56 al fișei (`docs/FISA-SERVER.md` v1.12, cu regula opririi precizată la punctul 57), de la S35, oprirea 2, pasul 4.

**Rezultatul:**
- **S35, oprirea 2** (`docs/verificari/S35-aplicatia.md`): suita și etaloanele trecute pe server, datele de probă, PDF-urile și listele la fel ca la birou.
- **S35, oprirea 3** (`docs/verificari/S35-proba.md`): copiile în două locuri, restaurarea de probă, revenirea singură a unei versiuni stricate, repornirea în 18 secunde. Măsurătoarea B, de două ori (15:53 și 23:28): pe server trec toate patru, deschiderea și salvarea chiar sub prag; de la birou, la a doua rulare, deschiderea, salvarea și formularul Bilka cad între praguri.
- **Completările** de la punctele 53, 54 și 57.4 (`44a374e`), cu **BUG-42** (`dcc0045`) și **BUG-44** (`ec463a3`).
- **Repetiția cu datele reale, din nou, la birou**: ce era așteptat și nimic altceva — 2 rânduri de jurnal ale exporturilor lăsate deoparte, 1 rând „gol / necompletat” îngăduit, 1 rând de curs rescris după export (urma lui BUG-44). Baza de lucru doar citită; nimic nu a plecat de pe calculator.
- **S36, oprirea 1** (`docs/verificari/S36-repetitia.md`): R1–R7 trecute, cu dovezi egale la mutare, la întoarcere și la restaurarea copiei; serverul a rămas ca la început. Dovada „de după înghețare”, încercată fără înghețare: la fel.

**Îndreptat pe drum:** data contorului de serie, luată drept „scris după export” (găsit de repetiție, `e4a644d`); exportul de probă luat drept „date reale”; măsurătoarea B scria peste cea dinainte (`4cc604a`); cauzele de la oprirea 2, în raportul ei.

**De știut:** aplicația de pe server a stat oprită 5 ore și 23 de minute (17:47–23:10), fiindcă lucrul lui Code s-a întrerupt cu datele puse deoparte; cade în fereastra celor 48 de ore.

**Verificări:** la birou, la sfârșit — 969 de teste, 70 de fișiere, toate verzi, și etaloanele 14 din 14; pe server (`c495759`) — 828 trecute, 141 sărite, etaloanele 14 din 14; instanța de lucru neoprită și nepornită; discul D: — 513 GB liberi. Niciun secret afișat sau scris în git.

**Rămâne:** intrarea lui Ionuț (parola lui, cele zece minute de pe telefon, cele două capturi „Server și copii”); C1 și C2, pe 27.12.2026; hotărârile de la sfârșitul lui `S36-repetitia.md` și cifrele lui B; push-ul, al lui Ionuț.

**Următorul pas propus:** intrarea lui Ionuț, apoi verificarea lui Claude chat. Mutarea datelor reale (S36, oprirea 2) nu se începe până atunci.

## 2026-12-26 — Intrarea lui Ionuț pe server; documentele v1.13

- Ionuț a intrat la `https://app.roofdata.ro` cu contul de probă și și-a pus parola lui (aplicația nu lasă la nicio pagină înaintea schimbării). Fișierul cu parola de început, necitit de Code, e șters de la birou. Cele două capturi „Server și copii” sunt în `docs/verificari/S35-capturi/`.
- Prima noapte: copia de la 03:00 și tragerea la birou, de la 07:30, s-au făcut singure și au ieșit bine (1,4 GB pe server, 1,1 GB criptată la birou).
- Urmărirea de 48 de ore are un gol, 00:14 – 09:50: s-a repornit aplicația Claude de la birou, nu serverul. Repornită în același fișier. **De știut:** tab-urile Terminal din aplicație se închid odată cu ea.
- Documentele lui Claude chat, comise neschimbate (`d1f66c1`): drumul de la punctul 56 e verificat și primit (FISA-SERVER v1.13, punctul 58).

- Cele zece minute de pe telefon (proba D): „Merge ca la birou”.

**Rămâne:** C1 și C2, după 27.12.2026, 16:13.

**Următorul pas propus:** ziua mutării (FISA-SERVER, 8.4), când o pornește Ionuț.

## 2026-12-26 — S36, oprirea 2: ziua mutării. Softul lucrează pe server, cu datele reale

**Obiectivul:** mutarea datelor reale pe server, după FISA-SERVER v1.13, capitolul 8.4 și punctul 58.

**Rezultatul** (`docs/verificari/S36-mutarea.md`):
- Serverul pregătit înaintea exportului: versiunea `4bbf312`, aceeași ca la birou; propuneri de import neconfirmate: 0; datele de probă puse deoparte.
- Ionuț a dezactivat contul de test și a făcut exportul (10:09). Datele reale sunt pe server din **10:11:58**: 46 de tabele, 14.564 de rânduri, 182 de fișiere, la fel ca la birou. O singură diferență, cea îngăduită: `comanda.clientLocalitate`, 1 rând.
- **„Merge”**, spus de Ionuț, cu raportul citit și primit de Claude chat. Softul de la birou e înghețat (`1d1b4ad`).
- **Dovada de după înghețare: LA FEL** — la birou nu s-a scris nimic între trimitere și înghețare.
- Prima copie a datelor reale (169 MB), pe server și, criptată, la birou.
- Regula `origin/main`: un commit care nu e pe GitHub e refuzat.

**De știut:** la înghețare instanța de lucru era deja închisă (nu de Code). Scriptul mutării scrie în ieșire numele seriilor și ultimul lor număr; au apărut în sesiune, nu și în depozit — de îndreptat la următoarea lucrare pe scripturi. Comanda `pornire.cmd` nu mai pornește nimic la birou.

**Verificări:** softul nu s-a schimbat de la ultima rulare întreagă (969 de teste și 14 etaloane, verzi, 25.12.2026). Rulate din nou azi, după README și semnul de înghețare: testele instalării, ale exportului și ale importului — 185 trecute, **2 căzute** —, și etaloanele, 14 din 14. Cele două (`adm-s36a`, înghețarea) cer ca semnul `INGHETAT.txt` să nu existe în depozit („înainte de mutare”), iar de azi el există, cu bună știință; tot ce verifică ele înainte de rândul acela a trecut. Așteptarea unui test nu se schimbă fără acord: **se așteaptă răspunsul lui Ionuț**.

**Rămâne:** push-ul, al lui Ionuț; C1 și C2, după 27.12.2026, 16:13; ce e la capitolul 8.6 — întâi locul 3 pentru copii; soarta datelor de probă puse deoparte, la o săptămână după mutare (punctul 58.4).

**Următorul pas propus:** încheierea celor 48 de ore, apoi locul 3 pentru copii.

## 2026-12-26 — Sesiunea scurtă de după mutare: testele înghețării, scripturile, BUG-46, softul ca aplicație pe telefon

**Obiectivul:** FISA-SERVER v1.15, punctele 59.1, 59.2 și 60. O singură oprire, la sfârșit; nimic trimis pe server.

**Rezultatul** (`docs/verificari/S36-sesiunea-scurta.md`):
- Cele două teste despre înghețare, aduse la zi (`ffd56b5`).
- Raportul mutării nu mai arată numele și numerele seriilor; mesajele mărunte de la 58.8 (`082ca78`).
- **BUG-46** (`6cbd4bc`): parola pierdută a unui Admin general, pusă din nou de Ionuț cu dublu clic pe `parola-admin-general.cmd`.
- **Punctul 60** (`2e13f0b`): manifestul „Roofdata”, iconițele, banda „A apărut o versiune nouă”. La 390 px, 60 din 60 de verificări.

**De știut:**
- O rulare de probă a scriptului de la BUG-46 a ajuns o dată la baza înghețată de la birou: a căutat o adresă de probă, nu a găsit-o, nu a schimbat nimic. Scriptul refuză acum fără adresa bazei dată anume.
- „Ofertă nouă” nu întreabă la reîncărcare dacă e ceva scris și nesalvat (ca până acum). Neschimbat, de hotărât.

**Verificări:** suita întreagă, 988 de teste, în patru părți deodată: unul nou a depășit limita de timp și, cu limita mărită, a trecut la reluarea fișierului lui (35 din 35); etaloanele 14 din 14; interfața 351 din 351.

**Rămâne:** C1 și C2, după 27.12.2026, 16:13; push-ul, al lui Ionuț; încercarea pe telefon, după ce versiunea ajunge pe server.

**Următorul pas propus:** verificarea lui Claude chat, push, versiunea pe server; apoi al treilea loc pentru copii.

## 2026-12-26 — După verificarea sesiunii scurte: „Ofertă nouă” întreabă, dovada bazei înghețate

**Obiectivul:** FISA-SERVER v1.16, punctul 61.

**Rezultatul:**
- „Ofertă nouă” întreabă înainte să se piardă ce e scris, la reîncărcare și la plecare; după o salvare reușită nu întreabă (`830c4cd`).
- Dovada bazei înghețate, scoasă încă o dată (doar citire): **la fel** ca după înghețare — 46 de tabele, 14.564 de rânduri, 182 de fișiere.
- BUG-46, verificat și închis de Claude chat.

**Verificări:** suita întreagă, 988 de teste, în cinci părți deodată, pe commitul `830c4cd`. Două au căzut doar în copia de lucru a unei părți, pusă într-un folder cu cale foarte lungă, din care gpg nu pornește (al doilea depinde de primul); fișierul lor, rulat întreg din `D:\SOFT`: 83 din 83. Etaloanele 14 din 14; interfața 359 din 359; în browser, la 390 px, cu o salvare adevărată pe date de probă: 4 din 4.

**Rămâne:** push-ul lui Ionuț, apoi versiunea pe server (61.3); C1 și C2, după 27.12.2026, 16:13; încercările lui Ionuț pe telefon și în fereastra de parolă.

**Următorul pas propus:** versiunea pe server, după „am făcut push”; apoi al treilea loc pentru copii.

## 2026-12-27 — Prima versiune trimisă pe server după mutare

**Obiectivul:** FISA-SERVER v1.16, punctul 61.3.

**Rezultatul:** push-ul făcut de Code, la cererea lui Ionuț, doar de data asta. Versiunea `2e0f970` merge pe server din 00:04, cu copia dinaintea actualizării (169 MB) făcută și verificată; aplicația a stat oprită sub trei secunde; regula `origin/main` a primit commitul. Nicio migrare; datele reale, necitite. Amănunte: `docs/verificari/S36-sesiunea-scurta.md`.

**Rămâne:** C1 și C2, după 16:13; încercările lui Ionuț pe telefon și în fereastra de parolă.

**Următorul pas propus:** încheierea celor 48 de ore, apoi al treilea loc pentru copii.

## 2026-12-27 — Documentele, textele și meniurile pe telefon (punctul 62)

**Obiectivul:** FISA-SERVER v1.18, punctul 62. O singură oprire, la sfârșit, odată cu C1 și C2; nimic trimis pe server.

**Rezultatul** (`docs/verificari/S36-iphone.md`, commit `b5ce0a5`):
- În aplicația instalată, documentele și atașamentele se deschid peste pagină, cu „‹ Înapoi” și „Trimite / Salvează”; în browser, ca înainte. Un test păzește locul unic care le deschide.
- Textele ieșite din butoane: 12 locuri înainte, niciunul acum. Meniuri văzute întregi: 52 din 155 înainte, toate acum.
- Pachet nou în interfață: `pdfjs-dist` 6.5.438, versiune fixă. Serverul, neatins.

**De știut:** pe telefon, capul paginii ofertei e mai înalt (199 px în loc de 119, în fila „Produse”), fiindcă statusurile și rubricile nu se mai trag lateral.

**Verificări:** suita de server 988 din 988, etaloanele 14 din 14, interfața 381 din 381; în browser, 35 din 35 la documente, 5 din 5 la texte și meniuri, 60 din 60 la punctul 60.

**Rămâne:** C1 și C2, după 16:21; push-ul lui Ionuț; verificarea lui Claude chat, apoi versiunea pe server și proba pe iPhone.

**Următorul pas propus:** versiunea pe server, după verificare; apoi al treilea loc pentru copii.

## 2026-12-27 — Punctul 63: rândurile trase cu degetul, apoi versiunea pe server

**Obiectivul:** FISA-SERVER v1.19, punctul 63, după ce punctul 62 a fost verificat și primit de Claude chat.

**Rezultatul** (`docs/verificari/S36-iphone.md`, commit `5c83cbc`): pe telefon, statusurile și rubricile ofertei și filtrele din Oferte și Comenzi stau din nou pe un singur rând, tras cu degetul. Pastila activă se vede mereu întreagă, iar marginea unde rândul continuă e estompată. Capul ofertei a revenit la 119 px. Pe calculator nu s-a schimbat nimic.

**Verificări:** suita de server 988 din 988, etaloanele 14 din 14, interfața 388 din 388; în browser, pe 360, 390 și 430 px: 36 din 36 la rândurile trase, 7 din 7 la texte și meniuri, 35 din 35 la documente, 60 din 60 la punctul 60.

**Pe server:** versiunea `80700c3`, din 10:03, cu copia dinaintea actualizării (169 MB) făcută și verificată; push-ul făcut de Code, la cererea lui Ionuț; aplicația a stat oprită sub trei secunde. Nicio migrare; datele reale, necitite.

**Rămâne:** proba lui Ionuț pe iPhone; C1 și C2, după 16:21.

## 2026-12-27 — S37: listele și comanda deschisă pe telefon; încasarea, mai vizibilă

**Obiectivul:** MODIFICARI-S37 v1.0, întreg: M23, M24, M25 și cele șase greșeli de afișare. O singură oprire, la sfârșit, odată cu C1 și C2.

**Proba pe iPhone** (punctele 62 și 63): făcută de Ionuț, toți cei 7 pași în regulă.

**Rezultatul** (`docs/verificari/S37-telefon-si-incasare.md`):
- Pe telefon, Oferte, Comenzi și Vânzări arată fiecare rând ca pe un card, cu aceeași așezare. Orice valoare care nu se înțelege singură are numele lângă ea; ce e gol nu apare. Celelalte tabele care devin carduri poartă și ele numele coloanelor.
- Comanda deschisă are, pe telefon, casete care se strâng, cu un rezumat pe titlu.
- Încasarea: „+ Notează o încasare” doar deschide formularul; butonul de salvare spune exact ce se notează; o sumă peste rest întreabă o dată; două apăsări rapide notează o singură încasare.
- Serverul, baza de date, documentele și regulile încasărilor, neatinse.

**Schimbat în teste, cerut de M25:** testele casetei Încasări deschid întâi formularul și caută metoda de plată sub listă.

**Verificări** (commit `a52051b`): suita de server 988 din 988, etaloanele 14 din 14, interfața 421 din 421; în browser, 29 din 29 la S37, 7 din 7 la texte și meniuri, 35 din 35 la documente, 36 din 36 la rândurile trase, 60 din 60 la punctul 60.

**Pe server:** S37, verificată și primită de Claude chat (MODIFICARI-S37 v1.1). Versiunea `dcc5a62`, din 12:23, cu copia dinaintea actualizării (172 MB) făcută și verificată; push-ul făcut de Code, la cererea lui Ionuț; aplicația a stat oprită sub două secunde. Nicio migrare; datele reale, necitite.

**C1 și C2, completate la 16:21** (`docs/verificari/S35-proba.md`): C1 — 1.962 de răspunsuri bune din 2.293, celelalte 331 toate în opririle anunțate; nicio oprire neanunțată în timpul urmărit, cu un gol de 9 ore și 37 de minute în urmărire (26.12, 00:14 – 09:50). C2 — media 0,24 %, maximul 1,08 %, niciun minut peste 5 %: trece. Măsurarea de pe server e oprită. Nimic instalat pe server după 12:23.

**Rămâne:** proba lui Ionuț pe iPhone; hotărârea asupra furnizorului, până la 23.01.2027; al treilea loc pentru copii; „T8 T8 perete” din documente, BUG-43 și BUG-45, la următoarea lucrare pe server.

**Următorul pas propus:** al treilea loc pentru copii (FISA-SERVER, 8.6).
