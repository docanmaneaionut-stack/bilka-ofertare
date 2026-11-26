# MODIFICĂRI S32 — ciorna

Versiunea 1.0 · 26 noiembrie 2026 (**APROBAT** de Ionuț pe simulare: „Da, e ok așa, îmi place”) · v0.1 · 26 noiembrie 2026 · Scris de Claude (chat) din cererea lui Ionuț (26.11.2026: „adăugăm un status inițial de «ciornă» — la el avem varianta de renunță, trecem la «în lucru», primește serie și număr și intră în listă; eventual, la ciornă să meargă și fără date de client”; și, la 14:32: „dacă facem ciorna cu varianta de ștergere, nu mai punem «șterge» pe «În lucru», rămâne ca până acum; adăugăm ciorna cu varianta de șterge, cam atât”). Format ca la celelalte `MODIFICARI-Sxx.md`. Lotul S32 = **M15**, după S31; o sesiune întreagă. Motorul nu se atinge. Simulare: `docs/design/simulari/S32-simulare-ciorna.pdf` (3 pagini; paginile și ca imagini, `…-pagina-1…3.png`) — văzută și aprobată de Ionuț; e referința de așezare.

---

## M15 — Ciorna: calcul fără client și fără număr, în afara listei de oferte — APROBAT (Ionuț, 26.11.2026, pe simulare)

**Acum.** „+ Ofertă nouă” cere întâi antetul și clientul (numele și adresa lucrării sunt obligatorii); la salvare oferta primește numărul următor pe seria contului și intră în listă, „În lucru”; abia apoi se pot pune produse și vedea prețuri. Orice probă de calcul consumă deci un număr, intră în lista de oferte și lasă un client în baza comună de clienți. „Renunță” există doar pe prima pagină, înainte de orice calcul.

**Corect ar fi.**
- Lângă „+ Ofertă nouă”, butonul **„Ciornă”**: deschide direct pagina cu produse și prețuri — **fără client, fără număr, în afara listei de oferte**.
- În rândul de sus al ciornei, în locul numărului: „Ciornă”, cu două butoane — **„Treci la ofertă”** și **„Șterge ciorna”**. Rândul statusurilor lipsește (ciorna nu are status).
- **În ciornă** se lucrează ca într-o ofertă: toate rubricile de produse, prețurile, „Grupă %”, „Află preț”. **Nu există**, până la „Treci la ofertă”: statusurile, PDF-urile, formularele Bilka, copierea, variantele, completările, notițele și atașamentele — locul lor arată de ce („după «Treci la ofertă»”).
- **„Treci la ofertă”**: cere clientul (aceleași câmpuri și aceleași reguli ca la „+ Ofertă nouă”: numele și adresa lucrării obligatorii, propunerea clientului existent pe telefon și pe nume), dă **seria și numărul următor** al contului, pune **data zilei și cursurile zilei** și recalculează prețurile pe ele; oferta intră în listă, „În lucru”, cu tot ce s-a lucrat în ciornă. De aici e o ofertă ca oricare alta.
- **„Șterge ciorna”**: cere confirmare când ciorna are ceva completat; ciorna dispare de peste tot. *(Tehnic nu se șterge fizic nimic din bază — rămâne marcată și nevăzută; pentru cine lucrează, e ștearsă.)*
- **„Ciornele mele (n)”**, lângă butonul „Ciornă”: lista mică a ciornelor contului — data, ce conține (învelitoarea și suprafața, totalul) —, cu „Deschide” și „Șterge”. Fiecare cont își vede doar ciornele lui. Ciornele rămân până sunt șterse sau trecute la ofertă; nimic nu dispare singur.
- **Ofertele „În lucru” nu se șterg** (decizia lui Ionuț, 26.11.2026): regula din FISA-CONTURI §6 — „nimic nu se șterge și nicio ofertă nu se anulează” — rămâne întreagă. Ciorna nu e ofertă: nu are număr, nu are client, nu a fost transmisă nimănui.
- Ciornele **nu apar** în lista de oferte, în numărători, în căutare, în „⚠ Prețuri vechi”, în „Client cu mai multe oferte”, pe fișa vreunui client, în „Preia prețuri din oferta…”, în comenzi sau în vânzări.

**Așezarea (din simulare).** *Lista de oferte*: „Ciornă” stă între „Află preț” și „+ Ofertă nouă”; sub rândul lor, „Ciornele mele (n)” — pe fiecare rând: când a fost începută, ce conține, totalul, „Deschide” și coșul. *Pagina ciornei*: în rândul de sus — „Ciornă” în locul numărului, totalul, starea de salvare, „← Oferte”, „Află preț”, „Șterge ciorna”, „Treci la ofertă”; sub el, un rând de lămurire („Fără client, fără număr; nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după «Treci la ofertă»”) în locul rândului de statusuri; filele rămân trei — Date generale (clientul se completează la trecere), Produse, iar a treia se numește „Prețuri” cât e ciornă. *Pe telefon*: „Șterge ciorna” și „← Oferte” stau în „⋯”, ca restul butoanelor de azi. *„Treci la ofertă”*: fereastră cu numele (obligatoriu), telefonul, adresa lucrării (obligatorie), localitatea lucrării, sursa clientului; dedesubt, ce primește oferta — numărul următor, data și cursul zilei, prețurile recalculate; butoanele „Înapoi la ciornă” și „Treci la ofertă”. *„Șterge ciorna”*: confirmare pe loc („Ștergi ciorna (Iberic · 150 mp, sistem pluvial)? Da, șterge / Nu”); ciorna goală se șterge fără întrebare.

**Exemplu.** Un client sună: „cât m-ar costa 150 mp de Iberic mat, cu jgheaburi?”. „Ciornă” → învelitoarea, sistemul pluvial → prețul, spus la telefon. Dacă nu mai sună: ciorna rămâne în „Ciornele mele” până e ștearsă. Dacă vine la birou: „Ciornele mele” → „Deschide” → „Treci la ofertă” → numele, adresa lucrării, telefonul → oferta IDM-0042, „În lucru”, cu data și cursul zilei.

**Cum se verifică.** Teste: crearea ciornei fără client; produsele și prețurile lucrează ca la o ofertă; ciorna nu apare în niciuna dintre listele și numărătorile de mai sus; statusul, documentele, formularele, copierea, varianta, completarea, notițele sunt refuzate pe ciornă; „Treci la ofertă” — clientul căutat sau creat după regulile de azi, numărul următor pe serie (fără gol, fără dublură la două treceri simultane), data și cursurile zilei, prețurile recalculate, oferta „În lucru” în listă cu aceleași produse; „Șterge ciorna” — dispare de peste tot, cu confirmare când are ceva completat; ciornele unui cont nu se văd din alt cont; exportul și restaurarea. Cele 13 oferte-model la zero. În browser pe instanța de test: butonul, pagina ciornei, „Treci la ofertă”, „Ciornele mele” — desktop și 390 px.

**Nu se atinge.** Motorul și calculul prețurilor; documentele; comenzile și vânzările; numerotarea ofertelor (ciorna nu consumă număr); drumul de azi al butonului „+ Ofertă nouă”; ofertele existente. Migrare aditivă.

---

## Ce s-a găsit în cod și cum se poate face fără să schimbe arhitectura *(citit de Claude chat, 26.11.2026; de reconfirmat de Code la plan)*

- La „+ Ofertă nouă”, într-o singură tranzacție, se caută sau se creează clientul și oferta primește numărul următor pe seria contului; produsele și prețurile lucrează doar pe oferta salvată.
- În bază, oferta are obligatorii seria și numărul (unice împreună cu versiunea) și clientul; clientul are obligatorii numele și adresa.
- Ofertele se listează sau se numără în puține locuri: lista de oferte cu numărătorile ei, „Client cu mai multe oferte”, fișa clientului, „Preia prețuri din oferta…”, versiunile și completările unei oferte, exportul. Clienții se caută printr-un singur filtru de vizibilitate (sugestiile pe nume și pe telefon).

**Propunerea lui Claude chat.** Ciorna e tot o ofertă salvată — același editor, aceleași prețuri, același motor —, într-o stare dinaintea lui „În lucru”, cu un **număr tehnic** (pe o serie a ciornelor) și un **client tehnic**, înlocuite cu seria / numărul contului și cu clientul adevărat la „Treci la ofertă” (aceeași tranzacție ca la crearea de azi). Cealaltă cale — numărul și clientul făcute opționale în bază — ar schimba tipurile în tot codul, inclusiv în documente și comenzi (module înghețate): nerecomandată. Code alege calea la plan și spune de ce.

- **Se adaugă**: crearea ciornei; „Treci la ofertă”; „Șterge ciorna”; filtrul care ține ciornele în afara listelor și a numărătorilor și clientul tehnic în afara sugestiilor; refuzul, pe ciornă, al acțiunilor care cer o ofertă; pagina ofertei în „mod ciornă”; butonul și lista „Ciornele mele”.
- **Risc**: mediu-mic — o ciornă care apare unde nu trebuie; ținut cu un filtru central și teste.

**Legătura cu modul offline** (după Faza 3): o ofertă începută fără internet nu poate primi număr până la sincronizare — aceeași piesă („ofertă fără număr, care îl primește mai târziu”).
