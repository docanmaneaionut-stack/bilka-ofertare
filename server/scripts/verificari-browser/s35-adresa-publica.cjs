// S35 (docs/FISA-SERVER.md, cap. 5 „D” și cap. 10, pct. 43–44; planul S35, punctul 7): CAPTURI PE ADRESA PUBLICĂ a
// serverului, cu contul de măsurătoare — un cont de probă, al unei firme de probă:
//   - pagina de intrare, la lat și la 390 px;
//   - lista ofertelor, la lat și la 390 px;
//   - oferta lungă de probă, la lat și la 390 px (toată pagina).
// Pe drum verifică lucrurile care se văd doar pe adresa publică: pagina vine pe HTTPS, intrarea merge, oferta se
// deschide, la 390 px nimic nu iese din lățimea ecranului.
// Pagina „Server și copii” NU e aici: o vede doar Admin general, iar capturile ei le face Ionuț (pct. 43.4).
//
// Folosire: PROBA_PAROLA=… node s35-adresa-publica.cjs <adresa> <cont> <folder-capturi>
// Parola vine DOAR din mediul comenzii (ca la măsurătoare): nu se dă în linia de comandă și nu se afișează.
const fs = require("fs");
const path = require("path");
const { pauza, asteapta, verificari, porneste } = require("./comun.cjs");

const CLIENTUL_OFERTEI_LUNGI = "Client Probă Ofertă Lungă";

async function principal(argv) {
  if (argv.some((a) => /^--?(parola|password|pass|pw)(=|$)/i.test(a))) throw new Error("Parola nu se dă în linia de comandă: pune-o în variabila de mediu PROBA_PAROLA.");
  const [adresa, cont, capturi] = argv;
  if (!adresa || !cont || !capturi || argv.length !== 3) throw new Error("Folosire: node s35-adresa-publica.cjs <adresa> <cont> <folder-capturi>");
  const secret = process.env.PROBA_PAROLA;
  if (!secret) throw new Error("Lipsește PROBA_PAROLA din mediul comenzii.");
  const baza = adresa.replace(/\/$/, "");
  const v = verificari();
  // Aplicația în modul de producție, întrebată direct pe mașina ei (fără proxy-ul HTTPS în față — doar la încercarea
  // scriptului la birou): cookie-ul de sesiune pleacă doar dacă cererea se arată venită pe HTTPS. Pe adresa locală
  // scriptul spune el ce ar fi spus proxy-ul (aceeași regulă ca în masoara-b.mjs). Pe adresa publică nu adaugă nimic.
  const u = new URL(baza);
  const faraProxy = u.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
  const LAT = { width: 1366, height: 900 };
  const TELEFON = { width: 390, height: 844, isMobile: true, hasTouch: true };
  fs.mkdirSync(capturi, { recursive: true });
  const browser = await porneste();
  try {
    const page = await (await browser.createBrowserContext()).newPage();
    if (faraProxy) await page.setExtraHTTPHeaders({ "X-Forwarded-Proto": "https" });
    const captura = (nume, fullPage = false) => page.screenshot({ path: path.join(capturi, `${nume}.png`), fullPage });
    const latimi = () => page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth }));
    const mergi = async (cale, selector) => {
      await page.goto(`${baza}${cale}`, { waitUntil: "networkidle0" });
      await page.waitForSelector(selector, { timeout: 20000 });
      await pauza(700);
    };

    // ---- pagina de intrare, fără cont
    await page.setViewport(LAT);
    const raspuns = await page.goto(`${baza}/login`, { waitUntil: "networkidle0" });
    v.verifica("pagina de intrare răspunde", raspuns && raspuns.status() === 200, `status ${raspuns && raspuns.status()}`);
    if (!faraProxy) v.verifica("pagina de intrare vine pe HTTPS, cu certificat primit de browser", page.url().startsWith("https://"));
    await captura("intrare-lat");
    await page.setViewport(TELEFON);
    await pauza(500);
    let l = await latimi();
    v.verifica("pagina de intrare, la 390 px: nu iese din lățimea ecranului", l.pagina <= l.ecran + 1, `${l.pagina} / ${l.ecran}`);
    await captura("intrare-390");
    await page.setViewport(LAT);

    // ---- intrarea, cu contul de măsurătoare
    await page.type("input[type=email]", cont);
    await page.type("input[type=password]", secret);
    await page.click("button[type=submit]");
    const intrat = await asteapta(async () => !page.url().includes("/login"));
    v.verifica("intrarea cu contul de măsurătoare merge", intrat);
    if (!intrat) return v.sumar();

    // ---- lista ofertelor
    await mergi("/oferte", "main");
    await captura("oferte-lat");
    const lista = await page.evaluate(async (cale) => {
      const r = await fetch(cale, { credentials: "include" });
      return { status: r.status, oferte: r.ok ? (await r.json()).oferte : [] };
    }, `/api/oferte?q=${encodeURIComponent(CLIENTUL_OFERTEI_LUNGI)}`);
    const oferta = (lista.oferte ?? [])[0];
    v.verifica("oferta lungă de probă e în listă", lista.status === 200 && !!oferta, `status ${lista.status}`);
    await page.setViewport(TELEFON);
    await mergi("/oferte", "main");
    l = await latimi();
    v.verifica("lista ofertelor, la 390 px: nu iese din lățimea ecranului", l.pagina <= l.ecran + 1, `${l.pagina} / ${l.ecran}`);
    await captura("oferte-390");

    // ---- oferta lungă
    if (oferta) {
      await page.setViewport(LAT);
      await mergi(`/oferte/${oferta.id}`, ".oferta-fix");
      v.verifica("oferta lungă se deschide", (await page.$(".oferta-fix")) !== null);
      await captura("oferta-lunga-lat", true);
      await page.setViewport(TELEFON);
      await mergi(`/oferte/${oferta.id}`, ".oferta-fix");
      l = await latimi();
      v.verifica("oferta lungă, la 390 px: nu iese din lățimea ecranului", l.pagina <= l.ecran + 1, `${l.pagina} / ${l.ecran}`);
      await captura("oferta-lunga-390", true);
    }
    return v.sumar();
  } finally {
    await browser.close();
  }
}

principal(process.argv.slice(2))
  .then((picate) => process.exit(picate ? 1 : 0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
