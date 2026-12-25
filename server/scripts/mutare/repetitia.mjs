#!/usr/bin/env node
// Mutarea datelor — REPETIȚIA (planul S36, punctul 3): părțile care se fac prin aplicație, cu contul de măsurătoare.
//
//   repetitia.mjs birou-fa --export <fișier.zip> --urme <folder>      pasul R2, la birou
//       O instanță de test făcută pe loc (schema test_proba_mutare, folderul data-test/proba-mutare, portul 4010),
//       cu datele de probă; prin aplicație se fac lucrurile care lasă fișiere — cele trei PDF-uri ale ofertei lungi,
//       un atașament la ofertă, formularele Bilka; programul e oprit; apoi exportul de probă (același cod ca
//       „Descarcă tot”). Schema și folderul rămân, pentru dovada bazei de la trimiterea exportului. În <urme>
//       rămân: ce s-a făcut (repetitia.json — numere și sume de control, fără conținut) și fișierele descărcate.
//   repetitia.mjs server --adresa <https://…> --urme <folder>         pasul R5, pe server, după mutarea de probă
//       Fiecare fișier făcut la birou se descarcă de pe server și trebuie să fie întocmai (suma de control); apoi
//       se face un PDF nou, pe server, și se pune un atașament nou.
//   repetitia.mjs birou-sterge                                        șterge schema și folderul păstrate de birou-fa
//
// Parola contului de măsurătoare vine din mediul comenzii (PROBA_PAROLA) — cea de pe server, citită de
// instalare/de-la-birou/repetitia.sh direct în mediu: nu se afișează și nu ajunge în linia de comandă sau în vreun
// fișier. Baza de lucru nu e atinsă: doar DATABASE_URL_TEST din server/.env (altă schemă decât a suitei de teste).

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INSTANTA_DE_LUCRU, cuInstantaDeProba, sanatate, stergeInstantaDeProba } from "../proba/instanta-de-proba.mjs";
import { EroareProba, Sesiune, creeazaOfertaLunga, verificaFirmaDeProba } from "../proba/masoara-b.mjs";
import { DOCUMENTE } from "../proba/pdf-perechi.mjs";

const SERVER = fileURLToPath(new URL("../../", import.meta.url));
const NUME = "mutare";
const CONT_DE_MASURATOARE = "agent1@proba.local";
const spune = (rand) => console.log(rand);
const suma = (octeti) => createHash("sha256").update(octeti).digest("hex");

function bazaDeTest() {
  if (process.env.PROBA_BAZA_URL) return process.env.PROBA_BAZA_URL;
  const env = path.join(SERVER, ".env");
  if (existsSync(env)) {
    const rand = /^DATABASE_URL_TEST=(.*)$/m.exec(readFileSync(env, "utf8"));
    if (rand) return rand[1].trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
  throw new Error("Lipsește adresa bazei de test: PROBA_BAZA_URL în mediul comenzii sau DATABASE_URL_TEST în server/.env.");
}

function parolaDinMediu() {
  const parola = process.env.PROBA_PAROLA;
  if (!parola) throw new EroareProba("Lipsește parola contului de măsurătoare: pune-o în variabila de mediu PROBA_PAROLA.");
  return parola;
}

function argumente(argv) {
  const o = { comanda: argv[0], export: null, urme: null, adresa: null };
  for (let i = 1; i < argv.length; i++) {
    const nume = argv[i];
    if (/^--?(parola|password|pass|pw)$/i.test(nume)) throw new EroareProba("Parola nu se dă în linia de comandă: pune-o în variabila de mediu PROBA_PAROLA.");
    if (nume === "--export") o.export = path.resolve(argv[++i]);
    else if (nume === "--urme") o.urme = path.resolve(argv[++i]);
    else if (nume === "--adresa") o.adresa = argv[++i];
    else throw new EroareProba(`Argument necunoscut: ${nume}`);
  }
  return o;
}

function ruleaza(args, mediu) {
  return new Promise((gata, pica) => {
    const copil = spawn(process.execPath, args, { cwd: SERVER, env: mediu, stdio: ["ignore", "pipe", "pipe"] });
    const scrie = (d) => spune(d.toString("utf8").replace(/\s+$/, "").replace(/^/gm, "    "));
    copil.stdout.on("data", scrie);
    copil.stderr.on("data", scrie);
    copil.on("error", pica);
    copil.on("close", (cod) => (cod === 0 ? gata() : pica(new Error(`${path.basename(args[args.length - 2] ?? "comanda")} s-a oprit cu codul ${cod}`))));
  });
}

async function atasamentNou(sesiune, ofertaId, nume, continut) {
  const formular = new FormData();
  formular.append("fisier", new Blob([continut], { type: "text/plain" }), nume);
  const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${ofertaId}/atasamente`, undefined, { formular });
  return corp.atasament.id;
}

// R2 — la birou
async function birouFa(o) {
  if (!o.export || !o.urme) throw new EroareProba("Folosire: repetitia.mjs birou-fa --export <fișier.zip> --urme <folder>");
  if (existsSync(o.export)) throw new EroareProba("Refuz: fișierul exportului există deja.");
  const parola = parolaDinMediu();
  mkdirSync(o.urme, { recursive: true });
  spune(`Instanța de lucru, înainte: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  try {
    const facut = await cuInstantaDeProba({ nume: NUME, bazaUrl: bazaDeTest(), spune, parola, pastreaza: true }, async ({ adresa, cont, mediu }) => {
      const sesiune = new Sesiune(adresa);
      await sesiune.intra(cont, parola);
      const firma = await verificaFirmaDeProba(sesiune);
      const oferta = await creeazaOfertaLunga(sesiune);
      spune(`Oferta lungă de probă: ${oferta.numar ?? oferta.id}, ${oferta.linii} linii (firma: ${firma})`);
      const fisiere = [];
      for (const d of DOCUMENTE) {
        const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${oferta.id}/documente`, { tip: d.tip });
        const cale = `/api/oferte/${oferta.id}/documente/${corp.document.id}`;
        const { octeti } = await sesiune.vrea(200, "GET", cale, undefined, { binar: true });
        if (octeti.subarray(0, 5).toString("latin1") !== "%PDF-") throw new EroareProba(`Documentul „${d.titlu}” primit nu e un PDF.`);
        writeFileSync(path.join(o.urme, `${d.nume}-birou.pdf`), octeti);
        fisiere.push({ fel: `PDF: ${d.titlu}`, cale, octeti: octeti.length, sha256: suma(octeti) });
      }
      const continut = Buffer.from("Atașament de probă al repetiției mutării — făcut la birou, pe Windows.\r\nȘ ș Ț ț Ă ă Î î Â â\r\n", "utf8");
      const atasamentId = await atasamentNou(sesiune, oferta.id, "atașament de probă — repetiția.txt", continut);
      {
        const cale = `/api/oferte/${oferta.id}/atasamente/${atasamentId}`;
        const { octeti } = await sesiune.vrea(200, "GET", cale, undefined, { binar: true });
        if (suma(octeti) !== suma(continut)) throw new EroareProba("Atașamentul descărcat la birou nu e cel încărcat.");
        fisiere.push({ fel: "atașamentul ofertei", cale, octeti: octeti.length, sha256: suma(octeti) });
      }
      // formularul Bilka se face pe oferta „De comandat”, cu livrarea de la Bilka aleasă (la depozit) — ca la măsurătoarea B4
      await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "TRANSMISA" });
      await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
      const { corp: formulare } = await sesiune.vrea(201, "POST", `/api/oferte/${oferta.id}/formulare-bilka`, {});
      if (!formulare.documente?.length) throw new EroareProba("Aplicația nu a făcut niciun formular Bilka.");
      for (const d of formulare.documente) {
        const cale = `/api/oferte/${oferta.id}/documente/${d.id}`;
        const { octeti } = await sesiune.vrea(200, "GET", cale, undefined, { binar: true });
        if (octeti.subarray(0, 2).toString("latin1") !== "PK") throw new EroareProba("Formularul primit nu e un fișier .xlsm.");
        fisiere.push({ fel: "formular Bilka", cale, octeti: octeti.length, sha256: suma(octeti) });
      }
      for (const f of fisiere) spune(`  ${f.fel}: ${f.octeti} octeți`);
      return { mediu, urme: { facutLa: new Date().toISOString(), sistemul: process.platform, oferta: { id: oferta.id, numar: oferta.numar, linii: oferta.linii }, fisiere } };
    });
    // programul e oprit; exportul se face acum, ca nimic să nu se mai scrie în bază după el
    spune("Exportul de probă (același cod ca „Descarcă tot”):");
    await ruleaza(["--import", "tsx", "scripts/mutare/export-de-proba.ts", o.export], facut.mediu);
    writeFileSync(path.join(o.urme, "repetitia.json"), JSON.stringify(facut.urme, null, 2) + "\n");
    spune(`Gata: exportul ${path.basename(o.export)} (${readFileSync(o.export).length} octeți); ${facut.urme.fisiere.length} fișiere făcute prin aplicație, notate în repetitia.json.`);
  } finally {
    spune(`Instanța de lucru, după: ${await sanatate(INSTANTA_DE_LUCRU)}`);
  }
}

// R5 — pe server, după mutarea de probă
async function peServer(o) {
  if (!o.adresa || !o.urme) throw new EroareProba("Folosire: repetitia.mjs server --adresa <https://…> --urme <folder>");
  const urme = JSON.parse(readFileSync(path.join(o.urme, "repetitia.json"), "utf8"));
  const sesiune = new Sesiune(o.adresa);
  await sesiune.intra(CONT_DE_MASURATOARE, parolaDinMediu());
  const firma = await verificaFirmaDeProba(sesiune);
  const sanatatea = await sesiune.vrea(200, "GET", "/api/sanatate");
  spune(`Pe server: firma contului — ${firma}; versiunea aplicației — ${sanatatea.corp.versiune?.commit ?? "necunoscută"}`);
  let altfel = 0;
  spune("Fișierele făcute la birou, descărcate de pe server:");
  for (const f of urme.fisiere) {
    const r = await sesiune.cere("GET", f.cale, undefined, { binar: true });
    const lafel = r.status === 200 && suma(r.octeti) === f.sha256;
    if (!lafel) altfel++;
    spune(`  ${f.fel}: ${r.status === 200 ? `${r.octeti.length} octeți — ${lafel ? "întocmai cel de la birou" : "ALTUL decât cel de la birou"}` : `NU se descarcă (${r.status})`}`);
  }
  spune("Fișiere noi, făcute pe server:");
  const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${urme.oferta.id}/documente`, { tip: "OFERTA" });
  const { octeti: pdf } = await sesiune.vrea(200, "GET", `/api/oferte/${urme.oferta.id}/documente/${corp.document.id}`, undefined, { binar: true });
  if (pdf.subarray(0, 5).toString("latin1") !== "%PDF-") throw new EroareProba("Documentul nou primit de pe server nu e un PDF.");
  writeFileSync(path.join(o.urme, "oferta-server-dupa-mutare.pdf"), pdf);
  spune(`  PDF: oferta — ${pdf.length} octeți (la birou: ${urme.fisiere[0].octeti})`);
  const continut = Buffer.from("Atașament de probă al repetiției mutării — pus pe server, pe Linux.\nȘ ș Ț ț Ă ă Î î Â â\n", "utf8");
  const atasamentId = await atasamentNou(sesiune, urme.oferta.id, "atașament de probă — pus pe server.txt", continut);
  const { octeti: inapoi } = await sesiune.vrea(200, "GET", `/api/oferte/${urme.oferta.id}/atasamente/${atasamentId}`, undefined, { binar: true });
  if (suma(inapoi) !== suma(continut)) throw new EroareProba("Atașamentul nou descărcat de pe server nu e cel încărcat.");
  spune(`  atașament nou — ${inapoi.length} octeți, descărcat întocmai`);
  writeFileSync(path.join(o.urme, "repetitia-server.json"), JSON.stringify({ verificatLa: new Date().toISOString(), versiune: sanatatea.corp.versiune ?? null, fisiereDeLaBirou: urme.fisiere.length, altfel, pdfNou: pdf.length, atasamentNou: inapoi.length }, null, 2) + "\n");
  if (altfel > 0) {
    spune(`REZULTAT: ${altfel} din ${urme.fisiere.length} fișiere făcute la birou NU se descarcă întocmai de pe server.`);
    process.exit(3);
  }
  spune(`REZULTAT: toate cele ${urme.fisiere.length} fișiere făcute la birou se descarcă întocmai de pe server; documentele noi se scriu.`);
}

async function principal() {
  const o = argumente(process.argv.slice(2));
  if (o.comanda === "birou-fa") await birouFa(o);
  else if (o.comanda === "server") await peServer(o);
  else if (o.comanda === "birou-sterge") await stergeInstantaDeProba({ nume: NUME, bazaUrl: bazaDeTest(), spune });
  else throw new EroareProba("Folosire: repetitia.mjs birou-fa --export <zip> --urme <folder> | server --adresa <https://…> --urme <folder> | birou-sterge");
}

principal().catch((e) => {
  console.error(e instanceof EroareProba ? e.message : (e.message ?? e));
  process.exit(1);
});
