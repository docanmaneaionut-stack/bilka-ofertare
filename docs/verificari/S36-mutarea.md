# S36, oprirea 2 — ziua mutării

26 decembrie 2026, 09:58–10:33 (ora României) · Scris de Claude Code, după `docs/FISA-SERVER.md` v1.13, capitolul 8.4 și capitolul 10, punctul 58. Raportul poartă doar numărători, sume de control și nume de tabele și coloane; nimic din conținutul datelor.

## Rezultatul

**Verificarea a ieșit: tot ce e la birou e și pe server.** 46 de tabele, 14.564 de rânduri, 182 de fișiere (175.426.484 de octeți). Serverul lucrează cu datele reale din **26.12.2026, 10:11:58**, cu versiunea `4bbf312`, aceeași ca la birou, și poartă semnul „date reale”.

- **45 din 46 de tabele sunt la fel până la ultimul caracter.** În al 46-lea, `comanda`, diferă **1 rând**, într-o singură coloană, `clientLocalitate`: „gol” a devenit „necompletat”. E îngăduința dată la punctul 58.5, aceeași la birou și pe server. Nimic altceva nu diferă.
- **Fișierele**: 182 și 182, cu aceleași sume. Toate cele 153 de fișiere numite în bază sunt găsite pe server (150 scrise ca pe Windows, 3 ca pe Linux).
- **Migrările**: 33 și 33, aceleași. **Contoarele** celor 5 serii: același ultim număr.
- **Scris la birou după export: nimic.**

**„Merge” a fost spus de Ionuț la 26.12.2026, după ce Claude chat a citit și a primit raportul.** Softul de la birou e înghețat, iar prima copie a datelor reale e făcută, în două locuri (capitolul „După „Merge””, mai jos).

## Pașii

| # | Cine | Pasul | Când | Cum a ieșit |
|---|---|---|---|---|
| 1 | Code | Ultima versiune pe server, cu copia dinaintea actualizării | 09:59:09–10:01:29 | `4bbf312`, la birou și pe server |
| 2 | Code | Propunerile de import neconfirmate (doar citire) | 10:01 | **0** (2 confirmate, 1 anulată) |
| 3 | Code | Datele de probă puse deoparte, cu o copie înainte | 10:01:48–10:03:46 | baza și folderul goale, aplicația oprită; ordonarea bazei: `und` |
| 4 | Ionuț | Contul de test dezactivat, apoi exportul | exportul: 10:09:47 | contul e inactiv (verificat, doar citire, înaintea trimiterii) |
| 5 | Code | Exportul copiat în folderul mutării | 10:10:24 | identic cu cel din Descărcări, 148.820.149 de octeți |
| 6 | Code | Dovada bazei de la birou, proba de la birou, trimiterea | 10:10:51–10:11:26 | trece |
| 7 | Code | `muta-datele`: migrări, restaurare (6 secunde), dovadă, comparare, pornire, semn | 10:11:39–10:12:00 | trece |

De la export la aplicația pornită pe server: **2 minute și 11 secunde**. Aplicația de pe server a stat oprită de la 10:03 la 10:11:58 (oprire anunțată, trecută în `S35-proba/c1-opriri-anuntate.txt`).

## Ce a fost lăsat deoparte sau nu trece prin export

| Ce | Cât | De ce |
|---|---|---|
| `jurnal_intrare` | 1 rând | rândul de jurnal al exportului însuși, scris în clipa lui: nu poate fi în el (punctul 53.1) |
| `comanda.clientLocalitate` | 1 rând | „gol” / „necompletat”, îngăduit (punctele 53.3 și 58.5) |
| `session` | 2.101 rânduri | sesiunile de intrare nu se mută: fiecare intră din nou, cu parola lui |
| `import_propunere.randuri` | 3 rânduri | rândurile brute ale propunerilor; propunerile, confirmate sau anulate, s-au mutat |
| `_prisma_migrations` | 33 de rânduri | se compară ca listă: aceeași |
| `contor_serie.updatedAt` | — | nu se întreabă dacă e „scris după export” (BUG-45); se compară ca orice coloană, și e la fel |

Pe disc sunt 29 de fișiere nenumite de niciun rând: fișierele de import. S-au mutat și ele.

## Tabelele, față în față

Coloana „Pe server” e ce a spus restaurarea că a scris; verdictul e al comparării făcute pe server, între dovada de la birou și dovada serverului (rânduri și sume, pe tabel, pe coloană și pe rând). Suma: primele 12 semne ale celei de la birou.

| Tabelul | La birou | Pe server | Suma (birou) | Compararea |
|---|---:|---:|---|---|
| categorie_oferta | 9 | 9 | `9c784a8fcab3` | la fel |
| client | 56 | 56 | `fa712c84c162` | la fel |
| comanda | 51 | 51 | `f51c9c5e542d` | **1 rând diferă** (îngăduit) |
| comanda_ajustare_pret | 3 | 3 | `48d29e3a4a5c` | la fel |
| comanda_atasament | 1 | 1 | `8c93ba0718b2` | la fel |
| comanda_aviz | 4 | 4 | `2ab0dbb3dbd4` | la fel |
| comanda_aviz_linie | 93 | 93 | `a65881bd7c3d` | la fel |
| comanda_incasare | 36 | 36 | `d5872168c616` | la fel |
| comanda_istoric | 184 | 184 | `d8fad253ebf6` | la fel |
| comanda_observatie | 0 | 0 | `d41d8cd98f00` | la fel |
| comanda_retur | 0 | 0 | `d41d8cd98f00` | la fel |
| comanda_retur_linie | 0 | 0 | `d41d8cd98f00` | la fel |
| compartiment | 1 | 1 | `fb4e3c5cde32` | la fel |
| contor_serie | 5 | 5 | `9547e7228c48` | la fel |
| corespondenta_formular_bilka | 228 | 228 | `321e15ae838a` | la fel |
| culoare_finisaj_grosime | 118 | 118 | `57c960b375d6` | la fel |
| curs_valutar | 36 | 36 | `c2b16dc7545f` | la fel |
| familie | 279 | 279 | `0baf062cf081` | la fel |
| firma | 2 | 2 | `8cb260fdc6bd` | la fel |
| garantie_finisaj_grosime | 22 | 22 | `c532f47ab0fd` | la fel |
| grup | 27 | 27 | `a58167cf0e23` | la fel |
| import_propunere | 3 | 3 | `362656f6ed4f` | la fel |
| jurnal_autentificare | 157 | 157 | `bbc5532fc2df` | la fel |
| jurnal_intrare | 4266 | 4266 | `cca82d0d6af7` | la fel |
| lista_implicita_oferta | 87 | 87 | `7a1a75eb9752` | la fel |
| lista_pret | 1 | 1 | `89b27d970759` | la fel |
| montator | 7 | 7 | `3ea1574bbe14` | la fel |
| oferta | 87 | 87 | `9e348a201363` | la fel |
| oferta_atasament | 0 | 0 | `d41d8cd98f00` | la fel |
| oferta_document | 149 | 149 | `e1ba00733d25` | la fel |
| oferta_invelitoare | 82 | 82 | `49a6400ff9fa` | la fel |
| oferta_istoric | 397 | 397 | `13ad7d12c179` | la fel |
| oferta_linie | 900 | 900 | `39835991cf60` | la fel |
| oferta_notita | 1 | 1 | `2cbc0db158e2` | la fel |
| oferta_pozitie | 346 | 346 | `17964b40eb33` | la fel |
| oferta_rand_gol | 0 | 0 | `d41d8cd98f00` | la fel |
| oferta_sipca | 2 | 2 | `6a14ab5819a2` | la fel |
| oferta_tronson | 2 | 2 | `356420ba55ee` | la fel |
| oferta_zona_b | 1 | 1 | `4d3ed9732ade` | la fel |
| optiune_lista | 27 | 27 | `429dc59b38d7` | la fel |
| pret_lista_produs | 3425 | 3425 | `bc663852e1d3` | la fel |
| produs | 3425 | 3425 | `f3d8e3522a71` | la fel |
| treapta_desfasurata | 25 | 25 | `c4b0c1654dd6` | la fel |
| utilizator | 6 | 6 | `3c26e8017ae1` | la fel |
| utilizator_firma | 0 | 0 | `d41d8cd98f00` | la fel |
| varianta_profil | 13 | 13 | `25f99951dce6` | la fel |
| **Total** | **14.564** | **14.564** | | |

## După „Merge”

| Pasul | Când | Cum a ieșit |
|---|---|---|
| Înghețarea softului de la birou | 10:31:08 | porturile 4000 și 5173 nu răspund; semnul `INGHETAT.txt`, comis (`1d1b4ad`) |
| Dovada de după înghețare (punctul 54.3) | 10:31:15–10:31:26 | **la fel**: 46 de tabele cu aceleași rânduri și sume, aceleași fișiere; nimic scris la birou între trimitere și înghețare |
| Prima copie a datelor reale, pe server | 10:31:52–10:32:06 | `2026-12-26_1031_noapte_4bbf312`, făcută și verificată (169 MB) |
| Aceeași copie, trasă la birou | 10:32:08–10:32:12 | criptată (147.810.012 octeți), verificată și confirmată |
| Regula `origin/main` | 10:32 | un commit care nu e pe GitHub e **refuzat**, și întreg, și cu `--doar-uneltele`; serverul a rămas pe `4bbf312` |

**De spus cinstit:** la înghețare nu a fost nimic de oprit. Instanța de lucru răspundea la 10:04, iar exportul s-a făcut din ea la 10:09, dar la 10:30 nu mai mergea: fereastra ei fusese închisă între timp, nu de Code. Dovada arată că baza a rămas neschimbată. Din regula `origin/main` s-a dovedit refuzul; primirea unui commit de pe GitHub se vede la prima versiune trimisă.

## De știut

- **Două teste sunt roșii de la înghețare** (`server/tests/adm-s36a.test.ts`, rândurile 1663 și 1749): cer ca semnul `INGHETAT.txt` să nu existe în depozit, iar el e acum pus cu bună știință. Scripturile și softul nu au nimic. Propunerea: primul să ceară un semn întreg, dacă există; al doilea, ca scriptul de probă să lase neatins semnul adevărat. Neschimbate, până la acord. *Acordul: FISA-SERVER v1.14, punctul 59.1; îndreptate la 26.12.2026 (`ffd56b5`), verzi.*
- **Exportul a fost șters de pe server**, la sfârșit, de script. La birou rămâne în Descărcări și în `D:\ROOFDATA-COPII\mutare\`, alături de dovada de la birou, păstrată pentru compararea de după înghețare.
- **Pe server sunt acum patru seturi de date de probă puse deoparte** (cam 2,9 GB). Rămân până după mutare (punctul 58.4).
- **Versiunea `4bbf312` nu e încă pe GitHub**: pleacă la push-ul lui Ionuț de după mutare, după mesajul lui. Până atunci serverul refuză orice altă versiune care nu e pe GitHub.
- **Mărunt, la următoarea lucrare pe scripturi**: `muta-datele` scrie în ieșire numele seriilor de oferte și ultimul lor număr. Au apărut și în sesiunea lui Code; din urmele puse în depozit le-am scos. *Îndreptat la 26.12.2026 (`082ca78`): raportul spune doar câte serii sunt și câte diferă.*

Urmele, întregi: folderul `docs/verificari/S36-mutarea/`.
