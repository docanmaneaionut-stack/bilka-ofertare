#!/usr/bin/env node
// Proba — PDF-URILE PE PERECHI (docs/FISA-SERVER.md, cap. 5 și cap. 10, pct. 43 și 44): aceleași trei documente —
// oferta, oferta detaliată și tabelul de facturare ale ofertei lungi de probă —, făcute la birou (pe instanța de
// test) și pe server, salvate pe perechi și comparate automat: numărul de pagini și textul, pagină cu pagină.
// Fiecare rând diferit e arătat (și cele așteptate: ora, numărul documentului). Restul îl compară Claude chat, din
// ochi.
//
// Folosire (parola contului de măsurătoare vine din mediul comenzii, PROBA_PAROLA — niciodată din linia de comandă):
//   node scripts/proba/pdf-perechi.mjs descarca --adresa <adresa> --parte birou|server --folder <folder> [--cont <cont>]
//   node scripts/proba/pdf-perechi.mjs compara --folder <folder>

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EroareProba, Sesiune, creeazaOfertaLunga, verificaFirmaDeProba } from "./masoara-b.mjs";

export const DOCUMENTE = [
  { tip: "OFERTA", nume: "oferta", titlu: "oferta" },
  { tip: "DETALIATA", nume: "oferta-detaliata", titlu: "oferta detaliată" },
  { tip: "TABEL_FACTURARE", nume: "tabel-facturare", titlu: "tabelul de facturare" },
];
const PARTI = ["birou", "server"];
const CONT_DE_MASURATOARE = "agent1@proba.local";

export function numeleFisierului(document, parte) {
  if (!PARTI.includes(parte)) throw new Error(`Partea trebuie să fie „birou” sau „server”, nu „${parte}”.`);
  return `${document.nume}-${parte}.pdf`;
}

const randurile = (text) =>
  String(text)
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r !== "");

// Compară textul a două PDF-uri, date ca liste de pagini. Spațiile de la capetele rândurilor și rândurile goale nu
// sunt diferențe; orice altceva este.
export function comparaPerechea(paginiBirou, paginiServer) {
  const diferente = [];
  for (let p = 0; p < Math.max(paginiBirou.length, paginiServer.length); p++) {
    const a = randurile(paginiBirou[p] ?? "");
    const b = randurile(paginiServer[p] ?? "");
    for (let r = 0; r < Math.max(a.length, b.length); r++) {
      if (a[r] !== b[r]) diferente.push({ pagina: p + 1, randul: r + 1, birou: a[r] ?? "(lipsește)", server: b[r] ?? "(lipsește)" });
    }
  }
  return { pagini: { birou: paginiBirou.length, server: paginiServer.length }, lafel: paginiBirou.length === paginiServer.length && diferente.length === 0, diferente };
}

// textul unui PDF, pagină cu pagină (cu biblioteca pe care o folosesc și testele documentelor)
export async function textulPaginilor(octeti) {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(octeti) });
  try {
    const rezultat = await parser.getText();
    return rezultat.pages.map((p) => p.text);
  } finally {
    await parser.destroy?.();
  }
}

// Face oferta lungă de probă și descarcă cele trei documente ale ei. Doar într-o firmă de probă.
export async function descarca({ adresa, cont = CONT_DE_MASURATOARE, parola, parte, folder, spune = console.log }) {
  for (const d of DOCUMENTE) numeleFisierului(d, parte);
  const sesiune = new Sesiune(adresa);
  await sesiune.intra(cont, parola);
  await verificaFirmaDeProba(sesiune);
  const oferta = await creeazaOfertaLunga(sesiune);
  mkdirSync(folder, { recursive: true });
  for (const d of DOCUMENTE) {
    const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${oferta.id}/documente`, { tip: d.tip });
    const { octeti } = await sesiune.vrea(200, "GET", `/api/oferte/${oferta.id}/documente/${corp.document.id}`, undefined, { binar: true });
    if (octeti.subarray(0, 5).toString("latin1") !== "%PDF-") throw new EroareProba(`Documentul „${d.titlu}” primit nu e un PDF.`);
    writeFileSync(path.join(folder, numeleFisierului(d, parte)), octeti);
    spune(`  ${numeleFisierului(d, parte)}: ${octeti.length} octeți`);
  }
  return oferta;
}

// Compară perechile dintr-un folder; scrie și întoarce raportul. „lafel” doar dacă toate cele trei perechi sunt la fel.
export async function compara(folder) {
  const randuri = [];
  let lafel = true;
  for (const d of DOCUMENTE) {
    const [birou, server] = PARTI.map((parte) => path.join(folder, numeleFisierului(d, parte)));
    if (!existsSync(birou) || !existsSync(server)) {
      randuri.push(`${d.titlu}: LIPSEȘTE ${!existsSync(birou) ? path.basename(birou) : path.basename(server)}`);
      lafel = false;
      continue;
    }
    const r = comparaPerechea(await textulPaginilor(readFileSync(birou)), await textulPaginilor(readFileSync(server)));
    lafel &&= r.lafel;
    randuri.push(`${d.titlu}: pagini — la birou ${r.pagini.birou}, pe server ${r.pagini.server}${r.pagini.birou === r.pagini.server ? "" : "  ← DIFERĂ"}; rânduri de text diferite: ${r.diferente.length}`);
    for (const dif of r.diferente) randuri.push(`  pagina ${dif.pagina}, rândul ${dif.randul}: ${dif.birou} | ${dif.server}`);
  }
  randuri.unshift(lafel ? "PDF-urile pe perechi: la fel la birou și pe server (pagini și text)." : "PDF-urile pe perechi DIFERĂ (fiecare rând: la birou | pe server):");
  return { lafel, raport: randuri.join("\n") + "\n" };
}

function argumente(argv) {
  const o = { comanda: argv[0], adresa: null, parte: null, folder: null, cont: CONT_DE_MASURATOARE };
  for (let i = 1; i < argv.length; i++) {
    const nume = argv[i];
    if (/^--?(parola|password|pass|pw)$/i.test(nume)) throw new EroareProba("Parola nu se dă în linia de comandă: pune-o în variabila de mediu PROBA_PAROLA.");
    if (nume === "--adresa") o.adresa = argv[++i];
    else if (nume === "--parte") o.parte = argv[++i];
    else if (nume === "--folder") o.folder = argv[++i];
    else if (nume === "--cont") o.cont = argv[++i];
    else throw new EroareProba(`Argument necunoscut: ${nume}`);
  }
  return o;
}

async function principal(argv) {
  const o = argumente(argv);
  if (o.comanda === "descarca") {
    if (!o.adresa || !o.parte || !o.folder) throw new EroareProba("Folosire: pdf-perechi.mjs descarca --adresa <adresa> --parte birou|server --folder <folder>");
    const parola = process.env.PROBA_PAROLA;
    if (!parola) throw new EroareProba("Lipsește parola contului de măsurătoare: pune-o în variabila de mediu PROBA_PAROLA.");
    await descarca({ adresa: o.adresa, cont: o.cont, parola, parte: o.parte, folder: path.resolve(o.folder) });
  } else if (o.comanda === "compara") {
    if (!o.folder) throw new EroareProba("Folosire: pdf-perechi.mjs compara --folder <folder>");
    const r = await compara(path.resolve(o.folder));
    writeFileSync(path.join(path.resolve(o.folder), "comparatie.txt"), r.raport);
    process.stdout.write(r.raport);
    process.exit(r.lafel ? 0 : 3);
  } else throw new EroareProba("Folosire: pdf-perechi.mjs descarca … | compara …");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal(process.argv.slice(2)).catch((e) => {
    console.error(e instanceof EroareProba ? e.message : e);
    process.exit(1);
  });
}
