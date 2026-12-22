// S32, oprirea 2 (docs/MODIFICARI-S32.md v1.4, M15 - ciorna, partea 1; „Decizii la planul S32” pct. 3, 4, 6, 7),
// pe instanta de test, pe BAZA DE TEST (datele lasate de tests/ofe-s32b.test.ts: contul „agent1” are doua ciorne
// cu produse - una cu „Pentru cine e” - si nicio ciorna goala; „agent2” are ciornele lui):
//   - lista de oferte: butonul „Ciornă” intre „Află preț” si „+ Ofertă nouă”; „Ciornele mele (n)” sub randul
//     butoanelor (pentru cine e, cand a fost inceputa, ce contine, totalul, „Deschide”, cosul); ciornele nu sunt in
//     lista de oferte si nu se numara;
//   - „Ciornă” deschide pe loc pagina cu produse si preturi: „Ciornă” in locul numarului, randul de lamurire in
//     locul statusurilor, fila a treia „Prețuri”; fara PDF, formulare, „Salvează”, meniul ofertei; nicio cerere
//     refuzata de server la deschidere; ciorna goala nu apare in „Ciornele mele” si e redeschisa de buton;
//   - produsele si preturile lucreaza ca la oferta („Grupă %” schimbata de pe ecran se salveaza singura);
//   - fila Date generale: lamurirea si „Pentru cine e”; fila Preturi: fara „Preia prețuri din oferta…” si fara
//     documente - locul lor spune „după «Treci la ofertă»”;
//   - ciorna altui cont nu se deschide nici cu adresa ei directa (nici pentru Administratorul firmei);
//   - „Șterge ciorna”: cu intrebare cand are ceva in ea („Da, șterge / Nu”), fara intrebare cand e goala;
//   - regula de server „Treci la ofertă” (fereastra ei: s32c-treci-la-oferta.cjs): ciorna devine oferta „În lucru”, cu
//     numarul urmator al contului, in lista, cu statusuri si documente.
// Desktop si 390 px. Folosire: node s32b-ciorna.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s32b@exemplu.local";
const PENTRU_CINE = "dl. Popescu, Mărășești — sună joi";

(async () => {
  const browser = await porneste();
  const A1 = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const A2 = await conectat(browser, BAZA, `agent2${S}`, PAROLA, CAPTURI);
  const AD = await conectat(browser, BAZA, `admin1${S}`, PAROLA, CAPTURI);
  const AG = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu cei doi agenți, cu Administratorul firmei de test și cu Admin general", A1.ok && A2.ok && AD.ok && AG.ok);

  const latimi = (ses) => ses.page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth }));
  // aceeasi captura pe desktop si pe telefon (390 px, fara reincarcarea paginii); intoarce latimile de pe telefon
  const capt = async (ses, nume, pregateste) => {
    if (pregateste) await pregateste();
    await ses.captura(nume);
    await ses.page.setViewport({ width: 390, height: 844 });
    await pauza(500);
    if (pregateste) await pregateste();
    await ses.captura(`${nume}-390`);
    const l = await latimi(ses);
    await ses.page.setViewport({ width: 1366, height: 900 });
    await pauza(400);
    return l;
  };
  const text = (ses, selector) => ses.page.evaluate((s) => (document.querySelector(s)?.textContent ?? "").replace(/\s+/g, " ").trim(), selector);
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
  // cererile ofertei refuzate de server cat e deschisa pagina (ciorna nu trebuie sa ceara istoric, notite, documente)
  const refuzate = [];
  A1.page.on("response", (r) => {
    if (r.status() >= 400 && /\/api\/oferte\//.test(r.url())) refuzate.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
  });

  // ============================ lista de oferte: butonul si „Ciornele mele”
  const lista = async (ses) => {
    await ses.mergi("/oferte", ".antet-pagina");
    await pauza(600);
  };
  const ciorneleMele = (ses) =>
    ses.page.evaluate(() => {
      const zona = document.querySelector(".ciornele-mele");
      if (!zona) return null;
      return {
        titlu: zona.querySelector("h2")?.textContent ?? "",
        numar: Number(zona.querySelector(".numar-ciorne")?.textContent ?? "0"),
        randuri: [...zona.querySelectorAll("li")].map((li) => ({ text: (li.textContent ?? "").replace(/\s+/g, " ").trim(), pentruCine: li.querySelector(".ciorna-pentru-cine")?.textContent ?? null, continut: li.querySelector(".ciorna-continut")?.textContent ?? "", total: li.querySelector(".ciorna-total")?.textContent ?? "", deschide: li.querySelector("a")?.getAttribute("href") ?? null, cos: Boolean(li.querySelector(".cos")) })),
      };
    });
  const numaratori = (ses) => text(ses, ".antet-pagina .text-secundar");
  const contor = async () => (await AG.api("/api/oferte/contor/ZBG")).ultimulNumar;

  await lista(A1);
  const butoane = await A1.page.evaluate(() => [...document.querySelectorAll(".antet-pagina .actiuni > a, .antet-pagina .actiuni > button")].map((b) => (b.textContent ?? "").trim()));
  v.verifica("lista de oferte: „Ciornă” stă între „Află preț” și „+ Ofertă nouă”", butoane.join(" | ") === "Află preț | Ciornă | + Ofertă nouă", butoane.join(" | "));
  let cm = await ciorneleMele(A1);
  v.verifica("„Ciornele mele”: titlul cu numărul (2), sub rândul butoanelor", cm?.titlu === "Ciornele mele" && cm.numar === 2 && cm.randuri.length === 2, JSON.stringify(cm && { numar: cm.numar, randuri: cm.randuri.length }));
  const cuNume = cm?.randuri.find((r) => r.pentruCine);
  const faraNume = cm?.randuri.find((r) => !r.pentruCine);
  v.verifica("rândul cu „Pentru cine e”: numele e primul pe rând", Boolean(cuNume) && cuNume.pentruCine === PENTRU_CINE && cuNume.text.startsWith(PENTRU_CINE), cuNume?.text);
  v.verifica("pe fiecare rând: când a fost începută, ce conține (învelitoarea și suprafața), totalul, „Deschide” și coșul", Boolean(cm) && cm.randuri.every((r) => /T18/.test(r.continut) && /mp/.test(r.continut) && /^\d[\d.]*,\d{2} lei$/.test(r.total) && /^\/oferte\//.test(r.deschide ?? "") && r.cos) && /^azi, \d{2}:\d{2}/.test(faraNume?.text ?? ""), JSON.stringify(cm?.randuri.map((r) => [r.continut, r.total])));
  const inLista = await A1.page.evaluate(() => [...document.querySelectorAll("table tbody tr")].map((r) => (r.textContent ?? "").replace(/\s+/g, " ")));
  v.verifica("ciornele nu sunt în lista de oferte (niciun rând „Ciornă”, niciun număr tehnic)", inLista.length > 0 && inLista.every((r) => !/Ciorn|CIORNA|fără client/.test(r)), `${inLista.length} rânduri`);
  const numaratoriInainte = await numaratori(A1);
  const apiInainte = await A1.api("/api/oferte");
  const contorInainte = await contor();
  const lat1 = await capt(A1, "b-02-m15-lista-butonul-ciorna-si-ciornele-mele");
  v.verifica("390 px: lista cu „Ciornele mele” nu iese din ecran", lat1.pagina <= lat1.ecran, JSON.stringify(lat1));

  // ============================ „Ciornă”: direct in pagina cu produse si preturi
  refuzate.length = 0;
  await clicPe(A1, ".antet-pagina button", "Ciornă");
  await asteapta(() => A1.page.evaluate(() => /\/oferte\/[0-9a-f-]{36}/.test(window.location.pathname) && Boolean(document.querySelector(".rand-oferta h1"))), 20000);
  await pauza(1500);
  const idNou = await A1.page.evaluate(() => window.location.pathname.split("/").pop());
  const pagina = () =>
    A1.page.evaluate(() => ({
      titlu: (document.querySelector(".rand-oferta h1")?.textContent ?? "").trim(),
      ancora: window.location.hash,
      statusuri: Boolean(document.querySelector(".rand-statusuri")),
      lamurire: (document.querySelector(".lamurire-ciorna")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      file: [...document.querySelectorAll(".fila-buton")].map((f) => `${f.querySelector(".nume-lung")?.textContent} — ${(f.querySelector(".fila-rezumat")?.textContent ?? "").trim()}`),
      butoane: [...document.querySelectorAll(".rand-oferta-dreapta > a, .rand-oferta-dreapta > button, .rand-oferta-dreapta > span > .meniu-actiuni > button")].filter((b) => b.offsetParent !== null).map((b) => (b.textContent ?? "").trim()),
      total: (document.querySelector(".total-oferta")?.textContent ?? "").trim(),
      stare: (document.querySelector(".stare-salvare")?.textContent ?? "").trim(),
      puncteRosii: document.querySelectorAll(".rand-file .punct-rosu").length,
    }));
  let p = await pagina();
  v.verifica("„Ciornă” deschide pe loc pagina cu produse: „Ciornă” în locul numărului, fila Produse", p.titlu === "Ciornă" && p.ancora === "#produse", JSON.stringify([p.titlu, p.ancora]));
  v.verifica("rândul statusurilor lipsește; în locul lui, rândul de lămurire", !p.statusuri && p.lamurire === "Fără client, fără număr; nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după „Treci la ofertă”.", p.lamurire);
  v.verifica("filele rămân trei: Date generale (clientul, la trecere) · Produse · „Prețuri”", p.file.join(" | ") === "Date generale — clientul, la trecere | Produse — niciun produs | Prețuri — fără prețuri încă" && p.puncteRosii === 0, p.file.join(" | "));
  v.verifica("rândul de sus: „← Oferte”, „Află preț”, „Șterge ciorna”, „Treci la ofertă” (de la oprirea 3) — fără PDF, formulare, „Salvează” sau meniul ofertei", p.butoane.join(" | ") === "← Oferte | Află preț | Șterge ciorna | Treci la ofertă", p.butoane.join(" | "));
  v.verifica("nicio cerere refuzată de server la deschiderea ciornei (pagina nu cere istoric, notițe, documente)", refuzate.length === 0, refuzate.join("; "));
  v.verifica("ciorna nu consumă număr pe seria contului", (await contor()) === contorInainte, `${contorInainte} -> ${await contor()}`);
  await A1.captura("b-03-m15-ciorna-noua-goala");

  // ciorna goala: nu apare in „Ciornele mele”; butonul o redeschide pe ea
  await lista(A1);
  cm = await ciorneleMele(A1);
  v.verifica("ciorna goală nu apare în „Ciornele mele” (rămân 2)", cm?.numar === 2, String(cm?.numar));
  await clicPe(A1, ".antet-pagina button", "Ciornă");
  await asteapta(() => A1.page.evaluate(() => /\/oferte\/[0-9a-f-]{36}/.test(window.location.pathname)), 20000);
  await pauza(1200);
  v.verifica("al doilea clic pe „Ciornă” redeschide ciorna goală, nu face alta", (await A1.page.evaluate(() => window.location.pathname.split("/").pop())) === idNou);

  // ============================ produsele si preturile lucreaza ca la oferta
  const invelitori = (await A1.api("/api/oferte/catalog/invelitori")).produse;
  const t18 = invelitori.find((x) => /^TCT18/.test(x.cod) && x.finisaj === "mat" && x.grosime === "0,50 mm");
  const accesorii = (await A1.api(`/api/oferte/catalog/cauta?${new URLSearchParams({ q: "Bordur", categorie: "Accesorii standard", finisaj: "mat", grosime: "0,50 mm" })}`)).produse.filter((x) => x.finisaj === "mat" && x.grosime === "0,50 mm");
  const produse = (cantitate) => ({ grupaPct: "0", invelitori: [{ cheie: "I1", produsId: t18.id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }], linii: [{ cheie: "L1", rubrica: "Accesorii standard", produsId: accesorii[0].id, cantitate, invelitoare: "I1" }], sipci: [], zonaB: [] });
  const salvat = await A1.api(`/api/oferte/${idNou}/produse`, { method: "PUT", body: produse("8") });
  v.verifica("produsele se salvează în ciornă ca într-o ofertă", salvat.status === 200 && salvat.oferta.ciorna === true && salvat.oferta.invelitori.length === 1, String(salvat.status));
  refuzate.length = 0;
  // (aceeasi adresa: pagina se reincarca, altfel ar ramane cu ce stia dinaintea salvarii)
  await A1.page.reload({ waitUntil: "networkidle0" });
  await A1.page.waitForSelector(".rand-oferta h1", { timeout: 20000 });
  await pauza(1500);
  p = await pagina();
  const totalInainte = p.total;
  v.verifica("pagina ciornei cu produse: totalul în rândul de sus, „salvat”, fila Produse cu ce conține, fila Prețuri cu totalul", /^\d[\d.]*,\d{2} lei$/.test(p.total) && p.stare === "salvat" && /^Produse — 1 învelitoare · \d+ produs/.test(p.file[1]) && p.file[2] === `Prețuri — ${p.total}`, JSON.stringify([p.total, p.stare, p.file]));
  // „Grupă %” schimbata de pe ecran: se salveaza singura si totalul creste
  const grupa = await A1.page.$('input[aria-label="Grupă %"]');
  await scrieIn(A1.page, grupa, "5");
  await A1.page.keyboard.press("Tab");
  await asteapta(async () => (await pagina()).total !== totalInainte && (await pagina()).stare === "salvat", 20000);
  p = await pagina();
  const nr = (t) => Number(t.replace(/ lei$/, "").replace(/\./g, "").replace(",", "."));
  const dinBaza = (await A1.api(`/api/oferte/${idNou}`)).oferta;
  v.verifica("„Grupă %” scrisă pe ecran se salvează singură și ridică totalul", nr(p.total) > nr(totalInainte) && p.stare === "salvat" && dinBaza.grupaPct === "5", `${totalInainte} -> ${p.total}; în bază: ${dinBaza.grupaPct}`);
  v.verifica("nicio cerere refuzată de server cât s-a lucrat în ciornă", refuzate.length === 0, refuzate.join("; "));
  const lat2 = await capt(A1, "b-04-m15-ciorna-cu-produse-fila-produse");
  v.verifica("390 px: pagina ciornei nu iese din ecran", lat2.pagina <= lat2.ecran, JSON.stringify(lat2));

  // ============================ fila Date generale: lamurirea si „Pentru cine e”
  const fila = async (id) => {
    await A1.page.click(`#tab-${id}`);
    await pauza(800);
  };
  await fila("generale");
  const generale = () =>
    A1.page.evaluate(() => {
      const f = document.querySelector("#fila-generale");
      return { text: (f?.textContent ?? "").replace(/\s+/g, " "), campuri: [...(f?.querySelectorAll("label.camp") ?? [])].map((l) => (l.querySelector("span")?.textContent ?? "").trim()), formularClient: Boolean(f?.querySelector("#client")), notite: Boolean(f?.querySelector("#notite")), istoric: Boolean(f?.querySelector("#istoric")) };
    });
  let g = await generale();
  v.verifica("fila Date generale în ciornă: lămurirea „clientul se completează la «Treci la ofertă»” și un singur câmp, „Pentru cine e”", /Clientul se completează la „Treci la ofertă”/.test(g.text) && g.campuri.join(" | ") === "Pentru cine e (opțional)" && !g.formularClient, g.campuri.join(" | "));
  v.verifica("clientul, lucrarea, antetul, montatorul, notițele, atașamentele și istoricul lipsesc — locul lor spune „după «Treci la ofertă»”", !g.notite && !g.istoric && /notițele, atașamentele și istoricul: după „Treci la ofertă”\./.test(g.text));
  const camp = await A1.page.$("#ciorna-date-generale input");
  await scrieIn(A1.page, camp, "dna Ionescu, Panciu — revine luni");
  await A1.page.keyboard.press("Tab");
  await asteapta(async () => (await A1.api(`/api/oferte/${idNou}`)).oferta.pentruCine === "dna Ionescu, Panciu — revine luni", 15000);
  await pauza(500);
  v.verifica("„Pentru cine e” se salvează la ieșirea din câmp și apare lângă „Ciornă”, în rândul de sus", (await A1.api(`/api/oferte/${idNou}`)).oferta.pentruCine === "dna Ionescu, Panciu — revine luni" && (await text(A1, ".rand-oferta .client-oferta")) === "dna Ionescu, Panciu — revine luni", await text(A1, ".rand-oferta .client-oferta"));
  const clientiTehnici = await A1.api(`/api/clienti?${new URLSearchParams({ nume: "dna Ionescu" })}`);
  const dupaCiorna = await A1.api(`/api/clienti?${new URLSearchParams({ q: "(ciorn" })}`);
  v.verifica("„Pentru cine e” nu creează client și nu intră în sugestii; clientul tehnic al ciornelor nu apare la căutare", clientiTehnici.clienti.length === 0 && dupaCiorna.clienti.length === 0, JSON.stringify([clientiTehnici.clienti.length, dupaCiorna.clienti.length]));
  await capt(A1, "b-05-m15-ciorna-date-generale-pentru-cine-e");

  // ============================ fila Preturi: fara preluare, fara documente
  await fila("preturi");
  const preturi = await A1.page.evaluate(() => {
    const f = document.querySelector("#fila-preturi");
    return { butoane: [...(f?.querySelectorAll("button") ?? [])].map((b) => (b.textContent ?? "").trim()), text: (f?.textContent ?? "").replace(/\s+/g, " "), documente: Boolean(f?.querySelector("#documente")) };
  });
  v.verifica("fila „Prețuri” în ciornă: prețurile și „Reîmprospătează cursul” sunt; „Preia prețuri din oferta…” și documentele lipsesc — locul lor spune de ce", preturi.butoane.includes("Reîmprospătează cursul") && !preturi.butoane.includes("Preia prețuri din oferta…") && !preturi.documente && /Documentele \(PDF-urile ofertei, formularele Bilka\), variantele de preț și preluarea prețurilor din altă ofertă: după „Treci la ofertă”\./.test(preturi.text), preturi.butoane.join(" | "));
  v.verifica("nicio cerere refuzată de server în filele Date generale și Prețuri", refuzate.length === 0, refuzate.join("; "));
  await capt(A1, "b-06-m15-ciorna-fila-preturi");

  // ============================ telefon: „Șterge ciorna” si „← Oferte” stau in „⋯”
  await fila("produse");
  await A1.page.setViewport({ width: 390, height: 844 });
  await pauza(900);
  const telefon = await A1.page.evaluate(() => {
    const vizibile = [...document.querySelectorAll(".rand-oferta-dreapta > a, .rand-oferta-dreapta > button, .rand-oferta-dreapta .meniu-actiuni > button")].filter((b) => b.offsetParent !== null).map((b) => (b.textContent ?? "").trim());
    const meniu = [...document.querySelectorAll(".rand-oferta-dreapta .meniu-actiuni > button")].find((b) => b.offsetParent !== null);
    if (meniu) meniu.click();
    return { vizibile, fix: document.querySelector(".oferta-fix")?.getBoundingClientRect().width ?? 0, pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth };
  });
  await pauza(400);
  const inMeniu = await A1.page.evaluate(() => [...document.querySelectorAll('.rand-oferta-dreapta [role="menuitem"]')].filter((b) => b.offsetParent !== null).map((b) => (b.textContent ?? "").trim()));
  v.verifica("390 px: rândul de sus ține „Ciornă”, totalul, „⋯” și „Treci la ofertă” (de la oprirea 3); în „⋯”: „← Oferte”, „Află preț”, „Șterge ciorna”", telefon.vizibile.join(" | ") === "⋯ | Treci la ofertă" && inMeniu.join(" | ") === "← Oferte | Află preț | Șterge ciorna", `${telefon.vizibile.join(" | ")} // ${inMeniu.join(" | ")}`);
  v.verifica("390 px: bara fixă a ciornei nu iese din ecran", telefon.pagina <= telefon.ecran && telefon.fix <= telefon.ecran, JSON.stringify(telefon));
  await A1.captura("b-07-m15-ciorna-telefon-meniul-390");
  await A1.page.keyboard.press("Escape");
  await A1.page.setViewport({ width: 1366, height: 900 });
  await pauza(400);

  // ============================ in afara listelor si a numaratorilor; alt cont nu o deschide
  await lista(A1);
  cm = await ciorneleMele(A1);
  const apiDupa = await A1.api("/api/oferte");
  v.verifica("ciorna cu produse apare în „Ciornele mele” (3), cu „Pentru cine e” primul pe rând", cm?.numar === 3 && cm.randuri[0].text.startsWith("dna Ionescu, Panciu — revine luni"), cm?.randuri[0]?.text);
  v.verifica("numărătorile și lista de oferte au rămas cum erau (ciornele nu se numără)", (await numaratori(A1)) === numaratoriInainte && apiDupa.total === apiInainte.total && JSON.stringify(apiDupa.numaratori) === JSON.stringify(apiInainte.numaratori), `${numaratoriInainte} / ${await numaratori(A1)}`);
  const cautata = await A1.api(`/api/oferte?${new URLSearchParams({ q: "CIORNA" })}`);
  const laAdmin = await AD.api(`/api/oferte?${new URLSearchParams({ agent: "toate", pageSize: "100" })}`);
  const laGeneral = await AG.api(`/api/oferte?${new URLSearchParams({ pageSize: "100" })}`);
  v.verifica("căutarea nu găsește ciorne; nici Administratorul firmei, nici Admin general nu le au în listă", cautata.total === 0 && [laAdmin, laGeneral].every((r) => r.oferte.every((o) => o.id !== idNou && !/Ciorn|CIORNA/.test(o.numarComplet) && o.client.nume !== "(ciornă — fără client)")), `${laAdmin.total} / ${laGeneral.total}`);
  for (const [ses, cine] of [
    [A2, "alt agent"],
    [AD, "Administratorul firmei"],
  ]) {
    await ses.page.goto(`${BAZA}/oferte/${idNou}`, { waitUntil: "networkidle0" });
    await pauza(900);
    const corp = await ses.page.evaluate(() => (document.querySelector("main")?.textContent ?? document.body.textContent ?? "").replace(/\s+/g, " "));
    v.verifica(`ciorna altui cont nu se deschide nici cu adresa ei directă (${cine}): „Oferta nu există”`, /Oferta nu există/.test(corp) && !/Ciornă —|Șterge ciorna/.test(corp) && (await ses.api(`/api/oferte/${idNou}`)).status === 404, corp.slice(0, 90));
    if (ses === A2) await ses.captura("b-08-m15-ciorna-altui-cont-adresa-directa");
  }
  await lista(A2);
  const aleLui2 = await ciorneleMele(A2);
  v.verifica("fiecare cont își vede doar ciornele lui (în „Ciornele mele” ale celuilalt agent nu e niciuna de aici)", Boolean(aleLui2) && aleLui2.randuri.every((r) => r.deschide !== `/oferte/${idNou}` && !/Popescu|Ionescu, Panciu — revine/.test(r.text)), JSON.stringify(aleLui2?.numar));
  await lista(AD);
  v.verifica("Administratorul firmei nu vede ciornele agenților lui (lista lui „Ciornele mele” e doar a lui)", ((await ciorneleMele(AD))?.randuri ?? []).every((r) => !/Popescu|Ionescu, Panciu/.test(r.text)));

  // ============================ „Șterge ciorna”
  await lista(A1);
  const cosul = (nr) => A1.page.evaluate((n) => document.querySelectorAll(".ciornele-mele li")[n]?.querySelector(".cos")?.click(), nr);
  const intrebare = () => A1.page.evaluate(() => (document.querySelector(".intrebare-ciorna")?.textContent ?? "").replace(/\s+/g, " ").trim());
  await cosul(0);
  await pauza(400);
  v.verifica("coșul din „Ciornele mele” întreabă, spunând ce conține ciorna: „Ștergi ciorna (…)? Da, șterge / Nu”", /^Ștergi ciorna \(dna Ionescu, Panciu — revine luni · T18 .* \d+,\d+ mp\)\?Da, ștergeNu$/.test(await intrebare()), await intrebare());
  await capt(A1, "b-09-m15-ciornele-mele-intrebarea-de-stergere");
  await clicPe(A1, ".intrebare-ciorna button", "Nu");
  await pauza(400);
  v.verifica("„Nu” lasă ciorna la locul ei", (await ciorneleMele(A1))?.numar === 3 && (await intrebare()) === "");
  // din pagina ciornei: cu intrebare cand are ceva in ea
  await A1.mergi(`/oferte/${idNou}#produse`, ".rand-oferta h1");
  await pauza(1200);
  await clicPe(A1, ".rand-oferta-dreapta button", "Șterge ciorna");
  await asteapta(async () => (await intrebare()) !== "", 10000);
  v.verifica("„Șterge ciorna” din pagină întreabă când ciorna are ceva în ea", /^Ștergi ciorna \(dna Ionescu, Panciu — revine luni · T18 .* mp\)\?Da, ștergeNu$/.test(await intrebare()), await intrebare());
  await capt(A1, "b-10-m15-sterge-ciorna-intrebarea-din-pagina");
  await clicPe(A1, ".intrebare-ciorna button", "Da, șterge");
  await asteapta(() => A1.page.evaluate(() => window.location.pathname === "/oferte"), 15000);
  await pauza(1200);
  cm = await ciorneleMele(A1);
  const stearsa = await A1.api(`/api/oferte/${idNou}`);
  v.verifica("„Da, șterge”: pagina se întoarce la lista de oferte, ciorna nu mai e în „Ciornele mele” (2) și nu se mai deschide", cm?.numar === 2 && stearsa.status === 404, `${cm?.numar} / ${stearsa.status}`);
  // ciorna goala: fara intrebare
  await clicPe(A1, ".antet-pagina button", "Ciornă");
  await asteapta(() => A1.page.evaluate(() => /\/oferte\/[0-9a-f-]{36}/.test(window.location.pathname) && Boolean(document.querySelector(".rand-oferta h1"))), 20000);
  await pauza(1200);
  const idGoala = await A1.page.evaluate(() => window.location.pathname.split("/").pop());
  await clicPe(A1, ".rand-oferta-dreapta button", "Șterge ciorna");
  await asteapta(() => A1.page.evaluate(() => window.location.pathname === "/oferte"), 15000);
  v.verifica("ciorna goală se șterge fără întrebare", idGoala !== idNou && (await A1.api(`/api/oferte/${idGoala}`)).status === 404 && (await A1.page.evaluate(() => window.location.pathname)) === "/oferte");

  // ============================ regula de server „Treci la ofertă” (fereastra ei: s32c-treci-la-oferta.cjs)
  await lista(A1);
  cm = await ciorneleMele(A1);
  const deTrecut = cm.randuri.find((r) => r.pentruCine === PENTRU_CINE).deschide.split("/").pop();
  const contorLaTrecere = await contor();
  const trecuta = await A1.api(`/api/oferte/${deTrecut}/treci-la-oferta`, { method: "POST", body: { client: { nume: "Probă S32b Browser", telefon: "0732 329 901", adresa: "Str. Ciornei 9", localitate: "Mărășești" } } });
  v.verifica("regula de server „Treci la ofertă”: ciorna devine ofertă „În lucru”, cu numărul următor al contului și clientul adevărat", trecuta.status === 200 && trecuta.oferta.ciorna === false && trecuta.oferta.status === "IN_LUCRU" && trecuta.oferta.numar === contorLaTrecere + 1 && trecuta.oferta.client.nume === "Probă S32b Browser" && trecuta.trecere.totalCiornaLei === trecuta.trecere.totalLei, JSON.stringify([trecuta.status, trecuta.oferta?.numarComplet, trecuta.trecere]));
  await lista(A1);
  const primul = await A1.page.evaluate(() => (document.querySelector("table tbody tr")?.textContent ?? "").replace(/\s+/g, " "));
  v.verifica("oferta rezultată e în lista de oferte, „În lucru”, și nu mai e în „Ciornele mele” (1)", primul.includes(trecuta.oferta.numarComplet) && /Probă S32b Browser/.test(primul) && /În lucru/.test(primul) && (await ciorneleMele(A1))?.numar === 1, primul.slice(0, 110));
  await A1.mergi(`/oferte/${deTrecut}#produse`, ".rand-oferta h1");
  await pauza(1200);
  p = await pagina();
  v.verifica("pagina ei e pagina unei oferte: numărul în titlu, rândul statusurilor, „Prețuri și documente”, „Salvează”", p.titlu === trecuta.oferta.numarComplet && p.statusuri && p.lamurire === "" && /^Prețuri și documente/.test(p.file[2]) && p.butoane.includes("Salvează"), JSON.stringify([p.titlu, p.statusuri, p.file[2]]));
  await A1.captura("b-11-m15-oferta-rezultata-din-ciorna");

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
