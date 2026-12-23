# S33, oprirea 4 — planul scurt pentru BUG-36: prețurile de bază la salvarea produselor

23 decembrie 2026 · scris de Code, **fără cod** · răspunde la punctul 9 din „Decizii la planul S33” (`docs/MODIFICARI-S33.md` v1.4) și la BUG-36 (`docs/CERERI-BUG-S25.md` v2.26). De aprobat de Ionuț înainte de orice modificare.

## Regula, într-o propoziție

**Într-o ofertă, un produs are un singur preț de bază: cel cu care a intrat în ea. Prețul acela se schimbă doar la „recalculează”.** Produsele care nu erau în ofertă iau, la adăugare, prețul din lista activă.

## Ce face softul azi (citit din cod, `server/src/modules/ofe/produse.ts`)

- La **orice** salvare a produselor — și cea automată —, softul șterge toate liniile ofertei și le scrie din nou, fiecare cu prețul de bază luat **atunci** din lista activă. De aici BUG-36.
- Căsuțele din editor nu poartă numărul liniei din bază: cheile rândurilor se fac din nou la fiecare deschidere a paginii. Serverul nu are deci cum să știe „rândul acesta e cel vechi” după rând.
- Un produs din ofertă care nu mai are preț în lista activă, sau care a fost dezactivat în catalog, **oprește salvarea întregii oferte** („produsul nu există în catalog sau nu are preț în lista activă”, „… e inactiv în catalog”).
- Lista scrisă pe ofertă („Lista de preț”, în Date generale) nu se schimbă la salvare; se schimbă doar la „recalculează”.
- „⚠ prețuri vechi” nu se uită la lista scrisă pe ofertă: apare când prețul de bază al vreunei linii e altul decât cel de acum din lista activă (sau produsul nu mai are preț activ). Apare deci și după un preț corectat de mână în lista activă, nu doar la o listă nouă.

## 1. Cum se recunoaște ce „era deja în ofertă”

**După produs, nu după rând.** Înainte să șteargă liniile vechi, salvarea citește ce produse avea oferta și cu ce preț de bază. Pentru fiecare linie primită:

- produsul era în ofertă → linia primește **prețul lui din ofertă**;
- produsul nu era în ofertă → linia primește prețul din lista activă (ca azi; produsul fără preț activ sau dezactivat e refuzat la adăugare, cu mesajul de azi).

**Același produs pe mai multe linii, în grupe diferite:** toate au același preț — cel al ofertei. Dacă produsul e deja în ofertă (la învelitoarea principală) și îl adaugi încă o dată (la o secțiune de sine stătătoare, la învelitoarea secundară), linia nouă ia prețul din ofertă, nu pe cel din lista activă. Altfel aceeași coamă ar sta în aceeași ofertă la două prețuri de achiziție. Azi nu există oferte cu un produs la două prețuri (orice salvare le scria pe toate la fel), așa că regula nu are ce strica.

**Un loc slab, de hotărât (alegerea 1).** „Era în ofertă” înseamnă „avea linie la ultima salvare”. Un rând căruia i se șterge cantitatea nu mai e linie. Dacă agentul șterge „14”, stă o secundă și scrie „16”, salvarea automată apucă să plece cu rândul gol, iar la a doua salvare produsul e „nou” și ia prețul listei active — adică tocmai schimbarea pe tăcute de la BUG-36, în mic. La fel la un produs scos din coș și adăugat la loc, și la învelitoarea trecută pe alt finisaj și întoarsă.

- **A — fără migrare:** rămâne așa. Rândul golit și completat din nou, după o pauză, trece pe prețul listei active.
- **B — cu o migrare aditivă mică (recomandat):** oferta ține minte prețurile de bază ale produselor care au fost în ea (o coloană nouă pe ofertă, goală la ofertele de azi). Un produs care a mai fost în ofertă revine cu prețul lui; doar produsele care n-au fost niciodată în ea iau prețul listei active. „Recalculează” golește memoria (toată oferta trece pe lista activă, ca azi). Varianta moștenește memoria ofertei de bază.

Recomand B: fără ea, regula „ce era în ofertă rămâne” ține doar cât nu golești o căsuță.

## 2. Produsul care nu mai are preț în lista activă, dar e deja în ofertă

Rămâne cu prețul lui, iar **salvarea merge** — pentru că prețul nu se mai cere din lista activă pentru produsele ofertei.

Propun aceeași purtare și pentru produsul **dezactivat în catalog** (alegerea 2): o listă nouă poate scoate produse, iar azi un singur produs scos oprește orice salvare a unei oferte vechi, chiar dacă schimbi altceva. Deja în ofertă → rămâne, cu datele și prețul lui. Adăugat acum → refuzat, ca azi.

„Recalculează” pe o asemenea ofertă rămâne refuzat, cu mesajul de azi („Fără preț în lista activă: …”) — nu se atinge.

## 3. Schimbarea cheii învelitorii (BUG-31)

Piesele trecute pe cheia nouă (alt finisaj, altă grosime) sunt **alte produse** din catalog: nu erau în ofertă, deci iau prețul listei active. Oferta poate avea atunci linii pe două rânduri de prețuri — cele vechi, ale ei, și cele noi. „⚠ prețuri vechi” rămâne cât măcar o linie are alt preț decât cel din lista activă, până la „recalculează”. Regula atenționării e cea de azi; nu trebuie schimbată.

Cu alegerea 1-B, întoarcerea pe cheia veche aduce înapoi prețurile vechi ale pieselor; cu 1-A, le aduce pe cele ale listei active.

## 4. Ce scrie oferta despre lista ei când are și linii vechi, și linii noi (propunerea mea)

- **„Lista de preț”** din Date generale rămâne lista pe care a fost făcută oferta. Se schimbă doar la „recalculează”, ca azi.
- **Atenționarea din fila „Prețuri și documente” spune cifre**, nu „lista de preț a ofertei nu mai e cea activă” (text care nu e adevărat când s-a corectat doar un preț în aceeași listă):
  „⚠ prețuri vechi: **12 din 15 produse** au prețul de bază dinaintea listei active („Bilka ianuarie 2027”); oferta a fost făcută pe „Bilka septembrie 2026”. · recalculează”.
  Pe oferta care nu mai e „În lucru”: același text, fără buton (ca azi).
- Fără semn pe fiecare rând din editor: agentul nu vede prețurile de bază, iar numărul din atenționare ajunge.

Serverul trimite, pe lângă „prețuri vechi: da / nu”, câte produse sunt pe preț vechi și numele listei active. Fără migrare.

## 5. Varianta, copia, ciorna și „Treci la ofertă”

| | Ce face azi cu prețurile de bază | Ce se schimbă |
|---|---|---|
| **Varianta** | Le copiază de pe oferta de bază, cu lista ei. Prima salvare în variantă le trece pe toate pe lista activă (BUG-36). | Rămân cele copiate. „Față de varianta N” nu mai arată diferențe venite din listă, doar din ce ai schimbat. |
| **Copia** | Copiază prețurile vechi, dar scrie pe ofertă lista activă — cele două nu se potrivesc; apare „⚠ prețuri vechi”; prima salvare le trece pe toate (BUG-36). | **De ales (alegerea 3).** (a) Copia e ofertă nouă, cu numărul, data și cursul zilei → ia de la început prețurile listei active; produsul fără preț activ rămâne cu prețul lui și atenționarea îl numără (**recomandat** — e ce se întâmplă azi, de fapt, la prima salvare). (b) Copia păstrează prețurile și lista ofertei de la care a plecat, cu „⚠ prețuri vechi · recalculează”. |
| **Ciorna** | Aceeași salvare ca oferta → același BUG-36. | Aceeași regulă nouă: ce era în ciornă rămâne pe prețul lui. |
| **„Treci la ofertă”** | Pune data și cursul zilei; prețurile de bază nu le atinge. | **De ales (alegerea 4).** (a) Oferta se naște în ziua trecerii → trece și pe lista activă; fereastra o spune când lista s-a schimbat de la începerea ciornei, iar mențiunea totalului („Totalul din ciornă era …”) o cuprinde (**recomandat**, la fel ca la copie). (b) Rămâne cu prețurile ciornei, cu „⚠ prețuri vechi · recalculează”. |

Neatinse: completarea (pornește goală, pe lista activă) și preluarea prețurilor din altă ofertă (sunt prețuri de vânzare, nu de bază).

## 6. Ce nu se atinge, testele, migrarea

**Nu se atinge:** motorul (`mot/`); „recalculează” — regula, butonul, „doar cât e În lucru”; oferta comandată (rezultatul ei e salvat și produsele nu se mai salvează pe ea); statusurile; documentele; ce trimite editorul la salvare. Pe ecran se schimbă doar textul atenționării (punctul 4) și, la alegerea 4-a, un rând în fereastra „Treci la ofertă”.

**De știut:** la salvare, și restul datelor copiate pe linie (denumirea, codul, finisajul, grosimea) se iau din catalog de fiecare dată. BUG-36 e doar despre preț; restul rămâne ca azi.

**Testele, scrise înaintea codului, cu două liste de preț** (cea veche, apoi una nouă, activă, cu prețuri schimbate și cu un produs lipsă):

- ofertă făcută pe lista veche — o cantitate schimbată → prețurile de bază, achiziția, totalul și „⚠ prețuri vechi” rămân;
- produs adăugat → doar linia lui e pe lista nouă; atenționarea numără restul;
- același produs adăugat într-o a doua grupă → prețul din ofertă, la amândouă liniile;
- „recalculează” → toate trec; atenționarea dispare; „Lista de preț” devine cea activă;
- produs dispărut din lista nouă (și produs dezactivat), rămas pe ofertă → salvarea merge, prețul rămâne; adăugat acum → refuzat;
- schimbarea cheii învelitorii, cu accesoriile trecute pe cheia nouă → piesele noi pe lista nouă, restul pe cea veche, atenționarea rămâne;
- oferta transmisă („Modific aici”), varianta și ciorna → aceeași purtare;
- copia și „Treci la ofertă” → după alegerile 3 și 4;
- la 1-B: rândul golit și completat din nou, produsul scos și adăugat la loc → prețul din ofertă; după „recalculează” memoria e goală;
- un preț corectat de mână în lista activă → oferta existentă nu se mișcă la salvare.

Pe ecran: textul atenționării. În browser, pe instanța de test: o ofertă pe lista veche, o cantitate schimbată din editor, totalul și achiziția neschimbate; capturile `e-…`.

**Cele 13 oferte-model la zero:** etalonul are o singură listă de preț; nicio linie nu-și schimbă prețul. Se verifică la fel ca la fiecare oprire.

**Migrarea:** niciuna pentru regula de bază și pentru punctele 2–5. **Una, aditivă** (o coloană pe ofertă), doar dacă se alege 1-B; s-ar aplica pe baza de lucru înaintea codului, arătată înainte și după, ca la migrarea 32.

**Ofertele existente:** nimic nu se corectează de la sine. Lista activă nu s-a schimbat de la pornirea softului, deci ofertele de azi sunt toate pe prețurile ei; la construcție verific asta pe baza de lucru, doar citit.

## Ce am nevoie să hotărăști

1. **Rândul golit și completat din nou** (punctul 1): A — fără migrare, trece pe lista activă; **B — oferta ține minte prețurile produselor care au fost în ea, cu o migrare aditivă (recomand)**.
2. **Produsul dezactivat în catalog, deja în ofertă**: salvarea merge, ca la cel fără preț (recomand) — sau rămâne oprită, ca azi.
3. **Copia**: (a) ia de la început prețurile listei active (recomand) — sau (b) păstrează prețurile ofertei de la care a plecat.
4. **„Treci la ofertă”**: (a) oferta trece pe lista activă în ziua trecerii, cu fereastra care o spune (recomand) — sau (b) rămâne cu prețurile ciornei.
5. **Textul atenționării** de la punctul 4 — cu numărul de produse și numele celor două liste.
