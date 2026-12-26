# Serverul și punerea în funcțiune (roofdata.ro) — pașii de lucru

Versiunea 2.16 · 26 decembrie 2026 · Scris de Claude (chat). Înlocuiește lista din 10 noiembrie (v1.0), adaptată la trei lucruri hotărâte între timp: **(1)** la început softul îl folosești doar tu (PLAN, „Hotărârea lui Ionuț despre punerea în funcțiune”, 23.12.2026); **(2)** serverul se face întâi ca **loc de probă**, fără datele reale, și abia apoi se mută datele pe el; **(3)** la birou nu ajungi — tot ce ai de făcut tu se face de pe telefon sau de pe Surface. **Față de v2.0 (aceeași zi):** domeniul și contul de server rămân pe tine, ca persoană fizică, până hotărăști tu altfel; furnizorul serverului e hotărât de tine — **ROMARG**, cu rezerva Hostico; pasul 4 e scris pentru ROMARG; verificarea de la pasul 7 are o probă măsurată; copiile de siguranță se fac în trei locuri; specificația pentru Code e scrisă (`FISA-SERVER.md` v1.0). **Față de v2.3 (24.12.2026):** pașii 0, 1, 2 și 4 sunt scriși cu numele de pe ecran, citite la 24.12 pe paginile lor; pasul 2 are în plus un „pod” — un DNS provizoriu, de o zi —, pentru că Cloudflare nu primește un domeniu care nu are încă servere de nume, iar un .ro luat direct de la registru pornește fără ele; costul serverului în lei e cel de pe pagina ROMARG (curs fix 5,2). **Față de v2.4 (aceeași zi, seara):** pașii 1 și 2 sunt **făcuți** — `roofdata.ro` e înregistrat pe tine, pe 10 ani, și e activ pe Cloudflare; podul pregătit în v2.4 nu a fost necesar (Cloudflare a primit domeniul direct); pașii 1, 2 și 5 sunt rescriși după ce s-a văzut pe ecran; hotărârea 1 spune ce se întâmplă cu anii plătiți la un transfer pe firmă. **Față de v2.5 (aceeași zi):** pasul 4a are pagina a doua a formularului ROMARG, văzută în capturile tale; validarea datelor la registru e trimisă; copia datelor e făcută pe calculatorul din birou și mai trebuie urcată în Drive. **Față de v2.6 (aceeași zi, seara):** pasul 4 e **făcut** — serverul e în contul tău ROMARG mai vechi (persoană fizică), plătit și livrat cu Ubuntu Server 24.04 LTS, la adresa 89.33.44.76, și stă oprit până la instalare; pasul 4 are regulile de acum (serverul oprit, plata lunară, „Rebuild”, e-mailul cu parola); pasul 4b are cele două căi pentru cheie; pasul 5 se poate face. **Față de v2.7 (aceeași zi, seara):** pasul 5 e **făcut** (`app.roofdata.ro` → 89.33.44.76); pasul 4b e **făcut** din panoul furnizorului — cheia lui Code pusă la „SSH Keys”, serverul reinstalat cu ea, intrarea cu cheia dovedită de Code; din pașii tăi din etapa A a rămas urcarea copiei în Drive. **Față de v2.8 (aceeași zi):** mementoul lunar pentru plata serverului e în calendarul tău; autentificarea în doi pași a panoului e pornită; pragurile probei, recitite după cifrele de la birou (`ANALIZA-FURNIZOR-SERVER.md` v1.2, capitolul 5). **Față de v2.9 (aceeași zi, noaptea):** **ordinea e schimbată de tine** — softul se pune pe server, se încearcă acolo și, după teste, lucrezi pe el cu datele reale; nu mai așteptăm lucrul fără semnal, comanda la Bilka și asistentul, și nici cele două zile de urmărire ale probei. „Pe scurt”, pasul 7 și etapa B sunt rescrise. **Față de v2.10 (25.12.2026):** acordul tău pentru copii e trecut; pasul 6 spune ce ai de făcut tu la instalare (după planul lui Code, verificat). **Față de v2.11 (25.12.2026, noaptea):** înaintea pornirii serverului Code face îndreptările și scripturile mutării (o noapte de lucru, fără server); exportul din ziua mutării rămâne în Descărcări, de unde îl ia Code; softul de la birou îl oprește Code, la cuvântul tău; nota despre alfabetul listelor (pasul 7). **Față de v2.12 (25.12.2026, dimineața):** îndreptările și scripturile mutării sunt făcute și verificate — **pornești serverul acum** (pasul 6); proba cu exportul tău din 24.12 a reușit, fără nimic pierdut, și a arătat câteva lucruri mărunte de pus la punct înaintea mutării — le face Code după instalare; în ziua mutării, după ce ai descărcat exportul, nu mai faci nimic în softul de la birou. **Față de v2.13 (25.12.2026, la prânz):** la cererea ta, **mai puține opriri** — Code face într-un singur drum tot ce e până la mutare, eu verific o singură dată, la sfârșit, iar pe tine te cheamă o singură dată (pasul 6, „Ce ai de făcut tu la instalare”). **Față de v2.14 (26.12.2026):** tot drumul e făcut și verificat; urmează ziua mutării — ordinea ei e schimbată puțin (contul de test îl dezactivezi înaintea exportului; Code te cheamă abia când serverul e gata). **Față de v2.15 (26.12.2026, la prânz): mutarea e făcută** — de la 10:11 lucrezi doar pe `https://app.roofdata.ro`; ce rămâne e la „După, în primele săptămâni”. Referințe: `ANALIZA-FURNIZOR-SERVER.md` v1.3 (furnizorii verificați, alegerea, proba, copiile, costurile), `FISA-SERVER.md` v1.13 (capitolul 8 — mutarea; capitolul 10, punctul 58), ARH §9 (găzduire, backup, PDF pe Linux), PLAN „Faza 3”, README (bibliotecile serverului).

**Regula care nu se schimbă:** parolele, cheile și codul numeric personal nu se scriu niciodată în chat, în Code sau în depozit. Le scrii doar pe site-ul care le cere și le ții în locul tău sigur.

## Pe scurt

- **Două etape, una după alta** *(ordinea hotărâtă de tine la 24.12.2026)*. **A** — serverul, la `app.roofdata.ro`, cu date de probă, încercat de Code (câteva zile). **B** — punerea în funcțiune, imediat după teste: datele reale de pe calculatorul din birou se mută pe server și lucrezi doar acolo. Lista Bilka nouă, listele Fakro și lucrul fără semnal se fac apoi pe server, cu o copie înainte; comanda la Bilka și asistentul vin când e gata mini PC-ul.
- **Cine ce face.** Tu: conturile (domeniu, DNS, server) și plățile — sunt ale tale și rămân sub controlul tău. Code, pe calculatorul din birou: cheia de acces și toată instalarea. Claude chat: specificația pentru Code și verificarea fiecărui pas.
- **Cât costă.** Domeniul: 12 EUR + TVA pe an, în lei la cursul BNR din ziua facturii — plătit la 24.12.2026 pe 10 ani. Serverul (ROMARG, „Server VPS RMGP-4”; pe pagina lor în engleză, „VPS-2”): 20 EUR pe lună fără TVA; ROMARG încasează în lei, la cursul lor fix de 5,2 lei pentru un euro, deci 104 lei + TVA = **125,84 lei pe lună** — prima lună, plătită la 24.12.2026. DNS-ul (Cloudflare): gratuit. Sunt prețurile citite la 23–24.12.2026; pagina de comandă are ultimul cuvânt.
- **Cât durează partea ta.** Domeniul, DNS-ul, serverul, cheia și adresa `app` s-au făcut într-o după-amiază (24.12.2026). Rămân: urcarea copiei datelor în Drive (10 minute); la instalare, pornirea serverului (un buton) și zece minute de încercat pe telefon; la mutare, cam o oră.

## Hotărâri — trei luate, două de confirmat

1. **Domeniul rămâne pe tine, ca persoană fizică** *(hotărât de tine, 23.12.2026)* — nu doar pentru locul de probă, ci până hotărăști tu altfel. Dacă îl treci cândva pe o firmă: la registru se cheamă „transfer al dreptului de folosință” („Trade”), noul deținător plătește din nou (12 EUR + TVA pe an), iar pagina registrului spune că data de expirare „va fi resetată” — perioada curge din ziua transferului. Domeniul e plătit pe 10 ani, până la 21.12.2036: la un transfer, anii rămași pe numele tău nu se duc mai departe (de întrebat registrul înainte de un asemenea pas). Încă un motiv ca domeniul să rămână al tău, iar firmele să-l folosească în baza unui act — întrebarea pentru contabil și avocat de la hotărârea 3.
2. **Furnizorul serverului: ROMARG, planul „VPS-2”** — la ei, în română, „Server VPS RMGP-4” — (4 nuclee, 8 GB memorie, 100 GB NVMe), fără administrare *(hotărât de tine, 23.12.2026, după `ANALIZA-FURNIZOR-SERVER.md` v1.1)*. Recomandarea mea fusese Hostico; rămâne rezerva. Motivele tale: telefonul de noapte nu-ți trebuie, costul e jumătate, copiile se fac oricum automat, firma are istorie lungă. Ce decurge din alegere: telefonul lor merge în program de zi (în afara lui, tichete); copia la furnizor nu e inclusă, deci copiile noastre, în trei locuri, sunt plasa (pasul 6 și etapa B); alegerea se confirmă prin proba măsurată de la pasul 7.
3. **Contul de server rămâne tot pe tine** *(hotărât de tine, 23.12.2026)*. Două lucruri practice. **(a)** Toate facturile — domeniu, server — să fie pe numele tău și păstrate într-un singur loc; sunt dovada cheltuielilor tale. **(b)** În etapa B, pe serverul tău vor sta datele clienților firmelor. Cum folosesc firmele un soft, un domeniu și un server care sunt ale tale ca persoană fizică — ce act se face între tine și ele, cine răspunde de datele clienților — e o întrebare pentru contabil și pentru avocat, nu pentru mine. Îți pregătesc lista de întrebări când vrei; până la etapa B nu grăbește nimic.
4. **Adresa aplicației: `app.roofdata.ro`** *(de confirmat; propusă din noiembrie)*.
5. **Softul nu se mai mută între timp pe mini PC** *(de confirmat)*. Mini PC-ul rămâne pentru asistent și pentru Excel (formularul Bilka); softul merge direct pe server.

## Etapa A — serverul ca loc de probă

| Pas | Ce | Cine | De unde | Cât |
|---|---|---|---|---|
| 0 | O copie a datelor de la birou, în afara calculatorului | tu | Surface sau telefon, prin Chrome Remote Desktop | 10 min |
| 1 | Domeniul roofdata.ro — **făcut, 24.12.2026** | tu | telefon | — |
| 2 | DNS-ul, la Cloudflare — **făcut, 24.12.2026** | tu | telefon | — |
| 3 | Cheia de acces la server — **făcută, 24.12.2026** | Code | sesiune Code, de la distanță | — |
| 4 | Contul la ROMARG, serverul și cheia pe el — **făcut, 24.12.2026** | tu | telefon | — |
| 5 | `app.roofdata.ro` → server — **făcut, 24.12.2026** | tu | telefon | — |
| 6 | Instalarea | Code, după specificația mea | sesiuni Code, de la distanță | 2–3 sesiuni |
| 7 | Verificarea și proba | eu, Code și tu | chat, telefon | 1–2 zile |

Din pașii tăi a rămas pasul 0 (urcarea copiei în Drive). La instalare pornești serverul din panou („Boot”), când îți spun. Pregătirea din depozit (pasul 6, partea F0) poate începe de acum, fără server: mesajul către Code nu așteaptă nimic din pașii tăi.

**La orice ecran care nu seamănă cu ce scrie aici:** îmi trimiți o captură **înainte** să apeși — făcută înainte să completezi datele personale sau fără ele în imagine.

### Pasul 0 — copia datelor de la birou (tu)

De ce acum: ofertele și comenzile reale sunt doar pe calculatorul din birou. Codul e pe GitHub; datele, nu. Cât lipsești, un disc stricat ar însemna date pierdute.

1. Prin Chrome Remote Desktop, pe calculatorul din birou, deschizi softul și intri cu contul Admin general.
2. În bara de sus („Zona tehnică”) → **„Export”** → butonul **„Descarcă tot (ZIP)”**. Browserul de la birou salvează fișierul `export-<data>.zip` în Descărcări.
3. Tot din browserul de la birou urci ZIP-ul în spațiul tău de stocare (de pildă Google Drive-ul tău: „Nou” → încărcare de fișier). Conține parolele criptate ale conturilor: nu-l trimiți nimănui.
4. Îl repeți din când în când, cât datele reale stau la birou.

**Starea la 24.12.2026:** exportul e făcut — `export-2026-12-24.zip`, 148,8 MB, în Descărcări, pe calculatorul din birou (verificat de Claude chat; lângă el e și o a doua copie, `export-2026-12-24 (1).zip`, de șters). **Mai rămâne urcarea în Drive**: până atunci, copia stă pe același disc cu datele. De pe telefon, prin Remote Desktop, butonul nu a pornit descărcarea; a mers adresa scrisă direct în Chrome-ul de la birou: `localhost:5173/api/adm/export`.

Îmi scrii: „copia e în Drive”.

### Pasul 1 — domeniul (tu) — făcut la 24.12.2026

`roofdata.ro` e înregistrat direct la registru (rotld.ro; în panoul lor: registrar „ICI - Registrar”), pe tine, persoană fizică, **pe 10 ani — expiră la 21.12.2036**. Starea în „Administrare On-Line”: „OK”; DNSSEC nepornit („Înregistrări DS: Record not Set”).

Ce rămâne de la acest pas:

- **Validarea datelor.** În panou scrie „Validare date: Neverificate”, cu butonul „Validați acum” — starea obișnuită a unui domeniu nou. Registrul poate cere oricând validarea, pe e-mail, cu termen (după alte surse, 30 de zile); un asemenea e-mail necitit duce la suspendarea domeniului. Se face **doar** intrând tu la rotld.ro → „Domenii .ro” → „Administrare On-Line”, niciodată dintr-un link primit pe e-mail. Panoul primește fie o copie a actului de identitate, fie o adeverință de furnizare a datelor personale, cerută online la HUB MAI. **Trimisă la 24.12.2026, 16:41** („Documentul a fost încărcat cu succes. Veți primi un email cu rezultatul verificării.”); fișierul încărcat trebuie să aibă sub 2 MB. Rezultatul vine pe e-mail.
- **De păstrat**, în locul tău sigur: parola domeniului (cu ea și cu numele domeniului intri în „Administrare On-Line”); e-mailul de confirmare și factura fiscală, la un loc cu celelalte facturi. E-mailul deținătorului e cheia domeniului: acolo vin confirmările operațiilor și resetarea parolei.
- **Reînnoirea:** abia în 2036.

Cum s-a făcut, pentru altă dată: rotld.ro → „Domenii .ro” → „Înregistrare Domeniu .ro” → formularul „Adaugă domeniu” („Nume Domeniu”, extensia, „Perioada”) → datele deținătorului și cele de facturare, parola domeniului, fără servere de nume → plata → e-mailul registrului „a fost înregistrat cu succes”, în aceeași zi. Opțiunile din „Administrare On-Line”, cum se văd în panou: „Deținător”, „Servere de nume”, „DNSSEC”, „Transferuri”, „Validare date”, „Modificare email”, „Confirmare operație” (o operație se confirmă în 36 de ore de la pornirea ei), „Schimbare Parolă”, „Logout”.

### Pasul 2 — DNS-ul, la Cloudflare (tu) — făcut la 24.12.2026

Cloudflare ține „agenda” domeniului (DNS-ul): acolo scrie la ce server duce `app.roofdata.ro`. E gratuit și nu depinde de furnizorul serverului — dacă serverul se mută, se schimbă un singur rând.

`roofdata.ro` e **activ pe Cloudflare**, planul „Free”, din 24.12.2026, ora 15:59 (e-mailul lor „[Confirmation] roofdata.ro is active (Free plan)”). Serverele de nume trecute la registru:

```
fatima.ns.cloudflare.com
quentin.ns.cloudflare.com
```

Zona nu are încă nicio înregistrare; prima se pune la pasul 5.

Ce rămâne de la acest pas:

- **Autentificarea în doi pași** la contul Cloudflare — contul acesta hotărăște unde duce `app.roofdata.ro`: **pornită la 24.12.2026**. Codurile de rezervă stau în locul tău sigur. (Drumul, pentru altă dată: iconița de profil → „Authentication” → „Two-Factor Authentication”.)
- **De lăsat neatinse** în pagina domeniului: „Create Worker”, „Under Attack Mode”, „Change” (planul), „Remove from Cloudflare”. La registru nu se pornește DNSSEC fără să vorbim.

Cum s-a făcut, pentru altă dată: dash.cloudflare.com → „Domains” → „Overview” → „Onboard a domain” → `roofdata.ro` → „Continue” → „Select plan” sub „Free $0” (butonul albastru e planul „Pro”, cu plată) → „Review your DNS records” (zero înregistrări) → „Continue to activation” → pagina „Update your nameservers to activate Cloudflare”, cu cele două nume → la rotld.ro, „Administrare On-Line” → „Servere de nume”: cele două nume, apoi confirmarea din e-mailul registrului (în același browser, cât ești încă intrat la ei) → înapoi la Cloudflare, „I updated my nameservers” → e-mailul de activare a venit în două minute.

**Podul n-a fost necesar.** Documentația Cloudflare spune că un domeniu fără servere de nume e refuzat (eroarea 1049) și că trebuie dat întâi altui DNS; v2.4 pregătise ocolirea (un DNS provizoriu la ClouDNS). La 24.12.2026 Cloudflare a primit domeniul direct, deși la registru nu avea niciun server de nume. Ocolirea rămâne doar ca rezervă, dacă s-ar mai adăuga cândva un domeniu și ar apărea eroarea.

### Pasul 3 — cheia de acces la server (Code)

Serverul se deschide cu o cheie, nu cu o parolă. Cheia are două părți: cea privată rămâne pe calculatorul din birou; cea publică ajunge la furnizor (nu e secretă). Îi trimiți lui Code:

```
Pregătire pentru server (docs/PREGATIRE-FAZA-3.md, pasul 3), fără nicio schimbare în depozit:
1. Fă pe acest calculator o pereche de chei SSH nouă, ed25519, doar pentru serverul aplicației, în folderul .ssh al contului Windows (nu în D:\SOFT), fără parolă pe cheie.
2. Arată-mi doar partea publică (rândul care începe cu „ssh-ed25519”), ca s-o trimit furnizorului serverului. Partea privată nu o afișezi și nu o copiezi nicăieri.
3. Notează în JURNAL că cheia există și unde stă, fără conținutul ei.
```

Copiezi rândul public din răspunsul lui Code; îl folosești la pasul 4 (4b).

**Făcut la 24.12.2026:** cheia există pe calculatorul din birou (notată în JURNAL, fără conținut). Rândul public îl arată Code din nou, la cerere — nu e secret.

### Pasul 4 — contul la ROMARG, serverul și cheia (tu) — făcut la 24.12.2026

**Ce s-a făcut (24.12.2026).**

- **Contul.** Formularul public a dat de un cont mai vechi: ai deja cont de client la ROMARG, pe numele tău, persoană fizică. În el stă domeniul `roofshop.ro`; găzduire nu e; la „Utilizatori & Drepturi” nu apare nimeni în afară de tine. Serverul e în acest cont, cu factura pe numele tău.
- **Plata.** Cu cardul, în jurul orei 17:19. Suma din sumarul formularului: 24,2 EUR cu TVA (125,84 lei), pentru prima lună — de confruntat cu factura, pe care o ții lângă cea de la registru.
- **Livrarea.** La 17:21 a venit e-mailul „Serverul a fost instalat!”: serverul `vps147143.whmpanels.com`, cu Ubuntu Server 24.04 LTS, adresa IP **89.33.44.76**, portul 22, utilizatorul `root` și parola lui. Parola rămâne la tine, în acel e-mail.
- **Panoul serverului**: `cpv.romarg.com` (se ajunge din contul de client). Pagina „Overview” arată numele serverului și starea lui („STOPPED” când e oprit), sistemul („Ubuntu 24.04.5 LTS”), data creării și butoanele **„Boot”**, „Shutdown”, „Restart”, **„Power Off”** și „Rebuild”; mai jos, memoria (7,71 GB) și procesorul (4 nuclee) — cât are planul RMGP-4. Panoul are autentificare în doi pași cu o aplicație de coduri („Add Authenticator”).
- **Cheia lui Code, pusă din panou** (4b): la „SSH Keys” e cheia `code-birou`, salvată la 18:06 (am verificat-o cu amprenta notată de Code în JURNAL). La 18:13 serverul a fost reinstalat cu ea — „Ubuntu Server 24.04 LTS (Noble Numbat) Minimal” —, iar la 18:16 Code a intrat pe server cu cheia, fără parolă: o singură probă, notată în JURNAL împreună cu amprenta serverului.
- **Starea**: la 24.12.2026, ora 18:17, serverul e din nou oprit („STOPPED”) — așa stă până la instalare.

**Reguli, de acum:**

- **Serverul stă oprit până îți spun să-l pornești.** Proaspăt livrat, primește intrări cu parolă de pe internet, iar noi nu avem nevoie de el până termină Code pregătirea din depozit (S34). Pornirea: panoul → **„Boot”**. Cât e oprit, luna plătită curge la fel.
- **Nu mai apeși „Rebuild”**: șterge tot ce e pe server, iar serverul reinstalat are altă amprentă decât cea notată de Code — legătura lui ar fi refuzată până o schimbăm cu bună știință.
- **Plata lunară nu se ratează.** În contul de client scrie: un serviciu cu proforma de reînnoire neplătită e suspendat la scadență, iar serviciile neadministrate — al nostru e așa — „sunt reziliate automat imediat”. Scadența e la o lună de la comandă (în sumarul formularului: 24/12/2026 – 23/01/2027). Copiile noastre zilnice sunt plasa, dar un server reziliat înseamnă instalare de la zero. **Mementoul e în calendarul tău** (pus la 24.12.2026): „Plata serverului ROMARG (roofdata.ro)”, pe 20 ale fiecărei luni, la ora 10, începând cu 20.01.2027.
- **E-mailurile cu parola de root** (cel de la livrare și cel de după reinstalare, dacă a venit) rămân unde sunt și nu se trimit nimănui. Parola nu mai e de folosit: Code intră cu cheia, iar la instalare o înlocuiește cu una pe care nu o știe nimeni și închide intrarea cu parolă.
- **Autentificarea în doi pași a panoului e pornită** (24.12.2026), cu Google Authenticator. Dacă ai pornit-o cu cheia care apare în captura trimisă în chat la 24.12, scoți autentificatorul din panou și îl adaugi din nou, ca să primești altă cheie: Google Authenticator → „+” → „Introdu o cheie de configurare” → lipești cheia de la „Manual Setup Key” → scrii în panou codul de 6 cifre. O captură cu cheia sau cu QR-ul nu se trimite nimănui.

**4a. Cum s-ar comanda din nou** (alt server sau alt cont; nu mai e nimic de făcut aici). Din contul de client: săgeata „→” → „Comanda Noua” → „Server Virtual (VPS)” — pașii de acolo nu i-am văzut. Fără cont, formularul public, cum arăta la 24.12.2026:

1. romarg.ro → meniul „Servere” → **„Servere VPS”** → prima grupă („optimizate pentru performanta”) → cardul **„RMGP-4”**: „8 GB RAM”, „4 vCore”, „100 GB NVMe”, „20 € lunar” → **„Comanda Server”**. Adresa formularului, la 24.12.2026: `https://www.romarg.ro/cont-client/comanda-dedicat/674/`. Pe pagina lor în engleză, același plan se numește „VPS-2”.
2. Pagina „Formular Comanda” trebuie să spună: „Server VPS RMGP-4” — „Memorie: 8 GB”, „Procesor: 4 vCPU”, „Stocare: 100GB SSD” (pe pagina de prezentare scrie „NVMe”; viteza discului o măsurăm oricum la probă). Dacă nu vezi aceste cifre, îmi scrii ce vezi.
3. „Administrare Server”: **„Fara Administrare”** („0.00 € lunar”) — bifată din start. Celelalte trei (40, 60 și 110 € pe lună) vin cu cPanel și fără root; nu ne ajută.
4. „Frecventa de Facturare”: **„20 € lunar. Plati Lunar.”** — bifată din start.
5. „Tip Client”: **„Persoana Fizica”**; „Tara”: **„Romania”** → **„Pasul urmator”**.
6. Pagina a doua (văzută în capturile tale din 24.12.2026):
   - **„Sumar Comanda”**: „RMGP-4”, cu perioada de o lună; „Fara Administrare 0.00”; „Total de plata azi 24.2€” (20 € + TVA 21 %).
   - **„Date Client”**: „Prenume”, „Nume”, „CNP”, „Adresa postala”, „Localitatea”, „Cod Postal”, „Judet”, „Adresa de email”, „Telefon” (în forma `+40-…`). Datele tale, ca în buletin; CNP-ul îl scrii doar acolo.
   - **„Metoda de plata”**: **„Online cu Cardul (PayU)”** — bifată din start.
   - **„Informatii suplimentare”**: din start e bifat „NU, nu sunt de acord cu Termeni Legali”; ca să poți comanda, bifezi **„DA, sunt de acord…”**, după ce ai citit termenii (ce contează din ei e în `ANALIZA-FURNIZOR-SERVER.md`).
   - **„Trimite Comanda”** — abia acest buton trimite comanda; urmează pagina de plată cu cardul.
   - Formularul **nu** întreabă de sistemul de operare, de parolă sau de cheia de acces: acestea vin după plată, pe e-mail sau în contul de client. Atunci îmi trimiți o captură cu ce vezi (fără parole). Sistemul de operare: **Ubuntu 24.04**; dacă lipsește, Ubuntu 26.04; nu o versiune cu „.10” (țin doar nouă luni). Fără alte opțiuni contra cost — nici backupul Acronis, deocamdată.
7. Plata **cu cardul, online**: se confirmă pe loc, iar serverul neadministrat pornește în câteva minute de la plată; primești un e-mail. ROMARG încasează în lei, la cursul lor fix de 5,2 lei pentru un euro: 104 lei + TVA = **125,84 lei pe lună**.

**4b. Cheia pe server — făcut la 24.12.2026, din panou.** Pașii, cum au fost (de repetat doar pentru un server nou):

1. Code arată rândul public al cheii (începe cu `ssh-ed25519`; nu e secret). Rândul cu „SHA256:” e amprenta, nu cheia.
2. Panou → cele trei linii → „SSH Keys” → „Add Key”: la „Name”, `code-birou`; la „Public Key”, rândul întreg → salvezi.
3. „Servers” → serverul → „Rebuild” → pagina „Server Setup…”: „Name” și „Hostname” rămân; la „Operating System”, „Ubuntu” → „Ubuntu Server 24.04 LTS (Noble Numbat) Minimal”; mai jos apare „SSH Keys” — bifezi `code-birou`; la „Advanced Options” nu schimbi nimic → „Install with Ubuntu Server 24.04 LTS (Noble Numbat)”.
4. În câteva minute serverul e „RUNNING”. Code face o legătură de probă cu cheia; apoi „Power Off”.

- **Parola de root nu ajunge nici în chat, nici la Code.**
- **Nu instalezi nimic pe server.**
- Dacă panoul unui alt furnizor nu are loc pentru chei: fișierul pregătit de Code (`FISA-SERVER.md`, capitolul 10, punctul 22), rulat de tine pe calculatorul din birou.

**4c. Adresa IP** a serverului: **89.33.44.76** (nu e secretă).

La instalare îmi scrii: „serverul e pornit”.

### Pasul 5 — `app.roofdata.ro` → server (tu) — făcut la 24.12.2026

- dash.cloudflare.com → „Domains” → „Overview” → `roofdata.ro` → „DNS Records” → **„Add record”**: tip **A**, nume **app**, adresa IPv4 = **89.33.44.76**, „Proxy status”: **DNS only** (norul gri), deocamdată → salvezi. Se poate face de acum, chiar cu serverul oprit.
- Înainte să salvezi îmi trimiți o captură cu rândul completat.

**Făcut la 24.12.2026, ora 17:55:** în Cloudflare, la „DNS Records”, e înregistrarea A `app.roofdata.ro` → 89.33.44.76, „DNS only”, TTL „Auto”. Recomandările de pe pagina lor (o înregistrare pentru `www`, trecerea pe „proxied”) se lasă cum sunt: rămâne „DNS only”.

### Pasul 6 — instalarea (Code)

Specificația pentru Code e `FISA-SERVER.md` v1.0: Code face planul, îl verific, apoi construiește — ca la orice sesiune. Două părți, două sesiuni (S34 și S35):

- **F0 — pregătirea în depozit** (poate începe de acum, fără server): softul pornit „de producție”, nu în modul de lucru de acum; setările pentru server (cookie-uri sigure în spatele HTTPS, adresa publică); scripturile de instalare, de actualizare și de backup — încercate întâi pe calculatorul din birou, pe baza de test; scripturile de măsurare ale probei (`ANALIZA-FURNIZOR-SERVER.md`, capitolul 5).
- **F1 — pe server**: sistemul adus la zi și închis (acces doar cu cheia, firewall, actualizări de securitate automate); baza de date, Node, Chrome-ul pentru PDF-uri cu bibliotecile lui; HTTPS; aplicația pornită ca serviciu care repornește singur; baza goală, cu migrările aplicate și cu **date de probă** (catalogul din depozit, firme și conturi de probă). Niciun rând din datele reale.
- **Copiile de siguranță, în trei locuri** (`ANALIZA-FURNIZOR-SERVER.md`, capitolul 6): pe server (ultimele 7 zile), la birou (calculatorul din birou acum, mini PC-ul apoi) și într-un al treilea loc, în afara amândurora — criptate, făcute automat în fiecare noapte. Mecanismul se construiește și se încearcă pe datele de probă; al treilea loc îl alegem împreună când ajungem acolo.
- Secretele serverului (parola bazei de date, secretul de sesiune) le generează Code direct pe server, în `.env`; nu apar în chat și nu intră în git.
- Tu primești un cont de probă cu o parolă de început, pe care o schimbi la prima intrare.

**Ce ai de făcut tu la instalare** (planul lui Code, `docs/verificari/S35-plan.md`, verificat):

1. „Boot” în panoul serverului — **acum** (25.12.2026: pregătirea din depozit e verificată) — și îi lipești lui Code textul de pornire. Nu „Rebuild”.
2. **Pe drum nu ai nimic de făcut.** Code merge legat: instalarea și încercările de pe server, completările mutării, repetiția mutării pe date de probă — cam 13–16 ore de lucru al lui, fără tine. Pe la a treia oră primești prin aplicație un fișier cu parola de început: îl lași acolo. După ce Code scrie că aplicația e pe server, `https://app.roofdata.ro` îți arată pagina de intrare, cu lacăt — poți să te uiți, dar **în cont nu intri încă** (pe parcurs serverul e repornit și golit de probă de câteva ori).
3. **Când te cheamă Code, la sfârșit — o singură dată, vreo 20 de minute:** deschizi fișierul cu parola de început, intri la `https://app.roofdata.ro`, îți pui parola ta (parola de început nu se scrie nicăieri); zece minute de pe telefon — o ofertă de probă, un PDF, un formular Bilka; două capturi ale paginii „Server și copii” — una de pe ecran lat, una de pe telefon —, trimise lui Code; îi scrii dacă merge ca la birou.
4. Îmi lipești raportul de sfârșit al lui Code. Eu verific tot, o singură dată; apoi vine ziua mutării.
5. Dacă pe drum Code se oprește și întreabă ceva, îmi lipești întrebarea: se oprește doar unde nu are voie să hotărască singur. Dacă aplicația se oprește din cauza limitei de folosire, îi scrii „continuă de unde ai rămas”: tot ce a făcut e scris și comis.
6. Push-ul îl face Code pe acest drum, la cuvântul tău din textul de pornire.

Calculatorul din birou trebuie să rămână pornit, cu aplicația Claude deschisă, pe toată durata.

### Pasul 7 — verificarea și proba (eu, Code și tu)

- Eu: raportul lui Code, fișierele, testele; din afară — adresa răspunde pe HTTPS, cu certificat valabil.
- **Proba măsurată** (`ANALIZA-FURNIZOR-SERVER.md`, capitolul 5): serverul gol (ce am primit, discul, drumul până la el); aplicația față de calculatorul din birou (deschidere, salvare, PDF, formular Bilka — cel mult de 1,5 ori mai lent); o repornire; o copie făcută și restaurată. Cele două zile de mers fără oprire se urmăresc în fundal și nu țin nimic în loc (hotărârea ta, 24.12.2026).
- Tu, de pe telefon: intri la `https://app.roofdata.ro`, faci o ofertă de probă, descarci un PDF și un formular Bilka. PDF-ul făcut pe server trebuie să arate la fel ca cel făcut la birou. Îmi spui dacă merge ca la birou.
- **Hotărârea.** Trec toate → rămânem la ROMARG. Pică ceva → un tichet sau un apel la ei, cu cifrele. Nerezolvat în 3 zile lucrătoare → nu mai plătim luna următoare și refacem pașii 4–7 la Hostico, rezerva. Hotărârea se ia cu softul deja în lucru, înaintea plății a doua (23.01.2027); o mutare la rezervă s-ar face atunci din copie.

- **Alfabetul listelor.** Ai cerut „ca la birou”. Baza de la birou ordonează după regulile Windows-ului pentru engleză, care pe server (Linux) nu există; am ales ordonarea cea mai apropiată. La instalare comparăm listele de la birou cu cele de pe server — pe nume cu diacritice, cratimă și spații — și îți arăt diferențele pe exemple. Ordonarea se mai poate schimba înaintea mutării datelor.

După pasul 7 vine etapa B: mutarea datelor reale. Până atunci softul de la birou rămâne cel cu datele reale.

## Etapa B — punerea în funcțiune (imediat după teste)

*Schimbat la 24.12.2026, după hotărârea ta: softul e același pe server și pe calculator, deci după teste lucrezi pe server. Nu mai așteptăm lucrul fără semnal, comanda la Bilka și asistentul, și nici cele două zile de urmărire ale probei. Amănuntele pentru Code: `FISA-SERVER.md` v1.7, capitolul 8.*

**Înainte — obligatoriu, dar sunt ore, nu zile.** Le fac Code și cu mine; de la tine, doar ce e marcat „tu”:

- [x] Softul de pe server a trecut testele: toată suita, PDF-urile la fel ca la birou, listele ordonate la fel (25.12.2026).
- [x] **Tu**: intrarea cu parola de început, două capturi „Server și copii” și zece minute pe telefon, pe datele de probă.
- [x] Copiile merg în două locuri (25.12.2026): pe server (în fiecare noapte și înaintea fiecărei actualizări) și trase zilnic pe calculatorul din birou. Acordul tău e dat (24.12.2026): folderul de copii `D:\ROOFDATA-COPII\` și o sarcină zilnică, la 07:30, care trage copia — merge doar cât e cineva intrat în contul Windows de la birou. O restaurare de probă, trecută.
- [x] Mutarea, repetată pe datele de probă; drumul de întoarcere la birou, încercat (25.12.2026).
- [x] **Tu**: push (`git push origin main`).
- [x] Exportul datelor tale, restaurat de probă chiar pe calculatorul din birou (nu a plecat nicăieri) — **făcut la 25.12.2026, cu exportul tău din 24.12**: toate cele 14.560 de rânduri și cele 182 de fișiere s-au regăsit, nimic pierdut. Proba și verificarea ei au arătat patru lucruri mărunte care ar fi oprit verificarea din ziua mutării fără să se fi pierdut ceva (softul își notează singur în bază exportul și, în unele zile, cursul; restaurarea schimba „data ultimei modificări” la trei rânduri; un câmp gol). Puse la punct; proba, făcută din nou la 25.12.2026: doar ce era așteptat.
- [x] BUG-39 (două PDF-uri cerute în aceeași secundă primesc același nume) și BUG-41 (documentele și atașamentele făcute la birou nu s-ar fi deschis pe server), reparate și verificate (25.12.2026).

**În ziua mutării** — ✔ făcută la 26.12.2026:

1. Alegi o oră liberă, ziua. Te uiți întâi la Settings → Usage: dacă plafonul e aproape plin, aștepți resetarea. Îi lipești lui Code textul de mutare.
2. Când Code scrie că serverul e gata, intri în softul de la birou și faci două lucruri, în ordinea asta: dezactivezi contul de test (`test@roofshop.ro`); faci exportul („Zona tehnică” → „Export” → „Descarcă tot (ZIP)”), **o singură dată**, și îi scrii lui Code numele fișierului. Fișierul rămâne în Descărcări. **De aici nu mai faci nimic în softul de la birou — nici măcar nu mai intri în cont — până scrii „Merge”.** Dacă îți cere un export nou, îl faci la fel: două minute.
3. Code încearcă exportul la birou, mută datele și le verifică. Îmi lipești ce spune la sfârșit; cât citesc eu raportul, intri la `https://app.roofdata.ro` **cu parola ta de la birou** (cea pusă pe serverul de probă dispare odată cu datele de probă). Deschizi două–trei oferte pe care le știi, descarci un PDF vechi și un formular Bilka, faci un PDF nou.
4. Îi scrii lui Code „Merge”. El oprește softul de la birou, care rămâne rezervă; de atunci lucrezi doar pe `app.roofdata.ro`. Dacă parola ta de la birou e scurtă sau o folosești și în altă parte, o schimbi atunci, din „Contul meu”: de acum intrarea e pe internet.

**Ce ajunge pe server:** tot ce e în softul de la birou în ziua mutării — ofertele făcute (cu variante și ciorne), comenzile, încasările, retururile, clienții, conturile cu aceleași parole, catalogul și listele de prețuri, PDF-urile și formularele generate, atașamentele, istoricul. Dacă verificarea nu iese, mutarea se oprește și lucrezi mai departe la birou: exportul doar citește, nu strică nimic.

**De știut despre rezervă.** Calculatorul din birou nu rămâne „la zi”: din prima ofertă făcută pe server, datele de la birou sunt în urmă. Plasa de siguranță sunt copiile serverului — făcute singure, în fiecare noapte și înaintea fiecărei actualizări, și trase zilnic la birou. De aceea calculatorul din birou trebuie să rămână pornit. Dacă serverul n-ar mai fi de folosit, ne întoarcem la birou cu ultima copie, nu cu datele din ziua mutării.

**După, în primele săptămâni** — nu te țin din lucru, dar nu le lăsăm uitate:

- [ ] Al treilea loc pentru copii, ales împreună; cheia de decriptare a copiilor, copiată de tine în locul tău sigur. Până atunci, din când în când: „Descarcă tot (ZIP)” din ecran și fișierul urcat în Drive.
- [ ] Un test de restaurare pe un server nou, la furnizorul de rezervă.
- [ ] O a doua cale de acces la server, pentru cazul în care se pierde calculatorul din birou.
- [ ] Hotărârea asupra furnizorului, din cifrele celor două zile de mers — înaintea plății a doua (23.01.2027).
- [ ] Cum folosesc firmele softul, domeniul și serverul care sunt ale tale (hotărârea 3) — întrebarea pentru contabil și avocat. Rămâne a ta; nu o mai țin ca piedică înaintea mutării.
- [ ] Contul de rezervă Admin general: parola scrisă, în plic, în seif (FISA-CONTURI). Datele firmelor și siglele (Roofshop, Proroof, Bilka), complete; cele 46 de corespondențe „de verificat” din Referințe → Formular Bilka, trecute prin mâna ta.

**Apoi, pe server, pe rând, cu o copie înainte de fiecare:** lista și formularul Bilka de la majorarea de prețuri (ianuarie sau 1 februarie) — îmi trimiți formularul și listele noi, fac CSV-ul, iar importul se face cu ecranul de diferențe; listele Fakro, când ai discounturile; lucrul fără semnal; comanda la Bilka din soft și asistentul, când e gata mini PC-ul.

**O regulă nouă, de la mutare:** pe server ajunge doar ce e deja pe GitHub. La fiecare actualizare e nevoie de push — îl faci tu sau i-l ceri lui Code, de fiecare dată.

**Când hotărăști tu:** ceilalți utilizatori — lista conturilor (nume, e-mail, rol, firmă, serie, adaos), o oră de instruire pe ecranele lor, omul de contact din firmă; nota internă despre protecția datelor clienților, dacă o vrei.

## Ce nu se poate face fără cineva la birou

Dacă se oprește calculatorul din birou (pană de curent, repornire de Windows), Code, cheia de acces și softul cu datele reale nu mai sunt la îndemână până îl pornește cineva și redeschide aplicația Claude și `pornire.cmd`. Serverul de probă merge mai departe, dar nu se mai poate instala nimic pe el. Merită ca cineva de la birou să știe acești doi pași. Restul planului se face de la distanță.

## Date verificate la 23–24.12.2026

- **rotld.ro**: înregistrarea, reînnoirea și transferul dreptului de utilizare costă câte 12 EUR + TVA pe an, plătite în lei la cursul BNR din ziua facturii, cu cardul sau prin transfer; orice persoană fizică sau juridică poate înregistra; serverele de nume se schimbă la „Domenii .ro” → „Administrare On-Line”. **Citit la 24.12 pe paginile lor:** formularul începe cu „Adaugă domeniu” („Nume Domeniu”, extensia, „Perioada” de la 1 la 10 ani); pagina de intrare în „Administrare On-Line” cere „Nume Domeniu”, „Parolă”, „Captcha” și bifa de acord, și are „Resetare Parolă” (pe e-mailul deținătorului); un domeniu poate fi înregistrat și fără servere de nume („rezervat”: înregistrat, dar nefuncțional); plata, în 5 zile de la proformă; datele persoanelor fizice nu apar în WHOIS; politica de verificare a datelor de înregistrare (validarea din „Administrare On-Line”). Interiorul „Administrării On-Line” l-am văzut în capturile lui Ionuț din 24.12 (opțiunile, la pasul 1). **Nevăzute de mine:** ecranele formularului de după „Adaugă domeniu”.
- **Cloudflare** (documentația lor, 24.12): un domeniu se poate adăuga doar dacă datele lui de înregistrare au servere de nume și dacă răspunde cu înregistrări NS de la servere care funcționează; altfel, eroarea 1049; un caz identic, cu un domeniu luat de la rotld.ro, în forumul lor (2019). **În fapt, la 24.12.2026, `roofdata.ro` a fost primit direct, fără servere de nume la registru**, și a devenit activ în două minute de la trecerea serverelor Cloudflare la RoTLD. Planurile gratuite șterg un domeniu rămas neactivat 28 de zile. Autentificarea în doi pași: „Profile” → „Authentication” → „Two-Factor Authentication” → „Set up”.
- **rotld.ro, transferul dreptului de folosință** (citit la 24.12): actualul deținător scoate o cheie de autorizare din „Administrare On-Line” → „Transferuri”; noul deținător completează formularul și plătește; după transfer, „data de expirare a domeniului respectiv va fi resetată”, iar perioada curge din acel moment.
- **ROMARG** (VPS-2, în română „Server VPS RMGP-4”: 4 nuclee, 8 GB, 100 GB NVMe): 20 EUR pe lună fără TVA, încasați în lei la cursul lor fix de 5,2 (citit la 24.12 în pagina lor și în prima pagină a formularului de comandă; pagina a doua, în capturile lui Ionuț din aceeași zi: datele clientului, plata cu cardul prin PayU, acordul cu termenii, „Trimite Comanda” — fără alegerea sistemului de operare); fără administrare: root, consolă KVM, Ubuntu; plata cu cardul se confirmă pe loc, iar serverul neadministrat pornește în câteva minute; centru de date propriu la Brașov; în contract: garanție de 99,9 % la serverele VPS, copiile în răspunderea clientului, persoanele fizice pot fi clienți; telefon și chat în program de zi, tichete non-stop; backup Acronis pentru servere virtuale, contra cost, ținut la Brașov. **Citit la 24.12 în centrul lor de suport:** pagina serverului se deschide din contul de client, „Servere” → „Servere Virtuale” → „Detalii”, cu uneltele „Consola”, „Rebuild” și „Power Off” / „Power On”; pe serverele fără administrare se pot instala AlmaLinux, CentOS, Debian, Rocky Linux și Ubuntu (până la 24.04), iar sistemul se schimbă prin „Rebuild”; activarea, în cel mult 15 minute de la confirmarea plății; serverele fără administrare nu intră în DNS-ul ROMARG (noi folosim Cloudflare). **Văzut în capturile lui Ionuț din 24.12:** contul de client (persoană fizică; meniul „Comanda Noua”, „Domenii”, „Gazduire”, „Servere”, „SSL”, „Facturi”, „More”; regula de reziliere a serviciilor neplătite), e-mailul de livrare și pagina „Overview” a panoului `cpv.romarg.com`. Tot din capturile lui: meniul panoului („Dashboard”, „Servers”, „SSH Keys”), secțiunile serverului („Overview”, „Media”, „Options”, „Network”, „Storage”), pagina de reinstalare (sistemele: AlmaLinux, CentOS, Debian, Fedora, Rocky Linux, Ubuntu 20.04 / 22.04 / 24.04 „Minimal” și 26.04 LTS), rețeaua (1 Gbps, trafic fără plafon). **Nevăzute de mine:** pașii comenzii din interiorul contului, factura.
- **Hostico** (rezerva; Cloud VPS go2: 4 nuclee, 8 GB, 100 GB NVMe): 39,99 EUR pe lună fără TVA, 33,99 în prima perioadă; suport non-stop prin chat, tichet și telefon; returnare în 30 de zile de la activare; serverele stau în centrul de date GTS din București; serverele neadministrate vin cu root.
- **GTS Telecom, Core VPS**: doar pentru persoane juridice (termenii magazinului lor).
- **OVHcloud VPS-2** (4 nuclee, 8 GB, 75 GB NVMe): de la 7,21 EUR pe lună fără TVA, cu copie zilnică inclusă — reper și a treia rezervă.
- **Hetzner**: din 26.06.2026, crearea de servere noi e limitată pentru clienții noi; planul de 4 GB (CX23) a ajuns la 5,49 EUR pe lună fără TVA, plus 0,50 pentru adresa IPv4.
- Toate sursele, cu adresele paginilor: `ANALIZA-FURNIZOR-SERVER.md`, la sfârșit.
