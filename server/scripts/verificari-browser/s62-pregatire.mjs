// Punctul 62 (docs/FISA-SERVER.md v1.18): ce au in comun s62-texte-si-meniuri.mjs si s62-documente.mjs - instanta de
// proba (schema test_proba_<nume>, portul 4010, date de proba; se sterge singura la sfarsit), in modul de productie, cu
// interfata construita, si datele: o oferta comandata (cu PDF, formular Bilka, atasamente, aviz), o varianta, o ciorna,
// o completare. Nu instaleaza nimic. Baza: DATABASE_URL_TEST din server/.env; nu se ruleaza deodata cu suita.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cuInstantaDeProba } from "../proba/instanta-de-proba.mjs";
import { Sesiune, creeazaOfertaLunga, verificaFirmaDeProba } from "../proba/masoara-b.mjs";

export const { pauza, asteapta, verificari, porneste } = createRequire(import.meta.url)("./comun.cjs");
export const SERVER = fileURLToPath(new URL("../../", import.meta.url));

export function argumente(script) {
  const [webDist, capturi, ...rest] = process.argv.slice(2);
  if (!webDist || !capturi || !existsSync(path.join(webDist, "index.html"))) throw new Error(`Folosire: node scripts/verificari-browser/${script} <folderul interfetei construite> <folder-capturi>`);
  mkdirSync(capturi, { recursive: true });
  return [path.resolve(webDist), path.resolve(capturi), ...rest];
}

// parola contului de Admin general al probei: prin scriptul de la BUG-46, pe intrarea lui
const puneParolaAdmin = (mediu, email, parola) =>
  new Promise((gata, pica) => {
    const p = spawn(process.execPath, ["--import", "tsx", "scripts/parola-admin-general.ts"], { cwd: SERVER, env: mediu, stdio: ["pipe", "ignore", "inherit"] });
    p.on("error", pica);
    p.on("close", (cod) => (cod === 0 ? gata() : pica(new Error(`parola-admin-general s-a oprit cu codul ${cod}`))));
    p.stdin.end(`${email}\n${parola}\n`);
  });

const incarca = async (s, cale, nume, continut, tip) => {
  const formular = new FormData();
  formular.append("fisier", new File([continut], nume, { type: tip }));
  const r = await s.cere("POST", cale, undefined, { formular });
  if (r.status >= 300) throw new Error(`Atașamentul ${nume}: ${r.status} ${JSON.stringify(r.corp)}`);
};

export async function cuDatele(nume, webDist, lucru) {
  // la lucru: aceeasi instanta, tinuta pornita de altcineva (fisierul cu datele ei), ca sa nu fie facuta de fiecare data
  if (process.env.S62_INSTANTA) {
    const i = JSON.parse(readFileSync(process.env.S62_INSTANTA, "utf8"));
    const s = new Sesiune(i.adresa);
    await s.intra(i.cont, i.parola);
    return lucru({ ...i, s });
  }
  const bazaUrl = process.env.PROBA_BAZA_URL ?? /^DATABASE_URL_TEST="?([^"\r\n]*)"?/m.exec(readFileSync(path.join(SERVER, ".env"), "utf8"))?.[1];
  if (!bazaUrl) throw new Error("Lipsește adresa bazei de test.");
  return cuInstantaDeProba({ nume, bazaUrl, mediuInPlus: { NODE_ENV: "production", WEB_DIST: webDist } }, async ({ adresa, cont, parola, mediu }) => {
    const s = new Sesiune(adresa);
    await s.intra(cont, parola);
    await verificaFirmaDeProba(s);
    const oferta = await creeazaOfertaLunga(s);
    const inLucru = await creeazaOfertaLunga(s, undefined, oferta.corpProduse);
    const varianta = (await s.vrea(201, "POST", `/api/oferte/${inLucru.id}/varianta`, {})).corp.oferta;
    const pdf = (await s.vrea(201, "POST", `/api/oferte/${oferta.id}/documente`, { tip: "DETALIATA" })).corp.document;
    await s.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "TRANSMISA" });
    await s.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
    const formular = (await s.vrea(201, "POST", `/api/oferte/${oferta.id}/formulare-bilka`, {})).corp.documente[0];
    const continutPdf = (await s.vrea(200, "GET", `/api/oferte/${oferta.id}/documente/${pdf.id}`, undefined, { binar: true })).octeti;
    const png = readFileSync(path.join(SERVER, "..", "docs", "design", "aplicatie", "icon-512.png"));
    await incarca(s, `/api/oferte/${oferta.id}/atasamente`, "Schiță casă – Ștefan.pdf", continutPdf, "application/pdf");
    await incarca(s, `/api/oferte/${oferta.id}/atasamente`, "poză acoperiș.png", png, "image/png");
    await s.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "COMANDAT" });
    // o oferta „De comandat”, pentru fereastra „Comandat”
    const deComandat = await creeazaOfertaLunga(s, undefined, oferta.corpProduse);
    await s.vrea(200, "PUT", `/api/oferte/${deComandat.id}/status`, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
    const ciorna = (await s.vrea(201, "POST", "/api/oferte/ciorna", {})).corp.oferta;
    const comenzi = (await s.vrea(200, "GET", "/api/comenzi")).corp.comenzi;
    const parolaAdmin = randomBytes(18).toString("base64url");
    await puneParolaAdmin(mediu, "admin-general@proba.local", parolaAdmin);
    return lucru({ adresa, s, cont, parola, contAdmin: "admin-general@proba.local", parolaAdmin, oferta, inLucru, varianta, ciorna, deComandat, comanda: comenzi.find((c) => c.ofertaId === oferta.id) ?? comenzi[0], pdf, formular });
  });
}

// o pagina de telefon, cu contul intrat. „instalata”: softul crede ca merge ca aplicatie instalata (simulare)
export async function telefon(browser, adresa, email, parola, { latime = 390, inaltime = 844, instalata = false } = {}) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: latime, height: inaltime, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await page.setExtraHTTPHeaders({ "X-Forwarded-Proto": "https" });
  if (instalata) await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, "standalone", { get: () => true, configurable: true }));
  await page.goto(`${adresa}/`, { waitUntil: "networkidle0" });
  await page.type("input[type=email]", email);
  await page.type("input[type=password]", parola);
  await page.click("button[type=submit]");
  if (!(await asteapta(() => page.evaluate(() => Boolean(document.querySelector("nav.meniu")))))) throw new Error(`Intrarea nu a mers: ${email}`);
  const mergi = async (cale) => {
    // (aceeasi adresa cu alta ancora nu reincarca pagina)
    if (cale.includes("#")) await page.goto("about:blank");
    await page.goto(`${adresa}${cale}`, { waitUntil: "networkidle0" });
    await pauza(250);
  };
  return { page, mergi };
}
