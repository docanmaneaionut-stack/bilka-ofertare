# S36, oprirea 0 — repetiția cu datele reale, la birou

25 decembrie 2026 · Scris de Claude Code, după `docs/FISA-SERVER.md` v1.9, capitolul 10, punctul 50 a. **Raportul poartă doar numărători, sume (ca „la fel” / „diferă”) și nume de tabele și de coloane.** Niciun nume de firmă, de client sau de om, niciun telefon, nicio sumă de bani, niciun rând din date nu apare aici, nu a apărut în sesiune și nu e în git.

## Pe scurt

- **Restaurarea exportului lui Ionuț reușește**: 46 de tabele, 14.560 de rânduri și 182 de fișiere, în 3 secunde, fără nicio avertizare. Numărătorile bazei restaurate sunt cele ale exportului, la toate tabelele; fișierele sunt aceleași, cu aceleași sume; fiecare fișier numit în bază (153) e găsit pe disc. **Nimic nu se pierde pe drum.**
- **Verificarea strictă însă NU trece, așa cum e scrisă azi**: 42 de tabele din 46 sunt la fel până la ultimul caracter; 4 diferă. Toate cele patru diferențe sunt lămurite (mai jos) și **niciuna nu e o pierdere de date** — dar fiecare ar opri mutarea în ziua ei, deci fiecare are nevoie de o hotărâre a lui Claude chat:
  1. **`jurnal_intrare`, 2 rânduri în plus la birou** — sunt rândurile de jurnal ale exporturilor înseși („cine a descărcat tot și când”), scrise de soft *după* ce exportul a citit datele. Un export nu își poate cuprinde propriul rând. **Așa cum sunt scrise scripturile azi, `trimite-exportul.sh` ar refuza orice export făcut din ecran** („exportul nu mai e la zi”).
  2. **`oferta.updatedAt` (1 rând) și `utilizator.updatedAt` (2 rânduri)** — „data ultimei modificări” e schimbată de restaurarea însăși, la rândurile cu legătură către alt rând din același tabel. Restul conținutului acelor rânduri e același.
  3. **`comanda.clientLocalitate`, 1 rând** — „gol” la birou, „necompletat” după restaurare (îngăduința de la punctul 49.5).
- De la export încoace **nu s-a schimbat nimic în datele de la birou**, în afara celor două rânduri de jurnal ale exporturilor.
- **Propuneri de import neconfirmate: 0** (din 3 propuneri: 2 confirmate, 1 anulată).
- La sfârșit schema și folderul repetiției au fost șterse (verificat). Baza de lucru a fost doar citită; instanța de lucru a răspuns la `/api/sanatate` înainte și după.
- **Nu am îndreptat nimic** — nici în date, nici în regula verificării. Ce propun e la capitolul 7.

## 1. Cum s-a făcut

- Exportul: fișierul numit de Ionuț, copiat de Code în folderul de copii, în `mutare` (originalul din Descărcări, neatins; în Descărcări nu s-a atins altceva). Mărime: 148.819.975 octeți.
- Comanda, din `server/`: `node scripts/mutare/proba-de-restaurare.mjs --export <exportul> --nume reale --baza-de-lucru --rezultat <fișier în afara depozitului>`.
- Ce face, în ordine: citește forma exportului → scoate **dovada bazei de lucru** și a folderului ei de date, într-o tranzacție „doar citire” (PostgreSQL refuză orice scriere în ea) → face schema `test_mutare_reale` în baza de la birou și aplică cele 33 de migrări → restaurează exportul în ea cu `npm run restore` (același program care va rula pe server), cu fișierele într-un folder al ei din `server/data-test` → scoate dovada schemei restaurate → le compară → **șterge schema și folderul**.
- Ce e „dovada”: pentru fiecare tabel numărul de rânduri și suma de control a conținutului, pe tabel, pe coloană și pe rând, calculate de PostgreSQL; lista migrărilor cu sumele lor; contoarele seriilor; lista fișierelor cu mărimea și suma fiecăruia; fiecare fișier numit în bază, căutat pe disc cum îl caută softul. Nu poartă niciun conținut.
- Rulată de două ori (între ele am învățat motorul să citească și clipa rândurilor de jurnal): **același rezultat** de fiecare dată. Fișierul cu rezultatul și jurnalul rulării sunt în afara depozitului și nu intră în git.

## 2. Exportul

Export **complet**, formatul 2, softul 1.0.0, făcut pe 24.12.2026 la 16:28 (ora României), cu parolele conturilor (ca fiecare să intre cu parola lui), date reale (măcar o firmă fără semnul de probă).

| Tabel | Rânduri | Tabel | Rânduri | Tabel | Rânduri |
|---|---:|---|---:|---|---:|
| firma | 2 | client | 56 | oferta_document | 149 |
| utilizator | 6 | curs_valutar | 36 | comanda | 51 |
| utilizator_firma | 0 | contor_serie | 5 | comanda_istoric | 184 |
| compartiment | 1 | montator | 7 | comanda_observatie | 0 |
| categorie_oferta | 9 | oferta | 87 | comanda_atasament | 1 |
| grup | 27 | oferta_invelitoare | 82 | comanda_incasare | 36 |
| familie | 279 | oferta_linie | 900 | comanda_retur | 0 |
| produs | 3.425 | oferta_pozitie | 346 | comanda_retur_linie | 0 |
| lista_pret | 1 | oferta_sipca | 2 | comanda_aviz | 4 |
| pret_lista_produs | 3.425 | oferta_tronson | 2 | comanda_aviz_linie | 93 |
| varianta_profil | 13 | oferta_zona_b | 1 | comanda_ajustare_pret | 3 |
| culoare_finisaj_grosime | 118 | oferta_rand_gol | 0 | import_propunere | 3 |
| garantie_finisaj_grosime | 22 | oferta_istoric | 397 | jurnal_intrare | 4.263 |
| lista_implicita_oferta | 87 | oferta_atasament | 0 | jurnal_autentificare | 156 |
| treapta_desfasurata | 25 | oferta_notita | 1 | | |
| optiune_lista | 27 | corespondenta_formular_bilka | 228 | **Total** | **14.560** |

Fișiere: **182**, 175.426.484 octeți — PDF-urile ofertelor 149 (166.300.836 octeți), fișierele de import 29 (1.565.447), șabloanele formularului Bilka 2 (4.992.952), atașamente de comandă 1 (2.495.286), sigle 1 (71.963).

## 3. Compararea: baza de lucru față de exportul restaurat

Amândouă pe același PostgreSQL (17.11, UTF8, ordonarea de la birou), deci aici se compară doar **drumul export → restaurare**; Windows față de Linux se compară la repetiția de pe server (oprirea 1).

| Ce | Rezultat |
|---|---|
| Tabele comparate | 46; **42 la fel** (rânduri și sume), **4 diferă** |
| Rânduri | baza de lucru 14.562 · exportul și schema restaurată 14.560 |
| Numărătorile exportului față de cele restaurate | aceleași, la toate tabelele |
| Migrările | 33 și 33 — aceleași nume, aceleași sume |
| Contoarele seriilor | 5 serii — ultimul număr dat e același la toate |
| Fișierele: exportul față de folderul restaurat | 182 și 182, aceiași octeți, aceleași sume |
| Fișierele: folderul de date de la birou față de export | aceleași fișiere; fișiere de lucru sărite de export: 0 |
| Avertizări la restaurare | 0 |

### Cele patru tabele care diferă

| Tabel | Rânduri (birou / restaurat) | Doar la birou | Doar la restaurat | Cu alt conținut | Coloana | Schimbate la birou după export |
|---|---|---:|---:|---:|---|---:|
| `jurnal_intrare` | 4.265 / 4.263 | **2** | 0 | 0 | — | 2 (scrise după export) |
| `oferta` | 87 / 87 | 0 | 0 | **1** | `updatedAt` | 0 |
| `utilizator` | 6 / 6 | 0 | 0 | **2** | `updatedAt` | 0 |
| `comanda` | 51 / 51 | 0 | 0 | **1** | `clientLocalitate` — „gol” devenit „necompletat”: 1 | 0 |

**De ce, pe fiecare:**

1. **`jurnal_intrare` — rândurile exporturilor înseși.** Softul scrie în jurnal „cine a descărcat tot”, imediat *după* ce exportul și-a citit datele (`server/src/modules/adm/routes.ts`). Am numărat, doar citind: din rândurile de jurnal scrise la birou după clipa exportului (2), **amândouă sunt rânduri „descarcă tot”** — deci s-a descărcat de două ori, iar altceva nu s-a scris. Urmarea: baza de la birou va avea *întotdeauna* măcar un rând de jurnal în plus față de exportul făcut din ea.
2. **`updatedAt` la `oferta` și `utilizator` — restaurarea își pune singură data.** Restaurarea scrie întâi toate rândurile, apoi leagă între ele rândurile aceluiași tabel: omul de administratorul lui; oferta de oferta din care e făcută (completare, preluare de prețuri, variantă). A doua scriere e o modificare, iar softul pune la orice modificare „data ultimei modificări” = clipa de acum (`server/src/modules/adm/restaurare.ts`). Sunt atinse exact rândurile cu o asemenea legătură: 2 oameni cu administrator, 1 ofertă legată de alta. Celelalte coloane ale lor sunt la fel (suma pe coloane diferă doar la `updatedAt`).
3. **`comanda.clientLocalitate` — „gol” / „necompletat”.** Un text gol dintr-o coloană care poate rămâne necompletată iese din export ca celulă goală și se întoarce ca „necompletat”. Un singur rând, o singură coloană. În ecran, amândouă înseamnă „fără localitate”.

## 4. Ce nu trece prin export (cu bună știință)

| Ce | La birou | Restaurat | De ce |
|---|---:|---:|---|
| `session` (sesiunile de intrare) | 2.100 rânduri | 0 | După mutare fiecare intră din nou, cu parola lui. |
| `_prisma_migrations` | 33 | 33 | Evidența o scrie fiecare instalare pentru ea; se compară ca listă. |
| coloana `import_propunere.randuri` | 3 rânduri | — | Rândurile brute ale propunerilor nu se exportă; o propunere restaurată nu se mai poate confirma. |

**Propunerile de import (punctul 50 d):** 3 — CONFIRMATA 2, ANULATA 1, **PROPUSA (neconfirmate) 0**. Nu se pierde nicio propunere în lucru.

## 5. Fișierele numite în bază (regula BUG-41)

Aceleași cifre la baza de lucru și la schema restaurată:

| Coloana | Numite | Găsite | Negăsite | Scrise ca pe Windows („\”) | Scrise ca pe Linux („/”) |
|---|---:|---:|---:|---:|---:|
| `oferta_document.fisier` | 149 | 149 | 0 | 149 | 0 |
| `comanda_atasament.fisier` | 1 | 1 | 0 | 1 | 0 |
| `firma.logo` | 1 | 1 | 0 | 0 | 1 |
| `firma.sablonBilka` | 2 | 2 | 0 | 0 | 2 |
| **Total** | **153** | **153** | **0** | 150 | 3 |

- Niciun fișier numit în bază nu lipsește de pe disc și niciunul nu iese din folderul de date.
- **150 de locuri sunt scrise ca pe Windows** — exact cazul BUG-41: pe server (Linux) softul le găsește doar cu îndreptarea din `8d7dd74`. Se vede la repetiția de pe server.
- Pe disc, nenumite de vreo coloană dintre cele de mai sus: cele 29 de fișiere de import (propunerile le țin într-o listă, nu într-o coloană de loc). Sunt în export și se restaurează la fel.

## 6. Cât a ținut și ce a rămas

| Pas | Secunde |
|---|---:|
| Dovada bazei de lucru și a folderului de date (doar citire) | 4 |
| Schema repetiției și cele 33 de migrări | 2 |
| **Restaurarea** (14.560 rânduri, 182 fișiere) | **3** |
| Dovada schemei restaurate | 3 |
| Totul, cu ștergerea de la sfârșit | 15 |

- **Curățenia:** schema `test_mutare_reale` — ștearsă (nu mai există în bază); folderul repetiției din `server/data-test` — șters. Verificat de motor și încă o dată după.
- **Baza de lucru:** doar citită (tranzacții „doar citire”); nimic scris, niciun cont, nicio parolă, niciun rând șters din sesiuni. Folderul ei de date: doar citit.
- **Instanța de lucru (4000):** `/api/sanatate` → 200 înainte și după; nu a fost oprită sau repornită.
- **Copia exportului** rămâne în folderul de copii, în `mutare` (punctul 49.4: până la prima copie trasă a datelor reale).
- Nimic nu a plecat de pe calculator: nicio legătură la server, nimic în git în afara acestui raport.

## 7. De hotărât (Claude chat) — nimic din acestea nu e făcut

Punctul 49.5 spune că în ziua mutării orice altă diferență decât „gol / necompletat” oprește mutarea, iar îngăduința o dă Claude chat pe acest raport. Repetiția arată că, așa cum sunt azi, **scripturile ar opri mutarea de fiecare dată**, din cauzele 1 și 2. Propuneri:

**a. Rândurile de jurnal ale exportului însuși** (`jurnal_intrare`). Fără o regulă, `trimite-exportul.sh` refuză orice export făcut din ecran, iar compararea birou ↔ server diferă mereu la acest tabel. Variante:
   - **(propusă)** dovada de la birou lasă deoparte, **numit și numărat**, rândurile de jurnal ale exporturilor (`entitate = „Export”`) scrise la sau după clipa exportului trimis; orice alt rând scris după export oprește mutarea, ca până acum. E în scripturile mutării (în afara zonei înghețate), cu test.
   - sau: softul nu mai scrie rândul de jurnal la export — schimbă softul și pierde urma „cine a descărcat tot”; nu o propun.

**b. `updatedAt` schimbat de restaurare** (`oferta`, `utilizator`). Variante:
   - **(propusă)** restaurarea păstrează „data ultimei modificări” din export și la a doua scriere — o îndreptare mică în `server/src/modules/adm/restaurare.ts`, cu testul întâi; după ea aceste tabele ies la fel până la ultimul caracter, iar oamenii văd pe server aceeași dată a ultimei modificări ca la birou. E o schimbare a softului (modulul ADM), deci cere o cerere scrisă (BUG / MODIFICARE).
   - sau: îngăduință numită — coloana `updatedAt`, doar la aceste două tabele, doar la rândurile cu legătură către alt rând din același tabel. Mutarea trece, dar 3 rânduri rămân pe server cu data mutării în loc de data lor.

**c. „Gol” / „necompletat”** (`comanda.clientLocalitate`, 1 rând): îngăduința de la punctul 49.5 — `--ingaduie-gol-necompletat`. În ziua mutării numărul poate fi altul (se lucrează până atunci); scriptul numește de fiecare dată tabelul, coloana și numărul de rânduri.

**d. De știut pentru ziua mutării:** exportul trebuie făcut cu nimeni lucrând în soft și **o singură dată** (sau, dacă se reface, se trimite ultimul); cele 2.100 de sesiuni nu se mută (toți intră din nou).

## 8. A doua oară, după completări (25 decembrie 2026, punctul 53.5)

Făcută din nou, la birou, **cu aceeași comandă care va rula în ziua mutării** (53.4), oprită înaintea serverului:

`instalare/de-la-birou/trimite-exportul.sh <export-2026-12-24.zip> --doar-proba --ingaduie-gol-necompletat comanda.clientLocalitate`

Softul la commitul `44a374e` (BUG-42, BUG-44 și completările de la punctele 53 și 54). Același export al lui Ionuț din 24.12.2026, din folderul mutării. Baza de lucru a fost **doar citită, o singură dată** (dovada); exportul a fost restaurat într-o schemă de test făcută pentru asta (`test_mutare_birou`), ștearsă la sfârșit împreună cu folderul ei. Serverul nu a fost întrebat și nu a primit nimic. Totul a ținut **17 secunde** (restaurarea: 3 secunde, 0 avertizări). Ieșirea întreagă a comenzii a rămas pe calculator, în folderul mutării (în afara depozitului); aici sunt doar numărători, nume de tabele și de coloane.

| Ce era așteptat (53.5) | Ce a ieșit |
|---|---|
| Rândurile de jurnal ale exporturilor — lăsate deoparte, numite și numărate | **Da: 2 rânduri** din `jurnal_intrare` (entitatea „Export”, scrise la sau după clipa exportului, 24.12.2026 14:28:43 UTC) — în afara numărătorilor și a sumelor. Cu ele lăsate deoparte, exportul și baza au **aceleași numărători la toate cele 46 de tabele** (14.560 de rânduri) și aceleași 182 de fișiere. |
| Singura diferență de conținut: `comanda.clientLocalitate`, îngăduită | **Da: 1 rând**, „gol” devenit „necompletat”, în coloana `clientLocalitate` — îngăduită anume, pe coloana numită. |
| `updatedAt` la `oferta` și `utilizator` (BUG-42) | **Nu mai diferă**: cele două tabele ies la fel până la ultimul caracter. |
| Restul, întocmai | **Da**: 44 de tabele din 46 la fel până la ultimul caracter; migrările aceleași (33); contoarele celor 5 serii aceleași; fișierele aceleași, cu aceleași sume; toate cele 153 de fișiere numite în bază, găsite (150 scrise ca pe Windows, 3 ca pe Linux); propuneri de import neconfirmate: 0. |
| Ce s-a scris în bază după export se arată ca atare | **`curs_valutar`: 1 rând** schimbat după clipa exportului — coloana `preluatLa` (clipa la care softul a luat cursul), valoarea cursului aceeași. E urma lui BUG-44: până la îndreptare, softul își rescria singur cursul deja ținut. Scriptul o spune limpede („Softul a luat singur cursul zilei după export: fă un export nou — două minute”). |

**Rezultatul comenzii: „nu trece”** — și e răspunsul corect: exportul din 24.12 **nu mai e la zi** (rândul de curs rescris după el). Nu e o pierdere de date și nu e o diferență a restaurării; în ziua mutării se face oricum un export nou, iar BUG-44 fiind îndreptat, softul nu își mai rescrie singur cursul în zilele fără curs nou. Fără rândul de curs, proba ar fi trecut: singura altă diferență e cea îngăduită.

**Nimic nu a fost îndreptat** după această rulare (53.5: „orice altceva se raportează; nimic nu se îndreaptă fără hotărâre”) — și nu a apărut nimic în afara celor așteptate.

De știut pentru ziua mutării: sesiunile de intrare (2.100 de rânduri) nu se mută — toți intră din nou; rândurile brute ale celor 3 propuneri de import nu trec prin export (propunerile sunt toate confirmate sau anulate).
