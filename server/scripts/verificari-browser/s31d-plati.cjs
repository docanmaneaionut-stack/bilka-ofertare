// S31, oprirea 4 (docs/MODIFICARI-S31.md v1.9, M16 si M17; „Decizii la planul S31” pct. 10 si 16), pe instanta de
// pe BAZA DE TEST (datele lasate de tests/com-s31d.test.ts: oferta „Probă S31d Browser”, gata de „Comandat”, cu
// avans 4.000 lei din 17.000; comanda „Probă S31d Fără Metodă”, fara metoda de plata):
//   M16 - „Comandat”: fereastra paginii cu „e ireversibil…” si campul optional „Metoda de plată” (in locul
//         intrebarii browserului); metoda comenzii in coloana „Încasat” si sub lista de incasari (S37), schimbata
//         de agentul comenzii si de Administratorul firmei; metoda pe fiecare suma, la notare si la confirmarea
//         avansului propus; campul din „+ Comandă manuală”; fisa soferului pe cele trei cazuri; lista
//         „metoda_plata” in Zona tehnica -> Referinte.
//   M17 - cele trei bife (Avans · Plată parțială · Rest de plată) completeaza „Ce reprezintă”; „Rest de plată” pe
//         o suma necompletata pune restul; sub suma, cat ramane dupa incasare; in lista, felul si metoda langa suma.
// Desktop si 390 px. Folosire: node s31d-plati.cjs <adresa> <parola> <folder-capturi>
const fs = require("fs");
const path = require("path");
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s31d@exemplu.local";
const NUMERAR = "numerar";
const CARD = "card";
const TRANSFER = "transfer bancar (OP)";
const COMANDAT = "Comandat";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu agentul de test", A.ok);
  // intrebarea browserului nu mai are voie sa apara la „Comandat”: orice fereastra a browserului se numara
  let ferestreBrowser = 0;
  A.page.on("dialog", () => {
    ferestreBrowser += 1;
  });

  const q = (o) => new URLSearchParams(o).toString();
  // aceeasi captura pe desktop si pe telefon (390 px, fara reincarcarea paginii); "pregateste" readuce in cadru ce trebuie vazut
  const capt = async (ses, nume, pregateste) => {
    if (pregateste) await pregateste();
    await ses.captura(nume);
    await ses.page.setViewport({ width: 390, height: 844 });
    await pauza(500);
    if (pregateste) await pregateste();
    await ses.captura(`${nume}-390`);
    await ses.page.setViewport({ width: 1366, height: 900 });
    await pauza(400);
  };
  const inCadru = (ses, selector, bloc = "center") => async () => {
    await ses.page.evaluate((s, b) => document.querySelector(s)?.scrollIntoView({ block: b }), selector, bloc);
    await pauza(300);
  };
  const latimi = (ses) => ses.page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth }));
  const text = (ses, selector) => ses.page.evaluate((s) => (document.querySelector(s)?.innerText ?? "").replace(/\s+/g, " ").trim(), selector);
  const apasa = async (ses, selector, eticheta) => {
    const ok = await ses.page.evaluate(
      (s, t) => {
        const b = [...document.querySelectorAll(`${s} button`)].find((x) => x.textContent.trim() === t);
        if (b) b.click();
        return Boolean(b);
      },
      selector,
      eticheta,
    );
    await pauza(900);
    return ok;
  };
  const apasate = (ses, selector) => ses.page.evaluate((s) => [...document.querySelectorAll(`${s} button[aria-pressed="true"]`)].map((b) => b.textContent.trim()), selector);
  const butoane = (ses, selector) => ses.page.evaluate((s) => [...document.querySelectorAll(`${s} button`)].map((b) => b.textContent.trim()), selector);
  const grup = (nume) => `[role="group"][aria-label="${nume}"]`;
  const camp = async (ses, radacina, eticheta) =>
    (
      await ses.page.evaluateHandle(
        (r, e) => {
          const l = [...document.querySelectorAll(`${r} label.camp`)].find((x) => (x.querySelector("span")?.innerText ?? "").trim().startsWith(e));
          return l?.querySelector("input, select, textarea") ?? null;
        },
        radacina,
        eticheta,
      )
    ).asElement();

  // ============================ M16: „Comandat” - fereastra paginii, cu metoda de plata
  const oferta = ((await A.api(`/api/oferte?${q({ q: "Probă S31d Browser" })}`)).oferte ?? [])[0];
  if (!oferta) throw new Error("oferta „Probă S31d Browser” lipseste - ruleaza intai tests/com-s31d.test.ts");
  await A.page.goto(`${BAZA}/oferte/${oferta.id}`, { waitUntil: "networkidle0" });
  await A.page.waitForSelector(".rand-statusuri", { timeout: 20000 });
  await pauza(2000);
  const DIALOG = `[role="dialog"][aria-label="${COMANDAT}"]`;
  const apasaStatus = async (eticheta) => {
    await A.page.evaluate(() => window.scrollTo(0, 0));
    await A.page.evaluate((t) => [...document.querySelectorAll(".rand-statusuri button")].find((b) => b.textContent.trim() === t)?.click(), eticheta);
    await pauza(1500);
  };
  await apasaStatus(COMANDAT);
  await A.page.waitForSelector(DIALOG, { timeout: 10000 });
  const textDialog = await text(A, DIALOG);
  v.verifica("M16: la „Comandat” apare fereastra paginii, cu textul „e ireversibil…” — nu întrebarea browserului", textDialog.includes("„Comandat” e ireversibil: oferta se îngheață (produse, cantități, prețuri), rezultatul se salvează și se creează rândul de comandă.") && ferestreBrowser === 0, `ferestre ale browserului: ${ferestreBrowser}`);
  v.verifica("M16: fereastra are câmpul opțional „Metoda de plată”, cu cele trei metode din listă, niciuna aleasă", JSON.stringify(await butoane(A, `${DIALOG} ${grup("Metoda de plată (opțional)")}`)) === JSON.stringify([NUMERAR, CARD, TRANSFER]) && (await apasate(A, DIALOG)).length === 0);
  v.verifica("M16: e o singură fereastră deschisă", (await A.page.$$('.fundal-dialog[role="dialog"]')).length === 1);
  const pe = await A.page.evaluate(() => document.activeElement?.tagName ?? "");
  await A.page.keyboard.press("Enter");
  await pauza(800);
  v.verifica("M16: Enter nu confirmă de la sine — fereastra rămâne, oferta nu e comandată", pe !== "BUTTON" && Boolean(await A.page.$(DIALOG)) && (await A.api(`/api/oferte/${oferta.id}`)).oferta.status !== "COMANDAT", `cursorul era pe ${pe}`);
  await capt(A, "h-01-m16-comandat-fereastra-cu-metoda-de-plata");
  // 390 px fara reincarcarea paginii (trecerea pe „telefon” a sesiunii reincarca pagina si fereastra s-ar inchide)
  await A.page.setViewport({ width: 390, height: 844 });
  await pauza(500);
  const latDialog = await A.page.evaluate((d) => {
    const r = document.querySelector(`${d} .dialog`)?.getBoundingClientRect();
    return { pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth, stanga: r ? Math.round(r.left) : null, dreapta: r ? Math.round(r.right) : null };
  }, DIALOG);
  // fereastra si pagina de sub ea (bara fixa a ofertei iesea cu 4 px din latimea de 390 - V14, corectat la S32)
  v.verifica("telefon (390 px): fereastra de la „Comandat” încape în ecran", latDialog.pagina <= latDialog.ecran + 1 && latDialog.stanga !== null && latDialog.stanga >= 0 && latDialog.dreapta <= latDialog.ecran, JSON.stringify(latDialog));
  await A.page.setViewport({ width: 1366, height: 900 });
  await pauza(400);

  await apasa(A, DIALOG, "Renunță");
  v.verifica("M16: „Renunță” închide fereastra și nu schimbă statusul", !(await A.page.$(DIALOG)) && (await A.api(`/api/oferte/${oferta.id}`)).oferta.status !== "COMANDAT");

  await apasaStatus(COMANDAT);
  await A.page.waitForSelector(DIALOG, { timeout: 10000 });
  await apasa(A, `${DIALOG} ${grup("Metoda de plată (opțional)")}`, TRANSFER);
  v.verifica("M16: un clic alege metoda", JSON.stringify(await apasate(A, DIALOG)) === JSON.stringify([TRANSFER]));
  await capt(A, "h-02-m16-comandat-metoda-aleasa");
  await apasa(A, DIALOG, "Pune „Comandat”");
  await asteapta(async () => (await A.api(`/api/oferte/${oferta.id}`)).oferta.status === "COMANDAT", 15000);
  const comandata = (await A.api(`/api/oferte/${oferta.id}`)).oferta;
  const cmd = ((await A.api(`/api/comenzi?${q({ q: "Probă S31d Browser" })}`)).comenzi ?? [])[0];
  v.verifica("M16: oferta e „Comandat”, iar comanda a primit metoda aleasă; nicio fereastră a browserului pe drum", comandata.status === "COMANDAT" && cmd?.metodaPlata === TRANSFER && ferestreBrowser === 0, `metoda comenzii: ${cmd?.metodaPlata}`);

  // ============================ comenzile: Administratorul firmei
  const AD = await conectat(browser, BAZA, `admin1${S}`, PAROLA, CAPTURI);
  const deschideComanda = async (ses, numar) => {
    await ses.page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
    await pauza(600);
    await ses.page.type('input[type=search], input[placeholder^="Caută"]', numar);
    await pauza(1200);
    const rand = (await ses.page.evaluateHandle((nr) => [...document.querySelectorAll("table tbody tr")].find((r) => r.innerText.includes(nr)), numar)).asElement();
    const b = (await rand.evaluateHandle((r) => [...r.querySelectorAll("button")].find((x) => x.textContent.includes("Deschide")))).asElement();
    await b.click();
    await ses.page.waitForSelector(".casete-comanda");
    await pauza(900);
    await ses.page.evaluate(() => {
      for (const s of document.querySelectorAll(".casete-comanda section.caseta")) if ((s.querySelector("h4")?.textContent ?? "").toLowerCase().startsWith("încasări")) s.id = "caseta-incasari";
    });
  };
  const marcheaza = (ses) =>
    ses.page.evaluate(() => {
      for (const s of document.querySelectorAll(".casete-comanda section.caseta")) if ((s.querySelector("h4")?.textContent ?? "").toLowerCase().startsWith("încasări")) s.id = "caseta-incasari";
    });
  const randTabel = (ses, numar) => ses.page.evaluate((nr) => ([...document.querySelectorAll("table tbody tr")].find((r) => r.innerText.includes(nr) && !r.classList.contains("detaliu-comanda"))?.innerText ?? "").replace(/\s+/g, " "), numar);
  const C = "#caseta-incasari";
  const detaliu = async (ses, id) => (await ses.api(`/api/comenzi/${id}`)).comanda;
  const randuriIncasari = (ses) => ses.page.evaluate(() => [...document.querySelectorAll("#caseta-incasari table.tabel-incasari tr")].map((r) => r.innerText.replace(/\s+/g, " ").trim()));

  await deschideComanda(AD, cmd.numarComplet);
  v.verifica("M16 (propunere): în tabelul de comenzi, coloana „Încasat” arată metoda comenzii pe rândul mic", /plată: transfer bancar \(OP\)/.test(await randTabel(AD, cmd.numarComplet)));
  await AD.page.evaluate(() => window.scrollTo(0, 0));
  await capt(AD, "h-03-m16-tabelul-de-comenzi-metoda-in-coloana-incasat");
  const metodaSus = await AD.page.evaluate(() => {
    const m = document.querySelector("#caseta-incasari .metoda-comenzii");
    const t = document.querySelector("#caseta-incasari table.tabel-incasari");
    return { text: (m?.innerText ?? "").replace(/\s+/g, " "), sub: Boolean(m && t && m.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_PRECEDING) };
  });
  v.verifica("M16: în caseta Încasări, „Metoda de plată” a comenzii stă sub listă (S37, M25)", /Metoda de plată: transfer bancar \(OP\)/.test(metodaSus.text) && metodaSus.sub, metodaSus.text);
  let randuri = await randuriIncasari(AD);
  v.verifica("M17: avansul propus la „Comandat” are singur felul „Avans” și încă nicio metodă", randuri.length === 1 && /4\.000,00 lei Avans/.test(randuri[0]) && /propusă — de confirmat/.test(randuri[0]) && !/numerar|card|transfer/.test(randuri[0]), randuri[0]);

  // ---- confirmarea avansului, cu metoda lui
  await apasa(AD, `${C} table.tabel-incasari`, "Confirmă");
  const G_CONFIRMARE = `${C} ${grup("Metoda sumei confirmate")}`;
  v.verifica("M16: la confirmarea avansului se alege metoda sumei, din cele trei; nimic ales de la sine", JSON.stringify(await butoane(AD, G_CONFIRMARE)) === JSON.stringify([NUMERAR, CARD, TRANSFER]) && (await apasate(AD, G_CONFIRMARE)).length === 0);
  await apasa(AD, G_CONFIRMARE, NUMERAR);
  await capt(AD, "h-04-m16-confirmarea-avansului-cu-metoda", inCadru(AD, C, "start"));
  await apasa(AD, `${C} table.tabel-incasari`, "Confirmă încasarea");
  await asteapta(async () => (await detaliu(AD, cmd.id)).incasari[0].stare === "CONFIRMATA");
  await pauza(900);
  await marcheaza(AD);
  randuri = await randuriIncasari(AD);
  v.verifica("M16: avansul confirmat apare „4.000,00 lei · Avans · numerar”, iar restul e 13.000,00 lei", /4\.000,00 lei Avans numerar/.test(randuri[0]) && /Rest de încasat\s+13\.000,00 lei/.test(await text(AD, C)), randuri[0]);

  // ---- o suma noua: 5.000 → „Plată parțială” → „card”
  const FORM = `${C} form.formular-incasare`;
  // S37 (M25): formularul se deschide din buton
  await apasa(AD, C, "+ Notează o încasare");
  const G_FEL = `${FORM} ${grup("Felul încasării")}`;
  const G_METODA = `${FORM} ${grup("Metoda încasării")}`;
  v.verifica("M17: lângă sumă sunt cele trei bife — Avans · Plată parțială · Rest de plată —, niciuna aleasă", JSON.stringify(await butoane(AD, G_FEL)) === JSON.stringify(["Avans", "Plată parțială", "Rest de plată"]) && (await apasate(AD, G_FEL)).length === 0);
  v.verifica("M16: metoda unei sume noi pornește de la cea a comenzii", JSON.stringify(await apasate(AD, G_METODA)) === JSON.stringify([TRANSFER]));
  const valoare = async (eticheta) => (await camp(AD, FORM, eticheta)).evaluate((e) => e.value);
  await scrieIn(AD.page, await camp(AD, FORM, "Suma"), "5000");
  await apasa(AD, G_FEL, "Avans");
  const dupaAvans = await valoare("Ce reprezintă");
  await apasa(AD, G_FEL, "Plată parțială");
  v.verifica("M17: bifa completează singură „Ce reprezintă”; se alege cel mult una", dupaAvans === "Avans" && (await valoare("Ce reprezintă")) === "Plată parțială" && JSON.stringify(await apasate(AD, G_FEL)) === JSON.stringify(["Plată parțială"]));
  await apasa(AD, G_METODA, CARD);
  v.verifica("M17 (propunere): sub sumă se vede cât rămâne după încasare", /rămâne după această încasare: 8\.000,00 lei/.test(await text(AD, FORM)), await text(AD, `${FORM} .ramane-dupa`));
  await capt(AD, "h-05-m17-suma-noua-cu-bifa-si-metoda", inCadru(AD, FORM, "center"));
  await apasa(AD, FORM, "Salvează: 5.000,00 lei · card");
  await asteapta(async () => (await detaliu(AD, cmd.id)).incasari.length === 2);
  await pauza(900);
  await marcheaza(AD);
  randuri = await randuriIncasari(AD);
  const dupaPartiala = await detaliu(AD, cmd.id);
  v.verifica("M16 + M17: suma se notează „5.000,00 lei · Plată parțială · card”; metoda comenzii rămâne transfer bancar (OP)", /5\.000,00 lei Plată parțială card/.test(randuri[1]) && dupaPartiala.incasari[1].ceReprezinta === "Plată parțială" && dupaPartiala.metodaPlata === TRANSFER && dupaPartiala.incasare.restLei === "8000.00", randuri[1]);
  v.verifica("M17: textul egal cu numele felului nu se repetă în rând", (randuri[1].match(/Plată parțială/g) ?? []).length === 1);
  v.verifica("S37: după salvare formularul se închide", !(await AD.page.$(FORM)));
  await apasa(AD, C, "+ Notează o încasare");
  v.verifica("M16: după salvare formularul se golește, iar metoda revine la cea a comenzii", (await valoare("Suma")) === "" && (await apasate(AD, G_FEL)).length === 0 && JSON.stringify(await apasate(AD, G_METODA)) === JSON.stringify([TRANSFER]));
  await capt(AD, "h-06-m16-m17-lista-cu-felul-si-metoda-langa-suma", inCadru(AD, C, "start"));

  // ---- „Rest de plată” pe o suma necompletata
  await apasa(AD, G_FEL, "Rest de plată");
  v.verifica("M17 (propunere): „Rest de plată” pe o sumă necompletată pune restul de încasat (8000,00); sub sumă: rămâne 0,00 lei", (await valoare("Suma")) === "8000,00" && (await valoare("Ce reprezintă")) === "Rest de plată" && /rămâne după această încasare: 0,00 lei/.test(await text(AD, FORM)), await valoare("Suma"));
  await capt(AD, "h-07-m17-rest-de-plata-pune-restul", inCadru(AD, FORM, "center"));
  await AD.telefon();
  await pauza(600);
  await AD.page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
  await pauza(800);
  const latTabel = await latimi(AD);
  v.verifica("telefon (390 px): pagina comenzilor nu iese din ecran", latTabel.pagina <= latTabel.ecran + 1, JSON.stringify(latTabel));
  await AD.desktop();
  await pauza(400);

  // ============================ fisa soferului: cele trei cazuri
  const fara = ((await AD.api(`/api/comenzi?${q({ q: "Probă S31d Fără Metodă" })}`)).comenzi ?? [])[0];
  if (!fara) throw new Error("comanda „Probă S31d Fără Metodă” lipseste - ruleaza intai tests/com-s31d.test.ts");
  const fisa = async () => {
    await AD.page.goto(`${BAZA}/comenzi/fisa-soferului?c=${cmd.id},${fara.id}`, { waitUntil: "networkidle0" });
    await pauza(900);
    return AD.page.evaluate(() => [...document.querySelectorAll(".incasare-fisa")].map((p) => ({ text: p.innerText.replace(/\s+/g, " ").trim(), mare: Boolean(p.querySelector(".numar-mare")) })));
  };
  let f = await fisa();
  v.verifica("M16, fișa șoferului — transfer bancar: „Rest: 8.000,00 lei · transfer bancar (OP) — nu se încasează la livrare”, fără evidențiere", f[0]?.text === "Rest: 8.000,00 lei · transfer bancar (OP) — nu se încasează la livrare" && f[0].mare === false, JSON.stringify(f[0]));
  v.verifica("M16, fișa șoferului — fără metodă: „De încasat: 17.000,00 lei”, mare, ca până acum", f[1]?.text === "De încasat: 17.000,00 lei" && f[1].mare === true, JSON.stringify(f[1]));
  await capt(AD, "h-08-m16-fisa-soferului-transfer-si-fara-metoda", inCadru(AD, ".incasare-fisa"));
  if (CAPTURI) {
    const pdf = await AD.page.evaluate(async (comenzi) => {
      const r = await fetch("/api/comenzi/fisa-soferului/pdf", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comenzi }) });
      const b = new Uint8Array(await r.arrayBuffer());
      let s = "";
      for (const x of b) s += String.fromCharCode(x);
      return { status: r.status, tip: r.headers.get("content-type"), date: btoa(s) };
    }, [cmd.id, fara.id]);
    v.verifica("M16: PDF-ul fișei șoferului se generează", pdf.status === 200 && /pdf/.test(pdf.tip ?? ""));
    if (pdf.status === 200) fs.writeFileSync(path.join(CAPTURI, "h-08-m16-fisa-soferului-transfer-si-fara-metoda.pdf"), Buffer.from(pdf.date, "base64"));
  }

  // ---- agentul comenzii schimba metoda in „numerar” (clientul plateste restul la livrare)
  await deschideComanda(A, cmd.numarComplet);
  v.verifica("M16: agentul comenzii nu notează încasări, dar are „Schimbă” la metoda de plată", !(await A.page.$(`${C} form.formular-incasare`)) && (await butoane(A, `${C} .metoda-comenzii`)).includes("Schimbă"));
  await apasa(A, `${C} .metoda-comenzii`, "Schimbă");
  const G_COMANDA = `${C} ${grup("Metoda de plată a comenzii")}`;
  v.verifica("M16: la „Schimbă” apar cele trei metode, cu cea de acum apăsată", JSON.stringify(await butoane(A, G_COMANDA)) === JSON.stringify([NUMERAR, CARD, TRANSFER]) && JSON.stringify(await apasate(A, G_COMANDA)) === JSON.stringify([TRANSFER]));
  await capt(A, "h-09-m16-agentul-schimba-metoda-comenzii", inCadru(A, C, "start"));
  await apasa(A, G_COMANDA, NUMERAR);
  await asteapta(async () => (await detaliu(A, cmd.id)).metodaPlata === NUMERAR);
  const dupaSchimbare = await detaliu(A, cmd.id);
  const istoric = dupaSchimbare.istoric.filter((i) => i.camp === "metodaPlata");
  v.verifica("M16: metoda comenzii e „numerar”, cu istoric (cine, ce era înainte)", dupaSchimbare.metodaPlata === NUMERAR && istoric[0]?.valoareInainte === TRANSFER && istoric[0]?.valoareDupa === NUMERAR && istoric[0]?.numeUtilizatorLaMoment === "Test AGENT", JSON.stringify(istoric[0]));
  f = await fisa();
  v.verifica("M16, fișa șoferului — numerar: „De încasat: 8.000,00 lei · numerar”, mare", f[0]?.text === "De încasat: 8.000,00 lei · numerar" && f[0].mare === true, JSON.stringify(f[0]));
  await capt(AD, "h-10-m16-fisa-soferului-numerar", inCadru(AD, ".incasare-fisa"));
  await AD.telefon();
  await pauza(700);
  const latFisa = await latimi(AD);
  v.verifica("telefon (390 px): fișa șoferului nu iese din ecran", latFisa.pagina <= latFisa.ecran + 1, JSON.stringify(latFisa));
  await AD.desktop();
  await pauza(400);

  // ---- alt cont: vede metoda, nu o schimba
  const G = await conectat(browser, BAZA, `gestiune${S}`, PAROLA, CAPTURI);
  await deschideComanda(G, cmd.numarComplet);
  v.verifica("M16: Gestiunea vede metoda comenzii, fără „Schimbă”", /Metoda de plată: numerar/.test(await text(G, `${C} .metoda-comenzii`)) && (await butoane(G, `${C} .metoda-comenzii`)).length === 0);

  // ============================ comanda manuala: campul optional
  await AD.page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
  await pauza(600);
  await AD.page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Comandă manuală"))?.click());
  const MANUALA = '[role=dialog][aria-label="Comandă manuală"]';
  await AD.page.waitForSelector(MANUALA, { timeout: 10000 });
  await asteapta(async () => (await butoane(AD, `${MANUALA} ${grup("Metoda de plată (opțional)")}`)).length === 3, 8000);
  v.verifica("M16: „+ Comandă manuală” are câmpul opțional „Metoda de plată”, cu cele trei metode", JSON.stringify(await butoane(AD, `${MANUALA} ${grup("Metoda de plată (opțional)")}`)) === JSON.stringify([NUMERAR, CARD, TRANSFER]));
  await scrieIn(AD.page, await camp(AD, MANUALA, "Client"), "Probă S31d Manuală");
  await scrieIn(AD.page, await camp(AD, MANUALA, "Telefon"), "0730 000 739");
  await scrieIn(AD.page, await camp(AD, MANUALA, "Rezumat"), "accesorii 7016 mat");
  await scrieIn(AD.page, await camp(AD, MANUALA, "Total cu TVA"), "1200");
  await apasa(AD, `${MANUALA} ${grup("Metoda de plată (opțional)")}`, CARD);
  await capt(AD, "h-11-m16-comanda-manuala-cu-metoda", inCadru(AD, `${MANUALA} ${grup("Metoda de plată (opțional)")}`));
  await AD.page.evaluate((m) => document.querySelector(`${m} button[type=submit], ${m} form .actiuni button.buton:not(.secundar)`)?.click(), MANUALA);
  await asteapta(async () => !(await AD.page.$(MANUALA)), 10000);
  const manuala = ((await AD.api(`/api/comenzi?${q({ q: "Probă S31d Manuală" })}`)).comenzi ?? [])[0];
  v.verifica("M16: comanda manuală se creează cu metoda aleasă", manuala?.metodaPlata === CARD, `metoda: ${manuala?.metodaPlata}`);

  // ============================ Zona tehnica -> Referinte: lista metoda_plata
  const AG = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  await AG.page.goto(`${BAZA}/zona-tehnica/referinte/optiuni-liste`, { waitUntil: "networkidle0" });
  await pauza(1200);
  const referinte = await AG.page.evaluate(() => [...document.querySelectorAll("table tbody tr")].map((r) => [...r.querySelectorAll("input, select")].map((e) => e.value).join(" | ")).filter((t) => t.includes("metoda_plata")));
  v.verifica("M16: în Zona tehnică → Referințe, lista „metoda_plata” are cele trei rânduri (Admin general le poate schimba)", [NUMERAR, CARD, TRANSFER].every((m) => referinte.some((r) => r.includes(m))), referinte.join(" ; "));
  await AG.page.evaluate(() => [...document.querySelectorAll("table tbody tr")].find((r) => [...r.querySelectorAll("input, select")].some((e) => e.value === "metoda_plata"))?.scrollIntoView({ block: "center" }));
  await AG.captura("h-12-m16-referinte-lista-metoda-plata");

  v.verifica("pe tot parcursul, „Comandat” nu a deschis nicio fereastră a browserului", ferestreBrowser === 0, `ferestre: ${ferestreBrowser}`);
  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
