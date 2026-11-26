# MODIFICĂRI S31 — întrebările la culori și finisaje, metoda de plată, felul încasării

Versiunea 1.2 · 26 noiembrie 2026 (**M19** aprobat de Ionuț: „da, este ok”) · v1.1 · 26 noiembrie 2026 (se adaugă **BUG-32** — PDF-urile vechi marcate, aprobat de Ionuț — și **M19**, propus: după transmitere, softul îndreaptă spre o variantă) · v1.0 · 26 noiembrie 2026 (**BUG-30** aprobat de Ionuț — „să rămână toate pe alege”; lotul S31 e hotărât în întregime) · v0.3 · 26 noiembrie 2026 (răspunsurile lui Ionuț din 26.11, 14:32: se adaugă **M18** — întrebarea la culori diferite — și **BUG-31**, aprobat; **M16** — metoda se alege pe fiecare sumă, lista e cea propusă, apare pe fișa șoferului; **M15** pleacă de aici: în locul ștergerii ofertelor „În lucru” se face **ciorna**, în S32 — `MODIFICARI-S32.md`) · v0.2 · 26 noiembrie 2026 (la M15 se adăugase varianta „Ciornă”, în analiză) · v0.1 · 26 noiembrie 2026 · Scris de Claude (chat) din cererile lui Ionuț (26.11.2026). Format ca la celelalte `MODIFICARI-Sxx.md`: *Acum · Corect ar fi · Exemplu · Cum se verifică · Nu se atinge*. Precizările marcate *[propunere]* sunt ale lui Claude chat: Ionuț le vede pe capturi și le poate refuza. Lotul S31 = **BUG-31 + M18 + BUG-30 + BUG-32 + M19 + M16 + M17**, după S30. Lotul e mare: la plan, Code spune dacă îl face în două opriri — întâi oferta (BUG-30, BUG-31, BUG-32, M18, M19), apoi plățile (M16, M17). Motorul nu se atinge.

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

## M19 — După transmitere, softul te îndreaptă spre o variantă — APROBAT (Ionuț, 26.11.2026: „da, este ok”; pornit din observația lui: „ar fi indicat să se folosească o variantă a ofertei, nu să se modifice oferta inițială, că altfel nu mai știm istoricul”)

**Acum.** O ofertă transmisă se poate modifica direct. Nu se pierde nimic — istoricul notează fiecare schimbare de la „Transmisă” încolo, iar PDF-ul trimis rămâne în lista de documente —, dar oferta „așa cum a fost trimisă” nu mai există ca întreg. „Creează variantă” (FISA-OFERTARE 11.7) face exact ce trebuie — o versiune nouă sub același număr, cu cea veche neatinsă —, însă nimic nu îndeamnă spre ea.

**Corect ar fi.** La prima modificare de produse, cantități sau prețuri pe o ofertă care a fost transmisă (statusul nu mai e „În lucru”, sau are un PDF marcat „transmis”), softul întreabă o dată: „Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?” — **Creează variantă** / **Modific aici**. La „Modific aici” se lucrează ca azi (cu istoric, iar PDF-urile vechi primesc marcajul din BUG-32); întrebarea nu se repetă cât pagina rămâne deschisă. E întrebare, nu oprire.

**Cum se verifică.** Test de ecran: ofertă „Transmisă”, prima modificare de cantitate → întrebarea; „Creează variantă” → versiune nouă, cea veche neschimbată; „Modific aici” → modificarea se face, fără a doua întrebare în aceeași deschidere; ofertă „În lucru”, netransmisă → nicio întrebare.

**Nu se atinge.** Regulile statusurilor; variantele (11.7); istoricul.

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
