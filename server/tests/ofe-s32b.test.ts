import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { coloaneModel } from "../src/modules/adm/exportDate.js";
import { ID_CLIENT_TEHNIC, SERIE_CIORNE } from "../src/modules/ofe/vizibilitate.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S32, oprirea 2 (docs/MODIFICARI-S32.md v1.4, M15 - ciorna; „Decizii la planul S32” pct. 3, 4, 6, 7, 8):
// - ciorna e o oferta salvata cu semnul "ciorna": numar tehnic pe o serie rezervata (care nu poate fi data
//   niciunui cont), client tehnic unic si nevazut, creat de soft la prima ciorna; nu consuma numar pe seria
//   contului si nu lasa niciun client in baza comuna;
// - in ciorna se lucreaza ca intr-o oferta (produse, preturi, „Grupă %”, cursul); statusul, documentele,
//   formularele, copierea, varianta, completarea, notitele, atasamentele, istoricul, antetul si clientul sunt
//   refuzate - apar dupa „Treci la ofertă”;
// - ciorna nu apare in lista de oferte, in numaratori, in cautare, in „Client cu mai multe oferte”, pe fisa
//   vreunui client, in sugestiile de clienti, in „Preia prețuri din oferta…”, in comenzi; o vede doar autorul -
//   nici Administratorul firmei, nici Admin general, nici cu adresa ei directa;
// - „Ciornă” creeaza ciorna pe loc; una goala nu apare in „Ciornele mele”, iar butonul o redeschide pe cea
//   goala deja existenta; „Pentru cine e” - text scurt, optional, doar pe ciorna (pct. 7);
// - „Șterge ciorna”: dispare de peste tot; nimic nu se sterge fizic din baza;
// - „Treci la ofertă”: clientul dupa regulile de la „+ Ofertă nouă”, seria si numarul urmator al contului (fara
//   gol, fara dublura la doua treceri simultane), data si cursul zilei, lista de preturi a ciornei, oferta „În
//   lucru” in lista cu aceleasi produse; raspunsul da totalul din ciorna si pe cel de la trecere (pct. 8).
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s32b@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}`, colaborator: `colaborator${S}`, faraSerie: `fara-serie${S}`, gestiune: `gestiune${S}`, contabilitate: `contabilitate${S}` };
const CAT = "/api/oferte/catalog";
const STANDARD = "Accesorii standard";
const REFUZ_CIORNA = /Treci la ofertă/;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let agent2: Agent;
let admin: Agent;
let adminGeneral: Agent;
let colaborator: Agent;
let faraSerie: Agent;
let agent1Id: string;
let firmaId: string;
let invelitori: Rand[];
let accesorii: Rand[];

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(ag);
  firmaId = (await prisma.firma.create({ data: { denumire: "Firma S32b SRL", cui: "RO3202", nrRegCom: "J3202", adresa: "Str. C 32", localitate: "Focșani", judet: "Vrancea", telefon: "0700003202", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S32b", firmaId, serieOferta: "ZBA", adaosProcent: 1 });
  agent1Id = (await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S32b", firmaId, administratorId: admin1.id, serieOferta: "ZBG", adaosProcent: 1 })).id;
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { nume: "Agent Doi S32b", firmaId, administratorId: admin1.id, serieOferta: "ZBH", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.colaborator, "COLABORATOR", { nume: "Colaborator S32b", firmaId, administratorId: admin1.id, serieOferta: "ZBK", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.faraSerie, "AGENT", { nume: "Agent Fără Serie S32b", firmaId, administratorId: admin1.id, adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { accesGeneralFirme: true });
  await creeazaUtilizatorTest(EMAIL.contabilitate, "CONTABILITATE", { accesGeneralFirme: true });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  agent2 = await autentificaAgent(app, EMAIL.agent2);
  admin = await autentificaAgent(app, EMAIL.admin1);
  adminGeneral = await autentificaAgent(app, EMAIL.adminGeneral);
  colaborator = await autentificaAgent(app, EMAIL.colaborator);
  faraSerie = await autentificaAgent(app, EMAIL.faraSerie);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
  accesorii = ((await agent.get(`${CAT}/cauta`).query({ q: "Bordur", categorie: STANDARD, finisaj: "mat", grosime: "0,50 mm" }).expect(200)).body.produse as Rand[]).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");
  expect(accesorii.length).toBeGreaterThan(0);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const t18 = () => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === "mat" && p.grosime === "0,50 mm")!;

// ciorna noua a contului (cea goala, daca are una, e redeschisa - de aceea testele o umplu inainte de a cere alta)
async function ciornaNoua(cine: Agent = agent): Promise<string> {
  const r = await cine.post("/api/oferte/ciorna").send({});
  expect([200, 201], JSON.stringify(r.body)).toContain(r.status);
  return r.body.oferta.id;
}
// T18 mat 0,50 cu panotajul dat + o bordura cu cantitatea data
async function salveaza(id: string, cantitate = "10", optiuni: { cine?: Agent; culoare?: string | null } = {}): Promise<Rand> {
  const r = await (optiuni.cine ?? agent).put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: [{ cheie: "I1", produsId: t18().id, culoare: optiuni.culoare === undefined ? "RAL 7016" : optiuni.culoare, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }],
    linii: [{ cheie: "L1", rubrica: STANDARD, produsId: accesorii[0].id, cantitate, invelitoare: "I1" }],
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
// o ciorna cu produse (nu mai e „goala”)
async function ciornaCuProduse(cine: Agent = agent, cantitate = "10"): Promise<string> {
  const id = await ciornaNoua(cine);
  await salveaza(id, cantitate, { cine });
  return id;
}
const detaliu = async (id: string, cine: Agent = agent): Promise<Rand> => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const lista = async (cine: Agent, query: Record<string, string> = {}): Promise<Rand> => (await cine.get("/api/oferte").query(query).expect(200)).body;
const ciorneleMele = async (cine: Agent = agent): Promise<Rand> => (await cine.get("/api/oferte/ciorne").expect(200)).body;
const contor = async (serie: string): Promise<number> => (await prisma.contorSerie.findUnique({ where: { serie } }))?.ultimulNumar ?? 0;
let nrClient = 0;
const clientNou = (nume: string): Rand => {
  nrClient += 1;
  return { nume, telefon: `0732 320 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Ciornei 32", localitate: "Focșani" };
};
const trece = (id: string, client: Rand, cine: Agent = agent, extra: Rand = {}) => cine.post(`/api/oferte/${id}/treci-la-oferta`).send({ client, ...extra });

describe("migrarea 31 (M15) e aditiva", () => {
  it("doar trei coloane noi pe oferta: semnul „ciorna”, momentul stergerii si „Pentru cine e”", () => {
    const sql = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../prisma/migrations/20261222120000_ciorna/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)).toEqual([
      'ALTER TABLE "oferta" ADD COLUMN "ciorna" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "ciornaStearsaLa" TIMESTAMP(3), ADD COLUMN "ciornaPentruCine" TEXT',
    ]);
  });

  it("coloanele noi intra in export (si in restaurare) fara nimic in plus", () => {
    expect(coloaneModel("Oferta").map((c) => c.name)).toEqual(expect.arrayContaining(["ciorna", "ciornaStearsaLa", "ciornaPentruCine"]));
  });
});

describe("M15 - crearea ciornei: fara client, fara numar", () => {
  it("„Ciornă” creeaza ciorna pe loc: fara numar pe seria contului, fara client nou in baza", async () => {
    const contorInainte = await contor("ZBG");
    const clientiInainte = await prisma.client.count({ where: { id: { not: ID_CLIENT_TEHNIC } } });
    const r = await agent.post("/api/oferte/ciorna").send({});
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.noua).toBe(true);
    const o = r.body.oferta as Rand;
    expect(o).toMatchObject({ ciorna: true, numarComplet: "Ciornă", status: "IN_LUCRU", pentruCine: null, ciornaGoala: true, poateModifica: true, data: dataLocala(0) });
    expect(o.curs.cursBnr).toBe("5.3485");
    const inBaza = await prisma.oferta.findUniqueOrThrow({ where: { id: o.id } });
    expect(inBaza).toMatchObject({ ciorna: true, ciornaStearsaLa: null, serie: SERIE_CIORNE, clientId: ID_CLIENT_TEHNIC, utilizatorId: agent1Id, firmaId, status: "IN_LUCRU", curenta: true });
    // numarul contului nu e atins; in baza comuna de clienti nu apare nimeni
    expect(await contor("ZBG")).toBe(contorInainte);
    expect(await prisma.client.count({ where: { id: { not: ID_CLIENT_TEHNIC } } })).toBe(clientiInainte);
    // clientul tehnic e unul singur, fara telefon si fara autor
    expect(await prisma.client.findUniqueOrThrow({ where: { id: ID_CLIENT_TEHNIC } })).toMatchObject({ telefon: null, telefonNormalizat: null, creatDeId: null });
    // ciorna nu lasa urme in jurnalul de modificari
    expect(await prisma.jurnalIntrare.count({ where: { entitate: "Oferta", entitateId: o.id } })).toBe(0);
  });

  it("ciorna goala nu apare in „Ciornele mele”, iar butonul o redeschide pe cea goala deja existenta", async () => {
    const prima = await ciornaNoua();
    expect((await ciorneleMele()).ciorne.map((c: Rand) => c.id)).not.toContain(prima);
    const r = await agent.post("/api/oferte/ciorna").send({});
    expect(r.status).toBe(200);
    expect(r.body.noua).toBe(false);
    expect(r.body.oferta.id).toBe(prima);
    expect(await prisma.oferta.count({ where: { utilizatorId: agent1Id, ciorna: true, ciornaStearsaLa: null, invelitori: { none: {} }, linii: { none: {} } } })).toBe(1);
    // cea redeschisa porneste de la ziua si cursul de azi
    await prisma.oferta.update({ where: { id: prima }, data: { data: new Date(`${dataLocala(-9)}T00:00:00Z`), cursBnr: "5.0000", cursAchizitie: "5.0500", dataCurs: new Date(`${dataLocala(-9)}T00:00:00Z`) } });
    const iar = await agent.post("/api/oferte/ciorna").send({});
    expect(iar.body.oferta).toMatchObject({ id: prima, data: dataLocala(0) });
    expect(iar.body.oferta.curs.cursBnr).toBe("5.3485");
    // cu produse nu mai e goala: urmatorul clic face alta
    await salveaza(prima);
    const alta = await agent.post("/api/oferte/ciorna").send({});
    expect(alta.status).toBe(201);
    expect(alta.body.oferta.id).not.toBe(prima);
  });

  it("„Ciornă” o au conturile care au „+ Ofertă nouă”: Administratorul, Agentul, Colaboratorul - si contul fara serie", async () => {
    for (const cine of [admin, colaborator, faraSerie]) {
      const r = await cine.post("/api/oferte/ciorna").send({});
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.oferta.ciorna).toBe(true);
    }
    for (const email of [EMAIL.adminGeneral, EMAIL.gestiune, EMAIL.contabilitate]) {
      const cine = await autentificaAgent(app, email);
      expect((await cine.post("/api/oferte/ciorna").send({})).status, email).toBe(403);
      expect((await cine.get("/api/oferte/ciorne")).status, email).toBe(403);
    }
  });

  it("seria ciornelor e rezervata: nu poate fi data niciunui cont si nu are contor de setat", async () => {
    const cont = (serieOferta: string) => ({ nume: "Cont Cu Seria Ciornelor", email: `serie-rezervata${S}`, rol: "AGENT", serieOferta, adaosProcent: 1, parolaInitiala: "parola-de-test-1234" });
    const r = await admin.post("/api/adm/con/utilizatori").send(cont(SERIE_CIORNE));
    expect(r.status).toBe(400);
    // acelasi cont, cu o serie obisnuita, se creeaza: refuzul de mai sus e al seriei
    expect((await admin.post("/api/adm/con/utilizatori").send(cont("ZBX"))).status).toBe(201);
    expect(await prisma.utilizator.count({ where: { serieOferta: SERIE_CIORNE } })).toBe(0);
    expect((await adminGeneral.put(`/api/oferte/contor/${SERIE_CIORNE}`).send({ ultimulNumar: 5 })).status).toBe(400);
  });
});

describe("M15 - in ciorna se lucreaza ca intr-o oferta", () => {
  it("produsele, pretul, „Grupă %” si cursul merg; totalul e cel al unei oferte cu aceleasi produse", async () => {
    const id = await ciornaNoua();
    const o = await salveaza(id, "10");
    expect(o).toMatchObject({ ciorna: true, ciornaGoala: false });
    expect(o.invelitori).toHaveLength(1);
    expect(o.linii.some((l: Rand) => l.produsId === accesorii[0].id)).toBe(true);
    const total = o.preturi.rezultat.totaluri.documentTotalLei;
    expect(Number(total)).toBeGreaterThan(0);
    // aceeasi oferta facuta pe drumul de azi da acelasi total
    const reala = (await agent.post("/api/oferte").send({ client: clientNou("Probă S32b Etalon") })).body.oferta.id;
    expect((await salveaza(reala, "10")).preturi.rezultat.totaluri.documentTotalLei).toBe(total);
    // tinta, „Grupă %”, reimprospatarea cursului
    const r = await agent.put(`/api/oferte/${id}/preturi`).send({ tinta: { tip: "ADAOS_PCT", valoare: "25" } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(Number(r.body.oferta.preturi.rezultat.totaluri.documentTotalLei)).toBeGreaterThan(Number(total));
    const g = await agent.put(`/api/oferte/${id}/produse`).send({ grupaPct: "5", invelitori: [{ cheie: "I1", produsId: t18().id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }], linii: [], sipci: [], zonaB: [] });
    expect(g.status, JSON.stringify(g.body)).toBe(200);
    expect(g.body.oferta.grupaPct).toBe("5");
    expect((await agent.post(`/api/oferte/${id}/curs`).send({})).status).toBe(200);
    expect((await agent.post(`/api/oferte/${id}/recalculeaza-preturi`).send({})).status).toBe(200);
    // nimic din toate acestea nu ajunge in jurnal sau in istoric
    expect(await prisma.jurnalIntrare.count({ where: { entitate: "Oferta", entitateId: id } })).toBe(0);
    expect(await prisma.ofertaIstoric.count({ where: { ofertaId: id } })).toBe(0);
  });

  it("„Pentru cine e”: text scurt, optional, doar pe ciorna; nu creeaza client", async () => {
    const id = await ciornaNoua();
    const clienti = await prisma.client.count();
    const r = await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "  dl. Popescu, Mărășești — sună joi " });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta).toMatchObject({ pentruCine: "dl. Popescu, Mărășești — sună joi", ciornaGoala: false });
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id } })).ciornaPentruCine).toBe("dl. Popescu, Mărășești — sună joi");
    expect(await prisma.client.count()).toBe(clienti);
    // cu „Pentru cine e” ciorna nu mai e goala: apare in „Ciornele mele”, cu el pe rand
    expect((await ciorneleMele()).ciorne.find((c: Rand) => c.id === id)).toMatchObject({ pentruCine: "dl. Popescu, Mărășești — sună joi", continut: null, totalLei: null });
    expect((await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "x".repeat(201) })).status).toBe(400);
    expect((await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "" })).body.oferta).toMatchObject({ pentruCine: null, ciornaGoala: true });
    // pe o oferta adevarata campul nu exista
    const reala = (await agent.post("/api/oferte").send({ client: clientNou("Probă S32b Pentru Cine") })).body.oferta.id;
    expect((await agent.put(`/api/oferte/${reala}/pentru-cine`).send({ pentruCine: "cineva" })).status).toBe(409);
    await salveaza(id); // sa nu ramana goala pentru testele urmatoare
  });
});

describe("M15 - „Ciornele mele”", () => {
  it("lista ciornelor contului: cand a fost inceputa, „Pentru cine e”, ce contine, totalul; cele mai noi sus", async () => {
    const a = await ciornaCuProduse(agent2, "4");
    await agent2.put(`/api/oferte/${a}/pentru-cine`).send({ pentruCine: "dna Ionescu, Panciu" }).expect(200);
    const b = await ciornaCuProduse(agent2, "6");
    const goala = await ciornaNoua(agent2);
    const r = await ciorneleMele(agent2);
    expect(r.numar).toBe(2);
    expect(r.ciorne.map((c: Rand) => c.id)).toEqual([b, a]);
    expect(r.ciorne.map((c: Rand) => c.id)).not.toContain(goala);
    const randA = r.ciorne[1];
    expect(randA.pentruCine).toBe("dna Ionescu, Panciu");
    expect(randA.continut).toMatch(/T18/);
    expect(randA.continut).toMatch(/mp/);
    expect(randA.totalLei).toBe((await detaliu(a, agent2)).preturi.rezultat.totaluri.documentTotalLei);
    expect(new Date(randA.inceputaLa).getTime()).toBeLessThanOrEqual(new Date(r.ciorne[0].inceputaLa).getTime());
    expect(r.ciorne[0].pentruCine).toBeNull();
    // randul nu poarta numarul tehnic si nici clientul tehnic
    expect(JSON.stringify(r)).not.toContain(SERIE_CIORNE);
    expect(JSON.stringify(r)).not.toContain(ID_CLIENT_TEHNIC);
  });

  it("fiecare cont isi vede doar ciornele lui", async () => {
    const aLui = await ciornaCuProduse(colaborator);
    expect((await ciorneleMele(colaborator)).ciorne.map((c: Rand) => c.id)).toContain(aLui);
    for (const cine of [agent, agent2, admin]) expect((await ciorneleMele(cine)).ciorne.map((c: Rand) => c.id)).not.toContain(aLui);
  });
});

describe("M15 - ciorna o vede doar autorul, nici cu adresa ei directa", () => {
  it("alt agent, Administratorul firmei si Admin general primesc „nu exista”; nici modificarea, nici stergerea nu merg", async () => {
    const id = await ciornaCuProduse(agent);
    expect((await agent.get(`/api/oferte/${id}`)).status).toBe(200);
    for (const cine of [agent2, admin, adminGeneral, colaborator]) {
      expect((await cine.get(`/api/oferte/${id}`)).status).toBe(404);
      expect((await cine.put(`/api/oferte/${id}/produse`).send({ grupaPct: "0", invelitori: [], linii: [], sipci: [], zonaB: [] })).status).toBe(404);
      expect((await cine.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "al meu" })).status).toBe(404);
      expect((await cine.delete(`/api/oferte/${id}/ciorna`)).status).toBe(404);
      expect((await trece(id, clientNou("Probă S32b Străin"), cine)).status).toBe(404);
      expect((await cine.get(`/api/oferte/${id}/documente`)).status).toBe(404);
    }
    const d = await detaliu(id);
    expect(d).toMatchObject({ ciorna: true, pentruCine: null });
    expect(d.invelitori).toHaveLength(1);
  });
});

describe("M15 - ciorna e in afara listelor, a numaratorilor si a cautarii", () => {
  it("lista de oferte si numaratorile nu o vad: nici autorul, nici Administratorul firmei, nici Admin general", async () => {
    const inainte = { agent: await lista(agent), admin: await lista(admin, { agent: "toate" }), general: await lista(adminGeneral, { firmaId }) };
    const id = await ciornaCuProduse(agent);
    const altaId = await ciornaCuProduse(agent);
    for (const [cine, q, cheie] of [[agent, {}, "agent"], [admin, { agent: "toate" }, "admin"], [adminGeneral, { firmaId }, "general"]] as const) {
      const r = await lista(cine, q);
      expect(r.numaratori, cheie).toEqual(inainte[cheie].numaratori);
      expect(r.total, cheie).toBe(inainte[cheie].total);
      const ids = r.oferte.flatMap((o: Rand) => [o.id, ...(o.completari ?? []).map((c: Rand) => c.id)]);
      expect(ids, cheie).not.toContain(id);
      expect(ids, cheie).not.toContain(altaId);
      expect(JSON.stringify(r), cheie).not.toContain(SERIE_CIORNE);
    }
    // filtrul „În lucru” (ciorna e tinuta in baza ca „În lucru”) si cautarea dupa seria tehnica sau dupa clientul tehnic
    const tehnic = await prisma.client.findUniqueOrThrow({ where: { id: ID_CLIENT_TEHNIC } });
    const cautari: Record<string, string>[] = [{ status: "IN_LUCRU" }, { q: SERIE_CIORNE }, { q: `${SERIE_CIORNE}-0001` }, { q: tehnic.nume }, { q: tehnic.nume.slice(0, 5) }];
    for (const q of cautari) {
      for (const cine of [agent, adminGeneral]) {
        const r = await lista(cine, q);
        expect(r.oferte.map((o: Rand) => o.id), JSON.stringify(q)).not.toContain(id);
        expect(r.oferte.every((o: Rand) => o.client.id !== ID_CLIENT_TEHNIC), JSON.stringify(q)).toBe(true);
      }
    }
    // „Client cu mai multe oferte” (Admin general): clientul tehnic are multe ciorne, dar nu e client
    const multipli = await lista(adminGeneral, { clientMultiplu: "da" });
    expect(multipli.oferte.every((o: Rand) => o.client.id !== ID_CLIENT_TEHNIC)).toBe(true);
  });

  it("clientul tehnic nu apare in sugestiile de clienti si nu are fisa", async () => {
    await ciornaCuProduse(agent);
    const tehnic = await prisma.client.findUniqueOrThrow({ where: { id: ID_CLIENT_TEHNIC } });
    for (const cine of [agent, admin, adminGeneral]) {
      for (const query of [{ q: tehnic.nume.slice(0, 5) }, { q: tehnic.nume }, { nume: tehnic.nume.slice(0, 5) }, { nume: tehnic.nume }]) {
        const r = await cine.get("/api/clienti").query(query).expect(200);
        expect(r.body.clienti.map((c: Rand) => c.id), JSON.stringify(query)).not.toContain(ID_CLIENT_TEHNIC);
      }
      expect((await cine.get(`/api/clienti/${ID_CLIENT_TEHNIC}`)).status).toBe(404);
      expect((await cine.delete(`/api/clienti/${ID_CLIENT_TEHNIC}/campuri/adresa`)).status).toBe(404);
    }
    // nici ales cu mana ca „client existent” la o oferta noua: oferta primeste un client nou, al ei
    const r = await agent.post("/api/oferte").send({ client: { nume: "Probă S32b Ales Tehnic", adresa: "Str. Ciornei 1", localitate: "Focșani" }, clientExistentId: ID_CLIENT_TEHNIC });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.oferta.client.id).not.toBe(ID_CLIENT_TEHNIC);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: ID_CLIENT_TEHNIC } })).nume).toBe(tehnic.nume);
  });

  it("„Preia prețuri din oferta…” si legarea ca completare nu vad ciornele; ciorna nu are comanda", async () => {
    const ciorna = await ciornaCuProduse(agent);
    const reala = (await agent.post("/api/oferte").send({ client: clientNou("Probă S32b Preluare") })).body.oferta.id;
    await salveaza(reala);
    const surse = (await agent.get(`/api/oferte/${reala}/surse-preluare`).expect(200)).body.oferte as Rand[];
    expect(surse.map((s) => s.id)).not.toContain(ciorna);
    expect(JSON.stringify(surse)).not.toContain(SERIE_CIORNE);
    expect((await agent.post(`/api/oferte/${reala}/preia-preturi`).send({ sursaId: ciorna })).status).toBe(404);
    expect((await agent.put(`/api/oferte/${reala}/completare-la`).send({ ofertaId: ciorna, motiv: "Altele" })).status).toBe(404);
    expect(await prisma.comanda.count({ where: { ofertaId: ciorna } })).toBe(0);
    const comenzi = (await admin.get("/api/comenzi").expect(200)).body;
    expect(JSON.stringify(comenzi)).not.toContain(ciorna);
  });
});

describe("M15 - pe ciorna nu exista statusuri, documente, formulare, copie, varianta, completare, notite", () => {
  it("fiecare e refuzata cu trimiterea la „Treci la ofertă”; ciorna ramane neatinsa", async () => {
    const id = await ciornaCuProduse(agent);
    const inainte = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    const cereri: [string, () => Promise<{ status: number; body: Rand }>][] = [
      ["statusul", () => agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" })],
      ["PDF-ul", () => agent.post(`/api/oferte/${id}/documente`).send({ tip: "OFERTA" })],
      ["lista documentelor", () => agent.get(`/api/oferte/${id}/documente`)],
      ["formularele Bilka", () => agent.post(`/api/oferte/${id}/formulare-bilka`).send({})],
      ["copierea", () => agent.post(`/api/oferte/${id}/copie`).send({})],
      ["varianta", () => agent.post(`/api/oferte/${id}/varianta`).send({})],
      ["versiunea curenta", () => agent.put(`/api/oferte/${id}/curenta`).send({})],
      ["completarea", () => agent.post(`/api/oferte/${id}/completare`).send({ motiv: "Altele" })],
      ["legarea ca completare", () => agent.put(`/api/oferte/${id}/completare-la`).send({ ofertaId: id, motiv: "Altele" })],
      ["sursele de preluare", () => agent.get(`/api/oferte/${id}/surse-preluare`)],
      ["preluarea preturilor", () => agent.post(`/api/oferte/${id}/preia-preturi`).send({ sursaId: id })],
      ["renuntarea la preluare", () => agent.post(`/api/oferte/${id}/renunta-preluare`).send({ tinta: { tip: "ADAOS_PCT", valoare: "20" } })],
      ["notitele (citire)", () => agent.get(`/api/oferte/${id}/notite`)],
      ["notitele (scriere)", () => agent.post(`/api/oferte/${id}/notite`).send({ text: "o notiță" })],
      ["atasamentele", () => agent.get(`/api/oferte/${id}/atasamente`)],
      ["istoricul", () => agent.get(`/api/oferte/${id}/istoric`)],
      ["antetul", () => agent.put(`/api/oferte/${id}/antet`).send({ note: "ceva" })],
      ["clientul", () => agent.put(`/api/oferte/${id}/client`).send({ nume: "Client Pe Ciornă", adresa: "Str. X 1" })],
      ["montatorul", () => agent.put(`/api/oferte/${id}/montator`).send({})],
      ["livrarea de la Bilka", () => agent.put(`/api/oferte/${id}/livrare-bilka`).send({ livrareBilka: "DEPOZIT" })],
      ["locatia lucrarii", () => agent.put(`/api/oferte/${id}/locatie`).send({ text: "45.69750, 27.18400" })],
    ];
    for (const [ce, cerere] of cereri) {
      const r = await cerere();
      expect(r.status, ce).toBe(409);
      expect(r.body.eroare, ce).toMatch(REFUZ_CIORNA);
    }
    const dupa = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    expect({ ...dupa, updatedAt: null }).toEqual({ ...inainte, updatedAt: null });
    expect(await prisma.ofertaDocument.count({ where: { ofertaId: id } })).toBe(0);
    expect(await prisma.ofertaNotita.count({ where: { ofertaId: id } })).toBe(0);
    expect(await prisma.oferta.count({ where: { serie: SERIE_CIORNE, numar: inainte.numar } })).toBe(1); // nicio varianta
    expect(await prisma.client.count({ where: { nume: "Client Pe Ciornă" } })).toBe(0);
  });
});

describe("M15 - „Șterge ciorna”", () => {
  it("ciorna dispare de peste tot, si pentru autor; in baza nu se sterge nimic", async () => {
    const id = await ciornaCuProduse(agent);
    const cuProduse = (await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "de șters" }).expect(200)).body.oferta as Rand;
    const r = await agent.delete(`/api/oferte/${id}/ciorna`);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body).toEqual({ stearsa: true });
    expect((await ciorneleMele()).ciorne.map((c: Rand) => c.id)).not.toContain(id);
    expect((await agent.get(`/api/oferte/${id}`)).status).toBe(404);
    expect((await agent.put(`/api/oferte/${id}/produse`).send({ grupaPct: "0", invelitori: [], linii: [], sipci: [], zonaB: [] })).status).toBe(404);
    expect((await agent.delete(`/api/oferte/${id}/ciorna`)).status).toBe(404);
    expect((await trece(id, clientNou("Probă S32b Ștearsă"))).status).toBe(404);
    expect((await lista(agent)).oferte.map((o: Rand) => o.id)).not.toContain(id);
    // nimic nu se sterge fizic: randul, produsele si „Pentru cine e” raman, marcate
    const inBaza = await prisma.oferta.findUniqueOrThrow({ where: { id }, include: { invelitori: true, linii: true } });
    expect(inBaza.ciorna).toBe(true);
    expect(inBaza.ciornaStearsaLa).toBeInstanceOf(Date);
    expect(inBaza.ciornaPentruCine).toBe("de șters");
    expect(inBaza.invelitori).toHaveLength(1);
    expect(inBaza.linii.map((l) => l.id).sort()).toEqual(cuProduse.linii.map((l: Rand) => l.id).sort());
    expect(inBaza.linii.length).toBeGreaterThan(0);
    // ciorna stearsa nu mai e „cea goala” de redeschis si nu se numara
    const goala = await ciornaNoua();
    await agent.delete(`/api/oferte/${goala}/ciorna`).expect(200);
    expect(await ciornaNoua()).not.toBe(goala);
  });

  it("ofertele nu se sterg: ruta stergerii refuza o oferta adevarata („În lucru” ramane cum e)", async () => {
    const reala = (await agent.post("/api/oferte").send({ client: clientNou("Probă S32b Nu Se Șterge") })).body.oferta.id;
    const r = await agent.delete(`/api/oferte/${reala}/ciorna`);
    expect(r.status).toBe(409);
    expect(r.body.eroare).toMatch(/doar ciornele/);
    expect((await detaliu(reala)).status).toBe("IN_LUCRU");
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id: reala } })).ciornaStearsaLa).toBeNull();
  });
});

describe("M15 - „Treci la ofertă”", () => {
  it("clientul nou, seria si numarul urmator al contului, oferta „În lucru” in lista, cu aceleasi produse", async () => {
    const id = await ciornaCuProduse(agent, "7");
    await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "dl. Popescu — sună joi" }).expect(200);
    const inCiorna = await detaliu(id);
    const numarInainte = await contor("ZBG");
    const listaInainte = await lista(agent);
    const client = clientNou("Probă S32b Trecere");
    const r = await trece(id, client, agent, { antet: { sursaClient: "Recomandare" } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const o = r.body.oferta as Rand;
    expect(o).toMatchObject({ id, ciorna: false, pentruCine: null, serie: "ZBG", numar: numarInainte + 1, numarComplet: `ZBG-${String(numarInainte + 1).padStart(4, "0")}`, status: "IN_LUCRU", data: dataLocala(0), adresaLucrarii: "Str. Ciornei 32", localitate: "Focșani", sursaClient: "Recomandare", poateModifica: true });
    expect(o.client).toMatchObject({ nume: "Probă S32b Trecere", telefon: client.telefon, adresa: "Str. Ciornei 32", localitate: "Focșani" });
    expect(o.client.id).not.toBe(ID_CLIENT_TEHNIC);
    // aceleasi produse si acelasi total (aceeasi zi, acelasi curs)
    expect(o.invelitori.map((i: Rand) => i.id)).toEqual(inCiorna.invelitori.map((i: Rand) => i.id));
    expect(o.linii.map((l: Rand) => [l.id, l.cantitate])).toEqual(inCiorna.linii.map((l: Rand) => [l.id, l.cantitate]));
    expect(o.preturi.rezultat.totaluri.documentTotalLei).toBe(inCiorna.preturi.rezultat.totaluri.documentTotalLei);
    // S33, oprirea 4 (BUG-36): raspunsul spune si ce s-a schimbat la trecere - cursul, lista de preturi
    expect(r.body.trecere).toEqual({ totalCiornaLei: inCiorna.preturi.rezultat.totaluri.documentTotalLei, totalLei: o.preturi.rezultat.totaluri.documentTotalLei, cursSchimbat: false, listaSchimbata: false });
    // contorul a crescut cu exact unu; oferta e in lista si in numaratori; nu mai e in „Ciornele mele”
    expect(await contor("ZBG")).toBe(numarInainte + 1);
    const listaDupa = await lista(agent);
    expect(listaDupa.total).toBe(listaInainte.total + 1);
    expect(listaDupa.numaratori.inLucru).toBe(listaInainte.numaratori.inLucru + 1);
    expect(listaDupa.oferte[0]).toMatchObject({ id, numarComplet: o.numarComplet, status: "IN_LUCRU" });
    expect(listaDupa.oferte[0].client.nume).toBe("Probă S32b Trecere");
    expect((await ciorneleMele()).ciorne.map((c: Rand) => c.id)).not.toContain(id);
    // in baza: semnul scos, clientul adevarat; „creata” in jurnal, o singura data
    const inBaza = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    expect(inBaza).toMatchObject({ ciorna: false, ciornaStearsaLa: null, serie: "ZBG", numar: numarInainte + 1, clientId: o.client.id });
    expect(await prisma.jurnalIntrare.count({ where: { entitate: "Oferta", entitateId: id, actiune: "creare" } })).toBe(1);
    // de aici e o oferta ca oricare alta: o vede si Administratorul firmei; statusul si PDF-ul merg
    expect((await admin.get(`/api/oferte/${id}`)).status).toBe(200);
    expect((await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" })).status).toBe(200);
    expect((await agent.post(`/api/oferte/${id}/documente`).send({ tip: "OFERTA" })).status).toBe(201);
    // si nu se mai poate trece sau sterge ca o ciorna
    expect((await trece(id, clientNou("Probă S32b A Doua Oară"))).status).toBe(409);
    expect((await agent.delete(`/api/oferte/${id}/ciorna`)).status).toBe(409);
  });

  // S33, oprirea 4 (BUG-36; „Decizii la planul S33” pct. 11 - se schimba alegerea 4 de la planul S32): la trecere,
  // oferta trece si pe lista de preturi ACTIVA. Aici lista nu s-a schimbat de la inceperea ciornei, deci ramane
  // aceeasi; raspunsul spune ce s-a schimbat (cursul - da, lista - nu). Lista schimbata: ofe-s33e.test.ts.
  it("data si cursul zilei, lista de preturi activa; raspunsul da totalul din ciorna si pe cel de la trecere, si ce s-a schimbat", async () => {
    const id = await ciornaCuProduse(agent, "9");
    // ciorna inceputa acum zece zile, pe alt curs
    await prisma.oferta.update({ where: { id }, data: { data: new Date(`${dataLocala(-10)}T00:00:00Z`), cursBnr: "5.0000", cursAchizitie: "5.0500", dataCurs: new Date(`${dataLocala(-10)}T00:00:00Z`), sursaCurs: "test vechi" } });
    const inCiorna = await detaliu(id);
    expect(inCiorna.curs.cursBnr).toBe("5.0000");
    const listaPret = (await prisma.oferta.findUniqueOrThrow({ where: { id } })).listaPretId;
    const r = await trece(id, clientNou("Probă S32b Curs"));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta).toMatchObject({ data: dataLocala(0) });
    // (pana la 13:00 cursul zilei e cel publicat in ziua precedenta: data cursului e azi sau ieri, dupa ora)
    expect(r.body.oferta.curs.cursBnr).toBe("5.3485");
    expect([dataLocala(0), dataLocala(-1)]).toContain(r.body.oferta.curs.dataCurs);
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id } })).listaPretId).toBe(listaPret);
    const [inainte, dupa] = [inCiorna.preturi.rezultat.totaluri.documentTotalLei, r.body.oferta.preturi.rezultat.totaluri.documentTotalLei];
    expect(Number(dupa)).toBeGreaterThan(Number(inainte));
    expect(r.body.trecere).toEqual({ totalCiornaLei: inainte, totalLei: dupa, cursSchimbat: true, listaSchimbata: false });
  });

  it("clientul dupa regulile de la „+ Ofertă nouă”: telefonul unui client existent leaga oferta de el; numele si adresa sunt obligatorii", async () => {
    const existent = clientNou("Probă S32b Client Vechi");
    const veche = (await agent.post("/api/oferte").send({ client: existent })).body.oferta;
    const id = await ciornaCuProduse(agent);
    const clienti = await prisma.client.count();
    const r = await trece(id, { nume: "Probă S32b Client Vechi", telefon: existent.telefon, adresa: "Str. Altei Lucrări 5", localitate: "Adjud" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.client.id).toBe(veche.client.id);
    expect(r.body.oferta).toMatchObject({ adresaLucrarii: "Str. Altei Lucrări 5", localitate: "Adjud" });
    expect(await prisma.client.count()).toBe(clienti);
    // fara nume / fara adresa: refuzata, ciorna ramane ciorna, numarul nu se consuma
    const alta = await ciornaCuProduse(agent);
    const numar = await contor("ZBG");
    for (const client of [{ nume: "", adresa: "Str. X 1" }, { nume: "Probă S32b Fără Adresă", adresa: "" }, { adresa: "Str. X 1" }]) {
      const refuz = await trece(alta, client);
      expect(refuz.status, JSON.stringify(client)).toBe(400);
    }
    expect((await trece(alta, undefined as unknown as Rand)).status).toBe(400);
    expect(await contor("ZBG")).toBe(numar);
    expect((await detaliu(alta)).ciorna).toBe(true);
    expect(await prisma.client.count({ where: { nume: "Probă S32b Fără Adresă" } })).toBe(0);
  });

  it("contul fara serie face ciorne, iar „Treci la ofertă” ii da mesajul de azi; ciorna ramane", async () => {
    const id = await ciornaCuProduse(faraSerie);
    const clienti = await prisma.client.count();
    const r = await trece(id, clientNou("Probă S32b Fără Serie"), faraSerie);
    expect(r.status).toBe(400);
    expect(r.body.eroare).toBe("Contul nu are serie de ofertă; Administratorul o setează în Utilizatori");
    expect((await detaliu(id, faraSerie)).ciorna).toBe(true);
    expect(await prisma.client.count()).toBe(clienti);
  });

  it("numarul urmator, fara gol si fara dublura: doua ciorne trecute deodata; aceeasi ciorna trecuta de doua ori deodata", async () => {
    const [a, b] = [await ciornaCuProduse(agent, "3"), await ciornaCuProduse(agent, "5")];
    const numar = await contor("ZBG");
    const [ra, rb] = await Promise.all([trece(a, clientNou("Probă S32b Deodată A")), trece(b, clientNou("Probă S32b Deodată B"))]);
    expect([ra.status, rb.status]).toEqual([200, 200]);
    expect([ra.body.oferta.numar, rb.body.oferta.numar].sort((x, y) => x - y)).toEqual([numar + 1, numar + 2]);
    expect(await contor("ZBG")).toBe(numar + 2);
    // aceeasi ciorna, doua treceri simultane: una singura reuseste, un singur numar consumat, un singur client
    const c = await ciornaCuProduse(agent, "4");
    const [r1, r2] = await Promise.all([trece(c, { nume: "Probă S32b De Două Ori", adresa: "Str. Ciornei 9" }), trece(c, { nume: "Probă S32b De Două Ori", adresa: "Str. Ciornei 9" })]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect(await contor("ZBG")).toBe(numar + 3);
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id: c } })).numar).toBe(numar + 3);
    expect(await prisma.client.count({ where: { nume: "Probă S32b De Două Ori" } })).toBe(1);
    expect(await prisma.oferta.count({ where: { serie: "ZBG", numar: { gt: numar } } })).toBe(3);
  });

  it("merge si cu o ciorna oprita (invelitoare fara culoare): oprirea ramane pe oferta, ca la orice oferta salvata", async () => {
    const id = await ciornaNoua();
    await salveaza(id, "10", { culoare: null });
    const r = await trece(id, clientNou("Probă S32b Oprită"));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.ciorna).toBe(false);
    expect(r.body.oferta.invelitoriFaraCuloare).toHaveLength(1);
    const status = await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" });
    expect(status.status).not.toBe(200);
  });

  it("si ciorna goala trece (clientul si numarul, fara produse)", async () => {
    const id = await ciornaNoua();
    const r = await trece(id, clientNou("Probă S32b Goală"));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta).toMatchObject({ ciorna: false, status: "IN_LUCRU" });
    // S33, oprirea 4 (BUG-36): raspunsul spune si ce s-a schimbat la trecere - cursul, lista de preturi
    expect(r.body.trecere).toEqual({ totalCiornaLei: null, totalLei: null, cursSchimbat: false, listaSchimbata: false });
  });
});

describe("datele lasate pentru verificarea din browser", () => {
  it("contul „agent1” are doua ciorne cu produse (una cu „Pentru cine e”) si nicio ciorna goala; „agent2” are ciornele lui", async () => {
    for (const c of (await ciorneleMele()).ciorne as Rand[]) await agent.delete(`/api/oferte/${c.id}/ciorna`).expect(200);
    const goala = await ciornaNoua();
    await agent.delete(`/api/oferte/${goala}/ciorna`).expect(200);
    const a = await ciornaCuProduse(agent, "12");
    await agent.put(`/api/oferte/${a}/pentru-cine`).send({ pentruCine: "dl. Popescu, Mărășești — sună joi" }).expect(200);
    await ciornaCuProduse(agent, "20");
    expect((await ciorneleMele()).numar).toBe(2);
    expect((await ciorneleMele(agent2)).numar).toBeGreaterThan(0);
  });
});
