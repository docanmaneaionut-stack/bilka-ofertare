# S35, oprirea 1 — serverul gol

25 decembrie 2026, 12:02–12:10 (ora României) · Scris de Claude Code, după `docs/verificari/S35-plan.md` (oprirea 1) și `docs/FISA-SERVER.md` v1.11 (capitolul 10, punctul 56 — un singur drum). Nicio parolă nu a fost cerută, primită sau afișată. Instanța de lucru de la birou nu a fost atinsă.

## Pe scurt

Serverul e pregătit și închis: intrarea se face doar cu cheia, parola de root e una aleatoare pe care n-o știe nimeni, firewall-ul lasă doar 22, 80 și 443. Mașina e cea comandată, iar discul scrie de aproape cinci ori mai repede decât pragul. **O singură abatere de la plan:** drumul de la birou (A4) nu se poate măsura pe serverul gol — se măsoară imediat după instalare (oprirea 2). Niciun script nu a trebuit îndreptat.

## Pașii

| # | Pasul | Cum a ieșit |
|---|---|---|
| 1 | Legătura | Fișierul de legătură scris cu adresa numerică. Amprenta din fișierul proiectului e cea notată în JURNAL la 24.12.2026 (`SHA256:TjkwA7tf…Eb0RE`, ED25519). Prima legătură: `root`. `app.roofdata.ro` arată spre adresa serverului. |
| 2 | Scripturile serverului, fără instalare | `trimite-versiunea.sh b4672ba --doar-uneltele`: arhiva de 3,5 MB, 518 fișiere. |
| 3 | A doua sesiune | Deschisă într-un tab al panoului Terminal înaintea pasului 4, lăsată deschisă, nefolosită; închisă după dovada de la pasul 5. |
| 4 | Pregătirea sistemului | `pregateste-sistemul app.roofdata.ro`, ca operație cu jurnal pe server: 28 de secunde (12:04:21–12:04:49), încheiată cu bine. |
| 5 | Dovada „cu parolă nu, cu cheia da” | Mai jos. |
| 6 | Repornirea | **Nu a fost nevoie**: „Sistemul nu cere repornire.” (Serverul fusese pornit de Ionuț la 12:02:33.) |
| 7 | Starea serverului gol | Mai jos. |
| 8 | Proba A, pe server | Mai jos; valorile brute în `docs/verificari/S35-proba/proba-a.txt`. |
| 9 | Proba A4 | **Mutată după instalare** (vezi „Abaterea”). |
| 10 | Citirea procesorului luat de vecini | Pornită la 12:09, pentru 96 de ore, câte un rând pe minut. |

## Ce a pus `pregateste-sistemul` (lista lui de la sfârșit)

- sistemul: Ubuntu 24.04.5 LTS, nucleul 6.8.0-163-generic; un singur pachet al sistemului adus la zi;
- fusul: Europe/Bucharest;
- Docker 29.10.2 (build 57d3ebd), Docker Compose v5.8.1;
- firewall: activ (intră doar 22, 80, 443);
- fișier de schimb: `/swapfile`, 2 GB;
- pachete puse de script: ca-certificates, curl, gnupg, openssl, tar, gzip, coreutils, util-linux, tzdata, ufw, unattended-upgrades, fio, sysbench, docker-ce, docker-ce-cli, containerd.io, docker-buildx-plugin, docker-compose-plugin;
- folderul softului: `/srv/ofertare` (setările și copiile, citibile doar de root); secretele s-au născut pe server și nu au apărut în ieșirea comenzii;
- copia de noapte: programată la 03:00, în fiecare noapte (următoarea: sâmbătă, 26.12.2026, 03:00).

## Dovada „cu parolă nu, cu cheia da”

- **Cu cheia**, pe o legătură nouă: `ssh -F ~/.ssh/config_roofdata_app roofdata-app whoami` → `root`.
- **Cu parolă** (legătură care nu are voie să folosească cheia; `BatchMode` — `ssh` nu întreabă și nu trimite nicio parolă): `root@…: Permission denied (publickey).` — serverul spune singur că mai primește doar cheia.
- **Pe server**: `pregateste-sistemul` a citit setarea în vigoare după încărcare și a mers mai departe (s-ar fi oprit dacă intrarea cu parolă rămânea deschisă).

## Starea serverului gol (`pe-server.sh stare`, 12:05)

- nicio versiune instalată, fără containere; adresa `app.roofdata.ro`; **datele: de probă**;
- discul: 96 GB, 4,7 GB ocupați (5 %); memoria: 7.894 MB, 572 MB folosiți; schimb 2.047 MB, nefolosit;
- copiile: niciuna încă, la niciunul dintre cele trei locuri;
- ultima operație: `pregateste-sistemul` — încheiată cu bine;
- nimic neașteptat.

## Proba A

| | Ce s-a măsurat | Valoarea | Pragul | |
|---|---|---|---|---|
| A1 | Mașina | AMD EPYC 7543 (KVM), 4 nuclee, 7.894 MB, disc de 96 GB (ext4), Ubuntu 24.04.5 | 4 nuclee, 8 GB, KVM, Ubuntu | **trece** |
| A2 | Scrieri mici, sincronizate, pe secundă (30 s) | **2.430** (sincronizarea: 0,40 ms în medie; 1,3 ms la 99 %) | cel puțin 500 | **trece** |
| A3 | Procesorul, pe un singur fir (20 s) | 4.149,92 operații pe secundă | se notează; se judecă la B | notat |
| A4 | Drumul de la birou, 100 de încercări | — | jumătate sub 25 ms, niciuna pierdută | **după instalare** |

## Abaterea

**A4 nu se poate măsura pe serverul gol.** `proba-a4.sh` măsoară deschiderea legăturii către `https://app.roofdata.ro/api/sanatate`; pe serverul gol nu ascultă nimeni la 443 (proxy-ul vine odată cu instalarea), deci orice încercare ar ieși „pierdut” (verificat cu o singură cerere: legătura e refuzată). Scriptul e bun, ordinea din plan nu: A4 se face **imediat după prima instalare**, la oprirea 2, și cifra ei se trece în raportul acela și în tabelul probei. Nu e o îndreptare de script și nu schimbă nimic pe server.

După punctul 56.2 al fișei drumul nu se oprește pentru asta: merg legat în oprirea 2.

## Ce a rămas pe server

Sistemul pregătit, folderul softului cu setările lui, scripturile versiunii `b4672ba` (în `unelte/`) și arhiva ei, programarea copiei de noapte și citirea procesorului (proba C2, până la 29.12.2026, 12:09). Nicio aplicație încă.

## La birou

`/api/sanatate` al instanței de lucru (4000): `ok`. În folderul `.ssh` al contului s-a scris doar fișierul de legătură (`config_roofdata_app`); amprenta și cheia sunt cele dinainte.
