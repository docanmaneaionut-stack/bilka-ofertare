# Furnizorul serverului — analiza și alegerea

Versiunea 1.3 · 24 decembrie 2026 · Scris de Claude (chat), la cererea lui Ionuț din 23.12.2026: furnizor din România dacă se poate, analiză atentă, verificat cât de bine rulează o aplicație ca a noastră pe serverul lor, prețul pe locul doi. **Față de v1.0 (aceeași zi):** Ionuț a hotărât **ROMARG**; Hostico, recomandarea mea, trece rezervă. Adăugate: contractul ROMARG (garanția de 99,9 %, răspunderea copiilor), backupul lor contra cost, capitolul 6 — copiile în trei locuri. Se citește împreună cu `PREGATIRE-FAZA-3.md` v2.2 (pașii de lucru) și cu ARH §9. Cifrele sunt de pe paginile furnizorilor și din sursele de la sfârșit, citite la 23.12.2026; pagina de comandă are ultimul cuvânt. **Față de v1.1 (24.12.2026):** capitolul 5 are cifrele de referință măsurate la birou și pragurile recitite după ele. **Față de v1.2 (aceeași zi, noaptea):** proba nu mai ține punerea în funcțiune în loc — hotărârea lui Ionuț (capitolul 5, „Când”).

## Pe scurt

- **Hotărârea: ROMARG, „VPS-2”** — 4 nuclee, 8 GB memorie, 100 GB NVMe —, fără administrare (cu acces root). Centru de date propriu, la Brașov. 20 EUR pe lună fără TVA, adică în jur de 130 de lei cu TVA.
- **Cine a hotărât și de ce.** Ionuț, la 23.12.2026, după analiza de mai jos. Recomandarea mea fusese Hostico (telefon non-stop, copie la furnizor, returnare în 30 de zile), la preț dublu. Motivele lui Ionuț: telefonul de noapte nu-i trebuie — softul va lucra și fără semnal, iar un server picat se poate rezolva a doua zi dimineața; copiile se fac oricum automat, în mai multe locuri; costul e jumătate; ROMARG are istorie lungă. Diferența dintre cei doi e de serviciu, nu de calculator, deci hotărârea stă în picioare.
- **Rezerva: Hostico, Cloud VPS „go2”** — aceleași resurse, 39,99 EUR pe lună fără TVA, în centrul de date GTS din București, cu suport non-stop.
- **Ce decurge din alegere.** (1) La ROMARG copia nu e inclusă, iar contractul lor lasă copiile în răspunderea clientului: copiile noastre, în trei locuri, sunt plasa (capitolul 6). (2) Telefonul și chatul lor merg în program de zi; în afara lui rămân tichetele. (3) Nu ne bazăm pe returnarea banilor: o alegere greșită costă o lună, 130 de lei.
- **Ce nu se poate afla dinainte: cât de repede merge.** Niciun furnizor român nu publică generația procesorului, iar măsurători independente pentru ei nu am găsit. De aceea alegerea se confirmă printr-o **probă măsurată, cu aplicația noastră pe serverul lor**, în prima săptămână (capitolul 5). Dacă proba nu trece, mutarea pe rezervă înseamnă o oră de lucru a lui Code și o înregistrare schimbată în Cloudflare.
- **Un furnizor bun a căzut dintr-un singur motiv:** GTS Telecom vinde servere virtuale doar firmelor. Devine prima variantă de cântărit în ziua în care serverul trece pe o firmă.

## 1. Ce cere aplicația noastră de la un server

Din depozit: un program Node (serverul aplicației), baza de date PostgreSQL 17, un Chrome fără ecran care face PDF-urile, fișierele (șabloane, documente generate). Un om acum, 10–15 mai târziu. Baza e mică: zeci până la sute de oferte, în jur de 3.400 de produse.

| Ce contează | De ce | Ce cer |
|---|---|---|
| Viteza unui singur nucleu | fiecare cerere și fiecare PDF se lucrează pe un singur fir; patru nuclee lente fac PDF-ul lent oricâte ar fi | măsurată în probă, nu citită din ofertă |
| Memoria | Chrome-ul pentru PDF-uri, baza de date, construcția aplicației la fiecare actualizare | 8 GB (4 GB ar merge, dar strâns) |
| Discul la scrieri mici | baza de date scrie puțin și des | NVMe sau SSD; măsurat |
| Să nu fie înghesuit | pe un server virtual, vecinii pot lua din procesor | măsurat 48 de ore |
| Să nu cadă | vei lucra doar în el | centru de date serios, istoric, 48 de ore de probă |
| Copii de siguranță | o greșeală sau un disc stricat nu trebuie să însemne date pierdute | copiile noastre zilnice, în trei locuri (capitolul 6) |
| Server „gol”: root, KVM, Ubuntu | instalarea noastră are nevoie de el; găzduirea cu panou de control nu ajută | văzut în formularul de comandă |
| Oameni cu care vorbești în română | cerința ta | telefon în română; programul de noapte s-a dovedit neimportant pentru tine |
| Vinde unei persoane fizice | contul rămâne pe tine | condiție eliminatorie |
| Ieșire ușoară | să putem pleca dacă proba nu trece | plată lunară |

**Mărimea:** 4 nuclee, 8 GB, în jur de 100 GB. Mai mult nu ajută acum. Mai puțin (2 nuclee, 4 GB) ar ajunge unui singur om, dar fără rezervă la PDF-uri cerute deodată și la actualizări.

## 2. Furnizorii verificați

Clasamentele de tipul „cel mai bun hosting din România” sunt aproape toate pagini plătite cu comision; nu le-am folosit ca dovadă. Am citit paginile furnizorilor, termenii lor, date de firmă și păreri de clienți.

### România

| Furnizor · plan | Nuclee / memorie / disc | Pe lună, fără TVA | Unde stau serverele | Persoană fizică | Server „gol”, cu root | Copie la furnizor | Suport în română | Ieșire |
|---|---|---|---|---|---|---|---|---|
| **ROMARG** · VPS-2 — *ales* | 4 / 8 GB / 100 GB NVMe | 20 EUR, „preț fix” | centru propriu, Brașov | da (contractul o spune) | da (root, consolă KVM) | neinclusă; backup Acronis contra cost, ținut tot la Brașov | telefon și chat în program de zi; tichete non-stop | lunar; returnarea de 30 de zile pare să nu acopere VPS-ul lunar (sursă terță) |
| **Hostico** · go2 — *rezerva* | 4 / 8 GB / 100 GB NVMe; AMD EPYC, memorie ECC | 39,99 EUR (prima perioadă 33,99) | centrul de date GTS, București | da | da („Unmanaged”, root prin SSH) | opțiune: zilnică, pe servere externe, până la 14 zile | non-stop: chat, tichet, telefon | 30 de zile banii înapoi |
| **IntoVPS** (Hosterion, grupul cyber_Folks) · M16 | 4 / 16 GB / 120 GB SSD | 48 USD, cu plata la oră | București sau Cluj | da | da (vând doar așa) | nepublicat | non-stop: e-mail, telefon | la oră, fără angajament |
| **Pidgin Host** · CloudV 2 | 4 / 8 GB / 80 GB NVMe | 8 EUR + 3 EUR adresa IPv4 | centru propriu, Bacu (Giurgiu) | nepublicat | da | instantanee | non-stop: tichet, telefon, e-mail | la oră; 30 de zile |
| **Lansoft** · Smarald | 4 / 8 GB / 160 GB SSD | 48 EUR | două centre proprii, București | nepublicat | da | nepublicat | telefon; program nepublicat | nepublicat |
| **GTS Telecom** · Core VPS S.1 | 4 dedicate / 8 GB / 75 GB SSD | 14,58 EUR | centre proprii, București și Cluj | **nu — doar firme** | da | instantanee gratuite; backup contra cost | tichete, luni–vineri 09–18 | fără contract |

Chroot (VPS KVM cu NVMe) nu afișa tabelul de planuri la data citirii; nu l-am putut compara.

### Străinătate, ca reper

| Furnizor · plan | Nuclee / memorie / disc | Pe lună, fără TVA | Unde | Copie la furnizor | Suport | Ieșire |
|---|---|---|---|---|---|---|
| **OVHcloud** · VPS-2 | 4 / 8 GB / 75 GB NVMe | de la 7,21 EUR | Germania, Polonia, Franța | zilnică, inclusă | engleză, pe tichete | lunar |
| **netcup** · RS 1000 G12.5 | 4 dedicate / 8 GB / 128 GB NVMe | 21,73 EUR, contract pe 12 luni | Germania, Austria | instantanee | germană, engleză | 30 de zile banii înapoi |
| **Hetzner** | — | — | Germania, Finlanda | — | — | din 26.06.2026 limitează serverele noi pentru clienții noi |

## 3. Cum s-a ales

**Scoși din cursă, cu motivul:**

- **GTS Telecom.** Pe hârtie, cel mai solid: operatorul propriilor centre de date (construite după standardul Tier III, certificate ISO 27001), nuclee dedicate, firmă din 1993 cu 180,5 milioane de lei cifră de afaceri în 2025. Termenii magazinului lor (clauza 7.1) cer însă ca clientul să fie persoană juridică. Cât contul rămâne pe tine, nu se poate. De știut pentru mai târziu: suportul lor la acest produs e pe tichete, luni–vineri 09–18.
- **Lansoft.** Nu publică procesorul, felul stocării, copiile, garanția; pare orientat spre firme. Nimic care să-l pună înaintea celorlalți.
- **Pidgin Host.** Preț foarte mic, centru propriu, suport non-stop. Dar linia ieftină rulează, după propria lor pagină, pe procesoare din generația 2019 împărțite între clienți; firma e mică și nu am găsit păreri independente. Nu-l pun sub o aplicație de lucru; e bun de ținut minte pentru un server de încercare cu plata la oră.
- **IntoVPS.** Ca produs se potrivește (vând doar servere neadministrate, cu plata la oră, suport non-stop). Dar nu publică procesorul, stocarea e „SSD”, patru nuclee vin doar la treapta de 16 GB, iar firma din spate (Hosterion) a fost cumpărată în iunie 2025 de cyber_Folks — platforma se poate schimba. A treia opțiune românească.

**Finaliștii: ROMARG și Hostico.**

| | ROMARG VPS-2 | Hostico go2 |
|---|---|---|
| Preț | 20 EUR, „fix” | 39,99 EUR |
| Om la telefon | în program de zi (08–20 într-o zi lucrătoare, 10–18 în zile de sărbătoare, după anunțurile lor); tichete non-stop | non-stop |
| Copia serverului la furnizor | neinclusă; backup Acronis contra cost, ținut tot la Brașov | opțiune: zilnică, externă, până la 14 zile |
| Centrul de date | propriu, Brașov — alimentare dublă din două transformatoare, generatoare | GTS, București — al unui operator de telecomunicații |
| Garanția de funcționare | 99,9 % pe lună, în contract | nepublicată pe pagina planului |
| Returnare | VPS-ul lunar pare exclus | 30 de zile |
| Firma | ROMARG SRL, în găzduire din 2001; 17 angajați; 22,1 milioane de lei cifră de afaceri și 3,9 milioane profit în 2025; peste 169.000 de clienți | Awesome Projects SRL, din 2000; în jur de 20 de angajați; peste 57.000 de clienți |

**Recomandarea mea a fost Hostico**, pentru patru lucruri: telefonul non-stop; copia la furnizor, ca a doua plasă; returnarea de 30 de zile, care face proba fără risc; mai mulți oameni pe client (cam tot atâția angajați cât ROMARG, la o treime din clienți — un indiciu, nu o dovadă).

**Hotărârea lui Ionuț (23.12.2026): ROMARG.** Motivele lui:

1. Telefonul de noapte nu contează: softul va lucra și fără semnal, iar un server picat se poate rezolva a doua zi dimineața.
2. Costul la Hostico e dublu.
3. Copiile se fac oricum automat, în mai multe locuri.
4. ROMARG are istorie lungă.

Diferența dintre cei doi e de serviciu, nu de calculator: pe hârtie dau aceleași resurse, iar viteza nu e publicată la niciunul. Hotărârea e deci una bună. Două lucruri decurg din ea și trebuie ținute:

- **Copiile noastre sunt plasa** — făcute și încercate prin restaurare înaintea datelor reale (capitolul 6).
- **„Server picat = fără semnal”** devine cerință pentru lucrul fără semnal (FISA-OFERTARE, capitolul 18, nescris încă). Azi PDF-urile și formularul Bilka se fac pe server; specificația trebuie să spună ce se întâmplă cu ele cât serverul e picat.

**Ce nu vorbește în favoarea niciunuia:**

- ROMARG: un atac asupra serverelor lor de nume le-a scos site-urile din funcțiune cam o oră în ianuarie 2021; pe forum, clienți au reclamat opriri de ore în 2023; un incident de „funcționare cu intermitență” de o oră a apărut în vara lui 2026. Cele din 2021 și 2023 privesc găzduirea de site-uri.
- Hostico: pe Trustpilot are nota 3,4 din 18 păreri, împărțite aproape egal între 5 stele și 1 stea. O părere din august 2026 reclamă peste 600 de minute de nefuncționare într-un an la găzduirea de site-uri; două din 2025 reclamă suportul. Eșantionul e mic; singurul client cu server virtual care scrie acolo (peste cinci ani la ei) laudă serviciul și reclamă suportul.

Niciunul nu e fără pată. Diferența o face proba: măsurăm noi, pe serverul nostru.

**De ce nu străinătatea, deși e și mai ieftină:** același calculator, copie zilnică inclusă, dar suport în engleză, pe tichete — tocmai ce ai cerut să nu fie. Și un reper util: într-un test independent, „un nucleu” a ieșit foarte diferit de la un furnizor la altul — 1.771 de puncte la cel mai rapid, 1.442 la Hetzner, 1.105 la OVH, 482 la cel mai lent. „4 nuclee” din ofertă nu spun nimic despre viteză. OVHcloud VPS-2 rămâne a treia rezervă, dacă nici ROMARG, nici Hostico nu trec proba.

## 4. Ce nu am putut verifica dinainte

- **Viteza și înghesuiala.** Generația procesorului și dacă nucleele sunt împărțite — nepublicate la planul ales (la alt produs al lor, ROMARG numește AMD EPYC 7713). Măsurători independente există pentru OVH, Hetzner și netcup; pentru furnizorii români, nu. Aplicația noastră nu poate fi rulată pe serverul lor înainte să existe un cont.
- **Amănunte ROMARG:** ce versiune de Ubuntu dau; cum predau accesul root (parolă pe e-mail, parolă pusă de client sau cheie SSH); cât costă backupul Acronis; dacă VPS-ul lunar intră la returnare.
- **Cât stau jos într-un an.** Sunt doar păreri izolate, nu cifre.

Amănuntele se văd în formularul de comandă și în contul de client; nu țin comanda în loc, pentru că o greșeală costă o lună. Viteza, înghesuiala și statul în picioare se află din probă.

## 5. Proba — aplicația noastră pe serverul lor

**Când** *(schimbat la 24.12.2026, hotărârea lui Ionuț)*: proba nu mai ține punerea în funcțiune în loc. A, B, repornirea (C3) și restaurarea de probă (C4) se fac înaintea mutării datelor reale — sunt ore, nu zile. Cele două zile de mers (C1, C2) se urmăresc în fundal, cu softul deja în lucru pe server. Hotărârea asupra furnizorului se ia din cifre, înaintea plății a doua (23.01.2027); dacă nu trece, mutarea la rezervă se face din copie. **Cine:** Code rulează, eu verific cifrele, tu faci ultimul punct. Scripturile de măsurare se scriu o singură dată (intră în specificația de instalare) și se rulează la fel pe calculatorul din birou și pe orice server.

**A. Serverul gol — prima oră**

| | Ce se măsoară | Trece dacă |
|---|---|---|
| A1 | Ce am primit: procesorul (model, generație), nucleele, memoria, discul, felul virtualizării, sistemul | 4 nuclee, 8 GB, KVM, Ubuntu — ca în comandă |
| A2 | Scrieri mici, sincronizate, pe disc (ca ale bazei de date) | cel puțin 500 pe secundă |
| A3 | Procesorul, pe un singur fir (test standard) | se notează; se judecă la B |
| A4 | Drumul până la server, de pe calculatorul din birou (100 de încercări) | jumătate dintre ele sub 25 ms; niciuna pierdută |

**B. Aplicația, cu date de probă — după instalare.** Aceleași operații, de câte 20 de ori, pe o ofertă lungă de probă (de mărimea celei de 68 de linii cu anexă, folosită la verificarea PDF-urilor), întâi pe calculatorul din birou, apoi pe server:

| | Operația |
|---|---|
| B1 | deschiderea ofertei |
| B2 | salvarea produselor, cu tot calculul |
| B3 | PDF-ul ofertei |
| B4 | formularul Bilka |
| B5 | cinci PDF-uri cerute deodată |

Regula pentru B1–B4: pe server, nicio operație cu mai mult de jumătate mai lentă decât la birou (cel mult de 1,5 ori). Între 1,5 și 2 ori: îți arăt cifrele și hotărâm (precizarea 2, mai jos). Peste 2 ori: nu trece. Pentru B5: toate cinci gata, fără eroare, cu memoria ocupată sub 75 %.

**Cifrele de la birou (24.12.2026)** — rularea de referință, `docs/verificari/S34-proba-birou.md`: medianele din 20 de rulări, cu programul pornit ca pe server, pe calculatorul din birou (Intel Core i7-1260P — un procesor rapid pe un singur fir).

| | La birou | Trece până la (de 1,5 ori) | Hotărâm între | Nu trece peste (de 2 ori) |
|---|---:|---:|---:|---:|
| B1 — deschiderea ofertei | 0,66 s | 0,99 s | 0,99 – 1,32 s | 1,32 s |
| B2 — salvarea produselor | 0,72 s | 1,08 s | 1,08 – 1,45 s | 1,45 s |
| B3 — PDF-ul ofertei | 0,85 s | 1,27 s | 1,27 – 1,70 s | 1,70 s |
| B4 — formularul Bilka (6 formulare) | 0,53 s | 0,79 s | 0,79 – 1,05 s | 1,05 s |

**Pragurile, recitite după aceste cifre.** Regula rămâne, cu trei precizări:

1. **Pragul de 1,5 ori e și unul de simțit.** La deschidere și la salvare — ce faci de zeci de ori pe zi — înseamnă cam o secundă pe server: sub o secundă lucrul curge, peste, începi să aștepți. Nu e o cerință nedreaptă cu serverul, ci una dreaptă cu tine.
2. **Între 1,5 și 2 ori hotărăște încercarea ta de pe telefon** (punctul D), nu cifra. Dacă nu merge „ca la birou”, treapta următoare din aceeași serie de servere nu ajută: aduce nuclee, nu viteză pe nucleu. De cântărit atunci: seria cu nuclee rapide a aceluiași furnizor (de verificat pe pagina lor la acel moment) sau ușurarea operației în soft — deschiderea unei oferte lungi ia 0,66 s chiar și pe un procesor rapid, deci e loc de câștigat acolo, cu folos și la birou.
3. **La PDF și la formular (B3, B4) contează mai puțin**: le faci rar, iar un document făcut în două secunde nu te ține din lucru. Între 1,5 și 2 ori, aici trece.

B5 s-a măsurat la birou pe cinci oferte la fel (1,8 s pentru cinci PDF-uri cerute deodată); regula lui nu se schimbă. Măsurătoarea e a unui singur om care lucrează singur.

**C. Două zile de mers**

| | Ce se urmărește | Trece dacă |
|---|---|---|
| C1 | Aplicația, întrebată din minut în minut din afara serverului | nicio oprire neanunțată |
| C2 | Procesor luat de vecini, citit din minut în minut | de regulă sub 1 %; peste 5 % în cel mult 5 % din timp |
| C3 | O repornire făcută intenționat | aplicația revine singură în 2 minute |
| C4 | O copie făcută și restaurată de probă | datele de probă ies identice |

**D. Tu, zece minute, de pe telefon:** o ofertă de probă, un PDF, un formular. Răspunsul tău: merge ca la birou, sau nu.

**Hotărârea.** Trec toate → rămânem la ROMARG. Pică ceva → un tichet sau un apel la ei, cu cifrele (pot muta serverul pe alt calculator al lor sau pe o treaptă mai sus). Nerezolvat în 3 zile lucrătoare → nu mai plătim luna următoare și refacem proba la Hostico, cu aceleași scripturi.

Testul de restaurare pe un server nou vine în primele săptămâni după punerea în funcțiune (hotărârea lui Ionuț din 24.12.2026 l-a mutat de dinaintea ei). Îl facem la rezervă: verifică și copia, și al doilea furnizor.

## 6. Copiile de siguranță — trei locuri

La ROMARG copia nu vine cu serverul, iar contractul lor spune că de copii răspunde clientul. Copiile sunt deci treaba softului nostru, făcute automat, în fiecare noapte:

| Locul | Ce ține | La ce folosește |
|---|---|---|
| 1. Pe server | ultimele 7 zile | o greșeală de ieri, îndreptată repede |
| 2. La birou — calculatorul din birou acum, mini PC-ul apoi; trage singur copia | 30 de zile + una pe lună, 12 luni (ARH §9) | serverul pierdut cu totul |
| 3. Un al treilea loc, în afara serverului și a biroului (un spațiu de stocare al tău) | la fel ca la birou | serverul și biroul lovite în același timp; biroul oprit cât ești plecat |

Regulile:

- O copie = baza de date + fișierele (șabloane, documente generate).
- Copiile pleacă de pe server **criptate**: conțin datele clienților și parolele criptate ale conturilor.
- În soft se vede când a reușit ultima copie în fiecare loc; o copie care lipsește se vede a doua zi, nu peste o lună.
- **Test de restaurare** înaintea datelor reale, pe un server nou, apoi din trei în trei luni.
- Mecanismul se construiește și se încearcă la locul de probă, pe datele de probă. Al treilea loc îl alegem împreună când ajungem acolo.
- Backupul Acronis de la ROMARG (contra cost, ținut tot la Brașov) ar fi un al patrulea loc. Nu-l luăm acum; hotărâm la etapa B, după preț.

## 7. Costuri

Lei la cursul din 23.12.2026 (în jur de 5,35; Hostico facturează la cursul BNR + 2 %, adică 5,4562). TVA 21 %.

| | Pe lună, fără TVA | Pe lună, cu TVA | Pe an, cu TVA |
|---|---|---|---|
| **ROMARG VPS-2** (ales) | 20 EUR | 24,20 EUR ≈ 130 lei | ≈ 290 EUR ≈ 1.550 lei |
| — backup Acronis, opțional | de văzut în contul de client | | |
| Hostico go2 (rezerva) | 39,99 EUR | 48,39 EUR ≈ 264 lei | ≈ 580 EUR ≈ 3.170 lei |
| OVHcloud VPS-2 (reper) | de la 7,21 EUR | de la 8,72 EUR ≈ 47 lei | ≈ 105 EUR ≈ 560 lei |
| Domeniul roofdata.ro | | | 14,52 EUR ≈ 78 lei |
| DNS (Cloudflare) | | | gratuit |

## 8. Ce se schimbă dacă serverul trece cândva pe o firmă

- GTS Telecom Core VPS devine disponibil și merită cântărit din nou: nuclee dedicate, 14,58 EUR pe lună, dar suport doar în program.
- La ROMARG și la Hostico, serverul poate rămâne unde e; se schimbă titularul contului.
- Mutarea de la un furnizor la altul rămâne ieftină oricând: instalarea e un script, datele vin din copie, iar adresa `app.roofdata.ro` se mută dintr-o înregistrare în Cloudflare.

## Surse (citite la 23.12.2026)

**ROMARG** — planurile VPS: https://romarg.com/romania/server-vps/servere-vps.html · contractul (cine poate fi client, garanția de 99,9 %, copiile, plata): https://www.romarg.ro/contract.pdf · backupul Acronis pentru servere virtuale: https://www.romarg.ro/cont-client/comanda-backup/752/ · programul suportului: https://support.romarg.com/en · procesorul numit la alt produs: https://romarg.ro/reseller/server-vps/servere-vps.html · firma: https://termene.ro/firma/6529540 · centrul de date: https://baxtel.com/data-center/romarg-brasov · incidente: https://forum.softpedia.com/topic/1188033-a-picat-romarg/ și https://statusgator.com/services/romarg · returnarea la VPS-ul lunar (sursă terță): https://www.whtop.com/plans/romarg.ro/82273

**Hostico** — pagina principală (clienți, suport, centrul de date, returnarea, firma): https://hostico.ro/ · planurile Cloud VPS: https://hostico.ro/vps/ · backupul: https://hostico.ro/faq/faceti-backup-uri-automate-remote/ · accesul root la serverele neadministrate: https://hostico.ro/intrebari-frecvente/care-sunt-datele-de-conectare-ssh-implicite-pentru-vpsurile-unmanaged/ · păreri: https://nz.trustpilot.com/review/hostico.ro · firma: https://www.emis.com/php/company-profile/RO/Awesome_Projects_SRL_en_17090293.html

**GTS Telecom** — Core VPS: https://gts.ro/shop/core-vps.php și https://www.gts.ro/en/corevps · termenii (doar persoane juridice, suport, disponibilitate): https://gts.ro/shop/terms-and-conditions-29122025.php · firma: https://termene.ro/firma/4419886 · centrele de date: https://baxtel.com/data-centers/gts-telecom

**IntoVPS / Hosterion** — planuri: https://intovps.com/all-plans.html · https://intovps.com/ · cumpărarea de către cyber_Folks: https://www.forbes.ro/cyber_folks-romania-cumpara-hosterion-pentru-67-milioane-de-euro-453480

**Pidgin Host** — https://pidginhost.com/cloud · https://www.pidginhost.com/about-pidgin-host · https://www.pidginhost.com/contact

**Lansoft** — https://lansoft.ro/cloud/ · **Chroot** — https://www.chroot.ro/en/virtual-servers/

**OVHcloud** — https://www.ovhcloud.com/en-ie/vps/vps-2gb/ · https://www.ovhcloud.com/en-ie/vps/compare/ · **netcup** — https://netcup.com/en/server/root-server

**Testul independent al vitezei unui nucleu** — https://www.experte.com/server/vps-benchmark
