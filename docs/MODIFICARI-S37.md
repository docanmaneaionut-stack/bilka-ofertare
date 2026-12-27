# MODIFICĂRI S37 — listele și comanda deschisă, pe telefon; încasarea, mai vizibilă

Versiunea 1.1 · 27 decembrie 2026 · Scris de Claude (chat), pentru Claude Code, după capturile lui Ionuț de pe iPhone 14 Pro Max (430 px; 27.12, 11:29–11:38). Capturile au date de clienți: nu intră în depozit și nu se cer.

Cererea, în cuvintele lui: „Ce aș vrea să corectăm e afișarea în tabelul de comenzi, sunt trecute informațiile aiurea pe telefon. Ceva mai bine în tabelul cu oferte și în cel de vânzări, dar tot nu prea le înțelegi ușor.” · „Dacă are seria comenzii trecută pe card, nu mai este necesar numele.” · „Aș vrea butonul de notare a încasării să fie mai vizibil și evident. Acum e discret și riști să apeși pe el din greșeală.”

**Ce nu se atinge:** serverul, baza de date, regulile și drepturile încasărilor (M16, M17), documentele. Ecranul comenzilor e zonă înghețată: se deschide, cu acordul lui Ionuț, doar pentru ce scrie aici. Pe calculator se schimbă un singur lucru: caseta Încasări (M25).

## Cauza

În `web/src/index.css`, sub 720 px coloanele `.col-optional` se ascund. Sub 480 px, regula cardurilor (`table.tabel:not(.editabil) td { display: inline-block }`) e mai tare și le arată la loc, iar capul de tabel e ascuns. Toate valorile curg una după alta, fără numele coloanei, cu „—” la fiecare gol, și se rup după cât de late sunt.

## M23 — Cardul din Oferte, Comenzi și Vânzări (sub 720 px)

1. **Aceeași așezare în toate trei.**
   - Rândul 1: numărul · data, în stânga; statusul, în dreapta. Marcajele („manuală”, „neidentificată”, „fără telefon”, „telefon dublat”), lângă număr sau sub client.
   - Rândul 2: clientul, în stânga; totalul în lei, în dreapta, amândouă mari.
   - Rândul 3: localitatea · telefonul; totalul în euro, în dreapta. Un total de 0,00 € nu se arată.
   - Rândul 4: rezumatul (învelitoarea), cel mult două rânduri; întreg, în comanda sau oferta deschisă.
   - Jos: butoanele.
2. **Orice valoare care nu se înțelege singură are numele lângă ea**: Încasat, rest, Livrare, Montator, Cost achiziție, Preț vânzare, Adaos net, Adaos brut, Comision agent, Comision recomandare, Modificată.
3. **Ce e gol nu apare.** Nicio „—” pe carduri.
4. **Numele agentului nu apare** pe carduri: îl spune seria. Excepție: comenzile manuale (CM-…), unde seria nu spune agentul — acolo apare contul alocat, doar când e altul decât cel conectat. Pe calculator coloana rămâne.
5. **Comenzi**, sub rezumat: „Încasat 2.000,00 lei · rest 2.850,00 lei” și eticheta; la încasat integral, doar eticheta; „avans propus … — de confirmat” și metoda de plată, când există. „Livrare …” cu textul de azi. „lipsă: …”, la recepția parțială. Montatorul, recomandarea și comisionul, doar când sunt completate. Bifa pentru fișa șoferului rămâne, în stânga rândului 1, ușor de atins.
   - „Doc. ▾” duce la caseta Documente a comenzii deschise. Azi face exact ce face „Deschide”.
   - **„+ Încasare”**: doar la comenzile cu rest de încasat, pentru cine are drept să noteze. Deschide comanda la caseta Încasări, cu formularul desfăcut; nu notează nimic singur. Dacă din ce primește deja pagina nu se poate ști dreptul, butonul rămâne doar în comanda deschisă; serverul nu se schimbă pentru el.
6. **Oferte**: „avans …” la „Avans luat” și avertizarea de curs rămân. Completările se văd ca legate de oferta lor („↳ completare la …”).
7. **Vânzări**: cele patru sume, două câte două, cu numele deasupra. „Comision agent”: suma sau „nu e trecut”, cu un buton cu text („Trece” / „Modifică”), nu doar ✎; „achitat”, ca bifă cu nume, doar când există comision. Comanda „fără sume”: eticheta și „Completează sumele”, fără locuri goale. Rândul „Lucrarea …” și retururile (cu minus, roșu) urmează aceeași așezare.
8. **Celelalte tabele** care devin carduri pe telefon: coloanele ascunse rămân ascunse, iar valorile rămase poartă numele coloanei, luat din capul tabelului.
9. Între 720 px și calculator (telefon întors pe lat, tabletă) rămâne tabelul de azi.

## M24 — Comanda deschisă, pe telefon

1. **Casetele se strâng și se desfac** cu o atingere pe titlu. Pe titlu, în dreapta, pe scurt ce e înăuntru: „rest 2.850,00 lei”, „de programat”, „1 formular, netrimis”, „Comandat”, „niciuna”. Ordinea rămâne cea de azi.
2. La deschidere e desfăcută caseta unde mai e ceva de făcut: Încasări, cât mai e rest sau un avans de confirmat; altfel Livrare și facturare, cât comanda nu e livrată; altfel niciuna. Ce a desfăcut omul rămâne așa cât e comanda deschisă, și după o salvare. O casetă cu un formular început nu se strânge singură.
3. **Fiecare rând**: numele, valoarea, iar acțiunea lui în dreapta, aliniată („Montator — necompletat — Completează”). „Notă palet” stă la Palet, iar „Date de facturare diferite”, la Facturare; azi sunt lipite unul de altul. Între două butoane, cel puțin 8 px; butoanele, cel puțin 40 px înălțime.
4. Căsuțele de scris, pe toată lățimea; niciun text ajutător tăiat (azi: „alege felul sau scrie: ex. tra”).
5. „Responsabil”, istoricul și restul conținutului rămân.
6. Pe calculator, casetele rămân desfăcute, una lângă alta, ca azi.

## M25 — Încasarea (pe telefon și pe calculator)

1. **Sus în casetă**: „Rest de încasat”, mare, cu eticheta, și „încasat X din Y”.
2. **Butonul „+ Notează o încasare”**: principal, plin, culoarea butoanelor principale, pe toată lățimea pe telefon. Apare când e rest de încasat și omul are drept. **Doar deschide formularul**; azi formularul stă mereu deschis, cu butonul gri la capăt.
3. **Formularul**, în ordine: felul (Avans · Plată parțială · Rest de plată), suma, cu „rămâne după această încasare”, metoda, data (azi), ce reprezintă. Ce completează singure bifele rămâne ca la M17.
4. **Butonul de salvare spune exact ce se notează**: „Salvează: 2.000,00 lei · numerar”. Cât lipsește ceva, scrie dedesubt ce anume. Lângă el, la distanță, „Renunță”, care nu notează nimic.
5. **Suma mai mare decât restul** întreabă o dată, cu diferența, înainte de trimitere. Refuzurile serverului rămân cum sunt.
6. **Două apăsări rapide notează o singură încasare.**
7. După salvare, formularul se închide, iar încasarea nouă se vede în listă. O greșeală se îndreaptă ca azi: „Anulează”, cu motiv.
8. **Lista încasărilor**, pe telefon: data · felul · metoda, cu suma în dreapta; dedesubt, textul și cine a notat-o. „Confirmă” (avansul propus) e buton principal; „Anulează” e discret, departe de sumă, și cere motivul, ca azi.
9. Comanda încasată integral: fără butonul mare; rămâne un „+ Altă încasare” discret. „Metoda de plată” și „Ajustează prețul de vânzare” stau sub listă, cu regulile și explicațiile de azi.

## Greșeli de afișare, în aceeași corectură (doar pe ecran)

1. Vânzări, totaluri: „lei lei” (`lei()` pune deja „lei”).
2. Vânzări: „10.48 %” → „10,48 %”; la fel orice alt procent arătat cu punct.
3. Oferte: învelitoarea fără culoare arată „· ·”. Bucata goală nu lasă punct în urmă.
4. Comenzi: „T8 T8 perete” (modelul, apoi varianta care începe cu el). Se arată „T8 perete”. Rezumatul scris în bază nu se schimbă, iar cel scris de om la comenzile manuale se arată cum e.
5. Numărul ofertei din capul paginii, tăiat la 360 px, și titlul „Comandate — la sfârșitul listei…”, tăiat la 390 px (`S36-iphone.md`).
6. „1 formular, netrimise” → „1 formular, netrimis”.

## Verificarea

1. Testele întâi, unde se poate. Obligatoriu: „+ Notează o încasare” și „+ Încasare” nu trimit nimic; două apăsări pe „Salvează” trimit o dată; suma peste rest întreabă; „Renunță” nu notează; fiecare valoare de pe carduri are nume sau e una dintre cele care se înțeleg singure (număr, dată, client, localitate, telefon, total, rezumat, etichetă).
2. Pe 360, 390, 430 și 600 px și pe lat (932 px), cu litere obișnuite și lărgite cu 15 %; Admin general, Administrator, Agent, Colaborator. Unealta de la 62.2: zero texte tăiate, zero pagini ieșite din ecran, meniurile întregi.
3. Cazuri: nume de client lung, sumă de șase cifre, comandă manuală cu și fără cont alocat, completare, retur, avans propus, recepție parțială, încasată integral, fără sume.
4. Pe calculator, paginile la fel ca înainte, în afară de caseta Încasări și de greșelile de mai sus.
5. Capturi cu date de probă: cele trei liste la 360 și 430 px, comanda deschisă și încasarea, pe telefon și pe calculator. Suita de server, etaloanele și interfața, toate verzi.
6. **O singură oprire, la sfârșit.** Pe server pleacă după verificarea lui Claude chat, apoi încearcă Ionuț pe iPhone.

## Primirea

1. **S37 e verificată de Claude chat pe disc și primită** (main 9eab364): codul, testele scrise, raportul și capturile. Cifrele testelor sunt ale lui Code.
2. Hotărârile 1–4 din raport rămân cum sunt construite: prețul de vânzare în dreapta clientului, la Vânzări; „+ Încasare” la Administratorul firmei comenzii; rezumatul întreg și adresa sus, în comanda deschisă; tasta Enter nu notează.
3. „T8 T8 perete” din fișa șoferului și din documente vine de la server: rămâne pentru următoarea lucrare pe server, odată cu BUG-43 și BUG-45. Nu ține nimic în loc.
4. Versiunea pleacă pe server imediat, la cererea lui Ionuț, fără să aștepte C1 și C2. Oprirea se trece ca anunțată la C1.

## Istoric

- v1.0 — 27.12.2026: M23, M24, M25 și greșelile de afișare. M23 e aprobat de Ionuț pe simulare (27.12, 11:39), cu numele agentului scos.
- v1.1 — 27.12.2026: S37 primită; versiunea pe server; „T8 T8 perete” din documente, la următoarea lucrare pe server.
