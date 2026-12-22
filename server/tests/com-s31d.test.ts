import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { coloaneModel } from "../src/modules/adm/exportDate.js";
import { citesteCsvOptiuni, incarcaOptiuniListe, LISTE_OPTIUNI, optiunileListei } from "../src/modules/adm/optiuniListe.js";
import { dateFisa, htmlFisa } from "../src/modules/com/fisaSoferului.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S31, oprirea 4 (docs/MODIFICARI-S31.md v1.9, M16 si M17; „Decizii la planul S31” pct. 2, 10, 11, 16):
// - M16: metoda de plata. Lista (numerar · card · transfer bancar (OP)) sta in lista de referinta "metoda_plata",
//   nu in cod. Metoda se alege pe FIECARE suma incasata (la notare si la confirmarea unei incasari propuse) si,
//   separat, pe COMANDA - pentru ce a ramas de platit: optionala, pusa la „Comandat” sau dupa, de agentul comenzii
//   si de Administratorul firmei, cu istoric; la comanda manuala la introducere. Fisa soferului: numerar -> „de
//   incasat”, mare; card / transfer -> „rest … — nu se incaseaza la livrare”; fara metoda -> ca pana acum.
// - M17: felul incasarii (avans · plata partiala · rest de plata), fix: completeaza singur „ce reprezinta”; fara
//   fel, textul ramane obligatoriu; avansul propus la „Comandat” primeste singur felul „Avans”.
// - migrarea 29: trei coloane noi, optionale; incasarile si comenzile de pana acum raman neatinse.
// Nu se ating: statusul incasarii (din sumele confirmate), cine noteaza / confirma / anuleaza, motorul.

const app = creeazaApp();
const S = "-s31d@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}`, colab: `colab${S}`, admin2: `admin2${S}`, contabil: `contabil${S}`, gestiune: `gestiune${S}` };
const NUMERAR = "numerar";
const CARD = "card";
const TRANSFER = "transfer bancar (OP)";

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;
let firma1: string;
let admin1: Agent;
let agent1: Agent;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaOptiuniListe(prisma);
  firma1 = (await prisma.firma.create({ data: { denumire: "Firma Plati 1", cui: "RO31D1", nrRegCom: "J31D1", adresa: "A", telefon: "1", email: `f1${S}` } })).id;
  const firma2 = (await prisma.firma.create({ data: { denumire: "Firma Plati 2", cui: "RO31D2", nrRegCom: "J31D2", adresa: "B", telefon: "2", email: `f2${S}` } })).id;
  const a1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma1, serieOferta: "MPA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { firmaId: firma1, administratorId: a1.id, serieOferta: "MPG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { firmaId: firma1, administratorId: a1.id, serieOferta: "MPH", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.colab, "COLABORATOR", { firmaId: firma1, administratorId: a1.id, serieOferta: "MPC", adaosProcent: 5 });
  await creeazaUtilizatorTest(EMAIL.admin2, "ADMINISTRATOR", { firmaId: firma2, serieOferta: "MPB", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.contabil, "CONTABILITATE", { accesGeneralFirme: true });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { accesGeneralFirme: true });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  admin1 = await autentificaAgent(app, EMAIL.admin1);
  agent1 = await autentificaAgent(app, EMAIL.agent1);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

// o oferta E01 (total 17.000 lei) dusa pana la „Avans luat” cu avans 5.000 - gata de „Comandat”
async function ofertaGataDeComandat(agent: Agent, nume: string, avans = "5000"): Promise<string> {
  const { body } = await agent.post("/api/oferte").send({ client: { nume, telefon: "0730000731", adresa: "Str. Plății 1", localitate: "Adjud" } }).expect(201);
  const id = body.oferta.id as string;
  const e = citesteEtalon("E01");
  const corp = await corpDinEtalon(e);
  const rp = await agent.put(`/api/oferte/${id}/produse`).send(corp);
  expect(rp.status, JSON.stringify(rp.body)).toBe(200);
  await puneCursulEtalonului(id, e);
  await agent.put(`/api/oferte/${id}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii)).expect(200);
  await agent.put(`/api/oferte/${id}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
  await agent.put(`/api/oferte/${id}/status`).send({ status: "AVANS_LUAT", avansLei: avans }).expect(200);
  return id;
}
const comandat = (agent: Agent, id: string, extra: Rand = {}) => agent.put(`/api/oferte/${id}/status`).send({ status: "COMANDAT", livrareBilka: { tip: "DEPOZIT" }, ...extra });
const comandaOfertei = async (ofertaId: string) => (await prisma.comanda.findUniqueOrThrow({ where: { ofertaId } })).id;
const detaliu = async (agent: Agent, id: string) => (await agent.get(`/api/comenzi/${id}`).expect(200)).body.comanda as Rand;
const randDinLista = async (agent: Agent, id: string) => {
  const r = await agent.get("/api/comenzi?pageSize=100&inchise=da").expect(200);
  return (r.body.comenzi as Rand[]).find((c) => c.id === id)!;
};
const incasare = (cine: Agent, comandaId: string, corp: Rand) => cine.post(`/api/comenzi/${comandaId}/incasari`).send({ data: dataLocala(0), ...corp });
const manuala = async (corp: Rand = {}) => {
  const r = await admin1.post("/api/comenzi").send({ client: { nume: "Manuală Plăți", telefon: "0730000732", localitate: "Focșani" }, rezumat: "accesorii 7016", totalLei: "1000", ...corp });
  return r;
};
const bloc = async (comandaId: string) => {
  const u = await prisma.utilizator.findUniqueOrThrow({ where: { email: EMAIL.admin1 } });
  const f = await dateFisa(u, { comenzi: [comandaId], data: "2026-12-22" });
  return { b: f.blocuri[0] as unknown as Rand, html: htmlFisa(f).html };
};

describe("migrarea 29 (M16, M17) e aditiva", () => {
  it("doar trei coloane noi, optionale: metoda pe comanda, metoda si felul pe incasare", () => {
    const sql = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../prisma/migrations/20261222100000_metoda_plata_felul_incasarii/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)).toEqual(['ALTER TABLE "comanda" ADD COLUMN "metodaPlata" TEXT', 'ALTER TABLE "comanda_incasare" ADD COLUMN "metodaPlata" TEXT, ADD COLUMN "fel" TEXT']);
  });

  it("coloanele noi intra in exportul „descarcă tot” (si, de acolo, in restaurare)", () => {
    expect(coloaneModel("Comanda").map((c) => c.name)).toContain("metodaPlata");
    expect(coloaneModel("ComandaIncasare").map((c) => c.name)).toEqual(expect.arrayContaining(["metodaPlata", "fel"]));
  });
});

describe("M16 - lista metodelor de plata e o lista de referinta, nu cod", () => {
  it("fisierul de pornire are cele trei randuri, in ordinea hotarata; incarcarea adauga doar ce lipseste", async () => {
    expect(LISTE_OPTIUNI).toContain("metoda_plata");
    expect(citesteCsvOptiuni().filter((r) => r.lista === "metoda_plata").map((r) => [r.valoare, r.ordine, r.activ])).toEqual([
      [NUMERAR, 1, true],
      [CARD, 2, true],
      [TRANSFER, 3, true],
    ]);
    expect(await incarcaOptiuniListe(prisma)).toBe(0); // a doua incarcare nu adauga nimic
    expect((await optiunileListei(prisma, "metoda_plata")).map((o) => o.valoare)).toEqual([NUMERAR, CARD, TRANSFER]);
  });

  it("ecranele o citesc din baza; Admin general o schimba din Zona tehnica -> Referinte, iar o valoare dezactivata nu mai e primita", async () => {
    expect((await agent1.get("/api/oferte/optiuni/metoda_plata").expect(200)).body.optiuni.map((o: Rand) => o.valoare)).toEqual([NUMERAR, CARD, TRANSFER]);
    const ag = await autentificaAgent(app, EMAIL.adminGeneral);
    const nou = await ag.post("/api/adm/cat/referinte/optiuni-liste").send({ lista: "metoda_plata", valoare: "bilet la ordin (probă)", ordine: 4, activ: true });
    expect(nou.status, JSON.stringify(nou.body)).toBe(201);
    const m = await manuala({ metodaPlata: "bilet la ordin (probă)" });
    expect(m.status, JSON.stringify(m.body)).toBe(201);
    expect(m.body.comanda.metodaPlata).toBe("bilet la ordin (probă)");
    const rand = await prisma.optiuneLista.findUniqueOrThrow({ where: { lista_valoare: { lista: "metoda_plata", valoare: "bilet la ordin (probă)" } } });
    await ag.put(`/api/adm/cat/referinte/optiuni-liste/${rand.id}`).send({ lista: "metoda_plata", valoare: "bilet la ordin (probă)", ordine: 4, activ: false }).expect(200);
    expect((await agent1.get("/api/oferte/optiuni/metoda_plata").expect(200)).body.optiuni.map((o: Rand) => o.valoare)).toEqual([NUMERAR, CARD, TRANSFER]);
    expect((await manuala({ metodaPlata: "bilet la ordin (probă)" })).status).toBe(400);
    // comanda care o avea deja o pastreaza (nimic nu se schimba de la sine)
    expect((await detaliu(admin1, m.body.comanda.id)).metodaPlata).toBe("bilet la ordin (probă)");
  });
});

describe("M16 - metoda comenzii: la „Comandat”, dupa, pe comanda manuala", () => {
  let ofertaCu: string;
  let comandaCu: string;
  let comandaFara: string;

  beforeAll(async () => {
    ofertaCu = await ofertaGataDeComandat(agent1, "Probă S31d Cu Metodă");
  }, 120_000);

  it("„Comandat” cu metoda: comanda o primeste, cu istoric; avansul propus are felul „Avans” si nicio metoda inca", async () => {
    const r = await comandat(agent1, ofertaCu, { metodaPlata: TRANSFER });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    comandaCu = await comandaOfertei(ofertaCu);
    const d = await detaliu(agent1, comandaCu);
    expect(d.metodaPlata).toBe(TRANSFER);
    expect(d.metodePlata).toEqual([NUMERAR, CARD, TRANSFER]);
    expect(d.drepturi.metodaPlata).toBe(true);
    expect(d.istoric.find((i: Rand) => i.camp === "metodaPlata")).toMatchObject({ valoareInainte: null, valoareDupa: TRANSFER, numeUtilizatorLaMoment: "Test AGENT" });
    // M17: avansul venit de la „Avans luat”
    expect(d.incasari).toHaveLength(1);
    expect(d.incasari[0]).toMatchObject({ sumaLei: "5000.00", stare: "PROPUSA", fel: "AVANS", felEticheta: "Avans", metodaPlata: null, ceReprezinta: "avans luat de agent (la „Avans luat”)" });
    expect((await randDinLista(agent1, comandaCu)).metodaPlata).toBe(TRANSFER);
  });

  it("„Comandat” fara metoda nu opreste nimic; o metoda din afara listei e refuzata si oferta ramane necomandata", async () => {
    const id = await ofertaGataDeComandat(agent1, "Probă S31d Fără Metodă", "0");
    const refuz = await comandat(agent1, id, { metodaPlata: "cec" });
    expect(refuz.status, JSON.stringify(refuz.body)).toBe(400);
    expect(JSON.stringify(refuz.body)).toMatch(/metod/i);
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id } })).status).toBe("AVANS_LUAT");
    expect(await prisma.comanda.count({ where: { ofertaId: id } })).toBe(0);
    const r = await comandat(agent1, id);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    comandaFara = await comandaOfertei(id);
    const d = await detaliu(agent1, comandaFara);
    expect(d.metodaPlata).toBeNull();
    expect(d.istoric.some((i: Rand) => i.camp === "metodaPlata")).toBe(false);
    expect(d.incasari).toHaveLength(0);
  }, 120_000);

  it("metoda trimisa cu alt status decat „Comandat” nu se tine minte nicaieri", async () => {
    const { body } = await agent1.post("/api/oferte").send({ client: { nume: "Probă S31d Alt Status", telefon: "0730000733", adresa: "Str. Plății 3", localitate: "Adjud" } }).expect(201);
    await agent1.put(`/api/oferte/${body.oferta.id}/status`).send({ status: "TRANSMISA", metodaPlata: NUMERAR }).expect(200);
    expect(await prisma.comanda.count({ where: { ofertaId: body.oferta.id } })).toBe(0);
  });

  it("metoda comenzii o schimba agentul ei si Administratorul firmei, cu istoric (cine, cand, ce era inainte)", async () => {
    const r1 = await agent1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: NUMERAR });
    expect(r1.status, JSON.stringify(r1.body)).toBe(200);
    expect(r1.body.comanda.metodaPlata).toBe(NUMERAR);
    const r2 = await admin1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: CARD, mentiuni: "clientul plătește la birou" });
    expect(r2.status, JSON.stringify(r2.body)).toBe(200);
    // aceeasi valoare: nimic de scris
    await admin1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: CARD }).expect(200);
    // se poate si scoate
    const r3 = await admin1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: null });
    expect(r3.status, JSON.stringify(r3.body)).toBe(200);
    expect(r3.body.comanda.metodaPlata).toBeNull();
    const d = await detaliu(admin1, comandaCu);
    // istoricul comenzii vine cel mai nou primul
    expect(d.istoric.filter((i: Rand) => i.camp === "metodaPlata").reverse().map((i: Rand) => [i.valoareInainte, i.valoareDupa, i.numeUtilizatorLaMoment, i.mentiuni])).toEqual([
      [null, TRANSFER, "Test AGENT", null],
      [TRANSFER, NUMERAR, "Test AGENT", null],
      [NUMERAR, CARD, "Test ADMINISTRATOR", "clientul plătește la birou"],
      [CARD, null, "Test ADMINISTRATOR", null],
    ]);
    await admin1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: TRANSFER }).expect(200);
  });

  it("celelalte conturi vad metoda, nu o schimba; o valoare din afara listei e refuzata", async () => {
    for (const email of [EMAIL.agent2, EMAIL.admin2, EMAIL.adminGeneral, EMAIL.contabil, EMAIL.gestiune]) {
      const a = await autentificaAgent(app, email);
      const d = await detaliu(a, comandaCu);
      expect(d.metodaPlata, email).toBe(TRANSFER);
      expect(d.drepturi.metodaPlata, email).toBe(false);
      await a.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: NUMERAR }).expect(403);
    }
    await (await autentificaAgent(app, EMAIL.colab)).put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: NUMERAR }).expect(404);
    const refuz = await agent1.put(`/api/comenzi/${comandaCu}/metoda-plata`).send({ metodaPlata: "cec" });
    expect(refuz.status, JSON.stringify(refuz.body)).toBe(400);
    expect((await detaliu(agent1, comandaCu)).metodaPlata).toBe(TRANSFER);
  });

  it("comanda manuala: camp optional la introducere, apoi acelasi loc", async () => {
    const cu = await manuala({ metodaPlata: CARD });
    expect(cu.status, JSON.stringify(cu.body)).toBe(201);
    expect(cu.body.comanda.metodaPlata).toBe(CARD);
    const fara = await manuala();
    expect(fara.status, JSON.stringify(fara.body)).toBe(201);
    expect(fara.body.comanda.metodaPlata).toBeNull();
    expect((await manuala({ metodaPlata: "cec" })).status).toBe(400);
    const r = await admin1.put(`/api/comenzi/${fara.body.comanda.id}/metoda-plata`).send({ metodaPlata: NUMERAR });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect((await detaliu(admin1, fara.body.comanda.id)).metodaPlata).toBe(NUMERAR);
  });

  describe("pe fiecare suma incasata (M16) si felul incasarii (M17) - exemplul din fisa: total 17.000, avans 5.000", () => {
    it("confirmarea avansului propus cu metoda aleasa; o metoda din afara listei e refuzata si incasarea ramane propusa", async () => {
      const d0 = await detaliu(admin1, comandaCu);
      const refuz = await admin1.put(`/api/comenzi/${comandaCu}/incasari/${d0.incasari[0].id}/confirma`).send({ metodaPlata: "cec" });
      expect(refuz.status, JSON.stringify(refuz.body)).toBe(400);
      expect((await detaliu(admin1, comandaCu)).incasari[0].stare).toBe("PROPUSA");
      const r = await admin1.put(`/api/comenzi/${comandaCu}/incasari/${d0.incasari[0].id}/confirma`).send({ metodaPlata: NUMERAR });
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(r.body.incasare).toMatchObject({ stare: "CONFIRMATA", metodaPlata: NUMERAR, fel: "AVANS", felEticheta: "Avans" });
      expect(r.body.comanda.incasare).toMatchObject({ status: "PARTIAL", incasatLei: "5000.00", restLei: "12000.00" });
    });

    it("incasare cu fel si fara text scris de mana: textul e numele felului; metoda aleasa pe suma, alta decat a comenzii", async () => {
      const r = await incasare(admin1, comandaCu, { sumaLei: "5000", fel: "PLATA_PARTIALA", metodaPlata: CARD });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.incasare).toMatchObject({ sumaLei: "5000.00", ceReprezinta: "Plată parțială", fel: "PLATA_PARTIALA", felEticheta: "Plată parțială", metodaPlata: CARD, stare: "CONFIRMATA" });
      expect(r.body.comanda.incasare).toMatchObject({ status: "PARTIAL", incasatLei: "10000.00", restLei: "7000.00" });
      // metoda comenzii nu se schimba odata cu a sumei
      expect(r.body.comanda.metodaPlata).toBe(TRANSFER);
    });

    it("cu fel si text: textul scris ramane; fara metoda: incasarea se noteaza fara ea", async () => {
      const r = await incasare(admin1, comandaCu, { sumaLei: "1000", fel: "AVANS", ceReprezinta: "Avans — luat de agent" });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.incasare).toMatchObject({ ceReprezinta: "Avans — luat de agent", fel: "AVANS", metodaPlata: null });
    });

    it("fara fel, textul se scrie de mana ca pana acum; fara fel si fara text -> refuz; fel sau metoda necunoscute -> refuz", async () => {
      const r = await incasare(admin1, comandaCu, { sumaLei: "500", ceReprezinta: "600 € la 5,05 — echivalent", metodaPlata: TRANSFER });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.incasare).toMatchObject({ ceReprezinta: "600 € la 5,05 — echivalent", fel: null, felEticheta: null, metodaPlata: TRANSFER });
      expect((await incasare(admin1, comandaCu, { sumaLei: "100" })).status).toBe(400);
      expect((await incasare(admin1, comandaCu, { sumaLei: "100", ceReprezinta: "   " })).status).toBe(400);
      expect((await incasare(admin1, comandaCu, { sumaLei: "100", fel: "ARVUNA" })).status).toBe(400);
      expect((await incasare(admin1, comandaCu, { sumaLei: "100", ceReprezinta: "x", metodaPlata: "cec" })).status).toBe(400);
      expect((await detaliu(admin1, comandaCu)).incasare).toMatchObject({ incasatLei: "11500.00", restLei: "5500.00" });
    });

    it("„Rest de plată” cu restul comenzii -> comanda e „încasat”; lista arata felul si metoda fiecarei sume", async () => {
      const r = await incasare(admin1, comandaCu, { sumaLei: "5500", fel: "REST_DE_PLATA", metodaPlata: NUMERAR });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.comanda.incasare).toMatchObject({ status: "INCASAT", eticheta: "încasat", incasatLei: "17000.00", restLei: "0.00" });
      const d = await detaliu(admin1, comandaCu);
      expect(d.incasari.map((i: Rand) => [i.sumaLei, i.felEticheta, i.metodaPlata])).toEqual([
        ["5000.00", "Avans", NUMERAR],
        ["5000.00", "Plată parțială", CARD],
        ["1000.00", "Avans", null],
        ["500.00", null, TRANSFER],
        ["5500.00", "Rest de plată", NUMERAR],
      ]);
      // istoricul incasarii spune si metoda
      expect(d.istoric.filter((i: Rand) => i.camp === "incasare")[0].valoareDupa).toMatch(/5500\.00 lei · .* · Rest de plată · numerar$/);
    });

    it("cine noteaza ramane neschimbat: agentul comenzii nu noteaza incasari, nici cu fel si metoda", async () => {
      expect((await incasare(agent1, comandaFara, { sumaLei: "100", fel: "AVANS", metodaPlata: NUMERAR })).status).toBe(403);
    });

    it("incasarile notate pana acum raman cum sunt: fara fel, fara metoda, cu textul lor; statusul se calculeaza la fel", async () => {
      const m = await manuala({ totalLei: "2000" });
      const u = await prisma.utilizator.findUniqueOrThrow({ where: { email: EMAIL.admin1 } });
      await prisma.comandaIncasare.create({ data: { comandaId: m.body.comanda.id, sumaLei: "800", data: new Date(`${dataLocala(-1)}T00:00:00Z`), ceReprezinta: "tranșa 1 numerar", stare: "CONFIRMATA", notatDeId: u.id, numeNotatLaMoment: u.nume } });
      const d = await detaliu(admin1, m.body.comanda.id);
      expect(d.incasari[0]).toMatchObject({ ceReprezinta: "tranșa 1 numerar", fel: null, felEticheta: null, metodaPlata: null });
      expect(d.incasare).toMatchObject({ status: "PARTIAL", incasatLei: "800.00", restLei: "1200.00" });
    });
  });

  describe("fisa soferului (M16): cele trei cazuri", () => {
    let id: string;
    beforeAll(async () => {
      id = (await manuala({ totalLei: "8400" })).body.comanda.id as string;
    });

    it("fara metoda: ca pana acum - „De încasat”, mare, doar suma", async () => {
      const { b, html } = await bloc(id);
      expect(b).toMatchObject({ restLei: "8400.00", metodaPlata: null, seIncaseazaLaLivrare: null });
      expect(html).toContain('<span class="k">De încasat</span><span class="v big">8.400,00 lei</span>');
      expect(html).not.toContain("nu se încasează la livrare");
    });

    it("numerar: „De încasat”, mare, cu metoda langa suma", async () => {
      await admin1.put(`/api/comenzi/${id}/metoda-plata`).send({ metodaPlata: NUMERAR }).expect(200);
      const { b, html } = await bloc(id);
      expect(b).toMatchObject({ restLei: "8400.00", metodaPlata: NUMERAR, seIncaseazaLaLivrare: true });
      expect(html).toContain('<span class="k">De încasat</span><span class="v big">8.400,00 lei · numerar</span>');
    });

    it("card sau transfer bancar: „Rest … — nu se încasează la livrare”, fara evidentierea de incasat", async () => {
      for (const metoda of [TRANSFER, CARD]) {
        await admin1.put(`/api/comenzi/${id}/metoda-plata`).send({ metodaPlata: metoda }).expect(200);
        const { b, html } = await bloc(id);
        expect(b, metoda).toMatchObject({ restLei: "8400.00", metodaPlata: metoda, seIncaseazaLaLivrare: false });
        expect(html, metoda).toContain(`<span class="k">Rest</span><span class="v">8.400,00 lei · ${metoda} — nu se încasează la livrare</span>`);
        expect(html, metoda).not.toContain("De încasat");
        expect(html, metoda).not.toContain('class="v big"');
      }
    });

    it("ecranul fisei primeste aceleasi date (Gestiunea)", async () => {
      const g = await autentificaAgent(app, EMAIL.gestiune);
      const f = (await g.post("/api/comenzi/fisa-soferului").send({ comenzi: [id] }).expect(200)).body.fisa;
      expect(f.blocuri[0]).toMatchObject({ metodaPlata: CARD, seIncaseazaLaLivrare: false, restLei: "8400.00" });
    });

    it("comanda incasata integral: nimic de incasat, oricare ar fi metoda - ca pana acum", async () => {
      await incasare(admin1, id, { sumaLei: "8400", fel: "REST_DE_PLATA", metodaPlata: CARD }).expect(201);
      const { b, html } = await bloc(id);
      expect(b).toMatchObject({ restLei: "0.00", metodaPlata: CARD, seIncaseazaLaLivrare: null });
      expect(html).toContain('<span class="k">De încasat</span><span class="v big">0,00 lei</span>');
    });
  });
});

// datele pentru verificarea din browser (scripts/verificari-browser/s31d-plati.cjs): o oferta gata de „Comandat”,
// cu avans 4.000 lei din 17.000, lasata necomandata; comanda „Probă S31d Fără Metodă” e lasata de testele de mai sus
describe("datele lasate pentru verificarea din browser", () => {
  it("oferta „Probă S31d Browser” ramane la „Avans luat”, necomandata", async () => {
    const id = await ofertaGataDeComandat(agent1, "Probă S31d Browser", "4000");
    const o = await prisma.oferta.findUniqueOrThrow({ where: { id } });
    expect(o.status).toBe("AVANS_LUAT");
    expect(await prisma.comanda.count({ where: { ofertaId: id } })).toBe(0);
  }, 120_000);
});
