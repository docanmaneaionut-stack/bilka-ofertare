#!/usr/bin/env node
// Mutarea datelor (docs/FISA-SERVER.md, cap. 8.5 și cap. 10, pct. 50 a; planul S36, punctele 3 și 4) — RESTAURAREA
// DE PROBĂ A UNUI EXPORT, LA BIROU: un export complet e restaurat într-o schemă de test făcută pentru asta, cu
// folderul ei de date; dovada schemei restaurate (dovada.mjs) e comparată cu
//   --baza-de-lucru     dovada bazei de lucru și a folderului ei de date (repetiția cu datele reale, pct. 50 a), sau
//   --dovada <fișier>   o dovadă făcută dinainte: cea adusă de pe server (întoarcerea la birou, cap. 8.5) sau cea a
//                       bazei de lucru, scoasă de trimite-exportul.sh (proba de la birou din ziua mutării, pct.
//                       53.4: o singură citire a bazei — aceeași dovadă pleacă apoi pe server). Numele ei din
//                       raport: --numele-dovezii <nume> (altfel „server”).
// Regula comparării e cea de pe server: rândurile de jurnal ale exporturilor, lăsate deoparte de dovada care a
// primit exportul (pct. 53.1); „gol” devenit „necompletat” trece doar pe coloanele numite cu
// --ingaduie-gol-necompletat <tabel.coloană[,…]> (pct. 53.3). Iese cu 0 dacă trece, cu 3 dacă nu.
// La sfârșit — orice s-ar întâmpla — schema și folderul repetiției se șterg, iar rezultatul o arată.
//
// Ce NU face: nu scrie nimic în baza de lucru (legătura spre ea e „doar citire”, pe o fotografie a bazei); nu
// îndreaptă nimic în date; nu trimite nimic nicăieri. Ce spune și ce scrie în rezultat: doar numărători, sume de
// control și nume de tabele și de coloane — niciun conținut.
//
// Folosire, din server/:
//   node scripts/mutare/proba-de-restaurare.mjs --export <zip> --nume <nume> (--baza-de-lucru | --dovada <fișier> [--numele-dovezii <nume>]) --rezultat <fișier.json> [--doar-de-proba] [--ingaduie-gol-necompletat <tabel.coloană,…>]
// Adresele bazelor: doar rândurile DATABASE_URL (baza de lucru — doar citire) și DATABASE_URL_TEST (pentru schema de
// test) din server/.env; sau, la teste, din mediul comenzii (MUTARE_BAZA_DE_LUCRU_URL, MUTARE_DATE_DE_LUCRU,
// PROBA_BAZA_URL).

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { COLOANA_NUMITA, COLOANE_IN_AFARA_SUMEI, NU_TREC_PRIN_EXPORT, citesteExportul, comparaDovezi, cuBazaDoarCitire, faDovada } from "./dovada.mjs";

const SERVER = fileURLToPath(new URL("../../", import.meta.url));
const NUME_BUN = /^[A-Za-z0-9_]+$/;
const q = (nume) => {
  if (!NUME_BUN.test(nume)) throw new Error(`Nume neașteptat în bază: ${nume}`);
  return `"${nume}"`;
};

function dinEnv(nume) {
  const fisier = path.join(SERVER, ".env");
  if (!existsSync(fisier)) return null;
  const rand = new RegExp(`^${nume}=(.*)$`, "m").exec(readFileSync(fisier, "utf8"));
  return rand ? rand[1].trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1") : null;
}

function argumente(argv) {
  const o = { export: null, nume: null, bazaDeLucru: false, dovada: null, numeleDovezii: "server", rezultat: null, doarDeProba: false, ingaduie: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--export") o.export = argv[++i];
    else if (argv[i] === "--nume") o.nume = argv[++i];
    else if (argv[i] === "--baza-de-lucru") o.bazaDeLucru = true;
    else if (argv[i] === "--dovada") o.dovada = argv[++i];
    else if (argv[i] === "--rezultat") o.rezultat = argv[++i];
    else if (argv[i] === "--doar-de-proba") o.doarDeProba = true;
    else if (argv[i] === "--numele-dovezii") o.numeleDovezii = argv[++i];
    else if (argv[i] === "--ingaduie-gol-necompletat") {
      const lista = (argv[++i] ?? "").split(",");
      if (lista.some((c) => !COLOANA_NUMITA.test(c))) throw new Error("Folosire: --ingaduie-gol-necompletat <tabel.coloană[,tabel.coloană…]> — îngăduința se dă pe coloane numite.");
      o.ingaduie.push(...lista);
    }
    else throw new Error(`Argument necunoscut: ${argv[i]}`);
  }
  if (!o.export || !o.nume || !o.rezultat || o.bazaDeLucru === Boolean(o.dovada)) throw new Error("Folosire: proba-de-restaurare.mjs --export <zip> --nume <nume> (--baza-de-lucru | --dovada <fișier>) --rezultat <fișier.json>");
  if (!/^[a-z0-9_]+$/.test(o.nume)) throw new Error("Numele repetiției: doar litere mici, cifre și „_”.");
  if (!/^[a-z ]{1,30}$/.test(o.numeleDovezii ?? "")) throw new Error("Numele dovezii: doar litere mici și spații.");
  return o;
}

// rulează o comandă din server/ și îi întoarce ieșirea; pentru Windows, npx trece prin interpretorul de comenzi
function ruleaza(comanda, args, mediu) {
  return new Promise((gata, pica) => {
    // pe Windows npx e un fișier de comenzi: trece prin interpretorul de comenzi, ca un singur rând (argumentele sunt fixe)
    const prinInterpretor = process.platform === "win32" && comanda === "npx";
    const copil = prinInterpretor ? spawn([comanda, ...args].join(" "), { cwd: SERVER, env: mediu, stdio: ["ignore", "pipe", "pipe"], shell: true }) : spawn(comanda, args, { cwd: SERVER, env: mediu, stdio: ["ignore", "pipe", "pipe"] });
    let iesire = "";
    copil.stdout.on("data", (d) => (iesire += d.toString("utf8")));
    copil.stderr.on("data", (d) => (iesire += d.toString("utf8")));
    copil.on("error", pica);
    copil.on("close", (cod) => gata({ cod, iesire }));
  });
}

const fara = (adresa) => {
  const url = new URL(adresa);
  const schema = url.searchParams.get("schema") || "public";
  url.searchParams.delete("schema");
  return { faraSchema: url.toString(), schema, baza: decodeURIComponent(url.pathname.replace(/^\//, "")) };
};

async function cuClient(adresa, lucru) {
  const client = new pg.Client({ connectionString: fara(adresa).faraSchema });
  await client.connect();
  try {
    return await lucru(client);
  } finally {
    await client.end();
  }
}

// Două scheme ale aceleiași baze, tabel cu tabel, pentru tabelele care diferă: câte rânduri sunt doar într-o parte,
// câte au alt conținut, în ce coloane, câte dintre diferențe sunt „gol” devenit „necompletat” și câte rânduri au
// fost scrise sau schimbate în baza de lucru după clipa exportului. Doar numărători și nume de coloane.
async function diferenteInDetaliu(client, schemaA, schemaB, tabel, dupa) {
  const afara = Object.keys(COLOANE_IN_AFARA_SUMEI[tabel] ?? {});
  const coloane = (await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2", [schemaA, tabel])).rows.map((r) => r.column_name);
  const cheie = (
    await client.query(
      `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
       WHERE i.indrelid = format('%I.%I', $1::text, $2::text)::regclass AND i.indisprimary ORDER BY array_position(i.indkey::int2[], a.attnum)`,
      [schemaA, tabel],
    )
  ).rows.map((r) => r.attname);
  if (cheie.length === 0) return { faraCheie: true };
  const rand = afara.length > 0 ? `(to_jsonb(t) - ARRAY[${afara.map((c) => `'${c}'`).join(", ")}]::text[])` : "to_jsonb(t)";
  const pk = `concat_ws(chr(30), ${cheie.map((c) => `t.${q(c)}::text`).join(", ")})`;
  const din = (schema) => `SELECT ${pk} AS pk, ${rand} AS j FROM ${q(schema)}.${q(tabel)} t`;
  // clipa ultimei scrieri a rândului din A, dacă tabelul o ține (jurnalul o ține în „moment”)
  const coloanaClipei = ["updatedAt", "createdAt", "moment"].find((c) => coloane.includes(c)) ?? null;
  const clipa = coloanaClipei ? `(a.j ->> '${coloanaClipei}')::timestamp` : null;
  const dupaExport = (conditie) => (clipa ? `count(*) FILTER (WHERE ${conditie} AND ${clipa} > $1::timestamp)::int` : "NULL::int");
  const total = (
    await client.query(
      `WITH a AS (${din(schemaA)}), b AS (${din(schemaB)})
       SELECT count(*) FILTER (WHERE b.pk IS NULL)::int AS doar_in_a, ${dupaExport("b.pk IS NULL")} AS doar_in_a_dupa,
              count(*) FILTER (WHERE a.pk IS NULL)::int AS doar_in_b,
              count(*) FILTER (WHERE a.pk IS NOT NULL AND b.pk IS NOT NULL AND a.j <> b.j)::int AS diferite, ${dupaExport("a.pk IS NOT NULL AND b.pk IS NOT NULL AND a.j <> b.j")} AS diferite_dupa
       FROM a FULL JOIN b USING (pk)`,
      clipa ? [dupa] : [],
    )
  ).rows[0];
  const peColoane = (
    await client.query(
      `WITH a AS (${din(schemaA)}), b AS (${din(schemaB)})
       SELECT e.key AS coloana, count(*)::int AS randuri,
              count(*) FILTER (WHERE e.value = '""'::jsonb AND (b.j -> e.key) = 'null'::jsonb)::int AS gol_necompletat,
              ${clipa ? `count(*) FILTER (WHERE ${clipa} > $1::timestamp)::int` : "NULL::int"} AS dupa_export
       FROM a JOIN b USING (pk), jsonb_each(a.j) e WHERE (b.j -> e.key) IS DISTINCT FROM e.value GROUP BY e.key ORDER BY e.key`,
      clipa ? [dupa] : [],
    )
  ).rows;
  return {
    clipaRandului: coloanaClipei,
    doarInA: total.doar_in_a,
    doarInADupaExport: total.doar_in_a_dupa,
    doarInB: total.doar_in_b,
    cuAltContinut: total.diferite,
    cuAltContinutDupaExport: total.diferite_dupa,
    coloane: peColoane.map((c) => ({ coloana: c.coloana, randuri: c.randuri, golNecompletat: c.gol_necompletat, schimbateDupaExport: c.dupa_export })),
  };
}

async function principal() {
  const o = argumente(process.argv.slice(2));
  const spune = (rand) => console.log(rand);
  const caleExport = path.resolve(o.export);
  if (!existsSync(caleExport)) throw new Error("Nu găsesc exportul.");

  const bazaDeTest = process.env.PROBA_BAZA_URL ?? dinEnv("DATABASE_URL_TEST");
  if (!bazaDeTest) throw new Error("Lipsește adresa bazei de test (DATABASE_URL_TEST în server/.env).");
  const schema = `test_mutare_${o.nume}`;
  const urlSchema = new URL(bazaDeTest);
  urlSchema.searchParams.set("schema", schema);
  const dateDir = path.join(SERVER, "data-test", `mutare-${o.nume}`);
  if (!/test/i.test(schema) || !/test/i.test(dateDir)) throw new Error("Refuz: schema și folderul repetiției trebuie să aibă „test” în nume.");

  const rezultat = { fel: "proba-de-restaurare", nume: o.nume, inceputaLa: new Date().toISOString(), sistemul: process.platform === "win32" ? "Windows" : process.platform, schema, pasi: {}, curatenie: {} };
  const scrieRezultatul = () => writeFileSync(path.resolve(o.rezultat), JSON.stringify(rezultat, null, 2));

  spune("1. Exportul");
  const e = citesteExportul(caleExport);
  rezultat.export = { tip: e.tip, format: e.format, versiuneaSoftului: e.versiuneaSoftului, facutLa: e.facutLa, areParole: e.areParole, tabele: Object.keys(e.numaratori).length, randuri: Object.values(e.numaratori).reduce((s, n) => s + n, 0), numaratori: e.numaratori, fisiere: e.fisiere.length, fisiereSpuse: e.fisiereSpuse, octetiFisiere: e.fisiere.reduce((s, f) => s + f.marime, 0) };
  spune(`   tip ${e.tip}, format ${e.format}, soft ${e.versiuneaSoftului}, făcut la ${e.facutLa}: ${rezultat.export.tabele} tabele, ${rezultat.export.randuri} rânduri, ${e.fisiere.length} fișiere.`);
  if (!e.complet) throw new Error("Refuz: nu e un export complet („Tip export: complet”).");
  if (o.doarDeProba && !e.deProba) throw new Error("Refuz: exportul nu e de probă (măcar o firmă nu poartă semnul de probă).");

  // dovada cu care se compară: a bazei de lucru (doar citire) sau una adusă de pe server
  let dovadaA;
  let numeA;
  let lucru = null;
  if (o.bazaDeLucru) {
    const adresa = process.env.MUTARE_BAZA_DE_LUCRU_URL ?? dinEnv("DATABASE_URL");
    if (!adresa) throw new Error("Lipsește adresa bazei de lucru (DATABASE_URL în server/.env).");
    const folder = process.env.MUTARE_DATE_DE_LUCRU ?? dinEnv("DATE_DIR") ?? path.join(SERVER, "data");
    lucru = { adresa, folder: path.resolve(SERVER, folder) };
    if (fara(adresa).baza !== fara(bazaDeTest).baza) throw new Error("Refuz: baza de lucru și baza de test nu sunt în aceeași bază de date — compararea în detaliu nu se poate face.");
    if (fara(adresa).schema === schema) throw new Error("Refuz: schema repetiției nu poate fi schema bazei de lucru.");
    spune("2. Dovada bazei de lucru și a folderului ei de date (doar citire)");
    const t0 = Date.now();
    dovadaA = await faDovada({ adresaBazei: adresa, folderDate: lucru.folder, export: caleExport });
    rezultat.pasi.dovadaBazeiDeLucruSecunde = Math.round((Date.now() - t0) / 1000);
    numeA = "baza de lucru";
  } else {
    spune(`2. Dovada dată (${o.numeleDovezii})`);
    dovadaA = JSON.parse(readFileSync(path.resolve(o.dovada), "utf8"));
    if (dovadaA.fel !== "dovada-mutare") throw new Error("Fișierul dat nu e o dovadă făcută de dovada.mjs.");
    numeA = o.numeleDovezii;
  }
  spune(`   ${Object.keys(dovadaA.baza.tabele).length} tabele, ${Object.values(dovadaA.baza.tabele).reduce((s, t) => s + t.randuri, 0)} rânduri, ${dovadaA.fisiere.fisiere} fișiere.`);

  // nu se atinge nimic din ce există: schema și folderul repetiției se fac acum și se șterg la sfârșit
  const exista = await cuClient(bazaDeTest, async (c) => (await c.query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [schema])).rowCount > 0);
  if (exista) throw new Error(`Refuz: schema ${schema} există deja (rămasă de la o rulare oprită?). Nu șterg ce nu am făcut acum.`);
  if (existsSync(dateDir)) throw new Error(`Refuz: folderul repetiției există deja (${path.basename(dateDir)}).`);

  // setările comenzilor pornite de aici vin doar din mediul comenzii; citirea lui .env e oprită
  const mediu = {
    ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(DATABASE_URL|DATABASE_URL_TEST|SHADOW_DATABASE_URL|PROBA_|MUTARE_|SESSION_SECRET|DATE_DIR|STARE_DIR|WEB_DIST|NODE_ENV|PORT|ADMIN_)/.test(k))),
    DOTENV_CONFIG_PATH: path.join(dateDir, "fara-env"),
    DATABASE_URL: urlSchema.toString(),
    SESSION_SECRET: randomBytes(32).toString("hex"),
    DATE_DIR: dateDir,
    TZ: "Europe/Bucharest",
  };

  let facute = false;
  let cod = 1;
  try {
    facute = true;
    mkdirSync(dateDir, { recursive: true });
    spune(`3. Schema repetiției (${schema}): migrările`);
    let t0 = Date.now();
    const migrari = await ruleaza("npx", ["prisma", "migrate", "deploy"], mediu);
    rezultat.pasi.migrariSecunde = Math.round((Date.now() - t0) / 1000);
    if (migrari.cod !== 0) throw new Error(`Migrările nu s-au aplicat (cod ${migrari.cod}):\n${migrari.iesire.split(/\r?\n/).slice(-15).join("\n")}`);

    spune("4. Restaurarea exportului (npm run restore)");
    t0 = Date.now();
    const restaurare = await ruleaza(process.execPath, ["--import", "tsx", "scripts/restore.ts", caleExport], mediu);
    rezultat.pasi.restaurareSecunde = Math.round((Date.now() - t0) / 1000);
    // restaurarea spune doar numele tabelelor și numărul de rânduri; avertizările ei se numără, nu se copiază
    rezultat.pasi.restaurareAvertizari = (restaurare.iesire.match(/AVERTIZARE:/g) ?? []).length;
    if (restaurare.cod !== 0) {
      rezultat.pasi.restaurareRefuzata = /Refuzat:/.test(restaurare.iesire);
      // din ce a spus restaurarea se iau doar felul erorii și numele de câmpuri și de reguli ale bazei — niciodată
      // rândurile ei întregi, care pot purta valori din date
      const semne = [...new Set(restaurare.iesire.match(/P\d{4}|Prisma\w+Error|Unique constraint failed on the fields: \([^)\n]{0,120}\)|Foreign key constraint[^\n]{0,100}|Argument `\w+`[^\n.]{0,80}|Invalid `[^`\n]{0,60}` invocation|ECONN\w+|ENOENT|EPERM|ENOSPC|heap out of memory/g) ?? [])];
      rezultat.pasi.restaurareEroare = { refuz: /Refuzat: ([^\n]{0,300})/.exec(restaurare.iesire)?.[1] ?? null, semne };
      throw new Error(`Restaurarea nu a reușit (cod ${restaurare.cod}). ${rezultat.pasi.restaurareEroare.refuz ? `Refuzat: ${rezultat.pasi.restaurareEroare.refuz}` : `Felul erorii: ${semne.join(" · ") || "necunoscut"}`}`);
    }
    spune(`   restaurat în ${rezultat.pasi.restaurareSecunde} secunde (${rezultat.pasi.restaurareAvertizari} avertizări).`);

    spune("5. Dovada schemei restaurate și a folderului ei de date");
    t0 = Date.now();
    const dovadaB = await faDovada({ adresaBazei: urlSchema.toString(), folderDate: dateDir });
    rezultat.pasi.dovadaRestaurataSecunde = Math.round((Date.now() - t0) / 1000);

    spune("6. Compararea");
    const numeB = o.bazaDeLucru ? "restaurat" : "restaurat la birou";
    const c = comparaDovezi(dovadaA, dovadaB, { numeA, numeB, ingaduieGolNecompletat: o.ingaduie });
    // codurile seriilor sunt valori din date: aici se spune doar câte sunt și câte nu se potrivesc
    const seriiDiferite = c.baze.contoare.filter((x) => x.a !== x.b).length;
    c.raport = c.raport.replace(/^Contoarele seriilor.*$/m, `Contoarele seriilor: ${c.baze.contoare.length} serii — ${seriiDiferite === 0 ? "ultimul număr dat e același la toate" : `ultimul număr dat DIFERĂ la ${seriiDiferite}`}.`);
    spune(c.raport.replace(/^/gm, "   "));
    rezultat.comparare = { lafel: c.lafel, trece: c.trece, doarGolNecompletat: c.doarGolNecompletat, golNecompletat: c.golNecompletat, ingaduite: o.ingaduie, raport: c.raport, tabeleCareDifera: c.baze.tabele, migrari: c.baze.migrari, contoareLaFel: c.baze.contoareLaFel, serii: c.baze.contoare.length, seriiDiferite, fisiere: c.fisiere };
    rezultat.sisteme = { [numeA]: dovadaA.baza.sistem, [numeB]: dovadaB.baza.sistem };
    rezultat.numite = { [numeA]: dovadaA.numite, [numeB]: dovadaB.numite };
    rezultat.nuTrec = { [numeA]: dovadaA.baza.nuTrec, motive: NU_TREC_PRIN_EXPORT, coloane: COLOANE_IN_AFARA_SUMEI };
    // pct. 53.1: rândurile de jurnal ale exporturilor, lăsate deoparte, și ce s-a scris în bază după export
    rezultat.lasateDeoparte = Object.fromEntries(Object.entries(dovadaA.baza.tabele).filter(([, t]) => t.lasateDeoparte).map(([tabel, t]) => [tabel, t.lasateDeoparte]));
    rezultat.dupaExport = dovadaA.baza.dupaExport ?? null;
    rezultat.propuneri = dovadaA.baza.propuneri;
    rezultat.fisiere = { [numeA]: { fisiere: dovadaA.fisiere.fisiere, octeti: dovadaA.fisiere.octeti, peFoldere: dovadaA.fisiere.peFoldere, deLucru: dovadaA.fisiereDeLucru }, [numeB]: { fisiere: dovadaB.fisiere.fisiere, octeti: dovadaB.fisiere.octeti, peFoldere: dovadaB.fisiere.peFoldere } };
    // numărătorile spuse de export față de cele restaurate
    rezultat.numaratoriFataDeExport = Object.entries(e.numaratori).filter(([tabel, n]) => (dovadaB.baza.tabele[tabel]?.randuri ?? null) !== n).map(([tabel, n]) => ({ tabel, inExport: n, restaurate: dovadaB.baza.tabele[tabel]?.randuri ?? null }));
    spune(`   numărătorile exportului față de cele restaurate: ${rezultat.numaratoriFataDeExport.length === 0 ? "aceleași, la toate tabelele" : `diferă la ${rezultat.numaratoriFataDeExport.map((x) => x.tabel).join(", ")}`}.`);

    if (o.bazaDeLucru && c.baze.tabele.length > 0) {
      spune("7. Tabelele care diferă, în detaliu (baza de lucru față de schema restaurată; doar numărători și nume de coloane)");
      // clipa exportului, în ora bazei (coloanele softului sunt „fără fus”, scrise în UTC)
      const dupa = /^\d{4}-\d{2}-\d{2}T/.test(e.facutLa) ? e.facutLa.replace(/Z$/, "") : "9999-12-31T00:00:00";
      rezultat.detalii = await cuBazaDoarCitire(lucru.adresa, async (client, schemaLucru) => {
        const detalii = {};
        for (const t of c.baze.tabele) {
          if (t.fel !== "difera") continue;
          const d = await diferenteInDetaliu(client, schemaLucru, schema, t.tabel, dupa);
          detalii[t.tabel] = d;
          if (d.faraCheie) {
            spune(`   ${t.tabel}: fără cheie primară — fără detaliu.`);
            continue;
          }
          spune(`   ${t.tabel}: doar în baza de lucru ${d.doarInA}${d.doarInADupaExport === null ? "" : ` (scrise după export: ${d.doarInADupaExport})`}; doar în cea restaurată ${d.doarInB}; cu alt conținut ${d.cuAltContinut}${d.cuAltContinutDupaExport === null ? "" : ` (schimbate după export: ${d.cuAltContinutDupaExport})`}.`);
          for (const col of d.coloane) spune(`      ${col.coloana}: ${col.randuri} rânduri${col.golNecompletat > 0 ? `, din care „gol” devenit „necompletat”: ${col.golNecompletat}` : ""}${col.schimbateDupaExport === null ? "" : `; pe rânduri schimbate după export: ${col.schimbateDupaExport}`}`);
        }
        return detalii;
      });
    }
    rezultat.rezultat = c.lafel ? "la fel" : c.trece ? "doar gol / necompletat — îngăduit pe coloanele numite" : c.doarGolNecompletat ? "doar gol / necompletat" : "diferă";
    cod = c.trece ? 0 : 3;
  } finally {
    // curățenia: doar ce s-a făcut aici
    if (facute) {
      await cuClient(bazaDeTest, (c) => c.query(`DROP SCHEMA IF EXISTS ${q(schema)} CASCADE`));
      rmSync(dateDir, { recursive: true, force: true });
      rezultat.curatenie.schemaMaiExista = await cuClient(bazaDeTest, async (c) => (await c.query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [schema])).rowCount > 0);
      rezultat.curatenie.folderulMaiExista = existsSync(dateDir);
      spune(`Curățenia: schema ${schema} — ${rezultat.curatenie.schemaMaiExista ? "ÎNCĂ EXISTĂ" : "ștearsă"}; folderul repetiției — ${rezultat.curatenie.folderulMaiExista ? "ÎNCĂ EXISTĂ" : "șters"}.`);
    }
    rezultat.incheiataLa = new Date().toISOString();
    scrieRezultatul();
  }
  return cod;
}

principal()
  .then((cod) => process.exit(cod))
  .catch((e) => {
    console.error(`Oprit: ${e.message}`);
    process.exit(1);
  });
