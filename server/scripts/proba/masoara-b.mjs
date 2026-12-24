#!/usr/bin/env node
// Proba, partea B — măsurătoarea aplicației (docs/FISA-SERVER.md, cap. 4, M1; „Decizii la planul S34” pct. 9).
// Node simplu, fără nimic de instalat: același fișier la birou și pe server.
//
// Folosire:
//   node scripts/proba/masoara-b.mjs --adresa http://localhost:4010 --cont agent1@proba.local [--eticheta birou-lucru] [--iesire fisier.json]
//
// Parola contului NU se dă în linia de comandă (s-ar vedea în lista de procese și în istoricul comenzilor) și nu
// stă în niciun fișier: vine din variabila de mediu PROBA_PAROLA sau e cerută la tastatură, fără să fie afișată.
//
// Scriptul lucrează DOAR cu un cont al unei firme de probă (făcută de `date-de-proba`): se uită la firma contului
// și refuză altfel, ca să nu poată scrie niciodată într-o instalare cu date reale.
//
// Ce face: creează „oferta lungă de probă” din scripts/proba/oferta-lunga.json (aceeași pe orice mașină), apoi
// măsoară, cu 3 rulări de încălzire și 20 măsurate:
//   B1 — deschiderea ofertei;
//   B2 — salvarea produselor, cu tot calculul (același conținut, de fiecare dată);
//   B3 — PDF-ul ofertei (făcut și descărcat); prima rulare e notată separat (Chrome rece, dacă serverul abia a pornit);
//   B4 — formularul Bilka (făcut și descărcat), pe șablonul firmei de probă — cel de referință din depozit;
//   B5 — cinci PDF-uri cerute deodată, pe cinci oferte lungi la fel (până e gata și descărcat ultimul): cinci oameni
//        care tipăresc în aceeași clipă. Nu pe aceeași ofertă: două PDF-uri ale aceleiași oferte făcute în aceeași
//        secundă primesc același nume de fișier, deci s-ar măsura o ciocnire, nu încărcarea.
// Ieșirea: un tabel (median, al 95-lea procent, maxim) și un fișier cu toate valorile.

import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SEMN_FIRMA_DE_PROBA = "(firmă de probă)";
export const RULARI_INCALZIRE = 3;
export const RULARI_MASURATE = 20;
export const PDFURI_DEODATA = 5;
export const CALE_OFERTA_LUNGA = fileURLToPath(new URL("./oferta-lunga.json", import.meta.url));

export const MASURATORI = {
  B1: "deschiderea ofertei",
  B2: "salvarea produselor, cu tot calculul",
  B3: "PDF-ul ofertei",
  B4: "formularul Bilka",
  B5: `${PDFURI_DEODATA} PDF-uri cerute deodată, pe ${PDFURI_DEODATA} oferte`,
};

export class EroareProba extends Error {}

// ------------------------------------------------------------------ cifrele

const rotund = (ms) => Math.round(ms * 10) / 10;

// median, al 95-lea procent (rangul cel mai apropiat: din 20 de valori, a 19-a în ordine) și maxim, în milisecunde
export function statistici(valori) {
  if (!Array.isArray(valori) || valori.length === 0) throw new EroareProba("Nicio valoare măsurată");
  const s = [...valori].sort((a, b) => a - b);
  const n = s.length;
  const median = n % 2 === 1 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const p95 = s[Math.ceil(0.95 * n) - 1];
  return { n, minim: rotund(s[0]), median: rotund(median), p95: rotund(p95), maxim: rotund(s[n - 1]) };
}

const dreapta = (text, latime) => String(text).padStart(latime);
const stanga = (text, latime) => String(text).padEnd(latime);
const cuVirgula = (n) => n.toFixed(1).replace(".", ",");

export function tabel(rezultat) {
  const randuri = [`${stanga("", 4)}${stanga("ce se măsoară", 40)}${dreapta("median", 10)}${dreapta("al 95-lea", 11)}${dreapta("maxim", 10)}   (ms; ${RULARI_MASURATE} rulări)`];
  for (const [cheie, nume] of Object.entries(MASURATORI)) {
    const m = rezultat.masuratori[cheie];
    if (!m) continue;
    const s = statistici(m.valori);
    randuri.push(`${stanga(cheie, 4)}${stanga(nume, 40)}${dreapta(cuVirgula(s.median), 10)}${dreapta(cuVirgula(s.p95), 11)}${dreapta(cuVirgula(s.maxim), 10)}`);
  }
  if (rezultat.b3PrimaRulare != null) randuri.push(`${stanga("", 4)}${stanga("B3, prima rulare (notată separat)", 40)}${dreapta(cuVirgula(rezultat.b3PrimaRulare), 10)}`);
  return randuri.join("\n");
}

// ------------------------------------------------------------------ argumentele și parola

export function parseazaArgumente(argv) {
  const o = { adresa: null, cont: null, eticheta: "masuratoare", iesire: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [nume, lipit] = a.startsWith("--") && a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, undefined];
    if (/^--?(parola|password|pass|pw)$/i.test(nume)) throw new EroareProba("Parola nu se dă în linia de comandă: pune-o în variabila de mediu PROBA_PAROLA sau las-o cerută la tastatură.");
    if (!["--adresa", "--cont", "--eticheta", "--iesire"].includes(nume)) throw new EroareProba(`Argument necunoscut: ${nume}`);
    const valoare = lipit ?? argv[++i];
    if (valoare === undefined || valoare === "") throw new EroareProba(`Lipsește valoarea pentru ${nume}`);
    o[nume.slice(2)] = valoare;
  }
  if (!o.adresa) throw new EroareProba("Lipsește --adresa (de exemplu http://localhost:4010)");
  if (!o.cont) throw new EroareProba("Lipsește --cont (e-mailul unui cont al unei firme de probă)");
  let adresa;
  try {
    adresa = new URL(o.adresa);
  } catch {
    throw new EroareProba(`Adresa nu e bună: ${o.adresa}`);
  }
  if (!/^https?:$/.test(adresa.protocol)) throw new EroareProba(`Adresa nu e bună: ${o.adresa}`);
  if (adresa.username || adresa.password) throw new EroareProba("Adresa nu poartă cont și parolă.");
  if (!/^[a-z0-9-]{1,40}$/i.test(o.eticheta)) throw new EroareProba("Eticheta: doar litere, cifre și cratimă.");
  return { ...o, adresa: adresa.origin };
}

async function parolaDeLaTastatura(intrebare) {
  if (!process.stdin.isTTY) throw new EroareProba("Lipsește parola: pune-o în variabila de mediu PROBA_PAROLA (nu există tastatură de la care s-o cer).");
  process.stdout.write(intrebare);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");
  return await new Promise((gata, pica) => {
    let parola = "";
    const tasta = (bucata) => {
      for (const c of bucata) {
        if (c === "\r" || c === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", tasta);
          process.stdout.write("\n");
          gata(parola);
          return;
        }
        if (c === "\u0003") {
          process.stdin.setRawMode(false);
          pica(new EroareProba("Oprit de la tastatură."));
          return;
        }
        if (c === "\u007f" || c === "\b") parola = parola.slice(0, -1);
        else parola += c;
      }
    };
    process.stdin.on("data", tasta);
  });
}

// ------------------------------------------------------------------ legătura cu aplicația

const LOCALA = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

// o sesiune la aplicație: ține cookie-ul de sesiune și măsoară fiecare cerere până la ultimul octet al răspunsului
export class Sesiune {
  constructor(adresa) {
    this.adresa = adresa.replace(/\/$/, "");
    this.cookie = null;
    const u = new URL(this.adresa);
    // Aplicația în modul de producție, întrebată direct pe mașina ei (fără proxy-ul HTTPS în față): cookie-ul de
    // sesiune e „Secure” și pleacă doar dacă cererea se arată venită pe HTTPS. Pe adresa locală scriptul spune el
    // ce ar fi spus proxy-ul. În modul de lucru antetul nu schimbă nimic.
    this.faraProxy = u.protocol === "http:" && LOCALA.test(u.hostname);
  }

  async cere(metoda, cale, corp, { binar = false, formular = null } = {}) {
    const antete = {};
    if (this.cookie) antete.Cookie = this.cookie;
    if (this.faraProxy) antete["X-Forwarded-Proto"] = "https";
    let trimis;
    if (formular) trimis = formular;
    else if (corp !== undefined) {
      antete["Content-Type"] = "application/json";
      trimis = JSON.stringify(corp);
    }
    const inceput = performance.now();
    const r = await fetch(`${this.adresa}${cale}`, { method: metoda, headers: antete, body: trimis, redirect: "manual" });
    const noi = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [];
    for (const c of noi) if (c.startsWith("connect.sid=")) this.cookie = c.split(";")[0];
    const octeti = Buffer.from(await r.arrayBuffer());
    const ms = performance.now() - inceput;
    let raspuns = null;
    if (!binar && octeti.length > 0 && /json/i.test(r.headers.get("content-type") ?? "")) raspuns = JSON.parse(octeti.toString("utf8"));
    return { status: r.status, corp: raspuns, octeti, ms };
  }

  // ca mai sus, dar orice alt cod decât cel așteptat oprește rularea, cu mesajul aplicației (fără corpul cererii)
  async vrea(statusAsteptat, metoda, cale, corp, optiuni) {
    const r = await this.cere(metoda, cale, corp, optiuni);
    if (r.status !== statusAsteptat) throw new EroareProba(`${metoda} ${cale.split("?")[0]}: ${r.status}${r.corp?.eroare ? ` — ${r.corp.eroare}` : ""} (așteptam ${statusAsteptat})`);
    return r;
  }

  async intra(cont, parola) {
    const r = await this.cere("POST", "/api/auth/login", { email: cont, parola });
    if (r.status !== 200) throw new EroareProba(`Intrarea în cont nu a mers (${r.status}${r.corp?.eroare ? ` — ${r.corp.eroare}` : ""}).`);
    if (!this.cookie) throw new EroareProba("Intrarea a mers, dar aplicația nu a dat cookie de sesiune (în modul de producție, cookie-ul pleacă doar pe HTTPS).");
    return r.corp.utilizator;
  }
}

export const esteFirmaDeProba = (denumire) => typeof denumire === "string" && denumire.includes(SEMN_FIRMA_DE_PROBA);

// contul trebuie să fie al unei firme de probă: altfel scriptul nu scrie nimic
export async function verificaFirmaDeProba(sesiune) {
  const { corp } = await sesiune.vrea(200, "GET", "/api/cont");
  if (!esteFirmaDeProba(corp?.firma?.denumire)) {
    throw new EroareProba(`Refuz: contul nu e al unei firme de probă (firma lui nu poartă semnul „${SEMN_FIRMA_DE_PROBA}”). Măsurătoarea scrie oferte și documente — se face doar pe datele de probă.`);
  }
  return corp.firma.denumire;
}

// ------------------------------------------------------------------ oferta lungă de probă

export function citesteOfertaLunga(cale = CALE_OFERTA_LUNGA) {
  return JSON.parse(readFileSync(cale, "utf8"));
}

// produsul din catalog după codul furnizorului și denumire (același cod poate avea mai multe denumiri)
async function gasesteProdus(sesiune, cache, cod, denumire) {
  if (!cache.has(cod)) {
    const { corp } = await sesiune.vrea(200, "GET", `/api/oferte/catalog/cauta?q=${encodeURIComponent(cod)}`);
    cache.set(cod, corp.produse);
  }
  const p = cache.get(cod).find((x) => x.cod === cod && x.denumire === denumire);
  if (!p) throw new EroareProba(`Produsul ofertei lungi lipsește din catalogul instalării: ${cod} — ${denumire}`);
  return p;
}

// corpul „salvează produsele” al ofertei lungi, cu produsele instalării (fișierul e scris pe coduri, nu pe id-uri)
export async function corpulOferteiLungi(sesiune, definitie) {
  const cache = new Map();
  const invelitori = [];
  for (const inv of definitie.invelitori) {
    const p = await gasesteProdus(sesiune, cache, inv.cod, inv.denumire);
    invelitori.push({ cheie: inv.cheie, produsId: p.id, culoare: inv.culoare, panotaj: inv.panotaj, variantaProfil: inv.variantaProfil ?? null });
  }
  const linii = [];
  for (const l of definitie.linii) {
    const p = await gasesteProdus(sesiune, cache, l.cod, l.denumire);
    linii.push({ cheie: l.cheie, rubrica: p.categorie, produsId: p.id, cantitate: l.cantitate, invelitoare: l.invelitoare ?? null, culoare: l.culoare ?? null, ...(l.pozitii?.length ? { pozitii: l.pozitii } : {}) });
  }
  return { grupaPct: definitie.grupaPct ?? "0", invelitori, linii, sipci: definitie.sipci ?? [], zonaB: definitie.zonaB ?? [] };
}

// corpGata: corpul de produse al unei oferte lungi făcute deja (aceleași produse — nu se mai caută în catalog)
export async function creeazaOfertaLunga(sesiune, definitie = citesteOfertaLunga(), corpGata = null) {
  const { corp: creata } = await sesiune.vrea(201, "POST", "/api/oferte", { client: definitie.client });
  const id = creata.oferta.id;
  const corpProduse = corpGata ?? (await corpulOferteiLungi(sesiune, definitie));
  const { corp: cuProduse } = await sesiune.vrea(200, "PUT", `/api/oferte/${id}/produse`, corpProduse);
  await sesiune.vrea(200, "PUT", `/api/oferte/${id}/preturi`, { tinta: definitie.tinta });
  return { id, numar: creata.oferta.numarComplet ?? null, corpProduse, linii: cuProduse.oferta.linii.length };
}

// ------------------------------------------------------------------ măsurătoarea

async function pdfulOfertei(sesiune, id) {
  const inceput = performance.now();
  const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${id}/documente`, { tip: "OFERTA" });
  const { octeti } = await sesiune.vrea(200, "GET", `/api/oferte/${id}/documente/${corp.document.id}`, undefined, { binar: true });
  if (octeti.subarray(0, 5).toString("latin1") !== "%PDF-") throw new EroareProba("Documentul primit nu e un PDF.");
  return performance.now() - inceput;
}

async function formularulBilka(sesiune, id) {
  const inceput = performance.now();
  const { corp } = await sesiune.vrea(201, "POST", `/api/oferte/${id}/formulare-bilka`, {});
  if (!corp.documente?.length) throw new EroareProba("Aplicația nu a făcut niciun formular Bilka.");
  for (const d of corp.documente) {
    const { octeti } = await sesiune.vrea(200, "GET", `/api/oferte/${id}/documente/${d.id}`, undefined, { binar: true });
    if (octeti.subarray(0, 2).toString("latin1") !== "PK") throw new EroareProba("Formularul primit nu e un fișier .xlsm.");
  }
  return { ms: performance.now() - inceput, formulare: corp.documente.length };
}

async function deMaiMulteOri(nume, spune, operatie) {
  const incalzire = [];
  const valori = [];
  for (let i = 0; i < RULARI_INCALZIRE; i++) incalzire.push(rotund(await operatie()));
  for (let i = 0; i < RULARI_MASURATE; i++) valori.push(rotund(await operatie()));
  const s = statistici(valori);
  spune(`  ${nume}: median ${cuVirgula(s.median)} ms, al 95-lea ${cuVirgula(s.p95)} ms, maxim ${cuVirgula(s.maxim)} ms`);
  return { incalzire, valori };
}

export async function masoara(sesiune, { eticheta = "masuratoare", definitie = citesteOfertaLunga(), spune = console.log } = {}) {
  const inceput = new Date();
  const firma = await verificaFirmaDeProba(sesiune);
  const sanatate = await sesiune.vrea(200, "GET", "/api/sanatate");
  spune(`Firma contului: ${firma}`);
  spune(`Versiunea aplicației: ${sanatate.corp.versiune?.commit ?? "necunoscută"}`);

  const oferta = await creeazaOfertaLunga(sesiune, definitie);
  spune(`Oferta lungă de probă: ${oferta.numar ?? oferta.id}, ${oferta.linii} linii`);

  const masuratori = {};
  masuratori.B1 = await deMaiMulteOri("B1", spune, async () => (await sesiune.vrea(200, "GET", `/api/oferte/${oferta.id}`)).ms);
  masuratori.B2 = await deMaiMulteOri("B2", spune, async () => (await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/produse`, oferta.corpProduse)).ms);
  // prețurile se pun din nou după salvările de produse, ca documentele să fie ale ofertei întregi
  await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/preturi`, { tinta: definitie.tinta });

  // B3: prima rulare, notată separat (Chrome rece, dacă de la pornirea serverului nu s-a mai făcut niciun PDF)
  const b3PrimaRulare = rotund(await pdfulOfertei(sesiune, oferta.id));
  spune(`  B3, prima rulare: ${cuVirgula(b3PrimaRulare)} ms`);
  masuratori.B3 = await deMaiMulteOri("B3", spune, () => pdfulOfertei(sesiune, oferta.id));
  // B5: câte un PDF pe fiecare dintre cinci oferte lungi la fel, cerute în aceeași clipă
  const deodata = [oferta.id];
  while (deodata.length < PDFURI_DEODATA) deodata.push((await creeazaOfertaLunga(sesiune, definitie, oferta.corpProduse)).id);
  masuratori.B5 = await deMaiMulteOri("B5", spune, async () => {
    const start = performance.now();
    await Promise.all(deodata.map((id) => pdfulOfertei(sesiune, id)));
    return performance.now() - start;
  });

  // formularul Bilka se face pe oferta „De comandat”, cu livrarea de la Bilka aleasă (la depozit)
  await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "TRANSMISA" });
  await sesiune.vrea(200, "PUT", `/api/oferte/${oferta.id}/status`, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
  let formulare = 0;
  masuratori.B4 = await deMaiMulteOri("B4", spune, async () => {
    const f = await formularulBilka(sesiune, oferta.id);
    formulare = f.formulare;
    return f.ms;
  });

  return {
    eticheta,
    adresa: new URL(sesiune.adresa).host,
    inceput: inceput.toISOString(),
    sfarsit: new Date().toISOString(),
    versiune: sanatate.corp.versiune ?? null,
    firma,
    oferta: { numar: oferta.numar, linii: oferta.linii, formulareBilka: formulare },
    rulari: { incalzire: RULARI_INCALZIRE, masurate: RULARI_MASURATE, pdfuriDeodata: PDFURI_DEODATA },
    unitate: "ms",
    b3PrimaRulare,
    masuratori,
    statistici: Object.fromEntries(Object.entries(masuratori).map(([k, m]) => [k, statistici(m.valori)])),
  };
}

async function principal() {
  const o = parseazaArgumente(process.argv.slice(2));
  const parola = process.env.PROBA_PAROLA || (await parolaDeLaTastatura(`Parola contului ${o.cont}: `));
  const sesiune = new Sesiune(o.adresa);
  await sesiune.intra(o.cont, parola);
  console.log(`Măsurătoarea B — ${o.eticheta} — ${new URL(o.adresa).host}`);
  const rezultat = await masoara(sesiune, { eticheta: o.eticheta });
  console.log("");
  console.log(tabel(rezultat));
  const iesire = path.resolve(o.iesire ?? `masuratoare-b-${o.eticheta}.json`);
  writeFileSync(iesire, `${JSON.stringify(rezultat, null, 2)}\n`);
  console.log(`\nToate valorile: ${iesire}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  principal().catch((e) => {
    console.error(e instanceof EroareProba ? e.message : e);
    process.exit(1);
  });
}
