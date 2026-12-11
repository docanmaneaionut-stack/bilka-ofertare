import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { htmlPentru } from "../src/modules/ofe/documente/index.js";
import { citesteCoordonate, interpreteazaLocatia, PRAG_PRECIZIE_M } from "../src/modules/ofe/locatie.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S30, a doua oprire (docs/MODIFICARI-S30.md v1.5 - MODIFICAREA M13 si „Decizii la planul S30” pct. 6 si 7;
// FISA-NOTITE-SCHITA §3; FISA-OFERTARE cap. 2b): locatia lucrarii se salveaza pe OFERTA, langa adresa lucrarii.
// - trei feluri de a o pune, cu acelasi rezultat: link de harta lipit (doar http / https), coordonate scrise
//   (cu punct, cu virgula zecimala, cu grade-minute-secunde -> aceeasi pereche si acelasi link; valori imposibile
//   -> refuz; in afara Romaniei -> avertizare, dar se salveaza), pozitia aparatului (cu precizia ei; peste pragul
//   de 100 m nu se salveaza). Din coordonate softul face linkul; dintr-un link lipit nu se ghicesc coordonate.
// - dupa salvare: coordonatele sau linkul, de unde vine, cine si cand; schimbarile intra in istoricul ofertei
//   de la „Transmisă” (regula generala), cat e „În lucru” se vad doar cine si cand.
// - la „Comandat” locatia trece pe comanda (campul din S23) si ajunge pe fisa soferului; dupa „Comandat” se
//   corecteaza din comanda, iar pagina ofertei o arata pe aceea. Comenzile fara locatie si cele manuale raman cum erau.
// - locatia merge cu adresa lucrarii: o preiau completarea si varianta, copia doar cand pastreaza clientul;
//   completarea la o oferta deja comandata o ia de pe comanda.
// - nu apare pe niciun PDF pentru client. Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s30m@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}`, gestiune: `gestiune${S}` };
const LINK = "https://maps.app.goo.gl/AbCdEf123456";
const PERECHE = { lat: "45.69612", lng: "27.18446" };
const LINK_PERECHE = "https://www.google.com/maps?q=45.69612,27.18446";

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let gestiune: Agent;
let firma: string;

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  firma = (await prisma.firma.create({ data: { denumire: "Firma S30 M13 SRL", cui: "RO3032", nrRegCom: "J3032", adresa: "Str. D 30", localitate: "Focșani", judet: "Vrancea", telefon: "0700003032", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin M13", firmaId: firma, serieOferta: "YEA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent M13", firmaId: firma, administratorId: admin1.id, serieOferta: "YEG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { nume: "Alt Agent M13", firmaId: firma, administratorId: admin1.id, serieOferta: "YEH", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { nume: "Gestiune M13", accesGeneralFirme: true });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  gestiune = await autentificaAgent(app, EMAIL.gestiune);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

async function ofertaNoua(nume: string, telefon: string, cine: Agent = agent): Promise<string> {
  const r = await cine.post("/api/oferte").send({ client: { nume, telefon, adresa: "Str. Lucrării 13", localitate: "Golești" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
const pune = (id: string, corp: Rand, cine: Agent = agent) => cine.put(`/api/oferte/${id}/locatie`).send(corp);
async function salveaza(id: string, corp: Rand): Promise<Rand> {
  const r = await pune(id, corp);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
}
const detaliu = async (id: string, cine: Agent = agent) => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta as Rand;
const istoric = async (id: string) => (await prisma.ofertaIstoric.findMany({ where: { ofertaId: id, tip: "locatie" }, orderBy: { moment: "asc" } })).map((i) => [i.valoareInainte, i.valoareDupa, i.numeUtilizatorLaMoment]);

// oferta E13 (accesorii, fara invelitoare), cu preturi, gata de dus la „Comandat”
async function ofertaComandabila(nume: string, telefon: string): Promise<string> {
  const id = await ofertaNoua(nume, telefon);
  const e = citesteEtalon("E13");
  const rp = await agent.put(`/api/oferte/${id}/produse`).send(await corpDinEtalon(e));
  expect(rp.status, JSON.stringify(rp.body)).toBe(200);
  await puneCursulEtalonului(id, e);
  const r = await agent.put(`/api/oferte/${id}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return id;
}
async function comanda(id: string): Promise<Rand> {
  await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" }).expect(200);
  await agent.put(`/api/oferte/${id}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
  const c = await agent.put(`/api/oferte/${id}/status`).send({ status: "COMANDAT" });
  expect(c.status, JSON.stringify(c.body)).toBe(200);
  return prisma.comanda.findUniqueOrThrow({ where: { ofertaId: id } });
}

describe("M13 - citirea coordonatelor scrise (fara baza de date)", () => {
  it("cele trei scrieri dau aceeasi pereche de numere", () => {
    const pereche = { lat: 45.69612, lng: 27.18446 };
    for (const text of ["45.69612, 27.18446", "45.69612,27.18446", "45.69612 27.18446", " 45.69612 ;  27.18446 ", "45,69612 27,18446", "45,69612; 27,18446", "45,69612, 27,18446", "N 45.69612 E 27.18446", "45.69612° N, 27.18446° E"]) {
      expect(citesteCoordonate(text), text).toEqual(pereche);
    }
    // grade, minute si secunde, cum le arata hartile: 45°41'46.0"N 27°11'04.1"E = 45.69611, 27.18447
    for (const text of ["45°41'46.0\"N 27°11'04.1\"E", "45° 41' 46.0\" N, 27° 11' 04.1\" E", "45°41′46.0″N 27°11′04.1″E", "45°41'46,0\"N 27°11'04,1\"E"]) {
      const c = citesteCoordonate(text)!;
      expect(c, text).not.toBeNull();
      expect(c.lat).toBeCloseTo(45.69611, 5);
      expect(c.lng).toBeCloseTo(27.18447, 5);
    }
    // emisfera sudica / vestica
    expect(citesteCoordonate("33°51'54.5\"S 151°12'35.6\"E")!.lat).toBeCloseTo(-33.86514, 5);
    expect(citesteCoordonate("-33.86514, 151.20989")).toEqual({ lat: -33.86514, lng: 151.20989 });
  });

  it("ce nu sunt coordonate: text, un singur numar, valori imposibile", () => {
    for (const text of ["", "acasă la client", "45.69612", "45.69612, 27.18446, 12", "95.5, 27.1", "45.6, 200", "45°61'00\"N 27°11'04\"E", "Str. Probei nr. 4"]) expect(citesteCoordonate(text), text).toBeNull();
  });

  it("un link ramane link (nu se ghicesc coordonate din el); coordonatele isi fac singure linkul; pragul e unul singur", () => {
    expect(interpreteazaLocatia("https://www.google.com/maps/@45.1,27.2,15z")).toEqual({ fel: "link", url: "https://www.google.com/maps/@45.1,27.2,15z" });
    expect(interpreteazaLocatia("  HTTP://waze.com/ul?ll=45.69,27.18 ")).toMatchObject({ fel: "link", url: "HTTP://waze.com/ul?ll=45.69,27.18" });
    expect(interpreteazaLocatia("45,69612 27,18446")).toEqual({ fel: "coordonate", lat: 45.69612, lng: 27.18446, url: LINK_PERECHE, avertizare: null });
    expect(interpreteazaLocatia("ftp://harta.ro/loc")).toMatchObject({ fel: "refuz" });
    expect(interpreteazaLocatia("javascript:alert(1)")).toMatchObject({ fel: "refuz" });
    expect(interpreteazaLocatia("https://cu spatiu.ro")).toMatchObject({ fel: "refuz" });
    expect(interpreteazaLocatia("lângă biserică")).toMatchObject({ fel: "refuz" });
    expect(PRAG_PRECIZIE_M).toBe(100);
  });
});

describe("M13 - locatia lucrarii pe oferta", () => {
  let id: string;

  it("oferta noua nu are locatie; raspunsul poarta pragul de precizie (un singur loc, pe server)", async () => {
    id = await ofertaNoua("Client Locație", "0730 313 001");
    const o = await detaliu(id);
    expect(o.locatie).toBeNull();
    expect(o.locatieDinComanda).toBe(false);
    expect(o.pragLocatieM).toBe(100);
  });

  it("link lipit: doar http / https; altceva -> refuz cu mesaj", async () => {
    for (const text of ["ftp://harta.ro/loc", "javascript:alert(1)", "maps.app.goo.gl/abc", "lângă biserică"]) {
      const r = await pune(id, { text });
      expect(r.status, text).toBe(400);
      expect(r.body.eroare, text).toMatch(/link de hartă|coordonate/);
    }
    expect((await detaliu(id)).locatie).toBeNull();
    const r = await salveaza(id, { text: LINK });
    expect(r.avertizare).toBeNull();
    expect(r.oferta.locatie).toMatchObject({ url: LINK, lat: null, lng: null, sursa: "LINK", precizieM: null, de: "Agent M13" });
    expect(new Date(r.oferta.locatie.la).getTime()).toBeGreaterThan(Date.now() - 60_000);
    // http simplu e acceptat, ca pe comanda
    expect((await salveaza(id, { text: "http://waze.com/ul?ll=45.69612,27.18446" })).oferta.locatie).toMatchObject({ url: "http://waze.com/ul?ll=45.69612,27.18446", sursa: "LINK", lat: null });
  });

  it("coordonate scrise: cele trei scrieri -> aceeasi pereche si acelasi link", async () => {
    for (const text of ["45.69612, 27.18446", "45,69612 27,18446"]) {
      const r = await salveaza(id, { text });
      expect(r.oferta.locatie, text).toMatchObject({ ...PERECHE, url: LINK_PERECHE, sursa: "COORDONATE", precizieM: null });
      expect(r.avertizare, text).toBeNull();
    }
    const dms = await salveaza(id, { text: "45°41'46.0\"N 27°11'04.1\"E" });
    expect(dms.oferta.locatie).toMatchObject({ lat: "45.69611", lng: "27.18447", url: "https://www.google.com/maps?q=45.69611,27.18447", sursa: "COORDONATE" });
  });

  it("valori imposibile -> refuz; in afara Romaniei -> se salveaza, cu avertizare", async () => {
    for (const text of ["95.5, 27.1", "45.6, 200", "45.69612"]) expect((await pune(id, { text })).status, text).toBe(400);
    const afara = await salveaza(id, { text: "48.85837, 2.29448" });
    expect(afara.oferta.locatie).toMatchObject({ lat: "48.85837", lng: "2.29448" });
    expect(afara.avertizare).toContain("în afara României");
    // latitudinea si longitudinea inversate: avertizarea o spune
    const invers = await salveaza(id, { text: "27.18446, 45.69612" });
    expect(invers.avertizare).toContain("în afara României");
    expect(invers.avertizare).toContain("inversate");
  });

  it("„Ia locația de aici”: precizie 6 m -> se salveaza cu precizia ei; 2.300 m -> nu se salveaza si spune de ce; pragul e 100 m", async () => {
    const r = await salveaza(id, { gps: { lat: 45.69612, lng: 27.18446, precizieM: 6.4 } });
    expect(r.oferta.locatie).toMatchObject({ ...PERECHE, url: LINK_PERECHE, sursa: "GPS", precizieM: 6, de: "Agent M13" });
    const slab = await pune(id, { gps: { lat: 45.7, lng: 27.2, precizieM: 2300 } });
    expect(slab.status).toBe(400);
    expect(slab.body.eroare).toBe("poziție prea aproximativă (± 2.300 m) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele");
    expect((await detaliu(id)).locatie).toMatchObject({ ...PERECHE, sursa: "GPS", precizieM: 6 });
    expect((await pune(id, { gps: { lat: 45.7, lng: 27.2, precizieM: 100.4 } })).status).toBe(400);
    expect((await salveaza(id, { gps: { lat: 45.7, lng: 27.2, precizieM: 100 } })).oferta.locatie).toMatchObject({ lat: "45.7", lng: "27.2", precizieM: 100 });
    // pozitii imposibile sau cereri amestecate
    expect((await pune(id, { gps: { lat: 95, lng: 27.2, precizieM: 5 } })).status).toBe(400);
    expect((await pune(id, { gps: { lat: 45.7, lng: 27.2, precizieM: -1 } })).status).toBe(400);
    expect((await pune(id, { text: LINK, gps: { lat: 45.7, lng: 27.2, precizieM: 5 } })).status).toBe(400);
    expect((await pune(id, {})).status).toBe(400);
  });

  it("cat e „În lucru” nu se scrie istoric (se vad cine si cand); de la „Transmisă” fiecare schimbare intra in istoricul ofertei, si stergerea", async () => {
    expect(await istoric(id)).toEqual([]);
    await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" }).expect(200);
    await salveaza(id, { text: "45.69612, 27.18446" });
    await salveaza(id, { text: "45.69612, 27.18446" }); // aceeasi valoare: nimic nou in istoric
    await salveaza(id, { text: LINK, mentiuni: "linkul trimis de client" });
    const sters = await salveaza(id, { sterge: true });
    expect(sters.oferta.locatie).toBeNull();
    expect(await istoric(id)).toEqual([
      ["45.7, 27.2 · GPS ± 100 m", "45.69612, 27.18446 · scrisă", "Agent M13"],
      ["45.69612, 27.18446 · scrisă", `${LINK} · lipită`, "Agent M13"],
      [`${LINK} · lipită`, null, "Agent M13"],
    ]);
    const cuMentiuni = await prisma.ofertaIstoric.findFirstOrThrow({ where: { ofertaId: id, tip: "locatie", valoareDupa: `${LINK} · lipită` } });
    expect(cuMentiuni.mentiuni).toBe("linkul trimis de client");
    await salveaza(id, { sterge: true }); // deja goala: nimic
    expect(await istoric(id)).toHaveLength(3);
  });

  it("cine o scrie: cine poate modifica oferta (contul ei si Administratorul lui); altcineva nu", async () => {
    expect((await pune(id, { text: LINK }, await autentificaAgent(app, EMAIL.agent2))).status).toBe(403);
    expect((await pune(id, { text: LINK }, gestiune)).status).toBe(403);
    const r = await pune(id, { text: LINK }, await autentificaAgent(app, EMAIL.admin1));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.locatie).toMatchObject({ url: LINK, de: "Admin M13" });
  });

  it("locatia nu apare pe niciun document pentru client", async () => {
    const cu = await ofertaComandabila("Client Fără Hartă Pe PDF", "0730 313 002");
    await salveaza(cu, { text: "45.69612, 27.18446" });
    for (const tip of ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"] as const) {
      const { html } = await htmlPentru(cu, tip);
      expect(html, tip).not.toContain("45.69612");
      expect(html, tip).not.toContain("google.com/maps");
    }
  });
});

describe("M13 - de la oferta la comanda: o singura locatie pe lucrare", () => {
  it("la „Comandat” comanda primeste locatia (campul din S23) si fisa soferului o arata; dupa „Comandat” se corecteaza din comanda, iar oferta o arata pe aceea", async () => {
    const id = await ofertaComandabila("Client Cu Locație Comandată", "0730 313 010");
    await salveaza(id, { gps: { lat: 45.69612, lng: 27.18446, precizieM: 6 } });
    const cmd = await comanda(id);
    expect(cmd.locatieUrl).toBe(LINK_PERECHE);
    const rand = (await gestiune.get(`/api/comenzi/${cmd.id}`).expect(200)).body.comanda as Rand;
    expect(rand.locatieUrl).toBe(LINK_PERECHE);
    const fisa = (await gestiune.post("/api/comenzi/fisa-soferului").send({ comenzi: [cmd.id] }).expect(200)).body.fisa as Rand;
    expect(fisa.blocuri[0].locatieUrl).toBe(LINK_PERECHE);
    // pagina ofertei: aceeasi locatie, cu de unde vine, marcata ca fiind acum a comenzii
    let o = await detaliu(id);
    expect(o.locatieDinComanda).toBe(true);
    expect(o.locatie).toMatchObject({ ...PERECHE, url: LINK_PERECHE, sursa: "GPS", precizieM: 6 });
    // dupa „Comandat” oferta nu se mai schimba de aici
    const refuz = await pune(id, { text: LINK });
    expect(refuz.status).toBe(409);
    expect(refuz.body.eroare).toContain("comand");
    // corectata din comanda (cum e azi, S23): pagina ofertei o arata pe aceea
    await gestiune.put(`/api/comenzi/${cmd.id}/locatie`).send({ url: LINK }).expect(200);
    o = await detaliu(id);
    expect(o.locatie).toMatchObject({ url: LINK, lat: null, lng: null, sursa: "COMANDA" });
    expect(o.locatieDinComanda).toBe(true);
    // stearsa din comanda: nici oferta n-o mai arata
    await gestiune.put(`/api/comenzi/${cmd.id}/locatie`).send({ url: null }).expect(200);
    expect((await detaliu(id)).locatie).toBeNull();
  });

  it("oferta fara locatie -> comanda fara locatie, ca pana acum; comanda manuala ramane neschimbata", async () => {
    const id = await ofertaComandabila("Client Fără Locație", "0730 313 011");
    const cmd = await comanda(id);
    expect(cmd.locatieUrl).toBeNull();
    const o = await detaliu(id);
    expect(o.locatie).toBeNull();
    expect(o.locatieDinComanda).toBe(true);
    const m = await gestiune.post("/api/comenzi").send({ firmaId: firma, client: { nume: "Manuala M13", telefon: "0730 313 012", localitate: "Panciu" }, rezumat: "accesorii", totalLei: "100" });
    expect(m.status, JSON.stringify(m.body)).toBe(201);
    expect(m.body.comanda.locatieUrl).toBeNull();
  });
});

describe("M13 - locatia merge cu adresa lucrarii", () => {
  it("completarea si varianta o preiau; copia doar cand pastreaza clientul", async () => {
    const id = await ofertaComandabila("Client Cu Lucrare", "0730 313 020");
    await salveaza(id, { text: "45.69612, 27.18446" });
    const asteptata = { ...PERECHE, url: LINK_PERECHE, sursa: "COORDONATE" };

    const completare = await agent.post(`/api/oferte/${id}/completare`).send({ motiv: "lipsă la montaj" });
    expect(completare.status, JSON.stringify(completare.body)).toBe(201);
    expect(completare.body.oferta.locatie).toMatchObject(asteptata);

    const varianta = await agent.post(`/api/oferte/${id}/varianta`).send({});
    expect(varianta.status, JSON.stringify(varianta.body)).toBeLessThan(300);
    expect(varianta.body.oferta.locatie).toMatchObject(asteptata);

    const copie = await agent.post(`/api/oferte/${id}/copie`).send({});
    expect(copie.status, JSON.stringify(copie.body)).toBe(201);
    expect(copie.body.oferta.locatie).toMatchObject(asteptata);

    // copia pentru alt client (vecinul): alta lucrare, deci fara locatia celei dintai
    const vecin = await agent.post(`/api/oferte/${id}/copie`).send({ client: { nume: "Vecinul", telefon: "0730 313 021", adresa: "Str. Lucrării 15", localitate: "Golești" } });
    expect(vecin.status, JSON.stringify(vecin.body)).toBe(201);
    expect(vecin.body.oferta.locatie).toBeNull();
  });

  it("completarea la o oferta deja comandata ia locatia de pe comanda (cea corectata acolo)", async () => {
    const id = await ofertaComandabila("Client Comandat Cu Completare", "0730 313 030");
    await salveaza(id, { text: "45.69612, 27.18446" });
    const cmd = await comanda(id);
    // neschimbata pe comanda: completarea o ia intreaga, cu coordonate
    const c1 = await agent.post(`/api/oferte/${id}/completare`).send({ motiv: "lipsă la montaj" });
    expect(c1.status, JSON.stringify(c1.body)).toBe(201);
    expect(c1.body.oferta.locatie).toMatchObject({ ...PERECHE, url: LINK_PERECHE, sursa: "COORDONATE" });
    expect(c1.body.oferta.locatieDinComanda).toBe(false);
    // corectata pe comanda: completarea ia linkul de acolo
    await gestiune.put(`/api/comenzi/${cmd.id}/locatie`).send({ url: LINK }).expect(200);
    const c2 = await agent.post(`/api/oferte/${id}/completare`).send({ motiv: "suplimentare" });
    expect(c2.body.oferta.locatie).toMatchObject({ url: LINK, lat: null, lng: null, sursa: "LINK" });
    // completarea e o oferta „În lucru”: locatia ei se poate schimba de pe pagina ei
    expect((await pune(c2.body.oferta.id, { text: "45.7, 27.2" })).status).toBe(200);
  });
});
