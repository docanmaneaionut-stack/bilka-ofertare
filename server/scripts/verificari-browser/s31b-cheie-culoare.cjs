// S31, oprirea 2 (docs/MODIFICARI-S31.md v1.7, „Decizii la planul S31” pct. 6-8, 12, 13; docs/CERERI-BUG-S25.md),
// pe instanta de pe BAZA DE TEST (datele lasate de tests/ofe-s31b.test.ts: firma cu sablonul Bilka incarcat):
//   BUG-33 b strans - invelitoarea fara culoare e „incompleta”: marcata, opreste statusul si PDF-urile; cu culoarea
//                     aleasa trece. La fel accesoriul special 2 ML ramas fara culoare (fara invelitoare).
//   BUG-31          - fereastra unica la schimbarea finisajului / grosimii invelitorii (ce trece, ce ramane marcat),
//                     „Nu” lasa invelitoarea cum era, „Da, continuă” trece accesoriile; oferta salvata cu accesorii
//                     pe alta cheie e marcata, oprita, cu butonul care le trece pe cheia invelitorii.
//   M18 si pct. 12  - intrebarea la alta culoare decat a invelitorii, eticheta „altă culoare decât învelitoarea”,
//                     fereastra cu bife la schimbarea culorii invelitorii, randul „Culori în comandă” la „De comandat”.
// Desktop si 390 px. Folosire: node s31b-cheie-culoare.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, raspundeModificAici } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s31b@exemplu.local";
const FIXARE = "Fixare și etanșare";
const STANDARD = "Accesorii standard";
const SPECIALE = "Accesorii speciale (2 ML)";
const PLUVIAL = "Sistem pluvial";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const { page } = A;
  v.verifica("conectare cu agentul de test (firma cu șablon Bilka)", A.ok);

  const invelitori = (await A.api("/api/oferte/catalog/invelitori")).produse;
  if (!invelitori?.length) throw new Error("catalogul de test lipseste - ruleaza intai tests/ofe-s31b.test.ts");
  const referinte = await A.api("/api/oferte/catalog/referinte");
  const t18uri = invelitori.filter((p) => /^TCT18/.test(p.cod));
  const t18 = (finisaj, grosime) => t18uri.find((p) => p.finisaj === finisaj && p.grosime === grosime);
  const q = (o) => new URLSearchParams(o).toString();
  const lista = async (cheie, rubrica = FIXARE) => (await A.api(`/api/oferte/catalog/liste-implicite?${q({ rubrica, ...cheie })}`)).produse;
  const cauta = async (text, categorie, cheie = {}) => (await A.api(`/api/oferte/catalog/cauta?${q({ q: text, categorie, ...cheie })}`)).produse ?? [];
  const potriviri = async (cheie, produse) => (await A.api("/api/oferte/catalog/echivalente", { method: "POST", body: { ...cheie, produse: produse.map((p) => p.id) } })).potriviri;
  const culori = (finisaj, grosime) => referinte.culori.filter((c) => c.finisaj.toLowerCase() === finisaj.toLowerCase() && c.grosime.replace(/\s/g, "") === grosime.replace(/\s/g, "")).map((c) => (/^\d{4}$/.test(c.culoare) ? `RAL ${c.culoare}` : c.culoare));
  let nrClient = 0;
  const oferta = async (nume) => (await A.api("/api/oferte", { method: "POST", body: { client: { nume, telefon: `0730 320 ${String((nrClient += 1)).padStart(3, "0")}`, adresa: "Str. Probei 32", localitate: "Focșani" } } })).oferta;
  const salveaza = async (id, inv, linii) =>
    A.api(`/api/oferte/${id}/produse`, {
      method: "PUT",
      body: {
        grupaPct: "0",
        invelitori: inv.map((i, k) => ({ cheie: `I${k + 1}`, produsId: i.produs.id, culoare: i.culoare, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" })),
        linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, ...(l.invelitoare ? { invelitoare: l.invelitoare } : {}), ...(l.culoare ? { culoare: l.culoare } : {}) })),
        sipci: [],
        zonaB: [],
      },
    });
  const baza = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const deschide = async (id, ancora = "produse") => {
    await page.goto(`${BAZA}/oferte`, { waitUntil: "networkidle0" });
    await page.goto(`${BAZA}/oferte/${id}#${ancora}`, { waitUntil: "networkidle0" });
    await page.waitForSelector("#rubrica-invelitori", { timeout: 20000 });
    await pauza(2200);
  };
  const stare = () => page.evaluate(() => (document.querySelector(".stare-salvare")?.textContent ?? "").trim());
  const gata = async () => {
    await pauza(1200);
    await asteapta(async () => ["salvat", "NU e salvată"].includes(await stare()), 15000);
    return stare();
  };
  // alegerea dintr-o lista: "gaseste" e o expresie care intoarce <select>-ul
  const alegeIn = async (gaseste, valoare) => {
    const start = Date.now();
    let r = "fara lista";
    while (Date.now() - start < 15000) {
      r = await page.evaluate(
        (sel, val) => {
          const s = eval(sel);
          if (!s || s.disabled) return "fara lista";
          const optiune = [...s.options].find((o) => o.value === val || o.textContent.trim() === val);
          if (!optiune) return `fara optiunea „${val}”: ${[...s.options].map((o) => o.textContent.trim()).join(" | ")}`;
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, optiune.value);
          s.dispatchEvent(new Event("change", { bubbles: true }));
          return "ok";
        },
        gaseste,
        valoare,
      );
      if (r === "ok" || r.startsWith("fara optiunea")) break;
      await pauza(300);
    }
    await pauza(600);
    return r;
  };
  const invSelect = (eticheta) => `(() => [...document.querySelectorAll('#rubrica-invelitori [data-bloc="principala"] label.bi-rand')].find((l) => l.querySelector("span")?.textContent.trim() === ${JSON.stringify(eticheta)})?.querySelector("select") ?? null)()`;
  const alegeInv = (eticheta, valoare) => alegeIn(invSelect(eticheta), valoare);
  const valoareInv = (eticheta) => page.evaluate((sel) => eval(sel)?.value ?? null, invSelect(eticheta));
  const campIn = (radacina, eticheta) => `(() => [...(document.querySelector(${JSON.stringify(radacina)})?.querySelectorAll("label.camp") ?? [])].filter((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith(${JSON.stringify(eticheta)})).map((l) => l.querySelector("select")).filter(Boolean).pop() ?? null)()`;
  const fereastra = () => page.evaluate(() => {
    const d = document.querySelector('.fundal-dialog[role="dialog"]');
    return d ? { nume: d.getAttribute("aria-label"), text: d.innerText.replace(/\s+/g, " ").trim(), bife: [...d.querySelectorAll('input[type="checkbox"]')].map((b) => ({ text: b.closest("label")?.innerText.trim() ?? "", pusa: b.checked })) } : null;
  });
  const asteaptaFereastra = async (nume) => {
    await asteapta(async () => (await fereastra())?.nume === nume, 15000);
    await pauza(300);
    return fereastra();
  };
  const apasaInFereastra = async (text) => {
    const ok = await page.evaluate((t) => {
      const b = [...document.querySelectorAll('.fundal-dialog[role="dialog"] button')].find((x) => x.textContent.trim() === t);
      b?.click();
      return Boolean(b);
    }, text);
    await pauza(700);
    return ok;
  };
  const apasaStatus = async (text) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate((t) => [...document.querySelectorAll(".rand-statusuri button")].find((b) => b.textContent.trim() === t)?.click(), text);
    await pauza(1800);
  };
  const mesajePagina = () => page.evaluate(() => [...document.querySelectorAll(".mesaj.eroare, .mesaj")].map((m) => m.textContent.trim()).join(" | "));
  const filaProduse = () => page.evaluate(() => ({ punct: Boolean(document.querySelector("#tab-produse .punct-rosu")), text: (document.querySelector("#tab-produse .fila-rezumat")?.textContent ?? "").trim(), mentiune: (document.querySelector(".mentiune-oprire")?.textContent ?? "").trim() }));
  const laRubrica = async (id) => {
    await page.evaluate((i) => document.getElementById(`rubrica-${i}`)?.scrollIntoView({ block: "start" }), id);
    await pauza(400);
  };
  const laElement = async (selector, bloc = "center") => {
    await page.evaluate((s, b) => document.querySelector(s)?.scrollIntoView({ block: b }), selector, bloc);
    await pauza(400);
  };
  // aceeasi captura pe desktop si pe telefon (390 px); "pregateste" readuce in cadru ce trebuie vazut
  const capturi = async (nume, pregateste) => {
    if (pregateste) await pregateste();
    await A.captura(nume);
    // 390 px fara „telefon” emulat: schimbarea emularii reincarca pagina si ar inchide fereastra de pe ecran
    await page.setViewport({ width: 390, height: 844 });
    await pauza(900);
    if (pregateste) await pregateste();
    await A.captura(`${nume}-390`);
    await page.setViewport({ width: 1366, height: 900 });
    await pauza(700);
  };

  const MAT = { finisaj: "mat", grosime: "0,50 mm" };
  const culoriMat = culori("mat", "0,50 mm");
  const C1 = culoriMat.includes("RAL 7016") ? "RAL 7016" : culoriMat[0];

  // ================================================================ 1. BUG-33 b strans: invelitoarea fara culoare opreste tot
  const o1 = await oferta("Probă Browser S31b Fără Culoare");
  await salveaza(o1.id, [{ produs: t18("mat", "0,50 mm"), culoare: null }], []);
  await deschide(o1.id);
  const marcaj = await page.evaluate(() => ({ camp: Boolean(document.querySelector("#rubrica-invelitori .fara-culoare select")), mesaj: document.querySelector("#rubrica-invelitori .mesaj-fara-culoare")?.textContent.trim() ?? "" }));
  v.verifica("BUG-33 b: învelitoarea fără culoare e marcată, cu mesajul nou (statusul și documentele oprite; oferta se salvează)", marcaj.camp && /statusul și documentele .* sunt oprite/.test(marcaj.mesaj) && /se salvează/.test(marcaj.mesaj), JSON.stringify(marcaj));
  let fila = await filaProduse();
  v.verifica("BUG-33 b: fila Produse are punctul roșu „învelitoare fără culoare”, iar lângă stare apare mențiunea cu clic", fila.punct && /învelitoare fără culoare/.test(fila.text) && fila.mentiune === "învelitoare fără culoare", JSON.stringify(fila));
  await apasaStatus("Transmisă");
  await asteapta(async () => /nu are culoare/.test(await mesajePagina()), 10000);
  let refuz = await mesajePagina();
  v.verifica("BUG-33 b: „Transmisă” e oprit, cu mesajul care numește învelitoarea; statusul rămâne cel de dinainte", /Învelitoarea principală .*T18.* nu are culoare: alege culoarea/.test(refuz) && /statusul și documentele sunt oprite/.test(refuz) && (await baza(o1.id)).status !== "TRANSMISA", refuz.slice(0, 240));
  await page.evaluate(() => [...document.querySelectorAll(".rand-oferta .meniu-actiuni > button")].find((b) => b.textContent.includes("PDF"))?.click());
  await pauza(400);
  await page.evaluate(() => [...document.querySelectorAll('.rand-oferta [role="menuitem"]')].find((b) => b.textContent.trim().startsWith("Ofert"))?.click());
  await pauza(1500);
  const docDupaPdf = (await baza(o1.id)).documente?.length ?? 0;
  refuz = await mesajePagina();
  v.verifica("BUG-33 b: PDF-ul ofertei e oprit și el (niciun document generat)", docDupaPdf === 0 && /nu are culoare/.test(refuz), `documente: ${docDupaPdf} · ${refuz.slice(0, 160)}`);
  const refuzuriServer = [];
  for (const s of ["TRANSMISA", "ACCEPTATA", "DE_COMANDAT", "COMANDAT"]) refuzuriServer.push((await A.api(`/api/oferte/${o1.id}/status`, { method: "PUT", body: { status: s, livrareBilka: { tip: "DEPOZIT" } } })).status);
  for (const tip of ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"]) refuzuriServer.push((await A.api(`/api/oferte/${o1.id}/documente`, { method: "POST", body: { tip } })).status);
  v.verifica("BUG-33 b: și serverul oprește toate statusurile și toate PDF-urile (409)", refuzuriServer.every((x) => x === 409), refuzuriServer.join(" "));
  await capturi("f-01-bug33b-fara-culoare-status-si-pdf-oprite", () => page.evaluate(() => window.scrollTo(0, 0)));
  await capturi("f-02-bug33b-invelitoarea-marcata", () => laElement('#rubrica-invelitori [data-bloc="principala"]', "start"));
  // cu culoarea aleasa (un clic), oprirea dispare
  v.verifica("BUG-33 b: culoarea se alege dintr-un clic", (await alegeInv("Culoare", C1)) === "ok");
  v.verifica("oferta se salvează cu culoarea aleasă", (await gata()) === "salvat", await stare());
  fila = await filaProduse();
  v.verifica("BUG-33 b: cu culoarea aleasă punctul roșu și mențiunea dispar", !/fără culoare/.test(fila.text) && fila.mentiune === "", JSON.stringify(fila));
  await apasaStatus("Transmisă");
  v.verifica("BUG-33 b: cu culoarea aleasă statusul trece („Transmisă”) și PDF-ul se generează", (await baza(o1.id)).status === "TRANSMISA" && (await A.api(`/api/oferte/${o1.id}/documente`, { method: "POST", body: { tip: "OFERTA" } })).status === 201);

  // ================================================================ 2. BUG-33 b strans: accesoriul special 2 ML ramas fara culoare (ca MGM-0008)
  const d10 = (await A.api(`/api/oferte/catalog/speciale?${q({ categorie: SPECIALE, ...MAT })}`)).produse.find((p) => p.treapta === "D10");
  const o2 = await oferta("Probă Browser S31b Special Fără Cheie");
  await salveaza(o2.id, [{ produs: t18("mat", "0,50 mm"), culoare: C1 }], [{ rubrica: SPECIALE, produs: d10, cantitate: "5" }]);
  v.verifica("special 2 ML fără cheie de culoare: serverul oprește statusul, cu mesajul lui", /nu are culoare \(a rămas fără învelitoare\)/.test((await A.api(`/api/oferte/${o2.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } })).eroare ?? ""));
  await deschide(o2.id);
  const orfane = await page.evaluate(() => ({ banda: document.querySelector("#rubrica-speciale .sectiune-fara-culoare .banda")?.textContent.trim() ?? "", randuri: [...document.querySelectorAll("#rubrica-speciale .sectiune-fara-culoare tbody tr")].map((r) => r.innerText.replace(/\s+/g, " ").trim()) }));
  v.verifica("special 2 ML fără cheie de culoare: se vede pe ecran, marcat (până acum era invizibil)", /fără culoare/.test(orfane.banda) && orfane.randuri.length === 1 && /D10/.test(orfane.randuri[0]), JSON.stringify(orfane));
  fila = await filaProduse();
  v.verifica("special 2 ML fără cheie de culoare: punctul roșu „accesorii fără culoare”", fila.punct && /accesorii fără culoare/.test(fila.text), JSON.stringify(fila));
  await capturi("f-03-bug33b-accesoriu-special-fara-culoare", () => laElement("#rubrica-speciale", "start"));
  await page.evaluate(() => [...document.querySelectorAll("#rubrica-speciale .sectiune-fara-culoare button")].find((b) => b.textContent.trim() === "Mută la învelitoarea principală")?.click());
  v.verifica("„Mută la învelitoarea principală”: oferta se salvează", (await gata()) === "salvat", await stare());
  let d2 = await baza(o2.id);
  v.verifica("special 2 ML mutat la învelitoare: aceeași treaptă și cantitate, legat de învelitoare; statusul trece", d2.linii.some((l) => l.rubrica === SPECIALE && l.invelitoareId === d2.invelitori[0].id && l.cantitate === "5" && /D10/.test(l.denumire)) && (await A.api(`/api/oferte/${o2.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } })).status === 200);

  // ================================================================ 3. BUG-31: fereastra la schimbarea finisajului / grosimii
  // accesorii standard pe mat 0,50 si cheia noua (T18, la o singura alegere distanta) pe care unele au echivalent si altele nu
  const candidati = [];
  for (const text of ["Bordur", "Coam", "Dolie", "Sort", "Pazie", "Opritor", "Racord"]) for (const p of await cauta(text, STANDARD, MAT)) if (p.finisaj === "mat" && p.grosime === "0,50 mm" && !candidati.some((x) => x.id === p.id)) candidati.push(p);
  const cheiNoi = t18uri.filter((p) => (p.optiune ?? "") === (t18("mat", "0,50 mm").optiune ?? "") && ((p.finisaj !== "mat" && p.grosime === "0,50 mm") || (p.finisaj === "mat" && p.grosime !== "0,50 mm")));
  cheiNoi.sort((a, b) => Number(b.finisaj === "lucios") - Number(a.finisaj === "lucios"));
  let aleasa = null;
  for (const p of cheiNoi) {
    const r = await potriviri({ finisaj: p.finisaj, grosime: p.grosime }, candidati);
    const cuEchivalent = candidati.filter((c) => r.find((x) => x.produsId === c.id)?.fel === "echivalent");
    const faraEchivalent = candidati.filter((c) => r.find((x) => x.produsId === c.id)?.fel === "fara-echivalent");
    if (cuEchivalent.length >= 2 && faraEchivalent.length >= 1) {
      aleasa = { produs: p, cuEchivalent: cuEchivalent.slice(0, 3), faraEchivalent: faraEchivalent.slice(0, 1), echivalente: r };
      break;
    }
  }
  v.verifica("date: există o cheie T18 pe care unele accesorii standard au același produs, iar altele nu", Boolean(aleasa), aleasa ? `${aleasa.produs.finisaj} · ${aleasa.produs.grosime}: ${aleasa.cuEchivalent.length} cu echivalent, fără: ${aleasa.faraEchivalent.map((p) => p.denumire).join("; ")}` : `chei încercate: ${cheiNoi.map((p) => `${p.finisaj} ${p.grosime}`).join(", ")} · ${candidati.length} accesorii`);
  if (aleasa) {
    const fixareMat = await lista(MAT);
    const holt = fixareMat.find((p) => /holțșuruburi/i.test(p.denumire));
    const membrana = fixareMat.find((p) => !p.finisaj && !/holțșuruburi|spray|corector/i.test(p.denumire));
    const o3 = await oferta("Probă Browser S31b Schimbare Finisaj");
    const liniiInainte = [
      ...aleasa.cuEchivalent.map((p, k) => ({ rubrica: STANDARD, produs: p, cantitate: String(12 - k), invelitoare: "I1" })),
      ...aleasa.faraEchivalent.map((p) => ({ rubrica: STANDARD, produs: p, cantitate: "3", invelitoare: "I1" })),
      { rubrica: FIXARE, produs: holt, cantitate: "5", invelitoare: "I1" },
      { rubrica: FIXARE, produs: membrana, cantitate: "2", invelitoare: "I1" },
    ];
    await salveaza(o3.id, [{ produs: t18("mat", "0,50 mm"), culoare: C1 }], liniiInainte);
    await deschide(o3.id);
    const schimbaFinisaj = aleasa.produs.finisaj !== "mat";
    const schimba = () => (schimbaFinisaj ? alegeInv("Finisaj", aleasa.produs.finisaj) : alegeInv("Grosime", aleasa.produs.grosime));
    v.verifica(`învelitoarea: ${schimbaFinisaj ? `finisajul „${aleasa.produs.finisaj}”` : `grosimea „${aleasa.produs.grosime}”`} se alege din listă`, (await schimba()) === "ok");
    let f = await asteaptaFereastra("Învelitoarea se schimbă");
    const holtPotrivire = (await potriviri({ finisaj: aleasa.produs.finisaj, grosime: aleasa.produs.grosime }, [holt]))[0];
    const nrTrec = aleasa.cuEchivalent.length + (holtPotrivire.fel === "echivalent" ? 1 : 0);
    v.verifica("BUG-31: fereastra unică apare la schimbarea cheii, cu rândul „… accesorii completate trec și ele pe …”", Boolean(f) && new RegExp(`Cele ${nrTrec} accesorii completate trec și ele pe ${aleasa.produs.finisaj} · ${aleasa.produs.grosime.replace(" mm", "")}`).test(f?.text ?? ""), f?.text.slice(0, 300));
    v.verifica("BUG-31: fereastra are rândul „1 nu există pe cheia nouă și rămâne pe loc, marcat: …”, cu numele produsului", (f?.text ?? "").includes(`1 nu există pe cheia nouă și rămâne pe loc, marcat: ${aleasa.faraEchivalent[0].denumire}.`), f?.text.slice(0, 500));
    v.verifica("BUG-31: fereastra are „Da, continuă” și „Nu”", /Da, continuă/.test(f?.text ?? "") && /\bNu\b/.test(f?.text ?? ""));
    await capturi("f-04-bug31-fereastra-schimbare-finisaj-cu-fara-echivalent");
    await apasaInFereastra("Nu");
    v.verifica("BUG-31: la „Nu” învelitoarea rămâne cum era (finisaj, grosime, culoare)", (await valoareInv("Finisaj")) === "mat" && (await valoareInv("Grosime")) === "0,50 mm" && (await valoareInv("Culoare")) === C1, `${await valoareInv("Finisaj")} · ${await valoareInv("Grosime")} · ${await valoareInv("Culoare")}`);
    await gata();
    let d3 = await baza(o3.id);
    v.verifica("BUG-31: la „Nu” nimic nu s-a schimbat pe ofertă", d3.invelitori[0].finisaj === "mat" && d3.linii.filter((l) => l.rubrica === STANDARD).every((l) => l.finisaj === "mat"));
    await schimba();
    await asteaptaFereastra("Învelitoarea se schimbă");
    await apasaInFereastra("Da, continuă");
    if (!(await valoareInv("Culoare"))) await alegeInv("Culoare", culori(aleasa.produs.finisaj, aleasa.produs.grosime)[0]);
    v.verifica("BUG-31: după „Da, continuă” oferta se salvează", (await gata()) === "salvat", await stare());
    d3 = await baza(o3.id);
    const std3 = d3.linii.filter((l) => l.rubrica === STANDARD);
    const trecute = aleasa.cuEchivalent.map((p, k) => {
      const nou = aleasa.echivalente.find((x) => x.produsId === p.id).produs;
      return std3.some((l) => l.produsId === nou.id && l.cantitate === String(12 - k) && l.invelitoareId === d3.invelitori[0].id);
    });
    v.verifica("BUG-31: accesoriile cu finisaj și grosime au trecut pe același produs în cheia nouă, cu cantitatea lor", d3.invelitori[0].finisaj === aleasa.produs.finisaj && d3.invelitori[0].grosime === aleasa.produs.grosime && trecute.every(Boolean), std3.map((l) => `${l.denumire} × ${l.cantitate}`).join(" | "));
    v.verifica("BUG-31: accesoriul fără echivalent a rămas pe loc, cu cantitatea lui; produsul fără finisaj a rămas același", std3.some((l) => l.produsId === aleasa.faraEchivalent[0].id && l.cantitate === "3") && d3.linii.some((l) => l.produsId === membrana.id && l.cantitate === "2"));
    if (holtPotrivire.fel === "echivalent") v.verifica("BUG-31: holțșuruburile au trecut pe perechea de pe același rând al listei, cu aceeași cantitate", d3.linii.some((l) => l.produsId === holtPotrivire.produs.id && l.cantitate === "5"), d3.linii.filter((l) => l.rubrica === FIXARE).map((l) => `${l.denumire} × ${l.cantitate}`).join(" | "));
    await pauza(1500);
    const banda = await page.evaluate(() => document.querySelector("#rubrica-invelitori .alta-cheie")?.innerText.replace(/\s+/g, " ").trim() ?? "");
    v.verifica("BUG-31: ce a rămas fără echivalent e marcat sub învelitoare („nu există pe cheia învelitorii”)", banda.includes("1 accesoriu legat nu există pe cheia învelitorii") && banda.includes(aleasa.faraEchivalent[0].denumire) && /statusul și documentele sunt oprite/.test(banda), banda.slice(0, 300));
    const randMarcat = await page.evaluate(() => [...document.querySelectorAll("#rubrica-standard tr.rand-alta-cheie")].map((r) => r.innerText.replace(/\s+/g, " ").trim()));
    v.verifica("BUG-31: rândul lui e marcat și în rubrica de accesorii", randMarcat.length === 1 && /nu există pe cheia învelitorii/.test(randMarcat[0]), randMarcat.join(" | "));
    await apasaStatus("Transmisă");
    await asteapta(async () => /nu există pe cheia învelitorii/.test(await mesajePagina()), 10000);
    v.verifica("BUG-31: accesoriul fără echivalent oprește statusul (ecran și server)", (await baza(o3.id)).status !== "TRANSMISA" && (await A.api(`/api/oferte/${o3.id}/documente`, { method: "POST", body: { tip: "OFERTA" } })).status === 409, (await mesajePagina()).slice(0, 200));
    await capturi("f-05-bug31-fara-echivalent-marcat-si-oprit", () => laElement("#rubrica-invelitori .alta-cheie"));
  }

  // ================================================================ 4. BUG-31: oferta salvata cu accesorii pe alta cheie (ca IDM-0056) si butonul
  const LUCIOS = { finisaj: "lucios", grosime: "0,50 mm" };
  const capacMat = (await cauta("Capac coam", FIXARE, MAT)).find((p) => p.finisaj === "mat");
  const zincat19 = (await lista({ finisaj: "zincat", grosime: "0,50 mm" })).find((p) => p.cod === "SUZME408019");
  const sprayMat = (await lista(MAT)).find((p) => /^Spray corector/.test(p.denumire));
  const CL = culori("lucios", "0,50 mm")[0];
  const o4 = await oferta("Probă Browser S31b Salvată Pe Altă Cheie");
  await salveaza(o4.id, [{ produs: t18("lucios", "0,50 mm"), culoare: CL }], [
    { rubrica: FIXARE, produs: capacMat, cantitate: "2", invelitoare: "I1" },
    { rubrica: FIXARE, produs: zincat19, cantitate: "5", invelitoare: "I1" },
    { rubrica: FIXARE, produs: sprayMat, cantitate: "1", invelitoare: "I1" },
  ]);
  await deschide(o4.id);
  await asteapta(async () => page.evaluate(() => Boolean(document.querySelector("#rubrica-invelitori .alta-cheie"))), 15000);
  const banda4 = await page.evaluate(() => document.querySelector("#rubrica-invelitori .alta-cheie")?.innerText.replace(/\s+/g, " ").trim() ?? "");
  v.verifica("BUG-31: oferta salvată cu accesorii pe altă cheie apare marcată la deschidere (capacul mat și holțșuruburile zincate; spray-ul nu)", banda4.includes("2 accesorii legate de învelitoare sunt pe altă cheie decât ea") && banda4.includes(capacMat.denumire) && banda4.includes(zincat19.denumire) && !banda4.includes("Spray") && /Trece accesoriile pe cheia învelitorii/.test(banda4), banda4.slice(0, 320));
  fila = await filaProduse();
  v.verifica("BUG-31: fila Produse are punctul roșu „accesorii pe altă cheie”, cu mențiunea lângă stare", fila.punct && /accesorii pe altă cheie/.test(fila.text) && fila.mentiune === "accesorii pe altă cheie", JSON.stringify(fila));
  const d4inainte = await baza(o4.id);
  v.verifica("BUG-31: nimic nu se corectează de la sine la deschidere", d4inainte.linii.some((l) => l.produsId === capacMat.id) && d4inainte.linii.some((l) => l.produsId === zincat19.id));
  await apasaStatus("Transmisă");
  await asteapta(async () => /pe altă cheie decât/.test(await mesajePagina()), 10000);
  v.verifica("BUG-31: cât nu e comandată, marcajul oprește statusul și documentele", (await baza(o4.id)).status !== "TRANSMISA" && (await A.api(`/api/oferte/${o4.id}/documente`, { method: "POST", body: { tip: "OFERTA" } })).status === 409, (await mesajePagina()).slice(0, 220));
  await capturi("f-06-bug31-oferta-salvata-marcata-cu-buton", () => laElement("#rubrica-invelitori .alta-cheie"));
  await laRubrica("fixare");
  await asteapta(async () => page.evaluate(() => document.querySelectorAll("#rubrica-fixare tr.rand-alta-cheie").length >= 2), 15000);
  const randuri4 = await page.evaluate(() => [...document.querySelectorAll("#rubrica-fixare tr.rand-alta-cheie")].map((r) => r.innerText.replace(/\s+/g, " ").trim()));
  v.verifica("BUG-31: rândurile de pe altă cheie sunt marcate și în rubrica Fixare și etanșare (două; spray-ul nu)", randuri4.length === 2 && randuri4.every((t) => /pe altă cheie decât învelitoarea/.test(t)), randuri4.join(" | "));
  await capturi("f-07-bug31-randurile-marcate-in-rubrica", () => laElement("#rubrica-fixare tr.rand-alta-cheie"));
  await page.evaluate(() => [...document.querySelectorAll("#rubrica-invelitori .alta-cheie button")].find((b) => b.textContent.trim() === "Trece accesoriile pe cheia învelitorii")?.click());
  let f4 = await asteaptaFereastra("Accesoriile trec pe cheia învelitorii");
  v.verifica("BUG-31: butonul deschide aceeași fereastră („Cele 2 accesorii completate trec pe cheia învelitorii: …”, „Da, continuă” / „Nu”)", /Cele 2 accesorii completate trec pe cheia învelitorii: lucios · 0,50/.test(f4?.text ?? "") && /Da, continuă/.test(f4?.text ?? ""), f4?.text.slice(0, 300));
  await capturi("f-08-bug31-butonul-fereastra");
  await apasaInFereastra("Da, continuă");
  v.verifica("BUG-31: după „Da, continuă” oferta se salvează", (await gata()) === "salvat", await stare());
  const d4 = await baza(o4.id);
  const fix4 = d4.linii.filter((l) => l.rubrica === FIXARE);
  v.verifica("BUG-31: capacul a trecut pe lucios × 2, holțșuruburile pe perechea în culoare × 5, spray-ul a rămas cum era", fix4.some((l) => /^Capac coamă/.test(l.denumire) && l.finisaj === "lucios" && l.cantitate === "2") && fix4.some((l) => l.cod === "SUCME408019" && l.cantitate === "5") && fix4.some((l) => l.produsId === sprayMat.id && l.cantitate === "1") && fix4.length === 3, fix4.map((l) => `${l.denumire} × ${l.cantitate}`).join(" | "));
  await pauza(1200);
  fila = await filaProduse();
  v.verifica("BUG-31: marcajul a dispărut, iar statusul și PDF-ul trec", !fila.mentiune && !(await page.evaluate(() => Boolean(document.querySelector("#rubrica-invelitori .alta-cheie")))) && (await A.api(`/api/oferte/${o4.id}/documente`, { method: "POST", body: { tip: "OFERTA" } })).status === 201 && (await A.api(`/api/oferte/${o4.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } })).status === 200, JSON.stringify(fila));

  // ================================================================ 5. M18: intrebarea, eticheta, bifele, „Culori în comandă”
  const pluvialMat = await A.api(`/api/oferte/catalog/pluvial?${q({ finisaj: "mat", sistem: "150 / 100" })}`);
  const piesa150 = pluvialMat.implicite.find((p) => /150/.test(p.sistem ?? "")) ?? pluvialMat.implicite[0];
  // culorile pluvialului stau pe produs (catalog), nu in lista de referinta
  const culoriPluvial = (piesa150.culoriDisponibile ?? "").split(/[,;]/).map((c) => c.trim()).filter(Boolean).map((c) => (/^\d{4}$/.test(c) ? `RAL ${c}` : c));
  const ALTA = culoriPluvial.find((c) => c !== C1 && c === "RAL 3011") ?? culoriPluvial.find((c) => c !== C1);
  const NOUA = culoriMat.find((c) => c !== C1 && c !== ALTA && culoriPluvial.includes(c));
  const o5 = await oferta("Probă Browser S31b Alte Culori");
  const bord = candidati.find((p) => /Bordur/.test(p.denumire)) ?? candidati[0];
  await salveaza(o5.id, [{ produs: t18("mat", "0,50 mm"), culoare: C1 }], [
    { rubrica: STANDARD, produs: bord, cantitate: "8", invelitoare: "I1" },
    { rubrica: PLUVIAL, produs: piesa150, cantitate: "4", culoare: { ral: C1, finisaj: "mat", grosime: null } },
  ]);
  await deschide(o5.id);
  v.verifica("M18: sistemul pluvial aflat pe culoarea învelitorii nu poartă etichetă și nimic nu întreabă la deschidere", !(await fereastra()) && (await page.evaluate(() => document.querySelectorAll(".eticheta.alta-culoare").length)) === 0);
  await page.evaluate(() => [...document.querySelectorAll("#rubrica-pluvial button")].find((b) => b.textContent.trim() === "+ Adaugă sistem pluvial")?.click());
  await pauza(1200);
  const culoareB = campIn("#rubrica-pluvial", "Culoare");
  v.verifica(`M18: la al doilea sistem pluvial aleg ${ALTA} (învelitoarea e ${C1})`, (await alegeIn(culoareB, ALTA)) === "ok");
  let f5 = await asteaptaFereastra("Altă culoare decât învelitoarea");
  v.verifica("M18: softul întreabă, cu textul din hotărâre și „Da, rămâne” / „Nu, schimb”", (f5?.text ?? "").includes(`Învelitoarea e ${C1} mat. La sistemul pluvial B ai ales ${ALTA}. Rămâne așa?`) && /Da, rămâne/.test(f5?.text ?? "") && /Nu, schimb/.test(f5?.text ?? ""), f5?.text);
  await capturi("f-09-m18-intrebarea-alta-culoare");
  await apasaInFereastra("Nu, schimb");
  v.verifica("M18: la „Nu, schimb” rubrica revine la „alege…”", (await page.evaluate((sel) => eval(sel)?.value, culoareB)) === "", String(await page.evaluate((sel) => eval(sel)?.value, culoareB)));
  await alegeIn(culoareB, ALTA);
  await asteaptaFereastra("Altă culoare decât învelitoarea");
  await apasaInFereastra("Da, rămâne");
  await pauza(1500);
  v.verifica("M18: la „Da, rămâne” culoarea rămâne cea aleasă", (await page.evaluate((sel) => eval(sel)?.value, campIn("#rubrica-pluvial", "Culoare"))) === ALTA);
  // o piesa in sistemul nou, ca sa fie in oferta
  const casutaB = await (async () => {
    await asteapta(async () => page.evaluate(() => {
      const panouri = [...document.querySelectorAll("#rubrica-pluvial .panou")];
      return Boolean(panouri[panouri.length - 1]?.querySelector('input[data-camp="cantitate"]'));
    }), 15000);
    return (await page.evaluateHandle(() => {
      const panouri = [...document.querySelectorAll("#rubrica-pluvial .panou")];
      return panouri[panouri.length - 1]?.querySelector('input[data-camp="cantitate"]') ?? null;
    })).asElement();
  })();
  await casutaB.focus();
  await casutaB.type("3");
  await page.keyboard.press("Tab");
  v.verifica("M18: oferta cu două sisteme pluviale pe culori diferite se salvează (culorile diferite rămân permise)", (await gata()) === "salvat", await stare());
  let etichete = await page.evaluate(() => [...document.querySelectorAll(".eticheta.alta-culoare")].map((e) => `${e.closest(".panou")?.querySelector("strong")?.textContent.trim().slice(0, 16)}: ${e.textContent.trim()}`));
  v.verifica("M18: rubrica aflată pe altă culoare poartă eticheta „altă culoare decât învelitoarea” (doar ea)", etichete.length === 1 && /altă culoare decât învelitoarea/.test(etichete[0]), etichete.join(" | "));
  await capturi("f-10-m18-eticheta-alta-culoare", () => laElement("#rubrica-pluvial", "start"));
  await deschide(o5.id);
  etichete = await page.evaluate(() => [...document.querySelectorAll(".eticheta.alta-culoare")].map((e) => e.textContent.trim()));
  v.verifica("M18: la redeschidere eticheta e calculată din date, iar softul nu întreabă nimic", etichete.length === 1 && !(await fereastra()), etichete.join(" | "));
  v.verifica("M18: culorile diferite nu opresc nimic (statusul „Transmisă” trece)", (await A.api(`/api/oferte/${o5.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } })).status === 200);

  // pct. 12: schimbarea culorii invelitorii - bifele
  // S31, oprirea 3 (M19, pct. 14): oferta e de-acum „Transmisă” - intai vine intrebarea „variantă sau aici”
  // (scriptul raspunde „Modific aici”), apoi fereastra cu bifele
  const m19 = await raspundeModificAici(page);
  await deschide(o5.id);
  v.verifica(`pct. 12: schimb culoarea învelitorii din ${C1} în ${NOUA}`, (await alegeInv("Culoare", NOUA)) === "ok");
  f5 = await asteaptaFereastra("Învelitoarea se schimbă");
  v.verifica("pct. 14 (S31, oprirea 3): pe oferta transmisă, întâi a venit întrebarea M19 (o dată), apoi fereastra cu bifele", m19.cate() === 1 && f5?.nume === "Învelitoarea se schimbă", String(m19.cate()));
  const bifaA = f5?.bife.find((b) => b.text.includes(`(${C1})`));
  const bifaB = f5?.bife.find((b) => b.text.includes(`(${ALTA})`));
  v.verifica("pct. 12: fereastra întreabă pentru fiecare rubrică aflată pe altă culoare decât cea nouă, cu bifa „trece și pe …”", f5?.bife.length === 2 && f5.bife.every((b) => b.text.includes(`trece și pe ${NOUA}`)), JSON.stringify(f5?.bife));
  v.verifica("pct. 12: bifa e pusă din start la rubrica aflată pe culoarea învelitorii și nepusă la cea aleasă anume pe altă culoare", bifaA?.pusa === true && bifaB?.pusa === false, JSON.stringify(f5?.bife));
  await capturi("f-11-pct12-fereastra-schimbare-culoare-cu-bife");
  await apasaInFereastra("Nu");
  v.verifica("pct. 12: la „Nu” învelitoarea rămâne pe culoarea ei", (await valoareInv("Culoare")) === C1, String(await valoareInv("Culoare")));
  await alegeInv("Culoare", NOUA);
  await asteaptaFereastra("Învelitoarea se schimbă");
  await apasaInFereastra("Da, continuă");
  v.verifica("pct. 12: după „Da, continuă” oferta se salvează", (await gata()) === "salvat", await stare());
  let d5 = await baza(o5.id);
  const pl5 = d5.linii.filter((l) => l.rubrica === PLUVIAL);
  v.verifica("pct. 12: învelitoarea și rubrica bifată au trecut pe culoarea nouă, cu produsele și cantitățile lor; rubrica nebifată a rămas", d5.invelitori[0].culoare === NOUA && pl5.some((l) => l.produsId === piesa150.id && l.culoareRal === NOUA && l.cantitate === "4") && pl5.some((l) => l.culoareRal === ALTA && l.cantitate === "3") && pl5.length === 2, pl5.map((l) => `${l.denumire} ${l.culoareRal} × ${l.cantitate}`).join(" | "));
  v.verifica("pct. 12: accesoriile legate de învelitoare au rămas ale ei (îi urmează culoarea singure)", d5.linii.some((l) => l.produsId === bord.id && l.invelitoareId === d5.invelitori[0].id && l.cantitate === "8"));
  await pauza(800);
  etichete = await page.evaluate(() => [...document.querySelectorAll(".eticheta.alta-culoare")].map((e) => e.textContent.trim()));
  v.verifica("pct. 12: ce a rămas pe altă culoare poartă eticheta", etichete.length === 1, etichete.join(" | "));

  // randul „Culori în comandă” in fereastra livrarii de la „De comandat”
  await apasaStatus("De comandat");
  const livrare = await asteaptaFereastra("Livrarea de la Bilka");
  // S31, oprirea 3 (BUG-34 b): finisajul sta langa „învelitoare”, nu la sfarsitul grupului
  const asteptat = `Culori în comandă: învelitoare (mat), accesorii și sistem pluvial ${NOUA} · sistem pluvial ${ALTA}`;
  v.verifica("M18: fereastra de la „De comandat” are rândul „Culori în comandă: …”", (livrare?.text ?? "").includes(asteptat), livrare?.text.slice(0, 260));
  await capturi("f-12-m18-culori-in-comanda-la-de-comandat");
  await apasaInFereastra("Renunță");
  // oferta cu o singura culoare: randul nu apare
  await deschide(o1.id);
  await apasaStatus("De comandat");
  const livrare1 = await asteaptaFereastra("Livrarea de la Bilka");
  v.verifica("M18: la oferta cu o singură culoare rândul „Culori în comandă” nu apare", Boolean(livrare1) && !/Culori în comandă/.test(livrare1?.text ?? ""), livrare1?.text.slice(0, 160));
  await apasaInFereastra("Renunță");

  // ================================================================ 6. oferta comandata ramane neatinsa
  const o6 = await oferta("Probă Browser S31b Comandată");
  await salveaza(o6.id, [{ produs: t18("lucios", "0,50 mm"), culoare: CL }], [{ rubrica: FIXARE, produs: (await cauta("Capac coam", FIXARE, LUCIOS)).find((p) => p.finisaj === "lucios"), cantitate: "2", invelitoare: "I1" }]);
  for (const s of ["TRANSMISA", "DE_COMANDAT", "COMANDAT"]) await A.api(`/api/oferte/${o6.id}/status`, { method: "PUT", body: { status: s, livrareBilka: { tip: "DEPOZIT" } } });
  const d6 = await baza(o6.id);
  v.verifica("oferta de probă a ajuns „Comandat”", d6.status === "COMANDAT", d6.status);
  await deschide(o6.id);
  const comandata = await page.evaluate(() => ({ banda: Boolean(document.querySelector("#rubrica-invelitori .alta-cheie")), mentiune: Boolean(document.querySelector(".mentiune-oprire")), etichete: document.querySelectorAll(".eticheta.alta-cheie-rand").length }));
  v.verifica("oferta comandată: niciun marcaj de oprire pe ecran; PDF-ul ei se generează ca până acum", !comandata.banda && !comandata.mentiune && comandata.etichete === 0 && (await A.api(`/api/oferte/${o6.id}/documente`, { method: "POST", body: { tip: "OFERTA" } })).status === 201, JSON.stringify(comandata));

  const picate = v.sumar();
  await browser.close();
  process.exit(picate ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
