# S34 — planul lui Code: pregătirea pentru server, în depozit (F0)

24 decembrie 2026 · Scris de Claude Code, după `docs/FISA-SERVER.md` v1.0 (întreagă), `docs/ANALIZA-FURNIZOR-SERVER.md` v1.1 (capitolele 5 și 6) și `docs/PREGATIRE-FAZA-3.md` v2.5. **Doar plan — niciun rând de cod, nimic instalat, instanța de lucru neatinsă.** De verificat de Claude chat înainte de construcție.

## Pe scurt

- **Trei opriri**, ca în fișă: (1) modul de producție al aplicației; (2) măsurătoarea probei și pagina „Server și copii”; (3) fișierele serverului.
- **Nicio migrare.** `mot/` neatins. Fără `NODE_ENV=production`, softul de la birou se poartă ca azi.
- **Nu schimb nicio hotărâre din capitolul 2 al fișei.** Am trei precizări și cinci lucruri de hotărât (la sfârșit).
- **Două constatări care contează:**
  - Baza de la birou **nu** ordonează românește: are ordonarea Windows-ului englezesc. Cu ordonarea românească hotărâtă pentru server, literele ă, â, î, ș, ț se așază altfel decât la birou (punctul 5).
  - Pe calculatorul din birou **nu există Docker**. Imaginea și compunerea nu pot fi încercate înainte de server. În schimb, modul de producție poate fi pornit și măsurat la birou și fără Docker, pe baza de test (oprirea 2).

## Ce rămâne neschimbat în modul de lucru de acum

- `pornire.cmd`, porturile 4000 și 5173, proxy-ul Vite, cookie-ul de azi (fără `Secure`), CORS pe `FRONTEND_ORIGIN`, `trust proxy` pe loopback: toate rămân. Comutatorul e doar `NODE_ENV=production`, pe care instanța de la birou nu îl are.
- Testele de la P1 fixează întâi ziua de azi; abia apoi vine codul de producție.
- **Două lucruri ajung totuși și în instanța de lucru**, pentru că ea preia singură codul salvat:
  - `/api/sanatate` primește în plus câmpul `versiune` (la birou: „dezvoltare”) și întreabă baza. `status: "ok"` rămâne. Nimic din depozit nu citește azi această adresă (am căutat).
  - oprirea curată (P7), cerută de fișă și pentru modul de lucru.
- Fișierele citite la pornire (`app.ts`, `env.ts`, `index.ts`, `accounts/session.ts`) le schimb în pași care lasă de fiecare dată un program întreg. După fiecare salvare a lor întreb `/api/sanatate` al instanței de lucru (doar citire); la o eroare, revin pe loc la commitul bun.
- Baza de lucru: nu se scrie nimic în ea. Rularea de referință, datele de probă și capturile se fac pe instanța de test (4010 / 5175, baza de test), pornită și oprită de mine.
- Nimic instalat pe calculator. În afara proiectului lucrez doar în folderul `.ssh` (cheia, făcută azi).

## Oprirea 1 — modul de producție al aplicației

**Fișiere atinse** (toate în `server/`, niciunul în `mot/`):

| Fișier | Ce se schimbă |
|---|---|
| `src/env.ts` | setările noi: `productie`, calea interfeței (`WEB_DIST`), folderul de stare (`STARE_DIR`, folosit la oprirea 2) |
| `src/setariProductie.ts` (nou) | verificarea setărilor la pornire (P5), ca funcție simplă, testabilă |
| `src/versiune.ts` (nou) | citește versiunea scrisă la împachetare (P6) |
| `src/interfata.ts` (nou) | servirea interfeței din `web/dist` (P2) |
| `src/oprire.ts` (nou) | oprirea curată (P7) |
| `src/app.ts` | leagă cele de mai sus; CORS doar în afara producției; `trust proxy` 1 în producție; `/api/sanatate` |
| `src/index.ts` | pornirea refuzată; semnalele de oprire |
| `src/modules/accounts/session.ts` | cookie `Secure` în producție |
| `src/middleware/erori.ts` | rândul din jurnal la o eroare neașteptată, în producție (P9) |
| `src/modules/adm/routes.ts` | numele fișierului de export — data în ora României (P8) |
| `.env.example` | setările noi, comentate |
| rădăcina depozitului: `VERSIUNE`, `.gitattributes` (noi) | versiunea, completată de git la împachetare (vezi P6) |

**Teste scrise întâi** — `server/tests/adm-s34a.test.ts`:

- **P1, ziua de azi** (trec înaintea oricărui cod): cookie-ul de sesiune fără `Secure`; `trust proxy` pe loopback; antetele CORS pentru `FRONTEND_ORIGIN`; `/api/sanatate` cu `status: "ok"`; o adresă `/api/…` necunoscută răspunde 404.
- **P2**: în producție, `/`, `/oferte/abc`, `/zona-tehnica/produse` primesc pagina de intrare; un fișier din `assets/` vine cu „ține minte un an, neschimbabil”; pagina de intrare vine cu „nu ține minte”; un fișier lipsă din `assets/` primește 404, nu pagina; `/api/necunoscut` primește 404 JSON; fără producție, serverul nu servește nicio pagină (ca azi).
- **P3**: în producție, cu cererea venită prin proxy pe HTTPS, cookie-ul are `Secure`, `HttpOnly`, `SameSite=Lax` și aceeași durată (12 ore); o cerere pe HTTP simplu nu primește cookie; jurnalul de autentificări notează adresa dată de proxy, nu a proxy-ului; o adresă falsă pusă de client înaintea celei reale nu e crezută.
- **P4**: în producție, niciun antet CORS, nici la cererea de probă a browserului.
- **P5**: verificarea setărilor — secret sub 32 de caractere; secretul din `.env.example`; `DATE_DIR` lipsă; `DATE_DIR` relativ; `DATABASE_URL` lipsă; mai multe greșeli spuse deodată; mesajul nu conține valoarea secretului. Plus un test care pornește chiar programul cu setări greșite și vede că se oprește cu mesajul.
- **P6**: `versiune` din fișier; „dezvoltare” când fișierul lipsește sau e necompletat; baza care nu răspunde → 503 cu `status: "eroare"` și nimic altceva; răspunsul nu are alte câmpuri.
- **P7**: o cerere în curs e lăsată să se termine; una agățată e tăiată la termen (în test, un termen scurt); Chrome-ul și legăturile la bază se închid, în ordine; un al doilea semnal nu strică nimic.
- **P8**: numele exportului poartă ziua din România și când ceasul mașinii e pe alt fus.
- **P9**: la o eroare neașteptată pe o adresă de autentificare, ce se scrie în jurnal nu conține parola, cookie-ul sau corpul cererii.

**Cum arată fiecare punct:**

- **P2.** Calea interfeței vine din setarea `WEB_DIST`. Regula paginii: orice adresă cerută cu GET care nu începe cu `/api/` și nu arată a fișier primește pagina de intrare.
- **P3.** Serverul se încrede în exact un proxy (`trust proxy` = 1).
- **P6.** Propun ca versiunea să vină dintr-un fișier `VERSIUNE` ținut în git, pe care `git archive` îl completează singur cu commitul scurt și data lui (mecanismul `export-subst`). Arhiva rămâne astfel exact arhiva unui commit, fără niciun fișier adăugat de mână. La birou fișierul e necompletat, deci „dezvoltare”.
- **P7.** Pe Windows, `tsx watch` oprește procesul fără semnal, deci repornirile de la birou rămân la fel de rapide. La `Ctrl+C`, fără cereri în curs, oprirea e imediată.
- **P9.** Ce scrie serverul azi în jurnal: pornirea, cursul BNR, pornirea Chrome-ului și erorile neașteptate, cu obiectul întreg al erorii. Nu există jurnal al cererilor. Riscul e la erorile neașteptate: o eroare a bazei poate purta datele cererii (e-mail, parola criptată). În producție scriu doar: ora, metoda, adresa fără partea de după „?”, felul erorii și locul din cod. În modul de lucru rămâne ca azi. Jurnalul cererilor îl ține proxy-ul (oprirea 3), fără cookie-uri și fără corpul cererilor.

**La oprire arăt:** testele noi, pe titluri; lista fișierelor atinse; suita întreagă și etaloanele; `/api/sanatate` al instanței de lucru.

## Oprirea 2 — măsurătoarea și pagina „Server și copii”

**Fișiere noi sau atinse:**

| Fișier | Ce e |
|---|---|
| `server/scripts/proba/masoara-b.mjs` (nou) | scriptul de măsurare (M1): Node simplu, fără nimic de instalat, același la birou și pe server |
| `server/scripts/proba/oferta-lunga.json` (nou) | „oferta lungă de probă”, scrisă pe coduri de produs, nu pe id-uri |
| `server/scripts/date-de-proba.ts` (nou) | datele de probă — **adus de la oprirea 3**, vezi mai jos |
| `server/src/modules/adm/stareServer.ts` (nou) și ruta lui în `adm/routes.ts` | ce citește pagina |
| `web/src/pages/ServerSiCopii.tsx`, `web/src/pages/serverText.ts` (noi); `web/src/App.tsx`, `web/src/pages/ZonaTehnica.tsx`, `web/src/api.ts`, `web/src/index.css` | pagina și legătura ei din meniu |
| `server/scripts/verificari-browser/s34b-server-si-copii.cjs` (nou) și rândul din `README.md` | verificarea în browser, cu capturi |
| `docs/verificari/S34-proba-birou.md`, `docs/verificari/S34-proba-birou/` | raportul de referință și toate valorile |
| `docs/verificari/S34-capturi/` | capturile paginii |

**De ce aduc `date-de-proba` la oprirea 2:** rularea de referință (M2) are nevoie de o firmă cu șablon, de un cont și de catalog. Dacă aceleași date de probă sunt folosite la birou și pe server, cifrele se pot compara. La oprirea 3 rămâne doar legarea lui în scripturile serverului.

**Teste scrise întâi:**

- `server/tests/adm-s34b.test.ts` — pagina: doar Admin general (ceilalți 403, fără cont 401); fără folder de stare → „copiile automate nu sunt pornite”; cu fișiere de stare de probă → ultima copie reușită pe fiecare loc, cu mărimea; „veche” peste 36 de ore (cu ora dată în test); copia eșuată arătată doar dacă e mai nouă decât ultima reușită; rânduri stricate în fișier, sărite; loc fără nicio copie; răspunsul nu conține căi de pe disc și nicio setare.
- `server/tests/adm-s34c.test.ts` — datele de probă: refuză pe o bază cu clienți, oferte sau comenzi; refuză pe o bază fără „test” în nume, în afara producției; creează firmele, conturile pe roluri, contul de probă al lui Ionuț marcat „parola trebuie schimbată”, contul de rezervă; catalogul importat și activ; ofertele-model au totalurile etaloanelor, la zero diferență; oferta lungă există; șablonul e cel de referință din depozit; parola de început nu rămâne nicăieri în clar; a doua rulare e refuzată.
- `web/src/pages/serverSiCopii.test.tsx` — rândurile paginii; semnul roșu; textul „Pe această instalare copiile automate nu sunt pornite.”; duratele și mărimile scrise românește.
- Scriptul de măsurare: un test mic pentru calculul medianului și al celui de-al 95-lea procent (din 20 de valori: a 19-a, în ordine).

**M1 — ce măsoară și cum:** scriptul intră cu contul primit ca argument, creează oferta lungă din fișier, apoi face 3 rulări de încălzire și 20 măsurate pentru B1–B5, cu prima rulare de la B3 notată separat. Scrie tabelul și un fișier cu toate valorile. Compunerea ofertei lungi o iau după oferta de 68 de linii cu anexă folosită la verificarea PDF-urilor (o caut în JURNAL la construcție).

**M2 — rularea de referință, pe baza de test, în două feluri:**

- (a) cum merge softul azi la birou (modul de lucru);
- (b) în modul de producție, pornit la birou fără Docker (`npm run build`, apoi `node dist/index.js` cu `NODE_ENV=production`), pe portul 4010.

Felul (b) e același cu al serverului, deci compară calculatoarele, nu modurile. E și prima dovadă adevărată a modului de producție: pagini, intrare în cont, PDF și formular făcute din programul compilat. Raportul notează procesorul calculatorului din birou: Intel Core i7-1260P (generația 12), 16 GB memorie.

**M3 — pagina:** ruta `GET /api/adm/server`, doar pentru Admin general. Softul citește fișiere de stare dintr-un folder dat prin setare (`STARE_DIR`): câte un fișier pe fiecare loc de copii, cu un rând pe copie. Nu ține chei și nu pornește copii. Spațiul liber e al discului pe care stă folderul de date.

**La oprire arăt:** raportul de referință cu toate valorile; scriptul; capturile (ecran lat și 390 px); testele.

## Oprirea 3 — fișierele serverului

**Folderul nou: `instalare/`**, la rădăcina depozitului:

```
instalare/
  README.md                  ordinea de rulare și „ce faci când”
  Dockerfile                 două ținte: aplicația; rularea testelor
  compose.yml                baza, aplicația, proxy-ul
  Caddyfile                  proxy-ul HTTPS (Caddy)
  server.env.exemplu         numele setărilor, fără valori
  pe-server/
    comun.sh
    pregateste-sistemul.sh
    instaleaza-versiunea.sh
    copie.sh
    da-copia.sh              singura comandă îngăduită cheii care trage copiile
    restaureaza.sh
    stare.sh
    date-de-proba.sh
    proba-a.sh
    proba-c.sh
  de-la-birou/
    comun.sh
    trimite-versiunea.sh
    trage-copia.sh
    urmareste-48h.sh
```

Atinse în afara lui: `.gitignore` (fișierul de setări al serverului și copiile nu intră niciodată în git), `server/package.json` (o comandă pentru `date-de-proba`), `README.md` (trimitere la `instalare/README.md`).

**Teste scrise întâi** — `server/tests/adm-s34d.test.ts`, rulate cu `bash`-ul care există deja pe calculator:

- fiecare script trece verificarea de sintaxă (`bash -n`) și pornește cu oprirea la prima eroare;
- în niciun fișier din `instalare/`: nicio adresă IP, nicio cale de pe calculatorul din birou, nimic care arată a parolă sau cheie, nicio afișare a comenzilor rulate (ar scoate secretele în ieșire);
- `trimite-versiunea`, pe un depozit de probă făcut în folderul temporar, cu `ssh` și `scp` înlocuite de martori: refuză cu modificări necomise; refuză altceva decât un commit; arhiva conține doar folderele hotărâte; nu conține `server/data`, `.env` sau copii; poartă versiunea commitului;
- regulile de păstrare a copiilor, pe nume de fișiere de probă: pe server, ultimele 7 de noapte și cele dinaintea ultimelor 3 actualizări; la birou, 30 de zile și prima din fiecare lună, 12 luni; o copie eșuată nu șterge nimic;
- `restaureaza` refuză pe o bază care nu e goală sau pe un folder de date care nu e gol (partea de verificare, fără Docker);
- criptarea: un fișier de probă criptat cu o cheie publică de probă și decriptat cu perechea ei, într-un folder temporar.

**Ce propun în fișiere:**

- **Imaginea**: Node 24.19.0 și Chrome-ul lui `puppeteer` 25.16.0 (156.0.8078.47), cu bibliotecile din `README.md`; fonturile din `server/fonturi`; utilizator fără drepturi de root; aceeași așezare ca în depozit (`server/`, `web/dist`, `docs/…`), pentru că programul își caută fișierele față de locul lui. Programul compilat (`server/dist`) are aceeași adâncime de foldere ca sursa, deci caută în aceleași locuri — din citirea codului; compilarea de producție trece azi, iar dovada prin rulare vine la oprirea 2, felul (b).
- **Compunerea**: PostgreSQL 17.11, fără port publicat; aplicația cu limită de memorie și cu loc de lucru mărit pentru Chrome; proxy-ul Caddy (certificat automat, 80 → 443, antete de siguranță, `noindex`, comprimare); `TZ=Europe/Bucharest` la toate trei; jurnale cu mărime limitată.
- **Proxy-ul: Caddy.** Fișa nu numește unul. Îl aleg pentru certificatul automat fără nimic în plus și pentru un fișier de setări scurt.
- **Criptarea copiilor: `gpg`**, cu cheie publică. Există deja pe calculatorul din birou (2.4.9, vine cu Git) și pe Ubuntu, deci nu cere nicio instalare nicăieri. Alternativa mai simplă, `age`, ar cere un program nou pe calculatorul din birou.
- **Locul 2**: cheia care trage copiile poate rula pe server o singură comandă (`da-copia`), care dă copia cea nouă, criptată, și lasă ea însăși semnul „trasă la …”. Calculatorul din birou nu poate scrie nimic pe server cu acea cheie.
- **`instaleaza-versiunea`**: revenirea la versiunea dinainte se sprijină pe regula proiectului că migrările sunt doar aditive — codul vechi merge pe baza deja migrată. Copia de dinaintea actualizării rămâne plasa; restaurarea nu se face niciodată singură.

**La oprire arăt:** fiecare fișier; testele; lista a ce rămâne de dovedit pe server.

## Răspunsurile la cele nouă puncte

### 1. Ce există deja pe calculatorul din birou (doar constatat)

| Unealta | Există? | Versiunea |
|---|---|---|
| Docker | **nu** | — |
| WSL (Linux în Windows) | **nu** — neinstalat | — |
| `ssh`, `scp` | da (și din Windows, și din Git) | OpenSSH 10.5 |
| `git archive` | da | git 2.55.0 |
| `bash` | da (Git Bash) | 5.3.15 |
| `tar`, `gzip`, `curl`, `openssl`, `gpg` | da | tar 1.35 · gpg 2.4.9 |
| `rsync`, `age` | nu | — |

Nu am instalat nimic.

### 2. Versiunile exacte de la birou

- Node **24.19.0** (npm 11.17.0).
- PostgreSQL **17.11** (Windows, 64 de biți).
- `puppeteer` **25.16.0**, cu Chrome **156.0.8078.47**.

Pe acestea le fixez în imagine. Dacă imaginea publică pentru exact 17.11 sau 24.19.0 nu există, iau cea mai apropiată din aceeași serie și o spun în raport — nu se poate afla de aici, fără Docker.

### 3. Ce intră în arhiva unei versiuni și cât cântărește

- `server/` (cod, migrări, fonturi, scripturi, teste), `web/` (sursa interfeței), `instalare/`, `VERSIUNE`;
- din `docs/`: `import/` (catalogul Bilka și configurarea), `etalon/` (ofertele-model), `design/sigle/` și un singur fișier din `Liste/Bilka/2026-09/` — șablonul de referință al formularului.
- Nu intră: restul `docs/` (specificații, capturi, liste PDF), `server/data`, `.env`, `node_modules`, `dist`.

Măsurat azi pe ultimul commit: **3,3 MB** comprimată (din care testele și scripturile, 0,4 MB). Tot depozitul ar avea 60 MB.

### 4. Locurile din cod care depind de ora mașinii (P8)

Aproape tot codul spune deja explicit ora României: data ofertei, „azi” din liste și din comenzi, datele de pe documente, numele PDF-urilor și al formularelor, regula orei 13 a cursului. Depind de ceasul mașinii fără să spună fusul:

| Locul | Ce face | Ce propun |
|---|---|---|
| `adm/routes.ts` — numele fișierului de export | ziua, după fusul mașinii | **fixez** ora României (un rând, cu test) |
| `imp/routes.ts` — numele propus al unui import („Import 24.12.2026”) | ziua, după fusul mașinii | rămâne (zona de import e înghețată); se bazează pe `TZ` |
| `ofe/numerotare.ts` — „modificat la” al contorului de serie | scris de bază, după fusul ei | rămâne (ofertarea e înghețată); baza de pe server primește același fus ca la birou, `Europe/Bucharest` |
| jurnalele serverului | ora mașinii | se bazează pe `TZ` |

Restul momentelor („acum”) se păstrează ca clipe, la fel pe orice fus. Interfața folosește ceasul telefonului sau al calculatorului omului (43 de locuri); serverul nu le schimbă.

### 5. Ordonarea bazei de la birou și ce propun pentru server

Citit de pe baza de test: codare **UTF-8**, ordonare **„English_United States.1252”** (a Windows-ului englezesc), fusul bazei `Europe/Bucharest`. Diacriticele sunt tratate ca variante ale literei de bază.

| Ordonarea | Cum așază cuvintele |
|---|---|
| La birou, azi | sa · **șa** · sb · sz · ta · **ța** · tz — „Țiglă” stă printre „Ti…” |
| Românească (hotărârea 9) | sa · sb · sz · **șa** · ta · tz · **ța** — „Țiglă” vine după toate cuvintele cu T |

**Propun ordonarea românească, cum spune fișa** (`ro-RO`, prin ICU), pentru că e ordinea corectă a alfabetului și softul va trăi pe server. Două urmări, de știut de acum:

- listele ordonate după nume (produse, clienți, firme — în jur de 11 locuri în cod) vor arăta puțin altfel decât la birou acolo unde apar ă, â, î, ș, ț;
- unele teste pot depinde de ordine; se vede la suita rulată pe server, la S35.

Dacă se vrea „exact ca la birou”, varianta e ordonarea generală ICU (fără regulile limbii române), care așază diacriticele ca azi. E hotărârea lui Claude chat și a lui Ionuț.

Imaginea bazei o fixez la versiunea minoră: o schimbare a bibliotecii de ordonare cere reindexare, deci actualizarea bazei se face cu intenție, nu de la sine.

### 6. Numele folderului și ale fișierelor; testele scrise întâi

Sunt la fiecare oprire, mai sus. Pe scurt: folderul `instalare/`; testele `adm-s34a` (modul de producție), `adm-s34b` (pagina), `adm-s34c` (datele de probă), `adm-s34d` (scripturile), `serverSiCopii.test.tsx` (ecranul).

### 7. Ce nu poate fi dovedit înainte de server

- că imaginea se construiește și compunerea e bună (nu există Docker aici);
- că Chrome-ul merge pe Linux cu bibliotecile din listă și că PDF-urile ies la fel;
- că suita trece pe Linux: nume de fișiere cu litere mari și mici, căi, ordonarea românească;
- certificatul HTTPS, firewall-ul, intrarea doar cu cheia, parola de root înlocuită;
- copia de noapte programată, restaurarea adevărată, revenirea la versiunea dinainte;
- jurnalul proxy-ului fără partea de după „?” a adreselor;
- limitele de memorie sub cinci PDF-uri deodată; fusul orar din containere;
- cifrele probei A, B pe server și C;
- ce dă ROMARG: versiunea de Ubuntu, felul în care predă accesul.

Ca să scurtez lista, la S34 mai fac o verificare care nu cere server: caut în cod importurile al căror nume diferă doar prin litere mari sau mici de fișierul de pe disc (pe Windows trec, pe Linux nu).

### 8. Pagina „Server și copii” cere vreo migrare?

**Nu.** Citește fișiere de stare și date ale sistemului; nu ține nimic în bază.

### 9. Hotărâri din capitolul 2 pe care le-aș schimba

**Niciuna.** Trei precizări:

- **Hotărârea 4**: versiunea vine dintr-un fișier completat de `git archive`, ca arhiva să rămână exact arhiva unui commit (P6).
- **Hotărârea 8**: pe server, copia de la locul 1 stă necriptată, citibilă doar de root, ca o greșeală de ieri să se poată îndrepta fără cheia de la birou. Geamăna ei criptată e cea care pleacă de pe server.
- **Hotărârea 9**: rămâne, cu urmările de la punctul 5.

## De hotărât înainte de construcție

1. **Ordonarea bazei de pe server**: românească (fișa; propunerea mea) sau „ca la birou” — punctul 5.
2. **`/api/…` necunoscut**: fișa spune „404 JSON, ca azi”. Din citirea codului, azi răspunsul e pagina standard a serverului, cu 404, nu JSON (testul de la P1 o fixează). Propun JSON doar în producție, ca modul de lucru să rămână neatins.
3. **Pornirea refuzată (P5)** — două condiții în plus față de fișă: `WEB_DIST` lipsă sau fără pagina de intrare; fusul mașinii altul decât `Europe/Bucharest`. Le adaug doar dacă sunt aprobate.
4. **`date-de-proba` la oprirea 2**, nu la 3, și **rularea de referință în două feluri** (modul de lucru și modul de producție, la birou).
5. **Unealta de criptare**: `gpg` (fără nicio instalare) sau `age` (mai simplă, dar cu un program nou pe calculatorul din birou, la S35).

## Ce nu fac în S34

- Nu instalez nimic pe calculatorul din birou și nu ating serverul (nu există încă).
- Nu scriu în baza de lucru și nu trimit nimic din datele reale nicăieri.
- Nu ating `mot/`, etaloanele, zona de ofertare, de comenzi sau de import.
- Nu fac push; las comanda.
