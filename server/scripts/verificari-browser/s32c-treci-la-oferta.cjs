// S32, oprirea 3 (docs/MODIFICARI-S32.md v1.5, M15 - ciorna, partea 2; „Decizii la planul S32” pct. 6, 7, 8),
// pe instanta de test, pe BAZA DE TEST (datele lasate de tests/ofe-s32c.test.ts: contul „agent1” are clientul
// „Popescu Ion S32c” si doua ciorne cu produse - una cu „Pentru cine e”, inceputa pe alt curs; contul fara serie
// are o ciorna):
//   - pagina ciornei are „Treci la ofertă” in randul de sus, la vedere si pe telefon (restul raman in „⋯”);
//   - fereastra: clientul (numele si adresa lucrarii obligatorii, telefonul, localitatea, sursa), reamintirea
//     „Pentru cine e”, ce primeste oferta (numarul urmator, data si cursul zilei, preturile); „Înapoi la ciornă”
//     si Esc nu schimba nimic; fara nume si adresa nu pleaca nimic;
//   - telefonul unui client existent il propune; alegerea leaga oferta de el;
//   - dupa trecere pagina ramane pe loc si e pagina unei oferte: numarul aratat in fereastra, clientul,
//     statusurile, „Prețuri și documente”, „Salvează”; oferta e in lista, „În lucru”;
//   - ciorna inceputa pe alt curs: oferta spune o data, sus, totalul din ciorna fata de cel de azi (pct. 8);
//   - un rand incomplet opreste trecerea si duce la rand;
//   - contul fara serie isi afla mesajul in fereastra, cu butonul oprit.
// Pasul scurt de dupa inchiderea S32 (MODIFICARI-S32.md v1.6, pct. 11; CERERI-BUG-S25.md, BUG-35):
//   - in caseta „Oferta primește”, sub lista, randul „După trecere nu mai e cale de întoarcere…” - text obisnuit,
//     nu si contului fara serie; cursorul ferestrei porneste in primul camp (telefonul);
//   - BUG-35: cu pagina derulata in jos inaintea trecerii, dupa trecere pagina urca la inceputul filei, iar
//     mesajul trecerii si mentiunea totalului sunt IN ECRAN (pozitia lor, nu doar prezenta) - desktop si 390 px.
// Desktop si 390 px. Folosire: node s32c-treci-la-oferta.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s32c@exemplu.local";
const PENTRU_CINE = "dl. Popescu, Golești — sună joi";
const FARA_INTOARCERE = "După trecere nu mai e cale de întoarcere: oferta rămâne în listă, cu numărul ei, și nu se mai șterge.";
const PENTRU_CINE_2 = "dna Ionescu, Panciu — revine luni";
const FARA_SERIE = "Contul nu are serie de ofertă; Administratorul o setează în Utilizatori";

(async () => {
  const browser = await porneste();
  const A1 = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const FS = await conectat(browser, BAZA, `fara-serie${S}`, PAROLA, CAPTURI);
  const AG = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu agentul, cu contul fără serie și cu Admin general", A1.ok && FS.ok && AG.ok);

  const nr = (t) => Number(String(t).replace(/ lei$/, "").replace(/\./g, "").replace(",", "."));
  const leiRo = (n) => `${n.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`;
  const contor = async () => (await AG.api("/api/oferte/contor/ZCG")).ultimulNumar;
  const numarul = (n) => `ZCG-${String(n).padStart(4, "0")}`;
  const aziRo = new Date().toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Bucharest" });
  const clicPe = (ses, selector, eticheta) =>
    ses.page.evaluate(
      (s, e) => {
        const b = [...document.querySelectorAll(s)].find((x) => (x.getAttribute("aria-label") ?? x.textContent ?? "").trim() === e);
        if (b) b.click();
        return Boolean(b);
      },
      selector,
      eticheta,
    );
  const pagina = (ses) =>
    ses.page.evaluate(() => ({
      titlu: (document.querySelector(".rand-oferta h1")?.textContent ?? "").trim(),
      client: (document.querySelector(".rand-oferta .client-oferta")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      statusuri: Boolean(document.querySelector(".rand-statusuri")),
      lamurire: Boolean(document.querySelector(".lamurire-ciorna")),
      file: [...document.querySelectorAll(".fila-buton")].map((f) => (f.querySelector(".nume-lung")?.textContent ?? "").trim()),
      butoane: [...document.querySelectorAll(".rand-oferta-dreapta > a, .rand-oferta-dreapta > button, .rand-oferta-dreapta > span > .meniu-actiuni > button, .rand-oferta-dreapta > .meniu-actiuni > button")].filter((b) => b.offsetParent !== null).map((b) => (b.textContent ?? "").trim()),
      total: (document.querySelector(".total-oferta")?.textContent ?? "").trim(),
      stare: (document.querySelector(".stare-salvare")?.textContent ?? "").trim(),
      mesaje: [...document.querySelectorAll(".mesaj")].filter((m) => !m.closest(".fundal-dialog")).map((m) => `${m.className.replace("mesaj", "").trim()}: ${(m.textContent ?? "").replace(/\s+/g, " ").trim()}`),
      cale: window.location.pathname,
      // BUG-35: unde e pagina si unde sunt mesajele ei fata de ecran (sub randurile fixe, deasupra marginii de jos)
      scroll: Math.round(window.scrollY),
      inalt: window.innerHeight,
      fixJos: Math.round(document.querySelector(".oferta-fix")?.getBoundingClientRect().bottom ?? 0),
      pozitii: [...document.querySelectorAll(".mesaj")].filter((m) => !m.closest(".fundal-dialog")).map((m) => ({ text: (m.textContent ?? "").replace(/\s+/g, " ").trim(), sus: Math.round(m.getBoundingClientRect().top), jos: Math.round(m.getBoundingClientRect().bottom) })),
      fix: document.querySelector(".oferta-fix")?.getBoundingClientRect().width ?? 0,
      paginaLat: document.documentElement.scrollWidth,
      ecran: document.documentElement.clientWidth,
    }));
  const fereastra = (ses) =>
    ses.page.evaluate(() => {
      const f = document.querySelector('.fundal-dialog[aria-label="Treci la ofertă"]');
      if (!f) return null;
      const d = f.querySelector(".dialog");
      const r = d.getBoundingClientRect();
      return {
        titlu: (f.querySelector("h2")?.textContent ?? "").trim(),
        text: (f.textContent ?? "").replace(/\s+/g, " "),
        reamintire: (f.querySelector(".reamintire-ciorna")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        campuri: [...f.querySelectorAll("label.camp")].map((l) => (l.querySelector("span")?.textContent ?? "").trim()),
        obligatorii: [...f.querySelectorAll("input[required]")].map((i) => (i.closest("label")?.querySelector("span")?.textContent ?? "").trim()),
        necompletate: f.querySelectorAll("input:invalid").length,
        primeste: [...f.querySelectorAll(".oferta-primeste li")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim()),
        butoane: [...f.querySelectorAll(".actiuni-trecere button")].map((b) => `${(b.textContent ?? "").trim()}${b.disabled ? " (oprit)" : ""}`),
        mesaje: [...f.querySelectorAll(".mesaj")].map((m) => (m.textContent ?? "").replace(/\s+/g, " ").trim()),
        sugestii: [...f.querySelectorAll(".lista-sugestii li")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim()),
        legare: [...f.querySelectorAll("p")].map((x) => (x.textContent ?? "").replace(/\s+/g, " ").trim()).find((t) => /Oferta se leagă de clientul existent/.test(t)) ?? "",
        valori: Object.fromEntries([...f.querySelectorAll("label.camp")].map((l) => [(l.querySelector("span")?.textContent ?? "").trim().split(" ")[0], l.querySelector("input")?.value ?? ""])),
        faraIntoarcere: (() => {
          const rand = f.querySelector(".oferta-primeste .fara-intoarcere");
          const lista = f.querySelector(".oferta-primeste ul");
          if (!rand || !lista) return null;
          return { text: (rand.textContent ?? "").trim(), culoare: getComputedStyle(rand).color, culoareLista: getComputedStyle(lista).color, subLista: Boolean(lista.compareDocumentPosition(rand) & Node.DOCUMENT_POSITION_FOLLOWING), controale: rand.querySelectorAll("input, button, a").length };
        })(),
        cursor: (document.activeElement?.closest("label")?.querySelector("span")?.textContent ?? "").trim(),
        stanga: r.left,
        dreapta: r.right,
        ecran: document.documentElement.clientWidth,
        paginaLat: document.documentElement.scrollWidth,
      };
    });
  const camp = (ses, eticheta) => ses.page.evaluateHandle((e) => [...document.querySelectorAll(".fundal-dialog label.camp")].find((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith(e))?.querySelector("input"), eticheta);
  const deschide = async (ses, id, fila = "produse") => {
    await ses.mergi(`/oferte/${id}#${fila}`, ".rand-oferta h1");
    await pauza(1300);
  };
  const apasaTrecerea = async (ses) => {
    await clicPe(ses, ".rand-oferta-dreapta button", "Treci la ofertă");
    return asteapta(async () => ((await fereastra(ses))?.primeste.length ?? 0) > 0 || ((await fereastra(ses))?.mesaje.length ?? 0) > 0, 15000);
  };
  // aceeasi captura pe desktop si pe telefon (390 px, fara reincarcarea paginii)
  const capt = async (ses, nume) => {
    await ses.captura(nume);
    await ses.page.setViewport({ width: 390, height: 844 });
    await pauza(600);
    await ses.captura(`${nume}-390`);
    const f = await fereastra(ses);
    const p = await pagina(ses);
    await ses.page.setViewport({ width: 1366, height: 900 });
    await pauza(400);
    return { f, p };
  };

  // BUG-35: pagina derulata in jos (intoarce cat s-a derulat) si mesajul aflat in ecran - sub randurile fixe, intreg
  const deruleaza = (ses) =>
    ses.page.evaluate(() => {
      window.scrollTo(0, 900);
      return Math.round(window.scrollY);
    });
  const inEcran = (pg, cum) => {
    const m = pg.pozitii.find((x) => cum.test(x.text));
    return Boolean(m) && m.sus >= pg.fixJos - 1 && m.jos <= pg.inalt;
  };
  const unde = (pg) => JSON.stringify({ scroll: pg.scroll, fixJos: pg.fixJos, inalt: pg.inalt, mesaje: pg.pozitii.filter((x) => /Ciorna a devenit|Totalul din ciornă/.test(x.text)).map((x) => [x.sus, x.jos]) });

  // ============================ ciorna cu „Pentru cine e”, inceputa pe alt curs
  const ciorne = (await A1.api("/api/oferte/ciorne")).ciorne;
  const veche = ciorne.find((c) => c.pentruCine === PENTRU_CINE);
  const veche2 = ciorne.find((c) => c.pentruCine === PENTRU_CINE_2);
  const azi = ciorne.find((c) => !c.pentruCine);
  v.verifica("datele de pornire: trei ciorne ale contului, două cu „Pentru cine e” (începute pe alt curs)", ciorne.length === 3 && Boolean(veche) && Boolean(veche2) && Boolean(azi), String(ciorne.length));
  const existent = (await A1.api(`/api/clienti?${new URLSearchParams({ nume: "Popescu Ion S32c" })}`)).clienti;
  await deschide(A1, veche.id);
  let p = await pagina(A1);
  const totalCiorna = p.total;
  v.verifica("pagina ciornei: „Treci la ofertă” e în rândul de sus, după „← Oferte”, „Află preț”, „Șterge ciorna”", p.titlu === "Ciornă" && p.butoane.join(" | ") === "← Oferte | Află preț | Șterge ciorna | Treci la ofertă", p.butoane.join(" | "));
  const contorInainte = await contor();
  v.verifica("„Treci la ofertă” deschide fereastra", await apasaTrecerea(A1));
  let f = await fereastra(A1);
  v.verifica("fereastra: titlul și lămurirea „aceleași câmpuri și aceleași reguli ca la «+ Ofertă nouă»”", f?.titlu === "Treci la ofertă" && /Aceleași câmpuri și aceleași reguli ca la „\+ Ofertă nouă”\./.test(f.text));
  v.verifica("câmpurile: telefonul, numele, adresa lucrării, localitatea, sursa clientului — numele și adresa lucrării obligatorii", f?.campuri.join(" | ") === "Telefon (obligatoriu la „Comandat”) | Nume * | Adresa lucrării * | Localitate | Sursa clientului" && f.obligatorii.join(" | ") === "Nume * | Adresa lucrării *", `${f?.campuri.join(" | ")} // ${f?.obligatorii.join(" | ")}`);
  v.verifica("reamintirea „Pentru cine e” — fără să completeze nimic în locul omului", f?.reamintire === `Pentru cine e: ${PENTRU_CINE}` && f.valori.Nume === "" && f.valori.Telefon === "", f?.reamintire);
  v.verifica("„Oferta primește”: numărul următor pe seria contului", f?.primeste[0] === `numărul ${numarul(contorInainte + 1)} — următorul pe seria ta`, f?.primeste[0]);
  v.verifica("„Oferta primește”: data de azi și cursul zilei", f?.primeste[1] === `data de azi, ${aziRo}, și cursul zilei, 5,3485`, f?.primeste[1]);
  // S33, pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12, (1)): randul arata si totalul de DUPA trecere
  const totalDupaAsteptat = (await A1.api(`/api/oferte/${veche.id}/treci-la-oferta`)).trecere?.totalDupaLei;
  const randPreturi = `prețurile recalculate la cursul acesta — ciorna era pe 5,0000 (totalul: ${totalCiorna.replace(/ lei$/, "")} → ${leiRo(Number(totalDupaAsteptat))}, +${leiRo(Math.round((Number(totalDupaAsteptat) - nr(totalCiorna)) * 100) / 100)})`;
  v.verifica("ciorna începută pe alt curs: prețurile se recalculează — cu cursul ciornei și cu totalul din ciornă și cel de după trecere alături", f?.primeste[2] === randPreturi, `${f?.primeste[2]} // așteptat: ${randPreturi}`);
  v.verifica("butoanele: „Înapoi la ciornă” și „Treci la ofertă →”", f?.butoane.join(" | ") === "Înapoi la ciornă | Treci la ofertă →", f?.butoane.join(" | "));
  v.verifica("pct. 11: în caseta „Oferta primește”, sub listă, scris la vedere: „După trecere nu mai e cale de întoarcere…” — text obișnuit (culoarea listei), fără bifă și fără buton", f?.faraIntoarcere?.text === FARA_INTOARCERE && f.faraIntoarcere.subLista && f.faraIntoarcere.culoare === f.faraIntoarcere.culoareLista && f.faraIntoarcere.controale === 0, JSON.stringify(f?.faraIntoarcere));
  v.verifica("pct. 11: cursorul ferestrei pornește în primul câmp — telefonul", f?.cursor === "Telefon (obligatoriu la „Comandat”)", f?.cursor);
  let c = await capt(A1, "c-01-m15-fereastra-treci-la-oferta");
  await capt(A1, "d-01-pct11-fereastra-nu-mai-e-cale-de-intoarcere-cursorul-in-telefon");
  v.verifica("390 px: fereastra încape în ecran", Boolean(c.f) && c.f.stanga >= 0 && c.f.dreapta <= c.f.ecran && c.f.paginaLat <= c.f.ecran, JSON.stringify(c.f && [c.f.stanga, c.f.dreapta, c.f.ecran, c.f.paginaLat]));

  // fara nume si adresa nu pleaca nimic; „Înapoi la ciornă” si Esc nu schimba nimic
  const cereri = [];
  A1.page.on("request", (r) => {
    if (r.method() === "POST" && /treci-la-oferta/.test(r.url())) cereri.push(r.url());
  });
  await clicPe(A1, ".actiuni-trecere button", "Treci la ofertă →");
  await pauza(700);
  f = await fereastra(A1);
  v.verifica("fără nume și fără adresa lucrării, „Treci la ofertă →” nu trimite nimic; fereastra rămâne", Boolean(f) && f.necompletate === 2 && cereri.length === 0, `${f?.necompletate} / ${cereri.length}`);
  await clicPe(A1, ".actiuni-trecere button", "Înapoi la ciornă");
  await pauza(500);
  const dupaInapoi = (await A1.api(`/api/oferte/${veche.id}`)).oferta;
  v.verifica("„Înapoi la ciornă” închide fereastra: tot ciornă, niciun număr consumat", (await fereastra(A1)) === null && dupaInapoi.ciorna === true && (await contor()) === contorInainte && (await pagina(A1)).titlu === "Ciornă");
  await apasaTrecerea(A1);
  await A1.page.keyboard.press("Escape");
  await pauza(500);
  v.verifica("Esc închide și el fereastra, fără nimic schimbat", (await fereastra(A1)) === null && (await A1.api(`/api/oferte/${veche.id}`)).oferta.ciorna === true && (await contor()) === contorInainte);

  // telefonul unui client existent il propune; alegerea leaga oferta de el
  await apasaTrecerea(A1);
  await (await camp(A1, "Telefon")).type("0744 320 033");
  await asteapta(async () => ((await fereastra(A1))?.sugestii.length ?? 0) > 0, 10000);
  f = await fereastra(A1);
  v.verifica("telefonul unui client existent îl propune (numele, telefonul, localitatea)", f?.sugestii.length === 1 && f.sugestii[0] === "Popescu Ion S32c · 0744 320 033 · Golești", f?.sugestii.join(" | "));
  await A1.page.evaluate(() => document.querySelector(".fundal-dialog .lista-sugestii li")?.click());
  await pauza(600);
  await (await camp(A1, "Sursa clientului")).type("client vechi");
  f = await fereastra(A1);
  v.verifica("alegerea completează numele, adresa lucrării și localitatea și spune că oferta se leagă de clientul existent", f?.valori.Nume === "Popescu Ion S32c" && f.valori.Adresa === "Str. Viilor nr. 12" && f.valori.Localitate === "Golești" && f.legare.startsWith("Oferta se leagă de clientul existent Popescu Ion S32c · 0744 320 033;"), `${JSON.stringify(f?.valori)} // ${f?.legare}`);
  await capt(A1, "c-02-m15-fereastra-clientul-existent-propus");
  const numarAratat = numarul(contorInainte + 1);
  // BUG-35: pagina e derulata in jos in clipa trecerii
  const derulatDesktop = await deruleaza(A1);
  await pauza(300);
  await clicPe(A1, ".actiuni-trecere button", "Treci la ofertă →");
  await asteapta(async () => (await fereastra(A1)) === null && (await pagina(A1)).titlu !== "Ciornă", 20000);
  await pauza(1500);
  p = await pagina(A1);
  v.verifica("după trecere pagina rămâne pe loc și e pagina unei oferte: numărul arătat în fereastră, clientul, statusurile, „Prețuri și documente”, „Salvează”", p.titlu === numarAratat && p.cale === `/oferte/${veche.id}` && p.client === "Popescu Ion S32c · Golești" && p.statusuri && !p.lamurire && p.file[2] === "Prețuri și documente" && p.butoane.includes("Salvează") && !p.butoane.includes("Treci la ofertă"), JSON.stringify([p.titlu, p.client, p.statusuri, p.file[2], p.butoane]));
  v.verifica("pagina o spune: „Ciorna a devenit oferta …, «În lucru»”", p.mesaje.some((m) => m.startsWith(`ok: Ciorna a devenit oferta ${numarAratat}, „În lucru”`)), p.mesaje.join(" || "));
  v.verifica("pct. 12: totalul de după trecere arătat în fereastră e cel pe care îl are oferta după trecere", p.total === leiRo(Number(totalDupaAsteptat)), `${p.total} / ${totalDupaAsteptat}`);
  const diferenta = Math.round((nr(p.total) - nr(totalCiorna)) * 100) / 100;
  const asteptat = `Totalul din ciornă era ${totalCiorna}; pe cursul de azi e ${p.total} (+${leiRo(diferenta)}).`;
  const totalSpus = p.mesaje.find((m) => /Totalul din ciornă era/.test(m)) ?? "";
  v.verifica("totalul din ciornă față de cel de azi, spus o dată, sus (pct. 8) — cu amândouă sumele și diferența", diferenta > 0 && totalSpus === `avertizare: ${asteptat} Am văzut`, `${totalSpus} // așteptat: ${asteptat}`);
  const o = (await A1.api(`/api/oferte/${veche.id}`)).oferta;
  const dupaClienti = (await A1.api(`/api/clienti?${new URLSearchParams({ nume: "Popescu Ion S32c" })}`)).clienti;
  v.verifica("în bază: ofertă „În lucru” cu numărul următor, legată de clientul existent (niciun client nou), sursa clientului, data și cursul zilei, fără „Pentru cine e”", o.ciorna === false && o.status === "IN_LUCRU" && o.numarComplet === numarAratat && existent.length === 1 && dupaClienti.length === 1 && o.client.id === existent[0].id && o.sursaClient === "client vechi" && o.curs.cursBnr === "5.3485" && !o.pentruCine && (await contor()) === contorInainte + 1, JSON.stringify([o.status, o.numarComplet, o.client.id === existent[0]?.id, o.sursaClient, o.curs.cursBnr]));
  v.verifica("o singură cerere de trecere a plecat spre server", cereri.length === 1, String(cereri.length));
  v.verifica("BUG-35, desktop: pagina era derulată în jos; după trecere a urcat la începutul filei Produse", derulatDesktop > 300 && p.scroll === 0 && (await A1.page.evaluate(() => window.location.hash)) === "#produse", `${derulatDesktop} -> ${p.scroll}`);
  v.verifica("BUG-35, desktop: mesajul trecerii și mențiunea totalului sunt în ecran (sub rândurile fixe, întregi)", inEcran(p, /^Ciorna a devenit oferta/) && inEcran(p, /^Totalul din ciornă era/), unde(p));
  await A1.captura("d-02-bug35-desktop-dupa-trecere-mesajele-la-vedere");
  c = await capt(A1, "c-03-m15-oferta-dupa-trecere-totalul-din-ciorna");
  v.verifica("390 px: oferta de după trecere nu iese din ecran", c.p.paginaLat <= c.p.ecran && c.p.fix <= c.p.ecran, JSON.stringify([c.p.paginaLat, c.p.fix, c.p.ecran]));
  await clicPe(A1, ".mesaj button", "Am văzut");
  await pauza(400);
  v.verifica("„Am văzut” închide mențiunea totalului", !(await pagina(A1)).mesaje.some((m) => /Totalul din ciornă era/.test(m)));
  await A1.page.reload({ waitUntil: "networkidle0" });
  await A1.page.waitForSelector(".rand-oferta h1", { timeout: 20000 });
  await pauza(1200);
  p = await pagina(A1);
  v.verifica("la redeschiderea ofertei mențiunea nu mai apare (se spune o singură dată)", p.titlu === numarAratat && !p.mesaje.some((m) => /Totalul din ciornă era|Ciorna a devenit/.test(m)), p.mesaje.join(" || "));
  await A1.page.click("#tab-generale");
  await pauza(900);
  const generale = await A1.page.evaluate(() => {
    const g = document.querySelector("#fila-generale");
    return { text: (g?.textContent ?? "").replace(/\s+/g, " "), campuri: [...(g?.querySelectorAll("label.camp") ?? [])].map((l) => (l.querySelector("span")?.textContent ?? "").trim()), nume: [...(g?.querySelectorAll("label.camp") ?? [])].find((l) => /^Nume/.test(l.textContent ?? ""))?.querySelector("input")?.value ?? "" };
  });
  v.verifica("fila Date generale e cea a unei oferte: clientul completat, fără „Pentru cine e”", generale.nume === "Popescu Ion S32c" && !generale.campuri.some((x) => /Pentru cine e/.test(x)) && !/Clientul se completează la „Treci la ofertă”/.test(generale.text), generale.nume);
  await A1.captura("c-04-m15-oferta-dupa-trecere-date-generale");
  await A1.mergi("/oferte", ".antet-pagina");
  await pauza(800);
  const lista = await A1.page.evaluate(() => ({ primul: (document.querySelector("table tbody tr")?.textContent ?? "").replace(/\s+/g, " "), ciorne: Number(document.querySelector(".ciornele-mele .numar-ciorne")?.textContent ?? "0") }));
  v.verifica("oferta e în lista de oferte, „În lucru”; în „Ciornele mele” au rămas două", lista.primul.includes(numarAratat) && /Popescu Ion S32c/.test(lista.primul) && /În lucru/.test(lista.primul) && lista.ciorne === 2, `${lista.primul.slice(0, 100)} / ${lista.ciorne}`);

  // ============================ BUG-35 pe telefon: ciorna pe alt curs, pagina derulata in jos inaintea trecerii
  await A1.page.setViewport({ width: 390, height: 844 });
  await deschide(A1, veche2.id);
  const totalVeche2 = (await pagina(A1)).total;
  const contorDerulat = await contor();
  let derulatTelefon = await deruleaza(A1);
  await pauza(400);
  await A1.captura("d-03-bug35-telefon-pagina-derulata-inaintea-trecerii-390");
  await apasaTrecerea(A1);
  f = await fereastra(A1);
  v.verifica("390 px: rândul „nu mai e cale de întoarcere” e în fereastră, sub listă; cursorul e în telefon; fereastra încape în ecran", f?.faraIntoarcere?.text === FARA_INTOARCERE && f.faraIntoarcere.subLista && f.cursor === "Telefon (obligatoriu la „Comandat”)" && f.reamintire === `Pentru cine e: ${PENTRU_CINE_2}` && f.stanga >= 0 && f.dreapta <= f.ecran && f.paginaLat <= f.ecran, JSON.stringify([f?.faraIntoarcere?.text, f?.cursor, f?.dreapta, f?.ecran]));
  await (await camp(A1, "Nume")).type("Probă S32c Derulat");
  await (await camp(A1, "Adresa lucrării")).type("Str. Derulată 35");
  await pauza(500);
  derulatTelefon = await deruleaza(A1);
  await pauza(300);
  await clicPe(A1, ".actiuni-trecere button", "Treci la ofertă →");
  await asteapta(async () => (await fereastra(A1)) === null && (await pagina(A1)).titlu !== "Ciornă", 20000);
  await pauza(1500);
  p = await pagina(A1);
  const diferenta2 = Math.round((nr(p.total) - nr(totalVeche2)) * 100) / 100;
  v.verifica("BUG-35, 390 px: pagina era derulată în jos; după trecere a urcat la începutul filei Produse", derulatTelefon > 300 && p.scroll === 0 && p.titlu === numarul(contorDerulat + 1) && (await A1.page.evaluate(() => window.location.hash)) === "#produse", `${derulatTelefon} -> ${p.scroll}`);
  v.verifica("BUG-35, 390 px: mesajul trecerii și mențiunea totalului sunt în ecran (sub rândurile fixe, întregi)", inEcran(p, /^Ciorna a devenit oferta/) && inEcran(p, /^Totalul din ciornă era/) && diferenta2 > 0 && p.mesaje.includes(`avertizare: Totalul din ciornă era ${totalVeche2}; pe cursul de azi e ${p.total} (+${leiRo(diferenta2)}). Am văzut`), unde(p));
  v.verifica("390 px: oferta de după trecere nu iese din ecran", p.paginaLat <= p.ecran && p.fix <= p.ecran, JSON.stringify([p.paginaLat, p.fix, p.ecran]));
  await A1.captura("d-04-bug35-telefon-dupa-trecere-mesajele-la-vedere-390");

  // ============================ pe telefon: a treia ciorna (acelasi curs), client nou fara telefon
  await deschide(A1, azi.id);
  p = await pagina(A1);
  const totalAzi = p.total;
  v.verifica("390 px: în rândul de sus rămân la vedere „⋯” și „Treci la ofertă”; bara nu iese din ecran", p.butoane.join(" | ") === "⋯ | Treci la ofertă" && p.fix <= p.ecran && p.paginaLat <= p.ecran, `${p.butoane.join(" | ")} // ${JSON.stringify([p.fix, p.paginaLat, p.ecran])}`);
  await A1.captura("c-05-m15-ciorna-telefon-treci-la-oferta-in-bara-390");
  // un rand incomplet (lungime fara bucati) opreste trecerea si duce la rand
  const lungime = await A1.page.$('input[aria-label="Lungime poziția 2"]');
  await lungime.type("3");
  await A1.page.keyboard.press("Tab");
  await pauza(600);
  await clicPe(A1, ".rand-oferta-dreapta button", "Treci la ofertă");
  await pauza(1500);
  p = await pagina(A1);
  v.verifica("un rând incomplet oprește trecerea: fereastra nu se deschide, pagina spune ce e de făcut", (await fereastra(A1)) === null && p.mesaje.some((m) => /^eroare: .*Completează rândul sau golește-l, apoi reia „Treci la ofertă”\.$/.test(m)), p.mesaje.join(" || "));
  await scrieIn(A1.page, await A1.page.$('input[aria-label="Lungime poziția 2"]'), "");
  await A1.page.keyboard.press("Tab");
  await asteapta(async () => (await pagina(A1)).stare === "salvat", 15000);
  await pauza(600);
  const contorTelefon = await contor();
  v.verifica("cu rândul golit, „Treci la ofertă” deschide fereastra", await apasaTrecerea(A1));
  f = await fereastra(A1);
  v.verifica("ciorna de azi: „prețurile rămân cele din ciornă — cursul e același”; fără reamintire (n-are „Pentru cine e”)", f?.primeste[2] === "prețurile rămân cele din ciornă — cursul e același" && f.reamintire === "" && f.primeste[0] === `numărul ${numarul(contorTelefon + 1)} — următorul pe seria ta`, JSON.stringify(f?.primeste));
  v.verifica("390 px: fereastra încape în ecran", f.stanga >= 0 && f.dreapta <= f.ecran && f.paginaLat <= f.ecran, JSON.stringify([f.stanga, f.dreapta, f.ecran, f.paginaLat]));
  await (await camp(A1, "Nume")).type("Probă S32c Telefon");
  await (await camp(A1, "Adresa lucrării")).type("Str. Telefonului 3");
  await (await camp(A1, "Localitate")).type("Panciu");
  await pauza(700);
  await A1.page.evaluate(() => document.querySelector(".fundal-dialog .actiuni-trecere")?.scrollIntoView({ block: "end" }));
  await pauza(300);
  await A1.captura("c-06-m15-fereastra-pe-telefon-390");
  const derulatAzi = await deruleaza(A1);
  await pauza(300);
  await clicPe(A1, ".actiuni-trecere button", "Treci la ofertă →");
  await asteapta(async () => (await fereastra(A1)) === null && (await pagina(A1)).titlu !== "Ciornă", 20000);
  await pauza(1500);
  p = await pagina(A1);
  const o2 = (await A1.api(`/api/oferte/${azi.id}`)).oferta;
  v.verifica("pe telefon: ciorna devine ofertă, cu client nou fără telefon; același total, deci nicio mențiune despre total", p.titlu === numarul(contorTelefon + 1) && p.total === totalAzi && !p.mesaje.some((m) => /Totalul din ciornă era/.test(m)) && p.mesaje.some((m) => /Ciorna a devenit oferta/.test(m)) && o2.ciorna === false && o2.client.nume === "Probă S32c Telefon" && !o2.client.telefon && o2.adresaLucrarii === "Str. Telefonului 3", JSON.stringify([p.titlu, p.total, totalAzi, o2.client.nume]));
  v.verifica("390 px: oferta de după trecere nu iese din ecran", p.paginaLat <= p.ecran && p.fix <= p.ecran, JSON.stringify([p.paginaLat, p.fix, p.ecran]));
  v.verifica("BUG-35, 390 px, același curs: pagina urcă și fără mențiunea totalului — mesajul trecerii e în ecran", derulatAzi > 300 && p.scroll === 0 && inEcran(p, /^Ciorna a devenit oferta/), unde(p));
  await A1.captura("c-07-m15-oferta-dupa-trecere-pe-telefon-390");
  await A1.page.setViewport({ width: 1366, height: 900 });
  const faraCiorne = await A1.api("/api/oferte/ciorne");
  v.verifica("contul nu mai are ciorne: toate trei au devenit oferte, cu numere la rând", faraCiorne.numar === 0 && (await contor()) === contorInainte + 3, `${faraCiorne.numar} / ${await contor()}`);

  // ============================ contul fara serie
  const aLui = (await FS.api("/api/oferte/ciorne")).ciorne[0];
  await deschide(FS, aLui.id);
  await apasaTrecerea(FS);
  f = await fereastra(FS);
  v.verifica("contul fără serie: fereastra îi spune mesajul de azi, fără număr, cu „Treci la ofertă →” oprit", Boolean(f) && f.mesaje.some((m) => m.startsWith(FARA_SERIE)) && !f.primeste.some((x) => /următorul pe seria ta/.test(x)) && f.butoane.join(" | ") === "Înapoi la ciornă | Treci la ofertă → (oprit)", `${f?.mesaje.join(" | ")} // ${f?.butoane.join(" | ")}`);
  v.verifica("pct. 11: contului fără serie rândul „nu mai e cale de întoarcere” nu i se arată", Boolean(f) && f.faraIntoarcere === null && !f.text.includes("nu mai e cale de întoarcere"));
  await capt(FS, "c-08-m15-fereastra-contul-fara-serie");
  await FS.captura("d-05-pct11-contul-fara-serie-fara-randul-de-intoarcere");
  await clicPe(FS, ".actiuni-trecere button", "Înapoi la ciornă");
  await pauza(400);
  v.verifica("ciorna contului fără serie rămâne ciornă, în „Ciornele mele”", (await FS.api(`/api/oferte/${aLui.id}`)).oferta.ciorna === true && (await FS.api("/api/oferte/ciorne")).numar === 1);

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
