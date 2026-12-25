# S34 — suita și etaloanele, rulate din așezarea imaginii de teste

**Data:** 24.12.2026 · **Făcută de:** Code, la completarea opririi 3 din S34 · **Cerința:** `docs/FISA-SERVER.md`, capitolul 10, punctul 35.

La S35, suita de teste și etaloanele rulează pe server dintr-o imagine care nu cuprinde tot depozitul: doar ce copiază `instalare/Dockerfile` în ținta `teste`. Un test care caută un fișier din afara acestei liste ar pica acolo fără ca softul să aibă vreo vină. Rularea de mai jos a căutat asemenea teste **înainte de server**, pe calculatorul din birou: aceeași suită, dintr-un folder care are exact așezarea imaginii.

## Rezultatul, pe scurt

| | Fișiere | Teste | Trecute | Căzute | Sărite |
|---|---|---|---|---|---|
| **Suita** (commitul `9e160bc`) | 65 | 862 | **777** | **0** | 85 |
| **Etaloanele** | 1 | 14 | **14** | **0** | 0 |

Toate fișierele de test s-au încărcat. Cele 85 de teste sărite sunt cele care verifică depozitul însuși, nu softul (mai jos). La birou, din depozit, aceeași suită rulează toate cele 862 de teste.

## Cum s-a făcut

Scriptul: `server/scripts/proba/suita-din-arhiva.mjs` (se poate rula oricând din nou: `node scripts/proba/suita-din-arhiva.mjs [commit] --rezumat <fișier.json>`, din `server/`).

1. **Arhiva unui commit** — `9e160bc` —, făcută cu aceleași foldere pe care le trimite `trimite-versiunea` pe server (lista e citită din `instalare/de-la-birou/comun.sh`, nu scrisă a doua oară) și cu sfârșiturile de rând din depozit. Despachetată într-un folder de lucru, `server/din-arhiva/`, neurmărit de git.
2. **Din arhivă rămâne doar ce copiază `Dockerfile` în ținta `teste`.** Lista e scoasă din `Dockerfile` de script (rândurile `COPY` ale țintei și ale celor din care se trage), nu scrisă de mână:

   | Ce | Unde, în imagine |
   |---|---|
   | `server/package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json` | `/aplicatie/server` |
   | `server/prisma`, `server/src`, `server/scripts`, `server/fonturi` | `/aplicatie/server/…` |
   | `docs/import`, `docs/etalon`, `docs/design/sigle`, `docs/Liste` | `/aplicatie/docs/…` |
   | `VERSIUNE` | `/aplicatie/VERSIUNE` |
   | `server/tests`, `vitest.config.ts`, `vitest.etalon.config.ts` | `/aplicatie/server` |
   | `web/src/pages/oferta/s33-alta-culoare.cazuri.json` *(adăugat acum, punctul 35)* | `/aplicatie/web/src/pages/oferta` |
   | pachetele instalate, Chrome-ul, interfața construită (`web/dist`) | luate din etapele dinainte ale imaginii |

   Cu totul, **539 de fișiere** în așezare (fără pachete și fără Chrome).
3. **Ce vine din etapele dinainte ale imaginii nu s-a putut construi ca pe server** (nu există Docker la birou), așa că e luat de la birou: pachetele deja instalate în `server/node_modules` (aceleași versiuni, din același `package-lock.json`; găsite din folderul părinte, fără nicio instalare și fără nicio legătură făcută), Chrome-ul adus deja de puppeteer, iar interfața e construită atunci, din `web/` (scriptul refuză dacă `web/`, `server/prisma` sau fișierele de pachete diferă de commitul rulat). Programul compilat (`dist`) e făcut în folderul de lucru, ca în imagine.
4. **Mediul e cel al serviciului `teste` din compunere** (citit din `compose.yml`): doar `TZ`, `DATABASE_URL_TEST` și `SESSION_SECRET`. Setările din `server/.env` de la birou sunt scoase din mediu; adresa bazei de test e singura luată de acolo. `git` e scos din cale — în imagine nu există.
5. Suita, apoi etaloanele, **pe baza de test** (schema `test`), cu rezultatul scris de vitest ca JSON. Baza de lucru nu a fost atinsă.
6. Folderul de lucru e șters la sfârșit. În afara lui nu s-a instalat și nu s-a scris nimic (afară de rezumatul rulării, în folderul temporar al sesiunii).

## Ce se sare și de ce

| Fișierul | Câte | De ce |
|---|---|---|
| `tests/adm-s34e.test.ts` | 83 (tot fișierul) | Verifică fișierele din `instalare/` — imaginea, compunerea, scripturile. Sunt ale depozitului; în imagine nu ajung. Fișierul se sare întreg când nu e rulat din depozit. |
| `tests/adm-s34a.test.ts` | 2 | „secretul din `.env.example` e chiar cel pe care îl refuzăm” și „`.gitattributes` are reguli doar pentru `VERSIUNE` și pentru `instalare/`”. Amândouă citesc fișiere ale depozitului, pe care imaginea nu le cuprinde. Se sar doar când nu există depozitul (`.git`); celelalte teste din fișier rulează. |

Regula după care se sar e aceeași în amândouă fișierele: lipsa folderului `.git` de la rădăcină. La birou, din depozit, niciun test nu se sare.

## Ce a picat

**Nimic**, la rularea pe `9e160bc`.

**Prima rulare**, pe commitul dinaintea îndreptărilor (`74f3e0c`), a arătat exact ce cerea punctul 35 să fie găsit — de aceea o trec aici:

| Ce a picat | De ce | Ce s-a făcut |
|---|---|---|
| `adm-s34a` — „secretul din `.env.example`…” | `server/.env.example` nu e în imagine | test al depozitului: se sare în afara lui |
| `adm-s34a` — „`.gitattributes` are reguli…” | `.gitattributes` nu e în imagine | la fel |
| `ofe-s33a` — fișierul întreg nu se încărca (31 de teste) | cere `web/src/pages/oferta/s33-alta-culoare.cazuri.json`, care nu era în imagine | fișierul de cazuri e copiat în ținta `teste` a imaginii; un test nou (`adm-s34e`) cere ca el să fie acolo |
| `adm-s34c` — „folderul de date trebuie să aibă și el «test» în nume” | **vina rulării mele, nu a softului**: folderul de lucru era atunci în `server/data-test/`, deci avea „test” în cale, iar regula caută „test” oriunde în cale | folderul de lucru mutat în `server/din-arhiva/` |

Altceva nu a picat nici atunci: 745 de teste trecute din 810 numărate (62 sărite — `adm-s34e`, câte avea atunci), etaloanele 14 / 14.

## Ce am văzut în trecere

- **Testul versiunii** din `adm-s34a` trece și fără `git` și fără depozit: versiunea e citită din fișierul `VERSIUNE` al arhivei, cum va fi pe server.
- **Regula „test” din numele folderului de date** (`motiveDeRefuz`, modul de producție) caută „test” în toată calea, nu doar în numele folderului. Pe server calea e `/date`, deci nu încurcă; o spun fiindcă regula e mai largă decât sună. Neschimbat.
- **`server/.env.example`** l-am tratat ca fișier al depozitului (testul se sare), nu l-am copiat în imagine: un fișier de setări, fie și de exemplu, nu are ce căuta acolo.

## Ce nu poate dovedi această rulare

E făcută pe Windows, cu pachetele, Chrome-ul și PostgreSQL-ul de la birou. Dovedește că **niciun test nu mai cere un fișier din afara imaginii** și că suita nu se sprijină pe `git` sau pe setările din `.env`. Nu dovedește nimic despre Linux: nume de fișiere cu litere mari și mici, ordonarea bazei, căile, Chrome-ul de acolo, motoarele Prisma, construirea imaginii însăși. Acestea rămân pentru rularea de pe server (S35, oprirea 2), unde se așteaptă **aceleași cifre**: 862 de teste, 85 sărite, 14 etaloane. Orice altă cădere de acolo ține de Linux și se explică una câte una.

## Rulată din nou — a doua completare (25.12.2026, commitul `168196f`)

Cerută de `docs/FISA-SERVER.md` v1.8, capitolul 10, punctul 44: aceeași rulare, pe commitul celei de-a doua completări. 547 de fișiere în așezarea imaginii de teste.

| | Fișiere | Teste | Trecute | Căzute | Sărite |
|---|---|---|---|---|---|
| **Suita** (commitul `168196f`) | 66 | 893 | **783** | **0** | 110 |
| **Etaloanele** | 1 | 14 | **14** | **0** | 0 |

Față de rularea pe `9e160bc`: un fișier de test în plus (`tests/adm-s34f.test.ts`, 31 de teste). Ce se sare:

| Fișierul | Câte | De ce |
|---|---|---|
| `tests/adm-s34e.test.ts` | 83 (tot fișierul) | ca mai sus |
| `tests/adm-s34a.test.ts` | 2 | ca mai sus |
| `tests/adm-s34f.test.ts` | 25 | Testele care rulează scripturile din `instalare/` (operațiile, versiunea care n-a pornit, copia dinaintea primei instalări, `memory.peak`, `stare`, uneltele de la birou): sunt ale depozitului, în imagine nu ajung. Se sar după aceeași regulă — lipsa folderului `.git`. |

Cele **6 teste din `adm-s34f` care rulează și în imagine** sunt ale uneltelor care merg pe server din imaginea aplicației — listele ordonate (`scripts/proba/liste-ordonate.mjs`) și PDF-urile pe perechi (`scripts/proba/pdf-perechi.mjs`): au trecut, deci scripturile sunt în imagine și își găsesc tot ce le trebuie.

La birou, din depozit, aceeași suită rulează toate cele 893 de teste: **66 de fișiere, 893 trecute, 0 căzute**; etaloanele 14 / 14.

## Rulată din nou — S36, oprirea 0 (25.12.2026, commitul `f28d120`)

Aceeași comandă, pe commitul care poartă BUG-39, BUG-41 și scripturile mutării — versiunea care va fi trimisă pe server la S35 (`docs/FISA-SERVER.md` v1.9, capitolul 10, punctul 51).

| | Fișiere | Teste | Trecute | Căzute | Sărite |
|---|---:|---:|---:|---:|---:|
| **Suita** (commitul `f28d120`) | 69 | 952 | **820** | **0** | 132 |
| **Etaloanele** | 1 | 14 | **14** | **0** | 0 |

Față de rularea pe `168196f`: trei fișiere de test în plus — `tests/ofe-s36a.test.ts` (BUG-39, 8 teste), `tests/ofe-s36b.test.ts` (BUG-41, 8 teste) și `tests/adm-s36a.test.ts` (scripturile mutării, 43 de teste). Ce se sare:

| Fișierul | Câte | De ce |
|---|---|---|
| `tests/adm-s34e.test.ts` | 83 (tot fișierul) | ca mai sus |
| `tests/adm-s34a.test.ts` | 2 | ca mai sus |
| `tests/adm-s34f.test.ts` | 25 | ca mai sus |
| `tests/adm-s36a.test.ts` | 22 | Testele care rulează scripturile din `instalare/` (o singură operație odată, ordonarea ca setare, `muta-datele`, `trimite-exportul`, regula `origin/main`, înghețarea, întoarcerea): sunt ale depozitului, în imagine nu ajung. Aceeași regulă — lipsa folderului `.git`. |

Cele **21 de teste din `adm-s36a` care rulează și în imagine** sunt ale scripturilor care merg pe server din imaginea aplicației — dovada (`scripts/mutare/dovada.mjs`), forma exportului, exportul de probă și motorul restaurării de probă: au trecut, deci scripturile sunt în imagine și își găsesc tot ce le trebuie. Testele lui BUG-39 și BUG-41 rulează toate.

La birou, din depozit, aceeași suită rulează toate cele 952 de teste: **69 de fișiere, 952 trecute, 0 căzute**; etaloanele 14 / 14.
