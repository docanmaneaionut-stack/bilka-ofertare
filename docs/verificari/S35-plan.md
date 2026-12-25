# S35 — planul lui Code: softul pe server, cu date de probă (F1)

24 decembrie 2026, adus la zi la 25 decembrie 2026 · Scris de Claude Code, după `docs/FISA-SERVER.md` **v1.8** (capitolele 5, 6, 7, 8.1 și capitolul 10, punctele 37, 40 și **43–44**), `docs/ANALIZA-FURNIZOR-SERVER.md` v1.3 (capitolul 5) și `docs/PREGATIRE-FAZA-3.md` v2.11. Planul a fost verificat și aprobat (fișa, capitolul 10, punctul 42); aici e **adus la cele opt hotărâri de la punctul 43** — mai ales 5 (versiunea stricată cu bună știință) și 7 (oprirea 1 legată de oprirea 2) — și la precizarea despre măsurătoarea B. Ce s-a schimbat față de planul aprobat e adunat la sfârșit, în „Hotărârile”. **Planul S36 e alt document** (`docs/verificari/S36-plan.md`). **Doar plan — scris fără nicio legătură la server.**

> **Adus a doua oară la zi pe 25 decembrie 2026, după `docs/FISA-SERVER.md` v1.9, capitolul 10, punctele 48 și 51.** Planul e aprobat. Trei lucruri s-au schimbat: (1) **da** la dovada regulii 44 a prin închiderea legăturii în timpul instalării versiunii stricate (punctul 13); (2) **ordonarea bazei e de acum o setare a serverului** (`BAZA_ORDONARE`, implicit `und`): la S35 rămâne `und`, iar ce se face cu diferențele din liste hotărăște Ionuț, pe exemple (punctul 8); (3) **ordinea**: oprirea 0 a lui S36 (BUG-39, BUG-41, scripturile mutării, punctul 50) s-a făcut **înaintea** lui S35, ca testele de pe server să ruleze pe versiunea care va purta datele reale — S36, oprirea 0 → verificarea ei → „Boot” → **S35** → S36, opririle 1–3.

> **Adus la `docs/FISA-SERVER.md` v1.11, capitolul 10, punctele 52–56 (25 decembrie 2026, la prânz).** Planul rămâne cum e; se schimbă doar opririle: **un singur drum** — S35 întreg (opririle 1, 2 și 3), apoi completările de la punctele 53 și 54 și oprirea 1 a lui S36, cu o singură verificare a lui Claude chat la sfârșit (punctul 56.1). Unde planul spune „mă opresc și aștept verificarea”, are ultimul cuvânt punctul 56: drumul se oprește doar la ce e scris la 56.3 și nu se oprește pentru ce e la 56.2. Ionuț e chemat o singură dată, la sfârșit, după R7 (56.4): atunci intră cu parola din fișier, își pune parola lui, face cele zece minute de pe telefon (D) și cele două capturi „Server și copii”; fișierul cu parola i se trimite când sunt gata datele de probă, necitit. Push-ul îl face Code după fiecare raport, la cuvântul lui Ionuț din mesajul de pornire. Rapoartele: `S35-server-gol.md`, `S35-aplicatia.md`, `S35-proba.md`. **Cum merge drumul:** oprirea 1 e făcută; oprirea 2 s-a oprit la pasul 4, după regula 56.3 (`S35-aplicatia.md`). O abatere de la plan, văzută pe server: A4 se măsoară după prima instalare, nu pe serverul gol (acolo nu ascultă nimeni la 443).

## Pe scurt

- **Trei opriri**, ca în capitolul 5 al fișei: (1) serverul gol; (2) aplicația cu date de probă; (3) copiile și proba. **Oprirea 1 se leagă de oprirea 2 dacă iese fără nicio abatere** (hotărârea 7; ce înseamnă „abatere” e scris la oprirea 1) — raportul ei se scrie și se comite oricum. **După oprirea 2 și după oprirea 3 mă opresc**: raport, commit, comanda de push pentru Ionuț, și aștept verificarea.
- **„Oprirea 0” e făcută**: cele cinci unelte de verificare (versiunile imaginilor în `stare.sh`, capturile, PDF-urile pe perechi, listele ordonate, sarcina programată) au fost scrise cu testele lor ca a doua completare a lui S34 (fișa, punctul 44), împreună cu cele patru îndreptări găsite la verificare. La S35 nu se mai scrie cod înainte de „Boot”. *(Adus la zi: între timp s-a scris cod — oprirea 0 a lui S36, înaintea lui S35, punctul 51. Versiunea trimisă pe server la S35 e deci cea cu BUG-39, BUG-41, scripturile mutării, regula „o singură operație odată” și ordonarea ca setare.)*
- **Cam o zi de lucru**, fără nicio așteptare: cele 48 de ore de urmărire pornesc la oprirea 3 și merg în fundal — S35 se închide fără ele (punctul 40). La sfârșit serverul rămâne pornit, cu datele de probă, până la S36. Ionuț are de făcut patru lucruri scurte (tabelul de la sfârșit).
- **La S35, nimic din datele reale nu ajunge pe server.** Baza de lucru și instanța de lucru (4000 / 5173) rămân neatinse; după fiecare oprire întreb `/api/sanatate` al instanței de lucru.
- **Trei lucruri pe care le spun de la început**, fiindcă schimbă felul în care se lucrează:
  - La birou nu e nimeni. Tot ce „rulează într-o fereastră” pe calculatorul din birou îl pornesc eu, din aplicația Claude; dacă se repornește calculatorul, se oprește tot ce ține de birou până redeschide cineva aplicația (punctul 4).
  - Parola de început a contului de probă al lui Ionuț **nu trece prin textul sesiunii**: ajunge la el ca fișier trimis de aplicație, pe care eu nu îl citesc (punctul 6).
  - Pagina „Server și copii” e doar a lui Admin general, iar eu nu am și nu cer un asemenea cont: cele două capturi ale ei le face Ionuț (punctul 7).

## Ce nu fac în S35

- Nu cer și nu primesc nicio parolă. Nu rulez `pune-cheia` (e doar al lui Ionuț). Nu înlocuiesc amprenta serverului.
- Nu fac nimic pe server în afara scripturilor din `instalare/pe-server/`, rulate prin `instalare/de-la-birou/pe-server.sh`. Singura comandă scrisă de mână e cea de întoarcere din a doua sesiune, la punctul 3, și e scrisă aici dinainte.
- Nu restaurez nimic peste date, nu șterg volume, baze sau copii, nu reinstalez serverul din panou.
- Nu instalez nimic pe calculatorul din birou. Folderul de copii și sarcina programată se fac cu acordul lui Ionuț, dat la 24.12.2026 (punctul 9) — și doar la oprirea 3.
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
- legătura cade în timpul unei operații (`pregateste-sistemul`, instalarea, o copie, o restaurare, datele de probă): operația **nu s-a oprit** — de la a doua completare merge desprinsă de legătură, cu jurnal pe server. Nu pornesc nimic din nou: întâi `pe-server.sh intretinere ultima-operatie` (îi arată jurnalul și, dacă încă merge, o urmărește până la capăt), apoi `pe-server.sh stare`. Abia după ce știu cum s-a încheiat hotărăsc dacă pasul se rulează din nou;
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

## „Oprirea 0” — făcută, ca a doua completare a lui S34

Uneltele de verificare ale lui S35 sunt în depozit, cu testele lor (`server/tests/adm-s34f.test.ts`); nimic din ele nu atinge softul.

| Ce | Cum se pornește | Unde se folosește |
|---|---|---|
| Versiunile exacte ale imaginilor care merg (PostgreSQL, Caddy, Node) | `pe-server.sh stare` | oprirea 2, pașii 3 și 9 |
| Capturile de pe adresa publică | `bash instalare/de-la-birou/capturi.sh docs/verificari/S35-capturi` | oprirea 2, pasul 8 |
| PDF-urile pe perechi și listele ordonate | `bash instalare/de-la-birou/perechi.sh docs/verificari/S35-pdf docs/verificari/S35-proba` | oprirea 2, pașii 6–7 |
| Sarcina zilnică de la birou | `bash instalare/de-la-birou/programeaza-tragerea.sh pune \| stare \| scoate` | oprirea 3, pasul 4 — **scrisă și testată, nerulată până atunci** |
| Jurnalul operațiilor | `pe-server.sh intretinere ultima-operatie`, `pe-server.sh intretinere operatii` | oricând cade legătura; oprirea 3, pasul 8 |

Tot de la a doua completare: operațiile de pe server nu mai depind de legătură; versiunea care n-a pornit nu rămâne pe disc; copia de noapte dinaintea primei instalări iese curat; `proba-b` notează și `memory.peak`.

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

De știut: `pregateste-sistemul` pune și programarea copiei de noapte (03:00). Dacă între oprirea 1 și oprirea 2 trece o noapte, copia de la 03:00 nu are încă ce copia: o spune și iese curat, fără niciun rând „esuata” (a doua completare, 44 c). În `pe-server.sh stare` se vede doar ca ultimă operație, încheiată cu bine.

**Legarea de oprirea 2 (hotărârea 7).** Raportul opririi 1 îl scriu și îl comit oricum. Merg mai departe fără să aștept doar dacă oprirea 1 a ieșit **fără nicio abatere**, adică: niciun pas nu a picat și nu a fost rulat a doua oară; niciun script nu a trebuit îndreptat; dovada „cu parolă nu, cu cheia da” a ieșit întocmai; `stare` nu arată nimic neașteptat; A1–A4 au ieșit toate „trece” față de praguri (aritmetică, fără judecată). La orice altceva — și o cifră între praguri e „altceva” — mă opresc după oprirea 1, cu raportul, și aștept. Repornirea cerută de sistem (pasul 6) nu e abatere: e prevăzută.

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
| 1 | Instalarea (construiește imaginea, baza cu ordonarea din setarea serverului — `BAZA_ORDONARE`, pusă pe `und` de `pregateste-sistemul` —, migrările, pornirea) | `bash instalare/de-la-birou/trimite-versiunea.sh <commit>` |
| 2 | HTTPS, din afară | `curl -sS -o /dev/null -w '%{http_code} %{ssl_verify_result}\n' https://app.roofdata.ro/api/sanatate`; antetele: `curl -sSI https://app.roofdata.ro/` |
| 3 | Starea, cu versiunile imaginilor | `bash instalare/de-la-birou/pe-server.sh stare` |
| 4 | Suita și etaloanele, pe server | `bash instalare/de-la-birou/pe-server.sh teste` |
| 5 | Datele de probă + parola de început a lui Ionuț | punctul 6 |
| 6 | PDF-urile pe perechi | `bash instalare/de-la-birou/perechi.sh docs/verificari/S35-pdf docs/verificari/S35-proba` (punctul 8) |
| 7 | Listele ordonate | aceeași comandă ca la pasul 6 |
| 8 | Capturile | `bash instalare/de-la-birou/capturi.sh docs/verificari/S35-capturi` (punctul 7) |
| 9 | Versiunea de Caddy fixată în compunere, commit, instalare din nou | punctul 11 |
| 10 | D — cele zece minute ale lui Ionuț, de pe telefon | — |

- **Pasul 4 înaintea pasului 5**: prima rulare a testelor construiește imaginea de teste (o singură dată pe versiune), pe care o folosește apoi și `date-de-proba`. Testele rulează pe baza lor (`…_test`), nu pe a aplicației.
- **Ce aștept de la pasul 4** e scris în `docs/verificari/S34-suita-din-arhiva.md`: aceleași teste ca în rularea de la birou din așezarea imaginii, cu aceleași sărite. Orice altă cădere ține de Linux (nume de fișiere, ordonare, căi, Chrome) și se explică una câte una, în raport.
- Fără `verifica:formular` (cere Excel).
- **Pasul 10** se leagă de pasul 5: Ionuț e oricum pe telefon pentru parolă. După ce a intrat: o ofertă de probă, un PDF, un formular Bilka — și îmi scrie dacă merge ca la birou. E pe lista de dinaintea mutării (capitolul 8.1), deci nu se lasă pentru mai târziu.

Raportul: `docs/verificari/S35-aplicatia.md` — ce s-a instalat (commitul), certificatul și antetele, cifrele suitei față de rularea din arhivă, PDF-urile și listele (diferențele, toate), capturile.

### 6. Parola de început a contului de probă al lui Ionuț

- **Cum ajunge la el, o singură dată.** Rulez `pe-server.sh date-de-proba` cu toată ieșirea trimisă într-un fișier din folderul proiectului, cu nume neurmărit de git (`*.log`): în textul sesiunii nu apare nimic din ea. Eu citesc doar codul de ieșire al comenzii. Fișierul i-l trimit lui Ionuț prin aplicație (ca fișier, nu ca text) și **nu îl citesc**; el îl deschide, intră la `https://app.roofdata.ro`, își pune parola lui (contul e marcat „parola trebuie schimbată”) și îmi scrie doar „am intrat”. Apoi șterg fișierul de la birou. Pe server, fișierul de parole e șters de script imediat după ce parola a fost arătată. De la a doua completare, generarea datelor merge ca operație, cu jurnal pe server — iar **parola nu trece prin jurnal**: e arătată după operație, direct pe ieșirea comenzii (deci doar în fișierul de mai sus). Dacă legătura cade înainte de a fi arătată, fișierul de parole rămâne pe server (citibil doar de root) și `pe-server.sh date-de-proba parola` o arată o singură dată — tot într-un fișier, la fel.
- **Unde nu ajunge:** în textul sesiunii, în JURNAL, în rapoarte, în git, în chatul cu Claude chat. Din clipa în care Ionuț și-a pus parola lui, cea de început nu mai deschide nimic.
- **Hotărât (punctul 43.6):** fișierul trimis prin aplicație, necitit de Code. Fișierul trece prin aplicația Claude, ca orice fișier atașat — nu prin textul conversației. E parola de început a unui cont de probă, pe date de probă, care moare la prima intrare.
- **Dacă fișierul nu ajunge la el prin aplicație:** îi spun unde e pe calculatorul din birou, iar Ionuț îl deschide acolo, prin Remote Desktop. **Nu se afișează în sesiune.**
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
| Lista ofertelor | da | da | Code — contul de măsurătoare |
| O ofertă (oferta lungă de probă) | da | da | Code — contul de măsurătoare, cu parola luată din mediul comenzii |
| „Server și copii” | da | da | **Ionuț** (hotărârea 4) — cu contul lui de probă: una pe ecran lat, una de pe telefon, la oprirea 3, după prima copie și prima tragere (ca pagina să aibă ce arăta). Mi le trimite în sesiune, iar eu le pun în `docs/verificari/S35-capturi/`; nu conțin nimic secret |

- Capturile lui Code se fac cu Chrome-ul adus deja de puppeteer la birou — fără instalări —, cu `capturi.sh`. Merg în `docs/verificari/S35-capturi/`. Scriptul verifică pe drum și ce se vede doar pe adresa publică: pagina vine pe HTTPS, intrarea merge, la 390 px nimic nu iese din lățimea ecranului.
- Ce pot dovedi eu despre „Server și copii” fără cont: testul paginii (`adm-s34b`) rulează pe server în suita de la pasul 4, iar fișierele de stare din care citește pagina se văd în `pe-server.sh stare`.
- Fără cont Admin general de probă pentru capturi (hotărârea 4).

### 8. PDF-urile pe perechi și listele ordonate

- **Fără instalări:** `pdf-parse` e deja printre pachetele de lucru ale serverului la birou (îl folosesc testele documentelor). O singură comandă face tot: `perechi.sh <folderul-PDF-urilor> <folderul-listelor>`.
- **PDF-urile** (hotărârea 3). Aceleași trei documente ale unei oferte lungi de probă — **oferta, oferta detaliată și tabelul de facturare** —, cerute cu același script și același cont de măsurătoare:
  - la birou: pe o instanță de test făcută pe loc (portul 4010), pe o schemă goală cu „test” în nume, cu datele de probă — ștearsă la sfârșit, ca la rularea de referință din S34. Baza de lucru nu e atinsă. Programul merge aici cum merge softul azi la birou (fără construire): documentul se face în același cod, cu același Chrome;
  - pe server: prin `https://app.roofdata.ro` (scriptul face acolo o ofertă lungă nouă, în firma de probă).
  Perechile se salvează în `docs/verificari/S35-pdf/` (`…-birou.pdf`, `…-server.pdf`), cu `comparatie.txt` lângă ele. Comparate automat: numărul de pagini și textul, pagină cu pagină; fiecare rând diferit e arătat (și cele așteptate — numărul ofertei), nu ascuns. Restul îl compară Claude chat, din ochi.
- **Listele.** Aceleași interogări, la birou (pe schema de test de mai sus) și pe server (`pe-server.sh liste-ordonate`, doar citire, din containerul aplicației): numele produselor, ale clienților și ale firmelor, ordonate de bază — plus o listă fixă de 51 de nume „cu probleme” (diacritice, cratimă, apostrof, cifre, litere mari și mici), ordonată de fiecare bază. Rezultatele, în `docs/verificari/S35-proba/liste-birou.txt` și `liste-server.txt`, cu `comparatie.txt`. Orice diferență se arată, cu locul ei și cu amândouă rândurile; ce se face cu ea hotărăsc Claude chat și Ionuț.
- **De știut dinainte** (văzut la încercarea uneltei, la birou): baza de la birou ordonează după regulile Windows-ului pentru engleză (`English_United States.1252`), nu după ICU. Pe server ordonarea e cea hotărâtă în fișă. **Mă aștept deci la diferențe în liste** — de pildă la birou „Tigla” stă înaintea lui „țiglă”, iar numele cu cratimă și cu spațiu se așază altfel. Nu sunt o greșeală a serverului; le arăt pe toate, iar hotărârea e a lui Claude chat și a lui Ionuț.
- **Hotărât (punctul 48 și 50 c):** `und` rămâne alegerea pentru S35, iar listele comparate arată diferențele. Regulile Windows-ului pentru engleză nu există pe Linux, deci „exact ca la birou” nu se poate cere bazei de pe server; ce se face cu diferențele hotărăște **Ionuț, pe exemple** (a cerut „alfabetul ca la birou”). De aceea ordonarea e de acum o setare: `pe-server.sh intretinere ordonarea` o arată (setarea și ce poartă baza), iar `pe-server.sh intretinere ordonarea <valoare>` o schimbă — baza o primește la următoarea ei facere din nou (`--pune-deoparte`), adică cel târziu la mutarea datelor reale, **fără reinstalarea serverului**. La S35 arăt în raport și rândul „Ordonarea bazei” din `stare`. Dacă Ionuț vrea să vadă listele și cu altă ordonare (de pildă `ro`), o pot arăta pe baza restaurării de probă, fără să ating baza aplicației.

## Oprirea 3 — copiile și proba (cam trei ore; cele 48 de ore pornesc la sfârșit și nu se așteaptă)

| # | Pasul | Comanda |
|---|---|---|
| 1 | Cheile copiilor și folderul de copii (cu acord) | `bash instalare/de-la-birou/cheia-copiilor.sh <folderul-de-copii>` |
| 2 | O copie de noapte, pornită de mână și văzută reușind | `bash instalare/de-la-birou/pe-server.sh copie noapte`, apoi `pe-server.sh stare` |
| 3 | Tragerea la birou, cu confirmare | `bash instalare/de-la-birou/trage-copia.sh` |
| 4 | Sarcina programată zilnică (cu acord) | `bash instalare/de-la-birou/programeaza-tragerea.sh pune` |
| 5 | O copie făcută și restaurată de probă (C4) | `bash instalare/de-la-birou/pe-server.sh proba-c restaurare` |
| 6 | Măsurătoarea B, pe server — la rând, cu serverul liniștit; ora se notează | `bash instalare/de-la-birou/pe-server.sh proba-b` |
| 7 | Măsurătoarea B, de la birou | `bash instalare/de-la-birou/masoara-b.sh <fișier.json>` |
| — | Cele două capturi „Server și copii” ale lui Ionuț (îl chem eu, în sesiune) | punctul 7 |
| 8 | **Revenirea singură a instalării, cu o versiune stricată cu bună știință** (hotărârea 5) | punctul 13 |
| 9 | Repornirea intenționată (C3) | `bash instalare/de-la-birou/urmareste-48h.sh repornire <fișier>` |
| 10 | Pornirea celor 48 de ore (C1) — **S35 se închide aici, fără să le aștepte** | `bash instalare/de-la-birou/urmareste-48h.sh <fișier> 48` |
| — | Când se împlinesc cele 48 de ore (după S35): rezumatul și oprirea măsurării — pas trecut în planul S36 | `pe-server.sh proba-c rezumat`, apoi `pe-server.sh proba-c opreste` |

De spus în raport, la pasul 4 (hotărârea 1): sarcina zilnică merge **doar cât e cineva intrat în contul Windows**; după o repornire a calculatorului din birou, tragerile se opresc până intră cineva în cont.

Raportul S35: `docs/verificari/S35-proba.md`, cu un singur tabel (ce s-a măsurat, valoarea, pragul, „trece” / „nu trece”) pentru A, B (cu ora fiecărei rulări și cu memoria — vârful citit din două în două secunde și `memory.peak`, vârful ținut de sistem de la pornirea containerului), repornire și restaurarea de probă, plus ce a rămas pe server după versiunea stricată (punctul 13); valorile brute lângă el, în `docs/verificari/S35-proba/`. Cifrele serverului stau lângă cele din `S34-proba-birou.md`, în milisecunde și ca raport. **Rândurile C1 și C2 rămân goale, cu „în curs, se împlinesc la …”**, și se completează când trec cele 48 de ore; hotărârea asupra furnizorului o iau atunci Claude chat și Ionuț, înaintea plății a doua (23.01.2027).

### 4. Cele 48 de ore

- **Ce fereastră, cine o pornește.** La birou nu e nimeni, deci o pornesc eu: un tab în panoul Terminal al aplicației Claude, cu comanda de la pasul 10. Nu e o sarcină programată și nu instalează nimic; ține cât e deschisă aplicația. Cer aplicației să țină calculatorul treaz pe durata urmăririi — fără a schimba vreo setare a Windows-ului.
- **Unde scrie.** Într-un fișier cu nume neurmărit de git (`docs/verificari/S35-proba/c1-urmarire.log`), ca `trimite-versiunea` să nu fie blocat de un fișier care crește — cu atât mai mult cu cât peste el vine S36. La sfârșit îl salvez cu numele lui adevărat și îl comit.
- **De ce sesiune ține.** Fereastra e a sesiunii S35. Sesiunea rămâne deschisă (nearhivată) până se împlinesc cele 48 de ore, chiar dacă S36 se lucrează în altă sesiune.
- **Dacă se repornește calculatorul din birou** (Windows, curent): urmărirea se oprește și nu poate fi repornită până redeschide cineva aplicația Claude. Când se poate, o pornesc din nou pe același fișier, cu orele rămase. Golul se vede în fișier (rânduri lipsă) și se raportează ca „calculatorul din birou oprit”, nu ca oprire a serverului. Pentru gol, dovada că serverul a mers vine de pe server: citirea procesorului are un rând pe minut și acolo, iar `stare.sh` arată de când e pornit serverul și de când merg containerele. Dacă golurile trec de două ore cu totul, prelungesc urmărirea cu atât.
- **Dacă biroul rămâne fără internet:** rândurile fără răspuns poartă „birou-fara-internet” și nu se pun pe seama serverului (decizia 36).
- **Când începe și când se termină.** Citirea procesorului luat de vecini (C2) pornește la oprirea 1 și merge până se încheie urmărirea din afară (de aceea 96 de ore la pornire). Urmărirea din afară (C1) începe la sfârșitul opririi 3, după versiunea stricată și după repornirea intenționată, și se oprește singură după 48 de ore. **Nu se așteaptă**: S35 se închide cu ele mergând.
- **Cine le oprește.** C1 se oprește singură. C2 o opresc eu când s-a împlinit fereastra (`proba-c rezumat`, apoi `proba-c opreste`), în sesiunea care e atunci în lucru — pasul e trecut și în planul S36, ca să nu rămână uitat; până atunci `stare` arată măsurarea ca programată. Tot atunci completez rândurile C1 și C2 din raport.
- **Peste mutarea datelor (S36).** Mutarea oprește aplicația cu bună știință (punerea deoparte a datelor de probă, restaurarea, versiunile trimise). Fiecare asemenea oprire o notez, cu ora de început și de sfârșit, în `docs/verificari/S35-proba/c1-opriri-anuntate.txt`; la rezumat, minutele fără răspuns din aceste intervale se numără separat și nu se pun pe seama furnizorului. Citirea procesorului (C2) nu e atinsă de mutare.
- **Ce se mai face pe server în acest timp:** tot ce cere lucrul — copia de noapte, tragerea zilnică, versiunile trimise, repetiția și mutarea de la S36, apoi lucrul adevărat. Nimic nu se amână de dragul măsurătorii: ce oprește aplicația se notează ca oprire anunțată (mai sus). Singurul lucru pe care îl țin în afara ferestrei, cât se poate, e suita de teste rulată pe server — încarcă procesorul și ar strica citirea C2; dacă trebuie rulată, notez și ora ei.

### 5. Ordinea și ora măsurătorilor

| Măsurătoarea | Când | Cu ce grijă |
|---|---|---|
| A1–A3 (mașina, discul, procesorul) | oprirea 1, după repornire, pe serverul gol | nimic altceva nu rulează |
| A4 (drumul de la birou) | imediat după A1–A3 | 100 de încercări |
| C2 (procesorul luat de vecini) | de la sfârșitul opririi 1 până la sfârșitul probei | merge singură, pe server |
| C4 (copie restaurată de probă) | oprirea 3, după copii și după tragere | înaintea lui B, ca B să nu prindă o copie în mers |
| B pe server | oprirea 3, **la rând** — după copii și după restaurarea de probă, fără să aștepte orele 10–17; **ora se notează** | serverul liniștit: nicio construire, nicio suită, nicio copie în mers; scriptul notează și memoria, cu `memory.peak` |
| B de la birou | imediat după B pe server, în aceeași oră; ora se notează | nimic mare în descărcare la birou |
| Versiunea stricată cu bună știință | după B, înaintea repornirii | oprește aplicația cel mult două-trei minute; nu cade în cele 48 de ore |
| C3 (repornirea) | după versiunea stricată | se măsoară de la birou: timpul până răspunde din nou aplicația |
| C1 (48 de ore) | pornește după C3, la sfârșitul opririi 3; merge în fundal | punctul 4 |
| D (Ionuț, telefon) | oprirea 2, imediat după ce și-a pus parola | îl chem eu, în sesiune |

- Dacă o cifră de la B cade între praguri (de 1,5 – 2 ori), fac a doua rulare **la altă oră**, înaintea pornirii celor 48 de ore, și le arăt pe amândouă, fiecare cu ora ei. Nu aleg eu cea mai bună.
- **Înaintea mutării datelor rămân, toate în S35:** A, B, repornirea intenționată, restaurarea de probă, revenirea singură a instalării și cele zece minute ale lui Ionuț (capitolul 8.1).
- Pragurile nu le judec eu: raportul pune valoarea lângă prag; „trece” / „nu trece” e aritmetică, iar hotărârea e a lui Claude chat și a lui Ionuț.

### 9. Locul 2 — folderul de copii și sarcina programată

**Acordul lui Ionuț pentru cele două lucruri de pe calculatorul din birou e dat** (24.12.2026, 23:12 — fișa, capitolul 10, punctul 43.1):

1. **Folderul de copii: `D:\ROOFDATA-COPII\`** — pe același disc cu proiectul, în afara lui. În el: copiile criptate trase de pe server, inelul de chei `gpg` al copiilor (cu cheia privată, fără frază) și jurnalul tragerilor. Nu trebuie să fie un folder sincronizat în vreun nor și nu trebuie împărțit în rețea: cine are folderul poate citi copiile. La început verific doar că discul are loc (citire). În folderul `.ssh` al contului apare, lângă cheia lui Code, cheia care poate doar trage copii. De la S36 în acest folder vor sta copiile datelor reale: e încă un motiv să nu fie sincronizat nicăieri.
2. **O sarcină programată a Windows-ului, zilnică, la 07:30** („Roofdata — trage copia”): rulează `trage-copia.sh` cu `bash`-ul venit cu Git, sub contul lui Ionuț, doar când e intrat în cont (fără nicio parolă ținută de Windows), și pornește la prima ocazie dacă la 07:30 calculatorul era oprit. Se pune și se scoate cu un script din depozit (`programeaza-tragerea.sh pune | scoate | stare`). Nu cere repornire.

- Cu amândouă acordurile date, se fac pașii 1–4 ai opririi 3. `programeaza-tragerea.sh` e scris și testat cu un martor în locul programatorului de sarcini al Windows-ului; **prima lui rulare adevărată e pasul 4** — dacă Windows nu primește sarcina, mă opresc și spun (tragerea rămâne de mână până se îndreaptă).
- Cât ține o tragere, pe ecranul calculatorului din birou stă o fereastră neagră (câteva zeci de secunde, la 07:30). Ce scrie fiecare tragere se adună în `trageri.log`, în folderul de copii.
- Cheia de criptare se face la birou, în folderul de copii, și nu se afișează: spun doar unde e fișierul. Înaintea etapei B, o copie a ei ajunge într-un loc sigur al lui Ionuț (fișa, capitolul 6) — nu acum.

### 13. Revenirea singură a instalării, cu o versiune stricată cu bună știință (hotărârea 5)

La oprirea 3, după măsurătoarea B și **înaintea pornirii celor 48 de ore**. Ține cam un sfert de oră; aplicația e oprită cel mult două-trei minute.

| # | Pasul | Comanda |
|---|---|---|
| 1 | Starea dinainte, de pus lângă cea de după | `pe-server.sh stare`; `pe-server.sh intretinere spatiu` |
| 2 | Ramura de probă, din commitul care merge pe server — **nu pe `main`** | `git switch -c proba/versiune-stricata <commitul-bun>` |
| 3 | Un singur commit, care doar nu pornește: în `instalare/Dockerfile`, comanda de pornire a aplicației arată spre un fișier care nu există. **Fără migrări, fără nicio schimbare în soft.** | `git commit` pe ramura de probă |
| 4 | Înapoi pe `main`, înainte de trimitere | `git switch main` |
| 5 | Trimiterea, după numele commitului | `bash instalare/de-la-birou/trimite-versiunea.sh <commitul-stricat>` |
| 6 | Ce a rămas pe server | `pe-server.sh intretinere ultima-operatie`; `pe-server.sh stare`; `pe-server.sh intretinere spatiu` |
| 7 | Uneltele de pe server, aduse la loc | `bash instalare/de-la-birou/trimite-versiunea.sh <commitul-bun> --doar-uneltele` |
| 8 | Ramura de probă, ștearsă; nu se împinge | `git branch -D proba/versiune-stricata` |

- **Ce trebuie să se vadă la pasul 5:** imaginea se construiește; copia dinaintea actualizării se face; migrările nu au nimic de aplicat; după comutare aplicația nu răspunde sănătos în 90 de secunde; instalarea **revine singură** la versiunea dinainte, care răspunde din nou sănătos; apoi **șterge** folderul, imaginea și arhiva versiunii stricate; comanda iese cu eroare (așa și trebuie).
- **Ce arată raportul (punctul 44 b):** versiunea care merge e tot cea bună; în `versiuni/` nu e folderul celei stricate; imaginea ei nu mai e; arhiva ei nu mai e; `versiuni-nepornite.txt` e gol; copia dinaintea actualizării a rămas (e una dintre cele 3 păstrate); spațiul de pe disc dinainte și de după. Dacă ceva din versiunea stricată a rămas, o spun și nu șterg nimic de mână.
- **De ce pasul 7:** `trimite-versiunea` înlocuiește uneltele de pe server (`unelte/`) cu cele ale versiunii trimise înainte de a porni instalarea — după o instalare căzută, ele rămân ale versiunii stricate. Ramura de probă schimbă doar `Dockerfile`, deci scripturile sunt aceleași; pasul 7 le aduce oricum la commitul bun, ca pe server să nu rămână nimic din ramura de probă.
- **Dacă versiunea dinainte NU mai răspunde după revenire:** mă opresc pe loc și spun. Nu șterg nimic (nici scriptul nu șterge în acest caz), nu trimit nimic din nou; `pe-server.sh stare` și jurnalul aplicației în raport.
- **În plus față de hotărârea 5 — hotărât: da (punctul 48).** la pasul 5 închid cu bună știință legătura de la birou în timpul construirii imaginii (opresc comanda pornită de mine), apoi citesc `pe-server.sh intretinere ultima-operatie`. Așa se dovedește pe serverul adevărat și regula 44 a: instalarea merge până la capăt fără legătură, iar jurnalul ei e întreg. E momentul cel mai ieftin pentru această dovadă — o versiune de aruncat, pe date de probă, înaintea celor reale. Dacă operația s-ar dovedi că moare odată cu legătura, mă opresc și spun: e o îndreptare de făcut înaintea mutării. Tot aici se vede și regula nouă „o singură operație odată” (punctul 50 b): cât merge instalarea rămasă fără legătură, o a doua operație pornită de la birou e refuzată și spune care e în lucru; o arăt o dată, cu `pe-server.sh copie actualizare`, care trebuie să fie refuzată.
- Depozitul: schimbarea de ramură atinge doar `instalare/Dockerfile`; instanța de lucru de la birou nu vede nimic (urmărește `server/src`). `/api/sanatate` al ei, întrebat după.

## 10. Ce se comite și când

- `trimite-versiunea` refuză cu modificări necomise, deci **înaintea fiecărei trimiteri depozitul e curat**. Versiunea de pe server e mereu un commit de pe `main`, notat în raport.
- După fiecare oprire: raportul, valorile brute, capturile, JURNAL — un commit de documente (și după oprirea 1, chiar dacă merg legat mai departe).
- Orice îndreptare de script găsită pe server: commit aparte, cu testul ei, înainte de a pleca pe server.
- Fișierele care cresc în timpul probei poartă nume neurmărite de git (`*.log`) până la sfârșit.
- La sfârșit: raportul final, ARH §9 / §13, JURNAL, Status în PLAN.
- Ramura de probă a versiunii stricate (punctul 13) nu ajunge pe `main`, nu se împinge și se șterge la sfârșitul pasului.
- **Push-ul rămâne al lui Ionuț**: la fiecare oprire îi las comanda. La S35, trimiterea unei versiuni pe server nu are nevoie de push; de la mutarea datelor, pe server ajunge doar ce e pe GitHub (capitolul 8.6 — ține de S36).

## 11. Ce rămâne pe server la sfârșit

- **Serverul rămâne pornit, cu datele de probă, până la S36.** Nu se oprește din panou între sesiuni: e închis (doar cheia, firewall), iar cele 48 de ore se măsoară pe el.
- **Merge:** baza (PostgreSQL 17.11), aplicația (commitul notat în raport), proxy-ul (Caddy) — toate repornesc singure. Firewall: 22, 80, 443. Intrare doar cu cheia.
- **Programat:** copia de noapte (03:00), actualizările de securitate ale sistemului și — până se împlinesc cele 48 de ore — citirea procesorului de la proba C. După ce o opresc (punctul 4), rămân doar primele două.
- **Conturi:** cele de probă. Contul lui Ionuț, cu parola pusă de el; celelalte, cu parole pe care nu le știe nimeni, afară de contul de măsurătoare (parola lui e în setările serverului). Toate dispar din aplicație la S36, când datele de probă se pun deoparte.
- **Pe disc:** datele de probă; copiile (cel mult 7 de noapte și 3 dinaintea actualizărilor); cel mult 3 versiuni — **nimic din versiunea stricată** (folderul, imaginea și arhiva ei sunt șterse de revenire; raportul arată); arhivele primite; jurnalele operațiilor (ultimele 40, citibile doar de root, fără nicio parolă în ele); valorile brute ale probei; baza de test a suitei și imaginea de teste; ce a fost pus deoparte, doar dacă s-a ajuns la drumul de la punctul 6.
- **Versiunea de Caddy.** Compunerea cere azi `caddy:2` (ultima din seria 2). La oprirea 2 citesc versiunea exactă primită (`stare.sh`), o scriu în `compose.yml` și în raport, comit și instalez din nou — ca proxy-ul să nu se mai schimbe singur la o construire viitoare. A doua instalare dovedește și copia dinaintea actualizării, cerută înaintea mutării (capitolul 8.1).
- **La birou rămân:** fișierele proiectului din `.ssh` (legătura, amprenta, cheia lui Code, cheia de tragere, locul folderului de copii); folderul de copii `D:\ROOFDATA-COPII\` și sarcina programată zilnică.

## 12. Cât ține fiecare oprire și ce are de făcut Ionuț

| Când | Cât ține | Ce are de făcut Ionuț |
|---|---|---|
| Înainte | — | Pornește serverul din panou („Boot”) și scrie că e pornit. (Acordurile de la punctul 9 sunt date.) |
| Oprirea 1 | cam o oră | Nimic — doar să poată fi găsit dacă mă opresc. Dacă iese fără nicio abatere, merg legat în oprirea 2. |
| Oprirea 2 | cam trei ore | **Citirea parolei** (5 minute, când îl chem): deschide fișierul trimis, intră, își pune parola lui, scrie „am intrat”. Apoi **cele zece minute de pe telefon** (D): o ofertă de probă, un PDF, un formular Bilka; îmi scrie dacă merge ca la birou. |
| Oprirea 3 | cam trei ore și jumătate | **Două capturi „Server și copii”** (2 minute, când îl chem): una pe ecran lat, una de pe telefon, trimise în sesiune. |
| La sfârșit | — | Push (comanda i-o las la fiecare oprire). |
| Cele 48 de ore | în fundal, peste S36 | Nimic. Hotărârea asupra furnizorului, cu Claude chat, când vin cifrele. |

- Din timpul lui Ionuț, S35 cere deci doar: „Boot”, citirea parolei, cele zece minute de pe telefon (punctul 40) și cele două capturi.
- Calculatorul din birou trebuie să rămână pornit, cu aplicația Claude deschisă și **cu cineva intrat în contul Windows**, pe toată durata — și după: de la mutare, pe el se trag zilnic copiile, iar sarcina zilnică merge doar așa.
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
| Ordonarea bazei; facerea unei baze goale cu ordonarea din setare; `intretinere ordonarea` | oprirea 2, pașii 1 și 7; restaurarea de probă — oprirea 3 |
| O singură operație odată (recunoașterea operației în lucru, pe Linux); așteptarea copiei de noapte | oprirea 3, pasul 8 (punctul 13) |
| Certificatul, antetele, jurnalul proxy-ului | oprirea 2, pasul 2 |
| `pregateste-sistemul` de la un capăt la altul | oprirea 1 |
| Instalarea; păstrarea ultimelor 3 versiuni | oprirea 2 (două instalări: pașii 1 și 9) |
| Revenirea singură la eșec; versiunea care n-a pornit nu rămâne pe disc; operația merge și fără legătură | oprirea 3, pasul 8 (punctul 13) |
| Sarcina zilnică primită de Windows; tragerea la ora ei | oprirea 3, pasul 4; prima tragere de la 07:30 — în prima dimineață a ferestrei |
| Copia programată, geamăna, tragerea cu confirmare, restaurarea de probă | oprirea 3, pașii 1–5; copia de la 03:00 — în prima noapte a ferestrei |
| Cifrele A, B, C; `memory.peak` | opririle 1 și 3 |

**Ce nu se dovedește la S35 și spun de acum:**

- `restaureaza --pune-deoparte` pe Docker adevărat, restaurarea adevărată (într-o bază și un folder goale) și `restore` rulat în imagine: la S35 se face doar restaurarea de probă — afară de drumul de la punctul 6. Se dovedesc la **repetiția mutării**, la S36 (capitolul 8.3), tot pe date de probă.
- **Revenirea la o versiune dinainte, cerută de om** (`trimite-versiunea.sh <commitul-dinainte>`, cu o versiune care pornește, dar e greșită): la S35 se dovedește doar revenirea singură, la eșec (punctul 13).
- `seed` rulat în imagine (datele de probă se fac cu `date-de-proba`, nu cu `seed`); oprirea la semnal a programului în container, măsurată.

## Hotărârile (FISA-SERVER v1.8, capitolul 10, punctul 43) și unde se văd în plan

| # | Hotărârea | Unde |
|---|---|---|
| 1 | Acordul lui Ionuț pentru folderul `D:\ROOFDATA-COPII\` și pentru sarcina zilnică de la 07:30 — **dat** (24.12.2026, 23:12). În raport se spune că sarcina merge doar cât e cineva intrat în contul Windows. | punctul 9; oprirea 3, pasul 4 |
| 2 | „Oprirea 0” — făcută ca a doua completare a lui S34. | „Oprirea 0” |
| 3 | Cele trei PDF-uri: oferta, oferta detaliată, tabelul de facturare. | punctul 8 |
| 4 | Capturile „Server și copii” le face Ionuț (una lat, una telefon), la oprirea 3. Fără cont Admin general de probă. | punctul 7 |
| 5 | Revenirea singură a instalării, cu o versiune stricată cu bună știință — la S35, oprirea 3, înaintea celor 48 de ore; ramură de probă, fără migrări; ramura se șterge și nu se împinge. | punctul 13 |
| 6 | Parola de început: fișier trimis prin aplicație, necitit de Code; altfel, Ionuț îl deschide la birou, prin Remote Desktop. Nu se afișează în sesiune. | punctul 6 |
| 7 | Oprirea 1 se leagă de oprirea 2 dacă iese fără nicio abatere; după oprirea 2 și după oprirea 3, oprire și verificare. | „Pe scurt”; oprirea 1 |
| 8 | Planul S36 se scrie acum. | `docs/verificari/S36-plan.md` |

**Cele două precizări:** măsurătoarea B se face la rând, cu serverul liniștit, fără să aștepte orele 10–17, cu ora notată; o cifră între praguri cere a doua rulare, la altă oră (punctul 5).

**Singurul lucru rămas de hotărât a fost hotărât (punctul 48): da** — regula 44 a se dovedește pe serverul adevărat, prin închiderea legăturii în timpul instalării versiunii stricate (punctul 13). **Nu mai e nimic de hotărât înaintea lui S35.** Ce ține de mutarea datelor (scripturile ei, repetiția de pe server) e în planul S36 și vine după S35 (punctul 51).
