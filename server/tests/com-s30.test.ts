import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S30 (docs/MODIFICARI-S30.md v1.5, „Decizii la planul S30” punctele 4 si 5; docs/CERERI-BUG-S25.md):
// - BUG-22: la comanda manuala, adresa lucrarii se scrie in fisa clientului DOAR cand localitatea lucrarii e
//   aceeasi cu a clientului (comparate fara diacritice si majuscule) sau nu e scrisa; cand difera - si cand
//   lucrarea are localitate, iar clientul nu are - fisa nu primeste adresa (clientul existent ramane cum era,
//   cel nou ramane „fara adresa”). Comanda isi tine oricum perechea ei.
// - BUG-23: comanda manuala se poate corecta dupa creare, cu istoric - rezumatul, totalul (lei si euro),
//   localitatea si adresa lucrarii - de catre cei care introduc comenzi manuale (Administratorii, Gestiunea,
//   Admin general), cat comanda nu e livrata si incasata integral. Totalul nu coboara sub ce s-a incasat; restul
//   de incasat se recalculeaza; pretul de vanzare din tabelul de vanzari ramane neschimbat (raspunsul o spune).
//   Adresa corectata urmeaza regula BUG-22 fata de fisa clientului. Numele si localitatea clientului nu se
//   corecteaza de aici.

const app = creeazaApp();
const S = "-s30c@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin: `admin${S}`, agent: `agent${S}`, gestiune: `gestiune${S}`, contabil: `contabil${S}` };
let firmaId: string;
let idAgent: string;

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let gestiune: Agent;
let admin: Agent;

beforeAll(async () => {
  await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL", { nume: "Admin General S30" });
  firmaId = (await prisma.firma.create({ data: { denumire: "Firma S30 Comenzi", cui: "RO3031", nrRegCom: "J3031", adresa: "C", telefon: "3", email: `f${S}` } })).id;
  const adm = await creeazaUtilizatorTest(EMAIL.admin, "ADMINISTRATOR", { nume: "Admin S30", firmaId, serieOferta: "YDA", adaosProcent: 1 });
  idAgent = (await creeazaUtilizatorTest(EMAIL.agent, "AGENT", { nume: "Agent S30", firmaId, administratorId: adm.id, serieOferta: "YDG", adaosProcent: 1 })).id;
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { nume: "Gestiune S30", accesGeneralFirme: true });
  await creeazaUtilizatorTest(EMAIL.contabil, "CONTABILITATE", { nume: "Contabil S30", accesGeneralFirme: true });
  gestiune = await autentificaAgent(app, EMAIL.gestiune);
  admin = await autentificaAgent(app, EMAIL.admin);
}, 120_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const manuala = (cine: Agent, corp: Rand) => cine.post("/api/comenzi").send({ firmaId, rezumat: "accesorii", totalLei: "1000", ...corp });
async function creeaza(corp: Rand, cine: Agent = gestiune): Promise<Rand> {
  const r = await manuala(cine, corp);
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.comanda as Rand;
}
const clientDupaTelefon = (telefon: string) => prisma.client.findFirstOrThrow({ where: { telefonNormalizat: telefon.replace(/\s/g, "") } });
async function fisa(telefon: string) {
  const c = await clientDupaTelefon(telefon);
  return { adresa: c.adresa, localitate: c.localitate };
}
async function jurnalAdresa(telefon: string) {
  const c = await clientDupaTelefon(telefon);
  const r = await prisma.jurnalIntrare.findMany({ where: { entitate: "Client", entitateId: c.id, actiune: "modificare", camp: "adresa" }, orderBy: { moment: "asc" } });
  return r.map((j) => [j.valoareInainte, j.valoareDupa, j.numeUtilizatorLaMoment]);
}
const detaliu = async (cine: Agent, id: string) => (await cine.get(`/api/comenzi/${id}`).expect(200)).body.comanda as Rand;
const corecteaza = (cine: Agent, id: string, corp: Rand) => cine.put(`/api/comenzi/${id}/corectie`).send(corp);
// intrarile de corectie, in ordinea in care s-au scris; cele din aceeasi corectie (acelasi moment) - dupa numele campului
const corectii = async (id: string) =>
  (await prisma.comandaIstoric.findMany({ where: { comandaId: id, tip: "corectie" }, orderBy: { moment: "asc" } }))
    .sort((a, b) => a.moment.getTime() - b.moment.getTime() || (a.camp ?? "").localeCompare(b.camp ?? ""))
    .map((i) => [i.camp, i.valoareInainte, i.valoareDupa, i.numeUtilizatorLaMoment]);
const fisaSoferului = async (id: string) => ((await gestiune.post("/api/comenzi/fisa-soferului").send({ comenzi: [id] }).expect(200)).body.fisa.blocuri[0] as Rand).adresa as string | null;

describe("BUG-22 - adresa lucrarii intra in fisa clientului doar cand localitatea lucrarii e a clientului", () => {
  const T = "0730 301 001";

  it("client existent din Golești + lucrare in Mărășești: fisa ramane cum era (fara jurnal); comanda arata perechea ei", async () => {
    await creeaza({ client: { nume: "Client Golesti", telefon: T, localitate: "Golești" }, adresaLucrarii: "Str. Casei nr. 1" });
    expect(await fisa(T)).toEqual({ adresa: "Str. Casei nr. 1", localitate: "Golești" });
    const c = await creeaza({ client: { nume: "Client Golesti", telefon: T, localitate: "Golești" }, localitateLucrarii: "Mărășești", adresaLucrarii: "Str. Probei nr. 4" });
    expect(c.client).toMatchObject({ localitate: "Mărășești", adresa: "Str. Probei nr. 4" });
    expect(await fisaSoferului(c.id)).toBe("Str. Probei nr. 4, Mărășești");
    expect(await fisa(T)).toEqual({ adresa: "Str. Casei nr. 1", localitate: "Golești" });
    expect(await jurnalAdresa(T)).toEqual([]);
  });

  it("aceeasi localitate (fara diacritice si majuscule) sau localitatea lucrarii nescrisa: adresa intra in fisa, cu jurnal", async () => {
    await creeaza({ client: { nume: "Client Golesti", telefon: T, localitate: "Golești" }, localitateLucrarii: "  GOLESTI ", adresaLucrarii: "Str. Nouă nr. 2" });
    expect(await fisa(T)).toEqual({ adresa: "Str. Nouă nr. 2", localitate: "Golești" });
    // localitatea clientului nu e rescrisa in formular: se compara cu cea din fisa
    await creeaza({ client: { nume: "Client Golesti", telefon: T }, localitateLucrarii: "golești", adresaLucrarii: "Str. Nouă nr. 3" });
    expect(await fisa(T)).toEqual({ adresa: "Str. Nouă nr. 3", localitate: "Golești" });
    await creeaza({ client: { nume: "Client Golesti", telefon: T, localitate: "Golești" }, adresaLucrarii: "Str. Nouă nr. 4" });
    expect(await fisa(T)).toEqual({ adresa: "Str. Nouă nr. 4", localitate: "Golești" });
    expect(await jurnalAdresa(T)).toEqual([
      ["Str. Casei nr. 1", "Str. Nouă nr. 2", "Gestiune S30"],
      ["Str. Nouă nr. 2", "Str. Nouă nr. 3", "Gestiune S30"],
      ["Str. Nouă nr. 3", "Str. Nouă nr. 4", "Gestiune S30"],
    ]);
  });

  it("client nou: lucrare in alta localitate -> ramane „fara adresa”; aceeasi localitate -> adresa in fisa", async () => {
    const c = await creeaza({ client: { nume: "Client Nou Altundeva", telefon: "0730 301 002", localitate: "Golești" }, localitateLucrarii: "Mărășești", adresaLucrarii: "Str. Probei nr. 4" });
    expect(c.client).toMatchObject({ localitate: "Mărășești", adresa: "Str. Probei nr. 4" });
    expect(await fisa("0730 301 002")).toEqual({ adresa: "-", localitate: "Golești" });
    await creeaza({ client: { nume: "Client Nou Acasa", telefon: "0730 301 003", localitate: "Panciu" }, localitateLucrarii: "Panciu", adresaLucrarii: "Str. Cireșilor nr. 8" });
    expect(await fisa("0730 301 003")).toEqual({ adresa: "Str. Cireșilor nr. 8", localitate: "Panciu" });
  });

  it("clientul fara localitate + lucrare cu localitate: adresa NU intra in fisa (nu se poate spune ca e aceeasi); fara nicio localitate intra", async () => {
    const c = await creeaza({ client: { nume: "Client Fara Localitate", telefon: "0730 301 004" }, localitateLucrarii: "Odobești", adresaLucrarii: "Str. Viei nr. 7" });
    expect(c.client).toMatchObject({ localitate: "Odobești", adresa: "Str. Viei nr. 7" });
    expect(await fisa("0730 301 004")).toEqual({ adresa: "-", localitate: null });
    await creeaza({ client: { nume: "Client Fara Nimic", telefon: "0730 301 005" }, adresaLucrarii: "Str. Fără Sat nr. 1" });
    expect(await fisa("0730 301 005")).toEqual({ adresa: "Str. Fără Sat nr. 1", localitate: null });
  });
});

describe("BUG-23 - comanda manuala se corecteaza dupa creare, cu istoric", () => {
  const T = "0730 302 001";
  let id: string;

  it("rezumatul: corectat de Gestiune, cu istoric (valoarea dinainte, cea noua, cine); randul arata valoarea corectata si semnul de corectie", async () => {
    const c = await creeaza({ client: { nume: "Client Corectat", telefon: T, localitate: "Golești" }, rezumat: "tigla clasic 120 mp", totalLei: "12000", totalCuTvaEur: "2400", localitateLucrarii: "Golești", adresaLucrarii: "Str. Greșită nr. 1", contAlocatId: idAgent });
    id = c.id;
    expect(c.corectat).toEqual([]);
    const r = await corecteaza(gestiune, id, { rezumat: "țiglă clasic 125 mp + accesorii", mentiuni: "greșeală de scriere" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.comanda).toMatchObject({ rezumat: "țiglă clasic 125 mp + accesorii", corectat: ["rezumat"] });
    expect(r.body.avertizare).toBeNull();
    expect(await corectii(id)).toEqual([["rezumat", "tigla clasic 120 mp", "țiglă clasic 125 mp + accesorii", "Gestiune S30"]]);
    const d = await detaliu(gestiune, id);
    expect(d.rezumat).toBe("țiglă clasic 125 mp + accesorii");
    expect(d.drepturi.corectie).toBe(true);
    expect((d.istoric as Rand[]).find((i) => i.tip === "corectie")).toMatchObject({ camp: "rezumat", valoareInainte: "tigla clasic 120 mp", mentiuni: "greșeală de scriere" });
    // aceeasi valoare trimisa din nou: nimic de corectat, nicio intrare noua
    await corecteaza(gestiune, id, { rezumat: "țiglă clasic 125 mp + accesorii" }).expect(200);
    expect(await corectii(id)).toHaveLength(1);
  });

  it("totalul (lei si euro): corectat cu istoric; restul de incasat se recalculeaza; sub ce s-a incasat -> refuz cu mesaj", async () => {
    const inc = await admin.post(`/api/comenzi/${id}/incasari`).send({ sumaLei: "5000", data: "2026-11-26", ceReprezinta: "avans" });
    expect(inc.status, JSON.stringify(inc.body)).toBe(201);
    const r = await corecteaza(admin, id, { totalLei: "12500,50", totalCuTvaEur: "2500.10" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.comanda).toMatchObject({ totalLei: "12500.50", totalCuTvaEur: "2500.10", restLei: "7500.50" });
    expect(r.body.comanda.incasare).toMatchObject({ incasatLei: "5000.00", restLei: "7500.50", status: "PARTIAL" });
    expect([...r.body.comanda.corectat].sort()).toEqual(["rezumat", "totalCuTvaEur", "totalLei"]);
    expect((await corectii(id)).slice(1)).toEqual([
      ["totalCuTvaEur", "2400.00", "2500.10", "Admin S30"],
      ["totalLei", "12000.00", "12500.50", "Admin S30"],
    ]);
    // totalul nu poate cobori sub ce s-a incasat deja
    const sub = await corecteaza(admin, id, { totalLei: "4999.99" });
    expect(sub.status).toBe(409);
    expect(sub.body.eroare).toContain("5.000,00");
    expect((await detaliu(admin, id)).totalLei).toBe("12500.50");
    // exact cat s-a incasat se poate (comanda devine incasata integral)
    const egal = await corecteaza(admin, id, { totalLei: "5000" });
    expect(egal.status, JSON.stringify(egal.body)).toBe(200);
    expect(egal.body.comanda.incasare).toMatchObject({ restLei: "0.00", status: "INCASAT" });
    await corecteaza(admin, id, { totalLei: "12500.50" }).expect(200);
    // valori imposibile
    await corecteaza(admin, id, { totalLei: "-5" }).expect(400);
    await corecteaza(admin, id, { rezumat: "   " }).expect(400);
  });

  it("pretul de vanzare scris ramane neschimbat la corectarea totalului, iar raspunsul o spune pe loc", async () => {
    await admin.put(`/api/comenzi/${id}/sume-vanzare`).send({ pretVanzareLei: "12500.50", costAchizitieLei: "9000" }).expect(200);
    const r = await corecteaza(gestiune, id, { totalLei: "13000" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.avertizare).toContain("Vânzări");
    expect(r.body.avertizare).toContain("12.500,50");
    expect((await prisma.comanda.findUniqueOrThrow({ where: { id } })).vanzarePretLei?.toFixed(2)).toBe("12500.50");
    // corectarea altui camp nu mai aminteste de pretul de vanzare
    expect((await corecteaza(gestiune, id, { rezumat: "țiglă clasic 125 mp" }).expect(200)).body.avertizare).toBeNull();
  });

  it("localitatea si adresa lucrarii: corectate cu istoric; tabelul si fisa soferului arata valorile corectate; fisa clientului urmeaza regula BUG-22", async () => {
    expect(await fisa(T)).toEqual({ adresa: "Str. Greșită nr. 1", localitate: "Golești" });
    // aceeasi localitate cu a clientului: adresa corectata ajunge si in fisa lui, cu jurnal
    const a = await corecteaza(gestiune, id, { adresaLucrarii: "Str. Bună nr. 10" });
    expect(a.status, JSON.stringify(a.body)).toBe(200);
    expect(a.body.comanda.client).toMatchObject({ localitate: "Golești", adresa: "Str. Bună nr. 10" });
    expect(await fisaSoferului(id)).toBe("Str. Bună nr. 10, Golești");
    expect(await fisa(T)).toEqual({ adresa: "Str. Bună nr. 10", localitate: "Golești" });
    // lucrarea e de fapt in alta localitate: comanda isi ia perechea, fisa clientului ramane cum era
    const b = await corecteaza(gestiune, id, { localitateLucrarii: "Mărășești", adresaLucrarii: "Str. Probei nr. 4" });
    expect(b.status, JSON.stringify(b.body)).toBe(200);
    expect(b.body.comanda.client).toMatchObject({ nume: "Client Corectat", localitate: "Mărășești", adresa: "Str. Probei nr. 4" });
    expect(await fisaSoferului(id)).toBe("Str. Probei nr. 4, Mărășești");
    expect(await fisa(T)).toEqual({ adresa: "Str. Bună nr. 10", localitate: "Golești" });
    expect(await jurnalAdresa(T)).toEqual([["Str. Greșită nr. 1", "Str. Bună nr. 10", "Gestiune S30"]]);
    const lista = (await gestiune.get("/api/comenzi").query({ q: "probei nr. 4" }).expect(200)).body.comenzi as Rand[];
    expect(lista.map((x) => x.id)).toContain(id);
    expect((await corectii(id)).filter((x) => x[0] === "adresaLucrarii" || x[0] === "localitateLucrarii")).toEqual([
      ["adresaLucrarii", "Str. Greșită nr. 1", "Str. Bună nr. 10", "Gestiune S30"],
      ["adresaLucrarii", "Str. Bună nr. 10", "Str. Probei nr. 4", "Gestiune S30"],
      ["localitateLucrarii", "Golești", "Mărășești", "Gestiune S30"],
    ]);
    // adresa golita: comanda ramane doar cu localitatea; fisa clientului nu se atinge (BUG-17)
    const g = await corecteaza(gestiune, id, { adresaLucrarii: "" });
    expect(g.body.comanda.client).toMatchObject({ localitate: "Mărășești", adresa: null });
    expect(await fisa(T)).toEqual({ adresa: "Str. Bună nr. 10", localitate: "Golești" });
    // numele si localitatea clientului nu se corecteaza de aici
    await corecteaza(gestiune, id, { client: { nume: "Alt Nume" } }).expect(400);
    await corecteaza(gestiune, id, {}).expect(400);
  });

  it("cine corecteaza: Administratorii, Gestiunea, Admin general; agentul (si pe comanda lui) si Contabilitatea nu", async () => {
    const agent = await autentificaAgent(app, EMAIL.agent);
    expect((await corecteaza(agent, id, { rezumat: "al agentului" })).status).toBe(403);
    expect((await detaliu(agent, id)).drepturi.corectie).toBe(false);
    expect((await corecteaza(await autentificaAgent(app, EMAIL.contabil), id, { rezumat: "al contabilului" })).status).toBe(403);
    const ag = await corecteaza(await autentificaAgent(app, EMAIL.adminGeneral), id, { rezumat: "corectat de Admin general" });
    expect(ag.status, JSON.stringify(ag.body)).toBe(200);
    expect((await corectii(id)).at(-1)).toEqual(["rezumat", "țiglă clasic 125 mp", "corectat de Admin general", "Admin General S30"]);
  });

  it("comanda din oferta nu se corecteaza de aici; comanda livrata si incasata integral nu se mai corecteaza", async () => {
    const u = await prisma.utilizator.findFirstOrThrow({ where: { email: EMAIL.admin } });
    const dinOferta = await prisma.comanda.create({ data: { firmaId, responsabilId: u.id, serie: "YDA", numar: 9001, data: new Date("2026-11-26T00:00:00Z"), tip: "DIN_OFERTA", clientNume: "Client Din Oferta", clientTelefon: "0730 302 009", rezumat: "din ofertă", totalCuTvaEur: "100", totalLei: "500", restLei: "500" } });
    const r = await corecteaza(gestiune, dinOferta.id, { rezumat: "altceva" });
    expect(r.status).toBe(409);
    expect((await detaliu(gestiune, dinOferta.id)).drepturi.corectie).toBe(false);

    const c = await creeaza({ client: { nume: "Client Inchis", telefon: "0730 302 002", localitate: "Adjud" }, rezumat: "burlane", totalLei: "800" });
    await admin.post(`/api/comenzi/${c.id}/incasari`).send({ sumaLei: "800", data: "2026-11-26", ceReprezinta: "integral" }).expect(201);
    // incasata integral, dar inca nelivrata: se mai poate corecta (nu si totalul sub incasat)
    await corecteaza(gestiune, c.id, { rezumat: "burlane și cârlige" }).expect(200);
    await prisma.comanda.update({ where: { id: c.id }, data: { statusLogistic: "LIVRAT", livratLa: new Date() } });
    const inchisa = await corecteaza(gestiune, c.id, { rezumat: "după livrare" });
    expect(inchisa.status).toBe(409);
    expect(inchisa.body.eroare).toContain("livrată și încasată");
    expect((await detaliu(gestiune, c.id)).drepturi.corectie).toBe(false);
    expect((await detaliu(gestiune, c.id)).rezumat).toBe("burlane și cârlige");
  });
});
