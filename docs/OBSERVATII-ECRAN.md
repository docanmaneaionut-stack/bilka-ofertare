# Observații de ecran — pentru S18 (finisajul vizual)

Versiunea 1.12 · 23 decembrie 2026 (se adaugă V17 — mesajul despre restul de rotunjire scrie cifrele cu punct) · v1.11 · 23 decembrie 2026 (se adaugă V16 — pe telefon, rândul de sus al ofertei oprite iese din ecran; varianta scrisă scurt) · v1.10 · 23 decembrie 2026 (se adaugă V15 — butonul „+ Adaugă accesorii speciale pentru învelitoarea secundară …” iese din ecran pe telefon) · v1.9 · 22 decembrie 2026 (se adaugă V14 — bara ofertei pe telefon) · v1.8 · 16 decembrie 2026 (V13 hotărâtă) · v1.7 · 26 noiembrie 2026 · Scris de Claude (chat) din observațiile lui Ionuț și ale testerilor. Se completează pe măsură ce apar, pe ecrane; înainte de S18, Claude chat face simulări grafice pentru punctele mai mari, Ionuț le alege, iar planul S18 pornește de la lista finală. **Nimic de funcționalitate aici** — acelea sunt în `CERERI-BUG-S25.md`.

Legendă priorități: **A** deranjează la fiecare folosire · **B** vizibil, de făcut în S18 · **C** gust, dacă încape.

## Tot softul — stilul general (de făcut o singură dată, în S18)
| Nr | Observația (în cuvintele lui Ionuț) | Prioritate | Simulare / decizie |
|---|---|---|---|
| V2 | (10.11) „grafica să fie mai compactă pentru tot softul, distanțele între rânduri să fie mai mici” | A | `design/simulari/S25-simulare-invelitoare.pdf`, pag. 3: rând de produs 28 px, căsuță 24 px, 2–4 px între rânduri; blocul învelitorii se face deja așa în S25 (BUG-7) — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V3 | (10.11) „liniile care definesc categoriile etc. să nu mai fie, să fie definite cumva din culoare (o nuanță de alb mai închis sau ceva de genul ăsta)” | A | pag. 3: categoria = bandă de alb mai închis (#EEF0F3) cu numele ei; produsele pe alb curat; fără linii orizontale, fără contururi de bloc — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V4 | (10.11) „în loc de butonul de X să apară un coș mic” | A | pag. 3–4: coș mic, gri, roșu la mouse; partea de comportament (ștergere doar cu clic, Tab sare peste el) e BUG-11 în S25 — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V7 | (10.11, după S25) „extinzi structura pe tot softul, ca să fie peste tot mai compact” | A | `design/simulari/S18-simulare-stil-compact.pdf` pag. 1 (ghidul: rând 28 px în editor, 30 px în liste, căsuță 24 px, 2 px între rânduri, 6 px între categorii, 10 px între zone) și pag. 2–4 (editor, liste, zona tehnică, telefon); variabilele CSS din S25 — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V8 | (10.11) „titlurile (capurile de tabel, denumirea zonelor etc.) încadrate pe un fundal alb murdar, gri, din care să fie vizibile” | A | pag. 1: bandă de zonă #E3E6EA (titluri de zonă, bold, majuscule mici), bandă de categorie / cap de tabel #EDEFF2 — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V9 | (10.11) „eliminăm toate liniile negre stil tabel” | A | pag. 1 (înainte / după) și pag. 3: fără linii; rândurile despărțite de 2 px și, pe listele lungi, de zebra #FAFBFC; doar căsuțele păstrează contur subțire — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V10 | (10.11) „butoanele să fie text pe un fundal gri sau antracit și să se coloreze ca butonul cu coșul când ești cu mouse-ul pe el” | A | pag. 1: principal antracit #2F3640 → albastru #2563EB la mouse; secundar gri #E4E7EB → gri închis; ștergere → roșu #DC2626 la mouse; dezactivat gri deschis cu motivul alături; „+ Adaugă” contur punctat → albastru la mouse — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V11 | (10.11) „compactezi și zonele dintre categorii, cât mai puțin spațiu gol, dar să rămână clare și vizibile zonele” | A | pag. 2: 6 px între categorii, 10 px între zone, cardul cu margine de 10 px; zonele se disting prin cele două tonuri de bandă — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |

## Lista de oferte
| Nr | Observația (în cuvintele lui Ionuț) | Prioritate | Simulare / decizie |
|---|---|---|---|
| — | | | |

## Pagina ofertei — antet, client, prețuri
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| V12 | (25.11) „să grupăm zonele din partea de ofertă: date generale (client, recomandare, montator, locație — tot ce nu e produs sau preț), produse, preț… e enervant să tot derulezi pagina; fie mai multe «sheet-uri», fie un cap de tabel pe care apeși și te duce la zonă” | A | `design/simulari/S29-simulare-navigare-oferta.pdf` (3 pagini): A = bandă de salt pe o singură pagină; B = trei file — Date generale · Produse · Prețuri și documente — cu bandă fixă de context, bară de rubrici în Produse și rubricile goale strânse (recomandarea lui Claude chat). **Decizia lui Ionuț (25.11): varianta B**, cu statusurile pe rândul lor, între rândul ofertei și file, și categoriile strânse / deschise cu clic pe bandă — simularea `S29-simulare-navigare-oferta-v2.pdf`; se construiește în S29 (M12, `MODIFICARI-S29.md`). **Precizarea lui Ionuț (25.11, după v2):** rubricile rămân **toate deschise, cu lista lor întreagă, ca până acum**; se strâng doar la clic pe bandă — simularea de referință devine `S29-simulare-navigare-oferta-v3.pdf` |
| V13 | (26.11, văzut de Claude chat pe capturile S29) În fila Date generale stau acum alături două câmpuri cu același nume: „Adresa lucrării *” în caseta Client (adresa din fișa clientului) și „Adresa lucrării” + „Localitatea lucrării” în Antet (ale ofertei). | B | **Hotărât de Ionuț pe capturi (16.12.2026): fila Date generale rămâne pe trei casete** — Client (cu „Adresa clientului”) · Lucrarea (localitatea, adresa și locația lucrării) · Antet; capturile `S30-capturi/d-01` și `d-09` — **făcut S30** (11.12.2026, commit „S30: locația lucrării pe ofertă și fila Date generale pe trei casete (M13)”) |
| V17 | (23.12, văzut de Claude chat pe capturile S33 `e-01` și `e-09`) În fila „Prețuri și documente”, mesajul despre restul de rotunjire scrie cifrele cu punct: „Totalul fără TVA al documentului (2359.02 EUR) diferă cu -0.07 EUR de țintă…”. Pe ecran ar trebui „2.359,02 EUR” și „−0,07 EUR”, ca peste tot. Exista dinainte de S33; textul vine din motor (`mot/prezentare.ts`, înghețat). | C | de hotărât cum: doar felul în care e arătat pe ecran, fără să se atingă motorul — sau printr-o MODIFICARE a motorului, cu etalonul întâi. Mic, fără simulare; nu acum. |

## Editorul — zona produselor
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| V1 | (28.10) „ecranul de produse să fie mai comprimat, acum e foarte diluat și lung" — parțial făcut la S15 (rânduri dense); de revăzut la S18 cu Ionuț | B | **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V5 | (10.11, Claude chat, din capturile S25 `verificari/S25-capturi/`) la blocul învelitorii coloana de selecție e lată (~430 px) iar căsuțele de poziții sunt înguste și departe una de alta; proporțiile din simularea v2: selecția ~340 px, căsuțele de lungime / bucăți mai late, coloanele de poziții apropiate | B | de potrivit cu stilul compact general — **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |
| V6 | (10.11, Claude chat) „Lățime totală 1,2 m” → „1,20 m” (două zecimale la lățime; suprafața rămâne la 3 zecimale, FISA 3.2) | C | **făcut S18** (10.11.2026, commit „S18: finisaj vizual — stilul compact pe tot softul”) |

## Comenzi, vânzări, paleți
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| — | | | |

## Documente (PDF)
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| — | | | |

## Zona tehnică
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| — | | | |

## Telefon
| Nr | Observația | Prioritate | Simulare / decizie |
|---|---|---|---|
| V14 | (22.12, găsit de Code la S31, oprirea 4) Pe telefon (390 px), bara fixă de sus a paginii ofertei (de la M12, S29) iese cu 4 px din lățimea ecranului: pagina se poate trage puțin în lateral. | B | de corectat la începutul S32 (`MODIFICARI-S32.md`); mic, fără simulare — **făcut S32, oprirea 1** (22.12.2026, commit „S32, oprirea 1: ce se încasează la livrare se hotărăște din lista metodelor (M22), bara ofertei pe telefon (V14)”): bara ține exact cât ecranul; captura `S32-capturi/a-07` |
| V15 | (23.12, găsit de Code la S33, oprirea 1) Pe telefon (390 px), în fila Produse, la ofertele cu învelitoare secundară, butonul „+ Adaugă accesorii speciale pentru învelitoarea secundară …” e mai lat decât ecranul cu 28 px: pagina se poate trage în lateral. Exista dinainte de S33. | B | de corectat la începutul opririi 2 a S33 (`MODIFICARI-S33.md`, „Decizii la planul S33”, punctul 7); mic, fără simulare — **făcut S33, înaintea opririi 2** (23.12.2026, commit „S33, înaintea opririi 2: rândul fără culoare spune a cui e (precizarea la M21 a), formularele propun data după ora României (BUG-37), butoanele lungi din fila Produse încap pe telefon (V15)”): pe telefon textul butonului se rupe pe două rânduri; reparat la fel și butonul „+ Adaugă accesorii pentru învelitoarea secundară (…)” din „Accesorii standard”, care ieșea și mai mult (până la 458 px); pagina ține exact cât ecranul; captura `S33-capturi/a-09` |
| V16 | (23.12, găsit de Code la S33, oprirea 2 — captura `S33-capturi/b-03`) Pe telefon (390 px), la o ofertă **oprită**, mențiunea roșie din rândul de sus („accesorii pe altă cheie”) îl face mai lat decât ecranul: „Salvează” e tăiat, iar numărul ofertei nu mai are loc (425 px dinainte de S33; 438 px pe o variantă, cu rândul diferenței). Tot pe telefon, la variante, „· varianta 2” de lângă număr e tăiat (`b-01`). | B | de corectat la începutul opririi 3 a S33 (`MODIFICARI-S33.md`, „Decizii la planul S33”, punctul 8): pe telefon, în rândul de sus rămâne doar semnul roșu, pe butonul de total — numele opririi se citește în lista deschisă din total (rândul roșu) și pe fila „Produse”; varianta se scrie scurt lângă număr („· v2”). Pe desktop nu se schimbă nimic. Mic, fără simulare — **făcut S33, înaintea opririi 3** (23.12.2026, commit „S33, înaintea opririi 3: pe telefon rândul de sus al ofertei oprite ține cât ecranul (V16), filtrele „Luna aceasta / Anul acesta” după ora României (BUG-38)”): pe telefon, la oferta oprită, în rândul de sus rămâne doar semnul roșu „●” pe butonul de total (mențiunea roșie cu numele opririi nu mai stă acolo; numele se citește pe rândul roșu al listei deschise din total și în fila „Produse”, care își păstrează punctul roșu); varianta se scrie scurt lângă număr („· v3”). Ca numărul și varianta să încapă întregi, spațiul dintre cele două jumătăți ale rândului s-a strâns (12 → 6 px), iar numărul unei variante e scris cu un punct mai mic. Măsurat la 390 px, în toate cele trei file: pagina ține exact cât ecranul, „Salvează” e întreg, „ZEG-0012 · v3” se vede tot. Pe desktop nimic schimbat (verificat: mențiunea roșie și „· varianta 3” sunt la locul lor). **De știut:** la un total de cinci cifre cu semnul galben lângă el, varianta mai pierde un pixel; de la șase cifre în sus (peste 100.000 lei) numărul variantei începe să fie tăiat — rândul nu mai iese însă din ecran. Captura `S33-capturi/b-09` |
