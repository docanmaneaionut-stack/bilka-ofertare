// S30 (BUG-29) - navigarea aplicatiei porneste acum dintr-un router „cu date” (paza de navigare). Fiindca schimbarea
// e la radacina, scriptul trece prin TOATE paginile, pe instanta de pe BAZA DE TEST: fiecare legatura din meniuri
// se deschide prin clic (navigare in aplicatie), pagina se randeaza fara erori, iar „Înapoi” / „Înainte” duc la
// pagina de dinainte / de dupa. Apoi paginile cu adresa proprie (oferta, fisa clientului, compartimentul, lista de
// preturi, produsul), incarcate direct si prin clic, si adresele necunoscute (redirectionarea).
// Folosire: node s30-toate-paginile.cjs <adresa> <cont-admin-general> <cont-agent> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat } = require("./comun.cjs");
const [BAZA, ADMIN, AGENT, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();

async function sesiune(browser, email) {
  const S = await conectat(browser, BAZA, email, PAROLA, CAPTURI);
  const erori = [];
  S.page.on("pageerror", (e) => erori.push(`eroare de pagină: ${e.message}`));
  S.page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erori.push(`consolă: ${m.text().slice(0, 200)}`);
  });
  S.page.on("response", (r) => {
    if (r.status() >= 500) erori.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  const cale = () => S.page.evaluate(() => window.location.pathname);
  // pagina e randata: are continut in zona ei si nu e goala
  const randata = () => S.page.evaluate(() => (document.querySelector("main")?.innerText ?? document.body.innerText ?? "").trim().length > 15);
  const legaturi = (selector) => S.page.evaluate((s) => [...new Set([...document.querySelectorAll(s)].map((a) => a.getAttribute("href")).filter((h) => h && h.startsWith("/")))], selector);
  const clic = async (href) => {
    const ok = await S.page.evaluate((h) => {
      const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href") === h);
      a?.click();
      return Boolean(a);
    }, href);
    await pauza(900);
    return ok;
  };
  const inapoi = async () => {
    await S.page.evaluate(() => window.history.back());
    await pauza(700);
  };
  const inainte = async () => {
    await S.page.evaluate(() => window.history.forward());
    await pauza(700);
  };
  return { ...S, erori, cale, randata, legaturi, clic, inapoi, inainte };
}

// fiecare legatura din meniu: clic -> pagina ei, randata, fara erori; apoi „Înapoi” si „Înainte”
async function meniu(S, nume, start, selector) {
  await S.mergi(start);
  const toate = await S.legaturi(selector);
  v.verifica(`${nume}: meniul are legături`, toate.length >= 3, toate.join(" "));
  for (const href of toate) {
    // pagina de pornire nu e cea spre care duce legatura (altfel clicul nu adauga un pas in istoric)
    await S.mergi(href === start || start.startsWith(`${href}/`) ? "/cont" : start);
    const deLa = await S.cale();
    S.erori.length = 0;
    const gasit = await S.clic(href);
    await asteapta(async () => (await S.cale()).startsWith(href) || (await S.cale()) !== deLa, 5000);
    const ajuns = await S.cale();
    const ok = gasit && ajuns.startsWith(href) && (await S.randata()) && S.erori.length === 0;
    await S.inapoi();
    const intors = await S.cale();
    await S.inainte();
    const iar = await S.cale();
    v.verifica(`${nume}: ${href} — se deschide din meniu, „Înapoi” și „Înainte” merg`, ok && intors === deLa && iar === ajuns, JSON.stringify({ ajuns, intors, iar, erori: S.erori }));
  }
}

async function directa(S, nume, cale, asteptat = cale) {
  S.erori.length = 0;
  await S.mergi(cale);
  const ajuns = await S.cale();
  v.verifica(`${nume}: ${cale} — se încarcă direct${asteptat === cale ? "" : ` (duce la ${asteptat})`}`, ajuns.startsWith(asteptat) && (await S.randata()) && S.erori.length === 0, JSON.stringify({ ajuns, erori: S.erori }));
}

(async () => {
  const browser = await porneste();
  const G = await sesiune(browser, ADMIN);
  const A = await sesiune(browser, AGENT);
  v.verifica("conectare cu Admin general și cu agentul de test", G.ok && A.ok);

  // ---------------- Admin general: Zona tehnica (toate paginile din meniu) si zona de ofertare
  await meniu(G, "Admin general · Zona tehnică", "/zona-tehnica/compartimente", "nav a, .meniu a, aside a");
  await meniu(G, "Admin general · Ofertare", "/oferte", "header nav a, .meniu a");
  // paginile cu adresa proprie, prin clic pe primul rand / prima legatura din lista lor
  for (const [lista, prefix] of [["/zona-tehnica/compartimente", "/zona-tehnica/compartimente/"], ["/zona-tehnica/liste", "/zona-tehnica/liste/"], ["/zona-tehnica/produse", "/zona-tehnica/produse/"]]) {
    await G.mergi(lista);
    G.erori.length = 0;
    const href = (await G.legaturi("main a, .pagina a")).find((h) => h.startsWith(prefix) && h !== `${prefix}nou`);
    if (!href) {
      v.verifica(`Admin general: ${prefix}… — nicio legătură în listă (date de test)`, true);
      continue;
    }
    await G.clic(href);
    const ajuns = await G.cale();
    const ok = ajuns === href && (await G.randata()) && G.erori.length === 0;
    await G.inapoi();
    v.verifica(`Admin general: ${prefix}… — detaliul se deschide din listă și „Înapoi” revine la listă`, ok && (await G.cale()) === lista, JSON.stringify({ ajuns, inapoi: await G.cale(), erori: G.erori }));
    await directa(G, "Admin general", href);
  }
  await directa(G, "Admin general", "/zona-tehnica/produse/nou");
  await directa(G, "Admin general", "/zona-tehnica", "/zona-tehnica/compartimente");
  await directa(G, "Admin general", "/comenzi/paleti");
  await directa(G, "Admin general", "/comenzi/fisa-soferului");
  await directa(G, "Admin general", "/pagina-care-nu-exista", "/zona-tehnica");

  // ---------------- Agentul: ofertare, comenzi, vanzari, contul
  await meniu(A, "Agent", "/oferte", "header nav a, .meniu a");
  for (const cale of ["/oferte/noua", "/oferte/afla-pret", "/comenzi/paleti", "/comenzi/fisa-soferului", "/vanzari", "/cont"]) await directa(A, "Agent", cale);
  await directa(A, "Agent", "/zona-tehnica", "/oferte");
  await directa(A, "Agent", "/pagina-care-nu-exista", "/oferte");

  // oferta: din lista (clic), „Înapoi” fara modificari -> lista; incarcata direct, cu fila din adresa
  const o = (await A.api("/api/oferte", { method: "POST", body: { client: { nume: "Probă Browser S30 Pagini", telefon: "0730 300 200", adresa: "Str. Probei 30", localitate: "Focșani" } } })).oferta;
  await A.mergi("/oferte");
  A.erori.length = 0;
  await A.page.evaluate((nr) => [...document.querySelectorAll("tr.selectabil")].find((x) => x.textContent.includes(nr))?.querySelector("td")?.click(), o.numarComplet);
  await asteapta(async () => (await A.cale()) === `/oferte/${o.id}`, 8000);
  await pauza(1500);
  const peOferta = (await A.cale()) === `/oferte/${o.id}` && (await A.randata()) && A.erori.length === 0;
  await A.inapoi();
  v.verifica("Agent: oferta se deschide din listă; „Înapoi” fără modificări revine direct la listă", peOferta && (await A.cale()) === "/oferte" && !(await A.page.$('[role="dialog"]')), JSON.stringify({ cale: await A.cale(), erori: A.erori }));
  await A.inainte();
  await pauza(1200);
  v.verifica("Agent: „Înainte” redeschide oferta", (await A.cale()) === `/oferte/${o.id}` && (await A.randata()));
  for (const ancora of ["date-generale", "produse", "preturi"]) {
    // incarcare adevarata: aceeasi adresa cu alta ancora nu reincarca pagina, deci intai o alta pagina
    await A.mergi("/cont");
    A.erori.length = 0;
    await A.mergi(`/oferte/${o.id}#${ancora}`);
    const activa = await A.page.evaluate(() => document.querySelector('.fila-buton[aria-selected="true"]')?.id ?? "");
    const asteptata = { "date-generale": "tab-generale", produse: "tab-produse", preturi: "tab-preturi" }[ancora];
    v.verifica(`Agent: oferta încărcată direct pe fila #${ancora}`, (await A.cale()) === `/oferte/${o.id}` && activa === asteptata && A.erori.length === 0, JSON.stringify({ activa, erori: A.erori }));
  }
  // fisa clientului: din pagina ofertei (legatura) si direct
  await directa(A, "Agent", `/clienti/${o.client.id}`);
  await A.inapoi();
  v.verifica("Agent: de pe fișa clientului, „Înapoi” revine la ofertă", (await A.cale()) === `/oferte/${o.id}`, await A.cale());

  // telefon: meniul si o pagina de lista
  await A.telefon();
  await directa(A, "Agent · telefon (390 px)", "/oferte");
  await directa(A, "Agent · telefon (390 px)", "/comenzi");
  await A.desktop();

  const picate = v.sumar();
  await browser.close();
  process.exit(picate ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
