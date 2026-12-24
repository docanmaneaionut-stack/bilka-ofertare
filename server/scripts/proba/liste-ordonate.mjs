#!/usr/bin/env node
// Proba — LISTELE ORDONATE (docs/FISA-SERVER.md, cap. 10, pct. 1 și pct. 44): aceleași date de probă, ordonate după
// nume de baza de la birou (ordonează Windows-ul) și de cea de pe server (ordonarea generală ICU) — produsele,
// clienții, firmele —, plus o listă fixă de nume „cu probleme”, ordonată de fiecare bază. Listele se compară
// automat; orice diferență se arată, cu exemple. Ce se face cu ea hotărăsc Claude chat și Ionuț.
// Același script rulează în amândouă locurile și DOAR CITEȘTE.
//
// Folosire (adresa bazei vine din mediul comenzii, DATABASE_URL — nu din linia de comandă):
//   node scripts/proba/liste-ordonate.mjs [--iesire <fișier>]          scrie listele (pe ecran sau în fișier)
//   node scripts/proba/liste-ordonate.mjs compara <birou> <server>     compară două fișiere de liste
// Pe server: instalare/pe-server/liste-ordonate.sh (din containerul aplicației).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Nume alese ca să încerce ordonarea: diacritice lângă litera lor de bază, cratimă, apostrof, spații, cifre, litere
// mari și mici, semne. Nu sunt date reale.
export const NUME_CU_PROBLEME = [
  "Tabla",
  "Tablă",
  "tabla",
  "Țiglă",
  "Tigla",
  "țiglă",
  "Tiglă metalică",
  "Țiglă metalică",
  "Tub",
  "Ți",
  "Tz",
  "Sac",
  "Șa",
  "Sb",
  "șurub",
  "Surub",
  "Șurub autoforant 4,8x35",
  "Șurub autoforant 4,8x20",
  "Șurub autoforant 4,8x100",
  "Ana",
  "Ână",
  "Ăna",
  "Anb",
  "Âna",
  "Ina",
  "Îna",
  "Inb",
  "Popescu-Ionescu",
  "Popescu Ionescu",
  "PopescuIonescu",
  "Popescu",
  "D'Angelo",
  "DAngelo",
  "D Angelo",
  "înalt",
  "inalt",
  "România",
  "Romania",
  "câmp",
  "camp",
  "Coamă mică",
  "Coama mica",
  "Coamă-mică",
  "Jgheab 125",
  "Jgheab 150",
  "Jgheab 9",
  "S.C. Acoperiș S.R.L.",
  "SC Acoperis SRL",
  "(fără nume)",
  "2 Frați",
  "10 Frați",
];

const SQL_PROBLEME = "SELECT n AS nume FROM unnest($1::text[]) AS n ORDER BY n";

export const INTEROGARI = [
  { titlu: "produse", sql: "SELECT denumire AS nume FROM produs ORDER BY denumire" },
  { titlu: "clienti", sql: "SELECT nume FROM client ORDER BY nume" },
  { titlu: "firme", sql: "SELECT denumire AS nume FROM firma ORDER BY denumire" },
  { titlu: "nume-cu-probleme", sql: SQL_PROBLEME, parametri: [NUME_CU_PROBLEME] },
];

// Listele, ca text: rândurile care încep cu „#” sunt lămuriri (ordonarea bazei) și nu se compară; fiecare listă
// începe cu „== <titlu> (<câte>)”, apoi câte un nume pe rând, în ordinea dată de bază.
export async function scrieListele(client) {
  const randuri = [];
  const baza = (await client.query("SELECT to_jsonb(d) AS d, version() AS v FROM pg_database d WHERE datname = current_database()")).rows[0];
  const d = baza.d;
  const ordonare = [`furnizor ${d.datlocprovider}`, `collate ${d.datcollate}`, `ctype ${d.datctype}`];
  const icu = d.datlocale ?? d.daticulocale;
  if (icu) ordonare.push(`locale ${icu}`);
  randuri.push(`# ordonarea bazei: ${ordonare.join(" · ")}`);
  randuri.push(`# ${String(baza.v).split(",")[0]}`);
  for (const i of INTEROGARI) {
    const r = await client.query(i.sql, i.parametri ?? []);
    randuri.push(`== ${i.titlu} (${r.rows.length})`);
    for (const rand of r.rows) randuri.push(String(rand.nume).replace(/\r?\n/g, " "));
  }
  return randuri.join("\n") + "\n";
}

function peListe(text) {
  const liste = new Map();
  let curenta = null;
  for (const rand of text.split(/\r?\n/)) {
    if (rand.startsWith("#")) continue;
    const cap = /^== (\S+) \(\d+\)$/.exec(rand);
    if (cap) {
      curenta = [];
      liste.set(cap[1], curenta);
    } else if (curenta && rand !== "") curenta.push(rand);
  }
  return liste;
}

// Compară listele de la birou cu cele de pe server, rând cu rând. Fiecare loc în care diferă e arătat.
export function comparaListe(birou, server) {
  const a = peListe(birou);
  const b = peListe(server);
  const diferente = [];
  for (const lista of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(lista) ?? [];
    const y = b.get(lista) ?? [];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if (x[i] !== y[i]) diferente.push({ lista, pozitia: i + 1, birou: x[i] ?? "(lipsește)", server: y[i] ?? "(lipsește)" });
    }
  }
  return { lafel: diferente.length === 0, diferente };
}

export function raportulComparatiei(rezultat, cate = 40) {
  if (rezultat.lafel) return "Listele ordonate: la fel la birou și pe server.\n";
  const peLista = new Map();
  for (const d of rezultat.diferente) peLista.set(d.lista, (peLista.get(d.lista) ?? 0) + 1);
  const randuri = [`Listele ordonate DIFERĂ în ${rezultat.diferente.length} locuri: ${[...peLista].map(([l, n]) => `${l} — ${n}`).join("; ")}.`, "Primele locuri (lista · poziția · la birou | pe server):"];
  for (const d of rezultat.diferente.slice(0, cate)) randuri.push(`  ${d.lista} · ${d.pozitia} · ${d.birou} | ${d.server}`);
  if (rezultat.diferente.length > cate) randuri.push(`  … și încă ${rezultat.diferente.length - cate}.`);
  return randuri.join("\n") + "\n";
}

async function principal(argv) {
  if (argv[0] === "compara") {
    if (argv.length !== 3) throw new Error("Folosire: liste-ordonate.mjs compara <fișierul-de-la-birou> <fișierul-de-pe-server>");
    const rezultat = comparaListe(readFileSync(argv[1], "utf8"), readFileSync(argv[2], "utf8"));
    process.stdout.write(raportulComparatiei(rezultat));
    process.exit(rezultat.lafel ? 0 : 3);
  }
  let iesire = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--iesire") iesire = argv[++i];
    else throw new Error(`Argument necunoscut: ${argv[i]}`);
  }
  const adresa = process.env.DATABASE_URL;
  if (!adresa) throw new Error("Lipsește DATABASE_URL (adresa bazei), din mediul comenzii.");
  const url = new URL(adresa);
  const schema = url.searchParams.get("schema") ?? "public";
  if (!/^[A-Za-z0-9_]+$/.test(schema)) throw new Error("Numele schemei are semne neașteptate.");
  // „schema” e a lui Prisma; biblioteca de aici nu o înțelege
  url.searchParams.delete("schema");
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    await client.query("SET default_transaction_read_only = on");
    await client.query(`SET search_path TO "${schema}"`);
    const text = await scrieListele(client);
    if (iesire) writeFileSync(iesire, text);
    else process.stdout.write(text);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
