#!/usr/bin/env node
// Mutarea datelor (docs/FISA-SERVER.md, cap. 8; planul S36, punctele 1 și 2) — „DOVADA” unei baze și a unui folder
// de date: pentru fiecare tabel, numărul de rânduri și suma de control a conținutului; lista migrărilor aplicate;
// contoarele seriilor; lista fișierelor, cu mărimea și suma fiecăruia; fișierele numite în bază și negăsite pe
// disc. ACELAȘI script rulează la birou (Windows) și în containerul aplicației (Linux): două dovezi făcute pe
// aceleași date ies la fel, oricare ar fi sistemul.
//
// DOAR CITEȘTE: totul se întâmplă într-o singură tranzacție „doar citire”, pe o fotografie a bazei. În dovadă nu
// ajunge NICIUN CONȚINUT — doar numărători, sume de control și nume de tabele și de coloane (nici măcar numele
// fișierelor: și ele sunt trecute printr-o sumă).
//
// Cum ies sumele la fel pe Windows și pe Linux:
//   - le calculează PostgreSQL, nu scriptul: aceeași întrebare, pusă amânduror bazelor;
//   - un rând e trecut de bază într-o scriere fixă (to_jsonb: coloanele în ordine fixă, numerele cu toate zecimalele
//     coloanei, datele în scriere ISO), apoi în UTF-8, apoi rezumat cu md5;
//   - suma unui tabel e md5-ul sumelor rândurilor, puse în ordinea lor de octeți (COLLATE "C"): nu depinde nici de
//     ordonarea bazei (alta la birou decât pe server), nici de ordinea în care au fost scrise rândurile;
//   - sesiunea lucrează cu fusul UTC.
//
// Folosire, din server/ (adresa bazei: DATABASE_URL din mediul comenzii; folderul de date: DATE_DIR sau --date):
//   node scripts/mutare/dovada.mjs baza [--date <folder>] [--export <zip>] --iesire <fișier>
//   node scripts/mutare/dovada.mjs compara <dovada-A> <dovada-B> [--ingaduie-gol-necompletat <tabel.coloană[,…]>]
//   node scripts/mutare/dovada.mjs export <zip> [--doar-de-proba | --doar-reale]
// „baza” iese cu 5 dacă migrările bazei nu sunt cele ale versiunii și cu 6 dacă exportul dat nu mai e la zi.
// „compara” iese cu 0 dacă dovezile sunt la fel, cu 3 dacă diferă și cu 4 dacă singura diferență e „gol” devenit
// „necompletat” și îngăduința nu a fost dată pentru toate coloanele în care apare.
//
// Cu exportul dat (--export), dovada bazei ține seama de CLIPA EXPORTULUI — rândul „Data” din exportul însuși
// (FISA-SERVER, cap. 10, pct. 53.1 și 54.5):
//   - rândurile de jurnal ale exporturilor (jurnal_intrare, entitatea „Export”) scrise la sau după acea clipă sunt
//     LĂSATE DEOPARTE: softul scrie rândul de jurnal al unui export după ce exportul și-a citit datele, deci rândul
//     nu e niciodată în export. Nu intră în numărători și în sume, dar sunt numite și numărate;
//   - orice alt rând scris sau schimbat după acea clipă rămâne în sume (deci oprește mutarea) și e numărat aparte,
//     pe tabele („scrise după export”) — așa se vede, de pildă, cursul luat singur de soft.

import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AdmZip from "adm-zip";
import { parse as citesteCsv } from "csv-parse/sync";
import pg from "pg";

export const FORMAT_DOVADA = 1;
// semnul din numele firmelor de probă (același ca în scripts/proba/masoara-b.mjs; un test le ține la fel)
export const SEMN_FIRMA_DE_PROBA = "(firmă de probă)";
const MIGRARI = fileURLToPath(new URL("../../prisma/migrations/", import.meta.url));

// Tabelele care NU trec prin export, cu motivul fiecăruia: nu intră în sume, dar sunt numite în raport.
export const NU_TREC_PRIN_EXPORT = {
  session: "sesiunile de intrare nu se mută: după mutare fiecare intră din nou, cu parola lui",
  _prisma_migrations: "evidența migrărilor o scrie fiecare instalare pentru ea: se compară ca listă (numele și suma fiecărei migrări)",
};

// Coloanele lăsate în afara sumei, cu motivul: exportul nu le poartă.
export const COLOANE_IN_AFARA_SUMEI = {
  import_propunere: { randuri: "exportul nu poartă rândurile brute ale propunerilor de import (sunt mari; fișierele brute sunt pe disc); propunerea restaurată e marcată și nu se mai poate confirma" },
};

// Coloanele în care baza ține locul unui fișier din folderul de date.
export const FISIERE_NUMITE = [
  { tabel: "oferta_document", coloana: "fisier" },
  { tabel: "oferta_atasament", coloana: "fisier" },
  { tabel: "comanda_atasament", coloana: "fisier" },
  { tabel: "firma", coloana: "logo" },
  { tabel: "firma", coloana: "sablonBilka" },
];

// Rândurile lăsate deoparte când dovada primește exportul (pct. 53.1): condiția e scrisă pentru rândul „t”, iar $1 e
// clipa exportului. Coloanele softului sunt „fără fus”, scrise în UTC; sesiunea lucrează cu fusul UTC.
export const LASATE_DEOPARTE = {
  jurnal_intrare: {
    coloane: ["entitate", "moment"],
    conditie: `(t.entitate = 'Export' AND t.moment >= ($1::timestamptz AT TIME ZONE 'UTC'))`,
    ce: ["rând de jurnal al exporturilor (entitatea „Export”), scris", "rânduri de jurnal ale exporturilor (entitatea „Export”), scrise"],
    motiv: "softul scrie rândul de jurnal al unui export după ce exportul și-a citit datele: rândul nu e niciodată în export",
  },
};
// Coloanele în care softul își ține clipa scrierii unui rând: după ele se numără ce s-a scris după export.
export const CLIPELE_SCRIERII = ["createdAt", "updatedAt", "moment", "preluatLa", "statusLa", "generatLa"];
// Clipe pe care softul le scrie direct în SQL, cu ora bazei (now()), nu în UTC ca restul: la birou baza merge pe ora
// României, deci clipa e cu două-trei ore înaintea UTC și nu se poate compara cu clipa exportului (un număr de ofertă
// dat cu o oră ÎNAINTEA exportului ar arăta ca „scris după export”). Nu se întreabă după ele; nu se pierde nimic: un
// număr dat după export vine mereu cu oferta lui, care e prinsă după clipa ei și după numărători.
export const CLIPE_CU_ORA_BAZEI = {
  contor_serie: { coloane: ["updatedAt"], motiv: "softul scrie clipa contorului direct în SQL, cu ora bazei, nu în UTC; un număr dat după export vine mereu cu oferta lui, care e prinsă" },
};
// îngăduința „gol / necompletat” se dă pe coloane numite: tabel.coloană
export const COLOANA_NUMITA = /^[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/;
const ESTE_CLIPA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

const NUME_BUN = /^[A-Za-z0-9_]+$/;
const q = (nume) => {
  if (!NUME_BUN.test(nume)) throw new Error(`Nume neașteptat în bază: ${nume}`);
  return `"${nume}"`;
};
const scurt = (suma) => suma.slice(0, 16);
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const GOL = "d41d8cd98f00b204e9800998ecf8427e"; // md5 al șirului gol

// ---------------------------------------------------------------- baza

// O legătură „doar citire” la schema din adresă (parametrul „schema” e al lui Prisma), pe o fotografie a bazei.
export async function cuBazaDoarCitire(adresa, lucru) {
  const url = new URL(adresa);
  const schema = url.searchParams.get("schema") || "public";
  url.searchParams.delete("schema");
  if (!NUME_BUN.test(schema)) throw new Error("Numele schemei are semne neașteptate.");
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    await client.query("SET TIME ZONE 'UTC'");
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    if ((await client.query("SHOW transaction_read_only")).rows[0].transaction_read_only !== "on") throw new Error("Refuz: nu am putut porni tranzacția „doar citire”.");
    return await lucru(client, schema);
  } finally {
    await client.query("ROLLBACK").catch(() => {});
    await client.end();
  }
}

// rândul fără coloanele lăsate în afara sumei, în scrierea fixă a bazei
const rand = (afara) => (afara.length > 0 ? `(to_jsonb(t) - ARRAY[${afara.map((c) => `'${c.replace(/'/g, "''")}'`).join(", ")}]::text[])` : "to_jsonb(t)");
// „gol” și „necompletat” socotite la fel: orice text gol e trecut drept lipsă
const INGADUITOR = `(SELECT coalesce(jsonb_object_agg(e.key, CASE WHEN e.value = '""'::jsonb THEN 'null'::jsonb ELSE e.value END), '{}'::jsonb) FROM jsonb_each(r.j) e)`;
const md5 = (expresie) => `md5(convert_to(${expresie}, 'UTF8'))`;
const adunate = (expresie) => `md5(coalesce(string_agg(${expresie}, '' ORDER BY ${expresie} COLLATE "C"), ''))`;

async function dovadaTabelului(client, schema, tabel, { cuRanduri, clipaExportului = null }) {
  const afara = Object.keys(COLOANE_IN_AFARA_SUMEI[tabel] ?? {});
  const tinta = `${q(schema)}.${q(tabel)}`;
  const coloane = (await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position", [schema, tabel])).rows.map((r) => r.column_name);
  // cu clipa exportului dată: rândurile lăsate deoparte (pct. 53.1) nu intră în nicio numărătoare și în nicio sumă
  const regula = clipaExportului && LASATE_DEOPARTE[tabel]?.coloane.every((c) => coloane.includes(c)) ? LASATE_DEOPARTE[tabel] : null;
  const pastrate = regula ? ` WHERE NOT ${regula.conditie}` : "";
  const valori = regula ? [clipaExportului] : [];
  const cheie = (
    await client.query(
      `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
       WHERE i.indrelid = format('%I.%I', $1::text, $2::text)::regclass AND i.indisprimary ORDER BY array_position(i.indkey::int2[], a.attnum)`,
      [schema, tabel],
    )
  ).rows.map((r) => r.attname);
  // cheia rândului: valorile cheii primare; un tabel fără cheie primară își folosește rândul întreg
  const pk = cheie.length > 0 ? `concat_ws(chr(30), ${cheie.map((c) => `t.${q(c)}::text`).join(", ")})` : `${rand(afara)}::text`;
  const baza = `SELECT ${pk} AS pk, ${rand(afara)} AS j FROM ${tinta} t${pastrate}`;

  const total = (
    await client.query(
      `WITH r AS (${baza}), h AS (SELECT ${md5("r.j::text")} AS strict, ${md5(`${INGADUITOR}::text`)} AS ingaduitor FROM r)
       SELECT count(*)::int AS n, ${adunate("strict")} AS suma, ${adunate("ingaduitor")} AS suma_i FROM h`,
      valori,
    )
  ).rows[0];

  const valoare = "pk || chr(31) || e.value::text";
  const valoareIngaduitoare = `pk || chr(31) || (CASE WHEN e.value = '""'::jsonb THEN 'null' ELSE e.value::text END)`;
  const peColoane = (
    await client.query(`WITH r AS (${baza}) SELECT e.key AS coloana, ${adunate(md5(valoare))} AS suma, ${adunate(md5(valoareIngaduitoare))} AS suma_i FROM r, jsonb_each(r.j) e GROUP BY e.key`, valori)
  ).rows;
  const sumeColoane = {};
  for (const c of coloane) if (!afara.includes(c)) sumeColoane[c] = [GOL, GOL];
  for (const c of peColoane) sumeColoane[c.coloana] = [c.suma, c.suma_i];

  const dovada = { randuri: total.n, suma: total.suma, sumaIngaduitoare: total.suma_i, coloane: sumeColoane, faraCheie: cheie.length === 0 };
  if (afara.length > 0) dovada.inAfaraSumei = COLOANE_IN_AFARA_SUMEI[tabel];
  if (regula) dovada.lasateDeoparte = { randuri: (await client.query(`SELECT count(*)::int AS n FROM ${tinta} t WHERE ${regula.conditie}`, valori)).rows[0].n, deLa: clipaExportului, motiv: regula.motiv };
  if (clipaExportului) {
    // câte dintre rândurile din sumă au fost scrise sau schimbate la sau după clipa exportului (după coloanele în
    // care softul își ține clipa scrierii)
    const deTimp = (await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND data_type = 'timestamp without time zone'", [schema, tabel])).rows.map((r) => r.column_name);
    const cuOraBazei = CLIPE_CU_ORA_BAZEI[tabel]?.coloane ?? [];
    const clipe = CLIPELE_SCRIERII.filter((c) => deTimp.includes(c) && !cuOraBazei.includes(c));
    dovada.scriseDupaExport = clipe.length === 0 ? 0 : (await client.query(`SELECT count(*)::int AS n FROM ${tinta} t WHERE (${clipe.map((c) => `t.${q(c)} >= ($1::timestamptz AT TIME ZONE 'UTC')`).join(" OR ")})${regula ? ` AND NOT ${regula.conditie}` : ""}`, [clipaExportului])).rows[0].n;
  }
  if (cuRanduri) {
    // pentru fiecare rând: suma cheii lui și suma conținutului (strictă și îngăduitoare) — ca la o nepotrivire să
    // se poată spune câte rânduri diferă, fără niciun conținut
    const randuri = (await client.query(`WITH r AS (${baza}) SELECT ${md5("r.pk")} AS k, ${md5("r.j::text")} AS s, ${md5(`${INGADUITOR}::text`)} AS i FROM r`, valori)).rows;
    dovada.peRand = Object.fromEntries(randuri.map((r) => [scurt(r.k), scurt(r.s) + scurt(r.i)]));
  }
  return dovada;
}

// Suma ținută de bază pentru o migrare e a fișierului așa cum era pe disc când a fost aplicată. Pe Windows un
// fișier poate ajunge cu alt sfârșit de rând decât pe Linux, fără ca migrarea să fie alta. De aceea fiecare migrare
// aplicată e așezată lângă fișierul ei din versiunea de pe această mașină: „lf” (suma fișierului cu sfârșit de rând
// de Linux), „crlf” (aceeași migrare, cu sfârșit de rând de Windows), „alta” (alt conținut) sau „fara-fisier”.
export function felulMigrarii(nume, suma, folderMigrari = MIGRARI) {
  const fisier = path.join(folderMigrari, nume, "migration.sql");
  if (!existsSync(fisier)) return "fara-fisier";
  const lf = readFileSync(fisier, "utf8").replace(/\r\n/g, "\n");
  if (sha256(lf) === suma) return "lf";
  if (sha256(lf.replace(/\n/g, "\r\n")) === suma) return "crlf";
  return "alta";
}

// migrările versiunii de pe această mașină (numele folderelor), în ordine
export function migrarileVersiunii(folderMigrari = MIGRARI) {
  if (!existsSync(folderMigrari)) return [];
  return readdirSync(folderMigrari, { withFileTypes: true })
    .filter((i) => i.isDirectory() && existsSync(path.join(folderMigrari, i.name, "migration.sql")))
    .map((i) => i.name)
    .sort();
}

export async function dovadaBazei(client, schema, { cuRanduri = true, folderMigrari = MIGRARI, clipaExportului = null } = {}) {
  if (clipaExportului !== null && !ESTE_CLIPA.test(clipaExportului)) throw new Error("Clipa exportului nu e scrisă cum o scrie exportul (ISO, în UTC).");
  const are = async (tabel) => (await client.query("SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2", [schema, tabel])).rowCount > 0;
  const proprietati = (await client.query("SELECT to_jsonb(d) AS d FROM pg_database d WHERE datname = current_database()")).rows[0].d;
  const sistem = {
    versiuneaBazei: (await client.query("SHOW server_version")).rows[0].server_version,
    codarea: (await client.query("SHOW server_encoding")).rows[0].server_encoding,
    ordonarea: proprietati.datlocprovider === "i" ? `icu: ${proprietati.datlocale ?? proprietati.daticulocale}` : `${proprietati.datlocprovider === "c" ? "libc" : proprietati.datlocprovider}: ${proprietati.datcollate}`,
  };

  // lista tabelelor e citită din bază, nu scrisă aici: nimic nu trece sub tăcere
  const toate = (await client.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE' ORDER BY table_name COLLATE "C"`, [schema])).rows.map((r) => r.table_name);
  const tabele = {};
  const nuTrec = {};
  for (const tabel of toate) {
    if (tabel in NU_TREC_PRIN_EXPORT) nuTrec[tabel] = { randuri: (await client.query(`SELECT count(*)::int AS n FROM ${q(schema)}.${q(tabel)}`)).rows[0].n, motiv: NU_TREC_PRIN_EXPORT[tabel] };
    else tabele[tabel] = await dovadaTabelului(client, schema, tabel, { cuRanduri, clipaExportului });
  }
  // ce s-a scris în bază după export, pe tabele (doar cele cu măcar un rând); numărătorile pe tabel se mută aici
  let dupaExport = null;
  if (clipaExportului) {
    dupaExport = { deLa: clipaExportului, tabele: {} };
    for (const [tabel, t] of Object.entries(tabele)) {
      if (t.scriseDupaExport > 0) dupaExport.tabele[tabel] = t.scriseDupaExport;
      delete t.scriseDupaExport;
    }
  }

  const migrari = (await are("_prisma_migrations"))
    ? (await client.query(`SELECT migration_name AS nume, checksum AS suma FROM ${q(schema)}."_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name COLLATE "C"`)).rows
    : [];
  for (const m of migrari) m.fel = felulMigrarii(m.nume, m.suma, folderMigrari);
  const contoare = (await are("contor_serie")) ? (await client.query(`SELECT serie, "ultimulNumar"::int AS ultimul FROM ${q(schema)}.contor_serie ORDER BY serie COLLATE "C"`)).rows : [];
  // propunerile de import, pe stări: cele neconfirmate nu mai pot fi confirmate după mutare (decizia 50 d)
  const propuneri = (await are("import_propunere")) ? Object.fromEntries((await client.query(`SELECT status::text AS stare, count(*)::int AS n FROM ${q(schema)}.import_propunere GROUP BY status ORDER BY 1`)).rows.map((r) => [r.stare, r.n])) : {};

  return { sistem, tabele, nuTrec, migrari, migrarileVersiunii: migrarileVersiunii(folderMigrari), contoare, propuneri, ...(dupaExport ? { dupaExport } : {}) };
}

// locurile fișierelor numite în bază (rămân în memoria scriptului; în dovadă ajung doar numărători)
export async function locurileNumite(client, schema) {
  const locuri = [];
  for (const { tabel, coloana } of FISIERE_NUMITE) {
    const exista = (await client.query("SELECT 1 FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3", [schema, tabel, coloana])).rowCount > 0;
    if (!exista) continue;
    for (const r of (await client.query(`SELECT ${q(coloana)} AS loc FROM ${q(schema)}.${q(tabel)} WHERE ${q(coloana)} IS NOT NULL AND ${q(coloana)} <> ''`)).rows) locuri.push({ unde: `${tabel}.${coloana}`, loc: r.loc });
  }
  return locuri;
}

// ---------------------------------------------------------------- fișierele

const sumaFisierului = (cale) =>
  new Promise((gata, pica) => {
    const h = createHash("sha256");
    createReadStream(cale)
      .on("data", (b) => h.update(b))
      .on("error", pica)
      .on("end", () => gata(h.digest("hex")));
  });

// toate fișierele unui folder de date: calea (cu „/”, oricare ar fi sistemul), mărimea, suma
export async function fisiereleFolderului(folder) {
  const lista = [];
  const mergi = async (curent, relativ) => {
    let intrari;
    try {
      intrari = await fs.readdir(curent, { withFileTypes: true });
    } catch (e) {
      if (e.code === "ENOENT") return;
      throw e;
    }
    for (const i of intrari) {
      const cale = path.join(curent, i.name);
      const rel = relativ ? `${relativ}/${i.name}` : i.name;
      if (i.isDirectory()) await mergi(cale, rel);
      else if (i.isFile()) lista.push({ cale: rel, marime: (await fs.stat(cale)).size, suma: await sumaFisierului(cale) });
    }
  };
  await mergi(folder, "");
  return lista.sort((a, b) => (a.cale < b.cale ? -1 : a.cale > b.cale ? 1 : 0));
}

// fișierele de lucru (un export în curs, de pildă) nu fac parte din date: exportul le sare, la orice adâncime
export const eDeLucru = (cale) => cale.split("/").some((bucata) => bucata.startsWith("_temp"));

// Ce spune un export despre el însuși și ce fișiere poartă. Nu despachetează nimic pe disc.
export function citesteExportul(caleZip) {
  const zip = new AdmZip(caleZip);
  const readme = zip.getEntry("README.md");
  if (!readme) throw new Error("Fișierul nu e un export „Descarcă tot” (lipsește README.md).");
  const text = readme.getData().toString("utf8");
  const tip = /^Tip export:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? "";
  const numaratori = {};
  let fisiereSpuse = null;
  for (const m of text.matchAll(/^- ([A-Za-z0-9_]+|fișiere): (\d+)$/gm)) {
    if (m[1] === "fișiere") fisiereSpuse = Number(m[2]);
    else numaratori[m[1]] = Number(m[2]);
  }
  const fisiere = [];
  for (const intrare of zip.getEntries()) {
    if (intrare.isDirectory || !intrare.entryName.startsWith("fisiere/")) continue;
    const date = intrare.getData();
    fisiere.push({ cale: intrare.entryName.slice("fisiere/".length), marime: date.length, suma: createHash("sha256").update(date).digest("hex") });
  }
  fisiere.sort((a, b) => (a.cale < b.cale ? -1 : a.cale > b.cale ? 1 : 0));
  // câte firme poartă exportul și câte dintre ele sunt de probă (numele lor nu ies din script)
  let firme = null;
  let firmeDeProba = null;
  const csvFirme = zip.getEntry("date/firma.csv");
  if (csvFirme) {
    // fișierele exportului sunt scrise de soft cu „;” între coloane și cu semnul de început UTF-8 (exportDate.ts)
    const randuri = citesteCsv(csvFirme.getData(), { bom: true, delimiter: ";", columns: true, skip_empty_lines: true, relax_column_count: true });
    firme = randuri.length;
    firmeDeProba = randuri.filter((r) => typeof r.denumire === "string" && r.denumire.includes(SEMN_FIRMA_DE_PROBA)).length;
  }
  return {
    firme,
    firmeDeProba,
    deProba: firme !== null && firme > 0 && firme === firmeDeProba,
    complet: tip === "complet",
    // un export de firmă poartă în acest rând numele firmei: în afara scriptului ajunge doar felul
    tip: tip === "complet" ? "complet" : tip.startsWith("firm") ? "firmă" : "necunoscut",
    format: Number(/^Format export:\s*(\d+)/m.exec(text)?.[1] ?? "0"),
    versiuneaSoftului: /^Versiune soft:\s*(\S+)/m.exec(text)?.[1] ?? "?",
    facutLa: /^Data:\s*(\S+)/m.exec(text)?.[1] ?? "?",
    areParole: zip.getEntry("_sistem/parole.csv") !== null,
    numaratori,
    fisiereSpuse,
    fisiere,
  };
}

const folderulDeSus = (cale) => (cale.includes("/") ? cale.slice(0, cale.indexOf("/")) : "(în rădăcină)");

// din lista fișierelor, ce intră în dovadă: numărători, suma listei și, pe fișier, suma căii + suma conținutului
export function rezumaFisierele(lista) {
  const peFoldere = {};
  const intrari = {};
  let octeti = 0;
  for (const f of lista) {
    octeti += f.marime;
    const sus = folderulDeSus(f.cale);
    peFoldere[sus] ??= { fisiere: 0, octeti: 0 };
    peFoldere[sus].fisiere += 1;
    peFoldere[sus].octeti += f.marime;
    intrari[sha256(f.cale).slice(0, 24)] = `${f.suma.slice(0, 32)}:${f.marime}`;
  }
  const sumaListei = sha256(
    Object.entries(intrari)
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join("\n"),
  );
  return { fisiere: lista.length, octeti, sumaListei, peFoldere, intrari };
}

// două liste de fișiere, față în față: ce e doar într-una, ce e doar în cealaltă, ce diferă (numărători, pe foldere)
export function comparaFisierele(a, b) {
  const doarInA = Object.keys(a.intrari).filter((k) => !(k in b.intrari)).length;
  const doarInB = Object.keys(b.intrari).filter((k) => !(k in a.intrari)).length;
  const diferite = Object.keys(a.intrari).filter((k) => k in b.intrari && a.intrari[k] !== b.intrari[k]).length;
  return { lafel: doarInA === 0 && doarInB === 0 && diferite === 0, doarInA, doarInB, diferite };
}

// fiecare fișier numit în bază se găsește pe disc? Locul e căutat cum îl caută softul (BUG-41): desfăcut după „\”
// și după „/”. Se numără și fișierele de pe disc pe care nu le numește niciun rând.
export function verificaNumite(locuri, listaFisierelor) {
  const peDisc = new Set(listaFisierelor.map((f) => f.cale));
  const numite = new Set();
  const peColoane = {};
  for (const { unde, loc } of locuri) {
    const p = (peColoane[unde] ??= { numite: 0, gasite: 0, negasite: 0, scriseCaPeWindows: 0, scriseCaPeLinux: 0, inAfaraFolderului: 0 });
    p.numite += 1;
    if (loc.includes("\\")) p.scriseCaPeWindows += 1;
    else if (loc.includes("/")) p.scriseCaPeLinux += 1;
    const bucati = loc.split(/[\\/]+/);
    if (bucati[0] === "" || /^[a-zA-Z]:/.test(loc) || bucati.some((b) => b === "" || b === "." || b === "..")) {
      p.inAfaraFolderului += 1;
      p.negasite += 1;
      continue;
    }
    const cale = bucati.join("/");
    numite.add(cale);
    if (peDisc.has(cale)) p.gasite += 1;
    else p.negasite += 1;
  }
  const nenumite = {};
  for (const f of listaFisierelor) {
    if (numite.has(f.cale) || eDeLucru(f.cale)) continue;
    const sus = folderulDeSus(f.cale);
    nenumite[sus] ??= { fisiere: 0, octeti: 0 };
    nenumite[sus].fisiere += 1;
    nenumite[sus].octeti += f.marime;
  }
  return { peColoane, negasite: Object.values(peColoane).reduce((s, p) => s + p.negasite, 0), nenumitePeFoldere: nenumite };
}

// ---------------------------------------------------------------- dovada întreagă

export async function faDovada({ adresaBazei, folderDate, export: caleExport = null, cuRanduri = true, folderMigrari = MIGRARI }) {
  // exportul se citește întâi: clipa lui hotărăște ce rânduri de jurnal sunt lăsate deoparte (pct. 53.1); un export
  // care nu-și spune clipa nu lasă nimic deoparte
  const e = caleExport ? citesteExportul(caleExport) : null;
  const clipaExportului = e && ESTE_CLIPA.test(e.facutLa) ? e.facutLa : null;
  const { baza, locuri } = await cuBazaDoarCitire(adresaBazei, async (client, schema) => ({ baza: await dovadaBazei(client, schema, { cuRanduri, folderMigrari, clipaExportului }), locuri: await locurileNumite(client, schema) }));
  const lista = await fisiereleFolderului(folderDate);
  const dovada = {
    fel: "dovada-mutare",
    format: FORMAT_DOVADA,
    facutaLa: new Date().toISOString(),
    sistemul: process.platform === "win32" ? "Windows" : process.platform === "linux" ? "Linux" : process.platform,
    baza,
    fisiere: rezumaFisierele(lista.filter((f) => !eDeLucru(f.cale))),
    fisiereDeLucru: rezumaFisierele(lista.filter((f) => eDeLucru(f.cale))),
    numite: verificaNumite(locuri, lista),
  };
  delete dovada.fisiereDeLucru.intrari;
  if (e) {
    dovada.export = { complet: e.complet, tip: e.tip, deProba: e.deProba, firme: e.firme, format: e.format, versiuneaSoftului: e.versiuneaSoftului, facutLa: e.facutLa, areParole: e.areParole, numaratori: e.numaratori, fisiereSpuse: e.fisiereSpuse, fisiere: rezumaFisierele(e.fisiere) };
  }
  return dovada;
}

// ---------------------------------------------------------------- compararea a două dovezi

// Două dovezi ale bazei, față în față. „gol / necompletat”: un text gol dintr-o coloană care poate rămâne
// necompletată se întoarce din export ca necompletat; pentru soft e același lucru, pentru suma strictă nu. Dacă
// suma îngăduitoare iese egală, singura diferență a tabelului e aceasta — și se spune limpede în ce coloane.
export function comparaBazele(a, b) {
  const tabele = [];
  const toate = [...new Set([...Object.keys(a.tabele), ...Object.keys(b.tabele)])].sort();
  for (const tabel of toate) {
    const ta = a.tabele[tabel];
    const tb = b.tabele[tabel];
    if (!ta || !tb) {
      tabele.push({ tabel, fel: "lipseste", lipsesteDin: ta ? "B" : "A", randuriA: ta?.randuri ?? null, randuriB: tb?.randuri ?? null });
      continue;
    }
    if (ta.randuri === tb.randuri && ta.suma === tb.suma) continue;
    const coloane = [...new Set([...Object.keys(ta.coloane), ...Object.keys(tb.coloane)])].sort();
    const coloaneDiferite = coloane.filter((c) => !ta.coloane[c] || !tb.coloane[c] || ta.coloane[c][0] !== tb.coloane[c][0]);
    const coloaneDoarGol = coloaneDiferite.filter((c) => ta.coloane[c] && tb.coloane[c] && ta.coloane[c][1] === tb.coloane[c][1]);
    const coloaneLipsa = coloane.filter((c) => !ta.coloane[c] || !tb.coloane[c]);
    const d = { tabel, fel: "difera", randuriA: ta.randuri, randuriB: tb.randuri, coloane: coloaneDiferite, coloaneDoarGol, coloaneLipsa, doarGolNecompletat: ta.randuri === tb.randuri && ta.sumaIngaduitoare === tb.sumaIngaduitoare };
    if (ta.peRand && tb.peRand) {
      const ka = Object.keys(ta.peRand);
      d.doarInA = ka.filter((k) => !(k in tb.peRand)).length;
      d.doarInB = Object.keys(tb.peRand).filter((k) => !(k in ta.peRand)).length;
      d.randuriDiferite = ka.filter((k) => k in tb.peRand && ta.peRand[k] !== tb.peRand[k]).length;
      d.randuriDiferiteDoarGol = ka.filter((k) => k in tb.peRand && ta.peRand[k] !== tb.peRand[k] && ta.peRand[k].slice(16) === tb.peRand[k].slice(16)).length;
    }
    tabele.push(d);
  }

  const nume = (m) => m.map((x) => x.nume);
  const migrari = {
    aceleasiNume: JSON.stringify(nume(a.migrari)) === JSON.stringify(nume(b.migrari)),
    doarInA: nume(a.migrari).filter((n) => !nume(b.migrari).includes(n)),
    doarInB: nume(b.migrari).filter((n) => !nume(a.migrari).includes(n)),
    cuAltaSuma: a.migrari.filter((m) => b.migrari.some((x) => x.nume === m.nume && x.suma !== m.suma)).map((m) => m.nume),
  };
  // o sumă diferită sub același nume trece doar dacă, la amândouă capetele, e aceeași migrare a versiunii, scrisă
  // cu alt sfârșit de rând („lf” / „crlf”); altfel e altă migrare
  const eAVersiunii = (m) => m && (m.fel === "lf" || m.fel === "crlf");
  migrari.doarSfarsitDeRand = migrari.cuAltaSuma.filter((n) => eAVersiunii(a.migrari.find((m) => m.nume === n)) && eAVersiunii(b.migrari.find((m) => m.nume === n)));
  migrari.lafel = migrari.aceleasiNume && migrari.cuAltaSuma.length === migrari.doarSfarsitDeRand.length;

  const serii = [...new Set([...a.contoare.map((c) => c.serie), ...b.contoare.map((c) => c.serie)])].sort();
  const contoare = serii.map((serie) => ({ serie, a: a.contoare.find((c) => c.serie === serie)?.ultimul ?? null, b: b.contoare.find((c) => c.serie === serie)?.ultimul ?? null }));

  const doarGol = tabele.length > 0 && tabele.every((t) => t.fel === "difera" && t.doarGolNecompletat);
  return {
    lafel: tabele.length === 0 && migrari.lafel && contoare.every((c) => c.a === c.b),
    doarGolNecompletat: doarGol && migrari.lafel && contoare.every((c) => c.a === c.b),
    tabeleComparate: toate.length,
    tabele,
    migrari,
    contoare,
    contoareLaFel: contoare.every((c) => c.a === c.b),
  };
}

const cate = (n, unul, multe) => (n === 1 ? `1 ${unul}` : n % 100 >= 1 && n % 100 <= 19 ? `${n} ${multe}` : `${n} de ${multe}`);

// ce spune o dovadă despre rândurile lăsate deoparte și despre ce s-a scris după export (pct. 53.1): rânduri de text
export function spuneLasateDeoparte(baza, unde) {
  const randuri = [];
  for (const [tabel, t] of Object.entries(baza.tabele)) {
    if (!t.lasateDeoparte) continue;
    const ce = LASATE_DEOPARTE[tabel]?.ce ?? ["rând, scris", "rânduri, scrise"];
    randuri.push(`${tabel}${unde ? `: lăsate deoparte ${unde}` : " —"} ${t.lasateDeoparte.randuri === 1 ? `1 ${ce[0]}` : `${t.lasateDeoparte.randuri} ${ce[1]}`} la sau după clipa exportului (${t.lasateDeoparte.deLa})`);
  }
  return randuri;
}
export const spuneScriseDupaExport = (baza) => (baza.dupaExport ? Object.entries(baza.dupaExport.tabele).map(([t, n]) => `${t}: ${n}`).join("; ") || "nimic" : null);

// Mutarea: dovada de la birou (cu exportul ei) față de dovada serverului de după restaurare. Trece doar dacă
// tabelele, migrările, contoarele și fișierele sunt întocmai la fel — sau dacă singura diferență e „gol /
// necompletat” și îngăduința a fost dată anume pentru FIECARE coloană în care apare (pct. 53.3: listă de
// „tabel.coloană”, nu „da” general). Orice altceva oprește mutarea.
export function comparaDovezi(a, b, { numeA = "A", numeB = "B", ingaduieGolNecompletat = [] } = {}) {
  if (!Array.isArray(ingaduieGolNecompletat) || ingaduieGolNecompletat.some((c) => typeof c !== "string" || !COLOANA_NUMITA.test(c))) throw new Error("Îngăduința „gol / necompletat” se dă ca listă de coloane numite: tabel.coloană.");
  const baze = comparaBazele(a.baza, b.baza);
  // fișierele: cele din export (dacă dovada A poartă unul) față de folderul de date al lui B; altfel folder cu folder
  const dinExport = Boolean(a.export);
  const fisiere = comparaFisierele(dinExport ? a.export.fisiere : a.fisiere, b.fisiere);
  const randuri = [];
  const spune = (r) => randuri.push(r);

  spune(`Baza: ${cate(baze.tabeleComparate, "tabel comparat", "tabele comparate")} (${numeA}: ${a.baza.sistem.versiuneaBazei}, ${a.baza.sistem.ordonarea}; ${numeB}: ${b.baza.sistem.versiuneaBazei}, ${b.baza.sistem.ordonarea}).`);
  if (a.baza.sistem.versiuneaBazei.split(".")[0] !== b.baza.sistem.versiuneaBazei.split(".")[0]) spune(`ATENȚIE: versiunea mare a bazei diferă (${a.baza.sistem.versiuneaBazei} / ${b.baza.sistem.versiuneaBazei}).`);
  if (baze.tabele.length === 0) spune("   toate tabelele: același număr de rânduri și aceeași sumă de control.");
  for (const t of baze.tabele) {
    if (t.fel === "lipseste") {
      spune(`   ${t.tabel}: lipsește din ${t.lipsesteDin === "A" ? numeA : numeB}.`);
      continue;
    }
    spune(`   ${t.tabel}: ${numeA} ${t.randuriA} rânduri, ${numeB} ${t.randuriB} rânduri — suma diferă.`);
    if (t.randuriDiferite !== undefined) spune(`      rânduri doar la ${numeA}: ${t.doarInA}; doar la ${numeB}: ${t.doarInB}; cu alt conținut: ${t.randuriDiferite}${t.randuriDiferite > 0 ? ` (din care doar „gol / necompletat”: ${t.randuriDiferiteDoarGol})` : ""}.`);
    if (t.coloane.length > 0) spune(`      coloanele care diferă: ${t.coloane.join(", ")}.`);
    if (t.coloaneLipsa.length > 0) spune(`      coloane care există doar într-o parte: ${t.coloaneLipsa.join(", ")}.`);
    if (t.doarGolNecompletat) spune(`      singura diferență e „gol” / „necompletat”, în ${cate(t.coloaneDoarGol.length, "coloană", "coloane")}: ${t.coloaneDoarGol.join(", ")}.`);
  }

  spune(`Migrările: ${numeA} ${a.baza.migrari.length}, ${numeB} ${b.baza.migrari.length} — ${baze.migrari.lafel ? "aceleași" : "DIFERĂ"}.`);
  if (baze.migrari.doarInA.length > 0) spune(`   doar la ${numeA}: ${baze.migrari.doarInA.join(", ")}`);
  if (baze.migrari.doarInB.length > 0) spune(`   doar la ${numeB}: ${baze.migrari.doarInB.join(", ")}`);
  const alteMigrari = baze.migrari.cuAltaSuma.filter((n) => !baze.migrari.doarSfarsitDeRand.includes(n));
  if (alteMigrari.length > 0) spune(`   cu altă sumă de control (alt conținut): ${alteMigrari.join(", ")}`);
  if (baze.migrari.doarSfarsitDeRand.length > 0) spune(`   cu altă sumă doar din sfârșitul de rând (aceeași migrare, aplicată din fișier cu sfârșit de rând de Windows): ${baze.migrari.doarSfarsitDeRand.length}`);

  // numele seriilor și numerele lor sunt valori din date: aici se spune doar câte sunt și câte nu se potrivesc (pct. 59.2)
  const seriiDiferite = baze.contoare.filter((c) => c.a !== c.b).length;
  spune(`Contoarele seriilor: ${baze.contoare.length} serii — ${seriiDiferite === 0 ? "ultimul număr dat e același la toate" : `ultimul număr dat DIFERĂ la ${seriiDiferite} (care anume: în cele două dovezi)`}.`);

  const nuTrec = [...new Set([...Object.keys(a.baza.nuTrec), ...Object.keys(b.baza.nuTrec)])].sort();
  spune("Ce nu trece prin export:");
  for (const t of nuTrec) spune(`   ${t}: ${numeA} ${a.baza.nuTrec[t]?.randuri ?? "—"} rânduri, ${numeB} ${b.baza.nuTrec[t]?.randuri ?? "—"} — ${NU_TREC_PRIN_EXPORT[t]}.`);
  for (const [tabel, coloane] of Object.entries(COLOANE_IN_AFARA_SUMEI)) for (const [coloana, motiv] of Object.entries(coloane)) spune(`   coloana ${tabel}.${coloana} (${a.baza.tabele[tabel]?.randuri ?? 0} rânduri la ${numeA}): ${motiv}.`);
  // rândurile de jurnal ale exporturilor, lăsate deoparte (pct. 53.1): numite și numărate, la fiecare parte care le are
  for (const [parte, d] of [
    [numeA, a],
    [numeB, b],
  ]) {
    for (const rand of spuneLasateDeoparte(d.baza, `la ${parte}`)) spune(`   ${rand} — nu intră în numărători și în sume.`);
    const scrise = spuneScriseDupaExport(d.baza);
    if (scrise !== null) spune(`Scrise sau schimbate la ${parte} după clipa exportului: ${scrise}.`);
  }

  const sursa = dinExport ? `exportul (${a.export.fisiere.fisiere} fișiere, ${a.export.fisiere.octeti} octeți)` : `${numeA} (${a.fisiere.fisiere} fișiere, ${a.fisiere.octeti} octeți)`;
  spune(`Fișierele: ${sursa} față de ${numeB} (${b.fisiere.fisiere} fișiere, ${b.fisiere.octeti} octeți) — ${fisiere.lafel ? "aceleași, cu aceleași sume" : "DIFERĂ"}.`);
  if (!fisiere.lafel) spune(`   doar în ${dinExport ? "export" : numeA}: ${fisiere.doarInA}; doar la ${numeB}: ${fisiere.doarInB}; cu alt conținut: ${fisiere.diferite}.`);
  if (dinExport) {
    // ce e în folderul de date de la birou și nu e în export se arată, nu se trece sub tăcere
    const fataDeExport = comparaFisierele(a.fisiere, a.export.fisiere);
    spune(`   folderul de date de la ${numeA} față de export: ${fataDeExport.lafel ? "aceleași fișiere" : `doar în folder: ${fataDeExport.doarInA}; doar în export: ${fataDeExport.doarInB}; cu alt conținut: ${fataDeExport.diferite}`}; fișiere de lucru (sărite de export): ${a.fisiereDeLucru.fisiere} (${a.fisiereDeLucru.octeti} octeți).`);
  }

  for (const [parte, d] of [
    [numeA, a],
    [numeB, b],
  ]) {
    const total = Object.values(d.numite.peColoane).reduce((s, p) => s + p.numite, 0);
    spune(`Fișierele numite în bază, la ${parte}: ${total}, din care negăsite pe disc: ${d.numite.negasite}.`);
    for (const [unde, p] of Object.entries(d.numite.peColoane)) spune(`   ${unde}: ${p.numite} numite, ${p.gasite} găsite, ${p.negasite} negăsite (scrise ca pe Windows: ${p.scriseCaPeWindows}; ca pe Linux: ${p.scriseCaPeLinux}).`);
    const nenumite = Object.entries(d.numite.nenumitePeFoldere);
    if (nenumite.length > 0) spune(`   pe disc, nenumite de niciun rând: ${nenumite.map(([f, n]) => `${f}: ${n.fisiere}`).join("; ")}.`);
  }
  const propuneri = Object.entries(a.baza.propuneri);
  spune(`Propunerile de import la ${numeA}, pe stări: ${propuneri.length === 0 ? "niciuna" : propuneri.map(([s, n]) => `${s}: ${n}`).join("; ")}.`);

  const restul = baze.migrari.lafel && baze.contoareLaFel && fisiere.lafel && b.numite.negasite === 0;
  const lafel = baze.lafel && restul;
  const doarGol = !baze.lafel && baze.doarGolNecompletat && restul;
  // coloanele în care apare „gol / necompletat” și cele pentru care îngăduința nu a fost dată
  const coloaneGol = doarGol ? baze.tabele.flatMap((t) => t.coloaneDoarGol.map((c) => `${t.tabel}.${c}`)).sort() : [];
  const neingaduite = coloaneGol.filter((c) => !ingaduieGolNecompletat.includes(c));
  const trece = lafel || (doarGol && neingaduite.length === 0);
  if (lafel) spune("REZULTAT: la fel — tot ce e în prima dovadă e și în a doua.");
  else if (doarGol) spune(`REZULTAT: singura diferență e „gol” devenit „necompletat” (${coloaneGol.join(", ")}) — ${trece ? "îngăduită anume: trece" : `NU trece fără îngăduința dată anume pentru: ${neingaduite.join(", ")} (--ingaduie-gol-necompletat <tabel.coloană,…>, doar cu hotărârea lui Claude chat)`}.`);
  else spune("REZULTAT: DIFERĂ — mutarea nu trece.");
  return { lafel, doarGolNecompletat: doarGol, golNecompletat: { coloane: coloaneGol, neingaduite }, trece, baze, fisiere, raport: randuri.join("\n") };
}

// ---------------------------------------------------------------- linia de comandă

function argumente(argv) {
  const o = { pozitionale: [], date: null, export: null, iesire: null, ingaduie: [], fel: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--date") o.date = argv[++i];
    else if (argv[i] === "--export") o.export = argv[++i];
    else if (argv[i] === "--iesire") o.iesire = argv[++i];
    else if (argv[i] === "--ingaduie-gol-necompletat") {
      // pct. 53.3: lista coloanelor numite (tabel.coloană, despărțite prin virgulă) — niciodată un „da” general
      const lista = (argv[++i] ?? "").split(",");
      if (lista.some((c) => !COLOANA_NUMITA.test(c))) throw new Error("Folosire: --ingaduie-gol-necompletat <tabel.coloană[,tabel.coloană…]> — îngăduința se dă pe coloane numite.");
      o.ingaduie.push(...lista);
    }
    else if (argv[i] === "--doar-de-proba") o.fel = "de-proba";
    else if (argv[i] === "--doar-reale") o.fel = "reale";
    else if (argv[i].startsWith("--")) throw new Error(`Argument necunoscut: ${argv[i]}`);
    else o.pozitionale.push(argv[i]);
  }
  return o;
}

async function principal() {
  const [comanda, ...rest] = process.argv.slice(2);
  const o = argumente(rest);
  if (comanda === "baza") {
    if (!process.env.DATABASE_URL) throw new Error("Lipsește adresa bazei (DATABASE_URL în mediul comenzii).");
    const folderDate = o.date ?? process.env.DATE_DIR;
    if (!folderDate) throw new Error("Lipsește folderul de date (DATE_DIR în mediul comenzii sau --date <folder>).");
    if (!o.iesire) throw new Error("Folosire: dovada.mjs baza [--date <folder>] [--export <zip>] --iesire <fișier>");
    const dovada = await faDovada({ adresaBazei: process.env.DATABASE_URL, folderDate: path.resolve(folderDate), export: o.export && path.resolve(o.export) });
    writeFileSync(path.resolve(o.iesire), JSON.stringify(dovada));
    const randuri = Object.values(dovada.baza.tabele).reduce((s, t) => s + t.randuri, 0);
    console.log(`Dovada (${dovada.sistemul}): ${Object.keys(dovada.baza.tabele).length} tabele, ${randuri} rânduri, ${dovada.baza.migrari.length} migrări, ${dovada.fisiere.fisiere} fișiere (${dovada.fisiere.octeti} octeți); numite în bază și negăsite: ${dovada.numite.negasite}.`);
    // pct. 53.1: rândurile de jurnal ale exporturilor, lăsate deoparte — numite și numărate; și ce s-a scris după export
    for (const rand of spuneLasateDeoparte(dovada.baza, "")) console.log(`Lăsate deoparte (în afara numărătorilor și a sumelor): ${rand}.`);
    const scriseDupa = spuneScriseDupaExport(dovada.baza);
    if (scriseDupa !== null) console.log(`Scrise sau schimbate în bază după clipa exportului: ${scriseDupa}.`);
    if (scriseDupa !== null) for (const [tabel, c] of Object.entries(CLIPE_CU_ORA_BAZEI)) console.log(`   în afara acestei întrebări: ${c.coloane.map((x) => `${tabel}.${x}`).join(", ")} — ${c.motiv}.`);
    // pct. 54.5: cursul zilei, luat singur de soft între export și dovadă
    if (dovada.baza.dupaExport?.tabele.curs_valutar) console.log("   Softul a luat singur cursul zilei după export (curs_valutar): fă un export nou — două minute — și trimite-l pe acela.");
    const neconfirmate = Object.entries(dovada.baza.propuneri).filter(([stare]) => stare !== "CONFIRMATA" && stare !== "ANULATA");
    console.log(`Propunerile de import, pe stări: ${Object.entries(dovada.baza.propuneri).map(([s, n]) => `${s}: ${n}`).join("; ") || "niciuna"}.`);
    // decizia 50 d: numărul propunerilor neconfirmate se arată înaintea mutării — după ea nu mai pot fi confirmate
    console.log(`Propuneri de import NECONFIRMATE: ${neconfirmate.reduce((s, [, n]) => s + n, 0)}${neconfirmate.length > 0 ? " — după mutare nu mai pot fi confirmate (se reîncarcă fișierele); confirmă-le sau anulează-le înainte, dacă mai e nevoie de ele" : ""}.`);
    // migrările aplicate bazei față de cele ale versiunii de pe această mașină
    const aplicate = dovada.baza.migrari.map((m) => m.nume);
    const lipsa = dovada.baza.migrarileVersiunii.filter((n) => !aplicate.includes(n));
    const inPlus = aplicate.filter((n) => !dovada.baza.migrarileVersiunii.includes(n));
    const alte = dovada.baza.migrari.filter((m) => m.fel === "alta").map((m) => m.nume);
    const crlf = dovada.baza.migrari.filter((m) => m.fel === "crlf").length;
    console.log(`Migrările: ${aplicate.length} aplicate bazei, ${dovada.baza.migrarileVersiunii.length} în versiune${crlf > 0 ? ` (${crlf} aplicate din fișier cu sfârșit de rând de Windows — aceeași migrare)` : ""}.`);
    let cod = 0;
    if (lipsa.length > 0 || inPlus.length > 0 || alte.length > 0) {
      if (lipsa.length > 0) console.log(`   neaplicate bazei: ${lipsa.join(", ")}`);
      if (inPlus.length > 0) console.log(`   aplicate bazei, dar în afara versiunii: ${inPlus.join(", ")}`);
      if (alte.length > 0) console.log(`   aplicate cu alt conținut decât al versiunii: ${alte.join(", ")}`);
      console.log("MIGRĂRILE bazei NU sunt cele ale versiunii.");
      cod = 5;
    }
    // exportul față de bază: aceleași numărători, tabel cu tabel — altfel baza s-a schimbat de la export încoace
    if (dovada.export) {
      const altele = Object.entries(dovada.export.numaratori).filter(([tabel, n]) => (dovada.baza.tabele[tabel]?.randuri ?? null) !== n).map(([tabel]) => tabel);
      const fisiereLaFel = comparaFisierele(dovada.fisiere, dovada.export.fisiere);
      console.log(`Exportul față de bază: ${altele.length === 0 ? "aceleași numărători, la toate tabelele" : `numărători diferite la ${altele.join(", ")}`}; fișierele: ${fisiereLaFel.lafel ? "aceleași" : `doar în folder ${fisiereLaFel.doarInA}, doar în export ${fisiereLaFel.doarInB}, cu alt conținut ${fisiereLaFel.diferite}`}.`);
      const scrise = Object.keys(dovada.baza.dupaExport?.tabele ?? {}).length > 0;
      if (altele.length > 0 || !fisiereLaFel.lafel || scrise) {
        console.log("EXPORTUL NU mai e la zi: baza sau folderul de date s-au schimbat de la export încoace.");
        cod = cod || 6;
      }
    }
    return cod;
  }
  if (comanda === "compara") {
    if (o.pozitionale.length !== 2) throw new Error("Folosire: dovada.mjs compara <dovada-A> <dovada-B> [--ingaduie-gol-necompletat <tabel.coloană,…>]");
    const [a, b] = o.pozitionale.map((f) => JSON.parse(readFileSync(path.resolve(f), "utf8")));
    for (const d of [a, b]) if (d.fel !== "dovada-mutare" || d.format !== FORMAT_DOVADA) throw new Error("Unul dintre fișiere nu e o dovadă făcută de acest script.");
    const r = comparaDovezi(a, b, { numeA: process.env.DOVADA_NUME_A ?? "birou", numeB: process.env.DOVADA_NUME_B ?? "server", ingaduieGolNecompletat: o.ingaduie });
    console.log(r.raport);
    return r.trece ? 0 : r.doarGolNecompletat ? 4 : 3;
  }
  if (comanda === "export") {
    if (o.pozitionale.length !== 1 || !existsSync(o.pozitionale[0])) throw new Error("Folosire: dovada.mjs export <zip>");
    const e = citesteExportul(path.resolve(o.pozitionale[0]));
    console.log(`Tip export: ${e.tip} · format ${e.format} · soft ${e.versiuneaSoftului} · făcut la ${e.facutLa} · date ${e.deProba ? "de probă" : "REALE (măcar o firmă fără semnul de probă)"} · ${Object.keys(e.numaratori).length} tabele, ${Object.values(e.numaratori).reduce((s, n) => s + n, 0)} rânduri, ${e.fisiere.length} fișiere${e.areParole ? "" : " · FĂRĂ parole"}`);
    if (!e.complet) {
      console.error("Refuz: nu e un export complet („Tip export: complet”).");
      return 2;
    }
    // --doar-de-proba / --doar-reale: felul cerut de cel care cheamă (repetiția, respectiv mutarea)
    if (o.fel === "de-proba" && !e.deProba) {
      console.error("Refuz: exportul nu e de probă (măcar o firmă nu poartă semnul de probă).");
      return 7;
    }
    if (o.fel === "reale" && e.deProba) {
      console.error("Refuz: exportul e de probă — nu e mutarea adevărată.");
      return 7;
    }
    return 0;
  }
  throw new Error("Folosire: dovada.mjs baza … | compara <A> <B> | export <zip>");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal()
    .then((cod) => process.exit(cod))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
