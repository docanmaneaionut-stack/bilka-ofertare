# Fișa serverului — instalarea, actualizarea, copiile, proba

Versiunea 1.12 · 25 decembrie 2026 · Scris de Claude (chat), pentru Claude Code. Acoperă trei sesiuni: **S34 (F0)** — pregătirea în depozit, pe calculatorul din birou, fără server —, **S35 (F1)** — pe serverul ROMARG, cu date de probă — și **S36** — punerea în funcțiune: mutarea datelor reale (capitolul 8). Se citește împreună cu `PREGATIRE-FAZA-3.md` (pașii lui Ionuț), `ANALIZA-FURNIZOR-SERVER.md` v1.2 (capitolul 5 — proba, capitolul 6 — copiile), ARH §9, `README.md` (bibliotecile pentru PDF pe Linux) și FISA-CONTURI §8. Ca la orice sesiune: întâi planul lui Code, verificat de Claude chat, apoi construcția, pe opriri. **Față de v1.0:** planul S34 e verificat și aprobat — capitolul 10, „Decizii la planul S34”, cu 17 puncte; capitolele 4 și 6 sunt îndreptate acolo unde planul a arătat altceva decât scria fișa (P2, P5, M1, M2, `date-de-proba`, criptarea, semnul de la locul 2). **Față de v1.1 (aceeași zi):** ordonarea bazei de pe server rămâne **ca la birou**, nu românească — hotărârea lui Ionuț (hotărârea 9 din capitolul 2 și punctul 1 din capitolul 10). **Față de v1.2 (aceeași zi, seara):** oprirea 1 din S34 e verificată și primită — capitolul 10, punctele 18–22 (o îndreptare la `/api/sanatate`; ARH §9; ce se ține minte la oprirea 3; scriptul primei intrări pe server și calea prin panoul furnizorului); serverul există — datele lui sunt la capitolul 5. **Față de v1.3 (aceeași zi, seara):** cheia lui Code e pe server (pusă din panoul furnizorului), prima legătură e făcută, `app` e pus — capitolul 5; punctul 23 din capitolul 10 (imaginea „Minimal”, fusul, reinstalarea). **Față de v1.4 (aceeași zi, seara):** oprirea 2 din S34 e verificată și primită — capitolul 10, punctele 24–32 (fișierele de stare, datele de probă, parolele de probă, sesiunile și schema — BUG-40 —, numele bazei dintr-un test, BUG-39, pragurile recitite). **Față de v1.5 (aceeași zi, noaptea):** oprirea 3 din S34 e verificată și primită — capitolul 10, punctele 33–38 (`--pune-deoparte`, îndreptat; testele care cer fișiere din afara imaginii; completări la probă; ce trebuie să spună planul S35; BUG-39, hotărât de Ionuț). Capitolele 5, 6 și 7 trimit la ele. **Față de v1.6 (aceeași zi, noaptea):** **hotărârea lui Ionuț despre ordine** — softul se pune pe server, se încearcă acolo și, după teste, lucrează de pe server cu datele reale; nu se așteaptă cele 48 de ore ale probei și nici lucrul fără semnal, comanda la Bilka sau asistentul. Capitolul 8 e rescris (S36 — mutarea datelor reale); capitolele 1, 3, 5 și 9 sunt îndreptate; capitolul 10 are punctele 39–41 (între ele, îndreptările la ce trebuie să spună planul S35). Unde `PREGATIRE-FAZA-3.md` sau `ANALIZA-FURNIZOR-SERVER.md` spun altceva despre ordine, capitolul 8 de aici are ultimul cuvânt. **Față de v1.7 (noaptea de 24 spre 25.12.2026):** completarea opririi 3 e verificată și primită; planul S35 e verificat și aprobat, cu hotărârile la cele opt lucruri lăsate de el; Ionuț și-a dat acordul pentru folderul de copii și pentru sarcina zilnică — capitolul 10, punctele 42–46, și capitolul 9. Urmează, tot fără server: a doua completare (punctul 44) și planul S36 (punctul 45). **Față de v1.8 (25.12.2026, noaptea):** a doua completare e verificată și primită; planurile S35 și S36 sunt verificate și aprobate — capitolul 10, punctele 47–51: BUG-41 (locul fișierelor, scris în bază ca pe Windows), BUG-39 cu nume unic, repetiția cu datele reale la birou, o singură operație odată, ordonarea bazei ca setare; **ordinea se schimbă: oprirea 0 a lui S36 se face înaintea lui S35**. Capitolul 8 e atins la 8.1, 8.3 și 8.4; capitolul 9, la punctul 4. **Față de v1.9 (25.12.2026, dimineața):** oprirea 0 a lui S36 e verificată și primită (capitolul 10, punctul 52); hotărârile de după repetiția cu datele reale — rândurile de jurnal ale exporturilor, BUG-42, îngăduința „gol / necompletat” pe coloane numite, proba de la birou cu exportul zilei (punctul 53); completările găsite la verificare — aplicația pornită care nu răspunde, exportul rămas pe server, dovada de după înghețare, BUG-44: softul își rescrie singur cursul (punctul 54); **ordinea: „Boot” și S35 acum; completările, odată cu oprirea 3 a lui S35, înaintea opririi 1 a lui S36** (punctul 55). Capitolul 8 e atins la 8.1, 8.3 și 8.4; capitolul 9, la punctul 4. **Față de v1.10 (25.12.2026, la prânz):** la cererea lui Ionuț, **un singur drum până la mutare** — S35 întreg, completările și repetiția de pe server, legate, cu o singură verificare a lui Claude chat la sfârșit; Ionuț e chemat o singură dată (capitolul 10, punctul 56, care înlocuiește punctul 55 și, până la mutare, regula „mă opresc și aștept verificarea” din capitolul 5, din planuri și din punctele 43.7, 48 și 49). **Față de v1.11 (25.12.2026, după-amiază):** după oprirea de la suita de pe server, drumul merge mai departe, iar regula opririi e precizată — oprește aceeași cauză întoarsă după îndreptarea ei, nu același pas picat din altă cauză (capitolul 10, punctul 57).

## 1. Pe scurt

- **Ce se obține.** Softul pornit pe un server, la `https://app.roofdata.ro` — întâi cu **date de probă** (S35), apoi cu **datele reale** (S36); actualizat dintr-o singură comandă dată de pe calculatorul din birou; copiat automat în fiecare noapte și înaintea fiecărei actualizări; măsurat față de calculatorul din birou.
- **Trei sesiuni.** S34 nu are nevoie de server. S35 începe când Ionuț pornește serverul, la cuvântul lui Claude chat. S36 — mutarea datelor reale — vine imediat după ce S35 a trecut testele (hotărârea lui Ionuț din 24.12.2026, capitolul 8).
- **Ce nu se face aici.** Lucrul fără semnal, trimiterea comenzii la Bilka, asistentul, e-mailurile: se construiesc după, cu softul lucrând deja de pe server. Al treilea loc de copii: în primele săptămâni după mutare.
- **Regula de fier.** Până la S36, pe server nu ajunge niciun rând și niciun fișier din datele reale. La S36 ajunge un singur lucru: exportul complet din ziua mutării, pe drumul din capitolul 8. Instanța de lucru de la birou nu simte nimic din S34 și din S35.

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
- **Nimic din datele reale nu pleacă de pe calculatorul din birou** — până la S36. Niciun export, nicio copie a bazei de lucru, niciun fișier din `server/data`. `trimite-versiunea` refuză orice altceva decât arhiva unui commit. La S36, datele pleacă o singură dată, pe un singur drum: scriptul mutării (capitolul 8), care trimite exportul complet numit de Ionuț și nimic altceva.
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
- Restaurarea de probă, repornirea intenționată, măsurătoarea B pe server și de la birou.
- **Cele 48 de ore nu țin nimic în loc** (hotărârea lui Ionuț, 24.12.2026): urmărirea și citirea procesorului luat de vecini pornesc la S35 și merg mai departe în fundal, peste mutarea datelor; S35 se închide fără ele.
- Raportul S35: `docs/verificari/S35-proba.md`, cu tabelul față de praguri pentru A, B, repornire și restaurarea de probă. Cifrele celor 48 de ore se adaugă când se împlinesc; hotărârea asupra furnizorului o iau atunci Claude chat și Ionuț, înaintea plății a doua (23.01.2027).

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

## 8. Punerea în funcțiune — mutarea datelor reale (S36)

**Hotărârea lui Ionuț (24.12.2026, noaptea).** Softul e același, pe server sau pe calculatorul din birou. Se termină ce mai e de terminat la el, se pune pe server, Code îl încearcă acolo, iar după teste softul lucrează de pe server, cu tot ce e azi în calculator — ofertele făcute, comenzile și restul. Nu se așteaptă 48–72 de ore pentru nimic: ce nu merge se vede din mers. Lucrul fără semnal se construiește cu softul lucrând deja de pe server; comanda la Bilka și asistentul vin când e pus la punct mini PC-ul și nu țin softul în loc; lista și formularul Bilka de la majorarea de prețuri (ianuarie sau 1 februarie) și listele Fakro se fac pe server, cu o copie înainte. Înlocuiește ordinea din 23.12.2026 (PLAN), în care datele reale se mutau abia după cele trei funcții.

**Ordinea:** S35 (serverul, cu date de probă, încercat) → S36 (mutarea) → lucrul pe server.

### 8.1 Ce trebuie să fie adevărat înaintea mutării

Sunt ore de lucru, nu zile — dar fără ele datele reale nu se mută:

1. **S35, opririle 1 și 2, primite**: suita și etaloanele verzi pe server (sau fiecare cădere explicată și primită de Claude chat); PDF-urile pe perechi, la fel; listele ordonate, comparate; măsurătorile A și B, făcute; cele zece minute ale lui Ionuț, de pe telefon.
2. **Copiile merg**: copia de noapte, programată și văzută reușind o dată; copia dinaintea actualizării, văzută la o actualizare; locul 2 — tragerea la birou, văzută reușind, cu sarcina zilnică dacă Ionuț și-a dat acordul (altfel raportul spune limpede că tragerea rămâne de mână); restaurarea de probă, trecută; repornirea intenționată a serverului, trecută — aplicația revine singură.
3. **Drumul mutării, încercat**: pe server, cu datele de probă (8.3, repetiția), și la birou, cu exportul datelor reale restaurat de probă (capitolul 10, punctul 50 a) — făcut din nou după completările de la punctele 53 și 54, cu rezultatul așteptat (punctul 53.5).
4. **Drumul de întoarcere la birou, încercat** (8.5).
5. **BUG-39 și BUG-41, rezolvate** — BUG-39: hotărârea lui Ionuț fusese „cel târziu înaintea punerii în funcțiune” (capitolul 10, punctul 41); BUG-41: fără el, documentele făcute la birou nu s-ar deschide pe server (punctul 49).
6. **BUG-42 și BUG-44, rezolvate** (punctele 53.2 și 54.4): restaurarea nu schimbă „data ultimei modificări”, iar softul nu își mai rescrie singur cursul neschimbat. Fără ele nu se pierde nimic, dar verificarea mutării se oprește — la BUG-44, după cum cade ora.
7. **Suita și etaloanele, rulate pe server pe versiunea care va purta datele reale** — cea cu completările (punctul 55).

Cele 48 de ore (C1, C2) nu sunt pe listă: merg în fundal (capitolul 5).

### 8.2 Ce se mută

Tot ce e în instanța de lucru de la birou **în ziua mutării**, nu la o dată dinainte: exportul complet („Descarcă tot”) — toate tabelele, conturile cu parolele lor (criptate, aceleași), fișierele (siglele, șabloanele Bilka, documentele și atașamentele ofertelor, atașamentele comenzilor). Datele de probă de pe server se pun deoparte (`restaureaza --pune-deoparte`), nu se șterg; ștergerea lor e o hotărâre a lui Ionuț, mai târziu.

### 8.3 Scripturile mutării

În `instalare/`, cu numele propuse de Code; întâi testele, „pe uscat”, ca la oprirea 3.

- **De la birou**: trimite pe server un export complet — fișierul numit de Ionuț. Exportul îl face Ionuț, din ecran, cu contul lui; Code nu intră în conturi și nu face exportul datelor reale în locul lui. Scriptul refuză orice alt fel de fișier (se uită la forma exportului: „Tip export: complet”). În ziua mutării, softul de la birou și cel de pe server sunt la același commit, cu aceleași migrări aplicate: scriptul compară lista migrărilor bazei de lucru cu cea a bazei de pe server și refuză dacă diferă. Pe server, exportul stă într-un folder citibil doar de root și se șterge la sfârșit: poartă parolele criptate ale conturilor.
- **Pe server**: refuză dacă aplicația merge ori dacă baza sau folderul de date nu sunt goale (întâi `--pune-deoparte`); aplică migrările pe baza goală; rulează restaurarea (`npm run restore`) din imaginea aplicației; verifică; abia apoi pornește aplicația.
- **Verificarea — „tot ce e pe calculator e și pe server”**:
  - pentru fiecare tabel, numărul de rânduri și o sumă de control a conținutului, calculate la fel la birou (doar citire, pe baza de lucru — cu acordul lui Ionuț, dat în mesajul de pornire) și pe server: egale. Tabelele care nu trec prin export (sesiunile, evidența migrărilor și ce se mai găsește) sunt numite în raport, cu motivul. Rândurile de jurnal ale exporturilor înseși — softul le scrie după ce exportul și-a citit datele, deci nu sunt niciodată în export — sunt lăsate deoparte de dovada de la birou, numite și numărate (capitolul 10, punctul 53.1);
  - fișierele: lista și sumele de control ale fișierelor din export față de cele din folderul de date al serverului — egale. Ce e în folderul de date de la birou și nu e în export se arată (nume, mărime), nu se trece sub tăcere;
  - contoarele seriilor: următorul număr de ofertă și de comandă e cel de la birou;
  - fiecare fișier numit în bază (documente, atașamente, sigle, șabloane) se găsește pe disc așa cum îl caută softul pe acea mașină (capitolul 10, punctul 49.1);
  - „gol” devenit „necompletat”: mutarea trece doar la sume întocmai egale sau cu îngăduința dată dinainte de Claude chat, **pe coloane numite** — azi `comanda.clientLocalitate` (punctele 49.5 și 53.3); în orice altă coloană, oprește;
  - restaurarea nu schimbă nimic din ce aduce exportul — nici „data ultimei modificări” (BUG-42, punctul 53.2);
  - **înainte de a trimite ceva**: exportul zilei e restaurat de probă la birou și comparat cu dovada bazei de lucru — aceeași dovadă care pleacă apoi pe server (punctul 53.4). Ce ar opri mutarea pe server o oprește aici, în primele minute, fără ca serverul să fi fost atins.
- **Repetiția**, pe server, înaintea zilei mutării: tot drumul, cu un export complet al datelor de probă (cum se obține — spune planul), și cu verificarea întreagă. Datele de probă de dinainte rămân puse deoparte până trece repetiția.

### 8.4 Ziua mutării

Cu Ionuț de față, la telefon; cam o oră din timpul lui.

1. **Ionuț**: de acum nimeni nu mai lucrează în softul de la birou. Face exportul din ecran, **o singură dată**, ca la pasul 0 (fișierul ajunge în Descărcări), și îi spune lui Code numele lui; Code îl copiază în folderul de copii (capitolul 10, punctul 49.4). După descărcare nimeni nu mai face nimic în softul de la birou — nici măcar o intrare în cont — până la „Merge” (punctul 54.5).
2. **Code**: proba de la birou, cu exportul zilei (punctul 53.4); pune deoparte datele de probă; trimite exportul; restaurarea; verificarea; raportul `docs/verificari/S36-mutarea.md` — numărătorile și sumele, față în față, tot ce nu a trecut și tot ce a fost lăsat deoparte sau îngăduit, numit și numărat.
3. **Claude chat** verifică raportul. **Ionuț** intră la `https://app.roofdata.ro` cu parola lui obișnuită, deschide două–trei oferte pe care le știe, descarcă un PDF și un formular Bilka, apoi dezactivează contul de test (`test@roofshop.ro`) din ecran.
4. **„Merge”**, spus de Ionuț: de atunci se lucrează doar pe server. Softul de la birou e **înghețat** — nu se mai scrie în el: îl oprește Code, la cuvântul lui Ionuț; baza rămâne neatinsă, iar `pornire.cmd` spune unde s-a mutat softul (planul S36, punctul 5) — și rămâne rezervă. Imediat după înghețare, dovada bazei de la birou se scoate încă o dată și se compară cu cea din ziua mutării: ce s-ar fi scris între timp la birou se vede, cu tabelul și numărul de rânduri (punctul 54.3).
5. **Prima copie a datelor reale**, imediat: pe server și trasă la birou.

Dacă verificarea nu iese — sau dacă aplicația, pornită după verificare, nu răspunde (punctul 54.1) —, mutarea se oprește acolo: datele de la birou n-au fost atinse (exportul doar citește), exportul se șterge de pe server, serverul rămâne gol și oprit, fără date reale, iar lucrul continuă la birou până la îndreptare. Mutarea nu costă nimic dacă nu reușește.

### 8.5 Întoarcerea la birou

Calculatorul din birou **nu e o rezervă „la zi”**: din clipa primei oferte făcute pe server, datele de la birou sunt în urmă. Rezerva adevărată sunt copiile serverului — de noapte, dinaintea fiecărei actualizări, trase zilnic la birou. Drumul de întoarcere, pentru cazul în care serverul nu mai e de folosit: un export complet făcut pe server (din ecran) → restaurare în softul de la birou, pe o bază goală (cea veche, pusă deoparte, nu ștearsă). Se încearcă o dată înaintea mutării: exportul datelor de probă, făcut pe server, restaurat la birou pe o schemă de test, cu aceleași numărători — dovada că drumul merge și de pe Linux pe Windows.

### 8.6 După mutare

- **Versiunile.** Pe serverul cu date reale ajunge doar ce e pe GitHub (hotărârea 11): de la mutare, `trimite-versiunea` refuză un commit care nu e pe `origin/main`. Copia dinaintea actualizării și revenirea la eșec se fac singure, ca până acum.
- **Schimbările mari de date făcute din ecran** — lista și formularul Bilka nou, listele Fakro: înaintea lor, o copie cerută anume. Ionuț spune „fac importul”, Code face copia (`copie actualizare`) și confirmă că a reușit.
- **Dezvoltarea** merge mai departe la birou, pe baza de test. Softul de lucru de la birou nu mai e folosit.
- **În primele săptămâni** — nu țin lucrul în loc, dar nu se lasă uitate: locul 3 pentru copii și cheia de decriptare, copiată de Ionuț în locul lui sigur; testul de restaurare pe un server nou, la furnizorul de rezervă; a doua cale de acces la server și cheia lui Code, regândită; o veghe din afară, care îl anunță pe Ionuț când aplicația nu răspunde; hotărârea asupra furnizorului, din cifrele celor 48 de ore; Cloudflare în fața serverului — de cântărit. **Până există locul 3**, copiile stau în două locuri: pe server și pe calculatorul din birou, care trebuie să rămână pornit pentru tragerea zilnică (pagina „Server și copii” arată când a fost trasă ultima). Ionuț poate descărca oricând exportul din ecran, ca a treia copie făcută de mână.
- **Apoi, pe server, pe rând**: lista și formularul Bilka de la majorarea de prețuri, listele Fakro, lucrul fără semnal; comanda la Bilka din soft și asistentul, când e gata mini PC-ul.
- **De la Ionuț, la alegerea lui**: întrebarea pentru contabil și avocat (datele clienților firmelor, pe un server al lui ca persoană fizică — `PREGATIRE-FAZA-3.md`, hotărârea 3); parola contului de rezervă, în plic.

### 8.7 Ce trebuie să spună planul S36

`docs/verificari/S36-plan.md` — se poate scrie de acum, fără server:

1. scripturile mutării și testele lor „pe uscat”; ce refuză fiecare;
2. cum se calculează sumele de control ale tabelelor la fel pe Windows și pe Linux (ordinea rândurilor, scrierea numerelor și a datelor) și ce se face cu fiecare tabel care nu trece prin export;
3. repetiția: de unde vine exportul datelor de probă; ce se pune deoparte și când se pune la loc;
4. întoarcerea la birou: cum se încearcă, pe ce schemă, ce se șterge la sfârșit;
5. cum se îngheață softul de la birou și cum se dezgheață, dacă mutarea e oprită;
6. `trimite-versiunea` și `origin/main`: cum află scriptul că serverul are date reale;
7. pașii zilei mutării, cu cine face ce și cât ține fiecare; ce se șterge și când (exportul de pe server — la sfârșit; datele de probă puse deoparte — doar la cuvântul lui Ionuț);
8. **BUG-39** — planul scurt (nume unic de fișier sau refuzul limpede al celei de-a doua cereri), cu testul întâi; commit separat.

## 9. De la Ionuț

1. Adresa `app.roofdata.ro` — de confirmat (`PREGATIRE-FAZA-3.md`, hotărârea 4).
2. Mini PC-ul rămâne pentru asistent și pentru Excel — de confirmat (hotărârea 5).
3. La S35: pornirea serverului („Boot”); cele zece minute de pe telefon; două capturi ale paginii „Server și copii”. **Acordul pentru copii e dat** (24.12.2026): folderul `D:\ROOFDATA-COPII\`, în afara proiectului, pe calculatorul din birou, și o sarcină programată zilnică, la 07:30, care trage copia (capitolul 10, punctul 43).
4. La S36: acordul pentru zona înghețată (BUG-39, BUG-41) și pentru citirea bazei de lucru (doar citire) — la repetiția cu datele reale de la birou (și la refacerea ei, punctul 53.5), în ziua mutării și imediat după înghețare (punctul 54.3); în ziua mutării — exportul, verificarea de pe telefon, dezactivarea contului de test și cuvântul „Merge”.
5. După mutare, în primele săptămâni: al treilea loc pentru copii; cheia de decriptare, copiată în locul tău sigur.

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

**După hotărârea lui Ionuț despre ordine (24.12.2026, noaptea):**

39. **Softul lucrează de pe server, cu datele reale, imediat după teste** — hotărârea lui Ionuț, scrisă în capitolul 8. Pentru Code se schimbă trei lucruri: S35 nu mai așteaptă cele 48 de ore; după S35 vine S36, mutarea datelor reale, cu planul ei; de la mutare, pe server ajunge doar ce e pe GitHub. Completarea opririi 3 (punctele 34–36) rămâne cum e scrisă.
40. **Planul S35 — punctul 37, îndreptat.** Rămân cele 12 lucruri, cu aceste schimbări:
   - la 4 și 5: cele 48 de ore pornesc la S35 și merg în fundal; nu sunt o oprire și nu se așteaptă. Planul spune cum merge urmărirea mai departe peste mutarea datelor și cine o oprește. Înaintea mutării rămân: A, B, repornirea intenționată și restaurarea de probă;
   - la 11: la sfârșitul S35 serverul rămâne pornit, cu datele de probă, până la S36;
   - la 12: din timpul lui Ionuț, S35 cere doar „Boot”, citirea parolei, acordul pentru copii și cele zece minute de pe telefon;
   - „Termenul” de la sfârșitul punctului 37 cade: nu se mai așteaptă nimic. Rămâne data fermă pentru hotărârea asupra furnizorului: plata a doua (23.01.2027).
41. **Planul S36** — `docs/verificari/S36-plan.md`, cu cele 8 lucruri din capitolul 8.7; se scrie tot fără server și se verifică de Claude chat odată cu planul S35. **BUG-39 devine scadent** și intră în S36, înaintea mutării: zona documentelor se deschide doar pentru el, cu plan scurt și commit separat.

**După completarea opririi 3 și planul S35 (noaptea de 24 spre 25.12.2026):**

42. **Completarea opririi 3 e verificată și primită** (commiturile `9e160bc` și `d8dac2d`). Verificat pe disc de Claude chat: `restaureaza.sh --pune-deoparte`, citit rând cu rând — ordinea cerută; întoarcerea la eșec (baza își ia numele înapoi, volumul făcut de pas e scos, aplicația e repornită); refuzul când numele există deja; golirea ca ultim pas, după verificarea sumelor și a numărului de fișiere; `stare.sh`, `intretinere.sh`, `proba-b.sh` (memoria), `proba-c.sh`, `urmareste-48h.sh`, sfârșitul lui `pregateste-sistemul.sh`, README („restaurare pe același server”); `Dockerfile` (ținta `teste` primește fișierul de cazuri) și `adm-s34a` (cele două teste ale depozitului se sar în afara lui); titlurile celor 21 de teste noi din `adm-s34e`; raportul `docs/verificari/S34-suita-din-arhiva.md` — metoda e cea cerută (arhiva unui commit, lista scoasă din `Dockerfile`, mediul din compunere, fără `git`), socoteala iese (862 = 777 + 85; 85 = 83 + 2), iar prima rulare arată cele trei căderi găsite de mine la citire; JURNAL; căutarea automată în fișierele schimbate (niciun sfârșit de rând de Windows, nicio adresă de server, nicio cale de la birou); `/api/sanatate` al instanței de lucru, citit din browser la 23:58. Cele două lucruri făcute peste fișă — `stare.sh` pe un server fără nicio versiune și `intretinere reporneste-serverul` — sunt primite. Testele nu le pot rula eu: cifrele (65 de fișiere și 862 de teste pe server, 28 și 346 pe ecran, etalon 14/14) sunt ale lui Code. Documentele v1.7, comise de Code fără să i se ceară (`7b57fe5`), sunt cele scrise de mine, neschimbate; planul S36 a fost lăsat, corect, pentru cuvântul lui Ionuț.
43. **Planul S35** (`docs/verificari/S35-plan.md`, commitul `d8dac2d`) — **verificat și aprobat.** Hotărârile la cele opt lucruri lăsate de plan:
   1. **Acordul lui Ionuț pentru copii — dat** (24.12.2026, ora 23:12): folderul `D:\ROOFDATA-COPII\` și sarcina programată zilnică de la 07:30, cum sunt descrise la punctul 9 al planului. De spus limpede și în raport: sarcina merge doar cât e cineva intrat în contul Windows; după o repornire a calculatorului din birou, tragerile se opresc până intră cineva în cont — pagina „Server și copii” arată când a fost trasă ultima copie.
   2. **„Oprirea 0” se face acum**, ca a doua completare, verificată de Claude chat înainte de „Boot” (punctul 44).
   3. **Cele trei PDF-uri**: oferta, oferta detaliată, tabelul de facturare — aprobat.
   4. **Capturile paginii „Server și copii”** le face Ionuț (una de pe ecran lat, una de pe telefon), la oprirea 3, și le trimite în sesiunea lui Code, care le pune în `docs/verificari/S35-capturi/`. Un cont Admin general de probă doar pentru capturi nu se face.
   5. **Revenirea singură a instalării, dovedită cu o versiune stricată cu bună știință** — da, la S35, oprirea 3, înaintea pornirii celor 48 de ore. Versiunea stricată nu se face pe `main`: un commit pe o ramură de probă, fără migrări, care doar nu pornește; se trimite după numele commitului, se vede revenirea, apoi ramura se șterge și nu se împinge. Raportul arată ce a rămas pe server în urma ei (punctul 44, b).
   6. **Parola de început**: fișier trimis prin aplicație, necitit de Code — aprobat. Dacă nu ajunge așa, Ionuț îl deschide pe calculatorul din birou, prin Remote Desktop. Nu se afișează în sesiune.
   7. **Între opriri**: oprirea 1 se leagă de oprirea 2 dacă iese fără nicio abatere (raportul ei se scrie și se comite oricum). După oprirea 2 și după oprirea 3, oprire și verificare: acolo se hotărăște dacă softul a trecut testele.
   8. **Planul S36** se scrie acum (punctul 45).

   Două precizări la plan: măsurătoarea B se face la rând, cu serverul liniștit — după copii și după restaurarea de probă, cum arată tabelul pașilor —, fără să aștepte orele 10–17; ora se notează. Dacă o cifră cade între praguri, a doua rulare se face la altă oră, cum spune planul.
44. **A doua completare, înaintea „Boot”** — tot fără server, cu testele întâi; commit separat, verificat de Claude chat:
   - **cele cinci unelte din „oprirea 0” a planului S35**: versiunile imaginilor în `stare.sh`, capturile, `pdf-perechi`, `liste-ordonate`, `programeaza-tragerea` (scris și testat; se rulează abia la oprirea 3);
   - **(a) operațiile de pe server nu depind de legătură.** Azi un script pornit de la birou scrie direct în legătura SSH: dacă ea cade la mijloc, scriptul moare la următorul rând scris — în mijlocul unei instalări, al unei restaurări sau al unei puneri deoparte —, întoarcerea de la eșec nu mai apucă să se termine, iar ce spunea scriptul se pierde. Cerința: o operație care schimbă starea serverului (`pregateste-sistemul`, `instaleaza-versiunea`, `copie`, `restaureaza` cu toate felurile ei, `date-de-proba` și, la S36, mutarea) merge până la capătul ei — sau până la oprirea ei curată — și fără legătură; ce a scris rămâne într-un jurnal al operației, pe server, împreună cu felul în care s-a încheiat; o comandă arată ultimul jurnal. Cum anume, propune Code (de pildă: ieșirea se scrie în jurnal, iar legătura doar îl urmărește). Test: cu ieșirea închisă la mijloc, operația se încheie, iar jurnalul e întreg;
   - **(b) versiunea care n-a pornit nu rămâne pe disc.** Folderul, imaginea și arhiva unei versiuni la care instalarea a revenit nu ajung pe lista versiunilor instalate, deci curățarea de azi nu le șterge niciodată. Le șterge curățarea de la următoarea instalare reușită sau revenirea însăși — la alegerea lui Code, spusă în raport;
   - **(c) copia de noapte dinaintea primei instalări** nu lasă rând „esuata” (pagina „Server și copii” ar porni cu un rând roșu): fără nicio versiune instalată, copia spune că nu are încă ce copia și iese curat;
   - **(d) `proba-b.sh`** notează și vârful ținut de sistem pentru containerul aplicației (`memory.peak`), dacă există: citirea din două în două secunde poate sări peste vârful unui PDF.
45. **Planul S36** — `docs/verificari/S36-plan.md`, cu cele 8 lucruri din capitolul 8.7 și, în plus: scripturile mutării țin de la început regula de la punctul 44 (a); oprirea citirii procesorului și rezumatul celor 48 de ore (pasul lăsat de planul S35); ce se întâmplă cu contul de probă al lui Ionuț și cu parola pusă de el (dispar din aplicație odată cu datele de probă, puse deoparte). Doar planul: niciun script al mutării și nimic din BUG-39 până nu îl verifică Claude chat.
46. **Ordinea de acum:** a doua completare și planul S36 (Code, fără server) → verificarea lor → „Boot” → S35 (opririle 1 și 2 legate, apoi 3) → S36.

**După a doua completare și planurile S35 și S36 (25.12.2026, noaptea):**

47. **A doua completare e verificată și primită** (commiturile `168196f` și `f5fa28b`; toate commiturile sunt pe GitHub — `origin/main` = `f5fa28b`, 25.12.2026, ora 01:24). Verificat pe disc de Claude chat: `ca_operatie` și `urmareste_jurnalul` din `pe-server/comun.sh`, citite rând cu rând (operația repornită desprinsă de legătură, cu jurnal doar al lui root; cel care a pornit-o doar urmărește jurnalul și iese cu codul ei); `date-de-proba.sh` (parola de început, arătată în afara jurnalului, o singură dată); `intretinere.sh` (`ultima-operatie`, `operatii`); curățarea versiunii care n-a pornit, în `instaleaza-versiunea.sh`; `copie.sh` fără nicio versiune instalată; `memory.peak` în `proba-b.sh`; versiunile imaginilor în `stare.sh`; `liste-ordonate.sh`, `perechi.sh`, `programeaza-tragerea.sh` (sarcina e cea încuviințată: zilnic, 07:30, sub contul celui intrat, fără parolă ținută de Windows; nerulată), `instanta-de-proba.mjs` (schemă cu „test” în nume, portul 4010, refuză ce există, șterge doar ce a făcut); grupele celor 31 de teste din `adm-s34f`; raportul suitei din arhivă pe `168196f` (893 = 783 + 110; 110 = 83 + 2 + 25, toate teste ale depozitului); JURNAL; `/api/sanatate` al instanței de lucru, citit din browser la 01:41. Testele nu le pot rula eu: cifrele (66 de fișiere și 893 de teste pe server, etalon 14/14; ecranul, nerulat acum, 346) sunt ale lui Code. **Găsit la citire:** nimic nu oprește două operații să meargă deodată — de pildă aceeași comandă dată a doua oară după o legătură căzută (punctul 50 b).
48. **Planul S35, adus la hotărâri — aprobat.** Singurul lucru nou: **da**, regula 44 (a) se dovedește pe server închizând cu bună știință legătura în timpul instalării versiunii stricate (planul, punctul 13). **Ordonarea:** Code a găsit că baza de la birou ordonează după regulile Windows-ului pentru engleză (`English_United States.1252`). Aceste reguli nu există pe Linux; `und` rămâne alegerea pentru S35, iar listele comparate arată diferențele. Ce se face cu ele hotărăște Ionuț, pe exemple (a cerut „alfabetul ca la birou”); de aceea ordonarea devine o setare a serverului (punctul 50 c).
49. **Planul S36** (`docs/verificari/S36-plan.md`, commitul `f5fa28b`) — **verificat și aprobat.** Hotărârile la cele zece lucruri lăsate de plan:
   1. **Locul fișierelor, scris în bază ca pe Windows — varianta A**: softul citește ambele scrieri; datele nu se rescriu. E **BUG-41** (`CERERI-BUG-S25.md` v2.32). Zona înghețată se deschide doar pentru cele cinci locuri de citire, cu acordul lui Ionuț, dat în mesajul către Code. Ajutorul refuză un loc care ar ieși din folderul de date (`..`, cale absolută). Testul întâi; commit separat.
   2. **BUG-39**: nume unic — un fișier scris nu mai e rescris niciodată; aceeași regulă și la aviz, nota de retur și formularul Bilka, cu același acord.
   3. **Exportul repetiției de pe server vine de la birou** (date de probă scrise pe Windows) — aprobat.
   4. **Exportul datelor reale**: Ionuț îl face ca la pasul 0 — fișierul ajunge în Descărcări — și îi scrie lui Code numele lui. Code îl copiază în `D:\ROOFDATA-COPII\mutare\` (singurul fișier pe care îl atinge în Descărcări, cu acordul lui Ionuț); scriptul primește doar fișiere din acel folder. Copia din folderul de copii rămâne până la prima copie trasă a datelor reale; apoi hotărăște Ionuț dacă o șterge sau o păstrează.
   5. **„Gol” devenit „necompletat”**: nu se hotărăște pe datele de probă. Întâi repetiția cu datele reale, la birou (punctul 50 a): raportul ei numește coloanele și numărul de rânduri, iar îngăduința o dă — sau nu — Claude chat, pe acel raport, înaintea zilei mutării. În ziua mutării, orice altă diferență oprește mutarea.
   6. **Înghețarea**: instanța de lucru de la birou o oprește Code, la cuvântul „Merge” al lui Ionuț, și arată că 4000 și 5173 nu mai răspund.
   7. Ajunge `pornire.cmd` cu semnul de înghețare — aprobat; softul nu se schimbă pentru asta.
   8. **Restaurarea adevărată a unei copii, în repetiție** (R7) — aprobat.
   9. Datele de probă puse deoparte rămân pe server până hotărăște Ionuț — aprobat.
   10. Mutarea nu așteaptă cele 48 de ore — confirmat.
50. **În plus, la oprirea 0 a lui S36** (în depozit, fără server; testele întâi):
   - **(a) repetiția cu datele reale, la birou.** Un export complet al datelor reale nu a fost restaurat niciodată, nicăieri: dacă ceva nu merge, trebuie aflat înaintea zilei mutării. Un export făcut de Ionuț — cel din 24.12.2026, `export-2026-12-24.zip` din Descărcări, cu acordul lui; altfel unul proaspăt — se restaurează pe calculatorul din birou, într-o schemă de test făcută pentru asta, cu folderul ei de date; dovada bazei de lucru (doar citire) se compară cu dovada schemei restaurate. Raportul, `docs/verificari/S36-proba-cu-datele-reale.md`, poartă doar numărători, sume și nume de coloane: tot ce diferă („gol” / „necompletat”, propunerile de import, ce s-a schimbat în bază de la export încoace), fișierele numite în bază care nu se găsesc, cât a ținut restaurarea. La sfârșit schema și folderul repetiției se șterg, iar raportul o arată. Datele nu pleacă de pe calculator și nu ajung în git, în JURNAL sau în sesiune;
   - **(b) o singură operație odată**: `ca_operatie` refuză cât altă operație e în lucru și spune cum se urmărește aceea (`intretinere ultima-operatie`); copia de noapte poate aștepta puțin înainte de a lăsa rând „esuata”. Test;
   - **(c) ordonarea bazei e o setare a serverului** (implicit `und`), scrisă explicit la facerea oricărei baze goale — prima instalare, `--pune-deoparte`, restaurarea de probă —, ca ordonarea bazei în care intră datele reale să poată fi hotărâtă după listele de la S35, fără reinstalarea serverului;
   - **(d) propunerile de import neconfirmate**: numărul lor se arată înaintea mutării (pasul 1 al zilei), fiindcă după mutare nu mai pot fi confirmate.
51. **Ordinea de acum** — schimbată față de punctul 46, ca testele de pe server să ruleze pe versiunea care va purta datele reale: **S36, oprirea 0** (BUG-39, BUG-41, scripturile mutării, punctul 50), fără server → verificarea ei → „Boot” → **S35** → **S36, opririle 1–3** (repetiția pe server, ziua mutării, după „Merge”).

**După oprirea 0 a lui S36 (25.12.2026, dimineața):**

52. **Oprirea 0 a lui S36 e verificată și primită** (commiturile `0dcd49f` … `60a7321`; `origin/main` e încă la `f5fa28b` — nouă commituri de pus pe GitHub). Verificat pe disc de Claude chat:
   - **softul**: în `server/src` s-au schimbat doar cele opt fișiere ale lui BUG-39 și BUG-41; `mot/` și `adm/restaurare.ts`, neatinse. `lib/fisiereDate.ts`, citit întreg: `scrieFisierNou` scrie „doar dacă nu există” și dă numelui luat un adaos (`-2`, `-3`…); `caleInDate` desface locul și după „\”, și după „/”, refuză locul gol, `.`, `..`, calea absolută și litera de disc și verifică la sfârșit că rezultatul rămâne în folderul de date. Cele patru locuri de scriere (PDF-urile ofertei, avizul, nota de retur, formularul Bilka — numele arătat omului rămâne același, cel de pe disc poartă ora) și cele cinci de citire trec prin ele; `middleware/erori.ts` întoarce 404 („Fișierul nu există”) pentru un loc refuzat;
   - **ce alte locuri ține baza**: siglele și șabloanele Bilka sunt scrise de soft cu „/” (`sigle/…`, `sabloane-bilka/…`) și se citesc la fel pe amândouă sistemele. Locul fișierelor brute de import e ținut doar ca text, în `import_propunere.fisiere` și `lista_pret.fisiere` — calea întreagă de pe calculatorul din birou; **nimic din soft nu îl citește**, deci după mutare rămâne cum a fost scris, iar fișierele înseși sunt în folderul de date. De știut, nu de îndreptat;
   - **testele**, citite: `ofe-s36a` (8), `ofe-s36b` (8 — ajutorul încercat și cu regulile de cale ale Linuxului, și cu ale Windowsului; cele cinci locuri, fiecare cu locul scris în ambele feluri și cu un loc care urcă spre `.env`; căutarea în soft a oricărei lipiri directe rămase), `adm-s36a` (43, titlurile și testul mutării care nu iese);
   - **scripturile mutării**, citite: `dovada.mjs` (întreg — o singură tranzacție „doar citire” pe o fotografie a bazei; sumele le calculează PostgreSQL; lista tabelelor e citită din bază; în dovadă nu ajunge niciun conținut), `proba-de-restaurare.mjs`, `export-de-proba.ts`, `trimite-exportul.sh`, `muta-datele.sh`, `intoarcerea.sh`, `ingheata.sh` cu `pornire.cmd`, `trimite-versiunea.sh` (regula `origin/main`), `pe-server/comun.sh` (o singură operație odată; ordonarea ca setare), `stare.sh`, `pe-server.sh`;
   - raportul repetiției cu datele reale, JURNAL, statusurile puse de Code în PLAN și în CERERI-BUG (doar coloana Status); în `server/` nu a rămas niciun `.zip` și niciun folder al repetiției după fișierul de 14 GB; `/api/sanatate` al instanței de lucru, citit din browser la 09:35.

   Testele nu le pot rula eu: cifrele (69 de fișiere și 952 de teste pe server, etalon 14/14; ecranul 346; suita din arhivă pe `f28d120` — 820 trecute, 0 căzute, 132 sărite) sunt ale lui Code. Spațiul liber de pe discul calculatorului din birou nu îl pot citi: îl spune Code în raportul următor. **BUG-39 și BUG-41 sunt închise la birou**; pe Linux se văd la S35 și la repetiția de pe server.
53. **Hotărârile de după repetiția cu datele reale** (`docs/verificari/S36-proba-cu-datele-reale.md`, capitolul 7). Restaurarea a reușit fără pierderi. Hotărârile la cele trei cauze care ar opri verificarea (1–3) și ce se adaugă (4–5):
   1. **Rândurile de jurnal ale exporturilor.** Softul scrie rândul de jurnal al unui export după ce exportul și-a citit datele: rândul nu e niciodată în export. Dovada de la birou lasă deoparte rândurile din `jurnal_intrare` cu entitatea „Export” scrise la sau după clipa exportului trimis (rândul „Data” din exportul însuși). Nu intră în numărători și în sume — nici la întrebarea „exportul mai e la zi?” —, dar sunt **numite și numărate**: în ieșire, în dovadă și în raportul mutării. Orice alt rând scris după export oprește mutarea, ca până acum. Exportul de probă (`export-de-proba.ts`) lasă același rând de jurnal ca butonul din ecran, ca repetiția de pe server să treacă prin aceeași regulă. Cu teste.
   2. **BUG-42 — restaurarea păstrează „data ultimei modificări”.** La rândurile legate de alt rând din același tabel (contul, de administratorul lui; oferta, de oferta din care vine), restaurarea face o a doua scriere, care pune `updatedAt` la clipa restaurării (`server/src/modules/adm/restaurare.ts`). A doua scriere va purta `updatedAt` din export. Testul întâi, văzut roșu; commit separat. **Fără îngăduință pentru `updatedAt`**: după îndreptare, `oferta` și `utilizator` ies întocmai.
   3. **„Gol” devenit „necompletat” — îngăduința e dată, pe coloane numite.** Azi: `comanda.clientLocalitate` (1 rând). Verificat în cod: softul citește acolo golul și lipsa la fel (`localitateaComenzii`, fișa șoferului, vânzările, căutarea), iar „necompletat” e scrierea obișnuită a coloanei. Scripturile primesc îngăduința ca listă de coloane (`tabel.coloană`), nu ca „da” general; un „gol” devenit „necompletat” în orice altă coloană oprește mutarea, iar pentru acea coloană hotărăște Claude chat, după ce se uită cum o citește softul. Cauza se îndreaptă după mutare, fără grabă: **BUG-43**.
   4. **Proba de la birou, cu exportul zilei, înainte de a trimite ceva.** În ziua mutării, imediat după ce Code a copiat exportul, acesta e restaurat de probă pe calculatorul din birou — ca la repetiția cu datele reale: schemă de test făcută pentru asta, baza de lucru doar citită, totul șters la sfârșit — și comparat cu dovada bazei de lucru, cu aceeași regulă ca pe server (rândurile de jurnal ale exporturilor lăsate deoparte; îngăduința doar pe coloanele numite). Trece → **aceeași dovadă** a bazei de lucru pleacă pe server, odată cu exportul: o singură citire a bazei, nu două. Nu trece → mutarea se oprește acolo, cu serverul neatins, iar raportul spune tabelul, coloana și numărul de rânduri. Cum se leagă de `trimite-exportul` (pas al lui sau pas dinaintea lui) propune Code. Fără această probă, o schimbare de conținut de după export — una care nu schimbă numărul de rânduri — s-ar vedea abia pe server, după trimitere.
   5. **Repetiția cu datele reale se face din nou la birou, după completări** — cu aceeași comandă care va rula în ziua mutării (53.4), cu exportul din 24.12.2026 sau cu unul proaspăt făcut de Ionuț. Rezultatul așteptat: rândurile de jurnal ale exporturilor, lăsate deoparte și numărate; singura diferență — `comanda.clientLocalitate`, îngăduită; restul, întocmai. Ce s-a scris în bază după export se arată ca atare. Orice altceva se raportează; nimic nu se îndreaptă fără hotărâre.
54. **Completări la scripturile mutării și la soft, găsite la verificare** (testele întâi):
   1. **Aplicația pornită care nu răspunde.** În `muta-datele.sh`, dacă verificarea a trecut, aplicația a fost pornită și nu răspunde la `/api/sanatate` în termen, curățenia de la ieșire încearcă azi să șteargă baza cu aplicația legată la ea și spune „aplicația nu a fost pornită”. Cerința: întâi se oprește aplicația, apoi se golește ce s-a restaurat; mesajul spune ce s-a întâmplat (pornită, n-a răspuns, oprită); semnul „date reale” nu se scrie. Un singur fel de eșec: serverul gol și oprit.
   2. **Un export rămas pe server** după o mutare întreruptă (serverul repornit sau scriptul oprit la mijloc) poartă parolele criptate ale conturilor: `stare.sh` spune dacă în folderul mutării a rămas vreun export (câte și de când, fără nume), iar `README` spune cum se scoate.
   3. **După înghețare, încă o dovadă a bazei de la birou.** Între dovada trimisă și cuvântul „Merge”, softul de la birou încă merge; ce s-ar scrie în el atunci ar rămâne doar la birou, fără niciun semn. De aceea dovada trimisă se păstrează și la birou, în folderul mutării (poartă doar numărători și sume), iar la oprirea 3, imediat după înghețare, dovada se scoate din nou — cu același export și aceeași regulă — și se compară cu cea păstrată. La fel → se scrie în JURNAL. Altfel → tabelele și numărul de rânduri scrise între timp ajung la Ionuț, care hotărăște (se trec de mână pe server); un curs nou luat singur de soft se spune, dar nu cere nimic. Baza de lucru e doar citită.
   4. **BUG-44 — softul își rescrie singur cursul.** După ora 13:00, cât timp în tabel nu e un curs cu data zilei, softul încearcă preluarea la fiecare 10 minute și la calculele care cer cursul zilei (`server/src/modules/curs/serviciu.ts`, `regula.ts`). În zilele fără curs nou — sâmbăta, duminica, sărbătorile — sursa oficială dă tot ultimul curs publicat, iar softul îl scrie din nou peste rândul existent și îi schimbă „preluat la”, la fiecare încercare. Valoarea nu se schimbă și în ecran nu se vede nimic, dar **baza se schimbă singură, fără ca cineva să lucreze**: două dovezi luate la câteva minute una de alta nu mai ies la fel. Repetiția cu datele reale a rulat noaptea, când softul nu încearcă preluarea: nu avea cum să-l arate. Cerința: un curs deja ținut, cu aceeași valoare, nu se rescrie. De confirmat întâi de Code printr-un test cu un preluator fals, fără nicio scriere în baza de lucru; commit separat. `mot/` nu se atinge.
   5. **Pasul lui Ionuț din ziua mutării**: exportul se face o singură dată, iar după descărcare nimeni nu mai face nimic în softul de la birou — nici măcar o intrare în cont (lasă un rând în jurnalul autentificărilor) — până la „Merge”. Dacă între export și dovadă softul a luat singur cursul zilei (un rând nou, într-o zi lucrătoare, în jurul orei 13:00), scriptul o spune limpede și se face un export nou: două minute.
55. **Ordinea de acum** (înlocuiește punctul 51 de aici încolo): oprirea 0, primită → **„Boot” și S35, acum**, pe softul verificat (`60a7321`): opririle 1 și 2 legate, apoi verificare → oprirea 3 a lui S35 și, în aceeași sesiune, după raportul ei, **completările de la punctele 53 și 54** (în depozit, fără server), cu repetiția de la 53.5 → verificarea amândurora → **S36, oprirea 1**: versiunea cu completările ajunge pe server, **suita și etaloanele se rulează din nou pe server, pe ea** (rostul punctului 51: testele de pe server au rulat pe versiunea care poartă datele reale), apoi repetiția → ziua mutării → după „Merge”. Completările nu ating nimic din ce încearcă S35 — instalarea, copiile, proba —, de aceea serverul nu le mai așteaptă. **Înlocuit în aceeași zi de punctul 56.**

**La cererea lui Ionuț (25.12.2026, la prânz):**

56. **Un singur drum până la mutare.** Ionuț: „Tot Code cu multe opriri? Nu merge să le bagi să se facă cu mai puține opriri?” Merge: până la mutare, pe server sunt doar date de probă — o greșeală costă timp de lucru al lui Code, nu date și nu muncă a lui Ionuț. Punctul acesta înlocuiește punctul 55 și, până la mutare, regula „mă opresc și aștept verificarea” (capitolul 5, planurile S35 și S36, punctele 43.7, 48 și 49).
   1. **Ordinea, într-o singură sesiune a lui Code:** S35 întreg — opririle 1, 2 și 3 —, pe softul verificat (`60a7321`) → completările de la punctele 53 și 54, în depozit, cu repetiția cu datele reale făcută din nou (53.5) → S36, oprirea 1: versiunea cu completările trimisă pe server (cu copia dinaintea actualizării), suita și etaloanele rulate din nou pe server, repetiția R1–R7 cu întoarcerea la birou. Raportul fiecărei opriri se scrie și se comite la locul lui, ca până acum, ca drumul să poată fi reluat de oriunde s-ar opri. Push după fiecare raport, la cuvântul lui Ionuț dat în mesajul de pornire.
   2. **Ce nu oprește drumul:** un script îndreptat după regulă — în depozit, cu testul întâi unde se poate, comis, trimis cu `--doar-uneltele`, pasul rulat din nou, trecut în raport —, prima dată; o cifră a probei care nu trece sau cade între praguri (se scrie lângă prag; a doua rulare a lui B, „la altă oră”, se face mai târziu pe același drum); repornirea cerută de sistem; diferențele din listele ordonate; ce arată repetiția cu datele reale (se raportează, nu se îndreaptă); o cădere din suita de pe server — se explică în raport, testul rămâne neschimbat. Unde punctele 53 și 54 lasă alegerea lui Code, alege varianta mai simplă și o scrie în raport.
   3. **Ce oprește drumul, pe loc:** tot ce e în tabelul „mă opresc pe loc” din planul S35 (amprenta, cheia refuzată, orice ar cere o parolă, `date-de-proba` picat după ce a început să scrie, un pas care ar șterge sau ar suprascrie date, intrarea cu cheia pierdută după schimbarea SSH); același pas picat a doua oară după o îndreptare; un pas al planului care nu mai poate fi făcut; o îndreptare care ar cere o schimbare în soft alta decât BUG-42 și BUG-44, o migrare, un etalon sau așteptarea unui test schimbate; orice ar atinge baza de lucru altfel decât citind-o sau ar scoate date reale de pe calculator; orice cere o hotărâre pe care fișa nu o dă. La oprire: raportul a ce s-a făcut până acolo, commit și întrebarea — o singură dată, limpede.
   4. **Ionuț, o singură dată, la sfârșit.** Fișierul cu parola de început i se trimite când sunt gata datele de probă, necitit de Code; în cont intră abia când îl cheamă Code, după R7: intră, își pune parola lui, cele zece minute de pe telefon (D), cele două capturi „Server și copii”. R8 se topește în această intrare: că serverul e cum era o arată dovada de la R7. Drumul lui Code nu așteaptă după Ionuț — dacă nu e de găsit, rapoartele se închid cu „așteaptă intrarea lui Ionuț”, iar rezultatul ei se adaugă când vine. Până atunci Ionuț nu intră în cont: între R3 și R7 serverul poartă alte date de probă, iar contul lui nu există acolo.
   5. **O singură verificare a lui Claude chat, la sfârșit, înaintea mutării** — tot: rapoartele S35, codul completărilor, repetiția cu datele reale, repetiția de pe server, listele ordonate (cu exemplele pentru hotărârea lui Ionuț asupra alfabetului). Până nu e făcută, nimic din datele reale nu pleacă de pe calculator. Ce găsește se îndreaptă înaintea zilei mutării.
   6. **Ziua mutării** rămâne cum e scrisă la 8.4. Raportul mutării îl citește Claude chat înainte de „Merge”, cât Ionuț se uită pe server: e singura clipă de la care o greșeală ar costa muncă făcută pe server. Ce vine după „Merge” — înghețarea, prima copie, dovada de după înghețare — se verifică după, fără să țină pe nimeni în loc.
   7. **Ce se dă la schimb, spus cinstit:** o greșeală de la început se vede abia la sfârșit, deci o parte din lucru s-ar putea reface — timp al lui Code, nu date. Dacă drumul se oprește la mijloc, se reia de acolo, cu alt mesaj. Verificarea de la sfârșit e una, dar mare.
   8. **De la mutare încolo**, pentru sesiunile obișnuite: o singură oprire, la sfârșit, cu verificarea făcută înainte ca versiunea să ajungă pe server; opriri la mijloc doar unde o greșeală ar atinge datele reale sau ar cere muncă refăcută de Ionuț.

**După oprirea de la pasul 4 al opririi 2 din S35 (25.12.2026, 15:17):**

57. **Drumul merge mai departe; regula opririi, precizată.** Raportul de oprire (`docs/verificari/S35-aplicatia.md`, commitul `4508c92`), verificat pe disc de Claude chat: în `server/src` nu s-a schimbat nimic; îndreptările sunt în `instalare/Dockerfile`, în două scripturi de pe server, în `README` și în testele instalării. Drepturile de scriere mai largi sunt doar în ținta de teste a imaginii: imaginea de producție rămâne cu folderele ale lui root și cu `/date` singurul loc în care programul poate scrie. Cele două căderi ale suitei au venit înaintea primului test — nu spun nimic despre soft.
   1. `8e4ee0a` se trimite pe server, iar drumul de la punctul 56 se reia de la pasul 4 al opririi 2.
   2. **Punctul 56.3 se citește așa:** oprește drumul **aceeași cauză** întoarsă după îndreptarea ei, nu același pas picat din altă cauză. O îndreptare făcută doar ca să se vadă cauza (ca `7b2c3f7`) nu se numără. Cauzele care țin de mediu — imaginea, pachetele sistemului, drepturile, căile, scripturile din `instalare/` — se îndreaptă una câte una, fiecare după regulă (testul întâi unde se poate, commit, trecută în raport), fără oprire, cât timp nu ating softul, așteptările testelor, etaloanele, migrările sau datele. Plafon: cinci îndreptări la același pas; la a șasea, oprire.
   3. Nimic din imaginea de producție nu se slăbește ca să treacă un test sau un pas: ce are nevoie de drepturi mai largi le primește doar în ținta de teste. Restul punctului 56.3 rămâne cum e scris.
   4. Versiunile a căror imagine nu s-a construit (`dad8762`, `7b2c3f7` — cod despachetat, nicio dată): scriptul le va ține minte ca „nepornite” și le va curăța la următoarea instalare reușită; îndreptarea se face la completări, cum propune Code. Pentru cele două de acum, acordul lui Ionuț e dat în mesajul de reluare.
   5. Push-ul a fost refuzat lui Code de sistemul de permisiuni: rămâne al lui Ionuț. E nevoie de el cel târziu înaintea zilei mutării (regula `origin/main`).

## 11. Istoric

- v1.0 — 23.12.2026: prima versiune, după hotărârea lui Ionuț pentru ROMARG.
- v1.1 — 24.12.2026: planul S34 verificat și aprobat (capitolul 10, 17 puncte); îndreptări la P2, P5, M1, M2, `date-de-proba`, criptare, semnul de la locul 2.
- v1.2 — 24.12.2026: ordonarea bazei de pe server, ca la birou (hotărârea lui Ionuț) — hotărârea 9 și punctul 1 din capitolul 10; dovada prin liste comparate, la S35.
- v1.3 — 24.12.2026: oprirea 1 din S34 verificată și primită (capitolul 10, punctele 18–22): `/api/sanatate` scos de sub sesiune; ARH §9; ce se ține minte la oprirea 3; `pune-cheia`. Capitolul 5: datele serverului (există din 24.12.2026, oprit până la S35).
- v1.4 — 24.12.2026: cheia lui Code pusă din panoul furnizorului, serverul reinstalat cu ea, prima legătură făcută, `app` pus — capitolul 5; capitolul 10, punctul 23 (imaginea „Minimal”, fusul, reinstalarea).
- v1.5 — 24.12.2026: oprirea 2 din S34 verificată și primită (capitolul 10, punctele 24–32): fișierele de stare, datele și parolele de probă, sesiunile și schema (BUG-40), numele bazei dintr-un test, BUG-39, pragurile recitite, ce lasă rularea în urmă.
- v1.6 — 24.12.2026: oprirea 3 din S34 verificată și primită (capitolul 10, punctele 33–38): `--pune-deoparte` (ordinea, totul sau nimic, teste), testele care cer fișiere din afara imaginii și suita rulată din arhivă, completări la probă (memoria la B, internetul biroului la C, repornirea cerută de sistem), ce trebuie să spună planul S35, BUG-39 hotărât. Capitolele 5, 6 și 7 trimit la ele.
- v1.7 — 24.12.2026: hotărârea lui Ionuț despre ordine — softul lucrează de pe server, cu datele reale, imediat după teste. Capitolul 8 rescris (S36: ce trebuie înaintea mutării, ce se mută, scripturile și verificarea, ziua mutării, întoarcerea la birou, ce urmează, planul S36); capitolele 1, 3, 5 și 9 îndreptate; capitolul 10, punctele 39–41 (planul S35 fără așteptarea celor 48 de ore; planul S36; BUG-39 scadent).
- v1.8 — 25.12.2026: completarea opririi 3 verificată și primită (punctul 42); planul S35 verificat și aprobat, cu cele opt hotărâri (punctul 43) — între ele, acordul lui Ionuț pentru folderul de copii și pentru sarcina zilnică; a doua completare înaintea „Boot” (punctul 44: cele cinci unelte ale planului, operațiile care nu depind de legătură, versiunea care n-a pornit, copia dinaintea primei instalări, `memory.peak`); planul S36 se scrie acum (punctul 45); ordinea (punctul 46).
- v1.9 — 25.12.2026: a doua completare verificată și primită (punctul 47); planul S35 aprobat, cu dovada regulii 44 (a) pe server și cu ordonarea de la birou găsită de Code (punctul 48); planul S36 verificat și aprobat, cu cele zece hotărâri (punctul 49) — BUG-41, BUG-39 cu nume unic, exportul din Descărcări, înghețarea; în plus: repetiția cu datele reale la birou, o singură operație odată, ordonarea ca setare, propunerile de import (punctul 50); ordinea: oprirea 0 a lui S36 înaintea lui S35 (punctul 51). Capitolul 8 atins la 8.1, 8.3 și 8.4.
- v1.10 — 25.12.2026: oprirea 0 a lui S36 verificată și primită (punctul 52); hotărârile de după repetiția cu datele reale (punctul 53: rândurile de jurnal ale exporturilor, BUG-42, îngăduința pe coloane numite, proba de la birou cu exportul zilei, repetiția făcută din nou); completările găsite la verificare (punctul 54: aplicația pornită care nu răspunde, exportul rămas pe server, dovada de după înghețare, BUG-44, pasul lui Ionuț); ordinea — „Boot” și S35 acum, completările odată cu oprirea 3 a lui S35 (punctul 55). Capitolul 8 atins la 8.1, 8.3 și 8.4; capitolul 9, la punctul 4.
- v1.11 — 25.12.2026: la cererea lui Ionuț, un singur drum până la mutare (punctul 56, care înlocuiește punctul 55): S35 întreg, completările și oprirea 1 a lui S36, legate; ce oprește drumul și ce nu; Ionuț chemat o singură dată, la sfârșit (R8 topit în acea intrare); o singură verificare a lui Claude chat înaintea mutării; regula pentru sesiunile de după mutare.
- v1.12 — 25.12.2026: după oprirea de la suita de pe server (S35, oprirea 2, pasul 4), drumul merge mai departe; punctul 56.3 precizat — oprește aceeași cauză întoarsă, nu același pas; cauzele de mediu se îndreaptă una câte una, cel mult cinci la un pas; imaginea de producție nu se slăbește; versiunile neconstruite; push-ul (punctul 57).
