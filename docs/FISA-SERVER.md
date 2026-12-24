# Fișa serverului — instalarea, actualizarea, copiile, proba

Versiunea 1.6 · 24 decembrie 2026 · Scris de Claude (chat), pentru Claude Code. Acoperă două sesiuni: **S34 (F0)** — pregătirea în depozit, pe calculatorul din birou, fără server — și **S35 (F1)** — pe serverul ROMARG. Se citește împreună cu `PREGATIRE-FAZA-3.md` (pașii lui Ionuț), `ANALIZA-FURNIZOR-SERVER.md` v1.2 (capitolul 5 — proba, capitolul 6 — copiile), ARH §9, `README.md` (bibliotecile pentru PDF pe Linux) și FISA-CONTURI §8. Ca la orice sesiune: întâi planul lui Code, verificat de Claude chat, apoi construcția, pe opriri. **Față de v1.0:** planul S34 e verificat și aprobat — capitolul 10, „Decizii la planul S34”, cu 17 puncte; capitolele 4 și 6 sunt îndreptate acolo unde planul a arătat altceva decât scria fișa (P2, P5, M1, M2, `date-de-proba`, criptarea, semnul de la locul 2). **Față de v1.1 (aceeași zi):** ordonarea bazei de pe server rămâne **ca la birou**, nu românească — hotărârea lui Ionuț (hotărârea 9 din capitolul 2 și punctul 1 din capitolul 10). **Față de v1.2 (aceeași zi, seara):** oprirea 1 din S34 e verificată și primită — capitolul 10, punctele 18–22 (o îndreptare la `/api/sanatate`; ARH §9; ce se ține minte la oprirea 3; scriptul primei intrări pe server și calea prin panoul furnizorului); serverul există — datele lui sunt la capitolul 5. **Față de v1.3 (aceeași zi, seara):** cheia lui Code e pe server (pusă din panoul furnizorului), prima legătură e făcută, `app` e pus — capitolul 5; punctul 23 din capitolul 10 (imaginea „Minimal”, fusul, reinstalarea). **Față de v1.4 (aceeași zi, seara):** oprirea 2 din S34 e verificată și primită — capitolul 10, punctele 24–32 (fișierele de stare, datele de probă, parolele de probă, sesiunile și schema — BUG-40 —, numele bazei dintr-un test, BUG-39, pragurile recitite). **Față de v1.5 (aceeași zi, noaptea):** oprirea 3 din S34 e verificată și primită — capitolul 10, punctele 33–38 (`--pune-deoparte`, îndreptat; testele care cer fișiere din afara imaginii; completări la probă; ce trebuie să spună planul S35; BUG-39, hotărât de Ionuț). Capitolele 5, 6 și 7 trimit la ele.

## 1. Pe scurt

- **Ce se obține.** Softul pornit pe un server, la `https://app.roofdata.ro`, cu **date de probă**; actualizat dintr-o singură comandă dată de pe calculatorul din birou; copiat automat în fiecare noapte; măsurat față de calculatorul din birou.
- **Două sesiuni.** S34 poate începe acum: nu are nevoie de server. S35 începe când Ionuț scrie „serverul e gata” (pasul 4 din `PREGATIRE-FAZA-3.md`).
- **Ce nu se face aici.** Mutarea datelor reale (etapa B), lucrul fără semnal, trimiterea comenzii la Bilka, e-mailurile, al treilea loc de copii.
- **Regula de fier.** Pe serverul de probă nu ajunge niciun rând și niciun fișier din datele reale. Instanța de lucru de la birou nu simte nimic din S34.

### Starea de azi (citită din depozit la 23.12.2026)

- `server/package.json` are `build` (→ `dist`) și `start` (`node dist/index.js`); `web/package.json` are `build` (→ `web/dist`). Nu există un mod de producție: `app.ts` nu servește interfața, CORS e mereu pornit pe `FRONTEND_ORIGIN`, `trust proxy` e `"loopback"`.
- `accounts/session.ts`: cookie `httpOnly`, `sameSite: "lax"`, 12 ore, **fără** `secure`.
- `/api/sanatate` întoarce doar `{"status":"ok"}`, fără să întrebe baza.
- `env.ts` cere doar `DATABASE_URL` și `SESSION_SECRET`; `DATE_DIR` e implicit `./data`.
- `ofe/documente/pdf.ts`: un singur Chrome pe proces, pornit la prima cerere, cu `--no-sandbox`; nu e închis la oprirea serverului.
- `prisma/seed.ts` creează conturile Admin general din `ADMIN_*`, fără „parola trebuie schimbată”. Interfața are deja ecranul de schimbare obligatorie (`parolaTrebuieSchimbata`, `SchimbaParolaObligatoriu`).
- Catalogul se poate importa din cod, din cele 14 fișiere `docs/import/Bilka/` (`tests/catalogTest.ts`).
- Regula orei 13 a cursului folosește explicit ora României (`curs/regula.ts`).
- Exportul și restaurarea (`adm/exportDate.ts`, `adm/restaurare.ts`, `npm run restore`) există și au test.
- Folderul de date are: `comenzi`, `import`, `oferte`, `sabloane-bilka`, `sigle`.
- `pornire.cmd` pornește `npm run dev` chiar din folderul în care lucrează Code: orice schimbare de cod ajunge pe loc în instanța de lucru de la birou.

## 2. Hotărâri de arhitectură

Luate de Claude chat. Planul lui Code le poate contesta, cu motive; fără motive, rămân.

1. **Docker Compose pe un singur server**: baza (PostgreSQL 17), aplicația (Node 24 și Chrome-ul de PDF), proxy-ul HTTPS. E hotărârea din ARH §9. Motivul: aceeași instalare la orice furnizor — mutarea pe rezervă înseamnă aceleași scripturi.
2. **O singură adresă.** Serverul aplicației dă și interfața, și `/api`. Fără CORS în producție.
3. **HTTPS cu certificat automat**, ținut de proxy. Cloudflare rămâne doar DNS, deocamdată.
4. **Codul ajunge pe server ca arhivă a unui commit**, trimisă prin SSH de pe calculatorul din birou. Serverul nu primește nicio cheie de GitHub. Imaginea se construiește pe server.
5. **Datele stau în afara folderului versiunii**: baza într-un volum, folderul de date într-altul, copiile într-al treilea loc. O actualizare nu le atinge.
6. **Secretele se nasc pe server** (parola bazei, secretul de sesiune), într-un fișier citibil doar de root. Nu apar în ieșirea comenzilor, în JURNAL, în chat sau în git.
7. **Accesul la server**: doar cu cheia SSH de pe calculatorul din birou. Intrarea cu parolă se închide; parola de root se înlocuiește cu una aleatoare, neafișată și nepăstrată. Calea de avarie e „server nou + restaurare din copie”, nu consola furnizorului.
8. **Copiile**: `pg_dump` + arhiva folderului de date, în fiecare noapte, în trei locuri (capitolul 6). Exportul din ecran rămâne ce e azi: unealta de mutare a datelor (etapa B) și copia făcută de om.
9. **Baza de pe server**: UTF-8, cu ordonarea **ca la birou** — diacriticele sunt variante ale literei de bază („Țiglă” stă printre „Ti…”), nu litere aparte *(hotărât de Ionuț la 24.12.2026: „alfabetul ca la birou, să nu se schimbe nimic”; până atunci fișa spunea „românească”)*. Se dovedește cu suita de teste rulată pe server și cu listele comparate cu cele de la birou (capitolul 10, punctul 1).
10. **Ora serverului**: a României.
11. **Ce ajunge pe server**: pe serverul de probă, orice commit comis; pe serverul cu date reale (etapa B), doar ce e deja pe GitHub.
12. **Tot ce se face pe server se face prin scripturile din depozit.** Ce s-a făcut de mână se notează în JURNAL și intră în script în aceeași sesiune.

## 3. Reguli

- **Modul de lucru de la birou nu se schimbă.** Fără `NODE_ENV=production`, softul se poartă exact ca azi: aceleași cookie-uri, același proxy Vite, aceeași pornire (`pornire.cmd`), aceleași porturi. Cât se lucrează la S34, instanța de lucru (4000 / 5173) trebuie să răspundă la `/api/sanatate` după fiecare oprire.
- **Nimic din datele reale nu pleacă de pe calculatorul din birou.** Niciun export, nicio copie a bazei de lucru, niciun fișier din `server/data`. Scripturile de trimitere refuză orice altceva decât arhiva unui commit.
- **Fără instalări pe calculatorul din birou** fără acordul lui Ionuț: nici Docker, nici programe noi, nici sarcini programate. Nimeni nu e la birou — nimic care cere repornire.
- **În afara folderului proiectului** Code lucrează doar în trei locuri, cu acordul dat de Ionuț în mesajul de pornire: folderul `.ssh` al contului Windows (cheia), serverul (prin SSH) și — la S35, după un acord separat — folderul de copii.
- **`mot/` neatins.** Migrări: niciuna așteptată. Dacă planul cere una, e aditivă, iar pe baza de lucru se aplică doar cu acordul lui Ionuț.
- **Testele**: întâi testul, apoi codul; suita verde înainte și după; etaloanele la zero.
- **Push-ul îl face Ionuț**; Code lasă comanda.
- **Parolele.** Code nu vede și nu cere parolele lui Ionuț. Singura parolă care trece prin sesiunea lui Code e parola de început a contului de probă al lui Ionuț pe server, afișată o singură dată; contul e marcat „parola trebuie schimbată”.
- **Testele automate rulează doar pe o bază cu „test” în nume** — și pe server.

## 4. S34 (F0) — pregătirea în depozit

### Oprirea 1 — modul de producție al aplicației

Cod în `server/src` (`app.ts`, `env.ts`, `index.ts`, `accounts/session.ts`); teste noi; nimic în `mot/`.

- **P1. Comutatorul** e `NODE_ENV=production`. Fără el, totul rămâne ca azi. Întâi testele care fixează ziua de azi: cookie fără `Secure`; `trust proxy` pe loopback; CORS pe `FRONTEND_ORIGIN`; `/api/sanatate` cu `status: "ok"`.
- **P2. Interfața servită de server** (doar în producție): fișierele din `web/dist`, dintr-o cale dată prin setare. O adresă a aplicației încărcată direct (`/oferte/…`, `/zona-tehnica/…`) primește pagina. `/api/…` necunoscut primește 404 JSON în producție; în modul de lucru rămâne ca azi — pagina standard a serverului, cu 404 (decizia 2). Fișierele cu amprentă în nume se țin minte mult în browser; pagina de intrare nu se ține minte deloc — o versiune nouă ajunge la om la prima reîncărcare.
- **P3. Sesiunea în producție**: cookie `Secure`, `HttpOnly`, `SameSite=Lax`, aceeași durată. Serverul se încrede în exact un proxy din față. O cerere venită pe HTTP simplu nu primește cookie de sesiune. Jurnalul de autentificări arată adresa reală a dispozitivului.
- **P4. Fără CORS în producție.**
- **P5. Pornirea refuzată, cu mesaj limpede**, în producție, dacă: `SESSION_SECRET` are sub 32 de caractere sau e exemplul din `.env.example`; `DATE_DIR` lipsește sau e cale relativă; `DATABASE_URL` lipsește; calea interfeței lipsește sau nu are pagina de intrare; fusul mașinii e altul decât `Europe/Bucharest` (decizia 3).
- **P6. `/api/sanatate`** păstrează `status: "ok"` și adaugă: `versiune` (commitul scurt și data lui, dintr-un fișier scris la împachetare; „dezvoltare” când fișierul lipsește) și o întrebare pusă bazei. Bază care nu răspunde → 503 cu `status: "eroare"`. Nimic altceva nu iese pe această adresă. Adresa nu trece prin sesiune: răspunde la fel cu sau fără cookie (decizia 19).
- **P7. Oprirea curată**: la semnalul de oprire, serverul termină cererile în curs (cel mult 20 de secunde), închide Chrome-ul de PDF și legăturile la bază. Valabil și în modul de lucru, fără să întârzie repornirile de acolo.
- **P8. Ora.** Code caută în cod tot ce depinde de ora mașinii fără să spună fusul (numele exportului, datele de pe documente, „azi”) și aduce lista în plan. Unde contează, se fixează ora României; restul se bazează pe `TZ=Europe/Bucharest`, pus în compunere.
- **P9. Jurnalele serverului**: citite de Code; fără parole, fără cookie-uri, fără corpul cererilor de autentificare.

**Ce verific eu:** testele noi, pe titluri și pe conținut; fișierele atinse; că fără `NODE_ENV` nimic nu s-a schimbat; `/api/sanatate` al instanței de lucru, din browser.

### Oprirea 2 — măsurătoarea și pagina „Server și copii”

- **M1. Scriptul de măsurare** (partea B a probei). Primește adresa și contul ca argumente; parola, dintr-o variabilă de mediu sau de la tastatură — niciodată în linia de comandă și niciodată în fișier. Lucrează doar cu un cont al firmelor de probă (decizia 9). Creează „oferta lungă de probă” dintr-un fișier din depozit (aceeași pe orice mașină; de mărimea celei de 68 de linii cu anexă, folosită la verificarea PDF-urilor), apoi măsoară:
  - B1 — deschiderea ofertei;
  - B2 — salvarea produselor, cu tot calculul (același conținut, de fiecare dată);
  - B3 — PDF-ul ofertei;
  - B4 — formularul Bilka, pe șablonul de referință din depozit (`docs/Liste/Bilka/2026-09/`), același pe orice mașină;
  - B5 — cinci PDF-uri cerute deodată.

  Trei rulări de încălzire, 20 măsurate; la B3 se notează separat prima rulare (Chrome rece). Ieșirea: un tabel (median, al 95-lea procent, maxim) și un fișier cu toate valorile.
- **M2. Rularea de referință**: pe instanța de test de la birou (4010 / 5175), pe o bază goală cu „test” în nume — niciodată pe baza de lucru. În două feluri: modul de lucru și modul de producție pornit la birou fără Docker (decizia 4). Raportul: `docs/verificari/S34-proba-birou.md`, cu modelul procesorului calculatorului din birou, ca reper.
- **M3. Pagina „Server și copii”** — în Zona tehnică, doar pentru Admin general. Rânduri: versiunea softului (commitul și data); ora serverului; de când merge; spațiul liber pe disc; ultima copie reușită în fiecare dintre cele trei locuri (când, cât de mare), cu semn roșu dacă e mai veche de 36 de ore; ultima copie eșuată, dacă e mai nouă decât ultima reușită. Unde nu există copii automate (calculatorul din birou), pagina spune: „Pe această instalare copiile automate nu sunt pornite.” Softul doar citește fișiere de stare lăsate de scripturi; nu ține chei și nu pornește copii. Fără migrare. Teste și capturi, pe ecran lat și la 390 px.

**Ce verific eu:** raportul de referință (valorile, nu doar mediile), scriptul, capturile paginii, testele.

### Oprirea 3 — fișierele serverului

Un folder nou în depozit (numele îl propune Code), cu:

- **Imaginea**: Node 24; Chrome-ul adus de `puppeteer`, aceeași versiune ca la birou, cu bibliotecile din `README.md`; fonturile din proiect; rulează fără drepturi de root; conține ce cer seed-ul, importul și datele de probă (`docs/import/…`, șablonul de referință al formularului), cu aceeași așezare a folderelor ca în depozit; o țintă separată pentru rularea testelor.
- **Compunerea**: baza (volum propriu, niciun port publicat, verificare de sănătate); aplicația (pornește după bază, verificare de sănătate pe `/api/sanatate`, repornește singură, limită de memorie); proxy-ul (80 → 443, certificat automat pentru adresa din setări, antete de siguranță, `noindex`, comprimare). Jurnale cu mărime limitată.
- **Scripturile de pe server** — de rulat de mai multe ori fără stricăciuni:
  - `pregateste-sistemul`: actualizări, Docker, firewall (22, 80, 443), actualizări de securitate automate, SSH doar cu cheie, parola de root aleatoare, fișier de schimb dacă lipsește;
  - `instaleaza-versiunea <arhivă>`: despachetează într-un folder nou; construiește imaginea cât merge cea veche; face o copie; aplică migrările (`prisma migrate deploy`); comută; așteaptă sănătatea cel mult 90 de secunde; la eșec revine singur la versiunea dinainte și spune de ce; păstrează ultimele 3 versiuni;
  - `copie`, `restaureaza <copie>`, `stare` — capitolul 6;
  - `date-de-proba` — mai jos;
  - `proba-a`, `proba-c` — capitolul 7.
- **Scripturile de pe calculatorul din birou**: `trimite-versiunea <commit>` (refuză cu modificări necomise; face arhiva doar din folderele necesare; o trimite; pornește instalarea; arată rezultatul și sănătatea), `trage-copia`, `urmareste-48h`; în plus, `pune-cheia` — prima intrare pe server, rulată de Ionuț (decizia 22).
- **Un README al folderului**: ordinea de rulare și „ce faci când”: server nou la alt furnizor; restaurare; revenire la versiunea dinainte; certificat neînnoit; disc plin.
- **`date-de-proba`**: refuză dacă baza are deja clienți, oferte sau comenzi. Creează: două firme de probă, cu serii; conturi de probă pe roluri; contul de probă al lui Ionuț (Admin general, parolă de început aleatoare, „trebuie schimbată”); contul de rezervă cerut de seed (parolă aleatoare, neafișată); catalogul Bilka din `docs/import/Bilka/`, importat și activat; listele și corespondențele din seed; listele implicite; 3–5 oferte-model, din etaloane; oferta lungă a probei. Șablonul formularului Bilka: cel de referință din depozit (`docs/Liste/Bilka/2026-09/`), nu cel din `server/data`. Se construiește la oprirea 2 (decizia 4) și se încearcă la S34 pe o bază goală, cu „test” în nume, la birou.
- **Verificarea „pe uscat”**: sintaxa scripturilor; compunerea, doar dacă Docker există deja pe calculator; lista a ce rămâne de dovedit pe server.

**Ce verific eu:** fiecare fișier, citit; scripturile, față de cerințele din capitolele 6 și 7; că nicio cale și niciun secret nu sunt scrise în ele.

### Ce trebuie să spună planul S34

1. Pe calculatorul din birou există deja Docker? Dar `ssh`, `scp`, `git archive`, `bash`? Doar constatare — nu se instalează nimic.
2. Versiunile exacte de la birou: Node, PostgreSQL, Chrome-ul lui `puppeteer` — ca să fie fixate în imagine.
3. Ce foldere intră în arhiva unei versiuni și cât cântărește.
4. Lista locurilor din cod care depind de ora mașinii (P8).
5. Ce ordonare are baza de la birou (citită de pe baza de test) și ce propune pentru server.
6. Numele folderului și ale fișierelor; testele scrise întâi, pe fiecare oprire.
7. Ce nu poate fi dovedit înainte de server.
8. Dacă pagina „Server și copii” cere vreo migrare (n-ar trebui).
9. Orice hotărâre din capitolul 2 pe care ar schimba-o, cu motivul.

## 5. S35 (F1) — pe serverul ROMARG

**Serverul există din 24.12.2026** (ROMARG, „Server VPS RMGP-4”, fără administrare; în contul de client al lui Ionuț, persoană fizică):

- adresa **89.33.44.76**; numele dat de furnizor: `vps147143.whmpanels.com`;
- **Ubuntu Server 24.04 LTS** (24.04.5, nucleul 6.8.0-155), din imaginea furnizorului „Ubuntu Server 24.04 LTS (Noble Numbat) Minimal”; 4 nuclee, 8 GB de memorie, rețea de 1 Gbps fără plafon de trafic; creat la 24.12.2026, ora 17:21, și reinstalat în aceeași zi, la 18:13, cu cheia lui Code;
- accesul: `root`, pe portul 22, **cu cheia lui Code** — pusă de Ionuț în panoul furnizorului („SSH Keys”) și așezată pe server la reinstalare. Intrarea cu parola dată de furnizor există încă; parola e doar pe e-mailul lui Ionuț și nu ajunge în chat și nici la Code (`PREGATIRE-FAZA-3.md`, pasul 4b);
- **prima legătură e făcută** (24.12.2026, JURNAL): cu cheia, fără parolă; amprenta serverului e în fișierul proiectului din `.ssh` (`known_hosts_roofdata_app`) și de atunci se verifică strict;
- **stă oprit** din panoul furnizorului până la S35: un server proaspăt, cu intrare pe parolă, nu se ține pe internet fără rost. Îl pornește Ionuț.

**Înainte de S35**, de la Ionuț: doar serverul pornit („Boot” în panou) — când îi spune Claude chat. Cheia e pusă (pasul 4b), iar `app.roofdata.ro` duce la server din 24.12.2026 (pasul 5, „DNS only”).

**Înainte de S35**, de la Code, tot fără server: completarea opririi 3 (capitolul 10, punctele 34–36) și planul S35 (punctul 37). S35 începe după ce Claude chat le-a verificat pe amândouă.

### Oprirea 1 — serverul gol

- Prima legătură e făcută din 24.12.2026 (mai sus): S35 începe cu amprenta verificată strict. Dacă amprenta nu se potrivește sau intrarea cu cheia nu merge, Code se oprește și spune — nu cere parola nimănui și nu înlocuiește amprenta singur.
- `pregateste-sistemul`. Cât se schimbă setările SSH, o a doua sesiune rămâne deschisă. La sfârșit, dovedit: cu parolă nu se mai intră; cu cheia, da.
- Proba A (capitolul 7) și pornirea citirii din minut în minut a procesorului luat de vecini.
- Raportul: `docs/verificari/S35-server-gol.md`.

### Oprirea 2 — aplicația cu date de probă

- `trimite-versiunea`; baza creată cu ordonarea hotărâtă; migrările; `date-de-proba`; HTTPS la `https://app.roofdata.ro`.
- **Suita de teste a serverului și etaloanele, rulate pe server**, într-un container, pe o bază cu „test” în nume. Verzi — sau fiecare cădere explicată înainte de orice ocolire. E dovada că softul se poartă la fel pe Linux (nume de fișiere, ordonare, căi). Fără `verifica:formular`, care cere Excel.
- **PDF-urile**: aceleași trei documente, făcute la birou (pe instanța de test) și pe server, salvate pe perechi în `docs/verificari/S35-pdf/`; numărul de pagini și textul, comparate automat. Restul îl compar eu, din ochi.
- Parola de început a contului de probă al lui Ionuț: afișată o singură dată.
- Capturi făcute pe adresa publică, pe ecran lat și la 390 px: pagina de intrare, o ofertă, „Server și copii”.

### Oprirea 3 — copiile și proba

- Copia de noapte (locul 1), pornită și văzută reușind.
- Locul 2, după acordul lui Ionuț: cheia restrânsă, `trage-copia`, sarcina programată zilnică.
- Cheia de criptare a copiilor: făcută pe calculatorul din birou, în afara depozitului, neafișată. Code spune doar unde e fișierul.
- Restaurarea de probă, repornirea intenționată, cele 48 de ore, măsurătoarea B pe server și de la birou.
- Raportul final: `docs/verificari/S35-proba.md`, cu tabelul față de praguri. Hotărârea asupra furnizorului o iau Claude chat și Ionuț.

## 6. Copiile — cerințe

- **Ce e o copie**: `pg_dump` al bazei, arhiva folderului de date și un fișier cu versiunea softului, data, numărul de rânduri pe fiecare tabel și sumele de control.
- **Când**: în fiecare noapte și înaintea fiecărei actualizări.
- **Locul 1 — pe server**, în afara volumelor aplicației, citibil doar de root: ultimele 7 copii de noapte și cele de dinaintea ultimelor 3 actualizări.
- **Locul 2 — calculatorul din birou** (mai târziu, mini PC-ul): trage copia nouă o dată pe zi, când e pornit, cu o cheie SSH care poate doar citi folderul de copii. Păstrează 30 de zile și prima copie din fiecare lună, 12 luni. Folderul e în afara depozitului. După fiecare tragere lasă pe server un semn (când, cât), ca pagina „Server și copii” să-l arate — doar după ce copia primită a fost verificată cu suma de control (decizia 10).
- **Criptarea**: tot ce pleacă de pe server pleacă criptat cu o cheie publică. Cheia privată stă pe calculatorul din birou, în afara depozitului, și — înaintea etapei B — într-un loc sigur al lui Ionuț. Unealta o propune Code; să fie una simplă și verificată. Hotărât la planul S34: `gpg`, cu inel de chei separat (decizia 5).
- **Locul 3**: neconstruit acum. Scripturile îl prevăd ca pas oprit.
- **Restaurarea**: doar într-o bază goală și într-un folder de date gol; altfel refuză. După restaurare se verifică: numărul de rânduri pe fiecare tabel și sumele fișierelor sunt cele din copie. Pe un server care are deja date, baza și folderul de date se pun întâi **deoparte** — nu se șterg (`restaureaza --pune-deoparte`, decizia 34).
- **Starea**: fiecare copie, reușită sau eșuată, lasă un rând de stare. O copie eșuată nu șterge copiile bune mai vechi.
- **Nimic din copii nu intră în git.**

## 7. Proba — ce se măsoară și cum se raportează

Pragurile sunt în `ANALIZA-FURNIZOR-SERVER.md` v1.2, capitolul 5. Aici e doar cum se obțin cifrele.

- **A — serverul gol** (`proba-a`): modelul și generația procesorului, nucleele, memoria, discul, felul virtualizării, sistemul; scrieri mici sincronizate pe disc, pe secundă; un test de procesor pe un singur fir; drumul de la calculatorul din birou până la server (100 de încercări: median, maxim, pierdute).
- **B — aplicația**: scriptul de la M1, rulat pe server (local, fără internet între) și de la birou (prin internet). Se compară cu rularea de referință de la M2. Pe server, cât ține măsurătoarea, se notează și memoria ocupată — regula lui B5 o cere (decizia 36).
- **C — două zile de mers** (`proba-c`, `urmareste-48h`): aplicația întrebată din minut în minut, din afara serverului; procesorul luat de vecini, citit din minut în minut; o repornire intenționată, cu timpul până revine aplicația; o copie făcută și restaurată de probă. Un răspuns lipsă se notează împreună cu starea internetului de la birou, ca o cădere a biroului să nu treacă drept a serverului (decizia 36).
- **D** — Ionuț, zece minute, de pe telefon.

Raportul final are un singur tabel: ce s-a măsurat, valoarea, pragul, „trece” sau „nu trece”. Valorile brute stau lângă el, în `docs/verificari/S35-proba/`.

## 8. Pentru etapa B — doar lista, ca să nu se piardă

- Mutarea datelor reale: export de la birou → restaurare pe server (mecanismul există: `npm run restore`).
- Dezactivarea contului de test.
- O a doua cale de acces la server, dacă se pierde calculatorul din birou; cheia de acces a lui Code, regândită.
- Locul 3 pentru copii; cheia de decriptare, copiată de Ionuț în locul lui sigur.
- Testul de restaurare pe un server nou, la furnizorul de rezervă.
- Regula „doar ce e pe GitHub ajunge pe server”.
- O veghe din afară, care îl anunță pe Ionuț când aplicația nu răspunde.
- Cloudflare în fața serverului, cu reguli de acces — de cântărit.

## 9. De la Ionuț

Nimic din ce urmează nu ține S34 în loc.

1. Adresa `app.roofdata.ro` — de confirmat (`PREGATIRE-FAZA-3.md`, hotărârea 4).
2. Mini PC-ul rămâne pentru asistent și pentru Excel — de confirmat (hotărârea 5).
3. La S35: acordul pentru un folder de copii în afara proiectului, pe calculatorul din birou, și pentru o sarcină programată zilnică acolo.
4. Înaintea etapei B: al treilea loc pentru copii; cheia de decriptare, copiată în locul tău sigur.

## 10. Decizii la planul S34 (24.12.2026)

Planul: `docs/verificari/S34-plan.md` (commitul `d53e6db`). **Aprobat**, cu punctele de mai jos. Unde un punct schimbă textul fișei, capitolul 4 sau 6 e deja îndreptat.

Verificat pe disc de Claude chat: cele patru documente, neschimbate după comitere; cheia, notată în JURNAL fără conținut; `app.ts` nu are azi niciun răspuns JSON pentru o adresă `/api` necunoscută (planul are dreptate, fișa greșea); în codul din `server/`, adresa `/api/sanatate` apare doar în `app.ts`; `.gitignore` acoperă `dist/`.

**Cele cinci lucruri de hotărât:**

1. **Ordonarea bazei de pe server: ca la birou** — schimbat la 24.12.2026, la cererea lui Ionuț (în v1.1 scria „românească”). Hotărârea 9 e rescrisă.
   - Se folosește ordonarea generală ICU, fără regulile limbii române (varianta numită chiar în plan, la punctul 5): ă, â, î, ș, ț se așază ca variante ale lui a, i, s, t — ca azi la birou.
   - Nu poate fi garantat „identic până la ultimul semn”: la birou ordonează Windows-ul, pe server, ICU. La litere și la diacritice e la fel; la nume cu cratimă, apostrof sau alte semne pot apărea diferențe mici.
   - **Dovada, la S35 (oprirea 2):** aceleași date de probă, ordonate după nume la birou și pe server — produsele, clienții, firmele —, cu listele comparate automat. Orice diferență se arată, cu exemple; ce se face cu ea hotărăsc Claude chat și Ionuț.
   - Ordonarea se pune într-un singur loc (crearea bazei, la S35); baza de test de pe server primește aceeași ordonare. Imaginea bazei rămâne fixată la versiunea minoră, cum spune planul. Calculatorul din birou rămâne cum e.
2. **`/api/…` necunoscut**: în producție, 404 JSON; în modul de lucru rămâne ca azi. Testul de la P1 fixează doar codul 404.
3. **Pornirea refuzată (P5)** — cele două condiții în plus, doar în producție: calea interfeței (`WEB_DIST`) lipsă sau fără pagina de intrare; fusul mașinii altul decât `Europe/Bucharest`. Mesajul spune ce setare lipsește și ce valoare se așteaptă.
4. **`date-de-proba` la oprirea 2 și rularea de referință în două feluri** — da. Condiții:
   - amândouă felurile, pe o bază (sau schemă) **goală, cu „test” în nume**, făcută pentru rulare și ștearsă la sfârșit — nu schema suitei de teste și niciodată baza de lucru;
   - setările vin din mediul comenzii, nu din `.env`-ul instanței de lucru; înainte de pornire, rularea arată numele bazei (fără utilizator și parolă) și refuză dacă nu are „test” în nume;
   - folderul de date al rulării e al ei, cu „test” în nume, și se șterge la sfârșit (o rulare lasă zeci de MB de formulare și PDF-uri);
   - portul 4010; `/api/sanatate` al instanței de lucru, întrebat înainte și după.
5. **Criptarea copiilor: `gpg`** — cu inel de chei separat, într-un folder al copiilor din afara depozitului (nu inelul personal al contului Windows), fără întrebări la rulare. Cheia se face la S35.

**Precizările planului:**

6. **Versiunea din fișierul `VERSIUNE`, completat de `git archive`** — aprobat. `.gitattributes` are reguli doar pentru `VERSIUNE` (completarea) și pentru `instalare/` (sfârșit de rând LF) — nicio regulă generală de sfârșit de rând, care ar rescrie restul depozitului. Un test pică la orice sfârșit de rând de Windows într-un fișier din `instalare/`.
7. **Locul 1 necriptat, citibil doar de root** — aprobat; e ce cere capitolul 6. Geamăna criptată se ține doar pentru copia cea mai nouă (sau criptarea se face la trimitere), nu pentru toate cele zece: folderul de date crește repede (un formular Bilka are 2,5 MB; exportul făcut la birou la 24.12.2026 are 149 MB, după două luni de lucru).
8. **Proxy-ul: Caddy** — aprobat.

**În plus față de plan:**

9. **Scriptul de măsurare (M1)**: parola contului nu se dă în linia de comandă (se vede în lista de procese și în istoricul comenzilor) — vine dintr-o variabilă de mediu sau e cerută la tastatură. Scriptul lucrează doar cu un cont al firmelor de probă făcute de `date-de-proba` (se uită la firma contului) și refuză altfel, ca să nu poată scrie niciodată într-o instalare cu date reale. La oprirea 2 spui de unde vine parola contului de măsurătoare, la birou și pe server, fără să treacă prin chat, JURNAL sau git.
10. **`da-copia`**: semnul „trasă la …” se lasă doar după ce calculatorul din birou a verificat suma de control a copiei primite și a confirmat-o (a doua comandă îngăduită aceleiași chei: confirmarea, cu numele copiei și suma). O tragere întreruptă nu apare ca reușită pe pagina „Server și copii”.
11. **Testele care rulează `bash`** îl găsesc explicit pe cel venit cu Git (pe Windows, `bash` din cale poate fi lansatorul WSL, care nu e instalat). Dacă `bash` lipsește, testul pică și spune de ce — nu trece în tăcere.
12. **Ce ajunge în instanța de lucru**: pe lângă cele două lucruri din plan (`versiune` la `/api/sanatate`, oprirea curată), și legătura „Server și copii” din meniu, doar pentru Admin general — cerută de fișă; acolo arată „Pe această instalare copiile automate nu sunt pornite.” Se spune în raportul opririi 2.
13. **Oprirea curată (P7)** oprește și planificatorul cursului BNR.
14. **Jurnalul de erori în producție (P9)**: pe lângă ce propune planul, și codul erorii bazei (de felul `P2002`), când există — fără mesajul ei, care poate purta valori.
15. **Compunerea** are și ce cere fișa și nu e scris în plan: verificări de sănătate (bază, aplicație), pornirea aplicației după bază, repornirea singură, volume separate pentru bază și pentru folderul de date, fusul bazei `Europe/Bucharest`.
16. **La „ce nu poate fi dovedit înainte de server”** se adaugă: instalarea pachetelor și construirea interfeței pe Linux din `package-lock.json` făcut pe Windows (pachetele opționale de platformă); felul în care rulează în imagine migrările, `seed`, `restore` și `date-de-proba` (compilate sau cu `tsx`; `prisma` de linie de comandă prezent în imagine) — se arată la oprirea 3.
17. **Pragurile probei** (`ANALIZA-FURNIZOR-SERVER.md`, capitolul 5) le recitește Claude chat după rularea de referință: calculatorul din birou are un procesor rapid pe un singur fir (Intel Core i7-1260P), iar o comparație doar relativă poate fi nedreaptă cu orice server. Nu schimbă nimic din ce construiește Code.

**Ordinea de lucru:** oprirea 1, apoi oprire și raport — ca în plan („La oprire arăt”). Cât se schimbă fișierele citite la pornire, softul de la birou e nefolosit; la o eroare, revenirea e pe loc, cum spune planul.

**După oprirea 1 (24.12.2026, seara):**

18. **Oprirea 1 e verificată și primită** (commitul `5c7688a`). Verificat pe disc de Claude chat: cele 8 teste ale zilei de azi și cele 46 ale modului de producție, pe titluri și pe conținut; fișierele atinse — în `server/src`, doar cele zece din JURNAL au data de azi, iar `modules/mot` e neatins; fără `NODE_ENV=production` se schimbă doar cele două lucruri din plan (`versiune` și baza întrebată la `/api/sanatate`; oprirea curată); testul care pornește programul cu setări greșite moștenește baza de test, nu pe cea de lucru; `/api/sanatate` al instanței de lucru, citit din browser la 17:45: `{"status":"ok","versiune":{"commit":"dezvoltare","data":null}}`. Testele nu le pot rula eu: cifrele (61 de fișiere, 728 de teste, etalon 14/14) sunt ale lui Code.
19. **`/api/sanatate` nu trece prin sesiune** — îndreptare mică, la începutul opririi 2. Azi adresa e legată după sesiune: o cerere care vine cu un cookie de sesiune, când baza nu răspunde, primește 500 din gestionarea erorilor (sau rămâne agățată, dacă baza tace), nu 503 cu `status: "eroare"`, cum cere P6. Cine întreabă fără cookie (verificarea din compunere, scripturile) nu e atins, dar adresa trebuie să răspundă la fel oricui. Se leagă înaintea sesiunii și a încărcării utilizatorului, în ambele moduri; în modul de lucru rămâne după CORS, ca testul zilei de azi să rămână verde. Întâi testul: cu un cookie de sesiune valabil, adresa nu citește sesiunea (depozitul sesiunilor nu e întrebat) și răspunde 503 cu `status: "eroare"` când baza pică.
20. **ARH §9** — rândul adăugat de Code despre modul de producție rămâne cum e scris (l-am citit lângă cod). La S34 și S35 Code poate completa ARH §9 cu ce construiește, pe lângă §13; celelalte documente rămân ale lui Claude chat.
21. **De ținut minte la oprirea 3.** Arhiva făcută de `trimite-versiunea` trebuie să cuprindă fișierul `VERSIUNE`, altfel serverul arată „dezvoltare”: un test face arhiva cu aceleași foldere ca scriptul și citește versiunea din ea. Oprirea la semnal a programului întreg — ce nu s-a putut dovedi pe Windows — se dovedește la S35 și intră în lista „ce rămâne de dovedit pe server”.
22. **Prima intrare pe server: `pune-cheia`** (numele îl poate schimba Code), lângă celelalte scripturi de pe calculatorul din birou; se construiește la oprirea 3. Furnizorul a dat acces cu parolă de root, iar parola o știe doar Ionuț. Panoul furnizorului (`cpv.romarg.com`) are și un loc pentru chei SSH (văzut la 24.12.2026): Ionuț încearcă întâi calea aceea — cheia pusă în panou și serverul, gol, reinstalat cu ea. Dacă merge, la S35 Code intră direct cu cheia, iar `pune-cheia` rămâne pentru cazul în care nu merge și pentru un server nou, la alt furnizor (README, „ce faci când”). **La 24.12.2026 calea prin panou a mers** (punctul 23); scriptul se construiește totuși la oprirea 3, pentru un server nou. Scriptul îl rulează **Ionuț**, în fereastra lui (prin Remote Desktop) — niciodată Code, în sesiunea lui: altfel întrebarea de parolă ar ajunge la Code. Cerințe:
   - se pornește cu dublu clic, iar fereastra rămâne deschisă la sfârșit; adresa serverului vine din același loc ca la celelalte scripturi; dacă regula de sfârșit de rând din decizia 6 încurcă fișierul de pornire, Code spune în raport cum a împăcat-o;
   - parola o cere doar `ssh`, la tastatură (Ionuț o lipește din e-mailul lui); nu trece prin variabile, prin linia de comandă sau prin fișiere; fără `sshpass` și fără altă unealtă de dat parola;
   - adaugă partea publică a cheii lui Code în `authorized_keys` al lui root, o singură dată (rulat din nou, nu o dublează), cu drepturile cerute de `ssh`; nu schimbă nimic altceva pe server — închiderea intrării cu parolă rămâne treaba lui `pregateste-sistemul`;
   - la prima legătură, amprenta serverului se scrie într-un fișier al proiectului din `.ssh` (nu în `known_hosts` al contului) și se arată pe ecran; legăturile următoare o verifică strict;
   - la sfârșit dovedește că intrarea cu cheia merge fără parolă și scrie limpede „Cheia e pusă” — sau ce n-a mers;
   - verificarea „pe uscat”: sintaxa și un test că în script nu apare nicio parolă și nicio unealtă de dat parola.

**După punerea cheii (24.12.2026, ora 18:16):**

23. **Serverul e reinstalat din imaginea „Minimal”, cu cheia lui Code.** Ce decurge pentru scripturile de la oprirea 3:
   - `pregateste-sistemul` nu presupune nimic instalat în afară de `ssh`, `bash` și `apt`: își instalează singur tot ce folosesc scripturile (de la `curl` și certificatele de autoritate până la firewall și actualizările automate), iar README-ul spune ce a pus;
   - fusul sistemului îl pune scriptul (`Europe/Bucharest`) — la reinstalarea din panou, valoarea propusă era „Europe/London”;
   - serverul nu se mai reinstalează din panou fără o hotărâre a lui Ionuț și a lui Claude chat: reinstalarea îi schimbă amprenta, iar legătura lui Code e refuzată până când amprenta nouă e pusă, cu bună știință, în fișierul proiectului. Pașii pentru acest caz intră în README („ce faci când”: server reinstalat sau nou);
   - excepția de la „nu te lega la server până la S35” a fost doar proba din 24.12.2026 (JURNAL). Până la S35, nimic altceva pe server.

**După oprirea 2 (24.12.2026, seara):**

24. **Oprirea 2 e verificată și primită** (commitul `93f9d57`; îndreptarea de la punctul 19, `c4ad19f`). Verificat pe disc de Claude chat: raportul de referință — statisticile refăcute din cele două fișiere cu valori ies la fel; scriptul rulării (schemă proprie, refuzată dacă există deja, ștearsă doar cea făcută de el; setări doar din mediul comenzii); scriptul de măsurare și datele de probă (refuzurile, parolele); `/api/sanatate` legată înaintea sesiunii; modulul paginii „Server și copii”, ruta ei (doar Admin general), testele pe titluri și cele patru capturi (ecran lat și 390 px, cu și fără copii — propoziția „Pe această instalare copiile automate nu sunt pornite.” e la locul ei); documentele mele, comise neschimbate (`a87190e`, `e75def4`); `/api/sanatate` al instanței de lucru, citit din browser la 19:25. Testele nu le pot rula eu: cifrele (63 de fișiere și 773 de teste pe server, 28 și 346 pe ecran, etalon 14/14) sunt ale lui Code.
25. **Fișierele de stare ale copiilor** (`loc1.stare`, `loc2.stare`, `loc3.stare`; un rând pe copie: `când;reusita|esuata;octeți`) — aprobat. Scripturile de la oprirea 3 țin trei reguli: rândul „reusita” se scrie abia după ce copia e întreagă și verificată (la locul 2, după confirmarea sumei de control — punctul 10); fișierul se scrie dintr-o mișcare (fișier alăturat, apoi redenumire), ca pagina să nu citească un rând pe jumătate; se păstrează doar ultimele câteva sute de rânduri.
26. **`date-de-proba`**: refuzurile mai stricte decât în fișă — aprobat. Rularea pe server din containerul de teste — aprobat, cu condiția ca imaginea de producție să nu cuprindă `tests/` și să nu depindă de ele; README-ul spune comanda, iar containerul de teste nu rămâne pornit după rulare.
27. **Parolele de probă** — aprobat cum e propus: parola contului de măsurătoare o face scriptul de instalare, pe server, în fișierul de setări citibil doar de root; la măsurătoarea pornită de la birou e citită prin SSH direct în mediul comenzii, fără afișare. Parola de început a contului de probă al lui Ionuț ajunge la el o singură dată, în sesiunea lui Code de la S35 (capitolul 5), apoi fișierul de parole se șterge; contul e marcat „trebuie schimbată”.
28. **Sesiunile și schema (BUG-40, `CERERI-BUG-S25.md`)** — îndreptare mică, la începutul opririi 3. Tabelul sesiunilor e deschis printr-o legătură separată la bază, care nu ține seama de schema din adresa bazei; la birou, testele și rularea de referință lucrează în aceeași bază cu instanța de lucru, pe alte scheme, deci sesiunile lor ajung, foarte probabil, în tabelul de sesiuni al instanței de lucru. Ordinea:
   - întâi **citirea de confirmare**, fără nicio scriere, arătată în raport: câte rânduri are tabelul de sesiuni al schemei de lucru, câte dintre ele poartă un utilizator care nu există acolo, câte rânduri are tabelul de sesiuni al schemei suitei;
   - dacă se confirmă: testul întâi, văzut roșu, apoi codul — depozitul sesiunilor folosește schema din adresa bazei, iar pentru `public` (instanța de lucru, serverul) se construiește exact ca azi;
   - din tabelul de sesiuni al bazei de lucru nu se șterge nimic: rândurile străine expiră singure în 12 ore;
   - dacă citirea nu confirmă, Code spune ce a găsit și nu schimbă nimic;
   - raportul rulării de referință primește un rând despre asta (acolo scrie că baza de lucru n-a fost atinsă).
29. **Testul `adm-s34c` are numele bazei de la birou scris în el** (`ofertare_dev`): pe server, unde baza de test se numește altfel, ar pica. Numele așteptat se ia din adresa bazei de test.
30. **B5 pe cinci oferte la fel** — aprobat. Slăbiciunea găsită cu acest prilej (două PDF-uri de același fel, în aceeași secundă, pe aceeași ofertă, primesc același nume de fișier) e trecută ca **BUG-39**; zona documentelor rămâne neatinsă până hotărăște Ionuț.
31. **Pragurile probei, recitite** (punctul 17): `ANALIZA-FURNIZOR-SERVER.md` v1.2, capitolul 5 — regula rămâne, cu cifrele de la birou puse lângă ea. Pentru scripturi nu se schimbă nimic; raportul de la S35 pune cifrele serverului lângă cele din `S34-proba-birou.md` (modul de producție), în milisecunde și ca raport față de birou.
32. **Ce rămâne în urma rulării de referință**: `server/dist` și `web/dist` (construite pentru felul „producție”; nu intră în git). Rularea le șterge la sfârșit sau README-ul spune că rămân și de ce — la alegerea lui Code, spusă în raport.

**După oprirea 3 (24.12.2026, noaptea):**

33. **Oprirea 3 e verificată și primită** (commitul `a4b5046`; îndreptările de la începutul ei — BUG-40, numele bazei din `adm-s34c`, ce lasă rularea de referință —, `450a6b1`). Verificat pe disc de Claude chat: toate cele 31 de fișiere din `instalare/`, citite — imaginea, compunerea, proxy-ul, cele 14 scripturi de pe server, cele 11 fișiere de pe calculatorul din birou, README-ul; scripturile, față de capitolele 6 și 7 (ce e o copie; verificarea înaintea numelui; rândul „reusita” abia la sfârșit; geamăna criptată, doar a copiei celei mai noi; `da-copia`, singura comandă a cheii de tragere; semnul „trasă la …” doar după confirmarea sumei; restaurarea doar pe gol, cu rândurile și sumele verificate; măsurătorile A, B și C); că nicio adresă, nicio cale de la birou și niciun secret nu sunt scrise în ele (căutare automată, pe lângă citire); sfârșitul de rând (LF peste tot, CRLF doar în `pune-cheia.cmd`); `session.ts` după BUG-40 (pentru `public`, depozitul sesiunilor e cel dinainte); testul `adm-s34e` — cele 62 de titluri și, pe conținut, trimiterea unei versiuni, copia și restaurarea cu Docker înlocuit de un martor; JURNAL și ARH §9; documentele mele, comise neschimbate (`481c2b5`); `/api/sanatate` al instanței de lucru, citit din browser la 21:32. Testele nu le pot rula eu: cifrele (65 de fișiere și 841 de teste pe server, 28 și 346 pe ecran, etalon 14/14) sunt ale lui Code. Nimic din ce am găsit nu atinge softul de la birou; punctele 34–36 sunt completări mici, de făcut înainte de S35, tot fără server.
34. **`restaureaza.sh --pune-deoparte`** (pasul nou, dat spre verificare) — **primit ca idee, cu îndreptări.** E bine gândit: face întâi o copie, nu șterge nimic din ce nu se poate pune la loc, iar restaurarea însăși refuză în continuare orice bază sau folder care nu sunt goale. Ce se îndreaptă:
   - **ordinea.** Azi baza e redenumită înaintea copierii fișierelor: dacă copierea pică (disc plin, de pildă), serverul rămâne la mijloc — baza pusă deoparte, fișierele nu —, fără niciun script de întoarcere. Ordinea cerută: copia → oprirea aplicației → fișierele copiate în volumul alăturat și **verificate** (aceleași sume ca în volumul de date) → baza redenumită și cea goală făcută → abia la sfârșit, golirea volumului de date;
   - **totul sau nimic.** Dacă pasul pică oriunde înaintea golirii, scriptul lasă serverul cum era — șterge doar volumul făcut de el, repornește aplicația — și spune ce n-a mers. Golirea volumului de date e singurul lucru care nu se mai întoarce: e ultimul și vine doar după verificare;
   - **nu atinge ce există.** Dacă baza sau volumul „deoparte” cu numele ales există deja, refuză — ca la restaurarea de probă;
   - **testele**, cu Docker înlocuit de martor, ca la copie: drumul bun; copierea fișierelor care pică; redenumirea care pică — în amândouă, nimic schimbat;
   - `stare.sh` arată ce e pus deoparte (baze și volume), ca să nu rămână uitate pe disc. Ștergerea lor rămâne o hotărâre a lui Ionuț; script pentru ea nu se face acum;
   - README, „restaurare pe același server”: în loc de „Nu șterge nimic”, spune ce se întâmplă de fapt (folderul de date se golește abia după ce copia lui din volumul alăturat a fost verificată) și ce se face dacă restaurarea copiei alese nu reușește (se restaurează copia făcută la începutul pasului — cea mai nouă din `copii/actualizare`; dacă restaurarea a rămas la jumătate, întâi încă o dată `--pune-deoparte`).
35. **Testele care cer fișiere din afara imaginii.** În imaginea de teste ajunge doar ce copiază `Dockerfile`. Găsite la citire, trei locuri în care suita ar pica pe server din motive care nu țin de Linux: `adm-s34a` citește `server/.env.example` și `.gitattributes`; `ofe-s33a` citește `web/src/pages/oferta/s33-alta-culoare.cazuri.json` (în imagine interfața e doar construită). Pot fi și altele. Regula:
   - un test care verifică **fișiere ale depozitului** (nu ale softului) se sare în afara depozitului, la vedere — cum face deja `adm-s34e`;
   - un test **al softului** își găsește fișierele în imaginea de teste: ținta `teste` primește ce-i trebuie; imaginea de producție rămâne fără teste și fără sursele interfeței;
   - **dovada, înainte de S35, la birou**: suita întreagă și etaloanele, rulate dintr-un folder temporar cu așezarea imaginii de teste — arhiva unui commit, despachetată, din care rămâne doar ce copiază `Dockerfile` în ținta `teste` (lista se scoate din `Dockerfile`, nu se scrie de mână) —, pe baza de test, cu folderul de date al rulării în folderul temporar. Raportul (`docs/verificari/S34-suita-din-arhiva.md`) spune câte teste rulează, câte se sar și de ce. Ce pică din alt motiv decât un fișier lipsă se arată, nu se ocolește. Folderul temporar (în folderul proiectului, neurmărit de git, sau în folderul temporar al sistemului — ca la testele de azi) se șterge la sfârșit; în afara lui nu se instalează nimic.
36. **Completări la probă** (mici; întâi testul, unde se poate):
   - **memoria, la B.** Regula lui B5 cere „memoria ocupată sub 75 %”, dar nimic nu o măsoară. `proba-b.sh` notează, cât ține măsurătoarea, memoria serverului (totalul și cel mai mic „disponibil”) și vârful containerului aplicației față de limita lui, lângă valorile brute;
   - **cele 48 de ore.** Un rând fără răspuns din `urmareste-48h` poate însemna și că biroul a rămas fără internet. La un răspuns rău, scriptul întreabă pe loc și o adresă publică cunoscută (un nume, nu un IP) și notează în rând dacă biroul avea internet — altfel C1 nu se poate judeca;
   - `proba-c.sh porneste` nu amestecă două rulări: dacă există valori dintr-o rulare dinainte, le pune deoparte sub alt nume (sau refuză și spune). README-ul trece `proba-c opreste` la sfârșitul probei, ca pe server să nu rămână nimic programat în afara copiei de noapte;
   - `pregateste-sistemul.sh` spune la sfârșit dacă sistemul cere repornire (după o actualizare a nucleului), iar `stare.sh` o arată.
37. **Planul S35** — `docs/verificari/S35-plan.md`, scris fără nicio legătură la server și verificat de Claude chat înainte ca Ionuț să pornească serverul. Pe lângă pașii din capitolul 5, cu comanda fiecăruia, planul spune:
   1. ce se face când un pas pică: unde se oprește Code și ce nu încearcă a doua oară fără întrebare (amprenta, intrarea, orice ar cere o parolă);
   2. legătura: `leaga-serverul` cu adresa de la prima legătură (capitolul 5) — amprenta e ținută pe acea adresă;
   3. pregătirea sistemului: a doua sesiune deschisă cât se schimbă SSH; cum se dovedește „cu parolă nu, cu cheia da” fără nicio parolă; repornirea, dacă sistemul o cere, făcută atunci, înaintea instalării;
   4. cele 48 de ore: cum rulează urmărirea pe calculatorul din birou (ce fereastră, cine o pornește, ce se întâmplă la o repornire a calculatorului), când începe și când se termină, ce se mai face pe server între timp fără să strice măsurătoarea;
   5. ordinea și ora măsurătorilor A, B (pe server și de la birou) și C, și momentul în care e chemat Ionuț pentru D;
   6. parola de început a contului de probă al lui Ionuț: cum ajunge la el o singură dată și ce se face dacă se pierde (nu intră în JURNAL, în raport, în git sau în chat);
   7. capturile de pe adresa publică: cu ce cont — pagina „Server și copii” e doar a lui Admin general, iar parola contului lui Ionuț n-o știe Code;
   8. PDF-urile pe perechi și listele ordonate, comparate automat: cu ce unealtă, fără instalări pe calculatorul din birou;
   9. locul 2: ce folder de copii propune (în afara depozitului) și sarcina programată zilnică — amândouă cu acordul lui Ionuț, cerut în plan; fără acord, tragerea se face o dată, de mână, ca dovadă;
   10. ce se comite și când (`trimite-versiunea` refuză cu modificări necomise); push-ul rămâne al lui Ionuț;
   11. ce rămâne pe server la sfârșit (ce merge, ce e programat) și versiunea exactă de Caddy primită, fixată apoi în compunere;
   12. cât ține fiecare oprire și ce are de făcut Ionuț, când: „Boot”, citirea parolei, acordul pentru copii, cele zece minute de pe telefon.

   **Termenul.** Proba cere cam trei zile, cu cele 48 de ore. „Primele 7 zile de la instalare” din `ANALIZA-FURNIZOR-SERVER.md` e un termen pus de Claude chat, ca hotărârea să nu se lungească; data fermă e a doua plată a serverului (scadentă la 23.01.2027).
38. **BUG-39 — hotărât de Ionuț** (24.12.2026: „Da, e ok propunerea.”): intră ca BUG, fără grabă; se repară la prima sesiune care deschide zona documentelor, cel târziu înaintea etapei B. Până atunci zona documentelor rămâne neatinsă (`CERERI-BUG-S25.md` v2.30).

## 11. Istoric

- v1.0 — 23.12.2026: prima versiune, după hotărârea lui Ionuț pentru ROMARG.
- v1.1 — 24.12.2026: planul S34 verificat și aprobat (capitolul 10, 17 puncte); îndreptări la P2, P5, M1, M2, `date-de-proba`, criptare, semnul de la locul 2.
- v1.2 — 24.12.2026: ordonarea bazei de pe server, ca la birou (hotărârea lui Ionuț) — hotărârea 9 și punctul 1 din capitolul 10; dovada prin liste comparate, la S35.
- v1.3 — 24.12.2026: oprirea 1 din S34 verificată și primită (capitolul 10, punctele 18–22): `/api/sanatate` scos de sub sesiune; ARH §9; ce se ține minte la oprirea 3; `pune-cheia`. Capitolul 5: datele serverului (există din 24.12.2026, oprit până la S35).
- v1.4 — 24.12.2026: cheia lui Code pusă din panoul furnizorului, serverul reinstalat cu ea, prima legătură făcută, `app` pus — capitolul 5; capitolul 10, punctul 23 (imaginea „Minimal”, fusul, reinstalarea).
- v1.5 — 24.12.2026: oprirea 2 din S34 verificată și primită (capitolul 10, punctele 24–32): fișierele de stare, datele și parolele de probă, sesiunile și schema (BUG-40), numele bazei dintr-un test, BUG-39, pragurile recitite, ce lasă rularea în urmă.
- v1.6 — 24.12.2026: oprirea 3 din S34 verificată și primită (capitolul 10, punctele 33–38): `--pune-deoparte` (ordinea, totul sau nimic, teste), testele care cer fișiere din afara imaginii și suita rulată din arhivă, completări la probă (memoria la B, internetul biroului la C, repornirea cerută de sistem), ce trebuie să spună planul S35, BUG-39 hotărât. Capitolele 5, 6 și 7 trimit la ele.
