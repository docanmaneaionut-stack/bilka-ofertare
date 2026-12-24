# S35 — planul lui Code: softul pe server, cu date de probă (F1)

24 decembrie 2026 · Scris de Claude Code, după `docs/FISA-SERVER.md` **v1.7** (capitolele 5, 6, 7, 8.1 și capitolul 10, punctele 37 și 40), `docs/ANALIZA-FURNIZOR-SERVER.md` v1.3 (capitolul 5) și `docs/PREGATIRE-FAZA-3.md` v2.10. Fișa a trecut de la v1.6 la v1.7 cât scriam planul (hotărârea lui Ionuț despre ordine: după S35 vine S36, mutarea datelor reale); planul e adus la v1.7. **Planul S36 nu e aici** — e alt document (`docs/verificari/S36-plan.md`, punctul 41). **Doar plan — scris fără nicio legătură la server.** De verificat de Claude chat înainte ca Ionuț să pornească serverul.

## Pe scurt

- **Trei opriri**, ca în capitolul 5 al fișei: (1) serverul gol; (2) aplicația cu date de probă; (3) copiile și proba. La fiecare oprire: raport, commit, comanda de push pentru Ionuț — și mă opresc până primesc „mai departe”.
- **Înaintea lor, o oprire 0, tot fără server**: cinci unelte mici de verificare care lipsesc azi din depozit (capturile, PDF-urile pe perechi, listele ordonate, versiunile imaginilor în `stare.sh`, sarcina programată). Le scriu cu test, le comit, abia apoi cer „Boot”. *(De hotărât de Claude chat: aici sau ca o a doua completare înainte de S35 — vezi „De hotărât”.)*
- **Cam o zi și jumătate de lucru**, fără nicio așteptare: cele 48 de ore de urmărire pornesc la oprirea 3 și merg în fundal — S35 se închide fără ele (punctul 40). La sfârșit serverul rămâne pornit, cu datele de probă, până la S36. Ionuț are de făcut patru lucruri scurte (tabelul de la sfârșit).
- **La S35, nimic din datele reale nu ajunge pe server.** Baza de lucru și instanța de lucru (4000 / 5173) rămân neatinse; după fiecare oprire întreb `/api/sanatate` al instanței de lucru.
- **Trei lucruri pe care le spun de la început**, fiindcă schimbă felul în care se lucrează:
  - La birou nu e nimeni. Tot ce „rulează într-o fereastră” pe calculatorul din birou îl pornesc eu, din aplicația Claude; dacă se repornește calculatorul, se oprește tot ce ține de birou până redeschide cineva aplicația (punctul 4).
  - Parola de început a contului de probă al lui Ionuț **nu trece prin textul sesiunii**: ajunge la el ca fișier trimis de aplicație, pe care eu nu îl citesc (punctul 6).
  - Pagina „Server și copii” e doar a lui Admin general, iar eu nu am și nu cer un asemenea cont: cele două capturi ale ei le face Ionuț (punctul 7).

## Ce nu fac în S35

- Nu cer și nu primesc nicio parolă. Nu rulez `pune-cheia` (e doar al lui Ionuț). Nu înlocuiesc amprenta serverului.
- Nu fac nimic pe server în afara scripturilor din `instalare/pe-server/`, rulate prin `instalare/de-la-birou/pe-server.sh`. Singura comandă scrisă de mână e cea de întoarcere din a doua sesiune, la punctul 3, și e scrisă aici dinainte.
- Nu restaurez nimic peste date, nu șterg volume, baze sau copii, nu reinstalez serverul din panou.
- Nu instalez nimic pe calculatorul din birou. Folderul de copii și sarcina programată se fac doar cu acordul lui Ionuț, cerut mai jos.
- Nu ating `mot/`, zona documentelor (BUG-39), baza de lucru, fișierele etalon. Fără migrări.
- Nu schimb un test ca să treacă pe server fără să spun: fiecare cădere se explică întâi.

## 1. Ce se face când un pas pică

**Mă opresc pe loc și spun — fără a doua încercare — la:**

| Ce se întâmplă | Ce fac |
|---|---|
| Amprenta nu se potrivește („REMOTE HOST IDENTIFICATION HAS CHANGED”, „Host key verification failed”) | Stop. Nu scot amprenta veche, nu primesc una nouă. Arăt mesajul întreg. |
| Intrarea cu cheia e refuzată („Permission denied”) | Stop. Nu cer parola nimănui. Legăturile sunt cu `BatchMode`: `ssh` nu întreabă și nu trimite nicio parolă. |
| Orice ar cere o parolă, o frază sau un răspuns la tastatură (pe server sau la birou) | Stop. |
| `date-de-proba` pică după ce a început să scrie | Stop: a doua rulare e refuzată oricum pe o bază care nu mai e goală. Drumul de întoarcere e cel de la punctul 6 și se face doar cu „da”. |
| Un pas ar șterge sau ar suprascrie date | Stop. |
| După schimbarea SSH, intrarea nouă cu cheia nu merge | Întoarcerea din a doua sesiune (punctul 3), apoi stop. |

**Încerc o dată din nou, apoi mă opresc:**

- serverul nu răspunde la legătură (abia pornit): până la 3 încercări, la un minut; apoi întreb dacă e pornit;
- legătura cade în timpul lui `pregateste-sistemul` (scriptul se poate rula din nou: fiecare pas se uită întâi dacă mai are ceva de făcut);
- o descărcare pică la construirea imaginii (pachete, Chrome);
- certificatul nu vine din prima: citesc jurnalul proxy-ului (`pe-server.sh intretinere jurnal proxy`) și adresa (`nslookup app.roofdata.ro`); cel mult o repornire a proxy-ului — nu îl repornesc în buclă (furnizorul de certificate limitează cererile).

**Cum se îndreaptă un script care se dovedește greșit pe server:** niciodată cu mâna pe server. Îndreptarea se face în depozit (testul întâi, unde se poate), se comite, pleacă cu `trimite-versiunea.sh <commit> --doar-uneltele` și pasul se rulează din nou. Fiecare asemenea îndreptare e trecută în raportul opririi.

**Dacă `instaleaza-versiunea` revine singură:** citesc de ce (o spune scriptul), nu trimit aceeași versiune a doua oară.

## 2. Legătura

1. Ionuț pornește serverul („Boot”) și scrie că e pornit.
2. `bash instalare/de-la-birou/leaga-serverul.sh <adresa>` — cu **adresa de la prima legătură** (cea numerică din capitolul 5 al fișei), nu cu `app.roofdata.ro` și nu cu numele dat de furnizor: amprenta e ținută, în fișierul proiectului din `.ssh`, pe acea adresă.
3. Fără a mă lega: `ssh-keygen -l -f ~/.ssh/known_hosts_roofdata_app` — amprenta din fișier trebuie să fie cea notată în JURNAL la 24.12.2026.
4. Prima legătură: `ssh -F ~/.ssh/config_roofdata_app roofdata-app whoami` → `root`. Altceva → punctul 1.
5. `nslookup app.roofdata.ro` — trebuie să dea adresa serverului (altfel certificatul nu va veni la oprirea 2).

## Oprirea 0 — în depozit, înaintea serverului

Unelte mici de verificare, fiecare cu testul scris întâi; nimic din ele nu atinge softul. Suita întreagă verde, commit.

| Ce | De ce |
|---|---|
| `stare.sh` arată versiunile exacte ale imaginilor care merg (PostgreSQL, Caddy — `caddy version`) | punctul 11: versiunea de Caddy primită se fixează apoi în compunere |
| capturi pe adresa publică, cu contul de măsurătoare, parola luată din mediul comenzii (ca la `masoara-b.sh`) | punctul 7 |
| `pdf-perechi`: aceleași trei documente, făcute la birou și pe server; comparare cu `pdf-parse` | punctul 8 |
| `liste-ordonate`: aceleași interogări, la birou și pe server (pe server, un script nou în `pe-server/`, doar citire) | punctul 8 |
| `programeaza-tragerea.sh pune \| scoate \| stare` — sarcina zilnică de la birou | punctul 9; se rulează doar cu acordul lui Ionuț |

## Oprirea 1 — serverul gol (cam o oră)

| # | Pasul | Comanda (din depozit, în Git Bash) |
|---|---|---|
| 1 | Legătura | punctul 2 |
| 2 | Scripturile serverului, fără instalare | `bash instalare/de-la-birou/trimite-versiunea.sh <commit> --doar-uneltele` |
| 3 | A doua sesiune, deschisă și lăsată deschisă | punctul 3 |
| 4 | Pregătirea sistemului | `bash instalare/de-la-birou/pe-server.sh pregateste-sistemul app.roofdata.ro` |
| 5 | Dovada: cu parolă nu, cu cheia da | punctul 3 |
| 6 | Repornirea, dacă sistemul o cere | `bash instalare/de-la-birou/pe-server.sh intretinere reporneste-serverul` |
| 7 | Starea serverului gol | `bash instalare/de-la-birou/pe-server.sh stare` |
| 8 | Proba A, pe server | `bash instalare/de-la-birou/pe-server.sh proba-a` |
| 9 | Proba A4, drumul de la birou | `bash instalare/de-la-birou/proba-a4.sh <fișier>` |
| 10 | Pornirea citirii procesorului luat de vecini | `bash instalare/de-la-birou/pe-server.sh proba-c porneste 96` |

De știut: `pregateste-sistemul` pune și programarea copiei de noapte (03:00). Dacă între oprirea 1 și oprirea 2 trece o noapte, copia de la 03:00 nu are încă ce copia (nu e instalată nicio versiune) și se oprește cu acest mesaj. E așteptat; arăt în raport ce a lăsat în urmă (`pe-server.sh stare`).

Raportul: `docs/verificari/S35-server-gol.md` — ce a pus `pregateste-sistemul` (lista lui de la sfârșit), dovada de la pasul 5 (mesajele, fără nicio parolă), dacă a fost nevoie de repornire, cifrele A1–A4 față de praguri, îndreptările făcute scripturilor.

### 3. Pregătirea sistemului

- **A doua sesiune.** Înainte de pasul 4 deschid un tab în panoul Terminal al aplicației Claude — vizibil lui Ionuț — cu `ssh -F ~/.ssh/config_roofdata_app roofdata-app` și îl las deschis până după dovadă. Nu rulez nimic în el. Dacă după schimbarea SSH o legătură nouă cu cheia nu mai merge, din el se scoate schimbarea — `rm /etc/ssh/sshd_config.d/00-ofertare.conf && systemctl reload ssh` — și mă opresc. *(Dacă panoul Terminal nu se poate folosi din sesiune, spun înainte de pasul 4 și nu merg mai departe fără a doua sesiune.)*
- **De ce riscul e mic:** `pregateste-sistemul` închide intrarea cu parolă abia după ce vede o cheie a lui root, verifică setările noi cu `sshd -t` înainte de a le încărca și se oprește dacă `sshd` încă primește parole. Intrarea cu cheia nu e atinsă.
- **Dovada „cu parolă nu, cu cheia da”, fără nicio parolă:**
  - cu cheia: o legătură **nouă** — `ssh -F ~/.ssh/config_roofdata_app roofdata-app whoami` → `root`;
  - cu parolă: `ssh -F /dev/null -o BatchMode=yes -o PubkeyAuthentication=no -o PreferredAuthentications=password,keyboard-interactive -o StrictHostKeyChecking=yes -o UserKnownHostsFile=~/.ssh/known_hosts_roofdata_app root@<adresa> true` → trebuie să fie refuzată cu `Permission denied (publickey)`. În paranteză serverul spune ce mai primește: doar cheia. Cu `BatchMode`, `ssh` nu întreabă nimic și nu trimite nicio parolă — nu există nicio parolă în joc;
  - pe server: `pregateste-sistemul` însuși citește setarea în vigoare (`sshd -T`) și se oprește dacă intrarea cu parolă n-a rămas închisă.
- **Repornirea.** `pregateste-sistemul` spune la sfârșit dacă sistemul cere repornire. Dacă o cere, o fac **atunci** — înaintea probei A și înaintea instalării: pasul 6, apoi aștept legătura (o încercare la 10 secunde, cel mult 5 minute) și pasul 7, care nu mai trebuie să arate „cere o repornire”. A doua sesiune se închide singură la repornire; nu mai e nevoie de ea.
- Parola de root e înlocuită de script cu una aleatoare, pe care n-o știe nimeni. Secretele serverului se nasc acolo și nu apar în ieșirea comenzilor.

## Oprirea 2 — aplicația cu date de probă (cam trei ore)

| # | Pasul | Comanda |
|---|---|---|
| 1 | Instalarea (construiește imaginea, baza cu ordonarea hotărâtă, migrările, pornirea) | `bash instalare/de-la-birou/trimite-versiunea.sh <commit>` |
| 2 | HTTPS, din afară | `curl -sS -o /dev/null -w '%{http_code} %{ssl_verify_result}\n' https://app.roofdata.ro/api/sanatate`; antetele: `curl -sSI https://app.roofdata.ro/` |
| 3 | Starea, cu versiunile imaginilor | `bash instalare/de-la-birou/pe-server.sh stare` |
| 4 | Suita și etaloanele, pe server | `bash instalare/de-la-birou/pe-server.sh teste` |
| 5 | Datele de probă + parola de început a lui Ionuț | punctul 6 |
| 6 | PDF-urile pe perechi | punctul 8 |
| 7 | Listele ordonate | punctul 8 |
| 8 | Capturile | punctul 7 |
| 9 | Versiunea de Caddy fixată în compunere, commit, instalare din nou | punctul 11 |
| 10 | D — cele zece minute ale lui Ionuț, de pe telefon | — |

- **Pasul 4 înaintea pasului 5**: prima rulare a testelor construiește imaginea de teste (o singură dată pe versiune), pe care o folosește apoi și `date-de-proba`. Testele rulează pe baza lor (`…_test`), nu pe a aplicației.
- **Ce aștept de la pasul 4** e scris în `docs/verificari/S34-suita-din-arhiva.md`: aceleași teste ca în rularea de la birou din așezarea imaginii, cu aceleași sărite. Orice altă cădere ține de Linux (nume de fișiere, ordonare, căi, Chrome) și se explică una câte una, în raport.
- Fără `verifica:formular` (cere Excel).
- **Pasul 10** se leagă de pasul 5: Ionuț e oricum pe telefon pentru parolă. După ce a intrat: o ofertă de probă, un PDF, un formular Bilka — și îmi scrie dacă merge ca la birou. E pe lista de dinaintea mutării (capitolul 8.1), deci nu se lasă pentru mai târziu.

Raportul: `docs/verificari/S35-aplicatia.md` — ce s-a instalat (commitul), certificatul și antetele, cifrele suitei față de rularea din arhivă, PDF-urile și listele (diferențele, toate), capturile.

### 6. Parola de început a contului de probă al lui Ionuț

- **Cum ajunge la el, o singură dată.** Rulez `pe-server.sh date-de-proba` cu toată ieșirea trimisă într-un fișier din folderul proiectului, cu nume neurmărit de git (`*.log`): în textul sesiunii nu apare nimic din ea. Eu citesc doar codul de ieșire al comenzii. Fișierul i-l trimit lui Ionuț prin aplicație (ca fișier, nu ca text); el îl deschide, intră la `https://app.roofdata.ro`, își pune parola lui (contul e marcat „parola trebuie schimbată”) și îmi scrie doar „am intrat”. Apoi șterg fișierul de la birou. Pe server, fișierul de parole e șters de script imediat.
- **Unde nu ajunge:** în textul sesiunii, în JURNAL, în rapoarte, în git, în chatul cu Claude chat. Din clipa în care Ionuț și-a pus parola lui, cea de început nu mai deschide nimic.
- **De știut și de hotărât:** fișierul trimis trece prin aplicația Claude, ca orice fișier atașat — nu prin textul conversației, dar nici „din mână în mână”. E parola de început a unui cont de probă, pe date de probă, care moare la prima intrare. Dacă Claude chat sau Ionuț vor altfel, singura cale fără aplicație e ca Ionuț să citească fișierul chiar pe calculatorul din birou, când ajunge acolo — până atunci contul lui rămâne nefolosit, iar capturile lui se amână.
- **Dacă fișierul nu ajunge la el prin aplicație:** îi spun unde e pe calculatorul din birou și aștept. Nu o afișez în sesiune decât dacă Ionuț o cere atunci, cu bună știință.
- **Dacă se pierde** (fișier șters înainte de a fi citit, parolă greșită): nimeni nu o mai poate afla, iar alt Admin general cu parolă cunoscută nu există. Datele fiind doar de probă, se fac din nou, prin scripturi și fără nicio ștergere — cu „da”-ul lui Ionuț:
  1. `pe-server.sh restaureaza --pune-deoparte` (datele de probă de acum sunt puse deoparte);
  2. `trimite-versiunea.sh <commit>` (migrările pe baza goală, aplicația pornită);
  3. din nou acest punct.
  Ce a fost pus deoparte rămâne pe server până hotărăște Ionuț; `stare.sh` îl arată.
- Parola contului de măsurătoare (`agent1@proba.local`) e alta: stă doar în fișierul de setări al serverului și ajunge la scripturi prin mediul comenzii, fără afișare.

### 7. Capturile de pe adresa publică

| Captura | Ecran lat | 390 px | Cine, cu ce cont |
|---|---|---|---|
| Pagina de intrare | da | da | Code — fără cont |
| O ofertă (oferta lungă de probă) | da | da | Code — contul de măsurătoare, cu parola luată din mediul comenzii |
| „Server și copii” | da | da | **Ionuț** — cu contul lui de probă: una de pe Surface, una de pe telefon, la oprirea 3, după prima copie și prima tragere (ca pagina să aibă ce arăta). Mi le trimite în sesiune; nu conțin nimic secret |

- Capturile lui Code se fac cu Chrome-ul adus deja de puppeteer la birou — fără instalări. Merg în `docs/verificari/S35-capturi/`.
- Ce pot dovedi eu despre „Server și copii” fără cont: testul paginii (`adm-s34b`) rulează pe server în suita de la pasul 4, iar fișierele de stare din care citește pagina se văd în `pe-server.sh stare`.
- Varianta în care le-aș face tot eu cere un cont Admin general de probă cu parola în setările serverului — o schimbare în datele de probă. Nu o propun: un cont cu toate drepturile, pe o adresă publică, doar pentru două capturi.

### 8. PDF-urile pe perechi și listele ordonate

- **Fără instalări:** `pdf-parse` e deja printre pachetele de lucru ale serverului la birou (îl folosesc testele documentelor); listele se compară cu `diff` din Git Bash.
- **PDF-urile.** Aceleași trei documente ale ofertei lungi de probă — oferta, oferta detaliată și tabelul de facturare *(dacă Claude chat vrea alte trei, le schimb)* —, cerute cu același script și același cont de măsurătoare:
  - la birou: pe instanța de test pornită ca pe server, pe baza de test cu datele de probă (ca la rularea de referință din S34), oprită la sfârșit;
  - pe server: prin `https://app.roofdata.ro`.
  Perechile se salvează în `docs/verificari/S35-pdf/` (`…-birou.pdf`, `…-server.pdf`). Comparate automat: numărul de pagini și textul, pagină cu pagină. Diferențele așteptate (ora generării, numărul documentului) sunt arătate și ele, nu ascunse. Restul îl compară Claude chat, din ochi.
- **Listele.** Aceleași interogări, la birou (pe baza de test cu datele de probă) și pe server: numele produselor, ale clienților și ale firmelor, ordonate de bază — plus o listă fixă de nume „cu probleme” (diacritice, cratimă, apostrof, cifre, litere mari și mici), ordonată de fiecare bază. Rezultatele, în `docs/verificari/S35-proba/liste-birou.txt` și `liste-server.txt`; `diff` între ele. Orice diferență se arată, cu exemple; ce se face cu ea hotărăsc Claude chat și Ionuț.

## Oprirea 3 — copiile și proba (cam trei ore; cele 48 de ore pornesc la sfârșit și nu se așteaptă)

| # | Pasul | Comanda |
|---|---|---|
| 1 | Cheile copiilor și folderul de copii (cu acord) | `bash instalare/de-la-birou/cheia-copiilor.sh <folderul-de-copii>` |
| 2 | O copie de noapte, pornită de mână și văzută reușind | `bash instalare/de-la-birou/pe-server.sh copie noapte`, apoi `pe-server.sh stare` |
| 3 | Tragerea la birou, cu confirmare | `bash instalare/de-la-birou/trage-copia.sh` |
| 4 | Sarcina programată zilnică (cu acord) | `bash instalare/de-la-birou/programeaza-tragerea.sh pune` |
| 5 | O copie făcută și restaurată de probă (C4) | `bash instalare/de-la-birou/pe-server.sh proba-c restaurare` |
| 6 | Măsurătoarea B, pe server | `bash instalare/de-la-birou/pe-server.sh proba-b` |
| 7 | Măsurătoarea B, de la birou | `bash instalare/de-la-birou/masoara-b.sh <fișier.json>` |
| 8 | Repornirea intenționată (C3) | `bash instalare/de-la-birou/urmareste-48h.sh repornire <fișier>` |
| 9 | Pornirea celor 48 de ore (C1) — **S35 se închide aici, fără să le aștepte** | `bash instalare/de-la-birou/urmareste-48h.sh <fișier> 48` |
| — | Când se împlinesc cele 48 de ore (după S35): rezumatul și oprirea măsurării | `pe-server.sh proba-c rezumat`, apoi `pe-server.sh proba-c opreste` |

Raportul S35: `docs/verificari/S35-proba.md`, cu un singur tabel (ce s-a măsurat, valoarea, pragul, „trece” / „nu trece”) pentru A, B, repornire și restaurarea de probă; valorile brute lângă el, în `docs/verificari/S35-proba/`. Cifrele serverului stau lângă cele din `S34-proba-birou.md`, în milisecunde și ca raport. **Rândurile C1 și C2 rămân goale, cu „în curs, se împlinesc la …”**, și se completează când trec cele 48 de ore; hotărârea asupra furnizorului o iau atunci Claude chat și Ionuț, înaintea plății a doua (23.01.2027).

### 4. Cele 48 de ore

- **Ce fereastră, cine o pornește.** La birou nu e nimeni, deci o pornesc eu: un tab în panoul Terminal al aplicației Claude, cu comanda de la pasul 9. Nu e o sarcină programată și nu instalează nimic; ține cât e deschisă aplicația. Cer aplicației să țină calculatorul treaz pe durata urmăririi — fără a schimba vreo setare a Windows-ului.
- **Unde scrie.** Într-un fișier cu nume neurmărit de git (`docs/verificari/S35-proba/c1-urmarire.log`), ca `trimite-versiunea` să nu fie blocat de un fișier care crește — cu atât mai mult cu cât peste el vine S36. La sfârșit îl salvez cu numele lui adevărat și îl comit.
- **De ce sesiune ține.** Fereastra e a sesiunii S35. Sesiunea rămâne deschisă (nearhivată) până se împlinesc cele 48 de ore, chiar dacă S36 se lucrează în altă sesiune.
- **Dacă se repornește calculatorul din birou** (Windows, curent): urmărirea se oprește și nu poate fi repornită până redeschide cineva aplicația Claude. Când se poate, o pornesc din nou pe același fișier, cu orele rămase. Golul se vede în fișier (rânduri lipsă) și se raportează ca „calculatorul din birou oprit”, nu ca oprire a serverului. Pentru gol, dovada că serverul a mers vine de pe server: citirea procesorului are un rând pe minut și acolo, iar `stare.sh` arată de când e pornit serverul și de când merg containerele. Dacă golurile trec de două ore cu totul, prelungesc urmărirea cu atât.
- **Dacă biroul rămâne fără internet:** rândurile fără răspuns poartă „birou-fara-internet” și nu se pun pe seama serverului (decizia 36).
- **Când începe și când se termină.** Citirea procesorului luat de vecini (C2) pornește la oprirea 1 și merge până se încheie urmărirea din afară (de aceea 96 de ore la pornire). Urmărirea din afară (C1) începe la sfârșitul opririi 3, după repornirea intenționată, și se oprește singură după 48 de ore. **Nu se așteaptă**: S35 se închide cu ele mergând.
- **Cine le oprește.** C1 se oprește singură. C2 o opresc eu când s-a împlinit fereastra (`proba-c rezumat`, apoi `proba-c opreste`), în sesiunea care e atunci în lucru — pasul e trecut și în planul S36, ca să nu rămână uitat; până atunci `stare` arată măsurarea ca programată. Tot atunci completez rândurile C1 și C2 din raport.
- **Peste mutarea datelor (S36).** Mutarea oprește aplicația cu bună știință (punerea deoparte a datelor de probă, restaurarea, versiunile trimise). Fiecare asemenea oprire o notez, cu ora de început și de sfârșit, în `docs/verificari/S35-proba/c1-opriri-anuntate.txt`; la rezumat, minutele fără răspuns din aceste intervale se numără separat și nu se pun pe seama furnizorului. Citirea procesorului (C2) nu e atinsă de mutare.
- **Ce se mai face pe server în acest timp:** tot ce cere lucrul — copia de noapte, tragerea zilnică, versiunile trimise, repetiția și mutarea de la S36, apoi lucrul adevărat. Nimic nu se amână de dragul măsurătorii: ce oprește aplicația se notează ca oprire anunțată (mai sus). Singurul lucru pe care îl țin în afara ferestrei, cât se poate, e suita de teste rulată pe server — încarcă procesorul și ar strica citirea C2; dacă trebuie rulată, notez și ora ei.

### 5. Ordinea și ora măsurătorilor

| Măsurătoarea | Când | Cu ce grijă |
|---|---|---|
| A1–A3 (mașina, discul, procesorul) | oprirea 1, după repornire, pe serverul gol | nimic altceva nu rulează |
| A4 (drumul de la birou) | imediat după A1–A3 | 100 de încercări |
| C2 (procesorul luat de vecini) | de la sfârșitul opririi 1 până la sfârșitul probei | merge singură, pe server |
| B pe server | începutul opririi 3, în orele de lucru (10–17) | serverul liniștit: nicio construire, nicio suită, nicio copie în mers; scriptul notează și memoria |
| B de la birou | imediat după B pe server, în aceeași oră | nimic mare în descărcare la birou |
| C4 (copie restaurată de probă), C3 (repornirea) | după B | C3 se măsoară de la birou: timpul până răspunde din nou aplicația |
| C1 (48 de ore) | pornește după C3, la sfârșitul opririi 3; merge în fundal | punctul 4 |
| D (Ionuț, telefon) | oprirea 2, imediat după ce și-a pus parola | îl chem eu, în sesiune |

- Dacă o cifră de la B cade între praguri (de 1,5 – 2 ori), mai fac o singură rulare la altă oră, înaintea pornirii celor 48 de ore, și le arăt pe amândouă. Nu aleg eu cea mai bună.
- **Înaintea mutării datelor rămân, toate în S35:** A, B, repornirea intenționată, restaurarea de probă și cele zece minute ale lui Ionuț (capitolul 8.1).
- Pragurile nu le judec eu: raportul pune valoarea lângă prag; „trece” / „nu trece” e aritmetică, iar hotărârea e a lui Claude chat și a lui Ionuț.

### 9. Locul 2 — folderul de copii și sarcina programată

**Cer aici acordul lui Ionuț pentru două lucruri pe calculatorul din birou** (fișa, capitolul 9, punctul 3):

1. **Folderul de copii: `D:\ROOFDATA-COPII\`** — pe același disc cu proiectul, în afara lui. În el: copiile criptate trase de pe server, inelul de chei `gpg` al copiilor (cu cheia privată, fără frază) și jurnalul tragerilor. Nu trebuie să fie un folder sincronizat în vreun nor și nu trebuie împărțit în rețea: cine are folderul poate citi copiile. La început verific doar că discul are loc (citire). În folderul `.ssh` al contului apare, lângă cheia lui Code, cheia care poate doar trage copii. De la S36 în acest folder vor sta copiile datelor reale: e încă un motiv să nu fie sincronizat nicăieri.
2. **O sarcină programată a Windows-ului, zilnică, la 07:30** („Roofdata — trage copia”): rulează `trage-copia.sh` cu `bash`-ul venit cu Git, sub contul lui Ionuț, doar când e intrat în cont (fără nicio parolă ținută de Windows), și pornește la prima ocazie dacă la 07:30 calculatorul era oprit. Se pune și se scoate cu un script din depozit (`programeaza-tragerea.sh pune | scoate | stare`). Nu cere repornire.

- **Cu amândouă acordurile:** pașii 1–4.
- **Doar cu folderul:** pașii 1–3; tragerea se pornește de mână.
- **Fără niciun acord:** pașii 1–4 nu se fac. Ca dovadă, o singură tragere, de mână, într-un folder trecător din folderul temporar al sistemului, șters la sfârșit împreună cu cheile lui — spus limpede în raport: locul 2 nu există.
- Cheia de criptare se face la birou, în folderul de copii, și nu se afișează: spun doar unde e fișierul. Înaintea etapei B, o copie a ei ajunge într-un loc sigur al lui Ionuț (fișa, capitolul 6) — nu acum.

## 10. Ce se comite și când

- `trimite-versiunea` refuză cu modificări necomise, deci **înaintea fiecărei trimiteri depozitul e curat**. Versiunea de pe server e mereu un commit de pe `main`, notat în raport.
- Oprirea 0: uneltele de verificare, cu testele lor — un commit, cu suita verde.
- După fiecare oprire: raportul, valorile brute, capturile, JURNAL — un commit de documente.
- Orice îndreptare de script găsită pe server: commit aparte, cu testul ei, înainte de a pleca pe server.
- Fișierele care cresc în timpul probei poartă nume neurmărite de git (`*.log`) până la sfârșit.
- La sfârșit: raportul final, ARH §9 / §13, JURNAL, Status în PLAN.
- **Push-ul rămâne al lui Ionuț**: la fiecare oprire îi las comanda. La S35, trimiterea unei versiuni pe server nu are nevoie de push; de la mutarea datelor, pe server ajunge doar ce e pe GitHub (capitolul 8.6 — ține de S36).

## 11. Ce rămâne pe server la sfârșit

- **Serverul rămâne pornit, cu datele de probă, până la S36.** Nu se oprește din panou între sesiuni: e închis (doar cheia, firewall), iar cele 48 de ore se măsoară pe el.
- **Merge:** baza (PostgreSQL 17.11), aplicația (commitul notat în raport), proxy-ul (Caddy) — toate repornesc singure. Firewall: 22, 80, 443. Intrare doar cu cheia.
- **Programat:** copia de noapte (03:00), actualizările de securitate ale sistemului și — până se împlinesc cele 48 de ore — citirea procesorului de la proba C. După ce o opresc (punctul 4), rămân doar primele două.
- **Conturi:** cele de probă. Contul lui Ionuț, cu parola pusă de el; celelalte, cu parole pe care nu le știe nimeni, afară de contul de măsurătoare (parola lui e în setările serverului). Toate dispar din aplicație la S36, când datele de probă se pun deoparte.
- **Pe disc:** datele de probă; copiile (cel mult 7 de noapte și 3 dinaintea actualizărilor); cel mult 3 versiuni; arhivele primite; valorile brute ale probei; baza de test a suitei și imaginea de teste; ce a fost pus deoparte, doar dacă s-a ajuns la drumul de la punctul 6.
- **Versiunea de Caddy.** Compunerea cere azi `caddy:2` (ultima din seria 2). La oprirea 2 citesc versiunea exactă primită (`stare.sh`), o scriu în `compose.yml` și în raport, comit și instalez din nou — ca proxy-ul să nu se mai schimbe singur la o construire viitoare. A doua instalare dovedește și copia dinaintea actualizării, cerută înaintea mutării (capitolul 8.1).
- **La birou rămân:** fișierele proiectului din `.ssh` (legătura, amprenta, cheia lui Code, cheia de tragere, locul folderului de copii); folderul de copii și sarcina programată — doar cu acord.

## 12. Cât ține fiecare oprire și ce are de făcut Ionuț

| Când | Cât ține | Ce are de făcut Ionuț |
|---|---|---|
| Înainte | — | Răspunde la cele două acorduri de la punctul 9. Pornește serverul din panou („Boot”) și scrie că e pornit. |
| Oprirea 0 | 2–3 ore, fără server | Nimic. |
| Oprirea 1 | cam o oră | Nimic — doar să poată fi găsit dacă mă opresc. |
| Oprirea 2 | cam trei ore | **Citirea parolei** (5 minute, când îl chem): deschide fișierul trimis, intră, își pune parola lui, scrie „am intrat”. Apoi **cele zece minute de pe telefon** (D): o ofertă de probă, un PDF, un formular Bilka; îmi scrie dacă merge ca la birou. |
| Oprirea 3 | cam trei ore | Nimic, dacă acordurile sunt date. *(Dacă se primește propunerea de la punctul 7: două capturi „Server și copii”, 2 minute.)* |
| La sfârșit | — | Push (comanda i-o las la fiecare oprire). |
| Cele 48 de ore | în fundal, peste S36 | Nimic. Hotărârea asupra furnizorului, cu Claude chat, când vin cifrele. |

- Din timpul lui Ionuț, S35 cere deci doar: „Boot”, citirea parolei, acordul pentru copii și cele zece minute de pe telefon (punctul 40) — plus cele două capturi, dacă rămân ale lui.
- Calculatorul din birou trebuie să rămână pornit, cu aplicația Claude deschisă, pe toată durata — și după: de la mutare, pe el se trag zilnic copiile.
- Nu se așteaptă nimic. Singura dată fermă e hotărârea asupra furnizorului: înaintea plății a doua (23.01.2027).

## Unde se dovedește ce n-a putut fi dovedit la birou

Lista e în `instalare/README.md` (ultimul capitol). Pe scurt, unde cade fiecare:

| Ce | Unde |
|---|---|
| Construirea imaginii pe Linux; motoarele Prisma | oprirea 2, pasul 1 |
| Compunerea primită de Docker, sănătatea, repornirea singură, fusul | oprirea 2, pașii 1–3; repornirea — oprirea 3, pasul 8 |
| Memoria sub cinci PDF-uri deodată | oprirea 3, pasul 6 |
| Migrările și datele de probă în imagine | oprirea 2, pașii 1 și 5 |
| Chrome pe Linux, PDF-urile la fel | oprirea 2, pasul 6 |
| Suita și etaloanele pe Linux | oprirea 2, pasul 4 |
| Ordonarea bazei | oprirea 2, pasul 7 |
| Certificatul, antetele, jurnalul proxy-ului | oprirea 2, pasul 2 |
| `pregateste-sistemul` de la un capăt la altul | oprirea 1 |
| Instalarea; păstrarea ultimelor 3 versiuni | oprirea 2 (două instalări: pașii 1 și 9) |
| Copia programată, geamăna, tragerea cu confirmare, restaurarea de probă | oprirea 3, pașii 1–5; copia de la 03:00 — în prima noapte a ferestrei |
| Cifrele A, B, C | opririle 1 și 3 |

**Ce nu se dovedește la S35 și spun de acum:**

- `restaureaza --pune-deoparte` pe Docker adevărat, restaurarea adevărată (într-o bază și un folder goale) și `restore` rulat în imagine: la S35 se face doar restaurarea de probă — afară de drumul de la punctul 6. Se dovedesc la **repetiția mutării**, la S36 (capitolul 8.3), tot pe date de probă.
- **Revenirea singură a instalării la un eșec și revenirea la o versiune dinainte**: ar cere o versiune stricată cu bună știință. Cu datele reale venind imediat după, cred că merită dovedită înaintea mutării, pe datele de probă: un commit de probă care nu pornește, trimis, văzut revenind singur, apoi scos. O pun la „De hotărât”.
- `seed` rulat în imagine (datele de probă se fac cu `date-de-proba`, nu cu `seed`); oprirea la semnal a programului în container, măsurată.

## De hotărât înainte de S35

1. **Acordurile lui Ionuț de la punctul 9**: folderul `D:\ROOFDATA-COPII\` și sarcina programată zilnică de la 07:30.
2. **Oprirea 0**: o fac la începutul lui S35, sau ca o a doua completare, verificată de Claude chat înainte de „Boot”? Propun a doua variantă: serverul nu stă pornit cât scriu cod.
3. **Cele trei PDF-uri** de la punctul 8: oferta, oferta detaliată, tabelul de facturare — sau altele.
4. **Capturile „Server și copii”** făcute de Ionuț (punctul 7) — sau un cont Admin general de probă pentru capturi, pe care nu îl propun.
5. **Revenirea singură a instalării, dovedită cu o versiune stricată cu bună știință** — la S35 (oprirea 3) sau la S36, înaintea mutării; sau deloc. Propun: da, înaintea mutării.
6. **Drumul parolei de început** (punctul 6): fișier trimis prin aplicație, necitit de Code — sau citit de Ionuț doar la birou.
7. **Opriri între opriri**: aștept „mai departe” după fiecare, ca la S34 — sau merg legat de la 1 la 2, dacă oprirea 1 iese fără nicio abatere.
8. **Planul S36** (`docs/verificari/S36-plan.md`, punctul 41) nu e scris: a apărut în fișa v1.7, cât lucram la acest plan, și nu a fost cerut în mesajul lui Ionuț. Îl scriu la cuvântul lui.
