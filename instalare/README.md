# instalare/ — fișierele serverului

Tot ce trebuie ca softul să meargă pe un server Linux: imaginea, compunerea, proxy-ul HTTPS și scripturile — cele
care rulează pe server și cele care rulează pe calculatorul din birou. Specificația e în `docs/FISA-SERVER.md`
(capitolele 4, 6, 7 și 10). Regula de bază: **tot ce se face pe server se face prin scripturile de aici**; nimic nu
se tastează de mână pe server.

În aceste fișiere nu e scrisă nicio adresă de server, nicio cale de pe calculatorul din birou și niciun secret.
Adresa serverului stă în folderul `.ssh` al contului de pe calculatorul din birou; secretele se nasc pe server.

## Ce e în folder

| Fișier | Ce e |
|---|---|
| `Dockerfile` | Imaginea softului: Node 24.19.0, Chrome-ul adus de puppeteer cu bibliotecile lui, fonturile din proiect; rulează fără drepturi de root. Două ținte: `aplicatie` (producția) și `teste` (aceeași, plus testele). |
| `Dockerfile.dockerignore` | Ce nu intră niciodată în construirea imaginii. |
| `compose.yml` | Compunerea: baza (PostgreSQL 17.11, fără port publicat), aplicația, proxy-ul; plus serviciile de teste și de date de probă, care rulează doar la cerere. |
| `Caddyfile` | Proxy-ul: HTTPS cu certificat automat pentru adresa din setări, 80 spre 443, antete de siguranță, `noindex`, comprimare, jurnal fără partea de după „?”. |
| `server.env.exemplu` | Numele setărilor serverului, fără valori. |
| `pe-server/` | Scripturile care rulează pe server, ca root. |
| `de-la-birou/` | Scripturile care rulează pe calculatorul din birou, cu bash-ul venit cu Git. |

### `pe-server/`

| Script | Ce face |
|---|---|
| `comun.sh` | Partea comună: locurile de pe server, citirea setărilor fără a le afișa, fișierele de stare, regulile de păstrare, criptarea. |
| `pregateste-sistemul.sh [adresa-aplicației]` | Pregătește un server nou (vezi mai jos „Ce pune pregateste-sistemul”). |
| `instaleaza-versiunea.sh <arhivă> [--doar-pregatire]` | Despachetează, construiește imaginea cât merge versiunea veche, face o copie, aplică migrările, comută, așteaptă sănătatea cel mult 90 de secunde; la eșec revine singură și spune de ce. Păstrează ultimele 3 versiuni; versiunea care n-a pornit nu rămâne pe disc. |
| `copie.sh noapte \| actualizare \| programeaza` | O copie de siguranță (baza, folderul de date, versiunea, rândurile pe tabel, sumele de control) sau programarea ei de noapte. |
| `parola-admin-general.sh` | Parola pierdută a unui Admin general (BUG-46), partea de pe server: ia de pe intrare adresa contului și parola nouă și le dă comenzii din containerul aplicației. Doar conturi Admin general; ridică blocajul, închide sesiunile contului, lasă un rând în jurnalul softului, fără valori. Nu se rulează de mână: îl pornește `parola-admin-general.cmd`. |
| `da-copia.sh` | Singura comandă îngăduită cheii care trage copiile: `care`, `da <nume>`, `confirma <nume> <sumă>`. Nu se rulează de mână. |
| `locul-2.sh cheie-criptare \| cheie-tragere` | Primește părțile publice ale celor două chei ale copiilor și le pune la locul lor. |
| `restaureaza.sh [--de-proba] <copie>` · `--pune-deoparte` | Restaurarea, doar într-o bază goală și un folder de date gol; restaurarea de probă; pregătirea unei restaurări pe un server cu date (baza și fișierele de acum sunt puse deoparte — totul sau nimic). |
| `stare.sh [adresa \| date \| mutare \| exporturi]` | Starea serverului: felul datelor (de probă sau REALE, cu data mutării), ordonarea bazei (setarea și ce poartă baza), versiunea, containerele, sănătatea, versiunile exacte ale imaginilor care merg (PostgreSQL, Caddy, Node), discul, copiile, ce e pus deoparte (baze și volume), ultima operație, dacă sistemul cere o repornire. `date` răspunde doar „reale” sau „de-proba”; `mutare` — ce întreabă `trimite-exportul.sh` înainte de a trimite ceva. Nu schimbă nimic. |
| `intretinere.sh jurnal \| reporneste \| reporneste-serverul \| ultima-operatie \| operatii \| ordonarea [valoare] \| spatiu \| curata-docker \| scoate-exporturile` | Jurnalul unui serviciu, repornirea lui, repornirea serverului întreg (când sistemul o cere), jurnalul ultimei operații și lista celor din urmă, ordonarea bazei (o arată; cu o valoare, schimbă setarea), ce ocupă discul, curățarea resturilor de construire. Nu atinge datele. |
| `muta-datele.sh <export.zip> [--repetitie] [--ingaduie-gol-necompletat <tabel.coloană>]…` | **Mutarea datelor**: restaurează exportul adus de `trimite-exportul.sh` pe o bază și un folder de date goale, scoate dovada serverului, o compară cu cea de la birou și abia apoi pornește aplicația. La reușită scrie semnul „date reale” (nu și la `--repetitie`). Șterge exportul de pe server la sfârșit, reușit sau nu. Un singur fel de eșec: serverul gol și oprit — și când aplicația a fost pornită și nu a răspuns (întâi e oprită, apoi se golește ce s-a restaurat). |
| `dovada.sh fa <nume> \| compara <a> <b>` | Dovada datelor **de probă** cu care merge aplicația, la cerere (repetiția mutării): numărători și sume de control, ținute minte în folderul mutării, în `dovezi`; compararea a două dovezi. Doar citește. Refuzat pe un server cu date reale. |
| `export-de-proba.sh fa \| sterge` | Încercarea drumului de întoarcere, partea de pe server: un export complet al datelor **de probă** (același cod ca „Descarcă tot”) și dovada serverului, în folderul mutării, în `intoarcere`; `sterge` le scoate. Refuzat pe un server cu date reale. |
| `date-de-proba.sh [parola]` | Datele de probă, din containerul de teste; parola de început se arată o singură dată, în afara jurnalului. Refuzat pe un server cu date reale (ca și `proba-b.sh`). |
| `liste-ordonate.sh` | Proba: produsele, clienții, firmele și o listă fixă de nume „cu probleme”, în ordinea dată de bază. Doar citește. |
| `teste.sh [comandă]` | Suita de teste și etaloanele, într-un container, pe o bază cu „test” în nume. |
| `proba-a.sh`, `proba-b.sh`, `proba-c.sh` | Măsurătorile probei (capitolul 7 din fișă). |

### `de-la-birou/`

| Script | Ce face |
|---|---|
| `comun.sh` | Partea comună: unde stau legătura și cheile, ce intră în arhiva unei versiuni, regula de păstrare a copiilor. |
| `leaga-serverul.sh <adresa-serverului>` | Scrie fișierul de legătură (`config_roofdata_app`, în `.ssh`): singurul loc în care stă adresa serverului. |
| `pune-cheia.cmd` (+ `pune-cheia.sh`) | Prima intrare pe un server nou, când furnizorul nu pune singur cheia. **Îl rulează Ionuț, cu dublu clic — niciodată Code.** |
| `parola-admin-general.cmd` (+ `parola-admin-general.sh`) | O parolă nouă pentru un cont Admin general care și-a pierdut-o. **Îl rulează Ionuț, cu dublu clic — niciodată Code** (fără un om la tastatură, refuză). |
| `trimite-versiunea.sh <commit> [--doar-uneltele]` | Face arhiva unui commit, o trimite, pornește instalarea, arată rezultatul și sănătatea. Refuză cu modificări necomise. **După mutare** (serverul poartă date reale) refuză un commit care nu e pe `origin/main`. |
| `trimite-exportul.sh <fișier.zip> [--repetitie] [--doar-proba] [--ingaduie-gol-necompletat <tabel.coloană>]…` | **Mutarea datelor**: verifică exportul (doar din folderul de copii, din `mutare`), întreabă serverul dacă e pregătit, scoate dovada bazei de la birou (doar citire, o singură dată), arată propunerile de import neconfirmate, face **proba de la birou** (exportul restaurat pe o schemă de test și comparat cu dovada), apoi trimite exportul și aceeași dovadă — pe care o păstrează și la birou, în folderul mutării. Nu trimite nimic înainte ca toate verificările să fi trecut. Cu `--doar-proba`: aceiași pași, fără server — nimic întrebat, nimic trimis. |
| `adu-intoarcerea.sh <folder>` | Încercarea drumului de întoarcere: aduce de pe server exportul de probă și dovada făcute de `export-de-proba.sh` și le verifică sumele de control. Refuză de pe un server cu date reale; nu scrie peste fișiere aduse deja. |
| `intoarcerea.sh <export.zip> <dovada-de-pe-server.json> <rezultat.json> [--ingaduie-gol-necompletat <tabel.coloană>]…` | Încercarea drumului de întoarcere: un export de probă făcut pe server e restaurat la birou pe o schemă de test, comparat cu dovada serverului, apoi schema și folderul încercării se șterg. |
| `ingheata.sh stare \| acum <adresa-aplicației> --la-cuvantul-merge \| dovada <fișier.zip>` | Înghețarea softului de la birou, după mutare: oprește instanța de lucru (4000 și 5173), arată că nu mai răspund și pune semnul `INGHETAT.txt`. Doar la cuvântul „Merge” al lui Ionuț. Imediat după: `ingheata.sh dovada` scoate din nou dovada bazei de la birou și o compară cu cea păstrată la trimitere. |
| `repetitia.sh birou-fa \| trimite \| server \| dovada \| birou-sterge` | **Repetiția mutării**, cu date de probă: instanța de test de la birou (portul 4010) cu documente făcute prin aplicație și exportul ei; trimiterea cu baza de test a repetiției; verificarea pe server (fișierele făcute la birou se descarcă întocmai, cele noi se scriu); curățenia. Parola contului de măsurătoare e citită de pe server direct în mediul comenzii. |
| `pe-server.sh <script> [argumente]` | Rulează unul dintre scripturile de pe server. |
| `cheia-copiilor.sh <folderul-de-copii>` | Face cheile copiilor și le trimite serverului părțile publice. |
| `trage-copia.sh` | Trage copia cea nouă, îi verifică suma de control, o confirmă serverului, curăță copiile vechi. |
| `programeaza-tragerea.sh pune \| stare \| scoate` | Sarcina zilnică a calculatorului din birou (07:30) care rulează `trage-copia.sh`. Se pune doar cu acordul lui Ionuț. |
| `urmareste-48h.sh`, `proba-a4.sh`, `masoara-b.sh` | Partea de la birou a probei. |
| `perechi.sh <folder-PDF> <folder-liste>` | Proba: cele trei PDF-uri ale ofertei lungi și listele ordonate, făcute la birou (pe o instanță de test) și pe server, comparate. |
| `capturi.sh <folder>` | Proba: capturi pe adresa publică (intrarea, lista ofertelor, oferta lungă; la lat și la 390 px), cu contul de măsurătoare. |

## Ce e pe server

Totul stă sub `/srv/ofertare`, în afara folderului versiunii — o actualizare nu atinge datele:

- `versiuni/<commit>/` — câte un folder pe versiune (ultimele 3); `curenta` — legătură spre cea care merge;
- `arhive/` — arhivele primite de la birou; `unelte/` — folderul `instalare/` al ultimei versiuni trimise;
- `setari/` — `server.env` (adresa, baza, secretele), `versiune.env`, cheia publică a copiilor, `versiuni-instalate.txt`
  și `versiuni-nepornite.txt`; citibil doar de root;
- `copii/` — locul 1 al copiilor (`noapte/`, `actualizare/`, `de-trimis/`); citibil doar de root, în afara volumelor;
- `stare/` — fișierele de stare ale copiilor, citite de pagina „Server și copii”; `proba/` — valorile brute ale probei;
- `jurnale/` — jurnalele operațiilor (ultimele 40), citibile doar de root.

Datele: baza e în volumul `ofertare_baza`, folderul de date în volumul `ofertare_date`.

## Operațiile nu depind de legătură

Scripturile care schimbă starea serverului — `pregateste-sistemul`, `instaleaza-versiunea`, `copie`, `restaureaza`
(toate felurile), `muta-datele`, `date-de-proba`, `teste`, `proba-b`, `proba-c restaurare` — merg ca **operații**: scriptul e pornit
desprins de legătura SSH, cu tot ce spune scris într-un jurnal de pe server (`/srv/ofertare/jurnale/`), iar cel care
l-a pornit doar urmărește jurnalul. Dacă legătura cade la mijloc, operația merge până la capătul ei — sau până la
oprirea ei curată —, iar jurnalul rămâne întreg, cu ultimul rând `=== incheiat: <când> · cod <cod>`.

- `pe-server.sh intretinere ultima-operatie` — tot ce a spus ultima operație și cum s-a încheiat; dacă încă merge, o
  urmărește până la capăt și iese cu codul ei. **Asta se rulează după orice legătură căzută, înainte de a porni
  ceva din nou.**
- `pe-server.sh intretinere operatii` — ultimele operații, câte un rând: când, care, cum s-a încheiat.
- `pe-server.sh stare` arată și el ultima operație.

**O singură operație odată.** Cât merge o operație, alta nu pornește: a doua e refuzată și i se spune care e în lucru
și cum se urmărește (`intretinere.sh ultima-operatie`). Un script chemat dintr-o operație (copia, din instalare) nu e
o a doua operație: scrie în jurnalul ei. **Copia de noapte** așteaptă cel mult 30 de minute o operație aflată în
lucru; dacă tot nu poate porni, noaptea rămâne fără copie și asta se vede: rând „esuata” în `loc1.stare`. Un jurnal
rămas fără sfârșit (serverul a fost repornit în mijlocul unei operații) nu ține nimic în loc: operația lui nu mai
merge.

De știut: mesajele de eroare ale unei operații vin pe aceeași ieșire cu restul (jurnalul le ține împreună); codul de
ieșire rămâne al operației. În jurnale nu ajunge nicio parolă: parola contului de măsurătoare se dă înaintea
operației (`proba-b.sh parola`), iar parola de început a contului de probă e arătată după operație, direct celui
care a pornit scriptul — dacă legătura a căzut între timp, `pe-server.sh date-de-proba parola` o arată o singură dată.

## Ordinea de rulare (prima instalare)

Toate comenzile se dau de pe calculatorul din birou, din depozit, în Git Bash.

1. **Cheia.** Furnizorul pune cheia lui Code la instalarea serverului. Dacă nu o pune, Ionuț rulează `pune-cheia.cmd`.
2. **Legătura** — o singură dată:
   `bash instalare/de-la-birou/leaga-serverul.sh <adresa-serverului>`
3. **Scripturile serverului**, fără instalare:
   `bash instalare/de-la-birou/trimite-versiunea.sh <commit> --doar-uneltele`
4. **Pregătirea sistemului**:
   `bash instalare/de-la-birou/pe-server.sh pregateste-sistemul <adresa-aplicației>`
   La sfârșit spune dacă sistemul cere o repornire (după o actualizare a nucleului). Dacă o cere, se face atunci,
   înaintea instalării: `bash instalare/de-la-birou/pe-server.sh intretinere reporneste-serverul`
5. **Instalarea**:
   `bash instalare/de-la-birou/trimite-versiunea.sh <commit>`
6. **Datele de probă** (o singură dată, pe baza goală):
   `bash instalare/de-la-birou/pe-server.sh date-de-proba`
   Parola de început a contului de probă al lui Ionuț se arată o singură dată; fișierul de parole se șterge imediat
   după ce a fost arătată.
7. **Suita de teste, pe server**:
   `bash instalare/de-la-birou/pe-server.sh teste`
8. **Locul 2 al copiilor** (după acordul lui Ionuț asupra folderului de copii, care e în afara depozitului):
   `bash instalare/de-la-birou/cheia-copiilor.sh <folderul-de-copii>`, apoi
   `bash instalare/de-la-birou/pe-server.sh copie noapte` și `bash instalare/de-la-birou/trage-copia.sh`;
   tragerea zilnică, după acordul lui Ionuț: `bash instalare/de-la-birou/programeaza-tragerea.sh pune`
9. **Proba** (capitolul 7 din fișă): `pe-server.sh proba-a`, `proba-a4.sh <fișier>`, `pe-server.sh proba-b`
   (notează și memoria, cât ține măsurătoarea — cu vârful ținut de sistem, `memory.peak`), `masoara-b.sh <fișier.json>`,
   `perechi.sh <folder-PDF> <folder-liste>`, `capturi.sh <folder>`, `pe-server.sh proba-c porneste`,
   `urmareste-48h.sh <fișier>` (la un răspuns rău notează și dacă biroul avea internet),
   `urmareste-48h.sh repornire <fișier>`, `pe-server.sh proba-c restaurare`, `pe-server.sh proba-c rezumat` și,
   la sfârșitul probei, `pe-server.sh proba-c opreste` — ca pe server să nu rămână nimic programat în afara copiei
   de noapte. Valorile brute se adună în `docs/verificari/S35-proba/`.

O actualizare obișnuită e doar pasul 5, cu commitul nou.

## Cum rulează în imagine migrările, seed-ul, restore și datele de probă

- **Programul** rulează compilat: `node dist/index.js` (imaginea îl compilează la construire).
- **Migrările**: `npx prisma migrate deploy`, din imaginea aplicației — linia de comandă `prisma` e în imagine, cu
  motoarele ei aduse la construire, deci migrările nu au nevoie de internet. Le rulează `instaleaza-versiunea.sh`,
  cu imaginea versiunii noi, înainte de comutare.
- **Seed-ul și restore** (`npm run seed`, `npm run restore -- <arhivă>`) rulează cu `tsx`, tot din imaginea
  aplicației: pachetele de lucru (`tsx`, `prisma`, `typescript`) rămân în imagine tocmai pentru asta.
- **Datele de probă** (`npm run date-de-proba`) rulează din **imaginea de teste**, fiindcă se sprijină pe ajutoarele
  din `server/tests`. Imaginea de producție nu cuprinde `server/tests` și nu depinde de el. Comanda de pe server e
  `date-de-proba.sh`; containerul de teste e șters la sfârșit, nu rămâne pornit.

## Copiile

- **O copie** e un folder cu: `baza.dump` (`pg_dump`), `date.tar` (folderul de date), `randuri.txt` (numărul de
  rânduri pe fiecare tabel), `date-fisiere.sha256` (suma fiecărui fișier), `continut.txt` (versiunea softului, data)
  și `sume.sha256`. Copia își primește numele abia după ce a fost verificată de la un capăt la altul.
- **Locul 1 — pe server**, necriptat, citibil doar de root: ultimele 7 copii de noapte (la 03:00) și cele dinaintea
  ultimelor 3 actualizări. O copie eșuată nu șterge nimic. Înaintea primei instalări nu e nimic de copiat: copia de
  noapte o spune și iese curat, fără rând „esuata”.
- **Locul 2 — calculatorul din birou**: `trage-copia.sh`, o dată pe zi. De pe server pleacă doar geamăna criptată a
  copiei celei mai noi (`gpg`, cu cheia publică a copiilor). Cheia de tragere poate rula pe server doar `da-copia.sh`.
  Semnul „trasă la …” apare pe server doar după ce calculatorul din birou a verificat suma de control și a confirmat-o.
  La birou se păstrează 30 de zile și prima copie din fiecare lună, 12 luni. Pe calculatorul din birou nu se pune
  nicio sarcină programată fără acordul lui Ionuț: până atunci, tragerea se pornește de mână. Sarcina
  (`programeaza-tragerea.sh pune`, zilnic la 07:30) merge doar cât e cineva intrat în contul Windows: după o
  repornire a calculatorului, tragerile se opresc până intră cineva în cont. Ce scrie fiecare tragere se adună în
  `trageri.log`, în folderul de copii.
- **Locul 3** nu e construit; pagina „Server și copii” îl arată ca nepornit.
- **Fișierele de stare** (`loc1.stare`, `loc2.stare`): un rând pe copie, `când;reusita|esuata;octeți`. Rândul
  „reusita” se scrie abia după verificare; fișierul se înlocuiește dintr-o mișcare; se țin ultimele 400 de rânduri.
- Nimic din copii nu intră în git.

## Ce pune `pregateste-sistemul.sh`

Nu presupune nimic instalat în afară de `ssh`, `bash` și `apt`. Pune, în ordine:

1. actualizările sistemului și uneltele de bază: `ca-certificates curl gnupg openssl tar gzip coreutils util-linux
   tzdata ufw unattended-upgrades fio sysbench`;
2. fusul sistemului: `Europe/Bucharest`;
3. Docker, din depozitul lui oficial: `docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`;
4. firewall-ul (`ufw`): intră doar 22, 80 și 443;
5. actualizările de securitate automate;
6. un fișier de schimb de 2 GB, dacă serverul nu are niciunul;
7. folderele softului și fișierul de setări: parola bazei, secretul sesiunilor și parola contului de măsurătoare se
   fac aici, aleatoare, o singură dată — nu se afișează și nu pleacă de pe server;
8. intrarea pe server doar cu cheia (întâi verifică faptul că root are o cheie; altfel nu închide nimic);
9. parola de root, înlocuită cu una aleatoare pe care nu o știe nimeni;
10. programarea copiei de noapte.

Se poate rula de mai multe ori: fiecare pas se uită întâi dacă mai are ceva de făcut. De știut: porturile publicate
de Docker (80 și 443) nu trec prin `ufw`; de aceea baza nu are niciun port publicat.

## Ce faci când…

### …serverul a fost reinstalat sau e unul nou (amprenta)

Un server reinstalat are altă amprentă, iar legătura e refuzată — așa și trebuie. **Amprenta nu se înlocuiește
singură și refuzul nu se ocolește.** Serverul nu se reinstalează din panou fără o hotărâre a lui Ionuț. Cu hotărârea
luată:

1. se scoate amprenta veche, cu bună știință:
   `ssh-keygen -R <adresa-serverului> -f ~/.ssh/known_hosts_roofdata_app`
2. dacă furnizorul a pus cheia lui Code la reinstalare, se ia amprenta nouă la prima legătură:
   `ssh -F ~/.ssh/config_roofdata_app -o StrictHostKeyChecking=accept-new roofdata-app whoami`
   dacă nu a pus-o, Ionuț rulează `pune-cheia.cmd` (îi arată amprenta și îl întreabă înainte de a o ține minte);
3. amprenta nouă se arată cu `ssh-keygen -l -f ~/.ssh/known_hosts_roofdata_app` și se notează în `docs/JURNAL.md`;
4. se continuă cu „Ordinea de rulare”, de la pasul 3.

### …serverul se mută la alt furnizor

1. `leaga-serverul.sh <adresa-nouă>`, apoi amprenta, ca mai sus.
2. `trimite-versiunea.sh <commit> --doar-uneltele`, apoi `pe-server.sh pregateste-sistemul <adresa-aplicației>`.
3. Copia cea mai nouă de la birou se decriptează **acolo** (cheia privată nu pleacă de pe calculatorul din birou) și
   se trimite prin legătura criptată:
   `gpg --homedir <folderul-de-copii>/inel --decrypt --output <copie>.tar <copie>.tar.gpg`
   `scp -F ~/.ssh/config_roofdata_app <copie>.tar roofdata-app:/srv/ofertare/arhive/`
4. `pe-server.sh instaleaza-versiunea /srv/ofertare/arhive/ofertare-<commit>.tar.gz --doar-pregatire`
   (despachetează, construiește și pornește doar baza, goală).
5. `pe-server.sh restaureaza /srv/ofertare/arhive/<copie>.tar` — restaurează și verifică rândurile și sumele.
6. `trimite-versiunea.sh <commit>` — aplică migrările mai noi decât copia și pornește aplicația.
7. Ionuț mută adresa aplicației spre serverul nou (la cel care ține numele site-ului). Certificatul se ia singur.
8. `cheia-copiilor.sh <folderul-de-copii>` — trimite din nou părțile publice ale cheilor copiilor.
9. Fișierul decriptat `<copie>.tar` se șterge de la birou.

### …trebuie restaurată o copie pe același server

Doar cu hotărârea lui Ionuț. O restaurare nu se face niciodată singură.

1. `pe-server.sh stare` — arată copiile cele mai noi (stau în `/srv/ofertare/copii/noapte` și `…/actualizare`).
2. `pe-server.sh restaureaza --pune-deoparte` — pune deoparte baza și fișierele de acum, în ordinea aceasta:
   - face o copie a datelor de acum (în `copii/actualizare`) și îi spune numele;
   - oprește aplicația;
   - copiază fișierele într-un volum alăturat și le verifică (aceleași sume de control ca în folderul de date);
   - redenumește baza și face în locul ei una goală;
   - abia la sfârșit golește folderul de date: se golește abia după ce copia lui din volumul alăturat a fost
     verificată.

   Dacă pasul pică oriunde înaintea golirii, pune serverul cum era (șterge doar volumul făcut de el, baza își ia
   numele înapoi, aplicația e repornită) și spune ce n-a mers. Dacă baza sau volumul „deoparte” cu numele ales
   există deja, refuză (numele poartă minutul: se încearcă din nou peste un minut).
3. `pe-server.sh restaureaza /srv/ofertare/copii/noapte/<copie>` — refuză dacă baza sau folderul de date nu sunt
   goale; la sfârșit verifică numărul de rânduri pe fiecare tabel și sumele de control ale fișierelor.
4. `pe-server.sh instaleaza-versiunea /srv/ofertare/arhive/ofertare-<commit>.tar.gz` — pornește aplicația.
5. Ce e pus deoparte (baza redenumită și volumul alăturat) rămâne pe server până hotărăște Ionuț ce se face cu el;
   `pe-server.sh stare` îl arată, ca să nu fie uitat pe disc. Script care să-l șteargă nu există.

**Dacă restaurarea copiei alese nu reușește** (pasul 3): se restaurează copia făcută la începutul pasului 2 — cea mai
nouă din `copii/actualizare`, cu numele spus de script. Dacă restaurarea a rămas la jumătate (baza sau folderul de
date nu mai sunt goale), întâi încă o dată `pe-server.sh restaureaza --pune-deoparte`, apoi restaurarea. De știut:
fiecare `--pune-deoparte` face o copie nouă în `copii/actualizare` (a doua oară, a stării rămase la jumătate), deci
copia bună e cea a primei rulări — cu numele notat atunci —, nu neapărat ultima din folder.

Dacă vrei doar dovada că o copie se poate restaura: `pe-server.sh restaureaza --de-proba <copie>` — lucrează într-o
bază și într-un folder de probă, pe care le șterge la sfârșit, fără a atinge datele adevărate.

### …versiunea nouă e greșită și trebuie cea dinainte

Dacă versiunea nouă nu pornește, `instaleaza-versiunea.sh` revine singură și, odată ce versiunea dinainte răspunde
din nou sănătos, șterge ce a rămas din cea nouă: folderul, imaginea și arhiva ei. Când nu poate șterge pe loc (prima
instalare, la care aplicația rămâne pornită ca să i se citească jurnalul; sau revenirea care n-a reușit), versiunea
e ținută minte în `versiuni-nepornite.txt` și e ștearsă la următoarea instalare reușită. La fel o versiune a cărei
imagine nu s-a construit (versiunea care mergea rămâne neatinsă): folderul și arhiva ei sunt ținute minte ca
„nepornite” și curățate la următoarea instalare reușită — ca și folderele de versiuni rămase fără imagine de la
instalări mai vechi. O versiune care a mai mers cândva nu e ștearsă așa: rămâne a regulii „ultimele 3”. De știut: după o instalare căzută, uneltele de pe server
(`unelte/`) rămân cele ale versiunii trimise — se aduc la loc cu `trimite-versiunea.sh <commitul-bun> --doar-uneltele`.

Dacă pornește, dar e greșită:
`trimite-versiunea.sh <commitul-dinainte>` (sau, cu arhiva încă pe server,
`pe-server.sh instaleaza-versiunea /srv/ofertare/arhive/ofertare-<commitul-dinainte>.tar.gz`).
Migrările rămân aplicate: sunt doar aditive, deci versiunea veche merge pe baza migrată. Datele nu se dau înapoi;
copia dinaintea actualizării e în `/srv/ofertare/copii/actualizare`.

### …un Admin general și-a pierdut parola

Contul Admin general și cel de rezervă nu se modifică din ecran, nici unul de către celălalt. Ionuț, pe calculatorul
din birou: dublu clic pe `instalare/de-la-birou/parola-admin-general.cmd`. Fereastra cere adresa de e-mail a contului
și parola nouă, de două ori (cel puțin 10 caractere, fără diacritice; ce tastează nu se vede). La sfârșit spune
„Gata” sau de ce nu a mers. Contul iese de pe toate dispozitivele, iar blocajul de după încercări greșite e ridicat.

Parola trece doar pe intrarea comenzilor, prin legătura cu cheia: nu ajunge în linia de comandă, în vreun fișier sau
în jurnalele serverului. De aceea scriptul nu merge ca operație și nu lasă jurnal; urma lui e rândul din jurnalul
softului. Cât merge o operație pe server, refuză. Dacă legătura cade la mijloc, parola e ori cea veche, ori cea nouă.

### …certificatul nu s-a înnoit

Proxy-ul îl înnoiește singur, cu mult înainte să expire. Dacă browserul spune că a expirat:

1. `pe-server.sh intretinere jurnal proxy 200` — jurnalul spune de ce (de regulă: adresa aplicației nu mai duce la
   acest server sau porturile 80 / 443 nu mai ajung la el).
2. Ionuț verifică, la cel care ține numele site-ului, că adresa aplicației duce direct la server („DNS only”).
3. `pe-server.sh intretinere reporneste proxy` — proxy-ul încearcă din nou imediat.

### …discul e plin

Semnele: copia de noapte eșuează (pagina „Server și copii” arată rândul roșu), aplicația nu mai poate scrie fișiere.

1. `pe-server.sh intretinere spatiu` — arată ce ocupă discul.
2. `pe-server.sh intretinere curata-docker` — șterge resturile de la construirea imaginilor (nu atinge datele).
3. Dacă nu ajunge: copiile și versiunile vechi se șterg singure, după regulile lor; ce rămâne mare e baza sau
   folderul de date — atunci serverul are nevoie de un disc mai mare. Copiile nu se șterg de mână.

### …legătura a căzut în timpul unei instalări, al unei copii sau al unei restaurări

Operația nu s-a oprit: a mers mai departe pe server. Nu porni nimic din nou până nu afli cum s-a încheiat:
`pe-server.sh intretinere ultima-operatie` (dacă încă merge, o urmărește până la capăt), apoi `pe-server.sh stare`.

### …aplicația nu răspunde

`pe-server.sh stare`, apoi `pe-server.sh intretinere jurnal aplicatie`. Repornire: `pe-server.sh intretinere reporneste aplicatie`.

## Ordonarea bazei

Ordonarea (alfabetul listelor) e o **setare a serverului**: `BAZA_ORDONARE` din fișierul de setări, o ordonare ICU;
`pregateste-sistemul.sh` o pune pe `und` (cea generală, fără regulile unei limbi). Se scrie explicit la facerea
oricărei baze goale: la prima instalare (compunerea o dă bazei la naștere), la `restaureaza.sh --pune-deoparte`, la
restaurarea de probă și la baza de test. O bază care există o păstrează pe a ei.

- `pe-server.sh intretinere ordonarea` — arată setarea și ordonarea cu care a fost făcută baza aplicației.
- `pe-server.sh intretinere ordonarea <valoare>` — schimbă setarea (`und`, `ro`, `en-US`…); refuză o ordonare
  pe care baza nu o cunoaște. Baza aplicației o primește la următoarea ei facere din nou: `--pune-deoparte`, apoi
  restaurarea unei copii sau mutarea datelor. Așa ordonarea bazei în care intră datele reale se hotărăște după
  listele comparate la S35, fără reinstalarea serverului.

## Mutarea datelor reale (S36)

Datele pleacă de la birou o singură dată, ca export complet făcut de Ionuț din ecran („Descarcă tot”). Datele de la
birou nu sunt atinse: exportul și dovada doar citesc. **Mutarea nu costă nimic dacă nu reușește.**

1. **Pe server, înaintea exportului** (Code): versiunea de pe server = commitul de la birou (`trimite-versiunea.sh`);
   `pe-server.sh stare`; numărul propunerilor de import neconfirmate din baza de la birou (doar citire — dacă sunt,
   Ionuț hotărăște întâi ce face cu ele); `pe-server.sh restaureaza --pune-deoparte` — datele de probă sunt puse
   deoparte (nu șterse), aplicația e oprită, baza și folderul de date rămân goale. Baza goală poartă ordonarea din
   setare. Abia când serverul e gol și gata e chemat Ionuț: între export și dovadă trec minute, nu ore. De aici până
   la trimitere nu se mai comite nimic: softul de la birou trebuie să rămână la commitul de pe server.
2. **La birou** (Ionuț), în ordinea aceasta: dezactivează contul de test, ca pe internet să nu ajungă activ nicio
   clipă; face exportul din ecran, **o singură dată**, și îi spune lui Code numele fișierului. Code îl
   copiază în folderul de copii, în `mutare` (singurul fișier pe care îl atinge în Descărcări).
   `trimite-exportul.sh` primește doar fișiere de acolo. **După descărcare nimeni nu mai face nimic în softul de
   la birou — nici măcar o intrare în cont — până la cuvântul „Merge”**: orice rând scris după export oprește
   mutarea. Singurul rând îngăduit e cel pe care softul îl scrie în jurnal despre exportul însuși (e scris după ce
   exportul și-a citit datele, deci nu e niciodată în export): dovada îl lasă deoparte, numit și numărat. Dacă între
   export și dovadă softul a luat singur cursul zilei, scriptul o spune limpede și se face un export nou: două
   minute.
3. **De la birou**: `trimite-exportul.sh <fișier.zip>` — softul de la birou și cel de pe server trebuie să fie la
   același commit; migrările bazei de la birou trebuie să fie cele ale versiunii; exportul trebuie să fie la zi
   (aceleași numărători ca baza și nimic scris după el). Arată numărul **propunerilor de import neconfirmate**: după
   mutare nu mai pot fi confirmate. Apoi **proba de la birou**: exportul e restaurat pe o schemă de test făcută
   pentru asta (ștearsă la sfârșit) și comparat cu dovada bazei de la birou, cu aceeași regulă ca pe server. Trece →
   aceeași dovadă pleacă pe server odată cu exportul (baza de la birou e citită o singură dată) și rămâne păstrată
   în folderul mutării. Nu trece → mutarea se oprește aici, **cu serverul neatins**; scriptul spune tabelul, coloana
   și numărul de rânduri.
4. **Pe server**: `pe-server.sh muta-datele <fișier.zip>` — migrările, restaurarea (`npm run restore`, din
   imaginea aplicației), **dovada** serverului și compararea ei cu dovada de la birou: pentru fiecare tabel numărul
   de rânduri și suma de control a conținutului (calculate de PostgreSQL, la fel pe Windows și pe Linux), lista
   migrărilor, contoarele seriilor, fișierele (lista și sumele celor din export față de folderul de date al
   serverului) și fiecare fișier numit în bază, căutat pe disc cum îl caută softul. Abia apoi pornește aplicația și
   se scrie semnul „date reale”.
5. **Dacă mutarea nu iese** — verificarea nu trece sau aplicația pornită nu răspunde la `/api/sanatate`: un
   singur fel de eșec, **serverul gol și oprit**. Aplicația e oprită (dacă a apucat să pornească), ce s-a restaurat
   se golește la loc, semnul nu se scrie, exportul se șterge de pe server, iar lucrul continuă la birou. Ce diferă e
   spus cu tabelul, coloana și numărul de rânduri — niciodată cu conținut. „Gol” devenit „necompletat” (un text gol
   dintr-o coloană care poate rămâne necompletată se întoarce din export ca necompletat) e prins și numit; trece
   doar cu îngăduința dată **pe coloane numite** — `--ingaduie-gol-necompletat <tabel.coloană>`, câte una la
   fiecare `--ingaduie-…`, la `trimite-exportul.sh` și la `muta-datele` —, cu hotărârea lui Claude chat, pe
   raportul repetiției cu datele reale. Un „da” general nu există: aceeași diferență în altă coloană oprește mutarea.
6. **După „Merge”**: `ingheata.sh acum <adresa> --la-cuvantul-merge` oprește instanța de lucru de la birou și pune
   semnul `INGHETAT.txt` (se comite); `pornire.cmd` nu mai pornește nimic. Imediat după:
   `ingheata.sh dovada <fișier.zip>` scoate din nou dovada bazei de la birou — același export, aceeași regulă — și o
   compară cu cea păstrată la trimitere. La fel → se trece în JURNAL. Altfel → tabelele și numărul de rânduri ajung
   la Ionuț, care hotărăște (ce s-a scris la birou între dovadă și înghețare se trece de mână pe server); un curs nou
   luat singur de soft se spune, dar nu cere nimic. Apoi prima copie a datelor reale: `pe-server.sh copie noapte`,
   apoi `trage-copia.sh`.

**Mutarea s-a făcut la 26 decembrie 2026** (`docs/verificari/S36-mutarea.md`).

**Ce se face cu un export rămas pe server**: `muta-datele` șterge exportul la sfârșit, reușit sau nu; unul trimis și nefolosit
(mutarea amânată după `trimite-exportul.sh`) rămâne în folderul mutării, citibil doar de root — și poartă parolele
criptate ale conturilor. `pe-server.sh stare` (sau `pe-server.sh stare exporturi`) spune câte au rămas și de
când, fără nume; `pe-server.sh intretinere scoate-exporturile` le scoate (dovezile, care poartă doar numărători și
sume, rămân). Nu merge cât e o operație în lucru.

**Ce nu trece prin export, cu bună știință**: sesiunile de intrare (fiecare intră din nou, cu parola lui), evidența
migrărilor (se compară ca listă) și rândurile brute ale propunerilor de import (propunerile neconfirmate se pierd ca
propuneri: fișierele lor se reîncarcă).

**Repetiția** (înaintea zilei mutării): același drum, cu un export de probă făcut la birou
(`npx tsx scripts/mutare/export-de-proba.ts` — refuză o bază cu vreo firmă care nu e de probă) și cu
`--repetitie` la amândouă scripturile; semnul „date reale” nu se scrie. **Repetiția cu datele reale, la birou**
(fără server), cu aceeași comandă care rulează în ziua mutării: `trimite-exportul.sh <fișier.zip> --doar-proba
[--ingaduie-gol-necompletat <tabel.coloană>]` — dovada bazei de lucru (doar citită), apoi exportul restaurat într-o
schemă de test făcută pentru asta și comparat cu ea; schema și folderul repetiției se șterg. Serverul nu e întrebat
și nu primește nimic. **Întoarcerea** (de pe server la birou, cu date de probă): `pe-server.sh export-de-proba fa`,
`adu-intoarcerea.sh <folder>`, `intoarcerea.sh …`, `pe-server.sh export-de-proba sterge`.

**După mutare**: datele de probă și măsurătoarea B sunt refuzate; `trimite-versiunea.sh` trimite doar commituri de
pe `origin/main` (dacă GitHub nu răspunde, refuză). Ce e pus deoparte pe server rămâne până hotărăște Ionuț.

**Întoarcerea la birou** (doar dacă serverul nu mai e de folosit, la hotărârea lui Ionuț): export complet făcut pe
server, din ecran → baza de lucru de la birou pusă deoparte (redenumită, nu ștearsă) → bază goală, migrările,
`npm run restore` → dovezile, comparate → se scoate semnul `INGHETAT.txt` (un commit). Drumul se încearcă
dinainte, cu date de probă: `intoarcerea.sh`.

## Ce nu a putut fi dovedit înainte de server (se dovedește la S35)

Pe calculatorul din birou nu există Docker, deci aici s-au verificat doar: sintaxa scripturilor, regulile de păstrare,
fișierele de stare, `da-copia`, refuzul restaurării, criptarea, arhiva lui `trimite-versiunea` și textul imaginii, al
compunerii și al proxy-ului (`server/tests/adm-s34e.test.ts`), iar la a doua completare: jurnalul operațiilor,
versiunea care n-a pornit, uneltele de verificare ale lui S35 (`server/tests/adm-s34f.test.ts`). Rămân de dovedit pe
server:

1. construirea imaginii: instalarea pachetelor și construirea interfeței pe Linux din `package-lock.json` făcut pe
   Windows (pachetele opționale de platformă); motoarele Prisma aduse la construire;
2. compunerea: că fișierul e primit de Docker, sănătatea bazei și a aplicației, pornirea după bază, repornirea
   singură, limitele de memorie sub cinci PDF-uri deodată, fusul din containere;
3. migrările, seed-ul, restore și datele de probă, rulate în imagine;
4. Chrome pe Linux: PDF-urile ies la fel ca la birou;
5. suita de teste și etaloanele, pe Linux (nume de fișiere, ordonare, căi, sfârșit de rând al fișierelor de import);
6. baza: ordonarea „ca la birou”, prin liste comparate;
7. proxy-ul: certificatul, antetele, jurnalul fără partea de după „?”;
8. `pregateste-sistemul.sh` de la un capăt la altul: firewall-ul, intrarea doar cu cheia, parola de root;
9. instalarea unei versiuni, revenirea singură la eșec, revenirea la o versiune dinainte, păstrarea ultimelor 3;
10. oprirea la semnal a programului întreg (20 de secunde), în container;
11. copia de noapte programată, geamăna criptată, tragerea la birou cu confirmare, restaurarea adevărată și cea de
    probă; `restaureaza --pune-deoparte` pe Docker adevărat (redenumirea bazei, volumul alăturat);
12. cifrele probei A, B și C — și citirea memoriei containerului aplicației din socoteala sistemului (cgroup), la B,
    cu `memory.peak`;
13. operațiile desprinse de legătură, pe Linux (`setsid`, zăvorul `flock`): o instalare cu legătura închisă la
    mijloc merge până la capăt, iar `intretinere ultima-operatie` îi arată jurnalul întreg; copia de noapte pornită
    de programare își face și ea jurnalul;
14. ștergerea versiunii care n-a pornit, pe Docker adevărat (imaginea, nu doar folderul și arhiva);
15. sarcina zilnică de la birou: că Windows primește fișierul sarcinii și că tragerea merge la ora ei
    (`programeaza-tragerea.sh` e scris și testat cu un martor; nu a fost rulat).
16. o singură operație odată, pe Linux: recunoașterea operației în lucru după mediul programului
    (`/proc/<număr>/environ`), așteptarea copiei de noapte;
17. facerea unei baze goale cu ordonarea din setare (`CREATE DATABASE … LOCALE_PROVIDER icu ICU_LOCALE …`), pe
    PostgreSQL-ul din imagine; `intretinere ordonarea`;
18. mutarea datelor (la repetiția din S36): restaurarea rulată în imaginea aplicației cu exportul dat doar la citit,
    drepturile folderului mutării (utilizatorul fără drepturi al imaginii), dovada scoasă în container și comparată
    cu cea de la birou (Windows față de Linux), golirea la loc după o verificare care nu iese;
19. înghețarea (`ingheata.sh`): e scris și testat cu martori; pe instanța de lucru adevărată se rulează o singură
    dată, la cuvântul „Merge”.
