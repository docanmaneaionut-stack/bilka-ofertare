// S31, prima oprire (docs/MODIFICARI-S31.md v1.5; docs/CERERI-BUG-S25.md), pe instanta de pe BAZA DE TEST (datele
// lasate de tests/ofe-s31a.test.ts: firma cu sablonul Bilka incarcat, lista implicita cu randurile zincate):
//   BUG-33 a - culoarea unica se pune singura (T18 zincat -> ZINC), rubricile legate se deschid pe loc;
//   M20      - la cheia zincata lista de fixare are holtsuruburile zincate; IDM-0047 refacuta: o oferta, un formular;
//   BUG-33 b - invelitoarea fara culoare e marcata si opreste statusurile si documentele (regula stransa la oprirea 2,
//              „Decizii la planul S31” pct. 13; la prima oprire oprea doar „Comandat” si formularul Bilka); la o oferta
//              salvata nimic nu se completeaza de la sine;
//   BUG-33 c - (propunere) sectiunea de sine statatoare cu cheia invelitorii nu se deschide; una salvata asa e
//              semnalata si se muta la invelitoare;
//   BUG-33 d - (propunere) PDF-ul ofertei zincate, salvat in folderul de capturi, ca sa se vada textele;
//   BUG-30   - pozitia noua la lungimi porneste pe „alege…”; cu randuri completate si fara alegeri e „incomplet”;
//   Zona tehnica -> Referinte: coloanele noi („Doar la finisajul”, „Doar pe finisajul”).
// Desktop si 390 px. Folosire: node s31a-chei-culori.cjs <adresa> <parola> <folder-capturi>
const fs = require("fs");
const path = require("path");
const { pauza, asteapta, verificari, porneste, conectat, scrieIn, raspundeComandat } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s31a@exemplu.local";
const FIXARE = "Fixare și etanșare";
const BLOC = "#rubrica-lungimi .bloc-randuri";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const { page } = A;
  v.verifica("conectare cu agentul de test (firma cu șablon Bilka)", A.ok);
  // S31, oprirea 4 (M16): daca pagina ajunge la confirmarea de la „Comandat” (fereastra paginii), scriptul o accepta
  await raspundeComandat(page);

  const invelitori = (await A.api("/api/oferte/catalog/invelitori")).produse;
  if (!invelitori?.length) throw new Error("catalogul de test lipseste - ruleaza intai tests/ofe-s31a.test.ts");
  const t18 = (finisaj, grosime) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime);
  const q = (o) => new URLSearchParams(o).toString();
  const lista = async (cheie) => (await A.api(`/api/oferte/catalog/liste-implicite?${q({ rubrica: FIXARE, ...cheie })}`)).produse;
  const oferta = async (nume, telefon) => (await A.api("/api/oferte", { method: "POST", body: { client: { nume, telefon, adresa: "Str. Probei 31", localitate: "Focșani" } } })).oferta;
  const baza = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const deschide = async (id, ancora = "produse") => {
    await page.goto(`${BAZA}/oferte`, { waitUntil: "networkidle0" });
    await page.goto(`${BAZA}/oferte/${id}#${ancora}`, { waitUntil: "networkidle0" });
    await page.waitForSelector("#rubrica-invelitori", { timeout: 20000 });
    await pauza(2000);
  };
  const stare = () => page.evaluate(() => (document.querySelector(".stare-salvare")?.textContent ?? "").trim());
  const gata = async () => {
    await pauza(1000);
    await asteapta(async () => ["salvat", "NU e salvată"].includes(await stare()), 15000);
    return stare();
  };
  const element = async (f, ...args) => (await page.evaluateHandle(f, ...args)).asElement();
  const elementAsteptat = async (ce, f, ...args) => {
    const start = Date.now();
    while (Date.now() - start < 30000) {
      const e = await element(f, ...args);
      if (e) return e;
      await pauza(200);
    }
    throw new Error(`s31a: am așteptat 30 de secunde și n-a apărut: ${ce}`);
  };
  // cascada invelitorii principale: alegerea dintr-o lista dupa eticheta ei
  const invSelect = (eticheta) => `(() => [...document.querySelectorAll("#rubrica-invelitori label.bi-rand")].find((l) => l.querySelector("span")?.textContent.trim() === ${JSON.stringify(eticheta)})?.querySelector("select") ?? null)()`;
  const alegeInv = async (eticheta, valoare) => {
    const start = Date.now();
    let r = "fara lista";
    while (Date.now() - start < 15000) {
      r = await page.evaluate(
        (sel, val) => {
          const s = eval(sel);
          if (!s || s.disabled) return "fara lista";
          const optiune = [...s.options].find((o) => o.value === val || o.textContent.trim() === val || o.textContent.trim().startsWith(val));
          if (!optiune) return `fara optiunea: ${[...s.options].map((o) => o.textContent.trim()).join(" | ")}`;
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, optiune.value);
          s.dispatchEvent(new Event("change", { bubbles: true }));
          return "ok";
        },
        invSelect(eticheta),
        valoare,
      );
      if (r === "ok") break;
      await pauza(300);
    }
    await pauza(500);
    return r;
  };
  const valoareInv = (eticheta) => page.evaluate((sel) => eval(sel)?.value ?? null, invSelect(eticheta));
  const alege = async (radacina, idx, eticheta, valoare) => {
    const r = await page.evaluate(
      (R, i, e, val) => {
        const rad = document.querySelectorAll(R)[i];
        const s = [...(rad?.querySelectorAll("label.camp") ?? [])].find((l) => (l.querySelector("span")?.textContent ?? "").trim() === e)?.querySelector("select");
        if (!s) return "fara lista";
        const optiune = typeof val === "number" ? s.options[val]?.value : val;
        if (optiune === undefined || ![...s.options].some((x) => x.value === optiune)) return `fara optiunea: ${[...s.options].map((x) => x.value).join(" | ")}`;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, optiune);
        s.dispatchEvent(new Event("change", { bubbles: true }));
        return "ok";
      },
      radacina,
      idx,
      eticheta,
      valoare,
    );
    await pauza(400);
    return r;
  };
  const valoare = (radacina, idx, eticheta) => page.evaluate((R, i, e) => [...(document.querySelectorAll(R)[i]?.querySelectorAll("label.camp") ?? [])].find((l) => (l.querySelector("span")?.textContent ?? "").trim() === e)?.querySelector("select")?.value ?? null, radacina, idx, eticheta);
  const apasa = async (radacina, text, idx = 0) => {
    const ok = await page.evaluate((R, t, i) => {
      const b = [...(document.querySelectorAll(R)[i] ?? document).querySelectorAll("button")].find((x) => x.textContent.trim().startsWith(t));
      b?.click();
      return Boolean(b);
    }, radacina, text, idx);
    await pauza(450);
    return ok;
  };
  const apasaStatus = async (text) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate((t) => [...document.querySelectorAll(".rand-statusuri button")].find((b) => b.textContent.trim() === t)?.click(), text);
    await pauza(1800);
  };
  const mesajePagina = () => page.evaluate(() => [...document.querySelectorAll(".mesaj")].map((m) => m.textContent.trim()).join(" | "));
  const laRubrica = async (id) => {
    await page.evaluate((i) => document.getElementById(`rubrica-${i}`)?.scrollIntoView({ block: "start" }), id);
    await pauza(400);
  };

  // ================================================================ IDM-0047 refacuta: T18 zincat 0,50 + 5 cutii de holtsuruburi
  const o1 = await oferta("Probă Browser S31 T18 Zincat", "0730 310 100");
  await deschide(o1.id);
  v.verifica("învelitoarea: Tip „Tablă cutată”, Model T18 se aleg din liste", (await alegeInv("Tip", "Tablă cutată")) === "ok" && (await alegeInv("Model", "T18")) === "ok", `${await valoareInv("Tip")} · ${await valoareInv("Model")}`);
  v.verifica("învelitoarea: finisaj zincat, grosime 0,50 mm", (await alegeInv("Finisaj", "zincat")) === "ok" && (await alegeInv("Grosime", "0,50 mm")) === "ok");
  v.verifica("BUG-33 a: la zincat (o singură culoare) softul pune singur ZINC", (await valoareInv("Culoare")) === "ZINC", String(await valoareInv("Culoare")));
  await scrieIn(page, await elementAsteptat("prima lungime a panotajului", () => document.querySelector('#rubrica-invelitori input[data-camp="lungime"]')), "2");
  await scrieIn(page, await elementAsteptat("primele bucăți ale panotajului", () => document.querySelector('#rubrica-invelitori input[data-camp="bucati"]')), "67");
  await page.keyboard.press("Tab");
  const titluFixare = await (async () => {
    await asteapta(async () => page.evaluate(() => /pentru .*T18/.test(document.getElementById("rubrica-fixare")?.textContent ?? "")), 15000);
    return page.evaluate(() => [...document.querySelectorAll("#rubrica-fixare h3, #rubrica-fixare .titlu-sectiune, #rubrica-fixare strong")].map((x) => x.textContent.trim()).find((t) => /^pentru /.test(t)) ?? (document.getElementById("rubrica-fixare")?.textContent ?? "").slice(0, 160));
  })();
  v.verifica("BUG-33 a: rubricile legate se deschid pe loc, pe cheia învelitorii (ZINC · zincat · 0,50)", /T18/.test(titluFixare) && /ZINC/.test(titluFixare) && /zincat/.test(titluFixare), titluFixare);
  await asteapta(async () => page.evaluate(() => document.querySelectorAll('#rubrica-fixare input[aria-label^="Cantitate Holțșuruburi"]').length >= 6), 15000);
  const holtPeEcran = await page.evaluate(() => [...document.querySelectorAll('#rubrica-fixare input[aria-label^="Cantitate Holțșuruburi"]')].map((i) => i.getAttribute("aria-label").replace(/^Cantitate /, "")));
  v.verifica("M20: la cheia zincată lista de fixare are cele șase holțșuruburi zincate, în ordinea listei (lemn 35 · 20 · 55 · 70, metal 19 · 35)", holtPeEcran.length === 6 && holtPeEcran.every((d) => /^Holțșuruburi zincate/.test(d)) && /lemn – 4,8 × 35/.test(holtPeEcran[0]) && /lemn – 4,8 × 20/.test(holtPeEcran[1]) && /metal – 4,8 × 19/.test(holtPeEcran[4]) && /metal – 4,8 × 35/.test(holtPeEcran[5]), holtPeEcran.join(" | "));
  await scrieIn(page, await elementAsteptat("căsuța holțșuruburilor zincate de metal 4,8 × 19", () => document.querySelector('#rubrica-fixare input[aria-label^="Cantitate Holțșuruburi zincate, metal – 4,8 × 19"]')), "5");
  await page.keyboard.press("Tab");
  v.verifica("oferta T18 zincat + 5 cutii se salvează", (await gata()) === "salvat", await stare());
  let d1 = await baza(o1.id);
  const fix1 = d1.linii.filter((l) => l.rubrica === FIXARE);
  v.verifica("M20: pe ofertă e „Holțșuruburi zincate, metal – 4,8 × 19 mm · 5”, legate de învelitoare; învelitoarea are culoarea ZINC", fix1.length === 1 && fix1[0].denumire === "Holțșuruburi zincate, metal – 4,8 × 19 mm" && fix1[0].cantitate === "5" && fix1[0].invelitoareId === d1.invelitori[0].id && d1.invelitori[0].culoare === "ZINC", JSON.stringify(fix1.map((l) => [l.denumire, l.cantitate, l.invelitoareId])));
  v.verifica("IDM-0047 refăcută: o ofertă, un singur formular Bilka", d1.structura?.rezultat?.formulareBilka.length === 1, String(d1.structura?.rezultat?.formulareBilka.length));
  await laRubrica("invelitori");
  await A.captura("e-01-bug33-t18-zincat-culoarea-pusa-singura");
  await laRubrica("fixare");
  await A.captura("e-02-m20-holtsuruburi-zincate-in-lista");
  await A.api(`/api/oferte/${o1.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await A.api(`/api/oferte/${o1.id}/status`, { method: "PUT", body: { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } } });
  const f1 = await A.api(`/api/oferte/${o1.id}/formulare-bilka`, { method: "POST", body: {} });
  v.verifica("M20: formularul se generează — unul singur, fără „Nu au loc” și fără altă mențiune", f1.status === 201 && f1.documente.length === 1 && f1.avertizari.length === 0, JSON.stringify({ status: f1.status, formulare: f1.documente?.length, avertizari: f1.avertizari }));
  // BUG-33 d (propunere): PDF-ul ofertei zincate, pus in folderul de capturi ca sa se vada textele
  const pdf = await A.api(`/api/oferte/${o1.id}/documente`, { method: "POST", body: { tip: "OFERTA" } });
  if (pdf.status === 201 && CAPTURI) {
    const octeti = await page.evaluate(async (cale) => {
      const r = await fetch(cale, { credentials: "include" });
      return [...new Uint8Array(await r.arrayBuffer())];
    }, `/api/oferte/${o1.id}/documente/${pdf.document.id}`);
    fs.writeFileSync(path.join(CAPTURI, "e-03-bug33d-oferta-t18-zincat.pdf"), Buffer.from(octeti));
  }
  v.verifica("BUG-33 d: PDF-ul ofertei zincate s-a generat (salvat în folderul de capturi, pentru hotărârea pe texte)", pdf.status === 201, String(pdf.status));

  // ================================================================ BUG-33 b: invelitoarea fara culoare
  const o2 = await oferta("Probă Browser S31 Fără Culoare", "0730 310 101");
  await deschide(o2.id);
  await alegeInv("Tip", "Tablă cutată");
  await alegeInv("Model", "T18");
  await alegeInv("Finisaj", "mat");
  await alegeInv("Grosime", "0,50 mm");
  v.verifica("BUG-33 a: la mat 0,50 (mai multe culori) rămâne „alege…”", (await valoareInv("Culoare")) === "", String(await valoareInv("Culoare")));
  await scrieIn(page, await elementAsteptat("prima lungime a panotajului", () => document.querySelector('#rubrica-invelitori input[data-camp="lungime"]')), "2");
  await scrieIn(page, await elementAsteptat("primele bucăți ale panotajului", () => document.querySelector('#rubrica-invelitori input[data-camp="bucati"]')), "10");
  await page.keyboard.press("Tab");
  v.verifica("învelitoarea fără culoare se salvează (oferta se poate face)", (await gata()) === "salvat", await stare());
  await pauza(600);
  const marcaj = await page.evaluate(() => ({ camp: Boolean(document.querySelector("#rubrica-invelitori .fara-culoare select")), mesaj: document.querySelector("#rubrica-invelitori .mesaj-fara-culoare")?.textContent.trim() ?? "", punct: Boolean(document.querySelector("#tab-produse .punct-rosu")), subFila: document.querySelector("#tab-produse .fila-rezumat")?.textContent.trim() ?? "", incomplet: Boolean(document.querySelector(".mentiune-incomplet")) }));
  // S31, oprirea 2 („Decizii la planul S31” pct. 13): BUG-33 (b) s-a strans - invelitoarea fara culoare e „incompleta” si
  // opreste TOATE statusurile si TOATE documentele (nu doar „Comandat” si formularul Bilka)
  v.verifica("BUG-33 b: învelitoarea fără culoare e marcată pe ecran, cu mesajul ei", marcaj.camp && /statusul și documentele .* sunt oprite/.test(marcaj.mesaj), JSON.stringify(marcaj));
  v.verifica("BUG-33 b (strâns): fila Produse are punctul roșu „învelitoare fără culoare”, cu mențiunea lângă stare", marcaj.punct && /învelitoare fără culoare/.test(marcaj.subFila) && marcaj.incomplet, JSON.stringify(marcaj));
  await laRubrica("invelitori");
  await A.captura("e-04-bug33b-invelitoare-fara-culoare-marcata");
  await apasaStatus("Transmisă");
  await asteapta(async () => /nu are culoare/.test(await mesajePagina()), 10000);
  v.verifica("BUG-33 b (strâns): niciun status nu trece („Transmisă” e oprit, cu mesajul care numește învelitoarea)", /Învelitoarea .*T18.* nu are culoare/.test(await mesajePagina()) && (await baza(o2.id)).status !== "TRANSMISA", (await mesajePagina()).slice(0, 220));
  const pdf2 = await A.api(`/api/oferte/${o2.id}/documente`, { method: "POST", body: { tip: "OFERTA" } });
  v.verifica("BUG-33 b (strâns): PDF-ul de ofertă e oprit și el", pdf2.status === 409 && /nu are culoare/.test(pdf2.eroare ?? ""), `${pdf2.status} ${pdf2.eroare ?? ""}`.slice(0, 220));
  const refuzDeComandat = await A.api(`/api/oferte/${o2.id}/status`, { method: "PUT", body: { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } } });
  const refuzFormular = await A.api(`/api/oferte/${o2.id}/formulare-bilka`, { method: "POST", body: {} });
  // oferta fara culoare nu mai ajunge la „De comandat”: formularul Bilka e oprit inca de la status (oprirea lui pe o oferta
  // ajunsa in „De comandat” inainte de regula e in tests/ofe-s31a.test.ts)
  v.verifica("BUG-33 b: „De comandat” e refuzat, cu mesajul care numește învelitoarea, iar formularul Bilka nu se generează", refuzDeComandat.status === 409 && /Învelitoarea .*T18.* nu are culoare/.test(refuzDeComandat.eroare ?? "") && refuzFormular.status === 409, `${refuzDeComandat.status} ${refuzDeComandat.eroare ?? ""} · ${refuzFormular.status} ${refuzFormular.eroare ?? ""}`.slice(0, 300));
  await page.evaluate(() => window.scrollTo(0, 0));
  await A.captura("e-05-bug33b-formularul-refuzat");
  await apasaStatus("Comandat");
  await asteapta(async () => /nu are culoare/.test(await mesajePagina()), 10000);
  const refuzComandat = await mesajePagina();
  v.verifica("BUG-33 b: „Comandat” e refuzat, cu mesajul care numește învelitoarea; statusul rămâne cel de dinainte", /Învelitoarea .*T18.* nu are culoare/.test(refuzComandat) && (await baza(o2.id)).status === "IN_LUCRU", refuzComandat.slice(0, 260));
  await page.evaluate(() => window.scrollTo(0, 0));
  await A.captura("e-06-bug33b-comandat-refuzat");
  // cu culoarea aleasa (un clic), marcajul dispare
  await deschide(o2.id);
  await page.evaluate((sel) => {
    const s = eval(sel);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, s.options[1].value);
    s.dispatchEvent(new Event("change", { bubbles: true }));
  }, invSelect("Culoare"));
  await gata();
  await pauza(500);
  v.verifica("BUG-33 b: cu culoarea aleasă, marcajul și punctul roșu dispar", await page.evaluate(() => !document.querySelector("#rubrica-invelitori .fara-culoare select") && !document.querySelector("#tab-produse .punct-rosu")));

  // oferta SALVATA cu invelitoare zincata fara culoare (ca IDM-0047): nimic nu se completeaza de la sine
  const o3 = await oferta("Probă Browser S31 Salvată Fără Culoare", "0730 310 102");
  const s3 = await A.api(`/api/oferte/${o3.id}/produse`, { method: "PUT", body: { grupaPct: "0", invelitori: [{ cheie: "I1", produsId: t18("zincat", "0,50 mm").id, culoare: null, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }], linii: [], sipci: [], zonaB: [] } });
  await deschide(o3.id);
  const salvata = { culoare: await valoareInv("Culoare"), marcata: await page.evaluate(() => Boolean(document.querySelector("#rubrica-invelitori .fara-culoare select"))), inBaza: (await baza(o3.id)).invelitori[0].culoare };
  v.verifica("BUG-33: la o ofertă salvată nimic nu se completează de la sine — învelitoarea zincată fără culoare apare marcată", s3.status === 200 && salvata.culoare === "" && salvata.marcata && salvata.inBaza === null, JSON.stringify(salvata));

  // ================================================================ BUG-33 c (propunere): sectiunea de sine statatoare cu cheia invelitorii
  await deschide(o1.id);
  // o1 e in „De comandat”: produsele se mai pot schimba
  await laRubrica("fixare");
  await apasa("#rubrica-fixare", "+ Secțiune de sine stătătoare");
  await alege("#rubrica-fixare", 0, "Finisaj", "zincat");
  await alege("#rubrica-fixare", 0, "Grosime", "0,50 mm");
  const deSine = await page.evaluate(() => ({ culoare: [...document.querySelectorAll("#rubrica-fixare label.camp")].find((l) => l.querySelector("span")?.textContent.trim() === "Culoare")?.querySelector("select")?.value ?? null, mesaj: [...document.querySelectorAll("#rubrica-fixare .mesaj-rand")].map((m) => m.textContent.trim()).find((t) => /cheia învelitorii principale/.test(t)) ?? "", buton: [...document.querySelectorAll("#rubrica-fixare button")].find((b) => b.textContent.trim() === "Deschide secțiunea")?.disabled ?? null }));
  v.verifica("BUG-33 a: în secțiunea de sine stătătoare, zincat 0,50 primește singur ZINC", deSine.culoare === "ZINC", JSON.stringify(deSine));
  v.verifica("BUG-33 c: cu cheia învelitorii principale secțiunea nu se deschide, iar ecranul spune unde se trec produsele", deSine.buton === true && /e chiar cheia învelitorii principale/.test(deSine.mesaj) && /secțiunea învelitorii/.test(deSine.mesaj), JSON.stringify(deSine));
  await A.captura("e-07-bug33c-sectiunea-cu-cheia-invelitorii-nu-se-deschide");

  // oferta salvata cu o astfel de sectiune (ca IDM-0047): semnalata, „Mută la învelitoare” -> un singur formular
  const o4 = await oferta("Probă Browser S31 Secțiune Cu Cheia Învelitorii", "0730 310 103");
  const zincate = (await lista({ finisaj: "zincat", grosime: "0,50 mm" })).filter((p) => /holțșuruburi/i.test(p.denumire));
  await A.api(`/api/oferte/${o4.id}/produse`, { method: "PUT", body: { grupaPct: "0", invelitori: [{ cheie: "I1", produsId: t18("zincat", "0,50 mm").id, culoare: "ZINC", panotaj: [{ lungimeM: "2", bucati: 67 }], montaj: "acoperis" }], linii: [{ cheie: "F1", rubrica: FIXARE, produsId: zincate.find((p) => p.cod === "SUZME408019").id, cantitate: "5", culoare: { ral: "ZINC", finisaj: "zincat", grosime: "0,50 mm" } }], sipci: [], zonaB: [] } });
  const inainte = (await baza(o4.id)).structura?.rezultat?.formulareBilka.length;
  await deschide(o4.id);
  await laRubrica("fixare");
  const banda = await page.evaluate(() => ({ text: document.querySelector("#rubrica-fixare .aceeasi-cheie")?.textContent.trim() ?? "", buton: [...document.querySelectorAll("#rubrica-fixare button")].some((b) => b.textContent.trim() === "Mută la învelitoare") }));
  v.verifica("BUG-33 c: oferta salvată cu o secțiune pe cheia învelitorii (ca IDM-0047) pleacă pe două formulare și e semnalată, cu „Mută la învelitoare”", inainte === 2 && /aceeași cheie ca învelitoarea — pleacă pe formular Bilka separat/.test(banda.text) && banda.buton, JSON.stringify({ inainte, banda }));
  await A.captura("e-08-bug33c-sectiune-salvata-semnalata");
  await apasa("#rubrica-fixare", "Mută la învelitoare");
  await gata();
  const d4 = await baza(o4.id);
  const fix4 = d4.linii.filter((l) => l.rubrica === FIXARE);
  v.verifica("BUG-33 c: „Mută la învelitoare” → șuruburile sunt ale învelitorii, cu aceeași cantitate, și oferta are un singur formular", fix4.length === 1 && fix4[0].invelitoareId === d4.invelitori[0].id && fix4[0].cantitate === "5" && d4.structura?.rezultat?.formulareBilka.length === 1 && (await page.evaluate(() => !document.querySelector("#rubrica-fixare .aceeasi-cheie"))), JSON.stringify({ linii: fix4.map((l) => [l.cod, l.cantitate, l.invelitoareId]), formulare: d4.structura?.rezultat?.formulareBilka.length }));
  await laRubrica("fixare");
  await A.captura("e-09-bug33c-dupa-muta-la-invelitoare");

  // ================================================================ BUG-30: lungimile pe „alege…”
  const o5 = await oferta("Probă Browser S31 Lungimi", "0730 310 104");
  await deschide(o5.id);
  await laRubrica("lungimi");
  await asteapta(async () => page.evaluate(() => { const b = [...document.querySelectorAll("#rubrica-lungimi button")].find((x) => x.textContent.trim().startsWith("+ Adaugă accesoriu la lungimi")); return Boolean(b) && !b.disabled; }), 15000);
  await apasa("#rubrica-lungimi", "+ Adaugă accesoriu la lungimi");
  const noua = { treapta: await valoare(BLOC, 0, "Treaptă"), finisaj: await valoare(BLOC, 0, "Finisaj"), grosime: await valoare(BLOC, 0, "Grosime"), culoare: await valoare(BLOC, 0, "Culoare"), text: await page.evaluate((B) => document.querySelectorAll(B)[0]?.querySelector("p")?.textContent.trim() ?? "", BLOC) };
  v.verifica("BUG-30: poziția nouă la lungimi pornește cu treapta, finisajul, grosimea și culoarea pe „alege…”, fără produs", noua.treapta === "" && noua.finisaj === "" && noua.grosime === "" && noua.culoare === "" && /nimic nu se alege singur/.test(noua.text), JSON.stringify(noua));
  await A.captura("e-10-bug30-pozitie-noua-pe-alege");
  await scrieIn(page, await elementAsteptat("lungimea primului rând", (B) => document.querySelectorAll(B)[0]?.querySelector('input[aria-label="Lungime poziția 1"]') ?? null, BLOC), "2,5");
  await scrieIn(page, await elementAsteptat("bucățile primului rând", (B) => document.querySelectorAll(B)[0]?.querySelector('input[aria-label="Bucăți poziția 1"]') ?? null, BLOC), "4");
  await page.keyboard.press("Tab");
  await pauza(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
  const inc = await page.evaluate((B) => ({ mentiune: document.querySelector(".mentiune-incomplet")?.textContent.trim() ?? "", punct: Boolean(document.querySelector("#tab-produse .punct-rosu")), mesaj: document.querySelectorAll(B)[0]?.querySelector(".mesaj-rand")?.textContent.trim() ?? "" }), BLOC);
  v.verifica("BUG-30: rânduri completate fără treaptă, finisaj și grosime → „incomplet” (mențiunea, punctul roșu, mesajul din poziție); nimic nu ajunge în ofertă", inc.mentiune === "1 rând incomplet" && inc.punct && /nu sunt în ofertă/.test(inc.mesaj) && (await baza(o5.id)).linii.length === 0, JSON.stringify(inc));
  await laRubrica("lungimi");
  await A.captura("e-11-bug30-pozitie-incompleta");
  await apasaStatus("Transmisă");
  v.verifica("BUG-30: poziția incompletă oprește statusul (rămâne „În lucru”)", (await baza(o5.id)).status === "IN_LUCRU");
  await alege(BLOC, 0, "Treaptă", "D05");
  await alege(BLOC, 0, "Finisaj", "zincat");
  const grosimiZincat = await page.evaluate((B) => [...([...document.querySelectorAll(B)[0].querySelectorAll("label.camp")].find((l) => l.querySelector("span").textContent.trim() === "Grosime")?.querySelector("select")?.options ?? [])].map((o) => o.value).filter(Boolean), BLOC);
  await alege(BLOC, 0, "Grosime", grosimiZincat[0]);
  const ales = { culoare: await valoare(BLOC, 0, "Culoare"), stare: await gata() };
  const d5 = await baza(o5.id);
  v.verifica("BUG-30 + BUG-33 a: după cele trei alegeri poziția are produsul lor (D05 zincat), culoarea unică ZINC pusă singură, și se salvează", ales.culoare === "ZINC" && ales.stare === "salvat" && d5.linii.length === 1 && /D05/.test(d5.linii[0].denumire) && /zincat/.test(d5.linii[0].denumire) && d5.linii[0].culoareRal === "ZINC", JSON.stringify({ ales, linii: d5.linii.map((l) => [l.denumire, l.culoareRal]) }));
  await laRubrica("lungimi");
  await A.captura("e-12-bug30-dupa-alegeri-zinc-pus-singur");

  // ================================================================ telefon (390 px)
  await A.telefon();
  await deschide(o3.id);
  await laRubrica("invelitori");
  const tel1 = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, marcata: Boolean(document.querySelector("#rubrica-invelitori .fara-culoare select")), mesaj: Boolean(document.querySelector("#rubrica-invelitori .mesaj-fara-culoare")) }));
  v.verifica("telefon (390 px): învelitoarea fără culoare e marcată, cu mesajul ei, fără ieșire din ecran", tel1.pagina <= tel1.ecran + 1 && tel1.marcata && tel1.mesaj, JSON.stringify(tel1));
  await page.evaluate(() => document.querySelector("#rubrica-invelitori .fara-culoare")?.scrollIntoView({ block: "center" }));
  await pauza(300);
  await A.captura("e-13-telefon-invelitoare-fara-culoare");
  await deschide(o1.id);
  await laRubrica("fixare");
  const tel2 = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, zincate: document.querySelectorAll('#rubrica-fixare input[aria-label^="Cantitate Holțșuruburi zincate"]').length }));
  v.verifica("telefon (390 px): lista de fixare pe cheia zincată, cu holțșuruburile zincate, fără ieșire din ecran", tel2.pagina <= tel2.ecran + 1 && tel2.zincate === 6, JSON.stringify(tel2));
  await A.captura("e-14-telefon-fixare-zincata");
  await A.desktop();

  // ================================================================ Zona tehnica -> Referinte: coloanele noi
  const G = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  await G.mergi("/zona-tehnica/referinte/liste-implicite", "table");
  await pauza(800);
  const colListe = await G.page.evaluate(() => ({ antet: [...document.querySelectorAll("table thead th")].map((t) => t.textContent.trim()), zincat: [...document.querySelectorAll("table tbody tr")].filter((tr) => [...tr.querySelectorAll("input, td")].some((x) => (x.value ?? x.textContent ?? "").trim() === "zincat")).length }));
  v.verifica("Zona tehnică → Referințe → Liste implicite: coloana „Doar la finisajul”, cu rândurile zincate", G.ok && colListe.antet.includes("Doar la finisajul") && colListe.zincat >= 6, JSON.stringify(colListe));
  await G.page.evaluate(() => [...document.querySelectorAll("table tbody tr")].find((tr) => [...tr.querySelectorAll("input, td")].some((x) => /Holțșuruburi zincate/.test(x.value ?? x.textContent ?? "")))?.scrollIntoView({ block: "center" }));
  await pauza(300);
  await G.captura("e-15-referinte-liste-implicite-coloana-finisaj");
  await G.mergi("/zona-tehnica/referinte/corespondenta-formular-bilka", "table");
  await pauza(800);
  const colCor = await G.page.evaluate(() => ({ antet: [...document.querySelectorAll("table thead th")].map((t) => t.textContent.trim()), suz: [...document.querySelectorAll("table tbody tr")].filter((tr) => [...tr.querySelectorAll("input, td")].some((x) => /^SUZ/.test((x.value ?? x.textContent ?? "").trim()))).length }));
  v.verifica("Zona tehnică → Referințe → Formular Bilka: coloana „Doar pe finisajul”, cu cele șase coduri SUZ", colCor.antet.includes("Doar pe finisajul") && colCor.suz === 6, JSON.stringify(colCor));
  await G.page.evaluate(() => [...document.querySelectorAll("table tbody tr")].find((tr) => [...tr.querySelectorAll("input, td")].some((x) => /^SUZ/.test((x.value ?? x.textContent ?? "").trim())))?.scrollIntoView({ block: "center" }));
  await pauza(300);
  await G.captura("e-16-referinte-corespondenta-coloana-doar-pe-finisajul");

  const picate = v.sumar();
  await browser.close();
  process.exit(picate ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
