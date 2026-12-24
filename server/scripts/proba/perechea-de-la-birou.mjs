#!/usr/bin/env node
// Proba — PARTEA DE LA BIROU a perechilor (docs/FISA-SERVER.md, cap. 10, pct. 43 și 44): pe o instanță de probă
// făcută pe loc (schemă goală cu „test” în nume, datele de probă, portul 4010 — vezi instanta-de-proba.mjs),
// face cele trei PDF-uri ale ofertei lungi (pdf-perechi.mjs) și scoate listele ordonate (liste-ordonate.mjs).
// La sfârșit șterge schema și folderul de date. Nu atinge baza de lucru și nu pleacă nimic de pe calculator.
//
// Folosire, din server/:
//   node scripts/proba/perechea-de-la-birou.mjs --pdf <folderul-perechilor> --liste <fișierul-listelor-de-la-birou>
// Adresa bazei de test: din mediul comenzii (PROBA_BAZA_URL) sau, în lipsa ei, doar rândul DATABASE_URL_TEST din
// server/.env (baza suitei de teste; schema e alta, a rulării).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INSTANTA_DE_LUCRU, cuBaza, cuInstantaDeProba, sanatate } from "./instanta-de-proba.mjs";
import { scrieListele } from "./liste-ordonate.mjs";
import { descarca } from "./pdf-perechi.mjs";

const SERVER = fileURLToPath(new URL("../../", import.meta.url));
const spune = (rand) => console.log(rand);

function bazaDeTest() {
  if (process.env.PROBA_BAZA_URL) return process.env.PROBA_BAZA_URL;
  const env = path.join(SERVER, ".env");
  if (existsSync(env)) {
    const rand = /^DATABASE_URL_TEST=(.*)$/m.exec(readFileSync(env, "utf8"));
    if (rand) return rand[1].trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
  throw new Error("Lipsește adresa bazei de test: PROBA_BAZA_URL în mediul comenzii sau DATABASE_URL_TEST în server/.env.");
}

function argumente(argv) {
  const o = { pdf: null, liste: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--pdf") o.pdf = argv[++i];
    else if (argv[i] === "--liste") o.liste = argv[++i];
    else throw new Error(`Argument necunoscut: ${argv[i]}`);
  }
  if (!o.pdf && !o.liste) throw new Error("Folosire: perechea-de-la-birou.mjs --pdf <folder> --liste <fișier> (măcar una)");
  return { pdf: o.pdf && path.resolve(o.pdf), liste: o.liste && path.resolve(o.liste) };
}

async function principal() {
  const o = argumente(process.argv.slice(2));
  const bazaUrl = bazaDeTest();
  spune(`Instanța de lucru, înainte: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  try {
    await cuInstantaDeProba({ nume: "perechi", bazaUrl, spune }, async ({ adresa, cont, parola, url }) => {
      if (o.pdf) {
        spune("PDF-urile de la birou:");
        await descarca({ adresa, cont, parola, parte: "birou", folder: o.pdf, spune });
      }
      if (o.liste) {
        mkdirSync(path.dirname(o.liste), { recursive: true });
        writeFileSync(o.liste, await cuBaza(url, (client) => scrieListele(client)));
        spune(`Listele ordonate de la birou: ${path.basename(o.liste)}`);
      }
    });
  } finally {
    spune(`Instanța de lucru, după: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  }
}

principal().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
