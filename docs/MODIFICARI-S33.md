# MODIFICĂRI S33 — atenționări lângă preț

Versiunea 1.1 · 23 decembrie 2026 (planul lui Code — `docs/verificari/S33-plan.md` — verificat de Claude chat; se adaugă „Decizii la planul S33”; specificația adusă la ce a găsit planul în cod: Zona B în afara adunării, semnele și etichetele de la (b), locul pragului și clipa salvării de la (d); constatarea despre prețurile de bază devine **BUG-36**, de hotărât) · v1.0 · 23 decembrie 2026 (**APROBAT** de Ionuț, pe simulare: „A, b, d rămân valabile… La d e ok” — se construiesc **(a), (b) și (d)**, cu pragul de la (d) la 20 %; (e) nu acum; cele trei au de acum textul complet, în formatul celorlalte modificări) · v0.4 · 23 decembrie 2026 (simularea `docs/design/simulari/S33-simulare-atentionari.pdf` — 3 pagini, și ca imagini — pentru (a), (b), (d) și (e), trimisă lui Ionuț; (a), (b) și (d) precizate după ea și după ce s-a construit în S31; Ionuț încă nu alesese) · v0.3 · 21 decembrie 2026 (propunerea **(c)** e construită în S31, oprirea 3 — nu mai e de ales aici; rămân (a), (b), (d), (e), (f), (g)) · v0.2 · 21 decembrie 2026 (propunerea **(c)** are textul complet în `MODIFICARI-S31.md` v1.8 și poate intra în oprirea 3 a S31, la cuvântul lui Ionuț; din cele anunțate pentru S31, BUG-31, M18 și BUG-33 sunt construite) · v0.1 · 19 decembrie 2026 · Scris de Claude (chat) din cererea lui Ionuț (19.12.2026). Format ca la celelalte `MODIFICARI-Sxx.md`. Lotul S33 = **M21 (a), (b), (d)**, după S32. Motorul nu se atinge. Simulare: `docs/design/simulari/S33-simulare-atentionari.pdf` (3 pagini; paginile și ca imagini, `…-pagina-1…3.png`) — văzută de Ionuț; e referința de așezare.

Cererea, în cuvintele lui: „Mi-ar plăcea să găsim chiar mai multe variante de atenționare de genul acesta, când sunt lucruri care diferă semnificativ. De cele mai multe ori prețurile astea le transmitem verbal, și nu mai verifică nimeni exact din ce e compus prețul, și astfel putem da prețuri greșite care costă mult.” Pornită de la o variantă trecută pe Grande Mat la care accesoriile standard au rămas pe mat (BUG-31, `MODIFICARI-S31.md`).

**Ce există deja, din S31** (nu se repetă aici; toate sunt construite: BUG-31, M18 și BUG-33 — oprirea 2, 21.12.2026; BUG-32 și M19 — oprirea 3, 21.12.2026): întrebarea la schimbarea finisajului, a grosimii sau a culorii învelitorii și marcajul cu oprire pentru accesoriile rămase pe altă cheie (BUG-31); întrebarea și eticheta la altă culoare decât a învelitorii, inclusiv pentru sistemul pluvial, și rândul „Culori în comandă” (M18); învelitoarea fără culoare nu se comandă (BUG-33); PDF-urile „generat pe oferta veche” (BUG-32); îndemnul spre variantă după transmitere (M19). Din fișă: nicio linie și niciun total sub achiziție (FISA-OFERTARE 11.6).

---

## M21 (a) — „Din ce e compus prețul”, lângă total — APROBAT (Ionuț, 23.12.2026, pe simulare — pagina 1)

**Acum.** Totalul ofertei stă în capul paginii (lei, cu TVA) și se spune clientului la telefon (FISA-OFERTARE 11.1). Din ce e compus se vede doar derulând fila Produse; fila „Prețuri și documente” are liniile de preț, ținta și totalurile documentului, nu și o privire pe rubrici. Atenționările din S31 apar în clipa schimbării sau în rubrica lor — nu acolo unde se citește prețul.

**Corect ar fi.**
- **Totalul din capul paginii se poate deschide**: clic pe el arată lista „Din ce e compus prețul”, sub capul paginii, peste conținut, **din orice filă**; al doilea clic, clicul în afara ei sau Esc o închid. Pe telefon: atingerea totalului deschide lista peste pagină.
- **În fila „Prețuri și documente” aceeași listă stă deschisă, prima** — înaintea blocului „Rezultat”.
- **Rândurile**: câte unul pentru fiecare învelitoare și pentru fiecare rubrică ce are ceva în ea, în ordinea rubricilor din fila Produse. Unde o rubrică are mai multe grupe pe chei diferite (accesoriile fiecărei învelitori, o secțiune de sine stătătoare, al doilea sistem pluvial, a doua variantă de șipcă), câte un rând pe grupă. **Tot ce intră în total apare într-un rând**: nimic din total nu rămâne în afara listei. **Zona B nu intră în totalul ofertei** (e supliment la ofertă), deci nu e rând în adunare: apare sub linia de total, pe un rând aparte — „În afara totalului — Zona B (supliment): N linii · X lei”.
- **Pe fiecare rând**: numele rubricii · **pe ce e** (la învelitoare: modelul, finisajul, grosimea, culoarea; la accesorii: finisajul, grosimea și culoarea grupei, cu „ca învelitoarea” când sunt aceleași; la sistemul pluvial: sistemul și culoarea; la celelalte: culorile care apar în ele, dacă apar) · **cât e** (la învelitoare, suprafața în mp; la celelalte, numărul de produse) · **cât face** — cu TVA, în lei: ce plătește clientul (după discountul afișat, dacă modul de prezentare are unul).
- **Adunate, sumele dau exact totalul din capul paginii.** Se iau din același rezultat din care vine totalul; restul de rotunjire se așază astfel încât adunarea să iasă la ban (principiul din FISA-OFERTARE 11.2). Totalul nu se schimbă.
- Lista arată oferta **salvată**, ca totalul; cât e ceva nesalvat sau refuzat, o spune pe un rând („se aduce la zi după salvare”), fără cifre amestecate.
- **Semnele**: galben — „altă culoare decât învelitoarea” (eticheta din S31, M18: lucru permis, confirmat o dată); roșu — rubrica ce oprește oferta, cu numele opririi de pe marcajul de sus („pe altă cheie”, „fără culoare”) și cu „Du-mă acolo”. Sunt opririle de azi, arătate și lângă preț; nu se adaugă altele.
- **Lângă total**, în capul paginii: un semn galben cu numărul rubricilor care diferă („⚠ 1 pe altă culoare”); pe telefon, doar semnul, pe total. Marcajul roșu de azi al opririi rămâne cum e.
- **Clic pe un rând** duce la rubrica lui, în fila Produse.
- **Unde**: pe pagina ofertei, în orice status (pe oferta comandată, doar de citit), și pe pagina ciornei. Nu apare pe documente (PDF) și nici în lista de oferte.
- Doar arată: nu schimbă niciun preț, nu oprește nimic, nu salvează nimic.

**Exemplu.** IDM-0061, total 16.581,10 lei: „Învelitoare principală — Iberic · Grande Mat · 0,50 mm · RAL 7016 — 150,00 mp — 9.840,00 · Accesorii standard — Grande Mat · 0,50 mm · RAL 7016 · ca învelitoarea — 6 produse — 2.150,40 · Fixare și etanșare — 4 produse — 1.386,20 · Sistem pluvial A — colorat (lucios) · 125 / 90 · RAL 8017 ⚠ altă culoare decât învelitoarea — 9 produse — 3.204,50 · Total 16.581,10 lei”. Agentul răspunde pe loc și la „cât e doar tabla?” sau „cât e sistemul pluvial?”.

**Cum se verifică.** Teste: pe fiecare dintre cele 13 oferte-model, suma rândurilor = totalul în lei, la ban; la fel în cele trei moduri de prezentare (simplu, listă + discount general, discount pe linie), cu un preț fix pe o linie și cu „Grupă %”; rândurile pentru două învelitori, două sisteme pluviale, o secțiune de sine stătătoare, șipcă; Zona B pe rândul ei din afara totalului; semnul galben la altă culoare; rândul roșu la fiecare oprire (învelitoare fără culoare, accesorii fără culoare, accesorii pe altă cheie); ciorna. Test de ecran: lista se deschide din total în fiecare filă și se închide cu Esc; clicul pe rând duce la rubrică. În browser pe instanța de test, desktop și 390 px, cu capturi.

**Nu se atinge.** Motorul și calculul prețurilor; totalul; documentele; regulile opririlor din S31. Fără migrare.

---

## M21 (b) — pe o variantă: „ce diferă față de varianta de bază” — APROBAT (Ionuț, 23.12.2026, pe simulare — pagina 2)

**Acum.** „Creează variantă” face aceeași ofertă, cu același număr, cu alt model / finisaj / grosime sau alte produse (FISA-OFERTARE 11.7). Cu cât diferă varianta de cea din care a fost făcută și din ce vine diferența nu se vede nicăieri: se deschid amândouă și se compară din ochi.

**Corect ar fi.**
- **Pe pagina unei variante**, lângă total: „+1.980,20 lei față de varianta 1” (sau „−…”, sau „același total ca varianta 1”). Clic deschide caseta.
- **Caseta „Față de varianta N”** stă prima în fila „Prețuri și documente” a variantei, înaintea listei de la (a). Rândurile sunt cele de la (a), luate din amândouă variantele: **varianta de bază** (pe ce e, suma) · **aceasta** (pe ce e, suma) · **diferența** în lei.
- Pe fiecare rând se vede **ce s-a schimbat**, scos în evidență — modelul, finisajul, grosimea, culoarea, suprafața, numărul de produse. **„Neschimbat”** doar când rândul e la fel la ban; altfel, după caz: „aceleași produse și cantități — alt preț”, „alte cantități”, „alte produse”. Rubricile care există doar într-una dintre variante: „nu era în varianta 1 → adăugat”, respectiv „scos”. Rândurile celor două variante se împerechează după locul lor (prima învelitoare cu prima, accesoriile ei cu accesoriile ei), nu după culoare.
- **Rândul de total**: totalul variantei de bază, al acesteia, diferența în lei și în procente (procentul rotunjit la întreg, ca la M21 (c)). Diferențele de pe rânduri, adunate, dau diferența de total.
- **Semnele**: rând roșu când rubrica din varianta aceasta oprește oferta (ca la (a)); un rând galben când cele două variante sunt pe **curs** (sau dată de curs) diferit, când **același produs are alt preț de bază** în cele două variante (numele listei de preț nu ajunge pentru asta — vezi BUG-36) sau când **adaosul real** diferă cu peste 0,05 puncte procentuale — „Varianta 1 e pe cursul 5,0921 (12.12.2026), varianta 2 pe 5,3485 (22.12.2026): o parte din diferență vine din curs, nu din produse.”
- **Cu ce se compară**: cu varianta din care a fost făcută (varianta 3 făcută din a 2-a — cu a 2-a), așa cum sunt amândouă acum. „Deschide varianta 1” duce la ea. Oferta nu ținea minte din ce variantă a fost făcută: de la S33 o ține (coloană nouă); variantele făcute înainte se compară cu varianta dinainte (N−1), iar caseta o spune.
- Pe varianta de pornire (varianta 1) nu apare nimic. Doar compară: nu schimbă nimic în niciuna dintre variante.

**Exemplu.** IDM-0061 · varianta 2, făcută din varianta 1 prin trecerea învelitorii de pe mat pe Grande Mat: „Învelitoare principală: Iberic · mat → Grande Mat — 8.000,00 → 9.840,00 (+1.840,00) · Accesorii standard: mat → Grande Mat, au urmat învelitoarea — 2.010,20 → 2.150,40 (+140,20) · Fixare și etanșare: neschimbat — 1.386,20 · Sistem pluvial A: neschimbat — 3.204,50 · Total 14.600,90 → 16.581,10 lei (+1.980,20 lei · +14 %)”. De spus clientului: „pe Grande Mat e cu 1.980 de lei mai mult”. Dacă accesoriile ar fi rămas pe mat (cazul din 19.12), rândul lor ar fi roșu — „pe altă cheie — oprește oferta”.

**Cum se verifică.** Teste: variantă cu finisajul schimbat (rândurile, ce e scos în evidență, diferențele); rubrică adăugată și rubrică scoasă; doar cantități schimbate; variante pe cursuri diferite, pe liste de preț diferite, pe adaos țintă diferit (rândul galben); suma diferențelor de pe rânduri = diferența de total, la ban; varianta 3 făcută din a 2-a se compară cu a 2-a; pe varianta 1 nu apare nimic; cine nu vede oferta nu vede nici comparația. În browser pe instanța de test, desktop și 390 px, cu capturi.

**Nu se atinge.** Motorul; variantele (niciuna nu se modifică prin comparare); regula „Creează variantă” și întrebarea M19. Migrare: o coloană aditivă pe ofertă (din ce variantă a fost făcută), goală la variantele de până acum; intră în export și în restaurare.

---

## M21 (d) — salt mare de total după o cantitate schimbată — APROBAT (Ionuț, 23.12.2026: „La d e ok” — pragul 20 %; simularea, pagina 3)

**Acum.** O cifră scrisă greșit într-o cantitate (140 în loc de 14, 15 în loc de 150) schimbă totalul fără niciun semn; totalul greșit se poate spune clientului.

**Corect ar fi.**
- **Când**: la ieșirea din căsuța unei **cantități care era deja completată** (bucăți, lungime, mp, lățimea totală a învelitorii, tronsoanele șipcii, cantitatea unei linii — în orice rubrică; Zona B nu, fiindcă nu intră în total), dacă, după recalculare, totalul diferă cu **peste 20 %** de cât era la intrarea în căsuță — în sus sau în jos.
- **Ce spune**, în zona fixă de sus a paginii (se vede oricât e derulată pagina, pe desktop și pe telefon): „**Totalul a crescut cu 38 %** după ultima schimbare — **Coamă mică: 14 → 140 buc** (16.581,10 → 22.868,50 lei). Verifică rândul.”, cu **„Du-mă la rând”** și **„E corect”**. La scădere: „Totalul a scăzut cu 53 % …”.
- **Dispare** la „E corect”, când același rând e schimbat din nou și saltul nu mai e, sau la plecarea din pagină. Un salt nou îl înlocuiește pe cel vechi.
- **Nu apare**: la rândurile noi (de la gol la o valoare) — altfel ar apărea la fiecare rând cât se construiește oferta; la ștergerea unui rând; la schimbarea modelului, a finisajului, a culorii, a prețurilor, a țintei sau a „Grupă %” (nu sunt cantități); când oferta nu avea total înaintea schimbării.
- **Pragul e 20 %** și **nu se scrie în cod**: stă în lista de opțiuni `prag_salt_total` din Zona tehnică → Referințe (un singur rând; îl schimbă Admin general; valoarea de pornire, 20, vine din fișierul de configurare). **Fără rând activ, mesajul nu apare** — dezactivarea rândului e și întrerupătorul.
- La ieșirea dintr-o căsuță care **avea o valoare la intrare** și a fost schimbată, salvarea pleacă pe loc, ca saltul să se poată pune pe rândul bun; la rândurile noi salvarea rămâne exact ca azi. Ce și cum se salvează nu se schimbă.
- **Nu oprește nimic** și nu se ține minte nicăieri (nici în istoric). Lucrează la fel în ciornă.
- **Ce nu prinde**: cifra greșită scrisă într-un rând nou; acolo ajută (a), unde rubrica iese vizibil prea mare.

**Exemplu.** IDM-0061, 16.581,10 lei. La „Coamă mică” 14 devine 140 (49,90 lei bucata, cu TVA): totalul ajunge 22.868,50 lei, +38 % → mesajul. Agentul apasă „Du-mă la rând”, corectează la 14, mesajul dispare. Suprafața învelitorii, 150,00 → 15,00 mp: 7.725,10 lei, −53 % → mesajul de scădere.

**Cum se verifică.** Teste: cantitate existentă schimbată peste prag, în sus și în jos → mesajul, cu rândul, valorile și totalurile corecte; sub prag și exact la prag → nimic; rând nou → nimic; ștergerea unui rând → nimic; „E corect” îl închide; corectarea îl închide; al doilea salt îl înlocuiește pe primul; pragul citit din date (schimbat în test → se aplică). În browser pe instanța de test, desktop și 390 px, **cu pagina derulată** în clipa schimbării: mesajul e în ecran (se verifică poziția, nu doar prezența — ca la BUG-35); „Du-mă la rând” duce la rând.

**Nu se atinge.** Motorul; ce și cum salvează salvarea automată a produselor (se schimbă doar clipa plecării, în cazul de mai sus); regulile statusurilor. Nimic nu se oprește. Fără migrare.

---

## Ce nu se construiește acum

- **(e) Rubrici care de obicei nu lipsesc** — la „Transmisă” și la PDF, o mențiune (nu oprire) când oferta are învelitoare, dar nicio linie la fixare și etanșare sau la accesorii (simularea, pagina 3). **Nealeasă de Ionuț (23.12.2026)**: la colaboratorii care cer doar prețul tablei ar apărea des. Rămâne propunere.
- **(f) Cantități față de suprafață** — holțșuruburi, folie, benzi raportate la mp de învelitoare; mențiune când cantitatea e mult sub sau mult peste. Are nevoie de norme de consum date de Ionuț: fără ele nu se poate face.
- **(g) Curs și listă de preț mai vechi** — la redeschiderea sau la varianta unei oferte vechi: câte zile are cursul și cât diferă de cel de azi. Întâi se verifică ce face softul azi (în planul S33, doar citire — punctul 7 de mai jos); apoi se hotărăște dacă mai trebuie ceva.
- **(c) Față de ce a primit clientul** — construită în S31, oprirea 3 (`MODIFICARI-S31.md`, secțiunea „M21 (c)”): în lista de documente, lângă „generat pe oferta veche”, totalul de pe document și cel de acum, cu diferența.

## De reconfirmat de Code la plan *(Claude chat le-a citit din ecrane, din capturi și din fișă, nu din tot codul)* — răspunsurile: `docs/verificari/S33-plan.md` (23.12.2026)

1. **(a) Sumele.** De unde se iau sumele pe rubrici, în lei cu TVA, în fiecare dintre cele trei moduri de prezentare (și cu preț fix, și cu „Grupă %”), și cum se așază restul de rotunjire ca adunarea să dea exact totalul din capul paginii — fără să se atingă motorul și fără să se schimbe totalul.
2. **(a) Rândurile.** Lista completă a rândurilor pe datele de azi: mai multe învelitori, grupele de accesorii ale fiecăreia, secțiunile de sine stătătoare, mai multe sisteme pluviale, variantele de șipcă, Zona B, produsele din stoc și de la alți furnizori (FISA-OFERTARE cap. 10) — cu ce scrie la „pe ce e” și la „cât e” pentru fiecare.
3. **(a) și (b) pe telefon.** Unde stau semnul galben și „față de varianta N” în bara de sus de pe telefon (lățimea e cea rămasă după V14), cu captură.
4. **(b) Varianta de bază.** Dacă oferta ține minte azi din ce variantă a fost făcută. Dacă nu: coloană nouă (migrare aditivă) pentru variantele de acum înainte, iar la cele vechi comparația se face cu varianta dinainte (numărul mai mic cu unu) — sau altă propunere, spusă în plan.
5. **(d) Pragul.** Unde stă pragul de 20 %, ca să nu fie scris în cod (o setare în Referințe / Zona tehnică, cu valoarea de pornire din fișierul de configurare) și cine îl poate schimba.
6. **(d) Căsuțele.** Care căsuțe din editor sunt „cantități” (panotaj: lungime și bucăți; mp direct; cantitatea liniilor din fiecare rubrică; șipcă; Zona B) și cum se ia totalul „dinainte” când salvarea e automată.
7. **(g) Ce face softul azi** cu cursul și cu lista de prețuri în patru situații — ofertă veche „În lucru” redeschisă, variantă făcută dintr-o ofertă veche, copie a unei oferte vechi, completare la o ofertă comandată: ce curs și ce dată de curs primește, ce listă de prețuri, ce atenționări apar azi și unde. Doar citire; un tabel „situația → ce se întâmplă azi → ce nu se vede”.
8. **Opririle.** Așteptarea: trei — (a), apoi (b), care folosește rândurile de la (a), apoi (d) —, fiecare închisă complet și raportată; următoarea pornește doar la cuvântul lui Ionuț.

## Decizii la planul S33 (23.12.2026) — propunerile lui Code, cu precizările lui Claude chat; sunt cele din mesajul cu care Ionuț aprobă planul

Planul (`docs/verificari/S33-plan.md`, 23.12.2026, commit „docs: planul S33 …”) a fost citit întreg de Claude chat și verificat față de specificație; constatarea despre prețurile de bază a fost verificată și în cod (`server/src/modules/ofe/produse.ts`, `produseCuPret` + `snapshot`).

1. **Trei opriri**, în ordinea (a) → (b) → (d). Fiecare se închide complet (teste scrise înaintea codului, verificare în browser pe desktop și pe 390 px, capturi în `docs/verificari/S33-capturi/` — numite după litera modificării: `a-…`, `b-…`, `d-…` —, JURNAL, ARH, statusuri, commit) și e raportată; următoarea pornește doar la cuvântul lui Ionuț. Scripturile de browser vechi se rulează din nou la fiecare oprire. La opririle 1 și 2, **prima captură (390 px) se arată înaintea restului**, ca așezarea de pe telefon să poată fi oprită devreme.
2. **Alegerile 1–13 și 16–20 ale lui Code rămân.** Pe scurt: sumele pe rubrici se fac pe server, într-un fișier nou din afara motorului, ca părți din totalul în lei, cu restul de rotunjire așezat prin metoda celor mai mari resturi (1, 2); Zona B stă sub total, „în afara totalului” (3); la „Fixare și etanșare” se scrie culoarea pieselor colorate, nu felurile de produse din simulare (4); la șipcă, cantitatea cu unitatea ei (5); semnul galben se judecă pe oferta salvată, cu regula din S31, ținută la fel cu cea din editor printr-un test comun (6); rândul roșu vine din opririle de pe server, fără nicio regulă schimbată (7); lista arată oferta salvată (8); variantele vechi se compară cu varianta dinainte, cu mențiunea în casetă (9); rândurile se împerechează după loc (10); rândul galben de la (b) — curs, același produs cu alt preț de bază, adaos real (11); etichetele „neschimbat” / „aceleași produse și cantități — alt preț” / „alte cantități” / „alte produse” (12); pe telefon, diferența pe al doilea rând al butonului de total (13); căsuțele care sunt „cantități” (16); procentul rotunjit la întreg, pragul strict „peste” (17); când dispare mesajul (18); numele capturilor (19); din (g) nu se construiește nimic în S33 (20).
3. **Precizări la ele.** Mențiunea de la variantele vechi nu poartă o dată scrisă în text („softul nu știe din ce variantă a fost făcută; compar cu varianta N−1”). Coloana nouă se numește după regula celorlalte din tabelă și **intră în export și în restaurare**, cu test.
4. **Alegerea 14 se schimbă: pragul stă doar în bază.** Softul nu citește fișierul de configurare la rulare. La oprirea 3, rândul (lista `prag_salt_total`, valoarea 20) se scrie pe baza de lucru cu acordul lui Ionuț, dat prin mesajul de aprobare — un singur rând, arătat înainte și după, notat în JURNAL (ca la M22). Fără rând activ, mesajul de salt nu apare.
5. **Alegerea 15 se strânge**: salvarea pleacă pe loc doar la ieșirea dintr-o căsuță care avea o valoare la intrare; la rândurile noi salvarea rămâne exact ca azi (0,6 s), cu test care o arată.
6. **Constatarea de la punctul 7 → BUG-36** (`CERERI-BUG-S25.md`): la orice salvare a produselor, prețurile de bază ale tuturor liniilor trec pe lista activă. Contrazice FISA-CATALOG-PRETURI, regula 6 („ofertele existente nu se schimbă; cele «În lucru» pot fi recalculate la cerere”). **Nu se construiește în opririle de mai sus**; o hotărăște Ionuț separat, înaintea listei de prețuri din ianuarie. A doua constatare — textul atenționării „prețuri vechi” pe o copie — rămâne notată, pentru mai târziu.

## Simularea

`docs/design/simulari/S33-simulare-atentionari.pdf` (23.12.2026) — pagina 1: (a), cu telefonul; pagina 2: (b); pagina 3: (d), (e) și tabelul „ce ai de ales”; paginile și ca imagini (`…-pagina-1…3.png`). E referința de așezare pentru (a), (b) și (d). Cifrele din ea sunt de exemplu (adunările sunt verificate); capul paginii e desenat mai îngust decât cel real, de aceea are mai puține butoane.

**Nu se atinge (toată sesiunea).** Motorul și prețurile; cele 13 oferte-model rămân la zero. Nimic nu se oprește în plus față de S31: sunt atenționări, nu interdicții.
