# MODIFICĂRI S31 — întrebările la culori și finisaje, metoda de plată, felul încasării

Versiunea 1.5 · 16 decembrie 2026 (deciziile de la planul S31 — secțiunea de la sfârșit; patru opriri) · v1.4 · 16 decembrie 2026 (**BUG-33** și **M20** aprobate de Ionuț: „1. da 2. da 3. da, e ca și o culoare”) · v1.3 · 8 decembrie 2026 (se adaugă **BUG-33** — învelitoarea zincată rămasă fără culoare, șuruburile plecate pe al doilea formular — și **M20** — la învelitoarea zincată, holțșuruburile sunt cele zincate —, cerute de Ionuț pe IDM-0047; detaliile, de confirmat) · v1.2 · 26 noiembrie 2026 (**M19** aprobat de Ionuț: „da, este ok”) · v1.1 · 26 noiembrie 2026 (se adaugă **BUG-32** — PDF-urile vechi marcate, aprobat de Ionuț — și **M19**, propus: după transmitere, softul îndreaptă spre o variantă) · v1.0 · 26 noiembrie 2026 (**BUG-30** aprobat de Ionuț — „să rămână toate pe alege”; lotul S31 e hotărât în întregime) · v0.3 · 26 noiembrie 2026 (răspunsurile lui Ionuț din 26.11, 14:32: se adaugă **M18** — întrebarea la culori diferite — și **BUG-31**, aprobat; **M16** — metoda se alege pe fiecare sumă, lista e cea propusă, apare pe fișa șoferului; **M15** pleacă de aici: în locul ștergerii ofertelor „În lucru” se face **ciorna**, în S32 — `MODIFICARI-S32.md`) · v0.2 · 26 noiembrie 2026 (la M15 se adăugase varianta „Ciornă”, în analiză) · v0.1 · 26 noiembrie 2026 · Scris de Claude (chat) din cererile lui Ionuț (26.11.2026). Format ca la celelalte `MODIFICARI-Sxx.md`: *Acum · Corect ar fi · Exemplu · Cum se verifică · Nu se atinge*. Precizările marcate *[propunere]* sunt ale lui Claude chat: Ionuț le vede pe capturi și le poate refuza. Lotul S31 = **BUG-31 + M18 + BUG-33 + M20 + BUG-30 + BUG-32 + M19 + M16 + M17**, toate aprobate, după S30 (închisă la 11.12.2026). Lotul e mare: la plan, Code spune în câte opriri îl face — de pildă întâi cheile și culorile (BUG-31, M18, BUG-33, M20, BUG-30), apoi documentele (BUG-32, M19), apoi plățile (M16, M17). Motorul nu se atinge.

---

## BUG-31 — Schimbarea finisajului, a grosimii sau a culorii învelitorii: accesoriile completate o urmează, cu întrebare — APROBAT (Ionuț, 26.11.2026: „dacă schimbi finisajul la învelitoare, e bine să întrebe dacă e ok așa”)

Textul complet e în `CERERI-BUG-S25.md`, rândul BUG-31. Pe scurt: azi, accesoriile deja completate (standard, speciale 2 ML, fixare și etanșare) rămân pe finisajul vechi când se schimbă finisajul învelitorii, deși FISA-OFERTARE 3.4 spune că rubricile legate îl moștenesc. Corect: softul întreabă („Cele 12 accesorii completate trec și ele pe lucios · 0,50 · RAL 3005. Continui? Da / Nu”); la „Da” fiecare trece pe același produs în cheia nouă, cu cantitatea lui; ce nu există în cheia nouă rămâne pe loc, marcat, și oprește statusul și documentele; la „Nu” învelitoarea rămâne cum era. Se face împreună cu M18, ca fereastra de întrebare să fie una singură.

---

## M18 — Softul întreabă când alegi altă culoare decât a învelitorii — CERUT de Ionuț (26.11.2026)

Cererea, în cuvintele lui: „ar fi bine să întrebe și dacă ai într-o comandă produse de culori diferite, pentru evitarea unei greșeli de selecție — la învelitoare 7016 mat ai selectat sistem pluvial 3011, mergem mai departe? Ceva de genul ăsta.”

**Acum.** Rubricile independente — sistemul pluvial, accesoriile speciale la lungimi, șipca, secțiunile de sine stătătoare, învelitoarea secundară — își aleg singure culoarea. Softul nu spune nimic când culoarea aleasă e alta decât a învelitorii; o culoare aleasă greșit ajunge neobservată în ofertă și în formularul Bilka.

**Corect ar fi.**
- Când într-o rubrică se alege **altă culoare decât a învelitorii principale**, softul întreabă pe loc: „Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa? — **Da, rămâne** / **Nu, schimb**”. La „Nu”, rubrica revine la culoarea de dinainte (sau la „alege…”).
- Întrebarea vine **o singură dată pentru alegerea aceea**. După „Da”, rubrica poartă o etichetă mică, „altă culoare decât învelitoarea”, cât rămâne așa; la redeschiderea ofertei nu se mai întreabă nimic.
- Se compară **culoarea** (codul RAL), nu finisajul și nu grosimea (la sistemul pluvial finisajul are alt nume prin natura produsului).
- Rubricile: fiecare sistem pluvial, fiecare poziție de accesorii la lungimi, secțiunile de sine stătătoare, învelitoarea secundară, fiecare rubrică de șipcă.
- Ofertă fără învelitoare: comparația se face cu prima culoare aleasă în ofertă.
- Când se schimbă **culoarea învelitorii** (BUG-31), aceeași fereastră spune și ce rubrici rămân pe culoarea veche („Sistemul pluvial rămâne pe RAL 7016”).
- **Nu oprește nimic**: e o întrebare, nu o interdicție — culorile diferite rămân permise.
- *[Propunere]* La „De comandat”, în fereastra de azi cu livrarea de la Bilka, dacă oferta are mai multe culori apare și rândul „Culori în comandă: învelitoare și accesorii RAL 7016 mat · sistem pluvial RAL 3011” — fără clic în plus, doar la vedere înaintea formularelor.

**Exemplu.** Învelitoare Iberic mat RAL 7016. La sistemul pluvial, din greșeală, se alege RAL 3011 → „Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa?” → „Nu, schimb” → culoarea revine, se alege RAL 7016, fără altă întrebare. Alt client vrea chiar jgheaburi maro la acoperiș gri: „Da, rămâne” → rubrica arată „altă culoare decât învelitoarea”.

**Cum se verifică.** Test de ecran: culoare diferită → întrebarea, cu cele două culori în text; „Nu” → culoarea de dinainte; „Da” → eticheta, fără a doua întrebare la aceeași alegere și fără întrebare la redeschidere; aceeași culoare → nicio întrebare; ofertă fără învelitoare → comparația cu prima culoare; schimbarea culorii învelitorii → rubricile rămase pe culoarea veche apar în fereastră. În browser pe instanța de test: desktop și 390 px.

**Nu se atinge.** Motorul și prețurile; formularele Bilka (împărțirea pe culori rămâne cum e); ofertele salvate (nimic nu se schimbă și nimic nu se întreabă la redeschidere).

---

## BUG-30 — La accesoriile speciale la lungimi nimic nu se alege singur — APROBAT (Ionuț, 26.11.2026: „să rămână toate pe alege”)

La **lungimi**, o poziție nouă apare azi cu treapta D01, finisajul „lucios” și grosimea 0,40 mm gata alese de soft; doar culoarea așteaptă. Cine uită să schimbe una dintre ele comandă alt produs decât voia. Corect: poziția nouă pornește cu **treapta, finisajul și grosimea pe „alege…”**, ca la culoare (fișa, cap. 5: „se aleg manual”); poziția cu rânduri completate și fără una dintre ele e „incomplet” — marcată, oprește statusul și documentele, ca la S29b. La **speciale 2 ML** rămâne cum e: cele 6 rânduri presetate pe D01 (Ionuț: „la 2 ML e ok”). Ofertele salvate nu se schimbă. Textul complet: `CERERI-BUG-S25.md`, rândul BUG-30.

---

## BUG-32 — PDF-urile de ofertă generate înainte de o modificare apar „generat pe oferta veche” — APROBAT (Ionuț, 26.11.2026: „ar fi bună și o evidențiere a PDF-urilor vechi, transmise înainte de modificare”)

Textul complet e în `CERERI-BUG-S25.md`, rândul BUG-32. Pe scurt: același mecanism ca la formularele Bilka din S30 (BUG-28, amprenta) — când ce apare pe document nu mai e ca la generare, PDF-ul rămâne în listă cu marcajul „generat pe oferta veche”; cele marcate „transmis” își păstrează mențiunea de transmitere. Nimic nu se șterge și nimic nu se oprește.

---

## BUG-33 — Învelitoarea cu o singură culoare posibilă o primește singură; fără culoare nu se comandă — APROBAT (Ionuț, 16.12.2026: (a) și (b) „da”; cerut la 8.12.2026, pe IDM-0047)

Textul complet e în `CERERI-BUG-S25.md`, rândul BUG-33. Pe scurt: pe IDM-0047 (T18 zincat 0,50 mm + 5 cutii de holțșuruburi) șuruburile au plecat singure pe al doilea formular Bilka. Cauza, găsită pe documente: la zincat lista de culori are o singură valoare („ZINC”), softul nu o pune singur și nici nu o cere; învelitoarea a rămas fără culoare, rubricile legate de ea nu s-au deschis, iar fixarea a ajuns într-o secțiune de sine stătătoare — care pleacă pe formular separat chiar și cu cheia învelitorii. Corect: (a) culoarea unică se completează singură, oriunde se alege o culoare; (b) o învelitoare fără culoare e marcată și oprește „Comandat” și formularul Bilka; (c) *[propunere]* secțiunea de sine stătătoare cu cheia învelitorii principale nu se deschide, iar una salvată așa e semnalată, cu „Mută la învelitoare”; (d) *[propunere]* pe documente, „RAL” doar în fața numerelor RAL, iar ZINC și MAGNELIS nu se mai repetă lângă finisaj. Se face împreună cu BUG-31 și M18 (aceeași zonă a editorului: cheia învelitorii și rubricile ei) și cu M20.

---

## M19 — După transmitere, softul te îndreaptă spre o variantă — APROBAT (Ionuț, 26.11.2026: „da, este ok”; pornit din observația lui: „ar fi indicat să se folosească o variantă a ofertei, nu să se modifice oferta inițială, că altfel nu mai știm istoricul”)

**Acum.** O ofertă transmisă se poate modifica direct. Nu se pierde nimic — istoricul notează fiecare schimbare de la „Transmisă” încolo, iar PDF-ul trimis rămâne în lista de documente —, dar oferta „așa cum a fost trimisă” nu mai există ca întreg. „Creează variantă” (FISA-OFERTARE 11.7) face exact ce trebuie — o versiune nouă sub același număr, cu cea veche neatinsă —, însă nimic nu îndeamnă spre ea.

**Corect ar fi.** La prima modificare de produse, cantități sau prețuri pe o ofertă care a fost transmisă (statusul nu mai e „În lucru”, sau are un PDF marcat „transmis”), softul întreabă o dată: „Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?” — **Creează variantă** / **Modific aici**. La „Modific aici” se lucrează ca azi (cu istoric, iar PDF-urile vechi primesc marcajul din BUG-32); întrebarea nu se repetă cât pagina rămâne deschisă. E întrebare, nu oprire.

**Cum se verifică.** Test de ecran: ofertă „Transmisă”, prima modificare de cantitate → întrebarea; „Creează variantă” → versiune nouă, cea veche neschimbată; „Modific aici” → modificarea se face, fără a doua întrebare în aceeași deschidere; ofertă „În lucru”, netransmisă → nicio întrebare.

**Nu se atinge.** Regulile statusurilor; variantele (11.7); istoricul.

---

## M20 — La învelitoarea zincată, holțșuruburile sunt cele zincate — APROBAT (Ionuț, 16.12.2026: „da, e ca și o culoare”; cerut la 8.12.2026)

Cererea, în cuvintele lui (pe IDM-0047, T18 zincat + șuruburi): „Șuruburile au același preț, deci practic și ele intră la regula învelitorii principale.”

**Acum.** La „Fixare și etanșare”, lista arată la orice învelitoare holțșuruburile **în culoare** (FISA-OFERTARE cap. 7, hotărât la 30.10.2026: cele zincate stau sub „+ Adaugă…”). La o învelitoare zincată, oferta scrie „Holțșuruburi în culoare, metal – 4,8 × 19 mm” sub o bandă zincată. Cine le caută și le adaugă de mână pe cele zincate le pierde la formular: tabela de corespondență nu are rânduri pentru codurile `SUZLE…` / `SUZME…`, deci ies la „Nu au loc în formularul Bilka”. În formularul Bilka nu există rânduri separate pentru zincate: sunt aceleași șase rânduri „HOLTS. PT LEMN / METAL …”, iar zincat sau colorat îl dă culoarea formularului (în șablon, clasa acestor rânduri e „nume + culoare”).

**Corect ar fi.**
- Holțșuruburile **urmează învelitoarea** — zincatul „e ca și o culoare” (Ionuț, 16.12.2026): într-o secțiune cu finisajul **zincat** (învelitoare principală, secundară sau secțiune de sine stătătoare), rândurile de holțșuruburi ale listei sunt cele **zincate** — aceleași dimensiuni, aceeași ordine (lemn 35 · 20 · 55 · 70, apoi metal 19 · 35). La celelalte finisaje rămân cele în culoare, ca azi. Prețul e același: cele șase perechi au prețuri identice în catalog.
- Pe documente apare numele din catalog: „Holțșuruburi zincate, metal – 4,8 × 19 mm”.
- La formular, cele zincate merg pe **aceleași rânduri** ca cele în culoare — tabela de corespondență primește cele șase coduri `SUZ…` (rândurile le adaugă Code, e fișierul lui) —, dar **numai pe un formular zincat**; pe un formular colorat rămân fără loc, cu avertizarea de azi (`FORMULAR-BILKA-HARTA.md` §6).
- Regula stă în **date**, nu în cod. *[Propunere]* O coloană `finisaj` în `liste-implicite-oferta.csv`: rândul cu finisajul completat ia locul rândului cu același număr de ordine atunci când secțiunea are finisajul acela (șase rânduri noi, „Holțșuruburi zincate, …”, cu `zincat`). La plan, Code spune dacă merge așa sau altfel; fișierul îl scrie Claude chat.
- La schimbarea finisajului învelitorii din sau în zincat (BUG-31), holțșuruburile completate trec pe perechea lor, cu aceeași cantitate — în aceeași întrebare.
- **Magnelis** rămâne ca azi (holțșuruburi în culoare în listă) până hotărăște Ionuț.

**Exemplu.** T18 zincat 0,50 mm (culoarea ZINC pusă de soft — BUG-33). „Fixare și etanșare — pentru T18 · ZINC · zincat · 0,50”: lista începe cu „Holțșuruburi zincate, lemn 4,8 × 35”; se scrie 5 la metal 4,8 × 19 → oferta: „Holțșuruburi zincate, metal – 4,8 × 19 mm · 5 cutii”; un singur formular: T 18 A · ZINCAT · ZINC, cu 5 pe rândul „HOLTS. PT METAL 250 BUC 4.8*19”.

**Cum se verifică.** Teste: lista pe o cheie zincată → cele șase zincate, în ordine; pe mat sau lucios → cele în culoare, ca azi; formular zincat cu holțșuruburi zincate → cantitatea pe rândul lor, fără avertizare; holțșuruburi zincate pe formular colorat → „Nu au loc”; schimbarea finisajului învelitorii în zincat → perechea, cu aceeași cantitate; ofertele-model E01–E13 la zero. În browser pe instanța de test: IDM-0047 refăcută → o ofertă, un formular.

**Nu se atinge.** Motorul; prețurile; ofertele salvate (rămân cu produsele lor); lista la celelalte finisaje; „+ Adaugă…” (arată în continuare tot catalogul rubricii).

---

## M16 — Metoda de plată — CERUT de Ionuț (26.11.2026); hotărât: lista, metoda pe fiecare sumă, fișa șoferului

**Acum.** Cum plătește clientul nu are un loc al lui: se scrie, când se scrie, în textul „ce reprezintă” al unei încasări („tranșa 2 numerar”, „transfer bancar”) sau în observații. Șoferul nu știe din fișa lui dacă are de luat bani.

**Corect ar fi.**
- **Lista** (hotărâtă de Ionuț: „e suficientă lista, alea sunt variantele”): **numerar · card · transfer bancar (OP)**. Stă într-o listă de referință — `metoda_plata` în `docs/import/configurare/optiuni-liste.csv` —, nu în cod; rândurile le adaugă Code în S31, odată cu codul care le citește (excepție punctuală de la regula „`docs/` e scris doar de Claude chat”, ca la M14: doar aceste trei rânduri). Admin general o poate schimba din Zona tehnică → Referințe.
- **Pe fiecare sumă încasată** (hotărât de Ionuț: „pe fiecare sumă se selectează metoda, pot fi combinate”): la „+ Notează încasare” și la confirmarea unei încasări propuse (avansul luat de agent), lângă sumă se alege metoda, cu un clic, din cele trei. Sume diferite pot avea metode diferite (avans numerar, rest prin transfer). În lista de încasări metoda apare lângă sumă. Încasările notate până acum rămân fără metodă.
- **Pe comandă — pentru ce a rămas de plătit**: câmpul opțional **„Metoda de plată”** (cum plătește clientul restul), în caseta Încasări, deasupra listei. Se completează **la trecerea ofertei în „Comandat”** — în pasul de confirmare, **neobligatoriu**: lăsat gol nu oprește nimic — sau oricând după, **de agent pe comenzile lui și de Administratorul firmei**, cu istoric (cine, când, ce era înainte). La comanda manuală: câmp opțional în „+ Comandă manuală”, apoi același loc. Când se notează o sumă nouă, metoda ei pornește de la cea a comenzii și se poate schimba pe loc. (Dacă azi „Comandat” nu are un pas de confirmare când nu lipsește nimic, Code spune în plan și propune locul.)
- **Pe fișa șoferului** (hotărât de Ionuț: „dacă nu e numerar, știe că nu încasează el”): lângă suma rămasă apare metoda comenzii. **Numerar** → „de încasat: 3.400 lei · numerar”, mare, ca azi. **Card sau transfer bancar** → „rest 3.400 lei · transfer bancar — nu se încasează la livrare”, fără evidențierea de încasat. **Fără metodă** → ca azi. *(FISA-COMENZI cap. 4c, închis cu „nimic altceva nu se adaugă”, se redeschide doar pentru acest rând.)*
- *[Propunere]* În tabelul de comenzi, coloana „Încasat” arată metoda comenzii pe rândul mic de sub etichetă.

**Exemplu.** IDM-0052 → „Comandat”, cu „transfer bancar (OP)”. Avansul luat de agent: Administratorul îl confirmă și alege „numerar” → „12.11.2026 · 4.000 lei · Avans · numerar”. Pe comandă: „Metoda de plată: transfer bancar (OP)”; fișa șoferului: „rest 8.400 lei · transfer bancar — nu se încasează la livrare”. Clientul se răzgândește și plătește restul la livrare: agentul schimbă metoda comenzii în „numerar” → fișa: „de încasat: 8.400 lei · numerar”.

**Cum se verifică.** Teste: încasare cu fiecare metodă și fără; două încasări cu metode diferite pe aceeași comandă; metoda nouă pornește de la cea a comenzii; „Comandat” cu metodă și fără (fără → nimic oprit); schimbarea metodei comenzii de către agentul ei și de Administratorul firmei, cu istoric; refuz pentru celelalte conturi; valoare din afara listei → refuz; comanda manuală; fișa șoferului pe cele trei cazuri (numerar · card sau transfer · fără metodă); exportul și restaurarea. În browser: pasul de la „Comandat”, caseta Încasări, fișa șoferului — desktop și 390 px.

**Nu se atinge.** Statusul încasării (rezultă tot din sumele confirmate); cine notează, confirmă și anulează încasările (doar Administratorul firmei); documentele pentru client; motorul. Migrare aditivă.

---

## M17 — Felul încasării: avans · plată parțială · rest de plată — CERUT de Ionuț (26.11.2026)

**Acum.** La „+ Notează încasare” se scriu suma, data și un text obligatoriu „ce reprezintă” (FISA-COMENZI cap. 2). De cele mai multe ori textul e unul din trei: avans, plată parțială, rest de plată — scris de mână de fiecare dată.

**Corect ar fi.**
- Lângă sumă, trei bife rapide, cu un singur clic: **Avans · Plată parțială · Rest de plată**. Se alege cel mult una; al doilea clic pe aceeași o scoate.
- Bifa **completează singură** textul „ce reprezintă” cu numele ei; textul rămâne la vedere și se poate completa („Avans — luat de agent”) sau înlocui. **Fără bifă**, textul se scrie de mână, ca azi — pentru orice altceva. O încasare are deci mereu o explicație: bifa, textul sau amândouă.
- *[Propunere]* Bifa „Rest de plată” pe o sumă necompletată pune în sumă restul de încasat al comenzii (se poate schimba); sub sumă, softul arată cât rămâne după această încasare.
- Avansul venit de la „Avans luat” (încasarea propusă la „Comandat”) primește singur felul „Avans”.
- În lista de încasări, felul apare ca etichetă lângă sumă, urmat de metodă (M16). Încasările notate până acum rămân cum sunt, cu textul lor.

**Exemplu.** Total 12.400 lei, avans confirmat 4.000 lei. „+ Notează încasare” → 5.000 → „Plată parțială” → „card” → Salvează: „26.11.2026 · 5.000 lei · Plată parțială · card”; rest 3.400 lei. La livrare: „Rest de plată” → suma se completează cu 3.400 → „numerar” → Salvează → comanda e „încasat”.

**Cum se verifică.** Teste: încasare cu bifă și fără text scris de mână (textul = numele bifei); cu bifă și text; fără bifă și fără text → refuz; felul „Avans” pe avansul propus la „Comandat”; încasările vechi neschimbate; statusul încasării calculat ca până acum. În browser: caseta Încasări — desktop și 390 px.

**Nu se atinge.** Cine notează, confirmă și anulează încasările; stările (propusă · confirmată · anulată); statusul încasării și restul; anularea cu motiv. Migrare aditivă.

---

## Decizii la planul S31 (16.12.2026) — propunerile lui Code, cu precizările lui Claude chat; sunt cele din mesajul cu care Ionuț aprobă planul

1. **Patru opriri**, nu trei (propunerea lui Code: prima oprire din lot era prea mare și are două părți care se verifică diferit): **(1)** BUG-33, M20, BUG-30 — regulile de date și de pornire; **(2)** BUG-31, M18 — întrebările, într-o singură fereastră (se sprijină pe perechile de holțșuruburi de la M20); **(3)** BUG-32, M19 — documentele; **(4)** M16, M17 — plățile. Fiecare oprire se închide complet (teste, capturi în `docs/verificari/S31-capturi/`, JURNAL, ARH §13, statusuri, commit) și e raportată; următoarea pornește doar când spune Ionuț. Push-ul îl face Ionuț.
2. **Valabil la toate opririle.** Migrările sunt aditive și se aplică pe baza de lucru înaintea codului care le cere (serverul de lucru preia singur codul). Rândurile noi din date (lista implicită, corespondența formularului, metodele de plată) se încarcă pe baza de lucru cu comenzi care adaugă doar ce lipsește; dacă scrierea nu e permisă în sesiune, Code le lasă lui Ionuț. Coloanele noi intră în exportul „descarcă tot” și în restaurare și se văd în Zona tehnică → Referințe, acolo unde listele lor se văd azi. Scripturile de browser vechi se rulează din nou la fiecare oprire; `s29b-editor` așteaptă căsuța în care scrie (până la 30 de secunde), cu eroare limpede dacă nu apare — verificările lui rămân neschimbate.
3. **M20 — datele.** Coloana opțională `finisaj` în `liste-implicite-oferta.csv` (fișierul fără ea se importă ca azi): rândul cu finisajul completat ia locul rândului cu același număr de ordine atunci când secțiunea are finisajul acela. **Excepție punctuală de la regula „`docs/` e scris doar de Claude chat”**: coloana și cele șase rânduri le scrie Code în fișier, odată cu importul care le citește — pe ordinea 2–7, cu `zincat`: „Holțșuruburi zincate, lemn 4,8 × 35”, „… lemn 4,8 × 20”, „… lemn 4,8 × 55”, „… lemn 4,8 × 70”, „… metal 4,8 × 19”, „… metal 4,8 × 35”; nimic altceva în fișier. Tabela de corespondență primește cele șase coduri `SUZ…` pe rândurile „HOLTS. PT LEMN / METAL …” și o coloană nouă, „doar pe finisajul”, completată cu zincat la ele: pe un formular colorat rămân „Nu au loc”.
4. **Holțșuruburile în culoare ajunse pe un formular zincat** (oferte salvate înainte de M20, „+ Adaugă…”) **rămân ca azi**: pe rândul lor, comandate zincate de formular — același rând, același preț. Nu devin „Nu au loc” (ar lipsi din comandă); la generare apare o mențiune că se comandă zincate.
5. **BUG-33.** (a) Cinci locuri cu culoare: cascada învelitorii (principală și secundare), secțiunea de sine stătătoare (accesorii standard, fixare, speciale 2 ML), poziția la lungimi, șipca, sistemul pluvial. La o ofertă salvată nimic nu se completează de la sine: învelitoarea fără culoare apare marcată, iar alegerea e un clic. (b) Oprirea e pe server, în două locuri — la trecerea în „Comandat” și la generarea formularului Bilka —, cu mesajul care numește învelitoarea; motorul nu e atins. **Marcajul „fără culoare” nu e „rând incomplet”**: nu oprește celelalte statusuri și nici PDF-urile (regula din S29b rămâne a rândurilor incomplete). (c) și (d) se construiesc ca propuneri și se hotărăsc pe capturi; (d) cu regulă generală, fără nume scrise în cod: culoarea nu se mai scrie când numele ei e deja în numele finisajului, iar „RAL” apare doar în fața numerelor.
6. **BUG-31 și M18 — fereastra.** Una singură, cu până la trei rânduri („Cele 12 accesorii completate trec și ele pe …” · „2 nu există pe cheia nouă și rămân pe loc, marcate: …” · „Rămân pe culoarea veche: …”) și „Da, continuă” / „Nu”. Pe feluri de rând: accesoriul cu finisaj și grosime → același produs pe cheia nouă, cu cantitatea lui; produsul fără finisaj (membrane, benzi) → rămâne același; holțșuruburile, la trecerea din sau în zincat → perechea de pe același rând al listei, cu aceeași cantitate; specialele 2 ML legate → aceeași treaptă pe cheia nouă; fără echivalent → rămâne, marcat, și oprește statusul și documentele. La schimbarea doar a culorii, accesoriile legate urmează singure; fereastra spune ce rubrici rămân pe culoarea veche. Constatarea lui Code (din cod): azi, liniile rămase pe cheia veche au prețul și numele produsului vechi, dar formularul Bilka le scrie pe formularul învelitorii — oferta e prețuită pe un finisaj și comandată pe altul; la grosime la fel, la culoare nu.
7. **Ofertele deja salvate cu accesorii legate pe altă cheie decât a învelitorii** apar marcate la deschidere. **Cât nu sunt comandate**, marcajul oprește statusul și documentele și are butonul care trece accesoriile pe cheia învelitorii (aceeași fereastră). **Ofertele comandate nu se opresc și nu se schimbă**: lista lor merge la Ionuț. Potrivirea se face cu regula listei pe cheia învelitorii, nu după numele finisajului — produsele care au prin natura lor alt nume de finisaj (spray, corector) nu se marchează. La începutul opririi 2, Code spune câte oferte sunt așa pe baza de lucru (doar citire), iar hotărârea se reconfirmă pe listă.
8. **M18.** Întrebarea și eticheta „altă culoare decât învelitoarea” ca în fișă (eticheta se calculează din date: la redeschidere nu se întreabă nimic); intră și rândul „Culori în comandă” din fereastra de la „De comandat” (propunere, pe capturi).
9. **BUG-32 și M19.** De la BUG-28 se refolosesc coloana de pe document, compararea la afișare, regula „fără amprentă = nemarcat” și cele două liste (ofertă și comandă). **Amprenta unui PDF e ce apare pe el din ofertă**, pe tipul lui — client, lucrare, data și cursul, produse, cantități, lungimi, prețuri, discounturi, totaluri, montaj. **Nu intră** datele firmei, ale agentului și textele șablonului: schimbarea lor nu marchează documentele (precizarea lui Claude chat la propunerea lui Code). M19: întrebarea vine la prima modificare; la „Creează variantă”, modificarea începută nu se aplică — se face pe variantă.
10. **M16 și M17.** Cele trei rânduri `metoda_plata` le adaugă Code în `optiuni-liste.csv` (excepția din M16). „Comandat” primește o fereastră a paginii, cu textul de azi („e ireversibil…”) și câmpul opțional „Metoda de plată”; întrebarea de la BUG-28 (formulare pe necesarul vechi), când e cazul, vine înaintea ei — nu două ferestre deodată. Fișa șoferului pe cele trei cazuri din M16. Cele trei feluri ale încasării rămân fixe.
11. **Migrări (aditive):** M20 — două coloane (lista implicită; tabela de corespondență); M16 și M17 — trei coloane; celelalte puncte — fără migrare.

Hotărârile de la punctele 1, 4 și 7 sunt ale lui Ionuț, la recomandarea lui Code și a lui Claude chat.
