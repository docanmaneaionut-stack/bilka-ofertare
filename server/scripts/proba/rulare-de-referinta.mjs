#!/usr/bin/env node
// Proba — RULAREA DE REFERINȚĂ de la birou (docs/FISA-SERVER.md, cap. 4, M2; „Decizii la planul S34” pct. 4).
// Măsoară aplicația (masoara-b.mjs) pe calculatorul din birou, în două feluri, ca cifrele serverului să aibă cu ce
// fi comparate:
//   lucru     — cum merge softul azi la birou (tsx, fără NODE_ENV);
//   productie — programul compilat (npm run build; node dist/index.js), cu NODE_ENV=production, fără Docker —
//               felul în care va merge pe server.
//
// Condițiile rulării (decizia 4):
//   - fiecare fel, pe o SCHEMĂ GOALĂ, cu „test” în nume, făcută pentru rulare și ȘTEARSĂ la sfârșit — nu schema
//     suitei de teste și niciodată baza de lucru; înainte de pornire se arată numele bazei (fără utilizator și
//     parolă) și se refuză dacă nu are „test” în nume;
//   - setările vin din mediul comenzii, nu din .env-ul instanței de lucru (citirea lui .env e oprită la programele
//     pornite de aici);
//   - folderul de date e al rulării, cu „test” în nume, și se șterge la sfârșit;
//   - portul 4010; /api/sanatate al instanței de lucru e întrebat înainte și după.
// Ce rămâne în urmă (decizia 32): nimic făcut de rulare. Felul „productie” construiește programul (server/dist) și
// interfața (web/dist); la sfârșit rularea șterge folderul pe care l-a făcut ea. Un folder care exista dinainte nu e
// al ei: rămâne (cu conținutul refăcut), iar rularea o spune.
// Parola contului de măsurătoare se face aici, pe loc, trăiește doar în memoria rulării și dispare odată cu schema.
//
// Folosire, din server/:
//   PROBA_BAZA_URL="<adresa bazei de test>" node scripts/proba/rulare-de-referinta.mjs --iesire <folder> [--fel lucru|productie]

import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const SERVER = fileURLToPath(new URL("../../", import.meta.url));
const WEB = path.resolve(SERVER, "../web");
const PORT = 4010;
const ADRESA = `http://localhost:${PORT}`;
const INSTANTA_DE_LUCRU = "http://localhost:4000/api/sanatate";
const CONT = "agent1@proba.local";
const FELURI = ["lucru", "productie"];

const spune = (rand) => console.log(rand);
const pauza = (ms) => new Promise((gata) => setTimeout(gata, ms));

function argumente(argv) {
  const o = { iesire: null, feluri: FELURI };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--iesire") o.iesire = argv[++i];
    else if (argv[i] === "--fel") o.feluri = [argv[++i]];
    else throw new Error(`Argument necunoscut: ${argv[i]}`);
  }
  if (!o.iesire) throw new Error("Lipsește --iesire (folderul în care se scriu valorile)");
  for (const f of o.feluri) if (!FELURI.includes(f)) throw new Error(`Fel necunoscut: ${f}`);
  return { ...o, iesire: path.resolve(o.iesire) };
}

async function sanatate(adresa) {
  try {
    const r = await fetch(adresa, { signal: AbortSignal.timeout(5000) });
    return `${r.status} ${(await r.text()).slice(0, 120)}`;
  } catch (e) {
    return `nu răspunde (${e.name})`;
  }
}

const numeleBazei = (url) => `${decodeURIComponent(url.pathname.replace(/^\//, ""))} · schema ${url.searchParams.get("schema")}`;

async function cuBaza(url, lucru) {
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    return await lucru(client);
  } finally {
    await client.end();
  }
}

function ruleaza(comanda, args, mediu, { tace = false } = {}) {
  return new Promise((gata, pica) => {
    const copil = spawn(comanda, args, { cwd: SERVER, env: mediu, stdio: ["ignore", "pipe", "pipe"] });
    let iesire = "";
    const scrie = (d) => {
      iesire += d.toString("utf8");
      if (!tace) process.stdout.write(d.toString("utf8").replace(/^/gm, "    "));
    };
    copil.stdout.on("data", scrie);
    copil.stderr.on("data", scrie);
    copil.on("error", pica);
    copil.on("close", (cod) => (cod === 0 ? gata(iesire) : pica(new Error(`${path.basename(args[args.length - 1] ?? comanda)} s-a oprit cu codul ${cod}\n${tace ? iesire.slice(-2000) : ""}`))));
  });
}

async function unFel(fel, bazaUrl, folderIesire) {
  const schema = `test_proba_referinta_${fel}`;
  const url = new URL(bazaUrl);
  url.searchParams.set("schema", schema);
  const dateDir = path.join(SERVER, "data-test", `proba-referinta-${fel}`);
  const parola = randomBytes(24).toString("base64url");

  spune(`\n=== Rularea de referință: ${fel} ===`);
  spune(`Baza: ${numeleBazei(url)}`);
  if (!/test/i.test(url.pathname) && !/test/i.test(schema)) throw new Error("Refuz: baza nu are „test” în nume.");
  if (!/test/i.test(dateDir)) throw new Error("Refuz: folderul de date nu are „test” în nume.");
  const exista = await cuBaza(url, async (c) => (await c.query("select 1 from pg_namespace where nspname = $1", [schema])).rowCount > 0);
  if (exista) throw new Error(`Refuz: schema ${schema} există deja (rămasă de la o rulare oprită?). Nu șterg ce nu am făcut acum.`);
  if (existsSync(dateDir)) throw new Error(`Refuz: folderul de date al rulării există deja (${path.basename(dateDir)}).`);
  if (!(await sanatate(`${ADRESA}/api/sanatate`)).startsWith("nu răspunde")) throw new Error(`Refuz: pe portul ${PORT} răspunde deja ceva.`);

  // setările programelor pornite de aici: doar din mediul comenzii; citirea lui .env e oprită
  const mediu = {
    ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(DATABASE_URL|DATABASE_URL_TEST|PROBA_BAZA_URL|SESSION_SECRET|DATE_DIR|STARE_DIR|WEB_DIST|NODE_ENV|PORT|ADMIN_|PROBA_)/.test(k))),
    DOTENV_CONFIG_PATH: path.join(dateDir, "fara-env"),
    DATABASE_URL: url.toString(),
    SESSION_SECRET: randomBytes(32).toString("hex"),
    DATE_DIR: dateDir,
    PORT: String(PORT),
    TZ: "Europe/Bucharest",
    PROBA_PAROLA: parola,
  };

  let server = null;
  let schemaFacuta = false;
  let jurnal = "";
  // folderele construite pentru felul „productie”: se șterg la sfârșit doar cele care nu existau dinainte
  const construite = fel === "productie" ? [path.join(SERVER, "dist"), path.join(WEB, "dist")].map((cale) => ({ cale, existaDinainte: existsSync(cale) })) : [];
  try {
    mkdirSync(dateDir, { recursive: true });
    spune("Schema rulării: migrările…");
    schemaFacuta = true;
    execSync("npx prisma migrate deploy", { cwd: SERVER, env: mediu, stdio: "pipe" });
    spune("Datele de probă:");
    await ruleaza(process.execPath, ["--import", "tsx", "scripts/date-de-proba.ts"], mediu);

    if (fel === "productie") {
      spune("Construiesc interfața (vite build) și programul (npm run build)…");
      execSync("npx vite build", { cwd: WEB, env: process.env, stdio: "pipe" });
      execSync("npm run build", { cwd: SERVER, env: process.env, stdio: "pipe" });
    }
    const comanda = fel === "productie" ? ["dist/index.js"] : ["--import", "tsx", "src/index.ts"];
    const mediuServer = fel === "productie" ? { ...mediu, NODE_ENV: "production", WEB_DIST: path.join(WEB, "dist") } : mediu;
    server = spawn(process.execPath, comanda, { cwd: SERVER, env: mediuServer, stdio: ["ignore", "pipe", "pipe"] });
    server.stdout.on("data", (d) => (jurnal += d.toString("utf8")));
    server.stderr.on("data", (d) => (jurnal += d.toString("utf8")));
    let pornit = false;
    for (let i = 0; i < 60 && !pornit; i++) {
      await pauza(500);
      if (server.exitCode !== null) throw new Error(`Programul nu a pornit:\n${jurnal.slice(-1500)}`);
      pornit = (await sanatate(`${ADRESA}/api/sanatate`)).startsWith("200");
    }
    if (!pornit) throw new Error(`Programul nu răspunde pe portul ${PORT}:\n${jurnal.slice(-1500)}`);
    spune(`Programul merge pe ${PORT}: ${jurnal.split(/\r?\n/)[0]}`);
    if (fel === "productie") {
      const pagina = await fetch(`${ADRESA}/oferte`);
      const text = await pagina.text();
      spune(`Pagina de intrare, din programul compilat: ${pagina.status}, ${/<title>([^<]*)<\/title>/.exec(text)?.[1] ?? "fără titlu"}, Cache-Control: ${pagina.headers.get("cache-control")}`);
    }

    const fisier = path.join(folderIesire, `birou-${fel}.json`);
    await ruleaza(process.execPath, ["scripts/proba/masoara-b.mjs", "--adresa", ADRESA, "--cont", CONT, "--eticheta", `birou-${fel}`, "--iesire", fisier], mediu);
    const ramas = jurnal.split(/\r?\n/).filter((r) => /error|eroare/i.test(r));
    spune(ramas.length ? `Rânduri de eroare în jurnalul programului: ${ramas.length}\n${ramas.slice(0, 5).join("\n")}` : "Jurnalul programului: nicio eroare.");
  } catch (e) {
    // la o oprire neasteptata: ce a scris programul masurat (fara el nu se poate sti de ce)
    if (server) spune(`Programul măsurat — ${server.exitCode === null ? "încă mergea" : `oprit cu codul ${server.exitCode}`}. Ultimele rânduri din jurnalul lui:\n${jurnal.split(/\r?\n/).slice(-40).join("\n")}`);
    throw e;
  } finally {
    if (server && server.exitCode === null) {
      server.kill();
      await pauza(1500);
    }
    if (schemaFacuta) {
      await cuBaza(url, (c) => c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`));
      spune(`Schema ${schema}: ștearsă.`);
    }
    rmSync(dateDir, { recursive: true, force: true });
    spune("Folderul de date al rulării: șters.");
    for (const c of construite) {
      const nume = path.relative(path.resolve(SERVER, ".."), c.cale).replace(/\\/g, "/");
      if (c.existaDinainte) spune(`${nume}: exista dinainte — rămâne, cu conținutul refăcut de rulare.`);
      else {
        rmSync(c.cale, { recursive: true, force: true });
        spune(`${nume}: făcut de rulare — șters.`);
      }
    }
  }
}

async function principal() {
  const o = argumente(process.argv.slice(2));
  const bazaUrl = process.env.PROBA_BAZA_URL;
  if (!bazaUrl) throw new Error("Lipsește PROBA_BAZA_URL (adresa bazei de test), din mediul comenzii.");
  mkdirSync(o.iesire, { recursive: true });
  spune(`Instanța de lucru, înainte: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  try {
    for (const fel of o.feluri) await unFel(fel, bazaUrl, o.iesire);
  } finally {
    spune(`\nInstanța de lucru, după: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  }
}

principal().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
