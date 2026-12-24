# S36 — planul lui Code: mutarea datelor reale pe server

25 decembrie 2026 · Scris de Claude Code, după `docs/FISA-SERVER.md` **v1.8** (capitolul 8 — mai ales 8.7 — și capitolul 10, punctul 45), `docs/CERERI-BUG-S25.md` v2.31 (BUG-39) și `docs/verificari/S35-plan.md`. **Doar plan — scris fără nicio legătură la server și fără nicio citire din baza de lucru.** Niciun script al mutării și nimic din BUG-39 nu e scris: se scriu abia după ce planul e verificat de Claude chat.

## Pe scurt

- **Ce e S36:** softul de pe server începe să lucreze cu tot ce e azi în calculatorul din birou. Datele pleacă o singură dată, ca export complet făcut de Ionuț din ecran („Descarcă tot”), pe drumul din capitolul 8 al fișei. Datele de la birou nu sunt atinse: exportul doar citește.
- **Patru opriri:**
  - **0 — în depozit, fără server:** BUG-39; îndreptarea de la punctul 9 (dacă se hotărăște așa); scripturile mutării, cu testele lor „pe uscat”. Verificare.
  - **1 — repetiția, pe server, cu date de probă:** tot drumul dus (birou → server), drumul de întoarcere (server → birou) și restaurarea adevărată a unei copii. La sfârșit serverul e exact cum l-a lăsat S35. Verificare.
  - **2 — ziua mutării**, cu Ionuț la telefon: cam o oră din timpul lui.
  - **3 — după „Merge”:** înghețarea softului de la birou, prima copie a datelor reale, regula `origin/main`, rezumatul celor 48 de ore.
- **Un lucru găsit la scrierea planului, care ar strica mutarea dacă nu e îndreptat înainte** (punctul 9): softul de la birou ține în bază locul fiecărui PDF și al fiecărui atașament scris ca pe Windows (cu „\”). Pe server (Linux) softul nu le-ar mai găsi: **documentele și atașamentele făcute la birou nu s-ar deschide după mutare.** Cifrele mutării ar ieși toate egale — rândurile sunt aceleași, fișierele sunt pe disc —, deci greșeala nu s-ar vedea în numărători; s-ar vedea abia când Ionuț deschide primul PDF vechi. Planul o prinde în două feluri: o îndreptare mică în soft, cu test, și o verificare nouă la mutare („fiecare fișier numit în bază se găsește pe disc”).
- **De aceea exportul repetiției vine de la birou, nu de pe server:** date de probă făcute pe Windows, cu PDF-uri și un atașament, mutate pe Linux — exact drumul datelor reale.
- **Mutarea nu costă nimic dacă nu reușește:** dacă verificarea nu iese, aplicația de pe server nu pornește, exportul se șterge de acolo, iar lucrul continuă la birou.

## Ce nu fac în S36

- Nu intru în niciun cont al lui Ionuț și nu fac eu exportul datelor reale. Nu cer și nu primesc nicio parolă.
- Pe baza de lucru de la birou: **doar citire** (numărători, sume de control, lista migrărilor), o singură dată, în ziua mutării, cu acordul lui Ionuț dat în mesajul de pornire al lui S36. Nu scriu nimic în ea, nu creez conturi, nu schimb parole, nu șterg sesiuni.
- Datele reale pleacă de pe calculator doar spre server, doar ca fișierul numit de Ionuț, doar prin legătura criptată cu cheia. Nimic din ele în git, în JURNAL, în rapoarte sau în chat: rapoartele poartă numărători și sume de control, nu conținut.
- Nu șterg nimic din ce e pus deoparte pe server (datele de probă): rămâne hotărârea lui Ionuț; script pentru ștergere nu se face.
- Nu ating `mot/` și fișierele etalon. Zona documentelor se deschide **doar** pentru BUG-39 (acordul există) și — doar dacă se hotărăște — pentru îndreptarea de la punctul 9. Fără migrări.
- Nu opresc și nu pornesc instanța de lucru de la birou (4000 / 5173) fără cuvântul lui Ionuț (punctul 5).

## 1. Scripturile mutării și testele lor (8.7.1)

Toate scripturile care schimbă starea serverului merg ca **operații** (regula 44 a): desprinse de legătură, cu jurnal pe server; dacă legătura cade, `pe-server.sh intretinere ultima-operatie` arată cum s-au încheiat.

| Script (nume propuse) | Unde rulează | Ce face | Ce refuză |
|---|---|---|---|
| `server/scripts/mutare/dovada.mjs` | la birou și în containerul aplicației — **același script** | Doar citește. Scoate „dovada” unei baze și a unui folder de date: pentru fiecare tabel, numărul de rânduri și suma de control (punctul 2); lista migrărilor aplicate; contoarele seriilor; lista fișierelor cu mărimea și suma lor; fișierele numite în bază care lipsesc de pe disc. Are și comanda `compara <dovada-A> <dovada-B>`. | Pornește tranzacția „doar citire”; refuză dacă nu poate. Nu scrie niciun rând și niciun conținut — doar numărători și sume. |
| `server/scripts/mutare/export-de-proba.ts` | la birou (pe instanța de test) și în containerul aplicației | Face un export complet din linia de comandă, cu același cod ca butonul „Descarcă tot”. Doar pentru repetiție. | Refuză dacă **vreo** firmă din bază nu poartă semnul „(firmă de probă)” — deci nu poate exporta date reale. |
| `instalare/de-la-birou/trimite-exportul.sh <fișier>` | la birou | Verifică fișierul; compară commitul de la birou cu cel instalat pe server și migrările aplicate bazei de la birou cu migrările versiunii instalate pe server (baza serverului e goală în acea clipă; după ce `muta-datele` le aplică, lista se compară încă o dată, în dovadă); scoate dovada bazei de la birou; trimite exportul și dovada pe server, într-un folder citibil doar de root. | Orice nu e un export cu „Tip export: complet” și cu formatul cunoscut; un fișier din afara folderului hotărât (punctul 7); depozit cu modificări necomise; alt commit la birou decât pe server; liste de migrări diferite; server pe care aplicația merge ori baza nu e goală (îl întreabă înainte de a trimite). |
| `instalare/pe-server/muta-datele.sh <fișier>` | pe server (operație) | Migrările pe baza goală; restaurarea (`npm run restore`) din imaginea aplicației, cu exportul dat doar la citit; dovada serverului; compararea cu dovada de la birou; **abia apoi** pornește aplicația și scrie semnul „date reale”. La sfârșit — reușit sau nu — șterge exportul de pe server. | Refuză dacă aplicația merge; dacă baza are vreun rând sau folderul de date vreun fișier (întâi `restaureaza --pune-deoparte`); dacă exportul nu e „complet”; dacă dovada de la birou lipsește. Dacă verificarea nu iese: aplicația **nu** pornește, serverul rămâne fără semnul „date reale”, scriptul spune tot ce diferă și iese cu eroare. |
| `instalare/pe-server/stare.sh` (completat) | pe server | Arată și felul datelor: „de probă” sau „REALE, mutate la …”. | — |
| `instalare/de-la-birou/trimite-versiunea.sh` (completat) | la birou | Regula `origin/main` (punctul 6). | Pe un server cu date reale: un commit care nu e pe `origin/main`. |
| `instalare/pe-server/date-de-proba.sh`, `proba-b.sh` (completate) | pe server | — | Pe un server cu date reale refuză de la început: nu au ce căuta acolo. |
| `instalare/de-la-birou/intoarcerea.sh <export>` | la birou | Încercarea drumului de întoarcere (punctul 4): restaurează un export pe o schemă de test, scoate dovada, o compară, șterge ce a făcut. | O schemă fără „test” în nume; o schemă sau un folder care există deja; un export care nu e de probă (la încercare). |
| `pornire.cmd` (completat) | la birou | Înghețarea (punctul 5). | Cu semnul de înghețare pus, nu pornește nimic și spune unde s-a mutat softul. |

**Testele, întâi, „pe uscat”** (`server/tests/adm-s36a.test.ts`, cu `docker`, `ssh`, `scp` înlocuite de martori, ca la oprirea 3):

- dovada: două scheme de test cu aceleași date dau aceeași dovadă; un singur caracter schimbat într-un rând, un rând în plus, un fișier lipsă, un fișier cu alt conținut, un contor diferit — fiecare e prins și numit; un câmp gol devenit „lipsă” e prins și numit (punctul 2); tabelele care nu trec prin export sunt numite cu motivul lor; rulată pe baza de test nu scrie nimic (tranzacția e „doar citire”);
- dovada, de la un capăt la altul: export de pe o schemă de test → restaurare pe alta → dovezile sunt egale; cu o cale scrisă ca pe Windows și una ca pe Linux, „fișierele numite în bază” se găsesc toate (după îndreptarea de la punctul 9);
- `export-de-proba`: refuză pe o bază în care o firmă nu e de probă;
- `trimite-exportul`: refuză un export de firmă, un ZIP oarecare, un fișier din alt folder, alt commit, alte migrări, modificări necomise, un server care nu e gol; nu trimite nimic înainte ca toate verificările să fi trecut;
- `muta-datele`: refuzurile de mai sus; ordinea pașilor (migrări → restaurare → dovadă → comparare → pornire → semn); la o comparare care nu iese, aplicația nu e pornită și semnul nu e scris; exportul e șters și la reușită, și la eșec; cu legătura închisă la mijloc merge până la capăt (regula 44 a);
- `trimite-versiunea`: fără semnul „date reale” trimite orice commit, ca azi; cu semn, refuză un commit care nu e pe `origin/main` — și la `--doar-uneltele`;
- `pornire.cmd`: cu semnul de înghețare nu pornește nimic (citit ca text; fișierul rămâne CRLF).

**De știut, la compararea migrărilor:** se compară numele (trebuie să fie aceleași, în aceeași ordine) și suma de control ținută de bază pentru fiecare. Suma e a fișierului așa cum era pe disc când a fost aplicat; pe Windows un fișier poate ajunge cu alt sfârșit de rând decât pe Linux, fără ca migrarea să fie alta. Azi toate cele 34 de fișiere de migrare au la birou același sfârșit de rând ca în arhiva trimisă pe server (am verificat), dar sumele din baza de lucru le pot citi abia în ziua mutării. De aceea, la o sumă diferită sub același nume, scriptul verifică dacă e doar sfârșitul de rând (recalculează suma fișierului în amândouă scrierile): dacă da, o spune și merge mai departe; dacă nu, refuză.

Ce nu se poate dovedi la birou se dovedește la repetiție (punctul 3) și e trecut în lista din `instalare/README.md`.

## 2. Sumele de control, la fel pe Windows și pe Linux (8.7.2)

**Unde se calculează: în PostgreSQL, nu în script.** Aceeași întrebare e pusă bazei de la birou și bazei de pe server; scriptul doar o trimite și notează răspunsul. Așa nu contează sistemul de operare, sfârșitul de rând sau felul în care un program scrie un număr.

- **Un rând** e trecut de bază într-o scriere fixă (`to_jsonb`): coloanele în ordine fixă, numerele cu toate zecimalele coloanei, datele în scriere ISO. Textul e trecut în UTF-8 înainte de a fi rezumat (baza de la birou e deja UTF-8 — am verificat pe schema de test, care stă în aceeași bază).
- **Suma unui rând:** `md5` al acestei scrieri. **Suma unui tabel:** `md5` al sumelor rândurilor, puse în ordinea lor de octeți (`COLLATE "C"`) — deci **nu depinde de ordonarea bazei**, care diferă între birou (regulile Windows-ului) și server (ICU), și nici de ordinea în care au fost scrise rândurile.
- **Ora:** amândouă sesiunile lucrează cu fusul `UTC`. Coloanele softului sunt oricum „fără fus” (se scriu la fel oriunde); singurele cu fus sunt în evidența migrărilor, care nu intră în sume.
- **Aceeași versiune de PostgreSQL la amândouă capetele:** 17.11 la birou, 17.11 pe server. Scriptul o citește și o trece în dovadă; dacă ar diferi la versiunea mare, o spune.
- **Lista tabelelor nu e scrisă în script:** e citită din bază. Orice tabel care există e ori în sume, ori numit ca lăsat pe dinafară, cu motivul — nimic nu trece sub tăcere.

**Ce nu trece prin export — și ce se face cu fiecare:**

| Ce | De ce nu trece | Ce face verificarea |
|---|---|---|
| Tabelul sesiunilor de intrare (`session`) | nu e în export, cu bună știință: după mutare toată lumea intră din nou, cu parola ei | numit în raport, cu numărul de rânduri de la birou; pe server e gol |
| Evidența migrărilor (`_prisma_migrations`) | o scrie fiecare instalare pentru ea | nu intră în sume; se compară **lista**: numele și suma de control a fiecărei migrări aplicate — trebuie să fie aceleași (8.3) |
| Coloana cu rândurile brute ale propunerilor de import (`import_propunere.randuri`) | exportul o lasă pe dinafară (e mare; fișierele brute sunt pe disc); la restaurare propunerea e marcată „restaurată” și nu se mai poate confirma | suma tabelului se calculează fără această coloană, la amândouă capetele; raportul o spune și dă numărul propunerilor |
| Parolele conturilor (criptate) | trec prin export, într-un fișier aparte | sunt în suma tabelului de conturi: trebuie să iasă egale — „parolele lor, aceleași” |

**Un lucru de știut dinainte, din felul în care e scris exportul:** un câmp de text *gol* dintr-o coloană care poate fi și *necompletată* se întoarce din export ca *necompletat*. Pentru soft e același lucru; pentru suma de control, nu. Dacă datele reale au asemenea câmpuri, suma acelui tabel va diferi — iar verificarea **nu o ascunde**: pentru fiecare tabel care diferă, scriptul compară sumele rând cu rând și, la rândurile care diferă, sumele coloană cu coloană, apoi numește coloanele și numărul de rânduri (fără niciun conținut). Pentru cazul „gol devenit necompletat” mai dă o a doua sumă, în care cele două sunt socotite la fel: dacă aceea iese egală, raportul spune limpede „singura diferență e gol / necompletat, în coloanele …, pe N rânduri”. Hotărârea dacă mutarea trece așa e a lui Claude chat și a lui Ionuț, nu a scriptului: scriptul pornește aplicația doar la sume întocmai egale, afară de cazul în care a fost pornit cu îngăduința anume pentru „gol / necompletat” (un argument scris, dat doar după ce Claude chat a văzut raportul repetiției sau al primei încercări).

**Fișierele:**

- lista și sumele de control (SHA-256) ale fișierelor din export, față de cele din folderul de date al serverului după restaurare: egale, fișier cu fișier;
- folderul de date de la birou față de export: ce e pe disc la birou și nu e în export se arată, cu nume și mărime (de pildă fișierele de lucru `_temp…`, pe care exportul le sare cu bună știință); nimic nu se trece sub tăcere;
- **nou:** fiecare fișier numit în bază (documentele ofertelor, atașamentele ofertelor și ale comenzilor, siglele, șabloanele Bilka) se găsește pe disc **așa cum îl caută softul pe acea mașină**. Fișierele de pe disc pe care nu le numește niciun rând se arată și ele.

**Contoarele seriilor:** tabelul lor e în sume; pe deasupra, raportul le arată față în față — seria și ultimul număr dat, la birou și pe server. Următorul număr de ofertă și de comandă e cel de la birou.

## 3. Repetiția (8.7.3)

Pe server, cu date de probă, înaintea zilei mutării. La sfârșit serverul e exact cum l-a lăsat S35 — cu contul de probă al lui Ionuț și parola pusă de el.

**De unde vine exportul datelor de probă: de la birou.** Pe o instanță de test făcută pe loc (schemă goală cu „test” în nume, portul 4010, ca la perechile din S35) se pun datele de probă, apoi se fac, prin aplicație, lucrurile care lasă fișiere: PDF-urile unei oferte, un atașament la o ofertă, un formular Bilka. Parola contului de măsurătoare e cea de pe server, citită prin SSH direct în mediul comenzii (ca la `masoara-b.sh`), ca după repetiție măsurătorile să meargă pe datele mutate. Exportul îl face `export-de-proba` — același cod ca butonul din ecran. Așa repetiția mută date **scrise pe Windows**, ca cele reale.

| # | Pasul | Ce dovedește |
|---|---|---|
| R1 | Pe server: dovada datelor de probă de acum (S0). | punctul de plecare |
| R2 | La birou: instanța de test, datele de probă, documentele; exportul E; dovada bazei de test (B). Instanța e oprită, schema păstrată până la R6. | exportul din linia de comandă |
| R3 | Pe server: `restaureaza --pune-deoparte` — datele de probă ale lui S35 sunt puse deoparte (D1); copia făcută la început (K1) e notată cu numele ei. | punerea deoparte, pe Docker adevărat |
| R4 | La birou: `trimite-exportul.sh E`. Pe server: `muta-datele.sh` — migrări, restaurare, dovada serverului = B, fișierele, fișierele numite în bază, contoarele; aplicația pornește. | **drumul mutării**, întreg |
| R5 | Prin aplicație, cu contul de măsurătoare: un PDF făcut la birou se descarcă de pe server; se face un PDF nou pe server. | documentele vechi se deschid; cele noi se scriu |
| R6 | **Întoarcerea** (punctul 4): export pe server → la birou, pe schemă de test → dovezi egale. | drumul de întoarcere, de pe Linux pe Windows |
| R7 | Pe server: `restaureaza --pune-deoparte` (D2, K2), apoi `restaureaza K1` și pornirea aplicației; dovada = S0. | **restaurarea adevărată a unei copii** — nedovedită la S35 |
| R8 | Ionuț intră cu contul lui de probă (un minut): parola pusă de el la S35 merge. | serverul e cum era |

- **Ce se pune deoparte:** D1 (datele de probă ale lui S35) la R3 și D2 (datele de probă aduse de la birou) la R7.
- **Ce se pune la loc și când:** nimic din ce e pus deoparte nu se „pune la loc” — un asemenea drum nu există și nu îl scriu. La loc vine **copia K1**, restaurată la R7: aceleași date ca D1, dovedite cu S0. Dacă repetiția se oprește oriunde între R3 și R7, drumul înapoi e tot acesta: `--pune-deoparte`, apoi `restaureaza K1`.
- **Ce rămâne pe server după repetiție:** datele de probă (din K1), D1 și D2 puse deoparte (`stare` le arată), copiile K1 și K2. Nimic din ele nu se șterge fără cuvântul lui Ionuț. Sunt date de probă, mici; spațiul de pe disc e arătat în raport.
- **Ce se șterge:** exportul E de pe server (îl șterge `muta-datele`); la birou — schema de test și folderul ei, exportul E și cel al întoarcerii (toate făcute de repetiție, toate de probă).
- **Cele 48 de ore:** dacă încă merg, opririle aplicației din repetiție se notează ca opriri anunțate (planul S35, punctul 4).
- **Raportul:** `docs/verificari/S36-repetitia.md` — dovezile față în față (R4, R6, R7), tot ce a diferit, cât a ținut fiecare pas (din asta iese cât ține ziua mutării), îndreptările făcute scripturilor.

## 4. Întoarcerea la birou (8.7.4)

**Cum se încearcă (R6):**

1. Pe server, după R5: `export-de-proba` din containerul aplicației — baza are atunci și documente scrise pe Linux. Dovada serverului (S1).
2. Exportul e adus la birou prin legătura criptată (date de probă, nu reale).
3. `intoarcerea.sh <export>`: schemă nouă, `test_intoarcere`, în baza de test; migrările; `npm run restore` cu folderul de date al încercării (`server/data-test/intoarcere`); dovada (B1) — pe Windows.
4. `dovada compara S1 B1`: tabelele, fișierele, fișierele numite în bază (aici se vede că softul de pe Windows găsește fișierele scrise pe Linux), contoarele.

- **Pe ce schemă:** `test_intoarcere`, făcută de încercare; niciodată schema `public` (baza de lucru) și nici schema suitei de teste.
- **Ce se șterge la sfârșit:** schema `test_intoarcere`, folderul `server/data-test/intoarcere`, exportul adus la birou și exportul de pe server. Scriptul șterge doar ce a făcut el și refuză de la început dacă schema sau folderul există deja.
- **Ce nu se încearcă:** întoarcerea adevărată, pe baza de lucru. Drumul ei e scris aici, pentru ziua în care ar trebui: export complet făcut pe server, din ecran → baza de lucru de la birou pusă deoparte (redenumită, nu ștearsă) → bază goală, migrări, `npm run restore` → dovezi → dezghețare (punctul 5). Se face doar la hotărârea lui Ionuț.

## 5. Înghețarea softului de la birou și dezghețarea (8.7.5)

**Când:** abia după „Merge” (ziua mutării, pasul 9). Până atunci softul de la birou e doar nefolosit — Ionuț a spus că nimeni nu mai lucrează în el —, deci **dacă mutarea e oprită, nu e nimic de dezghețat**: se lucrează mai departe la birou, ca înainte.

**Cum se îngheață:**

1. **Instanța de lucru se oprește** (cele două ferestre, 4000 și 5173). Nu e a mea: o oprește Ionuț, prin Remote Desktop (închide cele două ferestre) — sau o opresc eu, doar dacă mi-o spune anume, atunci.
2. **Un semn de înghețare în depozit** — fișierul `INGHETAT.txt`, la rădăcină, comis: data mutării și adresa nouă.
3. **`pornire.cmd` se uită după semn:** dacă există, nu pornește nimic și scrie pe ecran: „Softul s-a mutat la https://app.roofdata.ro, la <data>. Aici nu se mai lucrează. Datele de aici sunt cele din ziua mutării.”
4. **Baza de lucru rămâne neatinsă**, cu PostgreSQL pornit: dezvoltarea merge mai departe pe baza de test, care stă în aceeași bază de date.

- **Ce nu acoperă semnul:** cineva care pornește softul de mână, din linia de comandă (`npm run dev`), ar lucra tot pe baza înghețată. La birou nu o face nimeni în afară de mine, iar eu pornesc doar instanțe de test. Varianta mai tare — softul însuși refuză să pornească pe baza de lucru cât există semnul — cere o schimbare mică în soft; o pun la „De hotărât”.
- **Dezghețarea** (doar la întoarcerea la birou, punctul 4): se scoate semnul (un commit), `pornire.cmd` pornește din nou softul. Dacă între timp s-a lucrat pe server, datele vin întâi de acolo (punctul 4) — altfel biroul ar porni cu date vechi; `pornire.cmd` o spune pe ecran cât există semnul.
- Calculatorul din birou rămâne pornit: pe el se trag zilnic copiile.

## 6. `trimite-versiunea` și `origin/main` (8.7.6)

- **Cum află scriptul că serverul are date reale:** `muta-datele` scrie, la reușită, un semn pe server — un fișier în folderul de setări (citibil doar de root), cu data mutării. `stare.sh` îl arată („Date: REALE, mutate la …”) și are o comandă scurtă care răspunde doar „reale” sau „de probă”.
- **Regula:** înainte de orice trimitere, `trimite-versiunea` întreabă serverul. La „reale”: aduce starea de pe GitHub (`git fetch origin`) și refuză un commit care nu e pe `origin/main` — și la `--doar-uneltele`. Dacă GitHub nu răspunde, refuză (nu presupune). La „de probă”: ca azi.
- **Semnul nu se scoate cu niciun script.** O întoarcere a serverului la date de probă nu e prevăzută; dacă s-ar hotărî vreodată, se face cu bună știință, de mână.
- **De aici încolo push-ul e parte din drum:** o versiune ajunge pe server doar după ce commitul e pe GitHub.
- Copia dinaintea actualizării și revenirea singură la eșec merg ca până acum.

## 7. Ziua mutării (8.7.7)

Cu Ionuț la telefon. Duratele sunt estimări; cele adevărate ies din repetiție și se trec aici înaintea zilei.

**Înainte de zi** (toate din 8.1): S35 primit; copiile văzute mergând; repetiția primită; BUG-39 și îndreptarea de la punctul 9 pe server (aceeași versiune la birou și pe server); spațiu pe disc verificat; mesajul de pornire al lui S36 cu acordul pentru citirea bazei de lucru și a folderului ei de date.

| # | Cine | Ce | Cât |
|---|---|---|---|
| 1 | Code | Starea: `pe-server.sh stare`, o copie de noapte proaspătă văzută; birou și server la același commit; `/api/sanatate` la amândouă. | 5 min |
| 2 | **Ionuț** | Spune: „de acum nimeni nu mai lucrează în softul de la birou”. | — |
| 3 | **Ionuț** | Face exportul din ecran („Descarcă tot”), în softul de la birou, cu contul lui, și pune fișierul în folderul hotărât (mai jos). Îmi scrie numele fișierului. | 5–10 min |
| 4 | Code | Pe server: `restaureaza --pune-deoparte` — datele de probă sunt puse deoparte (D3). Notez ora: de aici aplicația de pe server e oprită (oprire anunțată, pentru cele 48 de ore). | 3 min |
| 5 | Code | `trimite-exportul.sh <fișier>`: verificările, dovada bazei de la birou (doar citire), trimiterea. | 5–15 min, după mărimea exportului |
| 6 | Code | `pe-server.sh muta-datele <fișier>`: migrări, restaurare, dovada, compararea, pornirea aplicației, semnul „date reale”, ștergerea exportului de pe server. | 5–15 min |
| 7 | Code | Raportul `docs/verificari/S36-mutarea.md`: numărătorile și sumele față în față, fișierele, contoarele, tot ce nu a trecut prin export, tot ce a diferit. Commit. | 10 min |
| 8 | **Claude chat** | Verifică raportul. | — |
| 9 | **Ionuț** | Intră la `https://app.roofdata.ro` cu parola lui obișnuită; deschide două–trei oferte pe care le știe; descarcă un PDF **vechi** și un formular Bilka; face un PDF nou; dezactivează din ecran contul de test (`test@roofshop.ro`). Spune **„Merge”**. | 10 min |
| 10 | Code + Ionuț | Înghețarea softului de la birou (punctul 5). | 5 min |
| 11 | Code | Prima copie a datelor reale: `pe-server.sh copie noapte`, apoi `trage-copia.sh`; amândouă văzute reușind în `stare` și pe pagina „Server și copii” (o captură a lui Ionuț, dacă vrea). | 5 min |
| 12 | Code | Regula `origin/main` e de acum în vigoare (semnul e pus); o dovedesc cu o trimitere refuzată a unui commit care nu e pe `origin/main` — fără să ajungă nimic pe server. JURNAL, ARH, PLAN; commit. | 10 min |

**Dacă verificarea de la pasul 6 nu iese:** aplicația de pe server nu a pornit; exportul e șters de pe server; datele de la birou n-au fost atinse. Îi spun lui Ionuț „lucrați mai departe la birou” — nu e nimic de dezghețat. Serverul rămâne cu baza restaurată, dar oprită; o pun deoparte și readuc datele de probă din copie (ca la R7), ca să se poată încerca din nou. Raportul spune ce a diferit.

**Unde pune Ionuț exportul** (de hotărât): fișierul se descarcă pe dispozitivul de pe care e făcut exportul, iar eu pot trimite doar un fișier care e pe calculatorul din birou. Propun: Ionuț face exportul **pe calculatorul din birou, prin Remote Desktop**, și salvează fișierul în `D:\ROOFDATA-COPII\mutare\` — folderul de copii are deja acordul lui, e în afara depozitului și nu e sincronizat nicăieri. `trimite-exportul` primește doar un fișier din acel folder.

**Ce se șterge și când:**

| Ce | Când | Cine |
|---|---|---|
| Exportul de pe server | la sfârșitul lui `muta-datele`, reușit sau nu | scriptul |
| Dovada bazei de la birou, pe server | odată cu exportul (poartă doar numărători și sume) — o copie rămâne în raport | scriptul |
| Exportul de la birou (`D:\ROOFDATA-COPII\mutare\…`) | **nu îl șterg eu.** Poartă toate datele și parolele criptate ale conturilor. Propun să rămână până la prima copie trasă a datelor reale, apoi să îl șteargă Ionuț — sau să îl păstreze ca a treia copie, la alegerea lui. | Ionuț |
| Datele de probă puse deoparte (D1, D2, D3) și copiile lor | doar la cuvântul lui Ionuț; `stare` le arată până atunci | — |
| Baza de lucru de la birou și folderul ei de date | **nu se șterg.** Rămân rezervă, înghețate. | — |

## 8. BUG-39 — planul scurt (8.7.8)

**Acum:** numele fișierului unui PDF al ofertei poartă ora doar până la secundă. Două cereri pentru același fel de PDF, pe aceeași ofertă, în aceeași secundă, primesc același nume: al doilea fișier îl rescrie pe primul.

**Propun: nume unic, nu refuz.** A doua cerere nu e o greșeală a omului (un dublu-clic); refuzul l-ar lăsa cu un mesaj de eroare pentru ceva nevinovat. Regula nouă are două părți:

1. **un fișier scris nu mai e rescris niciodată** — fișierul se scrie „doar dacă nu există” (sistemul refuză altfel);
2. dacă numele e luat, al doilea document primește același nume cu un adaos la sfârșit: `…-2026-12-25-10-30-15-2.pdf`, apoi `-3` și tot așa. În cazul obișnuit numele rămâne exact cel de azi.

- **Testul, întâi** (cel din cerere): două cereri pentru același fel de PDF, pe aceeași ofertă, în aceeași secundă → două rânduri în lista de documente, două fișiere diferite pe disc, niciunul rescris, amândouă se descarcă. Plus: cinci cereri deodată pe aceeași ofertă (măsurătoarea B5 poate rula apoi pe o singură ofertă).
- **Unde:** `genereazaDocument` (PDF-urile ofertei). **De hotărât:** aceeași regulă și la celelalte trei locuri care scriu documente cu ora până la secundă în nume — avizul, nota de retur și formularul Bilka. Au aceeași slăbiciune, mai greu de atins (au și numărul avizului sau al returului în nume). Propun: da, cu același ajutor comun și câte un test, în același commit — dar e zonă înghețată (comenzile, formularul), deci doar cu acord.
- Atașamentele (ofertă, comandă) au deja nume unic.
- Fără migrare. Etaloanele nu sunt atinse (regula privește numele fișierului, nu conținutul). Commit separat.

## 9. Găsit la scrierea planului: locul fișierelor, scris în bază ca pe Windows

**Ce e.** Pentru fiecare PDF, formular Bilka, aviz, notă de retur și atașament, softul ține în bază locul fișierului în folderul de date. La birou acest loc e scris cu semnul Windows-ului: `oferte\<id>\documente\<nume>.pdf` (văzut pe baza de test). Pe Linux, „\” nu desparte folderele: softul de pe server ar căuta un fișier cu acest nume întreg și nu l-ar găsi.

**Ce s-ar întâmpla fără îndreptare.** După mutare, **niciun PDF, formular sau atașament făcut la birou nu s-ar deschide pe server** („fișierul nu există”), deși fișierele sunt pe disc, la locul lor. Ce se face pe server de la mutare încolo ar merge. Numărătorile și sumele mutării ar ieși toate egale. Suita de pe server (S35) nu o prinde: acolo fișierele sunt scrise și citite pe aceeași mașină. Siglele și șabloanele Bilka nu sunt atinse (locul lor e scris cu „/”).

**Trei feluri de a o îndrepta:**

| | Ce se schimbă | Bun | Rău |
|---|---|---|---|
| **A — softul citește ambele scrieri** (propun) | Un singur ajutor mic, folosit în cele cinci locuri în care se deschide un fișier numit în bază (documentele ofertei, atașamentele notițelor, două la atașamentele comenzii, documentele comenzii): desparte locul și după „\”, și după „/”. Datele nu se schimbă. | Merge în ambele direcții (și la întoarcerea la birou); sumele mutării rămân întocmai egale; nimic nu se rescrie în datele reale. | Deschide zona înghețată (documentele, notițele, comenzile) în cinci locuri — câte un rând fiecare. |
| B — datele se rescriu la mutare | `muta-datele` înlocuiește „\” cu „/” în cele trei coloane, pe server, după restaurare. | Softul rămâne neatins. | Un script care rescrie date reale; sumele celor trei tabele nu mai ies egale decât „după rescriere”; o copie veche restaurată cândva ar aduce problema înapoi. |
| C — softul scrie mereu cu „/” | Cele șase locuri care scriu, plus B pentru ce există deja. | Curat pe termen lung. | Zona înghețată în șase locuri de scriere (și tot în cele cinci de citire, pentru datele vechi), plus rescrierea datelor. |

**Propun A**, ca BUG nou (numărul îl dă Claude chat: BUG-40 e luat), cu testul întâi: un document al cărui loc e scris în bază ca pe Windows și unul al cărui loc e scris ca pe Linux se descarcă amândouă, pe orice mașină rulează testul; la fel un atașament de ofertă și unul de comandă. Commit separat, înaintea repetiției. Repetiția îl dovedește pe drumul adevărat (R5: un PDF făcut la birou, descărcat de pe server), iar verificarea „fișierele numite în bază se găsesc pe disc” rămâne în `muta-datele` ca plasă.

**Tot aici, de știut:** propunerile de import țin, în descrierea fișierelor încărcate, calea întreagă de pe calculatorul din birou (`D:\…`). Softul nu o citește nicăieri (am căutat); se mută ca text și nu strică nimic. O spun ca să nu fie o surpriză în date.

## 10. Punctul 45 al fișei

- **Regula 44 a.** `muta-datele` e operație de la început: merge până la capăt — sau până la oprirea ei curată — și fără legătură, cu jurnal pe server; `restaureaza --pune-deoparte` și restaurarea sunt deja așa. Testul cu ieșirea închisă la mijloc e pe lista de la punctul 1. În jurnal nu ajunge nimic din date: scripturile scriu doar numărători și sume.
- **Oprirea citirii procesorului și rezumatul celor 48 de ore** (pasul lăsat de planul S35). Când se împlinesc cele 48 de ore de la pornirea urmăririi — oriunde ar cădea în S36 —: `pe-server.sh proba-c rezumat`, apoi `pe-server.sh proba-c opreste`; fișierul urmăririi de la birou primește numele lui adevărat și se comite; rândurile C1 și C2 din `docs/verificari/S35-proba.md` se completează, cu opririle anunțate (repetiția, mutarea) numărate separat. După `opreste`, pe server rămâne programată doar copia de noapte (`stare` o arată). **Dacă ziua mutării cade înaintea împlinirii lor**, nu le aștept: mutarea se face, iar opririle ei se notează. Hotărârea asupra furnizorului rămâne a lui Claude chat și a lui Ionuț, din aceste cifre.
- **Contul de probă al lui Ionuț și parola pusă de el.** Trăiesc doar în datele de probă. La ziua mutării (pasul 4) datele de probă sunt puse deoparte: contul și parola lui dispar din aplicație odată cu ele — rămân în baza pusă deoparte, nefolosite, până hotărăște Ionuț ștergerea. După mutare Ionuț intră cu contul și parola lui de la birou. La fel dispar toate conturile de probă și contul de măsurătoare: de aceea `proba-b` și `date-de-proba` refuză pe serverul cu date reale (punctul 1), iar parola de măsurătoare din setările serverului rămâne fără cont — o las acolo, nefolosită (nu deschide nimic).
- Sesiunile nu se mută: după mutare, fiecare intră din nou, cu parola lui obișnuită.

## 11. Opririle, ce se comite și ce rămâne

| Oprirea | Ce | Ce arăt |
|---|---|---|
| 0 | BUG-39 (commit separat); îndreptarea de la punctul 9, dacă se hotărăște (commit separat); scripturile mutării cu testele lor (commit separat). Fără server. | cifrele suitelor, suita din arhivă pe commitul nou, `/api/sanatate` al instanței de lucru |
| 1 | Versiunea nouă trimisă pe server (cu copia dinaintea actualizării); repetiția. | `S36-repetitia.md` |
| 2 | Ziua mutării, până la raport. | `S36-mutarea.md` |
| 3 | După „Merge”: înghețarea, prima copie, `origin/main`, rezumatul celor 48 de ore (când se împlinesc). | JURNAL, ARH §9 / §13, PLAN |

- Între opriri aștept verificarea lui Claude chat. Între pașii 7 și 9 ai zilei mutării aștept verificarea raportului.
- Până la semnul „date reale”, o versiune ajunge pe server fără push; după, doar ce e pe GitHub.
- **Ce rămâne pe server la sfârșit:** datele reale, cu semnul lor; copiile (de noapte, dinaintea actualizărilor); datele de probă puse deoparte; jurnalele operațiilor; programată — doar copia de noapte.
- **Ce rămâne la birou:** softul înghețat, cu baza lui neatinsă; folderul de copii, cu tragerea zilnică; exportul, până hotărăște Ionuț; depozitul, pentru dezvoltare pe baza de test.

## 12. Ce are de făcut Ionuț

| Când | Ce | Cât |
|---|---|---|
| Înainte | Hotărârile de mai jos. Mesajul de pornire al lui S36, cu acordul pentru citirea bazei de lucru și a folderului ei de date, în ziua mutării. | — |
| Repetiția (R8) | Intră o dată cu contul lui de probă, să vadă că merge ca înainte. | 1 min |
| Ziua mutării | Spune că nu se mai lucrează la birou; face exportul prin Remote Desktop și îl pune în folderul hotărât; după raport — intră, deschide câteva oferte, un PDF vechi, un formular, un PDF nou; dezactivează contul de test; spune „Merge”; închide cele două ferestre ale softului de la birou (sau îmi spune să o fac eu). | cam o oră, cu așteptările |
| După | Hotărăște ce se face cu exportul de la birou și, când vrea, cu datele de probă puse deoparte. | — |

## De hotărât

1. **Locul fișierelor scris ca pe Windows (punctul 9):** îndreptarea A (softul citește ambele scrieri; zona înghețată se deschide în cinci locuri, câte un rând), B sau C — și numărul de BUG. Fără una dintre ele, mutarea nu are rost să înceapă.
2. **BUG-39:** nume unic (propun) sau refuzul celei de-a doua cereri; și dacă regula se pune și la aviz, nota de retur și formularul Bilka (zonă înghețată).
3. **Exportul repetiției vine de la birou** (date de probă scrise pe Windows), cu un script de export din linia de comandă care refuză orice bază cu o firmă care nu e de probă — sau altfel.
4. **Unde pune Ionuț exportul și cum îl face:** prin Remote Desktop, pe calculatorul din birou, în `D:\ROOFDATA-COPII\mutare\` — sau alt loc. Și ce se întâmplă cu fișierul după mutare (propun: îl șterge sau îl păstrează Ionuț; eu nu îl șterg).
5. **Câmpurile goale devenite „necompletate” (punctul 2):** dacă apar în datele reale, mutarea trece cu raportul care le numește — sau se oprește până se îndreaptă exportul. Propun: trece, dacă e singura diferență și e arătată întreagă; hotărârea se ia pe raportul repetiției.
6. **Cine oprește instanța de lucru de la birou la înghețare:** Ionuț, prin Remote Desktop (propun) — sau eu, la cuvântul lui.
7. **Înghețarea mai tare:** softul însuși refuză să pornească pe baza de lucru cât există semnul de înghețare (o schimbare mică în soft) — sau ajunge `pornire.cmd` (propun: ajunge).
8. **Restaurarea adevărată a unei copii, în repetiție (R7):** o fac, ca serverul să revină exact la starea lui S35 și ca drumul să fie dovedit înaintea datelor reale — cu prețul a încă unui set de date de probă pus deoparte (D2). Sau repetiția se oprește la R6.
9. **Datele de probă puse deoparte (D1, D2, apoi D3):** rămân pe server până hotărăște Ionuț; dacă vrea să le șteargă după mutare, drumul se scrie atunci, la cuvântul lui (script nu se face).
10. **Ordinea față de cele 48 de ore:** mutarea nu le așteaptă (punctul 10) — confirm doar că așa rămâne.
