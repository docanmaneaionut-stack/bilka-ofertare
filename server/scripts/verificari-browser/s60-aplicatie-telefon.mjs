// Punctul 60 (docs/FISA-SERVER.md v1.15): SOFTUL, INSTALAT CA APLICATIE PE TELEFON. Pe o instanta de proba facuta pe loc
// (schema test_proba_telefon, portul 4010, date de proba; se sterge singura la sfarsit), in modul de productie, cu
// interfata construita. Verifica:
//   - Chrome citeste manifestul fara nicio eroare si nu gaseste niciun motiv pentru care aplicatia nu s-ar putea instala;
//   - pe 390 px, din orice pagina se iese cu ce e in pagina (legaturile din capul paginii se vad si duc in alta parte);
//   - un PDF si un formular Bilka se deschid / se descarca, iar softul din spate ramane pe pagina lui;
//   - banda „A apărut o versiune nouă”: apare la revenire, nu reincarca singura, intreaba cand e ceva nesalvat;
//   - „Ieși din cont” duce la intrare.
// Ce NU poate spune: cum deschide telefonul adevarat un document din aplicatia instalata - se incearca pe telefon.
// Nu instaleaza nimic. Baza: DATABASE_URL_TEST din server/.env (alta schema decat a suitei); nu se ruleaza deodata cu suita.
// Folosire, din server/:  node scripts/verificari-browser/s60-aplicatie-telefon.mjs <folderul interfetei construite> <folder-capturi>
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cuInstantaDeProba } from "../proba/instanta-de-proba.mjs";
import { Sesiune, creeazaOfertaLunga, verificaFirmaDeProba } from "../proba/masoara-b.mjs";

const { pauza, asteapta, verificari, porneste } = createRequire(import.meta.url)("./comun.cjs");
const SERVER = fileURLToPath(new URL("../../", import.meta.url));
const [webDist, capturi] = process.argv.slice(2).map((f) => path.resolve(f));
if (!webDist || !capturi || !existsSync(path.join(webDist, "index.html"))) throw new Error("Folosire: node scripts/verificari-browser/s60-aplicatie-telefon.mjs <folderul interfetei construite> <folder-capturi>");
const bazaUrl = process.env.PROBA_BAZA_URL ?? /^DATABASE_URL_TEST="?([^"\r\n]*)"?/m.exec(readFileSync(path.join(SERVER, ".env"), "utf8"))?.[1];
if (!bazaUrl) throw new Error("Lipsește adresa bazei de test.");
mkdirSync(capturi, { recursive: true });

const v = verificari();
const TELEFON = { width: 390, height: 844, isMobile: true, hasTouch: true };

// parola contului de Admin general al probei: prin scriptul de la BUG-46, pe intrarea lui
const puneParolaAdmin = (mediu, email, parola) =>
  new Promise((gata, pica) => {
    const p = spawn(process.execPath, ["--import", "tsx", "scripts/parola-admin-general.ts"], { cwd: SERVER, env: mediu, stdio: ["pipe", "ignore", "inherit"] });
    p.on("error", pica);
    p.on("close", (cod) => (cod === 0 ? gata() : pica(new Error(`parola-admin-general s-a oprit cu codul ${cod}`))));
    p.stdin.end(`${email}\n${parola}\n`);
  });

async function telefon(browser, adresa, email, parola) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport(TELEFON);
  await page.setExtraHTTPHeaders({ "X-Forwarded-Proto": "https" });
  await page.goto(`${adresa}/`, { waitUntil: "networkidle0" });
  await page.type("input[type=email]", email);
  await page.type("input[type=password]", parola);
  await page.click("button[type=submit]");
  if (!(await asteapta(() => page.evaluate(() => Boolean(document.querySelector("nav.meniu")))))) throw new Error(`Intrarea nu a mers: ${email}`);
  const mergi = async (cale) => {
    await page.goto(`${adresa}${cale}`, { waitUntil: "networkidle0" });
    await pauza(300);
  };
  return { page, mergi };
}

// legaturile din capul paginii care se vad pe ecranul de 390 px si duc la alta pagina decat cea de acum + „Ieși din cont”
const iesiri = (page) =>
  page.evaluate(() => {
    window.scrollTo(0, 0);
    const seVede = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth + 1 && r.top >= 0 && r.top < window.innerHeight;
    };
    return {
      cale: location.pathname,
      legaturi: [...document.querySelectorAll("nav.meniu a")].filter((a) => seVede(a) && a.getAttribute("href") !== location.pathname).length,
      iesire: [...document.querySelectorAll("header button")].some((b) => b.textContent.trim() === "Ieși din cont" && seVede(b)),
      latime: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

await cuInstantaDeProba({ nume: "telefon", bazaUrl, mediuInPlus: { NODE_ENV: "production", WEB_DIST: webDist } }, async ({ adresa, cont, parola, mediu }) => {
  // ---- datele: oferta lunga, cu PDF si formular Bilka
  const s = new Sesiune(adresa);
  await s.intra(cont, parola);
  await verificaFirmaDeProba(s);
  const oferta = await creeazaOfertaLunga(s);
  await s.vrea(201, "POST", `/api/oferte/${oferta.id}/documente`, { tip: "OFERTA" });
  await s.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "TRANSMISA" });
  await s.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
  await s.vrea(201, "POST", `/api/oferte/${oferta.id}/formulare-bilka`, {});
  const oferteDeProba = (await s.vrea(200, "GET", "/api/oferte")).corp;
  const inLucru = (Array.isArray(oferteDeProba) ? oferteDeProba : oferteDeProba.oferte).find((o) => o.status === "IN_LUCRU");
  const parolaAdmin = randomBytes(18).toString("base64url");
  await puneParolaAdmin(mediu, "admin-general@proba.local", parolaAdmin);

  const browser = await porneste();
  try {
    // ---- instalarea: intrebarea se pune in fereastra obisnuita (cea „incognito” nu instaleaza nimic)
    const p0 = await browser.newPage();
    const cdp = await p0.createCDPSession();
    await cdp.send("Page.enable");
    await p0.goto(`${adresa}/`, { waitUntil: "networkidle0" });
    const m = await cdp.send("Page.getAppManifest");
    v.verifica("Chrome citește manifestul, fără nicio eroare", m.url === `${adresa}/manifest.webmanifest` && m.errors.length === 0 && Boolean(m.data), JSON.stringify(m.errors));
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    v.verifica("Chrome nu găsește niciun motiv pentru care aplicația nu s-ar putea instala", installabilityErrors.length === 0, JSON.stringify(installabilityErrors));
    // martorul: fara manifest, aceeasi intrebare da motive - deci raspunsul gol de mai sus inseamna ceva
    await p0.setRequestInterception(true);
    p0.on("request", (r) => void (r.url().endsWith(".webmanifest") ? r.respond({ status: 404, body: "" }) : r.continue()));
    await p0.goto(`${adresa}/login?martor`, { waitUntil: "networkidle0" });
    const martor = (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors;
    v.verifica("(martor) fără manifest, Chrome spune de ce nu se poate", martor.length > 0, martor.map((e) => e.errorId).join(", "));
    await p0.close();

    // ---- din orice pagina se iese cu ce e in pagina
    const [A, A2, G, S] = await Promise.all([telefon(browser, adresa, "admin-general@proba.local", parolaAdmin), telefon(browser, adresa, "admin-general@proba.local", parolaAdmin), telefon(browser, adresa, cont, parola), telefon(browser, adresa, cont, parola)]);
    await A.mergi("/zona-tehnica");
    const dinMeniu = await A.page.evaluate(() => [...document.querySelectorAll("nav.meniu a")].map((a) => a.getAttribute("href")));
    const listaDe = async (C, cale, inceput) => {
      await C.mergi(cale);
      return C.page.evaluate((i) => [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")).find((h) => h?.startsWith(i) && !h.endsWith("/nou")) ?? null, inceput);
    };
    const amanunte = [await listaDe(A, "/zona-tehnica/compartimente", "/zona-tehnica/compartimente/"), await listaDe(A, "/zona-tehnica/liste", "/zona-tehnica/liste/"), await listaDe(A, "/zona-tehnica/produse", "/zona-tehnica/produse/"), "/zona-tehnica/produse/nou"].filter(Boolean);
    const paginile = [
      ...[...new Set([...dinMeniu, ...amanunte, "/oferte", "/comenzi", "/comenzi/paleti", "/comenzi/fisa-soferului", "/vanzari"])].map((c, i) => ["Admin general", i % 2 ? A : A2, c]),
      ...["/oferte", "/oferte/noua", "/oferte/afla-pret", `/oferte/${oferta.id}`, "/comenzi", "/vanzari", "/cont"].map((c) => ["Agent", G, c]),
    ];
    const treci = async (cont) => {
      for (const [cine, C, cale] of paginile.filter((p) => p[1] === cont)) {
        await C.mergi(cale);
        const i = await iesiri(C.page);
        v.verifica(`${cine} · ${cale.replace(/[0-9a-f-]{20,}|c[a-z0-9]{20,}/g, ":id")}: se iese din pagină`, i.legaturi > 0 && i.iesire && i.cale === cale, `${i.legaturi} legături, „Ieși din cont” ${i.iesire ? "la vedere" : "NU se vede"}${i.latime > 1 ? `, pagina iese din ecran cu ${i.latime} px` : ""}${i.cale === cale ? "" : `, a ajuns la ${i.cale}`}`);
      }
    };
    await Promise.all([treci(A), treci(A2), treci(G)]);

    // ---- un PDF si un formular Bilka
    const caleaOfertei = `/oferte/${oferta.id}`;
    await G.mergi(caleaOfertei);
    await G.page.evaluate(() => [...document.querySelectorAll("button, a")].find((b) => /Prețuri și documente/.test(b.textContent))?.click());
    await asteapta(() => G.page.evaluate(() => document.querySelectorAll('a[href*="/documente/"]').length >= 2));
    const documente = await G.page.evaluate(() => [...document.querySelectorAll('a[href*="/documente/"]')].map((a) => ({ text: a.textContent.trim(), href: a.getAttribute("href"), tinta: a.target })));
    v.verifica("pagina ofertei arată PDF-ul și formularul Bilka", documente.length >= 2, documente.map((d) => d.text).join(" · "));
    // descarcarile se numara, dar nu ajung pe disc
    const cdpB = await browser.target().createCDPSession();
    await cdpB.send("Browser.setDownloadBehavior", { behavior: "deny", browserContextId: G.page.browserContext().id, eventsEnabled: true });
    const pornite = [];
    cdpB.on("Browser.downloadWillBegin", (e) => pornite.push(e.suggestedFilename));
    let ferestre = 0;
    browser.on("targetcreated", (tinta) => void (tinta.type() === "page" && ferestre++));
    for (const d of documente) {
      const starea = () => G.page.evaluate(() => ({ adresa: location.href, text: document.querySelector("main")?.innerText.length ?? 0 }));
      const inainte = await starea();
      const cap = await G.page.evaluate(async (h) => (await fetch(h)).headers.get("content-disposition"), d.href);
      const [f0, p0] = [ferestre, pornite.length];
      await G.page.evaluate((h, x) => [...document.querySelectorAll("a")].find((a) => a.getAttribute("href") === h && a.textContent.trim() === x).click(), d.href, d.text);
      await asteapta(async () => (cap.startsWith("attachment") ? pornite.length > p0 : ferestre > f0), 5000);
      await pauza(200);
      const dupa = await starea();
      const facut = cap.startsWith("attachment") ? pornite.length > p0 : ferestre > f0;
      v.verifica(`„${d.text}”: ${cap.startsWith("attachment") ? "se descarcă" : "se deschide separat"}, softul rămâne pe pagina lui`, facut && dupa.adresa === inainte.adresa && dupa.text === inainte.text, cap);
    }
    await G.page.bringToFront();

    // ---- banda „A apărut o versiune nouă”
    let raspuns = null;
    await S.page.setRequestInterception(true);
    S.page.on("request", (r) => {
      if (!raspuns || !r.url().endsWith("/api/sanatate")) return void r.continue();
      return void (raspuns === "cade" ? r.abort() : r.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "ok", versiune: { commit: raspuns, data: null } }) }));
    });
    const banda = () => S.page.evaluate(() => document.querySelector(".banda-versiune")?.innerText.replace(/\s+/g, " ").trim() ?? null);
    const revine = async () => {
      await S.page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await pauza(700);
    };
    await S.mergi("/oferte/noua");
    await revine();
    v.verifica("la revenire, cu aceeași versiune (răspunsul adevărat al serverului): nicio bandă", (await banda()) === null);
    raspuns = "cade";
    await revine();
    v.verifica("la revenire, fără răspuns: nicio bandă", (await banda()) === null);
    raspuns = "abc1234";
    let incarcari = 0;
    S.page.on("framenavigated", (f) => f === S.page.mainFrame() && incarcari++);
    await revine();
    v.verifica("la revenire, cu altă versiune: banda, cu butonul ei", (await banda()) === "A apărut o versiune nouă Reîncarcă", String(await banda()));
    await S.page.screenshot({ path: path.join(capturi, "versiune-noua-oferta-390.png") });
    const loc = await S.page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const b = document.querySelector(".banda-versiune").getBoundingClientRect();
      const ultim = Math.max(...[...document.querySelectorAll("main *")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().bottom));
      return { banda: Math.round(b.top), jos: Math.round(b.bottom), ultim: Math.round(ultim), ecran: window.innerHeight, latime: document.documentElement.scrollWidth - window.innerWidth };
    });
    v.verifica("banda stă jos, în ecran, și nu acoperă sfârșitul paginii", loc.jos <= loc.ecran && loc.ultim <= loc.banda && loc.latime <= 1, JSON.stringify(loc));
    await pauza(1500);
    v.verifica("nu reîncarcă singură", incarcari === 0);
    await S.mergi("/oferte");
    raspuns = "def5678";
    await revine();
    await S.page.screenshot({ path: path.join(capturi, "versiune-noua-lista-390.png") });
    const apasa = () => S.page.evaluate(() => void setTimeout(() => document.querySelector(".banda-versiune button").click(), 0));
    incarcari = 0;
    await apasa();
    v.verifica("„Reîncarcă” reîncarcă pagina, iar banda dispare", (await asteapta(async () => incarcari > 0, 5000)) && (await asteapta(async () => (await banda().catch(() => "încă")) === null, 5000)));

    // ---- pagina ofertei cu ceva nesalvat: intai intreaba (avertizarea browserului); ramanand, nu se pierde nimic
    raspuns = "aaa1111";
    await S.mergi(`/oferte/${inLucru.id}`);
    await S.page.evaluate(() => [...document.querySelectorAll("button, a")].find((b) => /Date generale/.test(b.textContent))?.click());
    await pauza(500);
    const camp = await S.page.evaluateHandle(() => [...document.querySelectorAll("label")].find((l) => /Localitate/.test(l.textContent) && l.querySelector("input"))?.querySelector("input") ?? [...document.querySelectorAll("main input[type=text], main input:not([type])")].find((i) => i.checkVisibility() && !i.disabled && !i.readOnly));
    await camp.click();
    await camp.type("Ceva nesalvat");
    raspuns = "bbb2222";
    await revine();
    let intrebare = null;
    S.page.once("dialog", (d) => {
      intrebare = d.type();
      void d.dismiss();
    });
    await S.page.click(".banda-versiune button").catch(() => undefined);
    await pauza(1000);
    const ramas = await S.page.evaluate((e) => e.value, camp).catch(() => null);
    v.verifica("pagina ofertei, cu ceva nesalvat: „Reîncarcă” întreabă întâi; dacă omul rămâne, nu pierde nimic", intrebare === "beforeunload" && Boolean(ramas?.endsWith("Ceva nesalvat")), `${intrebare ?? "nicio întrebare"}; în câmp: ${ramas}`);

    // ---- „Ieși din cont”
    await G.mergi("/comenzi");
    await G.page.evaluate(() => [...document.querySelectorAll("header button")].find((b) => b.textContent.trim() === "Ieși din cont").click());
    v.verifica("„Ieși din cont” duce la intrare", await asteapta(() => G.page.evaluate(() => Boolean(document.querySelector("input[type=password]")) && !document.querySelector("nav.meniu"))));
    await G.page.screenshot({ path: path.join(capturi, "intrare-390.png") });
  } finally {
    await browser.close();
  }
});
process.exit(v.sumar() === 0 ? 0 : 1);
