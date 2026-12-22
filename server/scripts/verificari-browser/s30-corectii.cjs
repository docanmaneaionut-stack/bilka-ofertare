// S30, prima oprire - corectiile (docs/MODIFICARI-S30.md v1.5, docs/CERERI-BUG-S25.md), pe instanta de pe BAZA DE
// TEST (datele lasate de tests/ofe-s30.test.ts + tests/com-s30.test.ts, rulate impreuna):
//   BUG-28 - formularul Bilka generat inainte de o modificare a produselor apare „generat pe necesarul vechi”,
//            ecranul cere regenerarea; 10 -> 12 -> 10 nu marcheaza; la „Comandat” pagina intreaba intai
//            („Regenerează” / „Continui așa”); marcajul apare si pe comanda;
//   BUG-29 - „Înapoi” prins de aceeasi avertizare ca restul plecarilor („Rămân” / „Plec”); punctul rosu pe fila
//            Produse si mentiunea „1 rând incomplet” de langa stare, cu clic spre rand;
//   BUG-22 - adresa lucrarii intra in fisa clientului doar cand localitatea lucrarii e a clientului;
//   BUG-23 - comanda manuala se corecteaza dupa creare, cu istoric (asterisc rosu, „Vezi istoric”).
// Desktop si 390 px. Folosire: node s30-corectii.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn, raspundeModificAici, raspundeComandat } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "@exemplu.local";
const LUNGIMI = "Accesorii speciale la lungimi (ML)";
const SPECIALE = "Accesorii speciale (2 ML)";
const BLOC = "#rubrica-lungimi .bloc-randuri";
const ral = (c) => (/^\d{4}$/.test(String(c).trim()) ? `RAL ${String(c).trim()}` : String(c).trim());

(async () => {
  const browser = await porneste();

  // =====================================================================================================
  // BUG-28 si BUG-29: pagina ofertei, cu agentul firmei care are sablonul Bilka incarcat
  // =====================================================================================================
  const A = await conectat(browser, BAZA, `agent1-s30${S}`, PAROLA, CAPTURI);
  const { page } = A;
  v.verifica("conectare cu agentul de test (firma cu șablon Bilka)", A.ok);
  // S31, oprirea 4 (M16): confirmarea de la „Comandat” e o fereastra a paginii; scriptul apasa „Pune „Comandat””
  const comandat = await raspundeComandat(page);

  const ref = await A.api("/api/oferte/catalog/referinte");
  const culoare = (finisaj, grosime) => ral(ref.culori.find((c) => c.finisaj === finisaj && c.grosime.replace(/\s/g, "") === grosime.replace(/\s/g, "")).culoare);
  const q = (o) => new URLSearchParams(o).toString();
  const lungimi = (await A.api(`/api/oferte/catalog/speciale?${q({ categorie: LUNGIMI, finisaj: "Grande Mat", grosime: "0,50 mm" })}`)).produse;
  const speciale = (await A.api(`/api/oferte/catalog/speciale?${q({ categorie: SPECIALE, finisaj: "mat", grosime: "0,50 mm" })}`)).produse;
  if (!lungimi?.length || !speciale?.length) throw new Error("catalogul de test lipseste - ruleaza intai tests/ofe-s30.test.ts tests/com-s30.test.ts");
  const linii = (cantitate) => [
    { cheie: "A", rubrica: LUNGIMI, produsId: lungimi.find((p) => p.treapta === "D05").id, cantitate: "1", culoare: { ral: culoare("Grande Mat", "0,50 mm"), finisaj: "Grande Mat", grosime: "0,50 mm" }, pozitii: [{ lungimeM: "2,5", bucati: 4 }, { lungimeM: "1,2", bucati: 3 }] },
    { cheie: "S", rubrica: SPECIALE, produsId: speciale.find((p) => p.treapta === "D05").id, cantitate, culoare: { ral: culoare("mat", "0,50 mm"), finisaj: "mat", grosime: "0,50 mm" } },
  ];

  const o = (await A.api("/api/oferte", { method: "POST", body: { client: { nume: "Probă Browser S30 Formulare", telefon: "0730 300 100", adresa: "Str. Probei 30", localitate: "Focșani" } } })).oferta;
  const salvat = await A.api(`/api/oferte/${o.id}/produse`, { method: "PUT", body: { grupaPct: "0", invelitori: [], linii: linii("10"), sipci: [], zonaB: [] } });
  await A.api(`/api/oferte/${o.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  const dc = await A.api(`/api/oferte/${o.id}/status`, { method: "PUT", body: { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } } });
  v.verifica("oferta de probă e în „De comandat”, cu produse", salvat.status === 200 && dc.status === 200, JSON.stringify({ produse: salvat.status, status: dc.status, eroare: salvat.eroare ?? dc.eroare }));

  const baza = async (id = o.id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const stare = () => page.evaluate(() => (document.querySelector(".stare-salvare")?.textContent ?? "").trim());
  const gata = async () => {
    await pauza(1000);
    await asteapta(async () => ["salvat", "NU e salvată"].includes(await stare()), 15000);
    return stare();
  };
  const element = async (f, ...args) => (await page.evaluateHandle(f, ...args)).asElement();
  const fila = async (id) => {
    await page.evaluate((i) => document.getElementById(`tab-${i}`)?.click(), id);
    await pauza(900);
  };
  const deschide = async (id, ancora) => {
    await page.goto(`${BAZA}/oferte`, { waitUntil: "networkidle0" });
    await page.goto(`${BAZA}/oferte/${id}#${ancora}`, { waitUntil: "networkidle0" });
    await pauza(2000);
  };
  // formularele din panoul „Documente”: [numele, marcat „generat pe necesarul vechi”]
  const formulare = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#documente tbody tr")]
        .filter((tr) => /Formular Bilka/.test(tr.querySelector("td")?.textContent ?? ""))
        .map((tr) => ({ nume: tr.querySelector("td a")?.textContent.trim() ?? "", vechi: /generat pe necesarul vechi/.test(tr.textContent) })),
    );
  const cerere = () => page.evaluate(() => [...document.querySelectorAll("#documente .mesaj, #documente [class*=mesaj]")].map((m) => m.textContent.trim()).find((t) => /regenerează-le/.test(t)) ?? "");
  const cantitate2ml = async (text) => {
    await fila("produse");
    await scrieIn(page, await element(() => [...document.querySelectorAll("#rubrica-speciale tbody tr input")].find((i) => i.value) ?? null), text);
    await page.keyboard.press("Tab");
    return gata();
  };
  const laDocumente = async () => {
    await fila("preturi");
    await page.evaluate(() => document.getElementById("documente")?.scrollIntoView({ block: "start" }));
    await pauza(1200);
  };
  const apasaStatus = async (text) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate((t) => [...document.querySelectorAll(".rand-statusuri button")].find((b) => b.textContent.trim() === t)?.click(), text);
    await pauza(1500);
  };
  const dialog = (nume) => page.evaluate((n) => document.querySelector(`[role="dialog"][aria-label="${n}"]`)?.textContent ?? "", nume);
  const apasaInDialog = async (nume, text) => {
    await page.evaluate((n, t) => [...document.querySelectorAll(`[role="dialog"][aria-label="${n}"] button`)].find((b) => b.textContent.trim() === t)?.click(), nume, text);
    await pauza(700);
  };

  // ---- generarea, apoi modificarea unei cantitati
  await deschide(o.id, "preturi");
  await page.evaluate(() => [...document.querySelectorAll(".rand-oferta button")].find((b) => b.textContent.trim().startsWith("Formulare Bilka"))?.click());
  await asteapta(async () => (await formulare()).length > 0, 20000);
  await laDocumente();
  let f = await formulare();
  const n = f.length;
  v.verifica("BUG-28: formularele abia generate nu au niciun marcaj, ecranul nu cere nimic", n >= 1 && f.every((x) => !x.vechi) && (await cerere()) === "", JSON.stringify(f));

  // S31, oprirea 3 (M19): oferta e „De comandat”, deci transmisa - prima modificare din pagina intreaba „variantă
  // sau aici”; scriptul raspunde „Modific aici”, iar intrebarea nu se mai repeta cat pagina ramane deschisa
  const m19 = await raspundeModificAici(page);
  v.verifica("BUG-28: cantitatea schimbată din ecran (10 → 12) se salvează", (await cantitate2ml("12")) === "salvat");
  v.verifica("M19 (S31, oprirea 3): pe oferta „De comandat”, prima modificare din ecran întreabă; cu „Modific aici” modificarea se face", m19.cate() === 1, String(m19.cate()));
  await laDocumente();
  f = await formulare();
  const c1 = await cerere();
  v.verifica("BUG-28: după modificare, formularele apar „generat pe necesarul vechi”", f.length === n && f.every((x) => x.vechi), JSON.stringify(f));
  v.verifica("BUG-28: ecranul cere regenerarea și spune de ce", /Produsele ofertei s-au schimbat după generarea formularelor: regenerează-le/.test(c1), c1);
  await A.captura("a-01-bug28-formular-pe-necesarul-vechi");

  await cantitate2ml("10");
  await laDocumente();
  f = await formulare();
  v.verifica("BUG-28: cantitatea adusă înapoi (12 → 10): formularele nu mai sunt marcate și nu se mai cere nimic", f.every((x) => !x.vechi) && (await cerere()) === "", JSON.stringify(f));

  // ---- la „Comandat”: intrebarea, apoi „Regenerează”
  await cantitate2ml("14");
  await apasaStatus("Comandat");
  const intrebare = await dialog("Formulare Bilka pe necesarul vechi");
  v.verifica("BUG-28: la „Comandat”, cu formularele pe necesarul vechi, pagina întreabă întâi", /Formularele Bilka sunt generate pe necesarul vechi\. Le regenerezi întâi\?/.test(intrebare) && /Regenerează/.test(intrebare) && /Continui așa/.test(intrebare), intrebare);
  v.verifica("BUG-28: întrebarea nu a schimbat statusul (tot „De comandat”)", (await baza()).status === "DE_COMANDAT");
  await A.captura("a-02-bug28-intrebarea-la-comandat");
  await apasaInDialog("Formulare Bilka pe necesarul vechi", "Regenerează");
  await asteapta(async () => (await formulare()).length === 2 * n, 20000);
  await laDocumente();
  f = await formulare();
  v.verifica("BUG-28: „Regenerează” face formulare noi, fără marcaj; cele vechi rămân în listă, marcate; statusul a rămas „De comandat”", f.length === 2 * n && f.filter((x) => x.vechi).length === n && f.filter((x) => !x.vechi).length === n && (await cerere()) === "" && (await baza()).status === "DE_COMANDAT", JSON.stringify(f));
  await A.captura("a-03-bug28-dupa-regenerare");

  // ---- „Continui așa”: statusul merge mai departe dupa regulile de pana acum
  await cantitate2ml("15");
  await apasaStatus("Comandat");
  v.verifica("BUG-28: a doua modificare → întrebarea apare din nou", /Le regenerezi întâi\?/.test(await dialog("Formulare Bilka pe necesarul vechi")));
  await apasaInDialog("Formulare Bilka pe necesarul vechi", "Continui așa");
  await asteapta(async () => (await baza()).status === "COMANDAT", 15000);
  const dupaComandat = await baza();
  v.verifica("BUG-28: „Continui așa” duce la „Comandat” (regulile statusurilor sunt cele de până acum)", dupaComandat.status === "COMANDAT", `${dupaComandat.status} · ${await page.evaluate(() => [...document.querySelectorAll(".mesaj")].map((m) => m.textContent.trim()).join(" | "))}`);
  v.verifica("S31 (M16, pct. 16): fereastra „Comandat” a venit după întrebarea de la BUG-28 — o singură dată, doar la „Continui așa”", comandat.cate() === 1, `de ${comandat.cate()} ori`);
  if (dupaComandat.status === "COMANDAT") {
    const cmd = (await A.api(`/api/comenzi?${q({ q: "Probă Browser S30 Formulare" })}`)).comenzi?.[0];
    const det = cmd ? (await A.api(`/api/comenzi/${cmd.id}`)).comanda : null;
    const peComanda = (det?.documente ?? []).filter((d) => d.tip === "FORMULAR_BILKA");
    v.verifica("BUG-28: pe comandă, lista de documente poartă același marcaj (toate formularele sunt de dinaintea ultimei modificări)", peComanda.length === 2 * n && peComanda.every((d) => d.peNecesarulVechi === true), JSON.stringify(peComanda.map((d) => [d.nume, d.peNecesarulVechi])));
    await page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
    await pauza(800);
    await page.evaluate((nr) => [...document.querySelectorAll("tr.selectabil")].find((tr) => tr.textContent.includes(nr))?.querySelectorAll("td")[2]?.click(), cmd.numarComplet);
    await asteapta(async () => page.evaluate(() => /generat pe necesarul vechi/.test(document.querySelector(".casete-comanda")?.textContent ?? "")), 10000);
    v.verifica("BUG-28: marcajul se vede în rândul desfășurat al comenzii", await page.evaluate(() => /Formular Bilka[\s\S]*generat pe necesarul vechi/.test(document.querySelector(".casete-comanda")?.textContent ?? "")));
    await page.evaluate(() => [...document.querySelectorAll(".casete-comanda h4")].find((h) => h.textContent.trim() === "Documente")?.scrollIntoView({ block: "center" }));
    await pauza(400);
    await A.captura("a-04-bug28-marcajul-pe-comanda");
  }

  // ---- telefon: panoul Documente, cu marcajul
  await A.telefon();
  await deschide(o.id, "preturi");
  await page.evaluate(() => document.getElementById("documente")?.scrollIntoView({ block: "start" }));
  await pauza(700);
  const lat1 = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, marcaje: document.querySelectorAll("#documente .marcaj-necesar-vechi").length }));
  v.verifica("telefon (390 px): panoul Documente arată marcajul și pagina nu iese din ecran", lat1.pagina <= lat1.ecran + 1 && lat1.marcaje >= 1, JSON.stringify(lat1));
  await A.captura("a-05-bug28-telefon-documente");
  await A.desktop();

  // =====================================================================================================
  // BUG-29: „Înapoi” si randul incomplet
  // =====================================================================================================
  const o2 = (await A.api("/api/oferte", { method: "POST", body: { client: { nume: "Probă Browser S30 Înapoi", telefon: "0730 300 101", adresa: "Str. Probei 30", localitate: "Focșani" } } })).oferta;
  // intrarea in oferta din lista (navigare in aplicatie), ca „Înapoi” sa duca tot in aplicatie
  const dinLista = async (id) => {
    await page.goto(`${BAZA}/oferte`, { waitUntil: "networkidle0" });
    await pauza(600);
    const numar = (await baza(id)).numarComplet;
    const gasit = await page.evaluate((nr) => {
      const tr = [...document.querySelectorAll("tr.selectabil")].find((x) => x.textContent.includes(nr));
      tr?.querySelector("td")?.click();
      return Boolean(tr);
    }, numar);
    await page.waitForSelector("#rubrica-lungimi", { timeout: 20000 });
    await pauza(1800);
    return gasit;
  };
  const inapoi = async () => {
    await page.evaluate(() => window.history.back());
    await pauza(1200);
  };
  const peLista = () => page.evaluate(() => window.location.pathname === "/oferte" && !document.querySelector("#rubrica-lungimi"));
  const PAZA = "Modificări nesalvate";
  const casuta = (bloc, eticheta) => element((R, i, e) => document.querySelectorAll(R)[i]?.querySelector(`input[aria-label="${e}"]`) ?? null, BLOC, bloc, eticheta);
  const apasa = async (radacina, text, idx = 0) => {
    await page.evaluate((R, t, i) => [...(document.querySelectorAll(R)[i] ?? document).querySelectorAll("button")].find((x) => x.textContent.trim().startsWith(t))?.click(), radacina, text, idx);
    await pauza(350);
  };
  const alege = async (radacina, idx, eticheta, valoare) => {
    await page.evaluate((R, i, e, val) => {
      const s = [...(document.querySelectorAll(R)[i]?.querySelectorAll("label.camp") ?? [])].find((l) => (l.querySelector("span")?.textContent ?? "").trim() === e)?.querySelector("select");
      if (!s) return;
      const optiune = typeof val === "number" ? s.options[val]?.value : val;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, optiune);
      s.dispatchEvent(new Event("change", { bubbles: true }));
    }, radacina, idx, eticheta, valoare);
    await pauza(400);
  };
  const focalizat = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");

  v.verifica("BUG-29: oferta se deschide din listă", await dinLista(o2.id));
  await inapoi();
  v.verifica("BUG-29 a: fără modificări, „Înapoi” merge direct la listă, fără nicio întrebare", (await peLista()) && (await dialog(PAZA)) === "", page.url());

  await dinLista(o2.id);
  await apasa("#rubrica-lungimi", "+ Adaugă accesoriu la lungimi");
  await alege(BLOC, 0, "Treaptă", "D05");
  // S31 (BUG-30): pozitia noua porneste pe „alege…” - scriptul alege primul finisaj si prima grosime (ce alegea softul singur pana la S31)
  await alege(BLOC, 0, "Finisaj", 1);
  await alege(BLOC, 0, "Grosime", 1);
  await alege(BLOC, 0, "Culoare", 1);
  await scrieIn(page, await casuta(0, "Lungime poziția 1"), "2,5");
  await scrieIn(page, await casuta(0, "Bucăți poziția 1"), "4");
  v.verifica("BUG-29: un rând bun se salvează", (await gata()) === "salvat");
  await apasa(BLOC, "+ Adaugă rând");
  await scrieIn(page, await casuta(0, "Lungime poziția 2"), "5,");
  await scrieIn(page, await casuta(0, "Bucăți poziția 2"), "2");
  await page.keyboard.press("Tab");
  v.verifica("BUG-29: rândul neterminat „5,” → „NU e salvată”", (await gata()) === "NU e salvată", await stare());

  await inapoi();
  let text = await dialog(PAZA);
  v.verifica("BUG-29 a: salvare refuzată + „Înapoi” → aceeași avertizare ca la celelalte plecări, cu „Rămân” și „Plec”", /NU e salvată/.test(text) && /Rămân/.test(text) && /Plec/.test(text) && page.url().includes(o2.id), `${text} · ${page.url()}`);
  await A.captura("b-01-bug29-inapoi-prins-de-avertizare");
  await apasaInDialog(PAZA, "Rămân");
  const ramas = { url: page.url(), lungime: await page.evaluate((B) => document.querySelectorAll(B)[0]?.querySelector('input[aria-label="Lungime poziția 2"]')?.value ?? null, BLOC), stare: await stare(), dialog: await dialog(PAZA) };
  v.verifica("BUG-29 a: „Rămân” lasă pagina exact cum era (rândul scris, starea, adresa)", ramas.url.includes(o2.id) && ramas.lungime === "5," && ramas.stare === "NU e salvată" && ramas.dialog === "", JSON.stringify(ramas));

  // legatura din pagina trece prin aceeasi fereastra
  await page.evaluate(() => document.querySelector('.rand-oferta a[href="/oferte/afla-pret"]')?.click());
  await pauza(700);
  v.verifica("BUG-29 a: legăturile din pagină („Află preț”) trec prin aceeași fereastră", /NU e salvată/.test(await dialog(PAZA)) && page.url().includes(o2.id));
  await apasaInDialog(PAZA, "Rămân");

  await inapoi();
  v.verifica("BUG-29 a: al doilea „Înapoi” întreabă din nou", /NU e salvată/.test(await dialog(PAZA)));
  await apasaInDialog(PAZA, "Plec");
  await pauza(800);
  v.verifica("BUG-29 a: „Plec” duce la pagina de dinainte (lista de oferte)", await peLista(), page.url());

  // ---- randul incomplet: punctul rosu si mentiunea
  await dinLista(o2.id);
  await apasa(BLOC, "+ Adaugă rând");
  await scrieIn(page, await casuta(0, "Lungime poziția 2"), "3");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await pauza(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pauza(300);
  const inc = await page.evaluate(() => ({
    stare: (document.querySelector(".stare-salvare")?.textContent ?? "").trim(),
    mentiune: document.querySelector(".mentiune-incomplet")?.textContent.trim() ?? "",
    punct: Boolean(document.querySelector("#tab-produse .punct-rosu")),
    subFila: document.querySelector("#tab-produse .fila-rezumat")?.textContent.trim() ?? "",
  }));
  v.verifica("BUG-29 b: un rând incomplet (lungime fără bucăți) → lângă „salvat” apare „1 rând incomplet”", inc.stare === "salvat" && inc.mentiune === "1 rând incomplet", JSON.stringify(inc));
  v.verifica("BUG-29 b: ...iar fila Produse are punctul roșu și spune „rând incomplet”", inc.punct && /rând incomplet/.test(inc.subFila), JSON.stringify(inc));
  await A.captura("b-02-bug29-rand-incomplet-punct-rosu-si-mentiune");
  await page.click(".mentiune-incomplet");
  await pauza(700);
  v.verifica("BUG-29 b: un clic pe mențiune duce la rând", /poziția 2/.test(await focalizat()), await focalizat());
  await scrieIn(page, await casuta(0, "Bucăți poziția 2"), "2");
  await page.keyboard.press("Tab");
  await gata();
  const faraInc = await page.evaluate(() => ({ mentiune: Boolean(document.querySelector(".mentiune-incomplet")), punct: Boolean(document.querySelector("#tab-produse .punct-rosu")) }));
  v.verifica("BUG-29 b: rândul completat → punctul roșu și mențiunea dispar", !faraInc.mentiune && !faraInc.punct, JSON.stringify(faraInc));

  // ---- telefon: fereastra pazei si mentiunea
  await A.telefon();
  await dinLista(o2.id);
  await page.evaluate(() => document.getElementById("rubrica-lungimi").scrollIntoView({ block: "start" }));
  await apasa(BLOC, "+ Adaugă rând");
  await scrieIn(page, await casuta(0, "Lungime poziția 3"), "4");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await pauza(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pauza(400);
  const tel = await page.evaluate(() => {
    const m = document.querySelector(".mentiune-incomplet")?.getBoundingClientRect();
    return { pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, mentiune: m ? { stanga: Math.round(m.left), dreapta: Math.round(m.right), latime: Math.round(m.width) } : null, punct: Boolean(document.querySelector("#tab-produse .punct-rosu")) };
  });
  v.verifica("telefon (390 px): mențiunea „1 rând incomplet” și punctul roșu se văd, pagina nu iese din ecran", tel.pagina <= tel.ecran + 1 && tel.mentiune && tel.mentiune.latime > 0 && tel.mentiune.dreapta <= tel.ecran + 1 && tel.punct, JSON.stringify(tel));
  await A.captura("b-03-bug29-telefon-rand-incomplet");
  await inapoi();
  text = await dialog(PAZA);
  const fer = await page.evaluate((n) => {
    const d = document.querySelector(`[role="dialog"][aria-label="${n}"] .dialog`)?.getBoundingClientRect();
    return d ? { stanga: Math.round(d.left), dreapta: Math.round(d.right), ecran: window.innerWidth } : null;
  }, PAZA);
  v.verifica("telefon (390 px): „Înapoi” cu un rând incomplet → fereastra „Rămân” / „Plec”, încăpută pe ecran", /incomplet/.test(text) && fer && fer.stanga >= 0 && fer.dreapta <= fer.ecran + 1, `${text} · ${JSON.stringify(fer)}`);
  await A.captura("b-04-bug29-telefon-fereastra-la-inapoi");
  await apasaInDialog(PAZA, "Plec");
  await pauza(800);
  v.verifica("telefon (390 px): „Plec” duce la lista de oferte", await peLista(), page.url());
  await A.desktop();

  // =====================================================================================================
  // BUG-22 si BUG-23: comanda manuala (Gestiune, Administrator, Agent - conturile lasate de com-s30.test.ts)
  // =====================================================================================================
  const G = await conectat(browser, BAZA, `gestiune-s30c${S}`, PAROLA, CAPTURI);
  const AD = await conectat(browser, BAZA, `admin-s30c${S}`, PAROLA, CAPTURI);
  const AG = await conectat(browser, BAZA, `agent-s30c${S}`, PAROLA, CAPTURI);
  v.verifica("conectare Gestiune, Administrator și Agent (firma de comenzi)", G.ok && AD.ok && AG.ok);
  const pg = G.page;
  const DLG = '[role=dialog][aria-label="Comandă manuală"]';
  const campIn = (p, radacina, eticheta) =>
    p.evaluateHandle(
      (R, e) => {
        const rad = document.querySelector(R);
        const l = [...(rad?.querySelectorAll("label.camp, .camp") ?? [])].find((x) => (x.querySelector("span")?.textContent ?? x.innerText ?? "").trim().toLowerCase().startsWith(e.toLowerCase()));
        return l?.querySelector("input, textarea, select") ?? null;
      },
      radacina,
      eticheta,
    );
  // fisa clientului se citeste cu Administratorul (Gestiunea nu are zona de clienti)
  const fisaClient = async (telefon) => ((await AD.api(`/api/clienti?${q({ telefon: telefon.replace(/\s/g, "") })}`)).clienti ?? [])[0] ?? null;

  async function comandaManuala(date) {
    await pg.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
    await pauza(600);
    await pg.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Comandă manuală"))?.click());
    await pg.waitForSelector(DLG);
    await pg.evaluate((R) => {
      const s = [...document.querySelectorAll(`${R} label.camp`)].find((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith("Firma"))?.querySelector("select");
      if (!s) return;
      const optiune = [...s.options].find((x) => x.textContent.includes("Firma S30 Comenzi"))?.value;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, optiune);
      s.dispatchEvent(new Event("change", { bubbles: true }));
    }, DLG);
    for (const [e, val] of Object.entries(date)) {
      const el = (await campIn(pg, DLG, e)).asElement();
      if (!el) throw new Error(`nu gasesc campul ${e}`);
      await scrieIn(pg, el, val);
    }
    return async () => {
      await pg.evaluate((R) => document.querySelector(`${R} .actiuni button.buton:not(.secundar)`).click(), DLG);
      return asteapta(async () => !(await pg.$(DLG)));
    };
  }

  // clientul din Golești, cu adresa lui in fisa
  const T = "0730 303 001";
  let trimite = await comandaManuala({ Client: "Client Browser S30", Telefon: T, Localitate: "Golești", "Adresa lucrării": "Str. Casei nr. 1", "Rezumatul comenzii": "tigla clasic 120 mp", "Total cu TVA": "12000", "Total (€)": "2400" });
  v.verifica("BUG-22: comanda manuală (lucrare în localitatea clientului) se creează din ecran", await trimite());
  let fisa = await fisaClient(T);
  v.verifica("BUG-22: lucrare în localitatea clientului → adresa intră în fișa lui", fisa?.adresa === "Str. Casei nr. 1" && fisa?.localitate === "Golești", JSON.stringify(fisa));

  trimite = await comandaManuala({ Client: "Client Browser S30", Telefon: T, Localitate: "Golești", "Localitatea lucrării": "Mărășești", "Adresa lucrării": "Str. Probei nr. 4", "Rezumatul comenzii": "burlane", "Total cu TVA": "800" });
  await G.captura("c-01-bug22-comanda-manuala-lucrare-in-alta-localitate");
  v.verifica("BUG-22: comanda manuală cu lucrarea în altă localitate (Mărășești) se creează din ecran", await trimite());
  fisa = await fisaClient(T);
  v.verifica("BUG-22: fișa clientului rămâne cum era — nu apare „Str. Probei nr. 4, Golești”", fisa?.adresa === "Str. Casei nr. 1" && fisa?.localitate === "Golești", JSON.stringify(fisa));
  const comenzi = (await G.api(`/api/comenzi?${q({ q: "Client Browser S30" })}`)).comenzi ?? [];
  const cMarasesti = comenzi.find((c) => c.rezumat === "burlane");
  const cGolesti = comenzi.find((c) => c.rezumat === "tigla clasic 120 mp");
  v.verifica("BUG-22: comanda își ține perechea ei: „Mărășești · Str. Probei nr. 4”", cMarasesti?.client.localitate === "Mărășești" && cMarasesti?.client.adresa === "Str. Probei nr. 4", JSON.stringify(cMarasesti?.client));
  await AD.page.goto(`${BAZA}/clienti/${fisa.id}`, { waitUntil: "networkidle0" });
  await pauza(700);
  await AD.captura("c-02-bug22-fisa-clientului-neschimbata");

  // ---- BUG-23: corectarea din ecran
  const deschideComanda = async (S2, numar) => {
    await S2.page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
    await pauza(800);
    await S2.page.evaluate((nr) => [...document.querySelectorAll("tr.selectabil")].find((tr) => tr.textContent.includes(nr))?.querySelectorAll("td")[2]?.click(), numar);
    await S2.page.waitForSelector(".casete-comanda", { timeout: 15000 });
    await pauza(900);
  };
  const CAS = ".corectie-comanda";
  const randul = (p, numar) =>
    p.evaluate((nr) => {
      const tr = [...document.querySelectorAll("tr.selectabil")].find((x) => x.textContent.includes(nr));
      if (!tr) return null;
      const td = [...tr.querySelectorAll("td")];
      return { client: td[2]?.innerText.replace(/\s+/g, " ").trim(), rezumat: td[3]?.innerText.replace(/\s+/g, " ").trim(), total: tr.querySelector(".total-oferta")?.innerText.replace(/\s+/g, " ").trim(), asteriscuri: tr.querySelectorAll(".asterisc").length };
    }, numar);

  await deschideComanda(G, cGolesti.numarComplet);
  v.verifica("BUG-23: Gestiunea vede caseta „Datele comenzii manuale”, cu „Corectează comanda”", await pg.evaluate((C) => /Datele comenzii manuale/.test(document.querySelector(C)?.textContent ?? "") && [...document.querySelectorAll(`${C} button`)].some((b) => b.textContent.trim() === "Corectează comanda"), CAS));
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Corectează comanda")?.click(), CAS);
  await pauza(400);
  await scrieIn(pg, (await campIn(pg, CAS, "Rezumatul comenzii")).asElement(), "țiglă clasic 125 mp + accesorii");
  await scrieIn(pg, (await campIn(pg, CAS, "Total cu TVA, lei")).asElement(), "12.500,50");
  await scrieIn(pg, (await campIn(pg, CAS, "Total cu TVA, euro")).asElement(), "2500,10");
  await scrieIn(pg, (await campIn(pg, CAS, "Adresa lucrării")).asElement(), "Str. Bună nr. 10");
  await scrieIn(pg, (await campIn(pg, CAS, "De ce")).asElement(), "greșeli de scriere la introducere");
  await pg.evaluate((C) => document.querySelector(C)?.scrollIntoView({ block: "center" }), CAS);
  await G.captura("c-03-bug23-formularul-de-corectare");
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Salvează corectarea")?.click(), CAS);
  await asteapta(async () => pg.evaluate((C) => /corectat după creare/.test(document.querySelector(C)?.textContent ?? ""), CAS), 10000);
  await pauza(600);
  const r1 = await randul(pg, cGolesti.numarComplet);
  v.verifica("BUG-23: rândul arată valorile corectate (rezumat, total, adresă), fiecare cu asterisc roșu", /țiglă clasic 125 mp \+ accesorii/.test(r1?.rezumat ?? "") && /12\.500,50/.test(r1?.total ?? "") && /Str\. Bună nr\. 10/.test(r1?.client ?? "") && r1?.asteriscuri === 3, JSON.stringify(r1));
  await pg.evaluate((C) => document.querySelector(`${C} details`)?.setAttribute("open", ""), CAS);
  await pauza(300);
  const ist = await pg.evaluate((C) => document.querySelector(`${C} details`)?.innerText.replace(/\s+/g, " ") ?? "", CAS);
  v.verifica("BUG-23: „Vezi istoric” arată valoarea inițială și schimbarea, cu cine și de ce", /Rezumatul — la început: tigla clasic 120 mp/.test(ist) && /→ țiglă clasic 125 mp \+ accesorii — greșeli de scriere la introducere/.test(ist) && /Totalul \(lei\) — la început: 12\.000,00/.test(ist) && /→ 12\.500,50/.test(ist) && /Gestiune S30/.test(ist), ist);
  fisa = await fisaClient(T);
  v.verifica("BUG-23 + BUG-22: adresa corectată (lucrare în localitatea clientului) ajunge și în fișa lui", fisa?.adresa === "Str. Bună nr. 10", JSON.stringify(fisa));
  await pg.evaluate((C) => document.querySelector(C)?.scrollIntoView({ block: "center" }), CAS);
  await G.captura("c-04-bug23-corectat-cu-istoric");
  const fisaSof = (await G.api("/api/comenzi/fisa-soferului", { method: "POST", body: { comenzi: [cGolesti.id] } })).fisa?.blocuri?.[0];
  v.verifica("BUG-23: fișa șoferului arată adresa corectată", fisaSof?.adresa === "Str. Bună nr. 10, Golești", JSON.stringify(fisaSof?.adresa));

  // totalul sub ce s-a incasat -> refuz cu mesaj, pe loc
  const inc1 = await AD.api(`/api/comenzi/${cGolesti.id}/incasari`, { method: "POST", body: { sumaLei: "5000", data: "2026-11-26", ceReprezinta: "avans" } });
  await deschideComanda(G, cGolesti.numarComplet);
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Corectează comanda")?.click(), CAS);
  await pauza(300);
  await scrieIn(pg, (await campIn(pg, CAS, "Total cu TVA, lei")).asElement(), "4000");
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Salvează corectarea")?.click(), CAS);
  await asteapta(async () => pg.evaluate((C) => /sub ce s-a încasat/.test(document.querySelector(C)?.textContent ?? ""), CAS), 8000);
  const refuz = await pg.evaluate((C) => [...document.querySelectorAll(`${C} .mesaj`)].map((m) => m.textContent.trim()).join(" | "), CAS);
  v.verifica("BUG-23: totalul sub ce s-a încasat (5.000 lei) e refuzat cu mesaj; comanda rămâne neschimbată", inc1.status === 201 && /Totalul nu poate coborî sub ce s-a încasat deja \(5\.000,00 lei\)/.test(refuz) && (await G.api(`/api/comenzi/${cGolesti.id}`)).comanda.totalLei === "12500.50", refuz);
  await pg.evaluate((C) => document.querySelector(C)?.scrollIntoView({ block: "center" }), CAS);
  await G.captura("c-05-bug23-total-sub-incasat-refuzat");

  // pretul de vanzare scris: ecranul spune pe loc ca a ramas neschimbat
  const sv = await AD.api(`/api/comenzi/${cGolesti.id}/alocare`, { method: "PUT", body: { contAlocatId: (await AD.api("/api/comenzi/conturi")).conturi.find((c) => /Agent S30/.test(c.nume))?.id ?? null, mentiuni: null } });
  const sume = await AD.api(`/api/comenzi/${cGolesti.id}/sume-vanzare`, { method: "PUT", body: { pretVanzareLei: "12500.50", costAchizitieLei: "9000" } });
  await scrieIn(pg, (await campIn(pg, CAS, "Total cu TVA, lei")).asElement(), "13000");
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Salvează corectarea")?.click(), CAS);
  await asteapta(async () => pg.evaluate((C) => /Vânzări/.test(document.querySelector(C)?.textContent ?? ""), CAS), 8000);
  const avert = await pg.evaluate((C) => [...document.querySelectorAll(`${C} .mesaj`)].map((m) => m.textContent.trim()).join(" | "), CAS);
  v.verifica("BUG-23: cu preț de vânzare scris, la corectarea totalului ecranul spune pe loc că acela a rămas neschimbat și se corectează din Vânzări", sv.status === 200 && sume.status === 200 && /Prețul de vânzare din tabelul de vânzări \(12\.500,50 lei\) a rămas neschimbat — se corectează separat, din Vânzări/.test(avert), `${sv.status} ${sume.status} ${sume.eroare ?? ""} · ${avert}`);
  await pg.evaluate((C) => document.querySelector(C)?.scrollIntoView({ block: "center" }), CAS);
  await G.captura("c-06-bug23-pretul-de-vanzare-a-ramas-neschimbat");

  // agentul (comanda e acum a lui) nu are butonul; vede ce s-a corectat
  await deschideComanda(AG, cGolesti.numarComplet);
  const laAgent = await AG.page.evaluate((C) => ({ caseta: /corectat după creare/.test(document.querySelector(C)?.textContent ?? ""), buton: [...document.querySelectorAll(`${C} button`)].some((b) => b.textContent.trim() === "Corectează comanda") }), CAS);
  v.verifica("BUG-23: agentul vede ce s-a corectat, dar nu are „Corectează comanda”", laAgent.caseta && !laAgent.buton, JSON.stringify(laAgent));

  // ---- telefon
  await G.telefon();
  await deschideComanda(G, cGolesti.numarComplet);
  await pg.evaluate((C) => [...document.querySelectorAll(`${C} button`)].find((b) => b.textContent.trim() === "Corectează comanda")?.click(), CAS);
  await pauza(400);
  await pg.evaluate((C) => document.querySelector(C)?.scrollIntoView({ block: "start" }), CAS);
  await pauza(400);
  const lat3 = await pg.evaluate((C) => {
    const r = document.querySelector(C)?.getBoundingClientRect();
    return { ecran: window.innerWidth, caseta: r ? { stanga: Math.round(r.left), dreapta: Math.round(r.right) } : null, campuri: [...document.querySelectorAll(`${C} input, ${C} textarea`)].map((i) => Math.round(i.getBoundingClientRect().right)) };
  }, CAS);
  v.verifica("telefon (390 px): formularul de corectare încape pe lățimea ecranului", lat3.caseta && lat3.caseta.dreapta <= lat3.ecran + 1 && lat3.campuri.every((x) => x <= lat3.ecran + 1), JSON.stringify(lat3));
  await G.captura("c-07-bug23-telefon-formularul-de-corectare");
  await G.desktop();

  const picate = v.sumar();
  await browser.close();
  process.exit(picate ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
