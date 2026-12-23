import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S32, oprirea 3 (docs/MODIFICARI-S32.md v1.5, M15 - ciorna, partea 2; „Decizii la planul S32” pct. 6, 7, 8):
// fereastra „Treci la ofertă” arata, inainte de trecere, CE PRIMESTE OFERTA - numarul urmator pe seria contului,
// data si cursul zilei, daca preturile se recalculeaza (cursul ciornei fata de cel de azi) - si reaminteste
// „Pentru cine e”. Citirea nu consuma niciun numar si nu schimba nimic; trecerea propriu-zisa (regula de la
// oprirea 2, tests/ofe-s32b.test.ts) da exact numarul aratat. Contul fara serie isi afla mesajul inainte sa
// completeze clientul. Ciorna altui cont nu se vede nici aici.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s32c@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}`, faraSerie: `fara-serie${S}` };
const CAT = "/api/oferte/catalog";
const STANDARD = "Accesorii standard";
const FARA_SERIE = "Contul nu are serie de ofertă; Administratorul o setează în Utilizatori";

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
let faraSerie: Agent;
let invelitori: Rand[];
let accesorii: Rand[];

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(ag);
  const firmaId = (await prisma.firma.create({ data: { denumire: "Firma S32c SRL", cui: "RO3203", nrRegCom: "J3203", adresa: "Str. C 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003203", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S32c", firmaId, serieOferta: "ZCA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S32c", firmaId, administratorId: admin1.id, serieOferta: "ZCG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { nume: "Agent Doi S32c", firmaId, administratorId: admin1.id, serieOferta: "ZCH", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.faraSerie, "AGENT", { nume: "Agent Fără Serie S32c", firmaId, administratorId: admin1.id, adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  agent2 = await autentificaAgent(app, EMAIL.agent2);
  admin = await autentificaAgent(app, EMAIL.admin1);
  adminGeneral = await autentificaAgent(app, EMAIL.adminGeneral);
  faraSerie = await autentificaAgent(app, EMAIL.faraSerie);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
  accesorii = ((await agent.get(`${CAT}/cauta`).query({ q: "Bordur", categorie: STANDARD, finisaj: "mat", grosime: "0,50 mm" }).expect(200)).body.produse as Rand[]).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");
  expect(accesorii.length).toBeGreaterThan(0);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const t18 = () => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === "mat" && p.grosime === "0,50 mm")!;

async function ciornaCuProduse(cine: Agent = agent, cantitate = "10"): Promise<string> {
  const c = await cine.post("/api/oferte/ciorna").send({});
  expect([200, 201], JSON.stringify(c.body)).toContain(c.status);
  const id: string = c.body.oferta.id;
  const r = await cine.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: [{ cheie: "I1", produsId: t18().id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }],
    linii: [{ cheie: "L1", rubrica: STANDARD, produsId: accesorii[0].id, cantitate, invelitoare: "I1" }],
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return id;
}
// ciorna inceputa acum zece zile, pe alt curs
const peCursVechi = (id: string) =>
  prisma.oferta.update({ where: { id }, data: { data: new Date(`${dataLocala(-10)}T00:00:00Z`), cursBnr: "5.0000", cursAchizitie: "5.0500", dataCurs: new Date(`${dataLocala(-10)}T00:00:00Z`), sursaCurs: "test vechi" } });
const ceVaPrimi = (id: string, cine: Agent = agent) => cine.get(`/api/oferte/${id}/treci-la-oferta`);
const contor = async (serie: string): Promise<number> => (await prisma.contorSerie.findUnique({ where: { serie } }))?.ultimulNumar ?? 0;
const numarul = (serie: string, n: number) => `${serie}-${String(n).padStart(4, "0")}`;
let nrClient = 0;
const clientNou = (nume: string): Rand => {
  nrClient += 1;
  return { nume, telefon: `0733 320 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Trecerii 33", localitate: "Focșani" };
};
const trece = (id: string, client: Rand, cine: Agent = agent) => cine.post(`/api/oferte/${id}/treci-la-oferta`).send({ client });

describe("M15 - fereastra „Treci la ofertă”: ce primeste oferta", () => {
  it("numarul urmator pe seria contului, data si cursul zilei, „Pentru cine e” si totalul din ciorna", async () => {
    const id = await ciornaCuProduse(agent, "11");
    await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "dna Ionescu, Panciu — revine luni" }).expect(200);
    const ultimul = await contor("ZCG");
    const r = await ceVaPrimi(id);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const total = (await agent.get(`/api/oferte/${id}`).expect(200)).body.oferta.preturi.rezultat.totaluri.documentTotalLei;
    expect(r.body.trecere).toEqual({
      numarComplet: numarul("ZCG", ultimul + 1),
      faraSerie: null,
      data: dataLocala(0),
      cursBnr: "5.3485",
      // (pana la 13:00 cursul zilei e cel publicat in ziua precedenta: data cursului e azi sau ieri, dupa ora)
      dataCurs: expect.stringMatching(new RegExp(`^(${dataLocala(0)}|${dataLocala(-1)})$`)),
      avertizareCurs: null,
      cursCiorna: "5.3485",
      cursSchimbat: false,
      // S33, oprirea 4 (BUG-36): si daca lista de preturi activa ar schimba vreun pret de baza al ciornei
      listaSchimbata: false,
      pentruCine: "dna Ionescu, Panciu — revine luni",
      totalCiornaLei: total,
      // S33, pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12): si totalul de DUPA trecere, calculat
      // doar in citire - aici cursul si lista sunt aceleasi, deci e totalul din ciorna
      totalDupaLei: total,
    });
  });

  it("citirea nu consuma niciun numar si nu schimba ciorna; trecerea da exact numarul aratat", async () => {
    const id = await ciornaCuProduse(agent, "12");
    const ultimul = await contor("ZCG");
    const inainte = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    const a = (await ceVaPrimi(id).expect(200)).body.trecere;
    const b = (await ceVaPrimi(id).expect(200)).body.trecere;
    expect(b).toEqual(a);
    expect(await contor("ZCG")).toBe(ultimul);
    expect(await prisma.oferta.findUniqueOrThrow({ where: { id } })).toEqual(inainte);
    const r = await trece(id, clientNou("Probă S32c Număr"));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.numarComplet).toBe(a.numarComplet);
    expect(await contor("ZCG")).toBe(ultimul + 1);
  });

  it("ciorna inceputa pe alt curs: fereastra spune ca preturile se recalculeaza, cu cursul ciornei alaturi", async () => {
    const id = await ciornaCuProduse(agent, "13");
    await peCursVechi(id);
    const r = (await ceVaPrimi(id).expect(200)).body.trecere;
    expect(r).toMatchObject({ cursBnr: "5.3485", cursCiorna: "5.0000", cursSchimbat: true, data: dataLocala(0) });
    // totalul aratat e cel din ciorna, pe cursul ei; dupa trecere e altul, iar raspunsul le da pe amandoua
    const t = await trece(id, clientNou("Probă S32c Curs"));
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    expect(t.body.trecere.totalCiornaLei).toBe(r.totalCiornaLei);
    expect(Number(t.body.trecere.totalLei)).toBeGreaterThan(Number(r.totalCiornaLei));
    // S33, pasul scurt de dupa oprirea 4 (pct. 12): fereastra arata INAINTE totalul de dupa trecere - exact cel
    // pe care il are oferta imediat dupa
    expect(r.totalDupaLei).toBe(t.body.trecere.totalLei);
  });

  it("pe acelasi curs, totalul de dupa trecere e cel din ciorna", async () => {
    const id = await ciornaCuProduse(agent, "14");
    const r = (await ceVaPrimi(id).expect(200)).body.trecere;
    const t = await trece(id, clientNou("Probă S32c Același Curs"));
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    // S33, oprirea 4 (BUG-36): raspunsul spune si ce s-a schimbat la trecere - cursul, lista de preturi
    expect(t.body.trecere).toEqual({ totalCiornaLei: r.totalCiornaLei, totalLei: r.totalCiornaLei, cursSchimbat: false, listaSchimbata: false });
  });

  it("ciorna fara produse: fara total; „Pentru cine e” necompletat ramane gol", async () => {
    const c = await agent.post("/api/oferte/ciorna").send({});
    const r = (await ceVaPrimi(c.body.oferta.id).expect(200)).body.trecere;
    expect(r).toMatchObject({ pentruCine: null, totalCiornaLei: null, faraSerie: null });
    await agent.delete(`/api/oferte/${c.body.oferta.id}/ciorna`).expect(200);
  });

  it("contul fara serie isi afla mesajul de azi inainte sa completeze clientul; nu i se arata niciun numar", async () => {
    const id = await ciornaCuProduse(faraSerie, "15");
    const r = (await ceVaPrimi(id, faraSerie).expect(200)).body.trecere;
    expect(r).toMatchObject({ numarComplet: null, faraSerie: FARA_SERIE, data: dataLocala(0), cursBnr: "5.3485" });
  });

  it("ciorna altui cont nu se vede nici aici; nici cea stearsa; o oferta adevarata nu are ce trece", async () => {
    const id = await ciornaCuProduse(agent, "16");
    for (const cine of [agent2, admin, adminGeneral]) {
      const r = await ceVaPrimi(id, cine);
      expect(r.status).toBe(404);
      expect(r.body.eroare).toBe("Oferta nu există");
    }
    await agent.delete(`/api/oferte/${id}/ciorna`).expect(200);
    expect((await ceVaPrimi(id)).status).toBe(404);
    const alta = await ciornaCuProduse(agent, "17");
    const t = await trece(alta, clientNou("Probă S32c Ofertă"));
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    const r = await ceVaPrimi(alta);
    expect(r.status).toBe(409);
    expect(r.body.eroare).toMatch(/nu e ciornă/);
  });

  it("dupa trecere „Pentru cine e” nu mai e pe oferta", async () => {
    const id = await ciornaCuProduse(agent, "18");
    await agent.put(`/api/oferte/${id}/pentru-cine`).send({ pentruCine: "dl. Stan — vine sâmbătă" }).expect(200);
    const t = await trece(id, clientNou("Probă S32c Pentru Cine"));
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    expect(t.body.oferta).toMatchObject({ ciorna: false, pentruCine: null, status: "IN_LUCRU" });
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id } })).ciornaPentruCine).toBeNull();
  });
});

describe("datele lasate pentru verificarea din browser", () => {
  it("„agent1”: un client existent si trei ciorne (doua pe curs vechi, cu „Pentru cine e”); contul fara serie: o ciorna", async () => {
    for (const cine of [agent, faraSerie]) {
      for (const c of (await cine.get("/api/oferte/ciorne").expect(200)).body.ciorne as Rand[]) await cine.delete(`/api/oferte/${c.id}/ciorna`).expect(200);
    }
    // clientul existent al contului (propus in fereastra pe telefon si pe nume)
    const o = await agent.post("/api/oferte").send({ client: { nume: "Popescu Ion S32c", telefon: "0744 320 033", adresa: "Str. Viilor nr. 12", localitate: "Golești" }, antet: { data: dataLocala(0) } });
    expect(o.status, JSON.stringify(o.body)).toBe(201);
    const veche = await ciornaCuProduse(agent, "21");
    await agent.put(`/api/oferte/${veche}/pentru-cine`).send({ pentruCine: "dl. Popescu, Golești — sună joi" }).expect(200);
    await peCursVechi(veche);
    await ciornaCuProduse(agent, "22");
    // a doua ciorna pe curs vechi: pentru verificarea de pe telefon a mesajelor de dupa trecere (BUG-35)
    const veche2 = await ciornaCuProduse(agent, "24");
    await agent.put(`/api/oferte/${veche2}/pentru-cine`).send({ pentruCine: "dna Ionescu, Panciu — revine luni" }).expect(200);
    await peCursVechi(veche2);
    await ciornaCuProduse(faraSerie, "23");
    expect((await agent.get("/api/oferte/ciorne").expect(200)).body.numar).toBe(3);
    expect((await faraSerie.get("/api/oferte/ciorne").expect(200)).body.numar).toBe(1);
    expect((await ceVaPrimi(veche).expect(200)).body.trecere).toMatchObject({ cursSchimbat: true, pentruCine: "dl. Popescu, Golești — sună joi" });
  });
});
