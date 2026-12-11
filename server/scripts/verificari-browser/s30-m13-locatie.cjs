// S30, a doua oprire - MODIFICAREA M13 (docs/MODIFICARI-S30.md v1.5), pe instanta de pe BAZA DE TEST (datele
// lasate de tests/ofe-s30-m13.test.ts):
//   V13  - fila Date generale pe trei casete: Client (cu „Adresa clientului”) · Lucrarea (localitatea, adresa si
//          locatia lucrarii) · Antet;
//   M13  - locatia lucrarii pusa in trei feluri: link lipit (doar http / https), coordonate scrise (virgula
//          zecimala, avertizarea „în afara României”), „Ia locația de aici” (pozitia simulata, cu precizia ei;
//          pozitia prea aproximativa nu se salveaza; permisiunea refuzata; butonul stins pe adresa nesecurizata);
//          dupa salvare - coordonatele sau linkul, de unde vine, cine si cand, „Deschide pe hartă”, cosul;
//          campurile nesalvate din fila raman cum sunt scrise; la „Comandat” locatia ajunge pe comanda si pe
//          fisa soferului, iar pagina ofertei o arata pe aceea, fara cos.
// Desktop si 390 px. Folosire: node s30-m13-locatie.cjs <adresa> <parola> <folder-capturi>
const os = require("os");
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "@exemplu.local";
const LINK = "https://maps.app.goo.gl/AbCdEf123456";
const HARTA = "https://www.google.com/maps?q=45.69612,27.18446";
const LUNGIMI = "Accesorii speciale la lungimi (ML)";
const ral = (c) => (/^\d{4}$/.test(String(c).trim()) ? `RAL ${String(c).trim()}` : String(c).trim());
const q = (o) => new URLSearchParams(o).toString();

// ce se vede in caseta „Lucrarea” si in campul locatiei
const stareaLocatiei = (page) =>
  page.evaluate(() => {
    const c = document.getElementById("locatie-lucrare");
    const buton = (t) => [...(c?.querySelectorAll("button") ?? [])].find((b) => b.textContent.trim() === t);
    return {
      text: c?.querySelector(".locatie-text")?.textContent.trim() ?? null,
      detalii: c?.querySelector(".locatie-salvata .text-secundar")?.textContent.trim() ?? null,
      harta: [...(c?.querySelectorAll("a") ?? [])].find((a) => a.textContent.trim() === "Deschide pe hartă")?.getAttribute("href") ?? null,
      camp: Boolean(c?.querySelector(".locatie-formular input")),
      iaLocatia: buton("Ia locația de aici") ? { stins: buton("Ia locația de aici").disabled } : null,
      cos: Boolean(c?.querySelector('button[aria-label="Șterge locația lucrării"]')),
      schimba: Boolean(buton("Schimbă")),
      pozitie: c?.querySelector(".locatie-pozitie")?.innerText.replace(/\s+/g, " ").trim() ?? null,
      mesaje: [...(c?.querySelectorAll(".mesaj") ?? [])].map((m) => m.textContent.trim()),
      tot: c?.innerText.replace(/\s+/g, " ").trim() ?? "",
    };
  });
const apasa = async (page, text) => {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll("#locatie-lucrare button")].find((x) => x.textContent.trim() === t);
    b?.click();
    return Boolean(b);
  }, text);
  await pauza(900);
  return ok;
};
const scrieLocatia = async (page, text, cuEnter = false) => {
  const camp = await page.$("#locatie-lucrare .locatie-formular input");
  await scrieIn(page, camp, text);
  if (cuEnter) await page.keyboard.press("Enter");
  else await apasa(page, "Salvează locația");
  await pauza(1200);
};
const laLucrare = async (page) => {
  await page.evaluate(() => document.getElementById("lucrarea")?.scrollIntoView({ block: "center" }));
  await pauza(300);
};

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1-s30m${S}`, PAROLA, CAPTURI);
  const { page } = A;
  const ctx = page.browserContext();
  v.verifica("conectare cu agentul de test", A.ok);

  const o = (await A.api("/api/oferte", { method: "POST", body: { client: { nume: "Probă Browser S30 Locație", telefon: "0730 313 100", adresa: "Str. Clientului 1", localitate: "Golești" } } })).oferta;
  if (!o) throw new Error("oferta de proba nu s-a creat - ruleaza intai tests/ofe-s30-m13.test.ts");
  const baza = async (id = o.id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const deschide = async (id = o.id) => {
    await page.goto(`${BAZA}/oferte`, { waitUntil: "networkidle0" });
    await page.goto(`${BAZA}/oferte/${id}#date-generale`, { waitUntil: "networkidle0" });
    await page.waitForSelector("#lucrarea");
    await pauza(1200);
  };

  // =============================================================== V13: cele trei casete
  await deschide();
  const casete = await page.evaluate(() => {
    const etichete = (id) => [...document.querySelectorAll(`#${id} label.camp > span:first-child`)].map((s) => s.textContent.trim().replace(/\s*\*$/, ""));
    const ordine = [...document.querySelectorAll("#fila-generale section.panou > h2")].map((h) => h.childNodes[0]?.textContent.trim()).filter(Boolean);
    return { ordine, client: etichete("client"), lucrarea: etichete("lucrarea"), antet: etichete("antet"), titluLocatie: document.querySelector("#lucrarea .locatie-titlu")?.textContent.trim() ?? "" };
  });
  v.verifica("V13: fila Date generale are casetele Client · Lucrarea · Antet, în această ordine", casete.ordine.slice(0, 3).join(" · ") === "Client · Lucrarea · Antet", casete.ordine.join(" · "));
  v.verifica("V13: în caseta Client câmpul se numește „Adresa clientului” (niciun „Adresa lucrării” acolo)", casete.client.includes("Adresa clientului") && !casete.client.includes("Adresa lucrării"), casete.client.join(" | "));
  v.verifica("V13: caseta Lucrarea ține localitatea lucrării, adresa lucrării și locația lucrării", casete.lucrarea.slice(0, 2).join(" | ") === "Localitatea lucrării | Adresa lucrării" && casete.titluLocatie === "Locația lucrării", JSON.stringify([casete.lucrarea, casete.titluLocatie]));
  v.verifica("V13: Antetul rămâne cu data, cursurile, sursa clientului și notele (fără adresă)", casete.antet.includes("Data ofertei") && casete.antet.includes("Sursa clientului") && casete.antet.includes("Note") && !casete.antet.some((e) => /lucrării/.test(e)), casete.antet.join(" | "));
  await page.evaluate(() => document.getElementById("client")?.scrollIntoView({ block: "start" }));
  await pauza(300);
  await A.captura("d-01-m13-date-generale-trei-casete", true);

  let s = await stareaLocatiei(page);
  v.verifica("M13: ofertă fără locație — câmpul „Link de hartă sau coordonate” și butonul „Ia locația de aici” (activ pe adresă securizată)", s.text === null && s.camp && s.iaLocatia && !s.iaLocatia.stins, JSON.stringify(s));

  // =============================================================== 1. link lipit
  await laLucrare(page);
  await scrieLocatia(page, "ftp://harta.ro/loc");
  s = await stareaLocatiei(page);
  v.verifica("M13 · link: altceva decât http / https e refuzat, cu mesaj", s.text === null && s.mesaje.some((m) => /http:\/\/ sau https:\/\//.test(m)), s.mesaje.join(" | "));
  await scrieLocatia(page, LINK);
  s = await stareaLocatiei(page);
  v.verifica("M13 · link: linkul lipit se salvează și se vede, cu „lipită”, cine și când, „Deschide pe hartă”, coșul", s.text === LINK && /^lipită · Agent M13 · /.test(s.detalii ?? "") && s.harta === LINK && s.cos && s.schimba && !s.camp, JSON.stringify(s));
  await laLucrare(page);
  await A.captura("d-02-m13-link-lipit");

  // =============================================================== 2. coordonate scrise
  // un camp nesalvat din fila (Note) ramane cum e scris cand se salveaza locatia; Enter in campul locatiei nu salveaza pagina
  const note = await page.evaluateHandle(() => [...document.querySelectorAll("#antet label.camp")].find((l) => l.querySelector("span")?.textContent.trim() === "Note")?.querySelector("input"));
  await scrieIn(page, note.asElement(), "client recomandat de vecin");
  await apasa(page, "Schimbă");
  await scrieLocatia(page, "45,69612 27,18446", true);
  s = await stareaLocatiei(page);
  v.verifica("M13 · coordonate: scrise cu virgulă zecimală, salvate cu Enter → „45.69612, 27.18446 · scrisă”, cu linkul făcut de soft", s.text === "45.69612, 27.18446" && /^scrisă · Agent M13/.test(s.detalii ?? "") && s.harta === HARTA, JSON.stringify(s));
  const pagina = await page.evaluate(() => ({ note: [...document.querySelectorAll("#antet label.camp")].find((l) => l.querySelector("span")?.textContent.trim() === "Note")?.querySelector("input")?.value, stare: (document.querySelector(".stare-salvare")?.textContent ?? "").trim() }));
  v.verifica("M13: salvarea locației nu atinge câmpurile nesalvate din filă (nota scrisă rămâne, starea „nesalvat”) și Enter nu salvează toată pagina", pagina.note === "client recomandat de vecin" && pagina.stare === "nesalvat" && (await baza()).note === null, JSON.stringify(pagina));
  await laLucrare(page);
  await A.captura("d-03-m13-coordonate-scrise");
  await apasa(page, "Schimbă");
  await scrieLocatia(page, "48.85837, 2.29448");
  s = await stareaLocatiei(page);
  v.verifica("M13 · coordonate: în afara României se salvează, cu avertizare", s.text === "48.85837, 2.29448" && s.mesaje.some((m) => /în afara României/.test(m)), JSON.stringify(s.mesaje));
  await laLucrare(page);
  await A.captura("d-04-m13-coordonate-in-afara-romaniei");
  await apasa(page, "Schimbă");
  await scrieLocatia(page, "95.5, 27.1");
  s = await stareaLocatiei(page);
  v.verifica("M13 · coordonate: valori imposibile → refuz, locația rămâne cea dinainte", s.text === "48.85837, 2.29448" && s.mesaje.some((m) => /link de hartă|coordonatele/.test(m)), JSON.stringify(s.mesaje));

  // =============================================================== 3. „Ia locația de aici”
  await ctx.overridePermissions(new URL(BAZA).origin, ["geolocation"]);
  await page.setGeolocation({ latitude: 45.69612, longitude: 27.18446, accuracy: 6 });
  await deschide();
  await laLucrare(page);
  await apasa(page, "Schimbă");
  await apasa(page, "Ia locația de aici");
  await asteapta(async () => (await stareaLocatiei(page)).pozitie !== null, 15000);
  s = await stareaLocatiei(page);
  v.verifica("M13 · poziția aparatului: apare cu precizia ei („45.69612, 27.18446 · ± 6 m”) și nu e încă salvată", /45\.69612, 27\.18446 · ± 6 m/.test(s.pozitie ?? "") && /Salvează poziția/.test(s.pozitie ?? "") && s.text === "48.85837, 2.29448", JSON.stringify(s.pozitie));
  await laLucrare(page);
  await A.captura("d-05-m13-pozitia-aparatului-cu-precizia");
  await apasa(page, "Salvează poziția");
  await pauza(1000);
  s = await stareaLocatiei(page);
  v.verifica("M13 · poziția aparatului: salvată → „45.69612, 27.18446 · GPS ± 6 m”", s.text === "45.69612, 27.18446" && /^GPS ± 6 m · Agent M13/.test(s.detalii ?? "") && s.harta === HARTA, JSON.stringify(s));
  await laLucrare(page);
  await A.captura("d-06-m13-pozitia-salvata");

  // pozitie ghicita din retea (laptop fara GPS): nu se salveaza
  await page.setGeolocation({ latitude: 45.7, longitude: 27.2, accuracy: 2300 });
  await apasa(page, "Schimbă");
  await apasa(page, "Ia locația de aici");
  await asteapta(async () => (await stareaLocatiei(page)).pozitie !== null, 15000);
  s = await stareaLocatiei(page);
  v.verifica("M13 · poziție prea aproximativă (± 2.300 m): nu se poate salva și ecranul spune de ce", /poziție prea aproximativă \(± 2\.300 m\) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele/.test(s.pozitie ?? "") && !/Salvează poziția/.test(s.pozitie ?? "") && s.text === "45.69612, 27.18446", JSON.stringify(s.pozitie));
  const refuzServer = await A.api(`/api/oferte/${o.id}/locatie`, { method: "PUT", body: { gps: { lat: 45.7, lng: 27.2, precizieM: 2300 } } });
  v.verifica("M13 · pragul e pe server: aceeași poziție trimisă direct e refuzată cu același mesaj", refuzServer.status === 400 && /poziție prea aproximativă \(± 2\.300 m\)/.test(refuzServer.eroare ?? ""), `${refuzServer.status} ${refuzServer.eroare}`);
  await laLucrare(page);
  await A.captura("d-07-m13-pozitie-prea-aproximativa");

  // permisiunea refuzata
  await ctx.overridePermissions(new URL(BAZA).origin, []);
  await deschide();
  await laLucrare(page);
  await apasa(page, "Schimbă");
  await apasa(page, "Ia locația de aici");
  await asteapta(async () => (await stareaLocatiei(page)).mesaje.length > 0, 15000);
  s = await stareaLocatiei(page);
  v.verifica("M13 · permisiunea refuzată: mesaj limpede, câmpul de coordonate rămâne la îndemână", s.mesaje.some((m) => /permisiunea pentru locație e refuzată/.test(m)) && s.camp && s.text === "45.69612, 27.18446", JSON.stringify(s.mesaje));
  await laLucrare(page);
  await A.captura("d-08-m13-permisiune-refuzata");

  // cosul
  await page.evaluate(() => document.querySelector('#locatie-lucrare button[aria-label="Șterge locația lucrării"]')?.click());
  await pauza(1200);
  s = await stareaLocatiei(page);
  v.verifica("M13: coșul șterge locația (un clic); câmpul reapare", s.text === null && s.camp && (await baza()).locatie === null, JSON.stringify(s));

  // =============================================================== telefon (390 px)
  await A.api(`/api/oferte/${o.id}/locatie`, { method: "PUT", body: { gps: { lat: 45.69612, lng: 27.18446, precizieM: 6 } } });
  await A.telefon();
  await deschide();
  await page.evaluate(() => document.getElementById("client")?.scrollIntoView({ block: "start" }));
  await pauza(400);
  const tel = await page.evaluate(() => {
    const r = (id) => document.getElementById(id)?.getBoundingClientRect();
    return { pagina: document.documentElement.scrollWidth, ecran: window.innerWidth, lucrarea: Math.round(r("lucrarea")?.right ?? 0), dupaClient: (r("lucrarea")?.top ?? 0) > (r("client")?.top ?? 0), inainteDeAntet: (r("lucrarea")?.top ?? 0) < (r("antet")?.top ?? 0) };
  });
  v.verifica("telefon (390 px): cele trei casete, una sub alta (Client · Lucrarea · Antet), fără ieșire din ecran", tel.pagina <= tel.ecran + 1 && tel.lucrarea <= tel.ecran + 1 && tel.dupaClient && tel.inainteDeAntet, JSON.stringify(tel));
  await A.captura("d-09-m13-telefon-trei-casete", true);
  await laLucrare(page);
  s = await stareaLocatiei(page);
  v.verifica("telefon (390 px): locația salvată se vede întreagă, cu „Deschide pe hartă” și coșul", s.text === "45.69612, 27.18446" && s.harta === HARTA && s.cos, JSON.stringify(s));
  await A.captura("d-10-m13-telefon-locatia-salvata");
  await apasa(page, "Schimbă");
  const campTel = await page.evaluate(() => {
    const i = document.querySelector("#locatie-lucrare .locatie-formular input")?.getBoundingClientRect();
    const b = [...document.querySelectorAll("#locatie-lucrare .locatie-formular button")].map((x) => Math.round(x.getBoundingClientRect().right));
    return { ecran: window.innerWidth, camp: i ? Math.round(i.right) : null, butoane: b };
  });
  v.verifica("telefon (390 px): câmpul și butoanele locației încap pe lățimea ecranului", campTel.camp !== null && campTel.camp <= campTel.ecran + 1 && campTel.butoane.every((x) => x <= campTel.ecran + 1), JSON.stringify(campTel));
  await laLucrare(page);
  await A.captura("d-11-m13-telefon-campul-locatiei");
  await A.desktop();

  // =============================================================== adresa nesecurizata: butonul stins
  const ip = Object.values(os.networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address;
  if (!ip) {
    console.log("SARIT adresa nesecurizată: calculatorul nu are o adresă în rețea, deci nu am pe ce verifica butonul stins");
  } else {
    const nesigur = `http://${ip}:${new URL(BAZA).port}`;
    const N = await conectat(browser, nesigur, `agent1-s30m${S}`, PAROLA, CAPTURI);
    v.verifica(`conectare pe adresa din rețea (${nesigur}) — nesecurizată pentru browser`, N.ok && (await N.page.evaluate(() => window.isSecureContext)) === false);
    await N.page.goto(`${nesigur}/oferte/${o.id}#date-generale`, { waitUntil: "networkidle0" });
    await N.page.waitForSelector("#lucrarea");
    await pauza(1000);
    await apasa(N.page, "Schimbă");
    await laLucrare(N.page);
    s = await stareaLocatiei(N.page);
    v.verifica("M13 · adresă nesecurizată: „Ia locația de aici” e stins, cu explicația dedesubt; linkul și coordonatele merg", s.iaLocatia?.stins === true && /lucrează doar pe adresă securizată \(https\)/.test(s.tot) && s.camp, s.tot.slice(0, 300));
    await N.captura("d-12-m13-adresa-nesecurizata-butonul-stins");
    await scrieLocatia(N.page, "45.69612, 27.18446");
    s = await stareaLocatiei(N.page);
    v.verifica("M13 · adresă nesecurizată: coordonatele scrise se salvează", s.text === "45.69612, 27.18446" && /^scrisă/.test(s.detalii ?? ""), JSON.stringify(s));
    await N.telefon();
    await N.page.goto(`${nesigur}/oferte/${o.id}#date-generale`, { waitUntil: "networkidle0" });
    await N.page.waitForSelector("#lucrarea");
    await pauza(800);
    await apasa(N.page, "Schimbă");
    await laLucrare(N.page);
    await N.captura("d-13-m13-telefon-adresa-nesecurizata");
    await N.page.close();
  }

  // =============================================================== la „Comandat”: comanda si fisa soferului
  const ref = await A.api("/api/oferte/catalog/referinte");
  const culoare = ral(ref.culori.find((c) => c.finisaj === "Grande Mat" && c.grosime.replace(/\s/g, "") === "0,50mm").culoare);
  const lungimi = (await A.api(`/api/oferte/catalog/speciale?${q({ categorie: LUNGIMI, finisaj: "Grande Mat", grosime: "0,50 mm" })}`)).produse;
  const c = (await A.api("/api/oferte", { method: "POST", body: { client: { nume: "Probă Browser S30 Comandă Cu Locație", telefon: "0730 313 101", adresa: "Str. Lucrării 13", localitate: "Golești" } } })).oferta;
  const produse = await A.api(`/api/oferte/${c.id}/produse`, { method: "PUT", body: { grupaPct: "0", invelitori: [], linii: [{ cheie: "A", rubrica: LUNGIMI, produsId: lungimi.find((p) => p.treapta === "D05").id, cantitate: "1", culoare: { ral: culoare, finisaj: "Grande Mat", grosime: "0,50 mm" }, pozitii: [{ lungimeM: "2,5", bucati: 4 }] }], sipci: [], zonaB: [] } });
  await A.api(`/api/oferte/${c.id}/locatie`, { method: "PUT", body: { gps: { lat: 45.69612, lng: 27.18446, precizieM: 6 } } });
  await A.api(`/api/oferte/${c.id}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await A.api(`/api/oferte/${c.id}/status`, { method: "PUT", body: { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } } });
  const comandat = await A.api(`/api/oferte/${c.id}/status`, { method: "PUT", body: { status: "COMANDAT" } });
  v.verifica("oferta de probă cu locație ajunge la „Comandat”", produse.status === 200 && comandat.status === 200, JSON.stringify({ produse: produse.status, comandat: comandat.status, eroare: produse.eroare ?? comandat.eroare }));
  const cmd = ((await A.api(`/api/comenzi?${q({ q: "Probă Browser S30 Comandă Cu Locație" })}`)).comenzi ?? [])[0];
  v.verifica("M13: la „Comandat” comanda a primit locația lucrării (câmpul din S23)", cmd?.locatieUrl === HARTA, JSON.stringify(cmd?.locatieUrl));

  await deschide(c.id);
  await laLucrare(page);
  s = await stareaLocatiei(page);
  v.verifica("M13: pagina ofertei comandate arată locația comenzii, fără coș și fără câmp, cu trimiterea la comandă", s.text === "45.69612, 27.18446" && s.harta === HARTA && !s.cos && !s.schimba && !s.camp && s.iaLocatia === null && /se corectează din comandă/.test(s.tot), s.tot.slice(0, 300));
  await A.captura("d-14-m13-oferta-comandata-locatia-comenzii");

  await page.goto(`${BAZA}/comenzi`, { waitUntil: "networkidle0" });
  await pauza(800);
  await page.evaluate((nr) => [...document.querySelectorAll("tr.selectabil")].find((tr) => tr.textContent.includes(nr))?.querySelectorAll("td")[2]?.click(), cmd.numarComplet);
  await page.waitForSelector(".casete-comanda", { timeout: 15000 });
  await pauza(900);
  const peComanda = await page.evaluate(() => {
    const p = [...document.querySelectorAll(".casete-comanda p")].find((x) => /^Locația:/.test(x.textContent.trim()));
    return { text: p?.textContent.replace(/\s+/g, " ").trim() ?? "", href: p?.querySelector("a")?.getAttribute("href") ?? null };
  });
  v.verifica("M13: în rândul desfășurat al comenzii, „Livrare și facturare” are locația, cu legătura spre hartă", peComanda.href === HARTA, JSON.stringify(peComanda));
  await page.evaluate(() => [...document.querySelectorAll(".casete-comanda h4")].find((h) => h.textContent.trim() === "Livrare și facturare")?.scrollIntoView({ block: "center" }));
  await pauza(300);
  await A.captura("d-15-m13-locatia-pe-comanda");

  // fisa soferului (Gestiune): „locația pe hartă”
  const G = await conectat(browser, BAZA, `gestiune-s30m${S}`, PAROLA, CAPTURI);
  await G.page.goto(`${BAZA}/comenzi/fisa-soferului?c=${cmd.id}`, { waitUntil: "networkidle0" });
  await asteapta(async () => G.page.evaluate(() => [...document.querySelectorAll("a")].some((a) => a.textContent.trim() === "locația pe hartă")), 15000);
  const peFisa = await G.page.evaluate(() => [...document.querySelectorAll("a")].find((a) => a.textContent.trim() === "locația pe hartă")?.getAttribute("href") ?? null);
  v.verifica("M13: fișa șoferului are „locația pe hartă”, cu locația venită de pe ofertă", G.ok && peFisa === HARTA, JSON.stringify(peFisa));
  await G.captura("d-16-m13-locatia-pe-fisa-soferului");
  // corectata din comanda (cum e azi): pagina ofertei o arata pe aceea
  const corectat = await G.api(`/api/comenzi/${cmd.id}/locatie`, { method: "PUT", body: { url: LINK } });
  await deschide(c.id);
  await laLucrare(page);
  s = await stareaLocatiei(page);
  v.verifica("M13: locația corectată din comandă apare și pe pagina ofertei („de pe comandă”)", corectat.status === 200 && s.text === LINK && /^de pe comandă · Gestiune M13/.test(s.detalii ?? "") && s.harta === LINK, JSON.stringify(s));
  await A.captura("d-17-m13-oferta-arata-locatia-corectata-pe-comanda");

  const picate = v.sumar();
  await browser.close();
  process.exit(picate ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
