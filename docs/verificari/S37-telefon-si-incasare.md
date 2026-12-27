# S37 — Listele și comanda deschisă pe telefon; încasarea, mai vizibilă

Raport de Claude Code · 27.12.2026 · după `docs/MODIFICARI-S37.md` v1.0. Capturile sunt făcute pe date de probă, cu nume inventate.

## Pe scurt

Tot ce cere documentul e construit: M23, M24, M25 și cele șase greșeli de afișare. **Verificat și primit de Claude chat** (v1.1). **Versiunea `dcc5a62` merge pe server din 27.12.2026, 12:23**, după push-ul făcut de Code la cererea lui Ionuț, cu copia dinaintea actualizării (172 MB) făcută și verificată. Nicio migrare. Aplicația a stat oprită sub două secunde; oprirea e trecută ca anunțată la C1.

Neatinse: serverul, baza de date, documentele, regulile și drepturile încasărilor.

## Ce se vede

| Ce | Captura |
|---|---|
| Oferte, Comenzi, Vânzări, la 430 px | `S37-telefon-si-incasare/oferte-430.png`, `comenzi-430.png`, `vanzari-430.png` |
| Aceleași, la 360 px | `oferte-360.png`, `comenzi-360.png`, `vanzari-360.png` |
| Comanda deschisă, pe telefon și pe calculator | `comanda-deschisa-430.png`, `comanda-deschisa-360.png`, `comanda-deschisa-1366.png` |
| Încasarea, pe telefon și pe calculator | `incasare-completata-390.png`, `incasare-completata-1366.png` |
| Întrebarea la o sumă peste rest | `peste-rest-390.png` |

## Verificările

| Ce | Rezultat |
|---|---|
| Suita de server · etaloanele | 988 din 988 · 14 din 14 |
| Interfața | 421 din 421, dintre care 33 noi |
| Texte tăiate, pagini ieșite, valori fără nume, butoane sub 40 px sau lipite: 240 de ecrane — 360, 390, 430, 600 și 932 px, litere obișnuite și lărgite cu 15 %, cele patru roluri | zero |
| Unealta de la 62.2, pe toate paginile | zero texte tăiate, zero pagini ieșite; 155 din 155 de meniuri întregi |
| Încasarea, cu cererile către server numărate, pe telefon și pe calculator | „+ Încasare”, „+ Notează o încasare” și „Renunță”: zero cereri; două atingeri pe „Salvează”: o singură încasare; suma peste rest întreabă |
| Pe calculator (1366 px) și pe telefonul ținut pe lat, nouă pagini față de versiunea `80700c3` | aceleași texte, în aceleași locuri, în afara casetei Încasări și a greșelilor îndreptate |
| Verificările de la punctele 60, 62 și 63, refăcute | 60 din 60, 35 din 35, 36 din 36 |

Cazurile din document sunt toate în datele de probă: nume lung, sumă de șase cifre, comandă manuală cu și fără cont, completare, retur, avans propus, recepție parțială, încasată integral, fără sume. Lista întreagă: `S37-telefon-si-incasare/verificarea.txt`.

**Nerulat:** scriptul vechi `s31d-plati.cjs` (încasările de la S31) a fost adus la zi cu noul formular, dar nu l-am rulat; ce verifică el la încasare e acoperit de verificarea nouă.

**De știut:** pe calculator, cu o comandă deschisă, coloanele tabelului se pot muta cu până la 5 px, fiindcă s-a schimbat caseta Încasări din el.

## C1 și C2

Fereastra de 48 de ore: 25.12.2026, 16:13 – 27.12.2026, 16:13. Amănuntele sunt în `S35-proba.md`.

| | Rezultat | Pragul | |
|---|---|---|---|
| C1 — aplicația, întrebată din minut în minut | 1.962 de răspunsuri bune din 2.293; celelalte 331 cad toate în opririle anunțate (repetiția și ziua mutării, cam 5 ore și 37 de minute) | nicio oprire neanunțată | **niciuna în timpul urmărit** |
| C2 — procesorul luat de vecini | media 0,24 %, maximul 1,08 %; 3 minute din 3.133 peste 1 %, niciunul peste 5 % | de regulă sub 1 %; peste 5 % în cel mult 5 % din timp | **trece** |

**De spus cinstit:** 9 ore și 37 de minute (26.12, 00:14 – 09:50) aplicația nu a fost urmărită, fiindcă s-a închis tab-ul de la birou. Serverul a fost pornit și atunci — măsurarea de pe el nu s-a întrerupt —, dar că răspundea și aplicația nu a verificat nimeni. În afara golului și a opririlor anunțate rămân cam 32 de ore și 45 de minute urmărite, fără nicio cădere. Hotărârea asupra furnizorului e a lui Claude chat și a lui Ionuț, până la 23.01.2027.

## Hotărâri luate la construcție

1. **Vânzări, rândul 2 al cardului:** totalul din dreapta clientului e prețul de vânzare. El apare și între cele patru sume, ca să rămână complete.
2. **„+ Încasare” de pe card** apare la Administratorul firmei comenzii, când e rest de încasat. Dreptul se știe din ce primește deja pagina; serverul nu s-a schimbat.
3. **Comanda deschisă, pe telefon:** sus stau rezumatul întreg și adresa lucrării, fiindcă pe card rezumatul are cel mult două rânduri. Documentele au caseta lor, după Livrare și facturare; pe calculator rămân unde erau.
4. **Tasta Enter nu notează o încasare**, nici pe calculator: se notează doar din butonul „Salvează: …”.
5. **Fișa șoferului** nu e atinsă: „T8 T8 perete” poate apărea acolo mai departe, fiindcă textul vine de la server, ca și la PDF.

## De încercat de Ionuț pe iPhone

1. Cele trei liste: se citesc ușor?
2. O comandă: atinge titlurile casetelor; „Doc. ▾” și „+ Încasare” de pe card duc unde trebuie?
3. „+ Notează o încasare”, apoi „Renunță”: nu trebuie să se noteze nimic.
4. Telefonul întors pe lat și înapoi, cu un formular început: ce e scris rămâne?
