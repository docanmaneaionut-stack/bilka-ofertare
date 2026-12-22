# Verificări în browser

Scenariile de browser rulate la sfârșitul sesiunilor (puppeteer), ținute în proiect ca să poată fi rulate din nou la
fiecare schimbare de ecran. **Fără parole sau chei în fișiere**: adresa, contul și parola se dau ca argumente la rulare.

## Unde se rulează

- **Instanța de test** (baza de test, datele lăsate de suita automată): serverul pe portul 4010, ecranul pe 5175.
  Conturile sunt cele create de testele automate (`…@exemplu.local`), cu parola de test din `tests/helpers.ts`.
  Înainte de un scenariu se rulează fișierul de test care îi lasă datele (scris în capul fiecărui script).
- **Baza de lucru**: doar scripturile marcate „DOAR CITIRE”, cu contul de probă, pe ofertele lui de probă (TST-…).
  Nu se creează conturi, nu se schimbă parole, nu se ating date reale.

Pornirea instanței de test (din `server/`, respectiv `web/`):

```
DATABASE_URL=<adresa bazei de test> PORT=4010 DATE_DIR=data-test FRONTEND_ORIGIN=http://localhost:5175 npx tsx src/index.ts
VITE_API_PROXY=http://localhost:4010 npx vite --port 5175 --strictPort
```

## Rulare

```
node scripts/verificari-browser/<script>.cjs <adresa> <cont> <parola> <folder-capturi>
```

Fiecare script scrie `OK` / `PICA` pentru fiecare verificare și, la sfârșit, câte au trecut; iese cu cod diferit de
zero dacă a picat ceva. Capturile merg în folderul dat (de obicei `docs/verificari/Sxx-capturi/`).

## Scripturi

| Script | Ce verifică | Datele le lasă |
|---|---|---|
| `s32b-ciorna.cjs` | S32, oprirea 2 — M15, ciorna, partea 1 (butonul „Ciornă” între „Află preț” și „+ Ofertă nouă”; „Ciornele mele (n)” cu pentru cine e, când a fost începută, ce conține, totalul, „Deschide” și coșul; pagina ciornei — „Ciornă” în locul numărului, rândul de lămurire în locul statusurilor, fila „Prețuri”, fără PDF / formulare / „Salvează”, nicio cerere refuzată de server; ciorna goală redeschisă de buton; „Grupă %” salvată singură; „Pentru cine e”; ciornele în afara listei și a numărătorilor; ciorna altui cont nu se deschide nici cu adresa directă; „Șterge ciorna” cu și fără întrebare; regula de server „Treci la ofertă”); desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s32b.test.ts` |
| `s32a-incasat-la-livrare.cjs` | S32, oprirea 1 — M22 (în Zona tehnică → Referințe, coloana „Se încasează la livrare” — da / nu / necompletat — doar pe rândurile `metoda_plata`; redenumirea unei metode folosite refuzată, cu numărul de comenzi; fișa șoferului pe cele trei cazuri pornite de la bifă, nu de la nume — și cu bifa schimbată din Referințe —, cu PDF-urile salvate lângă capturi), V14 (pe telefon, bara fixă a paginii ofertei nu mai iese din ecran, pe toate cele trei file); desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/com-s32a.test.ts` |
| `s31d-plati.cjs` | S31, oprirea 4 — M16 (fereastra paginii de la „Comandat”, cu textul de până acum și „Metoda de plată (opțional)”: „Renunță”, Enter nu confirmă, nicio fereastră a browserului; metoda pe rândul mic din coloana „Încasat”; în caseta Încasări metoda comenzii deasupra listei, cu „Schimbă” și istoric; metoda cerută la confirmarea avansului și pe fiecare sumă notată; fișa șoferului pe cele trei cazuri — transfer „nu se încasează la livrare”, fără metodă ca până acum, numerar „de încasat … · numerar” —, cu PDF-ul salvat lângă capturi; Gestiunea fără „Schimbă”; comanda manuală cu metodă; lista `metoda_plata` în Zona tehnică → Referințe), M17 (cele trei bife rapide, cel mult una, textul completat singur; „rămâne după această încasare”; „Rest de plată” pune restul; avansul propus cu eticheta „Avans”); desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/com-s31d.test.ts` |
| `s31a-chei-culori.cjs` | S31, prima oprire — BUG-33 (culoarea unică pusă singură la T18 zincat, rubricile legate deschise pe loc; învelitoarea fără culoare marcată, cu toate statusurile, PDF-ul și formularul Bilka oprite — regula strânsă la oprirea 2; oferta salvată fără culoare, necompletată de la sine; propunerea (c): secțiunea de sine stătătoare cu cheia învelitorii și „Mută la învelitoare”; propunerea (d): PDF-ul ofertei zincate salvat lângă capturi), M20 (holțșuruburile zincate în lista de fixare; IDM-0047 refăcută: o ofertă, un formular), BUG-30 (poziția nouă la lungimi pe „alege…”, poziția incompletă), coloanele noi din Zona tehnică → Referințe; desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s31a.test.ts` |
| `s31b-cheie-culoare.cjs` | S31, oprirea 2 — BUG-33 (b) strâns (învelitoarea fără culoare: statusul și PDF-ul oprite, pe ecran și pe server, apoi libere cu culoarea aleasă; accesoriul special 2 ML rămas fără culoare, cu secțiunea lui și „Mută la învelitoarea principală”), BUG-31 (fereastra la schimbarea finisajului, cu rândul fără echivalent, „Nu” și „Da, continuă”; oferta salvată cu accesorii pe altă cheie, marcată, oprită, cu butonul care le trece; spray-ul nemarcat), M18 (întrebarea, eticheta, redeschiderea fără întrebare, fereastra cu bife la schimbarea culorii, „Culori în comandă” la „De comandat”), oferta comandată fără marcaje; desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s31b.test.ts` |
| `s31c-pdf-vechi-transmisa.cjs` | S31, oprirea 3 — BUG-34 (rândul de jos al filei Produse și rezultatul din fila Prețuri spun ce oprește oferta, cu clic spre loc; „Oferta se poate comanda” doar după corectare; finisajul lângă „învelitoare” în „Culori în comandă”), BUG-32 (PDF-urile generate înainte de o modificare marcate „generat pe oferta veche”; cel transmis cu ambele mențiuni; PDF-ul nou la zi; schimbarea adusă înapoi; PDF-ul fără amprentă nemarcat; marcajul pe comandă), M21 c (totalul de pe document față de cel de acum, „total neschimbat”, documentul fără total ținut minte), M19 (întrebarea la prima modificare pe oferta transmisă, „Modific aici” fără a doua întrebare — și în fila Prețuri —, „Creează variantă” cu oferta transmisă neatinsă, PDF-ul marcat „transmis” pe o ofertă „În lucru”, oferta netransmisă fără întrebare) și ordinea ferestrelor de la pct. 14; desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s31c.test.ts` |
| `s30-m13-locatie.cjs` | S30, M13 — fila Date generale pe trei casete (V13: Client cu „Adresa clientului”, Lucrarea, Antet); locația lucrării pusă în trei feluri: link lipit (refuzul a ce nu e http / https), coordonate scrise (virgulă zecimală, Enter, avertizarea „în afara României”, valori imposibile), „Ia locația de aici” cu poziția simulată (precizia afișată, poziția prea aproximativă, permisiunea refuzată), butonul stins pe adresă nesecurizată (adresa din rețea a calculatorului); coșul; câmpurile nesalvate ale filei rămân; la „Comandat” locația pe comandă și pe fișa șoferului, pagina ofertei cu locația comenzii; desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s30-m13.test.ts` |
| `s30-corectii.cjs` | S30, corecțiile — BUG-28 (formularul Bilka „generat pe necesarul vechi”, cererea de regenerare, 10 → 12 → 10, întrebarea de la „Comandat” cu „Regenerează” / „Continui așa”, marcajul pe comandă), BUG-29 („Înapoi” prins de fereastra „Rămân” / „Plec”, punctul roșu și mențiunea „1 rând incomplet”), BUG-22 (adresa lucrării și fișa clientului, din dialogul comenzii manuale), BUG-23 (corectarea comenzii manuale din ecran: asteriscuri, „Vezi istoric”, totalul sub încasat, prețul de vânzare rămas neschimbat, agentul fără buton), desktop și 390 px. Primește `<adresa> <parola> <folder-capturi>` | `tests/ofe-s30.test.ts` + `tests/com-s30.test.ts`, rulate împreună |
| `s30-toate-paginile.cjs` | S30 (BUG-29) — trecerea prin toate paginile după schimbarea de la rădăcina navigării: fiecare legătură din meniuri se deschide prin clic, pagina se randează fără erori, „Înapoi” și „Înainte” merg; paginile cu adresă proprie (oferta pe fiecare filă, fișa clientului, compartimentul, lista de prețuri, produsul) încărcate direct și din listă; adresele necunoscute; telefon. Primește `<adresa> <cont-admin-general> <cont-agent> <parola> <folder-capturi>` | orice fișier de test care lasă un Admin general și un agent (de ex. `tests/ofe-s29b.test.ts`) |
| `s29b-editor.cjs` | S29b — accesoriile la lungimi (rândurile adăugate ulterior, două poziții cu aceeași desfășurată, treapta salvată), salvarea refuzată la vedere (starea, banda cu clic spre rând, punctul roșu, oprirea la status / documente / „⋯”, avertizarea la plecare), rândul incomplet, coșul pe rând și eliminarea blocului cu confirmare (BUG-25), treapta la speciale 2 ML (BUG-26), sistemul pluvial (BUG-27) după redeschidere, formularul Bilka generat și citit înapoi (`citeste-formular.ts`), desktop și 390 px | `tests/ofe-s29b.test.ts` |
| `s29b-m14-finisaje.cjs` | S29b — M14, ordinea finisajelor din lista de referință: cascada unei țigle și a unei table cutate, sistemul pluvial, o poziție la lungimi, o secțiune de sine stătătoare, șipca, „Află preț”; ordinea schimbată de Admin general ajunge pe ecran (al cincilea argument: contul de Admin general de test) | `tests/ofe-s29b.test.ts` + `tests/adm-ordine-finisaj.test.ts`, rulate împreună |
| `s29-bug20-21.cjs` | BUG-20 (rândul adăugat cu „+” rămâne fără cantitate, la locul lui), BUG-21 (lista de prețuri și PDF-ul în ordinea de pe ecran) | `tests/ofe-s29.test.ts` |
| `s29-m12.cjs` | M12 — pagina ofertei pe trei file: rândurile fixe, filele (poziția ținută, adresa, Alt + 1 / 2 / 3), benzile care se strâng, bara de rubrici, statusul dintr-un clic, saltul la filă și la câmp, „Salvează”, „Grupă %”, oferta comandată, telefonul | `tests/ofe-s29.test.ts` |
| `s25-s27-pagina-ofertei.cjs` | scenariile de pagina ofertei din S25–S27 (căsuța de cantitate, Tab / Enter, coșul, căutarea fără diacritice, modurile de cantitate, „fără telefon”, montator și recomandare, sugestiile pe nume, speciale 2 ML de sine stătătoare, montatorul reținut) | `tests/ofe-s29.test.ts` |
| `s26a-comenzi-livrare.cjs` | S26a — livrarea de la Bilka pe comandă, „telefon dublat” în lista de oferte | `tests/ofe-s26a.test.ts` |
| `s26b-ajustare-montator.cjs` | S26b — ajustarea prețului de vânzare pe comandă, montator și recomandare (ofertă și comandă) | `tests/ofe-s26b.test.ts` |
| `s27-tabel-comenzi.cjs` | S27 — tabelul de comenzi (M10), desktop și 390 px | `tests/ofe-s27.test.ts` |
| `s27b-comanda-manuala.cjs` | S27b — comanda manuală nu suprascrie fișa clientului (BUG-17), cu regulile din S28 | `tests/ofe-s27b.test.ts` |
| `s28-comenzi-clienti.cjs` | S28 — agentul vede toate comenzile (M11), adresa lucrării pe comanda manuală (BUG-18), coșul de pe fișa clientului (BUG-19) | `tests/com-s28.test.ts` |
| `inventar-oferta.cjs` | DOAR CITIRE: fotografia paginii ofertei (rubricile cu rândurile lor, în ordine, câmpurile, butoanele, mesajele) — se rulează înainte și după o schimbare de ecran | orice ofertă vizibilă contului |
| `compara-inventar.cjs` | compară două fotografii făcute cu `inventar-oferta.cjs`: aceleași rânduri în fiecare rubrică, nimic dispărut de pe pagină | — |
| `capturi-oferta.cjs` | DOAR CITIRE: capturile paginii ofertei pe fiecare filă, pe ecran lat și pe telefon | orice ofertă vizibilă contului |

Scripturile S26a–S28 primesc doar `<adresa> <parola> <folder-capturi>` (conturile lor de test sunt cele create de fișierul de test).

`comun.cjs` — ajutoarele comune (conectare, așteptare, capturi, lista de verificări).
