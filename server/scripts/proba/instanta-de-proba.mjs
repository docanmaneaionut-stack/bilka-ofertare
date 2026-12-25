// Proba — O INSTANȚĂ DE PROBĂ LA BIROU, pentru uneltele care au nevoie de „partea de la birou” a unei perechi
// (PDF-urile și listele ordonate; docs/FISA-SERVER.md, cap. 10, pct. 44). Aceleași condiții ca la rularea de
// referință (rulare-de-referinta.mjs, decizia 4):
//   - o SCHEMĂ GOALĂ, cu „test” în nume, făcută pentru rulare și ȘTEARSĂ la sfârșit — nu schema suitei de teste și
//     niciodată baza de lucru; se arată numele bazei (fără utilizator și parolă) și se refuză dacă nu are „test”
//     în nume;
//   - setările programelor pornite vin din mediul comenzii, nu din .env-ul instanței de lucru;
//   - folderul de date e al rulării, cu „test” în nume, și se șterge la sfârșit;
//   - portul 4010; programul merge cum merge softul azi la birou (tsx), deci nu se construiește nimic;
//   - parola contului de măsurătoare se face pe loc, trăiește doar în memoria rulării și dispare odată cu schema.
// Ce rămâne în urmă: nimic.
// Pentru repetiția mutării (planul S36, pasul R2) — și doar la cerere: „parola” contului de măsurătoare poate fi
// dată (cea de pe server, ca după mutarea de probă măsurătorile să meargă pe datele mutate), iar cu „pastreaza”
// schema și folderul de date rămân după oprirea programului, până la stergeInstantaDeProba.

import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const SERVER = fileURLToPath(new URL("../../", import.meta.url));
export const PORT_DE_PROBA = 4010;
export const CONT_DE_MASURATOARE = "agent1@proba.local";
export const INSTANTA_DE_LUCRU = "http://localhost:4000/api/sanatate";

const pauza = (ms) => new Promise((gata) => setTimeout(gata, ms));

export async function sanatate(adresa) {
  try {
    const r = await fetch(adresa, { signal: AbortSignal.timeout(5000) });
    return `${r.status} ${(await r.text()).slice(0, 120)}`;
  } catch (e) {
    return `nu răspunde (${e.name})`;
  }
}

const numeleBazei = (url) => `${decodeURIComponent(url.pathname.replace(/^\//, ""))} · schema ${url.searchParams.get("schema")}`;

// un client legat la schema dată (parametrul „schema” e al lui Prisma; biblioteca de aici nu îl înțelege)
export async function cuBaza(url, lucru) {
  const fara = new URL(url);
  const schema = fara.searchParams.get("schema");
  fara.searchParams.delete("schema");
  const client = new pg.Client({ connectionString: fara.toString() });
  await client.connect();
  try {
    if (schema && /^[A-Za-z0-9_]+$/.test(schema) && (await client.query("select 1 from pg_namespace where nspname = $1", [schema])).rowCount > 0) await client.query(`SET search_path TO "${schema}"`);
    return await lucru(client);
  } finally {
    await client.end();
  }
}

function ruleaza(comanda, args, mediu, spune) {
  return new Promise((gata, pica) => {
    const copil = spawn(comanda, args, { cwd: SERVER, env: mediu, stdio: ["ignore", "pipe", "pipe"] });
    const scrie = (d) => spune(d.toString("utf8").replace(/\s+$/, "").replace(/^/gm, "    "));
    copil.stdout.on("data", scrie);
    copil.stderr.on("data", scrie);
    copil.on("error", pica);
    copil.on("close", (cod) => (cod === 0 ? gata() : pica(new Error(`${path.basename(args[args.length - 1] ?? comanda)} s-a oprit cu codul ${cod}`))));
  });
}

// Face schema rulării (migrările și datele de probă), pornește programul pe portul de probă, cheamă „lucru” cu
// { adresa, cont, parola, url } și, orice s-ar întâmpla, șterge tot ce a făcut.
// „mediuInPlus”: setări în plus pentru programul pornit (de pildă NODE_ENV și WEB_DIST, ca să dea și interfața).
// „pastreaza”: dacă „lucru” reușește, schema și folderul de date NU se șterg (le șterge stergeInstantaDeProba);
// programul e oprit oricum. La eșec se șterge tot, ca de obicei.
export async function cuInstantaDeProba({ nume, bazaUrl, spune = console.log, mediuInPlus = {}, parola: parolaData = null, pastreaza = false }, lucru) {
  if (!/^[a-z0-9_]+$/.test(nume)) throw new Error("Numele rulării: doar litere mici, cifre și „_”.");
  const schema = `test_proba_${nume}`;
  const url = new URL(bazaUrl);
  url.searchParams.set("schema", schema);
  const dateDir = path.join(SERVER, "data-test", `proba-${nume}`);
  const adresa = `http://localhost:${PORT_DE_PROBA}`;
  const parola = parolaData ?? randomBytes(24).toString("base64url");

  spune(`Baza: ${numeleBazei(url)}`);
  if (!/test/i.test(url.pathname) && !/test/i.test(schema)) throw new Error("Refuz: baza nu are „test” în nume.");
  if (!/test/i.test(dateDir)) throw new Error("Refuz: folderul de date nu are „test” în nume.");
  const exista = await cuBaza(url, async (c) => (await c.query("select 1 from pg_namespace where nspname = $1", [schema])).rowCount > 0);
  if (exista) throw new Error(`Refuz: schema ${schema} există deja (rămasă de la o rulare oprită?). Nu șterg ce nu am făcut acum.`);
  if (existsSync(dateDir)) throw new Error(`Refuz: folderul de date al rulării există deja (${path.basename(dateDir)}).`);
  if (!(await sanatate(`${adresa}/api/sanatate`)).startsWith("nu răspunde")) throw new Error(`Refuz: pe portul ${PORT_DE_PROBA} răspunde deja ceva.`);

  // setările programelor pornite de aici: doar din mediul comenzii; citirea lui .env e oprită
  const mediu = {
    ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(DATABASE_URL|DATABASE_URL_TEST|PROBA_BAZA_URL|SESSION_SECRET|DATE_DIR|STARE_DIR|WEB_DIST|NODE_ENV|PORT|ADMIN_|PROBA_)/.test(k))),
    DOTENV_CONFIG_PATH: path.join(dateDir, "fara-env"),
    DATABASE_URL: url.toString(),
    SESSION_SECRET: randomBytes(32).toString("hex"),
    DATE_DIR: dateDir,
    PORT: String(PORT_DE_PROBA),
    TZ: "Europe/Bucharest",
    PROBA_PAROLA: parola,
  };

  let server = null;
  let schemaFacuta = false;
  let reusit = false;
  let jurnal = "";
  try {
    mkdirSync(dateDir, { recursive: true });
    spune("Schema rulării: migrările…");
    schemaFacuta = true;
    execSync("npx prisma migrate deploy", { cwd: SERVER, env: mediu, stdio: "pipe" });
    spune("Datele de probă:");
    await ruleaza(process.execPath, ["--import", "tsx", "scripts/date-de-proba.ts"], mediu, spune);
    server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: SERVER, env: { ...mediu, ...mediuInPlus }, stdio: ["ignore", "pipe", "pipe"] });
    server.stdout.on("data", (d) => (jurnal += d.toString("utf8")));
    server.stderr.on("data", (d) => (jurnal += d.toString("utf8")));
    let pornit = false;
    for (let i = 0; i < 60 && !pornit; i++) {
      await pauza(500);
      if (server.exitCode !== null) throw new Error(`Programul nu a pornit:\n${jurnal.slice(-1500)}`);
      pornit = (await sanatate(`${adresa}/api/sanatate`)).startsWith("200");
    }
    if (!pornit) throw new Error(`Programul nu răspunde pe portul ${PORT_DE_PROBA}:\n${jurnal.slice(-1500)}`);
    spune(`Programul merge pe ${PORT_DE_PROBA}.`);
    const rezultat = await lucru({ adresa, cont: CONT_DE_MASURATOARE, parola, url, mediu, dateDir });
    reusit = true;
    return rezultat;
  } catch (e) {
    if (server) spune(`Programul de probă — ${server.exitCode === null ? "încă mergea" : `oprit cu codul ${server.exitCode}`}. Ultimele rânduri din jurnalul lui:\n${jurnal.split(/\r?\n/).slice(-30).join("\n")}`);
    throw e;
  } finally {
    if (server && server.exitCode === null) {
      server.kill();
      await pauza(1500);
    }
    if (pastreaza && reusit) {
      spune(`Programul de probă: oprit. Schema ${schema} și folderul ei de date: PĂSTRATE (le șterge stergeInstantaDeProba).`);
    } else {
      if (schemaFacuta) {
        await cuBaza(url, (c) => c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`));
        spune(`Schema ${schema}: ștearsă.`);
      }
      rmSync(dateDir, { recursive: true, force: true });
      spune("Folderul de date al rulării: șters.");
    }
  }
}

// Șterge schema și folderul de date păstrate de o rulare cu „pastreaza”. Doar o schemă test_proba_<nume> și doar
// folderul ei din data-test: nimic altceva.
export async function stergeInstantaDeProba({ nume, bazaUrl, spune = console.log }) {
  if (!/^[a-z0-9_]+$/.test(nume)) throw new Error("Numele rulării: doar litere mici, cifre și „_”.");
  const schema = `test_proba_${nume}`;
  const url = new URL(bazaUrl);
  url.searchParams.set("schema", schema);
  const dateDir = path.join(SERVER, "data-test", `proba-${nume}`);
  spune(`Baza: ${numeleBazei(url)}`);
  if (!(await sanatate(`http://localhost:${PORT_DE_PROBA}/api/sanatate`)).startsWith("nu răspunde")) throw new Error(`Refuz: pe portul ${PORT_DE_PROBA} încă răspunde ceva.`);
  await cuBaza(url, (c) => c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`));
  const ramasa = await cuBaza(url, async (c) => (await c.query("select 1 from pg_namespace where nspname = $1", [schema])).rowCount > 0);
  rmSync(dateDir, { recursive: true, force: true });
  spune(`Schema ${schema}: ${ramasa ? "ÎNCĂ EXISTĂ" : "ștearsă"}. Folderul de date al rulării: ${existsSync(dateDir) ? "ÎNCĂ EXISTĂ" : "șters"}.`);
  if (ramasa || existsSync(dateDir)) throw new Error("Curățenia nu a reușit.");
}
