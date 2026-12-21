import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S31, oprirea 3 (docs/MODIFICARI-S31.md v1.8 - BUG-32, M19, M21 (c); „Decizii la planul S31” pct. 9 si 14;
// docs/CERERI-BUG-S25.md, randul BUG-32):
// - BUG-32: un PDF de oferta (oferta, rezumat, detaliata, tabel de facturare) generat INAINTE de o modificare
//   ramane in lista cu marcajul „generat pe oferta veche” ("peOfertaVeche"). Acelasi mecanism ca la formularele
//   Bilka (BUG-28): amprenta notata pe document la generare (aceeasi coloana), comparata la afisare cu cea de
//   acum; fara amprenta = nemarcat. Amprenta unui PDF e CE APARE PE EL din oferta, pe tipul lui - client,
//   lucrare, data si cursul, produse, cantitati, lungimi, preturi, discounturi, totaluri, suplimentul. Nu intra
//   datele firmei, ale agentului si textele sablonului. Nimic nu se sterge si nimic nu se opreste; documentul
//   marcat „transmis” isi pastreaza mentiunea. Marcajul apare in ambele liste (oferta si comanda).
// - M21 (c): la generare, pe document se tine minte totalul final scris pe el (migrarea 28, o coloana); la un
//   PDF marcat, lista da totalul de pe document si pe cel de acum.
// - M19: detaliul ofertei spune daca oferta a fost transmisa clientului (statusul nu mai e „În lucru” sau are
//   un PDF marcat „transmis”) - ecranul intreaba la prima modificare; varianta noua e netransmisa, iar cea
//   veche ramane neatinsa.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s31c@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CAT = "/api/oferte/catalog";
const SABLON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const STANDARD = "Accesorii standard";
const PDFURI = ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"] as const;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let admin: Agent;
let firmaId: string;
let invelitori: Rand[];
let accesorii: Rand[];

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaCorespondentaFormularBilka(prisma);
  firmaId = (await prisma.firma.create({ data: { denumire: "Firma S31c SRL", cui: "RO3133", nrRegCom: "J3133", adresa: "Str. E 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003133", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId, serieOferta: "YHA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S31c", firmaId, administratorId: admin1.id, serieOferta: "YHG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  const ag = await autentificaAgent(app, EMAIL.adminGeneral);
  const r = await ag.post(`/api/adm/con/firme/${firmaId}/sablon-bilka`).attach("sablon", SABLON);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  agent = await autentificaAgent(app, EMAIL.agent1);
  admin = await autentificaAgent(app, EMAIL.admin1);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
  accesorii = ((await agent.get(`${CAT}/cauta`).query({ q: "Bordur", categorie: STANDARD, finisaj: "mat", grosime: "0,50 mm" }).expect(200)).body.produse as Rand[]).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");
  expect(accesorii.length).toBeGreaterThan(0);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const t18 = () => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === "mat" && p.grosime === "0,50 mm")!;

let nrClient = 0;
async function ofertaNoua(nume: string): Promise<string> {
  nrClient += 1;
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon: `0731 330 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Probei 33", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
// T18 mat 0,50 RAL 7016 cu panotajul dat + o bordura cu cantitatea data
async function salveaza(id: string, cantitate: string, panotaj: { lungimeM: string; bucati: number }[] = [{ lungimeM: "2", bucati: 10 }]): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: [{ cheie: "I1", produsId: t18().id, culoare: "RAL 7016", panotaj, montaj: "acoperis" }],
    linii: [{ cheie: "L1", rubrica: STANDARD, produsId: accesorii[0].id, cantitate, invelitoare: "I1" }],
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
const genereaza = async (id: string, tip: string): Promise<Rand> => {
  const r = await agent.post(`/api/oferte/${id}/documente`).send({ tip });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.document;
};
const lista = async (id: string): Promise<Rand[]> => (await agent.get(`/api/oferte/${id}/documente`).expect(200)).body.documente;
const pdfuri = async (id: string): Promise<Rand[]> => (await lista(id)).filter((d) => (PDFURI as readonly string[]).includes(d.tip));
// marcajul fiecarui tip (ultimul document generat de tipul acela)
const marcaje = async (id: string): Promise<Record<string, boolean>> => {
  const doc = await pdfuri(id);
  return Object.fromEntries(PDFURI.map((tip) => [tip, doc.find((d) => d.tip === tip)?.peOfertaVeche]));
};
const TOATE = (v: boolean) => Object.fromEntries(PDFURI.map((tip) => [tip, v]));
const detaliu = async (id: string): Promise<Rand> => (await agent.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const totalAcum = async (id: string): Promise<string> => (await detaliu(id)).preturi.rezultat.totaluri.documentTotalLei;
const tinta = async (id: string, valoare: string) => {
  const r = await agent.put(`/api/oferte/${id}/preturi`).send({ tinta: { tip: "ADAOS_PCT", valoare } });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
};

describe("migrarea 28 (M21 c) e aditiva", () => {
  it("doar o coloana noua, optionala, pe document", () => {
    const sql = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../prisma/migrations/20261221100000_document_total_la_generare/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.trim()).toBe('ALTER TABLE "oferta_document" ADD COLUMN "totalLaGenerare" DECIMAL(14,2);');
  });
});

describe("BUG-32 - PDF-urile generate inainte de o modificare apar „generat pe oferta veche”", () => {
  it("o cantitate schimbata marcheaza toate cele patru PDF-uri; adusa inapoi, marcajul dispare (10 -> 12 -> 10)", async () => {
    const id = await ofertaNoua("Probă S31c Cantitate");
    await salveaza(id, "10");
    for (const tip of PDFURI) await genereaza(id, tip);
    const doc = await pdfuri(id);
    expect(doc).toHaveLength(4);
    // amprenta e pe document, in coloana de la BUG-28, cu prefixul PDF-urilor
    const inBaza = await prisma.ofertaDocument.findMany({ where: { ofertaId: id } });
    expect(inBaza.every((d) => /^pdf1:[0-9a-f]{64}$/.test(d.amprentaNecesar ?? ""))).toBe(true);
    expect(await marcaje(id)).toEqual(TOATE(false));

    await salveaza(id, "12");
    expect(await marcaje(id)).toEqual(TOATE(true));
    await salveaza(id, "10");
    expect(await marcaje(id)).toEqual(TOATE(false));
    // nimic nu se sterge
    expect(await pdfuri(id)).toHaveLength(4);
  });

  it("un pret schimbat marcheaza; adus inapoi, nu", async () => {
    const id = await ofertaNoua("Probă S31c Preț");
    await salveaza(id, "10");
    const inainte = (await detaliu(id)).tinta;
    for (const tip of PDFURI) await genereaza(id, tip);
    await tinta(id, "37");
    expect(await marcaje(id)).toEqual(TOATE(true));
    await agent.put(`/api/oferte/${id}/preturi`).send({ tinta: { tip: "ADAOS_PCT", valoare: inainte.valoare } }).expect(200);
    expect(await marcaje(id)).toEqual(TOATE(false));
  });

  it("PDF nou dupa modificare: fara marcaj, cel vechi ramane marcat; un PDF transmis si apoi depasit arata ambele mentiuni", async () => {
    const id = await ofertaNoua("Probă S31c Transmis");
    await salveaza(id, "10");
    const vechi = await genereaza(id, "OFERTA");
    await agent.put(`/api/oferte/${id}/documente/${vechi.id}/transmis`).send({ canal: "WHATSAPP" }).expect(200);
    await salveaza(id, "14");
    const nou = await genereaza(id, "OFERTA");
    const dupa = new Map((await pdfuri(id)).map((d) => [d.id, d]));
    expect(dupa.get(nou.id)).toMatchObject({ peOfertaVeche: false });
    expect(dupa.get(vechi.id)).toMatchObject({ peOfertaVeche: true, canal: "WHATSAPP" });
    expect(dupa.get(vechi.id)!.transmisLa).toBeTruthy();
    // nimic nu se opreste: documentul vechi se deschide ca inainte
    await agent.get(`/api/oferte/${id}/documente/${vechi.id}`).expect(200);
  });

  it("amprenta e pe tipul documentului: panotajul rescris cu aceeasi suprafata marcheaza doar oferta detaliata", async () => {
    const id = await ofertaNoua("Probă S31c Panotaj");
    await salveaza(id, "10", [{ lungimeM: "2", bucati: 10 }]);
    for (const tip of PDFURI) await genereaza(id, tip);
    // 2 m × 10 = 4 m × 5: aceeasi suprafata, acelasi pret; lungimile apar doar pe oferta detaliata
    await salveaza(id, "10", [{ lungimeM: "4", bucati: 5 }]);
    expect(await marcaje(id)).toEqual({ OFERTA: false, REZUMAT: false, DETALIATA: true, TABEL_FACTURARE: false });
  });

  it("clientul schimbat marcheaza; datele firmei si ale agentului, nu", async () => {
    const id = await ofertaNoua("Probă S31c Client");
    await salveaza(id, "10");
    for (const tip of PDFURI) await genereaza(id, tip);
    // firma si agentul nu sunt „din oferta”: schimbarea lor nu marcheaza documentele
    const firma = await prisma.firma.findUniqueOrThrow({ where: { id: firmaId } });
    const cont = await prisma.utilizator.findUniqueOrThrow({ where: { email: EMAIL.agent1 } });
    await prisma.firma.update({ where: { id: firmaId }, data: { telefon: "0700 999 133", adresa: "Str. Nouă 1" } });
    await prisma.utilizator.update({ where: { id: cont.id }, data: { telefon: "0722 000 133" } });
    expect(await marcaje(id)).toEqual(TOATE(false));
    await prisma.firma.update({ where: { id: firmaId }, data: { telefon: firma.telefon, adresa: firma.adresa } });
    await prisma.utilizator.update({ where: { id: cont.id }, data: { telefon: cont.telefon } });

    // adresa lucrarii (apare pe document, la client)
    const o = await detaliu(id);
    await agent.put(`/api/oferte/${id}/antet`).send({ data: o.data, adresaLucrarii: "Str. Lucrării 7" }).expect(200);
    expect(await marcaje(id)).toEqual(TOATE(true));
    await agent.put(`/api/oferte/${id}/antet`).send({ data: o.data, adresaLucrarii: null }).expect(200);
    expect(await marcaje(id)).toEqual(TOATE(false));
    // numele clientului
    await agent.put(`/api/oferte/${id}/client`).send({ nume: "Probă S31c Client Schimbat", telefon: o.client.telefon, adresa: o.client.adresa, localitate: o.client.localitate }).expect(200);
    expect(await marcaje(id)).toEqual(TOATE(true));
  });

  it("PDF-urile fara amprenta (generate inainte de S31, oprirea 3) raman nemarcate; formularul Bilka isi pastreaza marcajul lui", async () => {
    const id = await ofertaNoua("Probă S31c Fără Amprentă");
    await salveaza(id, "10");
    const d = await genereaza(id, "OFERTA");
    await prisma.ofertaDocument.update({ where: { id: d.id }, data: { amprentaNecesar: null } });
    await agent.put(`/api/oferte/${id}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
    const f = await agent.post(`/api/oferte/${id}/formulare-bilka`).send({});
    expect(f.status, JSON.stringify(f.body)).toBe(201);
    await salveaza(id, "15");
    const dupa = await lista(id);
    expect(dupa.find((x) => x.id === d.id)).toMatchObject({ peOfertaVeche: false, peNecesarulVechi: false });
    const formulare = dupa.filter((x) => x.tip === "FORMULAR_BILKA");
    expect(formulare.length).toBeGreaterThan(0);
    for (const x of formulare) expect(x).toMatchObject({ peNecesarulVechi: true, peOfertaVeche: false });
  });

  it("marcajul apare si in lista de documente de pe comanda; oferta comandata nu se opreste", async () => {
    const id = await ofertaNoua("Probă S31c Comandă");
    await salveaza(id, "10");
    const c = await agent.put(`/api/oferte/${id}/status`).send({ status: "COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    const detaliata = await genereaza(id, "DETALIATA");
    const tabel = await genereaza(id, "TABEL_FACTURARE");
    const cmd = await prisma.comanda.findFirstOrThrow({ where: { ofertaId: id } });
    const peComanda = async () => new Map(((await admin.get(`/api/comenzi/${cmd.id}`).expect(200)).body.comanda.documente as Rand[]).map((d) => [d.id, d]));
    let doc = await peComanda();
    expect(doc.get(detaliata.id)).toMatchObject({ peOfertaVeche: false });
    expect(doc.get(tabel.id)).toMatchObject({ peOfertaVeche: false });
    // numele clientului schimbat in fisa lui: documentele generate inainte sunt „pe oferta veche”, in ambele liste
    const o = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    await prisma.client.update({ where: { id: o.clientId }, data: { nume: "Probă S31c Comandă — nume corectat" } });
    doc = await peComanda();
    expect(doc.get(detaliata.id)).toMatchObject({ peOfertaVeche: true });
    expect(doc.get(tabel.id)).toMatchObject({ peOfertaVeche: true });
    expect((await marcaje(id)).DETALIATA).toBe(true);
    // comandata: documentele se genereaza mai departe, iar cele noi sunt la zi
    const nou = await genereaza(id, "DETALIATA");
    expect((await peComanda()).get(nou.id)).toMatchObject({ peOfertaVeche: false });
  });
});

describe("M21 (c) - totalul de pe PDF-ul transmis, fata de cel de acum", () => {
  it("la generare se tine minte totalul scris pe document; pe PDF-ul marcat lista da totalul de pe document si pe cel de acum", async () => {
    const id = await ofertaNoua("Probă S31c Total");
    await salveaza(id, "10");
    const laGenerare = await totalAcum(id);
    const d = await genereaza(id, "OFERTA");
    expect((await prisma.ofertaDocument.findUniqueOrThrow({ where: { id: d.id } })).totalLaGenerare?.toFixed(2)).toBe(Number(laGenerare).toFixed(2));
    // nemarcat: totalul lui e cel de acum, lista nu arata nimic in plus
    expect((await pdfuri(id))[0]).toMatchObject({ peOfertaVeche: false, totalPeDocument: null, totalAcum: null });

    await salveaza(id, "40");
    const acum = await totalAcum(id);
    expect(Number(acum)).toBeGreaterThan(Number(laGenerare));
    const marcat = (await pdfuri(id)).find((x) => x.id === d.id)!;
    expect(marcat.peOfertaVeche).toBe(true);
    expect(Number(marcat.totalPeDocument)).toBe(Number(laGenerare));
    expect(Number(marcat.totalAcum)).toBe(Number(acum));

    // adusa inapoi: nemarcat, fara totaluri
    await salveaza(id, "10");
    expect((await pdfuri(id)).find((x) => x.id === d.id)).toMatchObject({ peOfertaVeche: false, totalPeDocument: null, totalAcum: null });
  });

  it("s-a schimbat altceva decat pretul: cele doua totaluri sunt egale; documentul fara total tinut minte primeste doar marcajul", async () => {
    const id = await ofertaNoua("Probă S31c Total Neschimbat");
    await salveaza(id, "10");
    const cuTotal = await genereaza(id, "OFERTA");
    const faraTotal = await genereaza(id, "REZUMAT");
    await prisma.ofertaDocument.update({ where: { id: faraTotal.id }, data: { totalLaGenerare: null } });
    const o = await detaliu(id);
    await agent.put(`/api/oferte/${id}/antet`).send({ data: o.data, adresaLucrarii: "Str. Lucrării 9" }).expect(200);
    const doc = new Map((await pdfuri(id)).map((d) => [d.id, d]));
    const a = doc.get(cuTotal.id)!;
    expect(a.peOfertaVeche).toBe(true);
    expect(Number(a.totalPeDocument)).toBe(Number(a.totalAcum));
    expect(doc.get(faraTotal.id)).toMatchObject({ peOfertaVeche: true, totalPeDocument: null, totalAcum: null });
  });

  it("tabelul de facturare isi tine totalul lui (cel de facturat)", async () => {
    const id = await ofertaNoua("Probă S31c Total Tabel");
    await salveaza(id, "10");
    const d = await genereaza(id, "TABEL_FACTURARE");
    const total = (await prisma.ofertaDocument.findUniqueOrThrow({ where: { id: d.id } })).totalLaGenerare;
    expect(total).not.toBeNull();
    expect(Number(total)).toBe(Number(await totalAcum(id)));
  });
});

describe("M19 - oferta transmisa: softul stie cand sa intrebe", () => {
  it("„a fost transmisă”: statusul nu mai e „În lucru” sau are un PDF marcat „transmis”; varianta noua e netransmisa si cea veche ramane neatinsa", async () => {
    const id = await ofertaNoua("Probă S31c Transmisă");
    await salveaza(id, "10");
    expect((await detaliu(id)).aFostTransmisa).toBe(false);
    const d = await genereaza(id, "OFERTA");
    // PDF generat, dar nemarcat „transmis”: inca netransmisa
    expect((await detaliu(id)).aFostTransmisa).toBe(false);
    await agent.put(`/api/oferte/${id}/documente/${d.id}/transmis`).send({ canal: "EMAIL" }).expect(200);
    expect((await detaliu(id)).aFostTransmisa).toBe(true);

    // varianta: versiune noua, netransmisa; cea transmisa ramane cum era (acelasi continut, PDF-ul ei nemarcat)
    const inainte = await detaliu(id);
    const v = await agent.post(`/api/oferte/${id}/varianta`).send({});
    expect(v.status, JSON.stringify(v.body)).toBe(201);
    expect(v.body.oferta).toMatchObject({ versiune: 2, status: "IN_LUCRU", aFostTransmisa: false });
    const dupa = await detaliu(id);
    expect(dupa.linii.map((l: Rand) => [l.cod, l.cantitate])).toEqual(inainte.linii.map((l: Rand) => [l.cod, l.cantitate]));
    expect((await pdfuri(id))[0]).toMatchObject({ peOfertaVeche: false });
    // modificarea se face pe varianta: oferta transmisa nu se schimba
    const r = await agent.put(`/api/oferte/${v.body.oferta.id}/produse`).send({ grupaPct: "0", invelitori: [{ cheie: "I1", produsId: t18().id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }], linii: [{ cheie: "L1", rubrica: STANDARD, produsId: accesorii[0].id, cantitate: "25", invelitoare: "I1" }], sipci: [], zonaB: [] });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect((await pdfuri(id))[0]).toMatchObject({ peOfertaVeche: false });
  });

  it("oferta cu statusul „Transmisă” e transmisa si fara niciun PDF", async () => {
    const id = await ofertaNoua("Probă S31c Status Transmisă");
    await salveaza(id, "10");
    await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" }).expect(200);
    expect((await detaliu(id)).aFostTransmisa).toBe(true);
  });
});
