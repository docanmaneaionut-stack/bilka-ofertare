# S33 — planul lui Code (atenționări lângă preț: M21 (a), (b), (d))

23 decembrie 2026 · scris de Claude Code după `docs/MODIFICARI-S33.md` v1.0 și simularea `docs/design/simulari/S33-simulare-atentionari.pdf`. **Doar plan: nu s-a scris niciun rând de cod.** Tot ce e mai jos e citit din cod (fișierele sunt citate); ce n-am putut verifica e spus la locul lui. De verificat de Claude chat, de aprobat de Ionuț.

Înainte de plan: documentele aduse la zi de Claude chat sunt comise separat (`80a73d8` — MODIFICARI-S33 v1.0, MODIFICARI-S32 v1.7, FISA-OFERTARE v1.19, PLAN v0.60 și cele patru fișiere ale simulării), iar push-ul cerut s-a făcut o singură dată (`284f854..80a73d8`, 9 commituri; `origin/main` e la zi).

Starea de pornire: server 55 de fișiere / 582 de teste, 14 teste de etalon, 189 de teste de ecran, 20 de scripturi de browser — toate verzi la ultimul commit de cod (`a308528`).

---

## 1. Opririle propuse — trei, cum era așteptarea

Fiecare se închide complet înainte de următoarea: teste scrise înaintea codului și văzute roșii, verificare în browser pe instanța de test (desktop și 390 px), cele 20 de scripturi vechi rulate din nou, capturi în `docs/verificari/S33-capturi/`, JURNAL, ARH (§4.3 și §13), statusul din PLAN, commit, raport. Următoarea pornește doar la cuvântul lui Ionuț. Motorul (`server/src/modules/mot/`) nu se atinge în niciuna; cele 13 oferte-model rămân la zero.

| Oprirea | Ce se construiește | Migrare | Teste noi | Capturi |
|---|---|---|---|---|
| **1 — (a)** „Din ce e compus prețul” | Sumele pe rubrici (server, în afara motorului); totalul din capul paginii devine buton și deschide lista din orice filă; aceeași listă, prima, în fila „Prețuri și documente”; semnul galben și rândul roșu; pe ofertă, pe oferta comandată (doar citit) și pe ciornă | nu | server `ofe-s33a.test.ts`; ecran `s33a.test.tsx`; browser `s33a-compunere.cjs` | `a-01` … |
| **2 — (b)** „Față de varianta N” | Oferta ține minte din ce variantă a fost făcută; pe variantă: diferența lângă total și caseta rubrică cu rubrică (folosește rândurile de la (a)); rândul galben la curs / prețuri de bază / adaos diferite | **da, una, aditivă** (pct. 4) | server `ofe-s33b.test.ts`; ecran `s33b.test.tsx`; browser `s33b-fata-de-varianta.cjs` | `b-01` … |
| **3 — (d)** saltul mare de total | Pragul în date; mesajul din zona fixă de sus, cu „Du-mă la rând” și „E corect”; la fel în ciornă | nu | server `ofe-s33d.test.ts` (pragul); ecran `saltTotal.test.ts` și `s33d.test.tsx`; browser `s33d-salt-total.cjs` (cu pagina derulată și poziția mesajului măsurată, ca la BUG-35) | `d-01` … |

Ordinea e cea din specificație: (b) are nevoie de rândurile de la (a); (d) e independentă și rămâne ultima.

---

## 2. Răspunsurile la cele opt puncte din „De reconfirmat de Code la plan”

### Punctul 1 — (a) Sumele: de unde se iau și cum iese adunarea la ban

**Ce am găsit.**
- Totalul din capul paginii este `totaluri.documentTotalLei` din rezultatul motorului (`web/src/pages/OfertaDetaliu.tsx:394` și `:467`). La oferta comandată rezultatul e cel salvat la „Comandat” (`server/src/modules/ofe/preturi.ts:89`, `rezultatSauSalvat`).
- Motorul dă, pe fiecare linie, **valoarea ei în EUR fără TVA** (`valoareEur`, `server/src/modules/mot/calcul.ts:114`), în toate cele trei moduri de prezentare (`mot/prezentare.ts:154–176`); la „listă + discount general” valoarea liniei e cea de listă, iar discountul se scade o dată, la total (`prezentare.ts:186–190`). Prețul fix și „Grupă %” sunt deja în aceste valori (fixul rămâne cum a fost scris, `prezentare.ts:134–140`; grupa intră în achiziție, `calcul.ts:49–53`).
- Totalul în lei **nu** e suma liniilor: e totalul în EUR cu TVA × curs, sau chiar suma discutată cu clientul când ținta e un total în lei (`mot/preturi.ts:133`, regula R6 — poate diferi cu 1–3 bani de EUR × curs). Deci nu există azi nicăieri „lei cu TVA pe linie”.
- Documentele grupează deja liniile pe rubrică + cheie de culoare, cu subtotal în EUR (`server/src/modules/ofe/documente/continut.ts:101`, funcția `benzi`, și `:253`) — aceeași idee de grupare, altă monedă.

**Ce propun.** Un fișier nou, în afara motorului: `server/src/modules/ofe/compunere.ts`. Citește rezultatul motorului și oferta salvată; nu calculează niciun preț.
1. Fiecare rând (grupă de linii) primește **partea lui din total**: `totalul în lei × (valoarea liniilor lui / valoarea tuturor liniilor)`. Ponderile sunt valorile din rezultatul motorului, aceleași în cele trei moduri (la discountul general, discountul e același procent pe toate, deci nu schimbă ponderile).
2. **Restul de rotunjire** — metoda celor mai mari resturi: fiecare parte se taie la ban; banii rămași până la total (cel mult câte unul de rând) se dau, câte unul, rândurilor care au pierdut cel mai mult la tăiere (la egalitate, în ordinea de pe ecran). Suma rândurilor = totalul din capul paginii, exact, în orice caz; niciun rând nu se abate cu un ban întreg de la partea lui exactă.
3. Totalul nu se recalculează și nu se schimbă: e cel al motorului, luat ca atare. Oferta cu total 0 (completare la 0) are toate rândurile 0,00.
4. Sumele pleacă spre ecran odată cu oferta (în răspunsul de la deschidere și de la fiecare salvare de produse sau de prețuri — acestea întorc deja oferta întreagă, `ofe/oferte.ts:1055–1076`). Sunt prețuri de document, cu TVA — ce vede oricum clientul; prețul de bază și adaosul contului nu apar (regula din `ofe/preturi.ts:71–85` rămâne).

**Testul cerut.** Pe fiecare dintre cele 13 oferte-model, încărcate prin ajutoarele existente (`server/tests/etalonApi.ts`): suma rândurilor = `documentTotalLei`, la ban; apoi cele trei moduri de prezentare, un preț fix pe o linie, „Grupă %”, ținta ca total în lei (cazul R6).

### Punctul 2 — (a) Rândurile, pe datele de azi

O linie de ofertă ține minte rubrica ei și fie învelitoarea de care e legată, fie cheia ei de culoare (`server/prisma/schema.prisma`, `OfertaLinie`: `rubrica`, `invelitoareId`, `culoareRal` / `culoareFinisaj` / `culoareGrosime`, `sistem`). Rubricile și ordinea lor sunt într-un singur loc (`ofe/ordineAfisare.ts:20`). De aici ies rândurile:

| Rubrica | Câte rânduri | „Pe ce e” | „Cât e” |
|---|---|---|---|
| Învelitori | unul pe fiecare învelitoare: „Învelitoare principală”, „Învelitoare secundară 2” … | model · finisaj · grosime · culoare (textul de pe documente, `continut.ts:90`) | suprafața în mp (din rezultatul motorului) |
| Accesorii standard | unul pentru accesoriile fiecărei învelitori + unul pentru fiecare secțiune de sine stătătoare (cheie proprie) | finisaj · grosime · culoare; „ca învelitoarea” la cele legate de ea | numărul de produse |
| Accesorii speciale (2 ML) | la fel ca la accesoriile standard | la fel | numărul de produse |
| Fixare și etanșare | la fel (pe învelitoare / secțiune de sine stătătoare) | culoarea pieselor colorate, cu „ca învelitoarea” când e a ei; fără culoare — liniuță | numărul de produse |
| Sistem pluvial | unul pe fiecare sistem (finisaj + sistem + culoare): „Sistem pluvial”, sau „A”, „B” când sunt mai multe — literele din S31 (`web/src/pages/oferta/culori.ts:61`) | finisajul · 125 / 90 sau 150 / 100 · culoarea | numărul de produse |
| Șipcă gard | unul pe fiecare rubrică de șipcă | model · finisaj · grosime · culoare | cantitatea cu unitatea ei (din rezultat) |
| Accesorii speciale la lungimi (ML) | unul pe rubrică | culorile care apar în ea (fiecare poziție are culoarea ei) | numărul de produse |
| Ferestre și orice altă rubrică (produse din stoc, alți furnizori — cap. 10) | unul pe rubrică, cu numele ei | culorile, dacă apar | numărul de produse |
| **Zona B** | **nu e rând în adunare** — vezi mai jos | | |

- **Zona B nu intră în totalul ofertei.** Motorul o ține separat, ca „supliment la ofertă”: „totalul documentului de ofertă rămâne cel al materialelor” (`mot/zonaB.ts:4–9`); fila Prețuri o scrie azi pe un rând aparte (`web/src/pages/oferta/Preturi.tsx:335`). Specificația o pomenește printre rândurile de verificat, dar cere și ca adunarea să dea exact totalul din capul paginii — amândouă nu se pot. Propun: sub linia de total, un rând separat, „În afara totalului — Zona B (supliment): N linii · X lei”. *(alegerea 3)*
- Regula „tot ce intră în total apare într-un rând” e ținută prin rândul de rezervă „orice altă rubrică”: nicio linie nu poate rămâne pe dinafară; testul o verifică prin adunare.
- **Semnul galben** („altă culoare decât învelitoarea”): regula din S31 compară codul culorii cu al învelitorii principale (`culori.ts:13–14` și `:89–93`); azi lucrează pe ce e pe ecran, în editor. Lista de la (a) arată oferta **salvată**, ca totalul — deci regula se aplică și pe oferta salvată. *(alegerea 6)*
- **Rândul roșu**: opririle sunt deja într-un singur loc pe server (`ofe/opriri.ts:33`, `opririOferta` — învelitoare fără culoare, accesoriu fără culoare, accesoriu pe altă cheie, accesoriu fără echivalent). Azi funcția întoarce textul, nu și liniile vinovate; îi adaug liniile, fără să schimb vreo regulă. *(alegerea 7)*
- Un rând **incomplet** (lungime fără bucăți) nu e în ofertă și nu e în total, deci nu apare în listă; marcajul lui roșu de azi rămâne.
- De știut: la fiecare salvare a produselor liniile se scriu din nou și primesc alte id-uri (`ofe/produse.ts:168–176`). Rândurile listei se țin deci după **locul** lor („accesoriile învelitorii 1”, „sistemul pluvial 2”), nu după id — contează și la (b).

### Punctul 3 — (a) și (b) pe telefon

Bara de sus de pe telefon ține, după V14, pe un singur rând: numărul ofertei, totalul, starea salvării, „⋯” și „Salvează” (`web/src/index.css:1860–1890`; restul butoanelor sunt în „⋯”, `OfertaDetaliu.tsx:405–411`). Nu mai e loc pentru un text întreg lângă total. Propun, ca în colțul de telefon al simulării (pagina 1):
- **(a)**: totalul însuși e butonul — „16.581,10 lei ⚠ ▾”; semnul galben stă **în** buton, fără text; numărul rubricilor („1 pe altă culoare”) se citește în listă. Lista se deschide peste pagină, sub bara fixă.
- **(b)**: sub total, în același buton, un al doilea rând mic: „+1.980,20 · față de v1”. Atingerea deschide lista de la (a), care pe o variantă are deasupra legătura „Față de varianta 1 — vezi diferențele” (duce la casetă, în fila Prețuri). *(alegerea 13)*
- **Captura**: nu pot face una fără cod. O dau prima la fiecare oprire (`a-01` și `b-01`, la 390 px), înaintea restului, ca așezarea să poată fi oprită devreme.

### Punctul 4 — (b) Varianta de bază: oferta NU ține minte azi din ce variantă a fost făcută

`creeazaVarianta` (`ofe/preturi.ts:233–281`) scrie o ofertă nouă sub același număr, cu `versiune` = cea mai mare + 1, și nu notează nicăieri oferta din care a pornit; în `Oferta` nu există un asemenea câmp (`schema.prisma`, modelul `Oferta`: doar `versiune`, `curenta`, `completareLaId`, `preluataDinId`). Drumul e unul singur — și „Creează variantă” din „⋯”, și întrebarea M19 trec prin el (`ofe/oferte.ts:735`).

**Propun** (e varianta din specificație):
- o coloană nouă, `oferta.varianta_din_id` (migrarea de la capitolul 4), completată de `creeazaVarianta` de acum înainte;
- **variantele vechi** (fără coloana completată) se compară cu varianta dinainte — numărul mai mic cu unu, care există mereu (versiunile se dau la rând și nu se șterg). Caseta o spune: „variantă făcută înainte de 23.12.2026 — softul nu știe din care a fost făcută; compar cu varianta N−1”. Nu completez nimic înapoi în bază. *(alegerea 9)*

Trei lucruri găsite la citire, care țin de (b):
- **Rândurile se împerechează după loc**, nu după culoare (prima învelitoare cu prima, accesoriile ei cu accesoriile ei, primul sistem pluvial cu primul): altfel, exact cazul din exemplu — mat → Grande Mat — ar ieși „scos” + „adăugat” în loc de „schimbat”. *(alegerea 10)*
- **„Liste de preț diferite” nu se poate judeca după numele listei.** La fiecare salvare a produselor softul reia prețul de bază al tuturor liniilor din lista activă (`ofe/produse.ts:103–116` și `:188`, `:204`, `:214`), fără să schimbe lista notată pe ofertă. Două variante pot avea deci aceeași listă notată și prețuri de bază diferite. Rândul galben îl pun când **același produs are alt preț de bază** în cele două variante (și când cursul sau data lui diferă — acelea se țin pe ofertă, `schema.prisma`: `cursBnr`, `dataCurs`). *(alegerea 11)*
- **Adaosul**: varianta nu copiază ținta, ci „adaosul real păstrat” al bazei (`preturi.ts:236–238`). Compar deci adaosul real al celor două (`totaluri.adaosRealPct`), nu tipul țintei. *(alegerea 11)*

Cine nu vede oferta nu vede nici comparația: variantele au același cont și aceeași firmă, iar comparația pleacă doar împreună cu oferta, după aceeași verificare (`ofe/oferte.ts:623–631`); pun și test.

### Punctul 5 — (d) Pragul: unde stă și cine îl schimbă

Softul nu are azi o masă de „setări”. Are **listele de opțiuni** (`OptiuneLista`; `server/src/modules/adm/optiuniListe.ts:18`), administrate de **Admin general** în Zona tehnică → Referințe, cu valorile de pornire în `docs/import/configurare/optiuni-liste.csv`, încărcate prin `npm run seed` (adaugă doar ce lipsește). Acolo stau deja lucruri care nu sunt liste derulante: ordinea finisajelor (M14) și bifa „se încasează la livrare” (M22).

**Propun**: o listă nouă, `prag_salt_total`, cu un singur rând — valoarea `20`.
- Valoarea de pornire: un rând nou în fișierul de configurare. Numărul 20 nu apare nicăieri în cod.
- Softul citește rândul activ din bază; **dacă rândul nu e în bază, ia valoarea din fișierul de configurare**. Așa nu trebuie scris nimic pe baza de lucru ca (d) să meargă. Rândul apare în Referințe abia după `npm run seed`, pe care îl rulează Ionuț dacă vrea să schimbe pragul din ecran (adaugă doar rândul lipsă).
- Îl schimbă doar Admin general (ca toate Referințele); valoarea se verifică la salvare: număr între 1 și 99, un singur rând activ.
- Fără migrare și fără un ecran nou. *(alegerea 14; cealaltă cale — o masă nouă de setări, cu ecranul ei și cu loc în export — e mai mult de construit pentru un singur număr)*

### Punctul 6 — (d) Căsuțele de cantitate și totalul „dinainte”

Toate cantitățile din editor trec printr-o singură componentă, `web/src/components/CasutaCantitate.tsx`. Unde e folosită:

| Rubrica | Căsuțele | Fișierul |
|---|---|---|
| Învelitori | panotaj: lungime și bucăți pe fiecare poziție; suprafața directă (mp), în ambele moduri; lățimea totală (m) | `Invelitori.tsx:269`, `:270`, `:369`, `:459`, `:439` |
| Accesorii standard, Fixare și etanșare | cantitatea liniei | `Rubrica.tsx:303` |
| Accesorii speciale (2 ML) | cantitatea liniei | `Speciale2ML.tsx:205` |
| Sistem pluvial | cantitatea liniei | `Pluvial.tsx:225` |
| Accesorii speciale la lungimi | lungime și bucăți pe fiecare poziție | `Lungimi.tsx:191`, `:194` |
| Șipcă gard | varianta „comandă”: lungime și bucăți; varianta „calcul”: lungimea șipcii, lungimea tronsonului, distanța | `Sipca.tsx:243`, `:246`, `:282`, `:285`, `:288` |
| Zona B | cantitate și sumă | `ZonaB.tsx:39`, `:42` — **nu intră în total, deci nu poate da salt** |

Propun să intre la „cantități” toate, în afară de Zona B; lățimea totală a învelitorii intră și ea (o virgulă mutată schimbă suprafața de zece ori). *(alegerea 16)*

**Totalul „dinainte”, cu salvarea automată.** Produsele se salvează singure la 0,6 secunde după ultima tastă (`web/src/pages/oferta/Produse.tsx:135–156`), iar totalul de pe ecran e cel al ultimei salvări. Există deja „trimite acum ce aștepta” (`Produse.tsx:163–182`), folosit de „Salvează” și înaintea statusurilor. Propun:
- **la intrarea în căsuță** țin minte valoarea ei și totalul; dacă o salvare e pe drum, totalul „de la intrare” e cel de după ea;
- **la ieșire**, dacă valoarea s-a schimbat: salvarea pleacă pe loc (nu după 0,6 s), iar când vine răspunsul compar totalul nou cu cel de la intrare. Ce se salvează și regulile salvării rămân neschimbate — pleacă doar mai devreme. *(alegerea 15: fără asta, două căsuțe schimbate repede una după alta s-ar salva împreună și saltul nu s-ar putea pune pe rândul bun)*
- nu apare nimic când valoarea de la intrare era goală (rând nou), când cea de la ieșire e goală sau 0 (ștergere), când salvarea e refuzată sau rândul e incomplet, ori când oferta nu avea total înainte;
- „Du-mă la rând” găsește căsuța după locul ei pe ecran (grup / rând / câmp — atributele pe care le are deja pentru tastatură, `CasutaCantitate.tsx:64–66`), nu după id-ul liniei, care se schimbă la fiecare salvare;
- mesajul stă în zona fixă de sus, lângă banda „Oferta NU e salvată” de azi (`OfertaDetaliu.tsx:540–544`), deci se vede oricât e derulată pagina.

### Punctul 7 — (g) Ce face softul azi cu cursul și cu lista de prețuri (doar citire)

Citit din cod; **nu am verificat pe ecran și nu am atins nimic**.

| Situația | Ce se întâmplă azi | Ce atenționări apar și unde | Ce nu se vede |
|---|---|---|---|
| **1. Ofertă veche „În lucru”, redeschisă** | Nimic nu se schimbă la deschidere: cursul și data lui sunt cele înghețate la creare; lista notată și prețurile de bază sunt cele salvate. Cursul se reia doar din butonul „Reîmprospătează cursul” (fila Prețuri, doar „În lucru” — `Preturi.tsx:140–152`, `ofe/preturi.ts:563–571`). **La prima salvare a produselor, prețurile de bază ale tuturor liniilor trec pe lista activă** (`ofe/produse.ts:103–116`, `:168–214`), fără întrebare; lista notată pe ofertă rămâne cea veche. | „⚠ prețuri vechi: lista de preț a ofertei nu mai e cea activă”, cu „recalculează” — doar în fila Prețuri, doar cât un preț de bază diferă de lista activă (`Preturi.tsx:163–171`, `ofe/preturi.ts:591–600`). Cursul și data lui se citesc în Date generale (`OfertaDetaliu.tsx:832`), ca un câmp oarecare. | Câte zile are cursul și cât diferă de cel de azi. Că totalul s-a mutat pentru că prețurile au trecut pe lista nouă la o salvare de produse — după ea „prețuri vechi” dispare singur, iar numele listei din Date generale rămâne cel vechi. Nimic lângă total și nimic în lista de oferte. După „Transmisă”, cursul și prețurile de bază nu se mai pot reface deloc (`preturi.ts:565`, `:606`), dar o salvare de produse tot le trece pe lista activă. |
| **2. Variantă făcută dintr-o ofertă veche** | Copiază de la bază cursul, data cursului, lista notată, data ofertei și prețurile de bază (`ofe/preturi.ts:250–263`, `:284–302`). Varianta făcută azi e deci pe cursul și pe prețurile de atunci, cu data de atunci, și e „În lucru”. Ținta: adaosul real al bazei, păstrat. | Aceleași ca la 1 (varianta e „În lucru”, deci cursul se poate reîmprospăta). | Că varianta nouă e calculată la un curs vechi de N zile. Că prima schimbare de produse în ea îi trece toate prețurile de bază pe lista activă — diferența față de bază vine atunci și din listă, nu doar din ce s-a schimbat. |
| **3. Copie a unei oferte vechi** | Număr nou, data de azi, **cursul zilei**, lista notată = cea activă (`ofe/preturi.ts:329–357`). Dar **prețurile de bază se copiază de pe oferta veche**, odată cu liniile (`:284–302`), la fel prețurile fixe și ținta. | „⚠ prețuri vechi …”, în fila Prețuri, dacă vreun preț de bază diferă. Textul spune că „lista de preț a ofertei nu mai e cea activă”, deși pe copie lista notată **e** cea activă. | Că oferta scrie lista activă, dar e calculată pe prețurile vechi până la „recalculează” sau până la prima salvare de produse. Că un preț fix scris în lei pe oferta veche iese în alți lei: fixul e ținut în EUR, la cursul de atunci (`preturi.ts:133–148`). |
| **4. Completare la o ofertă comandată** | Ofertă nouă, goală, cu număr nou: data de azi, cursul zilei, lista activă, adaosul țintă din configurare (`ofe/preturi.ts:519–558`). Oferta comandată rămâne pe cursul și pe rezultatul ei, salvate la „Comandat” (`preturi.ts:89`). | Niciuna despre curs. | Că cele două părți ale lucrării sunt pe cursuri diferite — firesc, dar nespus nicăieri; totalul lucrării le adună în lei, fiecare la cursul ei (`preturi.ts:99–104`). |

De hotărât după tabel (nu construiesc nimic din ele în S33): **(1)** trecerea pe tăcute a prețurilor de bază pe lista activă la orice salvare de produse — e mai mult decât „ce nu se vede”: schimbă totalul fără semn și lasă numele listei vechi pe ofertă; **(2)** textul atenționării „prețuri vechi” pe o copie. Pentru (b) am ținut deja seama de prima (alegerea 11).

### Punctul 8 — Opririle

Trei, în ordinea (a), (b), (d) — capitolul 1.

---

## 3. Unde se scrie cod, pe scurt

- **Oprirea 1.** Nou: `server/src/modules/ofe/compunere.ts`, `web/src/pages/oferta/CompunerePret.tsx`. Atinse: `ofe/opriri.ts` (liniile vinovate, în plus), `ofe/oferte.ts` (oferta pleacă și cu lista), `web/src/api.ts`, `OfertaDetaliu.tsx` (totalul ca buton, semnul, lista sub capul paginii), `oferta/Preturi.tsx` (lista, prima în filă), `index.css`.
- **Oprirea 2.** Migrarea; `ofe/preturi.ts` (`creeazaVarianta` notează baza); nou: comparația, lângă `compunere.ts`, și `web/src/pages/oferta/FataDeVarianta.tsx`; `ofe/oferte.ts`, `api.ts`, `OfertaDetaliu.tsx`, `oferta/Preturi.tsx`.
- **Oprirea 3.** `adm/optiuniListe.ts` și `cat/referinte.ts` (lista nouă și verificarea valorii), rândul din `docs/import/configurare/optiuni-liste.csv`, `ofe/oferte.ts` (pragul pleacă odată cu oferta); nou: `web/src/pages/oferta/saltTotal.ts`; `oferta/Produse.tsx` (intrarea și ieșirea din căsuță), `CasutaCantitate.tsx` (numele rândului și unitatea, ca atribute), `OfertaDetaliu.tsx` (mesajul din zona fixă).
- **Zona înghețată**: `mot/` — neatins, verificat la fiecare oprire (`git diff v0.4-comenzi -- server/src/modules/mot` = 0 linii; etaloanele neatinse). Fișierele ofertării (§4.3) se ating doar pentru M21 (a), (b), (d), cu testul înaintea codului.

---

## 4. Migrarea

**Una singură, la oprirea 2, aditivă** (a 32-a): `oferta.varianta_din_id` — text, poate fi gol, cu legătură spre `oferta(id)` și index. Nu șterge, nu redenumește și nu completează nimic: ofertele și variantele de azi rămân cu coloana goală.

Cum se aplică, după regula de până acum: pe baza de test și pe **baza de lucru înaintea codului care o cere** (serverul de lucru preia singur codul din folder), arătată înainte și după — lista coloanelor tabelei `oferta` și numărul variantelor existente (toate cu coloana goală după migrare). Dacă scrierea pe baza de lucru nu mi se permite, mă opresc înaintea codului și las comanda exactă.

Opririle 1 și 3 nu au migrare. La oprirea 3, rândul pragului nu se scrie pe baza de lucru (punctul 5).

---

## 5. Alegerile mele, puse deoparte ca să poată fi confirmate

**Oprirea 1 — (a)**
1. Sumele pe rubrici se fac **pe server**, într-un fișier nou din afara motorului, și pleacă odată cu oferta — un singur loc, verificat pe cele 13 oferte-model și folosit apoi și de (b).
2. Restul de rotunjire: **metoda celor mai mari resturi** (punctul 1). Cealaltă cale — tot restul pe rândul cel mai mare — e mai simplă, dar un rând ar putea purta singur mai mulți bani.
3. **Zona B** stă sub total, ca rând „în afara totalului”, nu în adunare — pentru că nu intră în totalul ofertei.
4. „Pe ce e” la Fixare și etanșare: **culoarea** pieselor colorate, nu lista de feluri de produse din simulare („holțșuruburi RAL 7016 · folie · benzi”). Specificația cere culorile; lista aceea ar trebui scoasă din denumirile din catalog, care nu sunt făcute pentru asta.
5. „Cât e” la șipcă: cantitatea cu unitatea ei, nu „1 produs”.
6. Semnul galben se judecă pe **oferta salvată**, cu regula din S31 (codul culorii față de învelitoarea principală). Regula ajunge astfel scrisă a doua oară, pe server; un test o ține la fel cu cea din editor, pe aceleași cazuri. Numărul de lângă total numără rândurile cu semn.
7. Rândul roșu vine din opririle de pe server; funcția lor întoarce în plus liniile vinovate, **fără nicio regulă schimbată**. „Du-mă acolo” duce la rubrică, în fila Produse.
8. Lista arată oferta **salvată**, ca totalul de azi. Cât e ceva nesalvat sau refuzat, lista o spune pe un rând („se aduce la zi după salvare”), nu arată cifre amestecate.

**Oprirea 2 — (b)**
9. Variantele vechi se compară cu varianta dinainte (N−1), cu mențiunea scrisă în casetă; nimic completat înapoi în bază.
10. Rândurile celor două variante se împerechează **după loc**, nu după culoare.
11. Rândul galben apare la: curs sau dată de curs diferite; **același produs cu alt preț de bază** (în locul „listă de preț diferită”, care azi nu spune adevărul — punctul 4); adaos real diferit cu peste 0,05 puncte procentuale.
12. „Neschimbat” doar când rândul e la fel **la ban**. Aceleași produse și cantități, altă sumă: „aceleași produse și cantități — alt preț”; altfel „alte cantități” sau „alte produse”. E mai precis decât „alte cantități sau alte prețuri” din specificație.
13. Pe telefon: diferența stă pe al doilea rând al butonului de total (punctul 3).

**Oprirea 3 — (d)**
14. Pragul stă în lista de opțiuni `prag_salt_total`, cu valoarea de pornire în fișierul de configurare; fără rând în bază, se ia valoarea din fișier; îl schimbă Admin general.
15. La ieșirea dintr-o căsuță de cantitate schimbată, **salvarea pleacă pe loc**, nu după 0,6 secunde. Specificația spune că salvarea automată nu se atinge: nu se schimbă ce și cum se salvează, doar clipa plecării.
16. Sunt „cantități” toate căsuțele din tabelul de la punctul 6, cu lățimea totală a învelitorii și cu tronsoanele șipcii; **Zona B nu**.
17. Procentul din mesaj e rotunjit la întreg; comparația cu pragul se face pe valoarea nerotunjită, strict „peste”: exact 20 % nu dă mesaj.
18. Mesajul dispare la corectare când totalul revine la mai puțin de prag față de **totalul dinaintea saltului**; dacă același rând e schimbat din nou și saltul rămâne, mesajul se aduce la zi cu valorile noi.

**Toată sesiunea**
19. Capturile se numesc după litera modificării: `a-…`, `b-…`, `d-…` (nu `c-…` pentru a treia oprire, ca să nu se confunde cu (c), construită în S31).
20. Din (g) nu construiesc nimic; cele două constatări de la punctul 7 rămân de hotărât de Ionuț.

---

## 6. Ce rămâne neatins

Motorul și calculul prețurilor; totalul; documentele (PDF, formulare Bilka); regulile opririlor din S31; statusurile; variantele (comparația nu modifică niciuna); ofertele salvate și cele comandate; regula „Creează variantă” și întrebarea M19. Nimic nu se oprește în plus: sunt atenționări. Pe baza de lucru nu se scrie nimic în afara migrării de la oprirea 2. Fără parole sau chei în scripturi. În afara push-ului deja făcut, push-ul îl face Ionuț.
