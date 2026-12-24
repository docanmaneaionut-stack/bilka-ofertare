import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";
import { incarcaOptiuniListe } from "../src/modules/adm/optiuniListe.js";
import { inchideBrowserPdf } from "../src/modules/ofe/documente/pdf.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S36, oprirea 0 - BUG-39 (docs/CERERI-BUG-S25.md; docs/FISA-SERVER.md, cap. 10, pct. 49.2):
// un fisier scris nu mai e rescris niciodata. Numele unui document generat poarta ora doar
// pana la secunda; doua documente de acelasi fel, cerute in aceeasi secunda, primeau acelasi
// nume, iar al doilea fisier il rescria pe primul. Regula noua: fisierul se scrie doar daca
// nu exista; daca numele e luat, documentul primeste acelasi nume cu un adaos la sfarsit
// ("-2", "-3", ...). Aceeasi regula la PDF-urile ofertei, la aviz, la nota de retur si la
// formularul Bilka. Ceasul testelor e oprit (doar Date), ca "aceeasi secunda" sa fie sigura.

const app = creeazaApp();
const S = "-s36a@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const SABLON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const CLIENT = { nume: "Client Nume Unic", telefon: "0730000361", adresa: "Str. Unică 1", localitate: "Focșani" };
type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
// aceeasi scriere a orei ca in numele fisierelor: AAAA-LL-ZZ-HH-MM-SS, ora Romaniei
const marcaLui = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(d).replace(/[: ]/g, "-");

const opresteCeasul = () => {
  const acum = new Date();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(acum);
  return marcaLui(acum);
};
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const folderulDocumentelor = (ofertaId: string) => path.join(env.dateDir, "oferte", ofertaId, "documente");
// locul din baza e scris cu despartitorul sistemului pe care a rulat softul; pe disc il cautam pe bucati
const peDisc = (loc: string) => path.join(env.dateDir, ...loc.split(/[\\/]+/));

async function descarca(agent: Agent, url: string): Promise<Buffer> {
  const dl = await agent.get(url).buffer(true).parse((res, cb) => {
    const bucati: Buffer[] = [];
    res.on("data", (b: Buffer) => bucati.push(b));
    res.on("end", () => cb(null, Buffer.concat(bucati)));
  });
  expect(dl.status).toBe(200);
  return dl.body as Buffer;
}

async function ofertaE01(agent: Agent): Promise<string> {
  const { body } = await agent.post("/api/oferte").send({ client: CLIENT }).expect(201);
  const id = body.oferta.id as string;
  const e = citesteEtalon("E01");
  const rp = await agent.put(`/api/oferte/${id}/produse`).send(await corpDinEtalon(e));
  expect(rp.status, JSON.stringify(rp.body)).toBe(200);
  await puneCursulEtalonului(id, e);
  const r = await agent.put(`/api/oferte/${id}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return id;
}

let ofertaId: string;
let comandaId: string;
let numarComanda: string;

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaOptiuniListe(prisma);
  await incarcaCorespondentaFormularBilka(prisma);
  const firma = (await prisma.firma.create({ data: { denumire: "Firma Nume Unic SRL", cui: "RO361", nrRegCom: "J361/1/2026", adresa: "Str. Unică 1", localitate: "Focșani", judet: "Vrancea", telefon: "0700000361", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma, serieOferta: "NUA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { firmaId: firma, administratorId: admin1.id, serieOferta: "NUG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  const ag = await autentificaAgent(app, EMAIL.adminGeneral);
  const r = await ag.post(`/api/adm/con/firme/${firma}/sablon-bilka`).attach("sablon", SABLON);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  ofertaId = await ofertaE01(await autentificaAgent(app, EMAIL.agent1));
}, 300_000);

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await inchideBrowserPdf();
  await prisma.$disconnect();
});

describe("BUG-39 — scrierea unui fișier nou: niciodată peste unul care există", () => {
  const folder = () => path.join(env.dateDir, "s36a-nume-unic");

  it("numele liber rămâne neschimbat; numele luat primește un adaos la sfârșit, înaintea extensiei, iar fișierul dinainte rămâne cum era", async () => {
    const { scrieFisierNou } = await import("../src/lib/fisiereDate.js");
    await fs.rm(folder(), { recursive: true, force: true });
    await fs.mkdir(folder(), { recursive: true });
    expect(await scrieFisierNou(folder(), "DOC-0001-oferta-2026-12-25-10-30-15.pdf", Buffer.from("primul"))).toBe("DOC-0001-oferta-2026-12-25-10-30-15.pdf");
    expect(await scrieFisierNou(folder(), "DOC-0001-oferta-2026-12-25-10-30-15.pdf", Buffer.from("al doilea"))).toBe("DOC-0001-oferta-2026-12-25-10-30-15-2.pdf");
    expect(await scrieFisierNou(folder(), "DOC-0001-oferta-2026-12-25-10-30-15.pdf", Buffer.from("al treilea"))).toBe("DOC-0001-oferta-2026-12-25-10-30-15-3.pdf");
    expect(await fs.readFile(path.join(folder(), "DOC-0001-oferta-2026-12-25-10-30-15.pdf"), "utf8")).toBe("primul");
    expect(await fs.readFile(path.join(folder(), "DOC-0001-oferta-2026-12-25-10-30-15-2.pdf"), "utf8")).toBe("al doilea");
    expect(await fs.readFile(path.join(folder(), "DOC-0001-oferta-2026-12-25-10-30-15-3.pdf"), "utf8")).toBe("al treilea");
    // un nume fara extensie: adaosul vine la sfarsit
    expect(await scrieFisierNou(folder(), "fara-extensie", Buffer.from("a"))).toBe("fara-extensie");
    expect(await scrieFisierNou(folder(), "fara-extensie", Buffer.from("b"))).toBe("fara-extensie-2");
  });

  it("douăzeci de scrieri pornite deodată, cu același nume: douăzeci de fișiere, fiecare cu conținutul lui", async () => {
    const { scrieFisierNou } = await import("../src/lib/fisiereDate.js");
    const f = path.join(folder(), "deodata");
    await fs.mkdir(f, { recursive: true });
    const nume = await Promise.all(Array.from({ length: 20 }, (_, i) => scrieFisierNou(f, "acelasi.pdf", Buffer.from(`continut ${i}`))));
    expect(new Set(nume).size).toBe(20);
    expect((await fs.readdir(f)).sort()).toEqual([...nume].sort());
    for (let i = 0; i < 20; i++) expect(await fs.readFile(path.join(f, nume[i]), "utf8")).toBe(`continut ${i}`);
  });

  it("altă eroare decât „există deja” nu e înghițită (folderul lipsă)", async () => {
    const { scrieFisierNou } = await import("../src/lib/fisiereDate.js");
    await expect(scrieFisierNou(path.join(folder(), "nu-exista-acest-folder"), "a.pdf", Buffer.from("a"))).rejects.toThrow();
  });
});

describe("BUG-39 — documentele generate în aceeași secundă", () => {
  it("două cereri pentru același fel de PDF, pe aceeași ofertă, în aceeași secundă: două rânduri, două fișiere diferite, niciunul rescris, amândouă se descarcă", async () => {
    const agent = await autentificaAgent(app, EMAIL.agent1);
    const marca = opresteCeasul();
    const a = await agent.post(`/api/oferte/${ofertaId}/documente`).send({ tip: "OFERTA" });
    expect(a.status, JSON.stringify(a.body)).toBe(201);
    const docA = await prisma.ofertaDocument.findUniqueOrThrow({ where: { id: a.body.document.id } });
    const primul = await fs.readFile(peDisc(docA.fisier));
    const b = await agent.post(`/api/oferte/${ofertaId}/documente`).send({ tip: "OFERTA" });
    expect(b.status, JSON.stringify(b.body)).toBe(201);
    const docB = await prisma.ofertaDocument.findUniqueOrThrow({ where: { id: b.body.document.id } });

    // in cazul obisnuit numele ramane cel de pana acum; al doilea poarta adaosul
    expect(docA.nume).toMatch(new RegExp(`-oferta-${marca}\\.pdf$`));
    expect(docB.nume).toBe(docA.nume.replace(/\.pdf$/, "-2.pdf"));
    expect(docB.fisier).not.toBe(docA.fisier);
    expect(path.basename(peDisc(docA.fisier))).toBe(docA.nume);
    expect(path.basename(peDisc(docB.fisier))).toBe(docB.nume);
    // primul fisier e cel scris la prima cerere, octet cu octet
    expect(sha(await fs.readFile(peDisc(docA.fisier)))).toBe(sha(primul));
    const peDiscAcum = (await fs.readdir(folderulDocumentelor(ofertaId))).filter((n) => n.includes(`-oferta-${marca}`));
    expect(peDiscAcum.sort()).toEqual([docA.nume, docB.nume].sort());
    // amandoua se descarca, fiecare cu marimea notata pe randul lui
    for (const d of [docA, docB]) {
      const buf = await descarca(agent, `/api/oferte/${ofertaId}/documente/${d.id}`);
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(buf.length).toBe(d.marime);
    }
  }, 120_000);

  it("cinci cereri pornite deodată pe aceeași ofertă (măsurătoarea B5 pe o singură ofertă): cinci fișiere, cinci rânduri care arată fiecare spre fișierul lui", async () => {
    const agenti = await Promise.all(Array.from({ length: 5 }, () => autentificaAgent(app, EMAIL.agent1)));
    opresteCeasul();
    const raspunsuri = await Promise.all(agenti.map((ag) => ag.post(`/api/oferte/${ofertaId}/documente`).send({ tip: "DETALIATA" })));
    for (const r of raspunsuri) expect(r.status, JSON.stringify(r.body)).toBe(201);
    const documente = await prisma.ofertaDocument.findMany({ where: { id: { in: raspunsuri.map((r) => r.body.document.id as string) } } });
    expect(documente).toHaveLength(5);
    expect(new Set(documente.map((d) => d.fisier)).size).toBe(5);
    expect(new Set(documente.map((d) => d.nume)).size).toBe(5);
    for (const d of documente) expect((await fs.stat(peDisc(d.fisier))).size).toBe(d.marime);
  }, 180_000);

  it("formularul Bilka generat de două ori în aceeași secundă: fișierele primei generări rămân neatinse, ale celei de-a doua au numele lor; numele arătat rămâne același", async () => {
    const agent = await autentificaAgent(app, EMAIL.agent1);
    await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "TRANSMISA" }).expect(200);
    await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
    const marca = opresteCeasul();
    const a = await agent.post(`/api/oferte/${ofertaId}/formulare-bilka`).send({});
    expect(a.status, JSON.stringify(a.body)).toBe(201);
    const idA = (a.body.documente as Rand[]).map((d) => d.id as string);
    const randuriA = await prisma.ofertaDocument.findMany({ where: { id: { in: idA } }, orderBy: { formularNr: "asc" } });
    expect(randuriA.length).toBeGreaterThan(0);
    const sumeA = await Promise.all(randuriA.map(async (d) => sha(await fs.readFile(peDisc(d.fisier)))));
    const b = await agent.post(`/api/oferte/${ofertaId}/formulare-bilka`).send({});
    expect(b.status, JSON.stringify(b.body)).toBe(201);
    const randuriB = await prisma.ofertaDocument.findMany({ where: { id: { in: (b.body.documente as Rand[]).map((d) => d.id as string) } }, orderBy: { formularNr: "asc" } });
    expect(randuriB).toHaveLength(randuriA.length);

    for (let i = 0; i < randuriA.length; i++) {
      // numele aratat omului nu poarta ora si ramane acelasi; fisierul de pe disc e altul
      expect(randuriB[i].nume).toBe(randuriA[i].nume);
      expect(path.basename(peDisc(randuriA[i].fisier))).toMatch(new RegExp(`-F${randuriA[i].formularNr}-${marca}\\.xlsm$`));
      expect(path.basename(peDisc(randuriB[i].fisier))).toMatch(new RegExp(`-F${randuriB[i].formularNr}-${marca}-2\\.xlsm$`));
      expect(sha(await fs.readFile(peDisc(randuriA[i].fisier)))).toBe(sumeA[i]);
      expect((await fs.stat(peDisc(randuriB[i].fisier))).size).toBe(randuriB[i].marime);
    }
    const buf = await descarca(agent, `/api/oferte/${ofertaId}/documente/${randuriB[0].id}`);
    expect(buf.subarray(0, 2).toString()).toBe("PK");
  }, 120_000);

  it("avizul: un fișier care poartă deja numele lui nu e rescris — avizul primește numele cu adaos", async () => {
    const agent = await autentificaAgent(app, EMAIL.agent1);
    const c = await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    const cmd = await prisma.comanda.findUniqueOrThrow({ where: { ofertaId } });
    comandaId = cmd.id;
    numarComanda = `${cmd.serie}-${String(cmd.numar).padStart(4, "0")}`;

    const marca = opresteCeasul();
    const azi = dataLocala(0);
    const numeAsteptat = `${numarComanda}-aviz-1-${azi}-${marca}.pdf`;
    const martor = path.join(folderulDocumentelor(ofertaId), numeAsteptat);
    await fs.writeFile(martor, "fișierul care era deja acolo");

    const r = await agent.post(`/api/comenzi/${comandaId}/aviz`).send({ dataLivrarii: azi });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const d = await prisma.ofertaDocument.findFirstOrThrow({ where: { ofertaId, tip: "AVIZ" }, orderBy: { generatLa: "desc" } });
    expect(d.nume).toBe(numeAsteptat.replace(/\.pdf$/, "-2.pdf"));
    expect(path.basename(peDisc(d.fisier))).toBe(d.nume);
    expect(await fs.readFile(martor, "utf8")).toBe("fișierul care era deja acolo");
    const buf = await descarca(agent, `/api/comenzi/${comandaId}/documente/${d.id}`);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBe(d.marime);
  }, 120_000);

  it("nota de retur: la fel — fișierul dinainte rămâne, nota primește numele cu adaos", async () => {
    const agent = await autentificaAgent(app, EMAIL.agent1);
    const linii = (await agent.get(`/api/comenzi/${comandaId}/retururi`).expect(200)).body.linii as Rand[];
    const coama = linii.find((l) => l.cod === "ACMICMAT050")!;

    const marca = opresteCeasul();
    const numeAsteptat = `${numarComanda}-nota-retur-1-${marca}.pdf`;
    const martor = path.join(folderulDocumentelor(ofertaId), numeAsteptat);
    await fs.writeFile(martor, "fișierul care era deja acolo");

    const r = await agent.post(`/api/comenzi/${comandaId}/retururi`).send({ linii: [{ linieId: coama.linieId, cantitate: "1" }] });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const d = await prisma.ofertaDocument.findUniqueOrThrow({ where: { id: r.body.retur.documentId } });
    expect(d.nume).toBe(numeAsteptat.replace(/\.pdf$/, "-2.pdf"));
    expect(path.basename(peDisc(d.fisier))).toBe(d.nume);
    expect(await fs.readFile(martor, "utf8")).toBe("fișierul care era deja acolo");
    expect((await fs.stat(peDisc(d.fisier))).size).toBe(d.marime);
  }, 120_000);
});
