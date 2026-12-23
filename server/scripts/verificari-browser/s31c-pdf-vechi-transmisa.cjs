// S31, oprirea 3 (docs/MODIFICARI-S31.md v1.8, „Decizii la planul S31” pct. 9 si 14; docs/CERERI-BUG-S25.md),
// pe instanta de pe BAZA DE TEST (datele lasate de tests/ofe-s31c.test.ts: firma cu sablonul Bilka incarcat si
// ofertele „Probă S31c …”):
//   BUG-34 a - pe oferta oprita, randul de jos al filei Produse si rezultatul din fila Preturi spun ce o opreste
//              (cu clic spre loc); „Oferta se poate comanda” doar cand nimic nu o opreste.
//   BUG-34 b - in randul „Culori în comandă”, finisajul sta langa „învelitoare”.
//   BUG-32   - PDF-urile generate inainte de o modificare apar „generat pe oferta veche” (pe oferta si pe comanda);
//              cel transmis isi pastreaza mentiunea; PDF-ul nou e la zi; cele fara amprenta raman nemarcate.
//   M21 c    - langa marcaj: totalul de pe document si cel de acum, cu diferenta; „total neschimbat”.
//   M19      - pe oferta transmisa, prima modificare intreaba o data („Creează variantă” / „Modific aici”);
//              pct. 14: intai intrebarea aceasta, apoi fereastra opririi 2.
// Desktop si 390 px. Folosire: node s31c-pdf-vechi-transmisa.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s31c@exemplu.local";
const STANDARD = "Accesorii standard";
const PLUVIAL = "Sistem pluvial";
const PDFURI = ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"];
const TRANSMISA = "Oferta a fost transmisă clientului";
const TEXT_TRANSMISA = "Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const { page } = A;
  v.verifica("conectare cu agentul de test (firma cu șablon Bilka)", A.ok);

  const invelitori = (await A.api("/api/oferte/catalog/invelitori")).produse;
  if (!invelitori?.length) throw new Error("catalogul de test lipseste - ruleaza intai tests/ofe-s31c.test.ts");
  const t18 = (finisaj, grosime) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime);
  const q = (o) => new URLSearchParams(o).toString();
  const MAT = { finisaj: "mat", grosime: "0,50 mm" };
  const borduri = ((await A.api(`/api/oferte/catalog/cauta?${q({ q: "Bordur", categorie: STANDARD, ...MAT })}`)).produse ?? []).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");
  // o bordura care exista si pe lucios 0,50 (pentru fereastra de la schimbarea finisajului)
  const peLucios = (await A.api("/api/oferte/catalog/echivalente", { method: "POST", body: { finisaj: "lucios", grosime: "0,50 mm", produse: borduri.map((p) => p.id) } })).potriviri ?? [];
  const bord = borduri.find((p) => peLucios.find((x) => x.produsId === p.id)?.fel === "echivalent") ?? borduri[0];
  const pluvialMat = await A.api(`/api/oferte/catalog/pluvial?${q({ finisaj: "mat", sistem: "150 / 100" })}`);
  const piesa = pluvialMat.implicite.find((p) => /150/.test(p.sistem ?? "")) ?? pluvialMat.implicite[0];
  const culoriPluvial = (piesa.culoriDisponibile ?? "").split(/[,;]/).map((c) => c.trim()).filter(Boolean).map((c) => (/^\d{4}$/.test(c) ? `RAL ${c}` : c));
  const C1 = "RAL 7016";
  const ALTA = culoriPluvial.find((c) => c === "RAL 3011") ?? culoriPluvial.find((c) => c !== C1);

  let nrClient = 0;
  const oferta = async (nume) => (await A.api("/api/oferte", { method: "POST", body: { client: { nume, telefon: `0730 330 ${String((nrClient += 1)).padStart(3, "0")}`, adresa: "Str. Probei 33", localitate: "Focșani" } } })).oferta;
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
  // oferta obisnuita a verificarilor: T18 mat 0,50 RAL 7016 + o bordura cu cantitatea data
  const obisnuita = (id, cantitate) => salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: C1 }], [{ rubrica: STANDARD, produs: bord, cantitate, invelitoare: "I1" }]);
  const baza = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const documente = async (id) => (await A.api(`/api/oferte/${id}/documente`)).documente ?? [];
  const genereaza = async (id, tip) => (await A.api(`/api/oferte/${id}/documente`, { method: "POST", body: { tip } })).document;
  const cautaOferta = async (nume) => ((await A.api(`/api/oferte?${q({ q: nume })}`)).oferte ?? []).find((o) => (o.client?.nume ?? o.clientNume ?? "").includes(nume) || JSON.stringify(o).includes(nume));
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
  const valoareInv = (eticheta) => page.evaluate((sel) => eval(sel)?.value ?? null, invSelect(eticheta));
  const campIn = (radacina, eticheta) => `(() => [...(document.querySelector(${JSON.stringify(radacina)})?.querySelectorAll("label.camp") ?? [])].filter((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith(${JSON.stringify(eticheta)})).map((l) => l.querySelector("select")).filter(Boolean).pop() ?? null)()`;
  const ferestre = () => page.evaluate(() => [...document.querySelectorAll('.fundal-dialog[role="dialog"]')].map((d) => ({ nume: d.getAttribute("aria-label"), text: d.innerText.replace(/\s+/g, " ").trim(), butoane: [...d.querySelectorAll("button")].map((b) => b.textContent.trim()) })));
  const asteaptaFereastra = async (nume) => {
    await asteapta(async () => (await ferestre()).some((f) => f.nume === nume), 15000);
    await pauza(300);
    return ferestre();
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
  const laElement = async (selector, bloc = "center") => {
    await page.evaluate((s, b) => document.querySelector(s)?.scrollIntoView({ block: b }), selector, bloc);
    await pauza(400);
  };
  const laFila = async (id) => {
    await page.evaluate((i) => document.getElementById(`tab-${i}`)?.click(), id);
    await pauza(900);
  };
  // aceeasi captura pe desktop si pe telefon (390 px, fara reincarcarea paginii); "pregateste" readuce in cadru ce trebuie vazut
  const capturi = async (nume, pregateste) => {
    if (pregateste) await pregateste();
    await A.captura(nume);
    await page.setViewport({ width: 390, height: 844 });
    await pauza(900);
    if (pregateste) await pregateste();
    await A.captura(`${nume}-390`);
    await page.setViewport({ width: 1366, height: 900 });
    await pauza(700);
  };
  const randJos = () => page.evaluate(() => (document.querySelector(".rand-rezultat-scurt")?.innerText ?? "").replace(/\s+/g, " ").trim());
  const casutaCantitate = () => page.evaluateHandle(() => [...document.querySelectorAll("#rubrica-standard tbody tr input")].find((i) => i.value && !i.disabled && i.type !== "search") ?? null);
  const valoareCantitate = () => page.evaluate(() => [...document.querySelectorAll("#rubrica-standard tbody tr input")].find((i) => i.value && i.type !== "search")?.value ?? null);
  // randurile din panoul Documente al ofertei: numele fisierului, marcajul, coloana „Transmis”
  const randuriDocumente = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#documente tbody tr")].map((tr) => ({
        document: tr.querySelector("td a")?.textContent.trim() ?? "",
        nume: (tr.querySelector("td .text-secundar")?.textContent ?? "").split(" · ")[0].trim(),
        marcaj: tr.querySelector(".marcaj-oferta-veche")?.textContent.trim() ?? "",
        necesar: Boolean(tr.querySelector(".marcaj-necesar-vechi")),
        transmis: tr.querySelectorAll("td")[3]?.innerText.replace(/\s+/g, " ").trim() ?? "",
      })),
    );
  const laDocumente = async (id) => {
    await deschide(id, "preturi");
    await laElement("#documente", "start");
    await asteapta(async () => (await randuriDocumente()).length > 0, 10000);
  };
  // documentele se recunosc dupa numele fisierului: -oferta-<data>, -rezumat-, -oferta-detaliata-, -tabel-facturare-
  const eOferta = (r) => /-oferta-\d{4}/.test(r.nume);
  const eRezumat = (r) => /-rezumat-/.test(r.nume);
  const leiRo = (n) => `${Number(n).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`;

  // ================================================================ 1. BUG-34 (a): randul de jos spune ce opreste oferta
  const o1 = await oferta("Probă Browser S31c Altă Cheie");
  await salveaza(o1.id, [{ produs: t18("lucios", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: STANDARD, produs: bord, cantitate: "6", invelitoare: "I1" }]);
  await deschide(o1.id);
  await asteapta(async () => /Oferta e oprită/.test(await randJos()), 10000);
  let jos = await randJos();
  v.verifica("BUG-34 a: pe oferta cu accesorii pe altă cheie, rândul de jos spune oprirea, cu numele de pe marcajul de sus", jos.includes("Oferta e oprită: accesorii pe altă cheie — statusul și documentele nu merg până e corectat."), jos);
  v.verifica("BUG-34 a: „Oferta se poate comanda” nu mai apare cât oferta e oprită; numărul de formulare rămâne scris", !/se poate comanda/i.test(jos) && /Se va genera \d+ formular/.test(jos), jos);
  const mentiuneSus = await page.evaluate(() => (document.querySelector(".mentiune-oprire")?.textContent ?? "").trim());
  v.verifica("BUG-34 a: numele din rândul de jos e cel de pe marcajul de sus", mentiuneSus === "accesorii pe altă cheie", mentiuneSus);
  await capturi("g-01-bug34a-randul-de-jos-spune-oprirea", () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)));
  // clicul duce la ce e de corectat
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.evaluate(() => document.querySelector(".rand-rezultat-scurt .oprire-jos")?.click());
  await pauza(900);
  const dus = await page.evaluate(() => {
    const m = [...document.querySelectorAll("#rubrica-invelitori *")].find((e) => /pe altă cheie decât ea/.test(e.textContent ?? "") && e.children.length <= 3);
    const r = m?.getBoundingClientRect();
    return r ? r.top >= 0 && r.top < window.innerHeight : false;
  });
  v.verifica("BUG-34 a: clicul pe rândul de jos duce la marcajul de sub învelitoare", dus);
  // fila Preturi: rezultatul motorului spune si el oprirea
  await laFila("preturi");
  const sus = await page.evaluate(() => (document.querySelector("#fila-preturi .panou:not(.compunere-pret)")?.innerText ?? "").replace(/\s+/g, " ").trim());
  v.verifica("BUG-34 a: în fila Prețuri, rezultatul spune oprirea („Du-mă acolo →”), nu „Oferta se poate comanda”", sus.includes("Oferta e oprită: accesorii pe altă cheie — statusul și documentele nu merg până e corectat.") && /Du-mă acolo →/.test(sus) && !/Oferta se poate comanda/.test(sus), sus.slice(0, 260));
  await capturi("g-02-bug34a-fila-preturi-spune-oprirea", () => page.evaluate(() => window.scrollTo(0, 0)));
  // dupa corectare: „Oferta se poate comanda”
  await laFila("produse");
  await page.evaluate(() => [...document.querySelectorAll("#rubrica-invelitori button")].find((b) => b.textContent.trim() === "Trece accesoriile pe cheia învelitorii")?.click());
  await asteaptaFereastra("Accesoriile trec pe cheia învelitorii");
  await apasaInFereastra("Da, continuă");
  v.verifica("accesoriile trec pe cheia învelitorii și oferta se salvează", (await gata()) === "salvat", await stare());
  await asteapta(async () => /Oferta se poate comanda\./.test(await randJos()), 10000);
  jos = await randJos();
  v.verifica("BUG-34 a: după corectare rândul de jos spune „Oferta se poate comanda.”", /Oferta se poate comanda\./.test(jos) && !/oprită/.test(jos), jos);
  // invelitoarea fara culoare: aceeasi regula
  const o1b = await oferta("Probă Browser S31c Fără Culoare");
  await salveaza(o1b.id, [{ produs: t18("mat", "0,50 mm"), culoare: null }], []);
  await deschide(o1b.id);
  await asteapta(async () => /Oferta e oprită/.test(await randJos()), 10000);
  jos = await randJos();
  v.verifica("BUG-34 a: la învelitoarea fără culoare rândul de jos spune „Oferta e oprită: învelitoare fără culoare …”", jos.includes("Oferta e oprită: învelitoare fără culoare — statusul și documentele nu merg până e corectat.") && !/se poate comanda/i.test(jos), jos);

  // telefon (390 px, emulat): randul de jos cu oprirea incape in ecran
  await A.telefon();
  await deschide(o1b.id);
  await asteapta(async () => /Oferta e oprită/.test(await randJos()), 10000);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await pauza(500);
  let lat = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: window.innerWidth }));
  v.verifica("telefon (390 px): rândul de jos cu oprirea încape în ecran", lat.pagina <= lat.ecran + 1 && /Oferta e oprită/.test(await randJos()), JSON.stringify(lat));
  await A.desktop();

  // ================================================================ 2. BUG-34 (b): finisajul langa „învelitoare”
  const o2 = await oferta("Probă Browser S31c Culori");
  await salveaza(o2.id, [{ produs: t18("mat", "0,50 mm"), culoare: C1 }], [
    { rubrica: STANDARD, produs: bord, cantitate: "8", invelitoare: "I1" },
    { rubrica: PLUVIAL, produs: piesa, cantitate: "4", culoare: { ral: ALTA, finisaj: "mat", grosime: null } },
  ]);
  await deschide(o2.id);
  await apasaStatus("De comandat");
  const livrare = (await asteaptaFereastra("Livrarea de la Bilka")).find((f) => f.nume === "Livrarea de la Bilka");
  const asteptat = `Culori în comandă: învelitoare (mat) și accesorii ${C1} · sistem pluvial ${ALTA}`;
  v.verifica(`BUG-34 b: „${asteptat}” — finisajul stă lângă „învelitoare”`, (livrare?.text ?? "").includes(asteptat), livrare?.text.slice(0, 260));
  await capturi("g-03-bug34b-culori-in-comanda-finisajul-langa-invelitoare");
  await apasaInFereastra("Renunță");

  // ================================================================ 3. BUG-32 si M21 (c): PDF-urile generate pe oferta veche
  const o3 = await oferta("Probă Browser S31c PDF Vechi");
  await obisnuita(o3.id, "10");
  const totalLaGenerare = (await baza(o3.id)).preturi.rezultat.totaluri.documentTotalLei;
  for (const tip of PDFURI) await genereaza(o3.id, tip);
  await laDocumente(o3.id);
  let randuri = await randuriDocumente();
  v.verifica("BUG-32: PDF-urile abia generate nu poartă niciun marcaj", randuri.length === 4 && randuri.every((r) => r.marcaj === ""), JSON.stringify(randuri.map((r) => [r.document, r.marcaj])));
  // „Marchează ca transmis” pe oferta (din ecran)
  await page.evaluate(() => {
    const tr = [...document.querySelectorAll("#documente tbody tr")].find((r) => /-oferta-\d{4}/.test(r.querySelector("td .text-secundar")?.textContent ?? ""));
    [...(tr?.querySelectorAll("button") ?? [])].find((b) => /WhatsApp/.test(b.textContent))?.click();
  });
  await asteapta(async () => (await randuriDocumente()).some((r) => /WhatsApp · /.test(r.transmis)), 10000);
  v.verifica("PDF-ul ofertei e marcat „transmis” (WhatsApp)", (await documente(o3.id)).some((d) => d.tip === "OFERTA" && d.transmisLa && d.canal === "WHATSAPP"));
  // cantitatea se schimba (10 -> 40): toate cele patru sunt „pe oferta veche”
  await obisnuita(o3.id, "40");
  const totalAcum = (await baza(o3.id)).preturi.rezultat.totaluri.documentTotalLei;
  await laDocumente(o3.id);
  randuri = await randuriDocumente();
  v.verifica("BUG-32: după schimbarea cantității, toate cele patru PDF-uri sunt marcate „generat pe oferta veche”", randuri.length === 4 && randuri.every((r) => r.marcaj.startsWith("⚠ generat pe oferta veche")), JSON.stringify(randuri.map((r) => [r.document, r.marcaj])));
  const randOferta = randuri.find(eOferta);
  const diferenta = Number(totalAcum) - Number(totalLaGenerare);
  v.verifica(
    `M21 c: lângă marcaj — „pe document: ${leiRo(totalLaGenerare)} · acum: ${leiRo(totalAcum)} (+… lei · +… %)”`,
    Number(totalAcum) > Number(totalLaGenerare) && (randOferta?.marcaj ?? "").includes(`pe document: ${leiRo(totalLaGenerare)} · acum: ${leiRo(totalAcum)} (+${leiRo(diferenta)} · +${Math.round((diferenta / Number(totalLaGenerare)) * 100)} %)`),
    randOferta?.marcaj,
  );
  v.verifica("BUG-32: PDF-ul transmis și apoi depășit arată ambele mențiuni (marcajul și „WhatsApp · data”)", /generat pe oferta veche/.test(randOferta?.marcaj ?? "") && /WhatsApp · /.test(randOferta?.transmis ?? ""), JSON.stringify(randOferta));
  await capturi("g-04-bug32-m21c-pdf-pe-oferta-veche-cu-totalurile", () => laElement("#documente", "start"));
  // telefon (390 px, emulat): panoul Documente cu marcajul si totalurile incape in ecran
  await A.telefon();
  await laDocumente(o3.id);
  lat = await page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, marcaje: document.querySelectorAll("#documente .marcaj-oferta-veche").length }));
  v.verifica("telefon (390 px): panoul Documente arată marcajul cu totalurile și pagina nu iese din ecran", lat.pagina <= lat.ecran + 1 && lat.marcaje === 4, JSON.stringify(lat));
  await A.desktop();
  // un PDF nou: fara marcaj; cel vechi ramane marcat; nimic nu s-a sters
  const nou = await genereaza(o3.id, "OFERTA");
  await laDocumente(o3.id);
  randuri = await randuriDocumente();
  const noul = randuri.find((r) => r.nume === nou.nume);
  const vechiul = randuri.find((r) => eOferta(r) && r.nume !== nou.nume);
  v.verifica("BUG-32: PDF-ul nou nu are marcaj, cel vechi rămâne marcat și niciun document nu s-a șters (5 în listă)", randuri.length === 5 && noul?.marcaj === "" && /generat pe oferta veche/.test(vechiul?.marcaj ?? ""), JSON.stringify(randuri.map((r) => [r.nume, r.marcaj.slice(0, 30)])));
  const deschis = await page.evaluate(async (href) => (await fetch(href, { credentials: "include" })).status, await page.evaluate(() => [...document.querySelectorAll("#documente tbody tr")].find((r) => r.querySelector(".marcaj-oferta-veche"))?.querySelector("td a")?.href));
  v.verifica("BUG-32: nimic nu se oprește — PDF-ul marcat se deschide ca înainte", deschis === 200, String(deschis));
  await capturi("g-05-bug32-pdf-nou-fara-marcaj-cel-vechi-marcat", () => laElement("#documente", "start"));
  // cantitatea adusa inapoi (40 -> 10): cele de la inceput nu mai sunt marcate; cel generat pe 40 e acum cel vechi
  await obisnuita(o3.id, "10");
  await laDocumente(o3.id);
  randuri = await randuriDocumente();
  v.verifica("BUG-32: schimbarea adusă înapoi — PDF-urile de la început nu mai sunt marcate (cel făcut între timp e acum cel vechi)", randuri.filter((r) => r.nume !== nou.nume).every((r) => r.marcaj === "") && /generat pe oferta veche/.test(randuri.find((r) => r.nume === nou.nume)?.marcaj ?? ""), JSON.stringify(randuri.map((r) => [r.nume, r.marcaj.slice(0, 30)])));
  // s-a schimbat altceva decat pretul (adresa lucrarii): „total neschimbat”
  const d3 = await baza(o3.id);
  await A.api(`/api/oferte/${o3.id}/antet`, { method: "PUT", body: { data: d3.data, adresaLucrarii: "Str. Lucrării 7" } });
  await laDocumente(o3.id);
  randuri = await randuriDocumente();
  const neschimbat = randuri.filter((r) => r.nume !== nou.nume);
  v.verifica("M21 c: s-a schimbat adresa lucrării, nu prețul — „generat pe oferta veche · total neschimbat”", neschimbat.length === 4 && neschimbat.every((r) => r.marcaj === "⚠ generat pe oferta veche · total neschimbat"), JSON.stringify(neschimbat.map((r) => r.marcaj)));
  await capturi("g-06-m21c-total-neschimbat", () => laElement("#documente", "start"));

  // documentele lasate de testul de server: fara total tinut minte (doar marcajul) si fara amprenta (nemarcat)
  const faraTotal = await cautaOferta("Probă S31c Total Neschimbat");
  if (v.verifica("oferta „Probă S31c Total Neschimbat” lăsată de testul de server există", Boolean(faraTotal))) {
    await laDocumente(faraTotal.id);
    randuri = await randuriDocumente();
    const rezumat = randuri.find(eRezumat);
    v.verifica("M21 c: documentul fără total ținut minte primește doar marcajul, fără totaluri", rezumat?.marcaj === "⚠ generat pe oferta veche", JSON.stringify(randuri.map((r) => [r.document, r.marcaj])));
    await capturi("g-07-m21c-document-fara-total-doar-marcajul", () => laElement("#documente", "start"));
  }
  const faraAmprenta = await cautaOferta("Probă S31c Fără Amprentă");
  if (v.verifica("oferta „Probă S31c Fără Amprentă” lăsată de testul de server există", Boolean(faraAmprenta))) {
    await laDocumente(faraAmprenta.id);
    randuri = await randuriDocumente();
    const pdfVechi = randuri.find(eOferta);
    const formulare = randuri.filter((r) => /^Formular Bilka/.test(r.document));
    v.verifica("BUG-32: PDF-ul fără amprentă (generat înainte de S31, oprirea 3) rămâne nemarcat, deși oferta s-a schimbat", Boolean(pdfVechi) && pdfVechi.marcaj === "", JSON.stringify(pdfVechi));
    v.verifica("BUG-28 rămâne: formularele Bilka își păstrează marcajul lor („generat pe necesarul vechi”)", formulare.length > 0 && formulare.every((r) => r.necesar && r.marcaj === ""), JSON.stringify(formulare));
  }

  // pe comanda: aceeasi mentiune in lista de documente
  const AD = await conectat(browser, BAZA, `admin1${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu administratorul firmei de test", AD.ok);
  const cmd = ((await AD.api(`/api/comenzi?${q({ q: "Probă S31c Comandă" })}`)).comenzi ?? [])[0];
  if (v.verifica("comanda „Probă S31c Comandă” lăsată de testul de server există", Boolean(cmd))) {
    const det = (await AD.api(`/api/comenzi/${cmd.id}`)).comanda;
    const pdfuri = (det?.documente ?? []).filter((d) => PDFURI.includes(d.tip));
    v.verifica("BUG-32: pe comandă, lista are atât PDF-uri marcate (dinaintea corectării numelui), cât și unul la zi", pdfuri.some((d) => d.peOfertaVeche === true) && pdfuri.some((d) => d.peOfertaVeche === false), JSON.stringify(pdfuri.map((d) => [d.nume, d.peOfertaVeche])));
    const pg = AD.page;
    await pg.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
    await pauza(800);
    await pg.evaluate((nr) => [...document.querySelectorAll("tr.selectabil")].find((tr) => tr.textContent.includes(nr))?.querySelectorAll("td")[2]?.click(), cmd.numarComplet);
    await asteapta(async () => pg.evaluate(() => /generat pe oferta veche/.test(document.querySelector(".casete-comanda")?.textContent ?? "")), 10000);
    const peEcran = await pg.evaluate(() => [...document.querySelectorAll(".casete-comanda .lista-documente li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
    v.verifica("BUG-32: marcajul se vede în rândul desfășurat al comenzii, doar la PDF-urile depășite", peEcran.filter((t) => /generat pe oferta veche/.test(t)).length === pdfuri.filter((d) => d.peOfertaVeche).length && peEcran.some((t) => /detaliat/.test(t) && !/generat pe oferta veche/.test(t)), JSON.stringify(peEcran));
    const inCadru = async () => {
      await pg.evaluate(() => [...document.querySelectorAll(".casete-comanda h4")].find((h) => h.textContent.trim() === "Documente")?.scrollIntoView({ block: "center" }));
      await pauza(400);
    };
    await inCadru();
    await AD.captura("g-08-bug32-marcajul-pe-comanda");
    await pg.setViewport({ width: 390, height: 844 });
    await pauza(900);
    await inCadru();
    await AD.captura("g-08-bug32-marcajul-pe-comanda-390");
    await pg.setViewport({ width: 1366, height: 900 });
  }

  // ================================================================ 4. M19: oferta transmisa - intrebarea la prima modificare
  const o4 = await oferta("Probă Browser S31c Transmisă Modific Aici");
  await obisnuita(o4.id, "10");
  await A.api(`/api/oferte/${o4.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await deschide(o4.id);
  v.verifica("M19: la deschiderea ofertei „Transmisă” nu întreabă nimic (întrebarea vine doar la o modificare)", (await ferestre()).length === 0 && (await baza(o4.id)).aFostTransmisa === true);
  await laElement("#rubrica-standard", "start");
  let casuta = await casutaCantitate();
  await casuta.asElement().focus();
  await page.keyboard.press("End");
  await page.keyboard.type("5");
  let f = await asteaptaFereastra(TRANSMISA);
  v.verifica("M19: prima modificare de cantitate aduce întrebarea, cu textul din hotărâre și cele două butoane", f.length === 1 && f[0].nume === TRANSMISA && f[0].text.includes(TEXT_TRANSMISA) && JSON.stringify(f[0].butoane) === JSON.stringify(["Creează variantă", "Modific aici"]), JSON.stringify(f));
  v.verifica("M19: până la răspuns cantitatea rămâne cea de dinainte (10)", (await valoareCantitate()) === "10", String(await valoareCantitate()));
  await capturi("g-09-m19-intrebarea-la-prima-modificare");
  await apasaInFereastra("Modific aici");
  v.verifica("M19: la „Modific aici” modificarea începută se face (105) și oferta se salvează", (await valoareCantitate()) === "105" && (await gata()) === "salvat", `${await valoareCantitate()} · ${await stare()}`);
  // a doua modificare: fara intrebare
  casuta = await casutaCantitate();
  await scrieIn(page, casuta.asElement(), "12");
  await pauza(600);
  v.verifica("M19: a doua modificare nu mai întreabă cât pagina rămâne deschisă", (await ferestre()).length === 0 && (await gata()) === "salvat" && (await baza(o4.id)).linii.some((l) => l.cantitate === "12"), JSON.stringify(await ferestre()));
  // si in fila Preturi raspunsul tine (aceeasi pagina)
  await laFila("preturi");
  const adaos = () => page.evaluateHandle(() => [...document.querySelectorAll("#fila-preturi label.camp")].find((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith("Adaos țintă"))?.querySelector("input") ?? null);
  let campAdaos = await adaos();
  if (v.verifica("fila Prețuri are câmpul „Adaos țintă %”", Boolean(campAdaos.asElement()))) {
    await scrieIn(page, campAdaos.asElement(), "33");
    await page.keyboard.press("Enter");
    await pauza(1800);
    v.verifica("M19: răspunsul ține și în fila Prețuri (aceeași pagină) — adaosul se schimbă fără altă întrebare", (await ferestre()).length === 0 && (await baza(o4.id)).tinta.valoare === "33", `${JSON.stringify(await ferestre())} · ${(await baza(o4.id)).tinta.valoare}`);
  }

  // „Creează variantă”: modificarea inceputa nu se aplica; pagina trece la varianta noua
  const o5 = await oferta("Probă Browser S31c Transmisă Variantă");
  await obisnuita(o5.id, "10");
  await A.api(`/api/oferte/${o5.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  const inainte5 = await baza(o5.id);
  await deschide(o5.id);
  await laElement("#rubrica-standard", "start");
  casuta = await casutaCantitate();
  await casuta.asElement().focus();
  await page.keyboard.press("End");
  await page.keyboard.type("5");
  await asteaptaFereastra(TRANSMISA);
  await apasaInFereastra("Creează variantă");
  await asteapta(async () => !page.url().includes(o5.id) && /\/oferte\/[0-9a-f-]{20,}/.test(page.url()), 15000);
  await pauza(2500);
  const idVarianta = page.url().split("/oferte/")[1]?.split(/[#?]/)[0];
  const varianta = idVarianta && idVarianta !== o5.id ? await baza(idVarianta) : null;
  v.verifica("M19: „Creează variantă” deschide varianta nouă (varianta 2, „În lucru”, netransmisă), cu aceleași produse", Boolean(varianta) && varianta.versiune === 2 && varianta.status === "IN_LUCRU" && varianta.aFostTransmisa === false && varianta.linii.some((l) => l.cantitate === "10"), JSON.stringify(varianta && [varianta.versiune, varianta.status, varianta.aFostTransmisa]));
  const dupa5 = await baza(o5.id);
  v.verifica("M19: oferta transmisă rămâne neatinsă (status, cantități, total) — modificarea începută nu s-a aplicat", dupa5.status === "TRANSMISA" && JSON.stringify(dupa5.linii.map((l) => [l.cod, l.cantitate])) === JSON.stringify(inainte5.linii.map((l) => [l.cod, l.cantitate])) && dupa5.preturi.rezultat.totaluri.documentTotalLei === inainte5.preturi.rezultat.totaluri.documentTotalLei);
  await capturi("g-10-m19-varianta-noua-cea-transmisa-neatinsa", () => page.evaluate(() => window.scrollTo(0, 0)));
  // pe varianta: modificarea se face fara intrebare
  if (varianta) {
    await laFila("produse");
    await laElement("#rubrica-standard", "start");
    casuta = await casutaCantitate();
    await scrieIn(page, casuta.asElement(), "25");
    await pauza(600);
    v.verifica("M19: pe variantă modificarea se face fără nicio întrebare", (await ferestre()).length === 0 && (await gata()) === "salvat" && (await baza(idVarianta)).linii.some((l) => l.cantitate === "25") && (await baza(o5.id)).linii.some((l) => l.cantitate === "10"));
  }

  // pct. 14: intai intrebarea M19, apoi fereastra opririi 2 (schimbarea finisajului)
  const o6 = await oferta("Probă Browser S31c Ordinea Ferestrelor");
  await obisnuita(o6.id, "10");
  await A.api(`/api/oferte/${o6.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await deschide(o6.id);
  await laElement('#rubrica-invelitori [data-bloc="principala"]', "start");
  v.verifica("pct. 14: schimb finisajul învelitorii pe oferta transmisă", (await alegeIn(invSelect("Finisaj"), "lucios")) === "ok");
  f = await asteaptaFereastra(TRANSMISA);
  v.verifica("pct. 14: întâi vine întrebarea M19 — o singură fereastră pe ecran", f.length === 1 && f[0].nume === TRANSMISA, JSON.stringify(f.map((x) => x.nume)));
  await apasaInFereastra("Modific aici");
  // cascada: daca grosimea a ramas de ales, o aleg (fara alta intrebare M19)
  if (!(await ferestre()).some((x) => x.nume === "Învelitoarea se schimbă")) await alegeIn(invSelect("Grosime"), "0,50 mm");
  f = await asteaptaFereastra("Învelitoarea se schimbă");
  v.verifica("pct. 14: la „Modific aici” urmează fereastra opririi 2 („Învelitoarea se schimbă”) — tot una singură", f.length === 1 && f[0].nume === "Învelitoarea se schimbă" && /trece și el pe lucios/.test(f[0].text), JSON.stringify(f));
  await capturi("g-11-pct14-dupa-modific-aici-fereastra-opririi-2");
  await apasaInFereastra("Nu");
  v.verifica("pct. 14: la „Nu” învelitoarea rămâne cum era (mat)", (await valoareInv("Finisaj")) === "mat" && (await baza(o6.id)).invelitori[0].finisaj !== "lucios", String(await valoareInv("Finisaj")));
  // „Creează variantă” la aceeasi modificare: nicio a doua fereastra, nimic aplicat
  const o6b = await oferta("Probă Browser S31c Ordinea Variantă");
  await obisnuita(o6b.id, "10");
  await A.api(`/api/oferte/${o6b.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await deschide(o6b.id);
  await alegeIn(invSelect("Finisaj"), "lucios");
  await asteaptaFereastra(TRANSMISA);
  await apasaInFereastra("Creează variantă");
  await asteapta(async () => !page.url().includes(o6b.id), 15000);
  await pauza(2000);
  const d6b = await baza(o6b.id);
  v.verifica("pct. 14: la „Creează variantă” modificarea începută nu se aplică — oferta transmisă rămâne pe mat, fără a doua fereastră", (await ferestre()).length === 0 && d6b.status === "TRANSMISA" && (d6b.invelitori[0].finisaj ?? "mat") !== "lucios" && !page.url().includes(o6b.id), JSON.stringify([d6b.status, d6b.invelitori[0].finisaj, (await ferestre()).map((x) => x.nume)]));

  // „În lucru”, dar cu un PDF marcat „transmis” acum, in pagina: intrebarea vine la prima modificare de pret
  const o7 = await oferta("Probă Browser S31c PDF Transmis");
  await obisnuita(o7.id, "10");
  await genereaza(o7.id, "OFERTA");
  await laDocumente(o7.id);
  v.verifica("oferta „În lucru” cu PDF netransmis nu e „transmisă”", (await baza(o7.id)).aFostTransmisa === false);
  await page.evaluate(() => [...document.querySelectorAll("#documente tbody tr button")].find((b) => /e-mail/.test(b.textContent))?.click());
  await asteapta(async () => (await randuriDocumente()).some((r) => /e-mail · /.test(r.transmis)), 10000);
  campAdaos = await adaos();
  await laElement("#fila-preturi label.camp input", "center");
  await scrieIn(page, campAdaos.asElement(), "41");
  await page.keyboard.press("Enter");
  f = await asteaptaFereastra(TRANSMISA);
  v.verifica("M19: PDF-ul tocmai marcat „transmis” (oferta e încă „În lucru”) — prima modificare de preț întreabă, o singură dată", f.length === 1 && f[0].nume === TRANSMISA && (await baza(o7.id)).tinta.valoare !== "41", JSON.stringify(f.map((x) => x.nume)));
  await capturi("g-12-m19-intrebarea-la-pret-pdf-transmis");
  await apasaInFereastra("Modific aici");
  await pauza(2000);
  v.verifica("M19: la „Modific aici” adaosul se schimbă, o singură dată", (await ferestre()).length === 0 && (await baza(o7.id)).tinta.valoare === "41", (await baza(o7.id)).tinta.valoare);

  // oferta „În lucru”, netransmisa: nicio intrebare
  const o8 = await oferta("Probă Browser S31c Netransmisă");
  await obisnuita(o8.id, "10");
  await deschide(o8.id);
  await laElement("#rubrica-standard", "start");
  casuta = await casutaCantitate();
  await scrieIn(page, casuta.asElement(), "14");
  await pauza(600);
  v.verifica("M19: oferta „În lucru”, netransmisă — modificarea se face fără nicio întrebare", (await ferestre()).length === 0 && (await gata()) === "salvat" && (await baza(o8.id)).linii.some((l) => l.cantitate === "14"));

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
