# Documentele, textele și meniurile pe telefon — raport

27 decembrie 2026 · `FISA-SERVER.md` v1.18, punctul 62 · commit `b5ce0a5` · nimic trimis pe server, datele reale necitite

## Ce s-a schimbat

- **Documentele, în aplicația instalată.** Orice document sau atașament se deschide peste pagină, cu „‹ Înapoi”, numele lui și „Trimite / Salvează”. Butonul sau gestul „înapoi” al telefonului închide documentul, nu pagina. PDF-ul se vede cu toate paginile și se mărește cu două degete. Formularul Bilka arată numele, mărimea și butonul.
- **În browser**, pe calculator și pe telefon, documentele se deschid ca înainte.
- **Exportul „Descarcă tot”** nu se face din aplicația instalată: pagina trimite la browser.
- **Textele lungi** trec pe rândul al doilea, iar rândurile de butoane se rup.
- **Meniurile** se văd întregi și se închid la atingerea oricărui loc din afară.
- **Antetul** are puțin loc în plus deasupra, doar în aplicația instalată.

Zona înghețată a fost atinsă doar la felul în care se deschid documentele. Serverul, conținutul documentelor și generarea lor sunt neatinse.

## Înainte și după

Aceeași unealtă, pe versiunea de pe server și pe cea nouă: 63 de pagini, cu Admin general și cu Agent, la 360, 390 și 430 px, cu literele obișnuite și cu ele lărgite cu 15 %.

| | Înainte | După |
|---|---|---|
| Locuri cu text ieșit din buton sau din ecran | 12 | 0 |
| Pagini care ies din ecran în lateral | 4 | 0 |
| Pastile și butoane ascunse, în rânduri care se trăgeau lateral | 69 | 0 |
| Meniuri văzute întregi | 52 din 155 | 155 din 155 |

- Cele 12 locuri înseamnă două texte: fila „3 Prețuri și documente” la 430 px și butonul „+ Secțiune de sine stătătoare…” la 360 px.
- Ferestrele și listele de sugestii: opt încercate, toate întregi.
- Atingerea în afară a închis meniul la toate cele 137 de încercări. La alte 16, meniul umplea ecranul și nu rămânea un loc fără butoane.
- Captura lui Ionuț: `S36-iphone/meniu-lista-inainte-430.png` și `meniu-lista-dupa-430.png`.

## Verificarea documentelor

Pe o instanță de probă, cu aplicația instalată simulată: **35 din 35** (`S36-iphone/verificarea.txt`). Drumul cerut: ofertă, PDF, înapoi, formular Bilka, înapoi, atașamente, fișa șoferului. Pagina din spate rămâne exact cum era, cu ce era scris în ea. Un document lipsă sau lipsa semnalului spun de ce și lasă „Înapoi”.

## Testele

- Suita de server: **988 din 988**. Etaloanele: **14 din 14**. Interfața: **381 din 381**, dintre care 22 noi.
- Verificarea de la punctul 60, rulată din nou: 60 din 60.
- Pe calculator, 70 de imagini ale paginilor, comparate cu versiunea veche: la fel. Diferă cel mult trei puncte, cu o treaptă de nuanță, exact cât diferă și versiunea veche de ea însăși.

## De știut

1. **Capul paginii ofertei e mai înalt pe telefon**: 199 px în loc de 119, în fila „Produse”. E urmarea regulii „rândurile de butoane se rup”: statusurile și rubricile, care se trăgeau lateral (S18, M12), se văd acum toate. Dacă la lucru ocupă prea mult, se poate reveni doar la ele.
2. **Pachetul `pdfjs-dist` 6.5.438** aduce și o anexă opțională pentru desen pe calculator (`@napi-rs/canvas`). Interfața nu o folosește și nu ajunge la telefon.
3. **Primul PDF deschis** aduce și programul care îl desenează (circa 1,8 MB, o singură dată).

## De încercat de Ionuț pe iPhone, după ce versiunea ajunge pe server

Simularea nu ține loc de iPhone.

1. Ofertă, PDF, „‹ Înapoi”. Apoi la fel, cu gestul de întoarcere al telefonului.
2. Mărește PDF-ul cu două degete.
3. „Trimite / Salvează”, spre WhatsApp: ajunge fișierul, cu numele lui?
4. La fel, cu un formular Bilka.
5. Meniul „⋯” din lista de oferte, și pe ultima ofertă din listă.
6. „Ofertare”, sus: se citește bine sub bara de stare?
