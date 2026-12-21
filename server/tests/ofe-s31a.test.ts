import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { citesteCsvCorespondenta, incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";
import { textCuloare } from "../src/modules/ofe/documente/continut.js";
import { htmlPentru } from "../src/modules/ofe/documente/index.js";
import { citesteSablon, type Sablon } from "../src/modules/ofe/formularBilka/sablon.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S31, prima oprire (docs/MODIFICARI-S31.md v1.5 - M20, BUG-33, „Decizii la planul S31” pct. 3-5;
// docs/CERERI-BUG-S25.md - BUG-33; FISA-OFERTARE 3.1 si cap. 7):
// - M20: holtsuruburile urmeaza invelitoarea - intr-o sectiune cu finisajul ZINCAT, randurile de holtsuruburi ale
//   listei implicite sunt cele zincate (aceleasi dimensiuni, aceeasi ordine); la celelalte finisaje raman cele in
//   culoare. Regula sta in date: coloana "finisaj" din liste-implicite-oferta.csv - randul cu finisajul completat
//   ia locul randului cu acelasi numar de ordine cand sectiunea are finisajul acela. Pe formularul Bilka cele
//   zincate merg pe aceleasi randuri „HOLTS. PT LEMN / METAL …”, dar NUMAI pe un formular zincat (coloana noua
//   "doar pe finisajul" din tabela de corespondenta); pe un formular colorat raman „Nu au loc”. Holtsuruburile in
//   culoare ajunse pe un formular zincat raman pe randul lor, cu mentiunea ca se comanda zincate.
// - BUG-33 (b), strans la oprirea 2: o invelitoare fara culoare opreste toate statusurile si toate documentele,
//   cu mesajul care o numeste. (d): pe documente, „RAL” doar in fata numerelor, iar culoarea
//   nu se mai scrie cand numele ei e deja in numele finisajului.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s31a@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CAT = "/api/oferte/catalog";
const SABLON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const FIXARE = "Fixare și etanșare";
const DIMENSIUNI = ["lemn – 4,8 × 35", "lemn – 4,8 × 20", "lemn – 4,8 × 55", "lemn – 4,8 × 70", "metal – 4,8 × 19", "metal – 4,8 × 35"];

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let invelitori: Rand[];
let zincate: Rand[]; // cele sase holtsuruburi zincate, in ordinea listei
let inCuloare: Rand[];

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaCorespondentaFormularBilka(prisma);
  const firma = (await prisma.firma.create({ data: { denumire: "Firma S31a SRL", cui: "RO3131", nrRegCom: "J3131", adresa: "Str. E 31", localitate: "Focșani", judet: "Vrancea", telefon: "0700003131", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma, serieOferta: "YFA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S31a", firmaId: firma, administratorId: admin1.id, serieOferta: "YFG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  const ag = await autentificaAgent(app, EMAIL.adminGeneral);
  const r = await ag.post(`/api/adm/con/firme/${firma}/sablon-bilka`).attach("sablon", SABLON);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  agent = await autentificaAgent(app, EMAIL.agent1);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
  zincate = (await lista({ finisaj: "zincat", grosime: "0,50 mm" })).filter((p) => /holțșuruburi/i.test(p.denumire));
  inCuloare = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).filter((p) => /holțșuruburi/i.test(p.denumire));
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const lista = async (cheie: Rand, rubrica = FIXARE): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;
const t18 = (finisaj: string, grosime: string) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime)!;

async function ofertaNoua(nume: string, telefon: string): Promise<string> {
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon, adresa: "Str. Probei 31", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
// T18 cu panotaj (se poate comanda), cu sau fara culoare, si fixarea legata de invelitoare
async function cuInvelitoare(id: string, inv: { produs: Rand; culoare: string | null }, fixare: { produs: Rand; cantitate: string }[], legata = true): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: [{ cheie: "I1", produsId: inv.produs.id, culoare: inv.culoare, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }],
    linii: fixare.map((f, k) => ({ cheie: `F${k}`, rubrica: FIXARE, produsId: f.produs.id, cantitate: f.cantitate, ...(legata ? { invelitoare: "I1" } : { culoare: { ral: inv.culoare ?? "", finisaj: inv.produs.finisaj, grosime: inv.produs.grosime } }) })),
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
const status = (id: string, corp: Rand) => agent.put(`/api/oferte/${id}/status`).send(corp);
async function deComandat(id: string) {
  await status(id, { status: "TRANSMISA" }).expect(200);
  await status(id, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
}
async function formulare(id: string): Promise<{ avertizari: string[]; sabloane: Sablon[] }> {
  const r = await agent.post(`/api/oferte/${id}/formulare-bilka`).send({});
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  const sabloane: Sablon[] = [];
  for (const d of r.body.documente as Rand[]) {
    const dl = await agent.get(`/api/oferte/${id}/documente/${d.id}`).buffer(true).parse((res, cb) => {
      const bucati: Buffer[] = [];
      res.on("data", (b: Buffer) => bucati.push(b));
      res.on("end", () => cb(null, Buffer.concat(bucati)));
    });
    sabloane.push(citesteSablon(dl.body as Buffer));
  }
  return { avertizari: r.body.avertizari as string[], sabloane };
}
// randurile de accesorii completate pe foaia de comanda: numele randului si cantitatea
const accesorii = (s: Sablon) => {
  const celule = s.celule(s.harta.foaie.comanda);
  return s.harta.accesorii.map((r) => ({ nume: String(celule.get(`${r.coloanaNume}${r.rand}`)?.v ?? ""), cantitate: celule.get(`${r.coloanaCantitate}${r.rand}`)?.v })).filter((r) => r.cantitate !== undefined);
};

describe("M20 - la invelitoarea zincata, holtsuruburile sunt cele zincate", () => {
  it("lista implicita pe o cheie zincata: cele sase zincate, in ordinea listei; pe mat sau lucios raman cele in culoare", async () => {
    expect(zincate.map((p) => p.denumire)).toEqual(DIMENSIUNI.map((d) => `Holțșuruburi zincate, ${d} mm`));
    expect(zincate.every((p) => /^SUZ(LE|ME)/.test(p.cod))).toBe(true);
    expect(inCuloare.map((p) => p.denumire)).toEqual(DIMENSIUNI.map((d) => `Holțșuruburi în culoare, ${d} mm`));
    expect(inCuloare.every((p) => /^SUC(LE|ME)/.test(p.cod))).toBe(true);
    // perechile au acelasi numar de ordine si acelasi pret - schimba doar produsul
    expect(zincate.map((p) => p.ordine)).toEqual(inCuloare.map((p) => p.ordine));
    const lucios = (await lista({ finisaj: "lucios", grosime: "0,50 mm" })).filter((p) => /holțșuruburi/i.test(p.denumire));
    expect(lucios.map((p) => p.cod)).toEqual(inCuloare.map((p) => p.cod));
    // restul listei nu e atins de regula: randurile fara holtsuruburi de pe cheia zincata sunt dintre cele de pe mat,
    // in aceeasi ordine (unele produse nu exista la zincat - de pilda cele pe culoare -, ca pana acum)
    const fara = (l: Rand[]) => l.filter((p) => !/holțșuruburi/i.test(p.denumire)).map((p) => p.ordine as number);
    const peMat = fara(await lista({ finisaj: "mat", grosime: "0,50 mm" }));
    const peZincat = fara(await lista({ finisaj: "zincat", grosime: "0,50 mm" }));
    expect(peZincat.length).toBeGreaterThan(5);
    expect(peZincat).toEqual(peMat.filter((o) => peZincat.includes(o)));
    // Magnelis ramane ca azi: holtsuruburi in culoare
    const magnelis = (await lista({ finisaj: "Magnelis", grosime: "0,50 mm" })).filter((p) => /holțșuruburi/i.test(p.denumire));
    expect(magnelis.every((p) => /în culoare/.test(p.denumire))).toBe(true);
  });

  it("regula sta in date: lista implicita are coloana finisaj, cu sase randuri „zincat” pe ordinea 2-7; tabela de corespondenta are cele sase coduri SUZ, doar pe finisajul zincat", async () => {
    const randuri = await prisma.listaImplicitaOferta.findMany({ where: { rubrica: FIXARE, finisaj: { not: null } }, orderBy: { ordine: "asc" } });
    expect(randuri.map((r) => [r.ordine, r.finisaj, r.produs])).toEqual([
      [2, "zincat", "Holțșuruburi zincate, lemn 4,8 × 35"],
      [3, "zincat", "Holțșuruburi zincate, lemn 4,8 × 20"],
      [4, "zincat", "Holțșuruburi zincate, lemn 4,8 × 55"],
      [5, "zincat", "Holțșuruburi zincate, lemn 4,8 × 70"],
      [6, "zincat", "Holțșuruburi zincate, metal 4,8 × 19"],
      [7, "zincat", "Holțșuruburi zincate, metal 4,8 × 35"],
    ]);
    // fisierul fara coloana (randurile de pana acum) inseamna „la orice finisaj”
    expect(await prisma.listaImplicitaOferta.count({ where: { rubrica: FIXARE, finisaj: null } })).toBeGreaterThanOrEqual(16);
    const dinCsv = citesteCsvCorespondenta().filter((r) => /^SUZ/.test(r.cheie));
    expect(dinCsv.map((r) => [r.cheie, r.numeFormular, r.doarFinisaj]).sort()).toEqual(
      [
        ["SUZLE408020", "HOLTS. PT LEMN 250 BUC 4.8*20", "zincat"],
        ["SUZLE408035", "HOLTS. PT LEMN 250 BUC 4.8*35", "zincat"],
        ["SUZLE408055", "HOLTS. PT LEMN 100 BUC 4.8*55", "zincat"],
        ["SUZLE408070", "HOLTS. PT LEMN 100 BUC 4.8*70", "zincat"],
        ["SUZME408019", "HOLTS. PT METAL 250 BUC 4.8*19", "zincat"],
        ["SUZME408035", "HOLTS. PT METAL 250 BUC 4.8*35", "zincat"],
      ].sort(),
    );
    const inBaza = await prisma.corespondentaFormularBilka.findMany({ where: { cheie: { startsWith: "SUZ" } } });
    expect(inBaza).toHaveLength(6);
    expect(inBaza.every((r) => r.doarFinisaj === "zincat")).toBe(true);
    // cele in culoare nu au nicio conditie
    expect((await prisma.corespondentaFormularBilka.findMany({ where: { cheie: { startsWith: "SUCLE" } } })).every((r) => r.doarFinisaj === null)).toBe(true);
  });

  it("IDM-0047 refacuta: T18 zincat 0,50 (ZINC) + 5 cutii de holtsuruburi zincate -> un singur formular, cu 5 pe randul „HOLTS. PT METAL 250 BUC 4.8*19”, fara avertizare", async () => {
    const id = await ofertaNoua("T18 Zincat Cu Suruburi", "0730 310 001");
    const metal19 = zincate.find((p) => p.cod === "SUZME408019")!;
    const o = await cuInvelitoare(id, { produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }, [{ produs: metal19, cantitate: "5" }]);
    expect((o.linii as Rand[]).find((l) => l.rubrica === FIXARE)).toMatchObject({ cod: "SUZME408019", denumire: "Holțșuruburi zincate, metal – 4,8 × 19 mm", cantitate: "5" });
    expect(o.structura.rezultat.formulareBilka).toHaveLength(1);
    await deComandat(id);
    const f = await formulare(id);
    expect(f.sabloane).toHaveLength(1);
    expect(f.avertizari.filter((a) => /Nu au loc|zincate/i.test(a))).toEqual([]);
    expect(accesorii(f.sabloane[0])).toEqual([{ nume: "HOLTS. PT METAL 250 BUC 4.8*19", cantitate: "5" }]);
  });

  it("holtsuruburi zincate pe un formular colorat -> „Nu au loc”, cu motivul; holtsuruburi in culoare pe un formular zincat -> raman pe randul lor, cu mentiunea ca se comanda zincate", async () => {
    const colorat = await ofertaNoua("T18 Mat Cu Suruburi Zincate", "0730 310 002");
    const culoareMat = "RAL 7016";
    // S31, oprirea 2 (BUG-31): holtsuruburile LEGATE de invelitoare ii urmeaza cheia - cele de pe perechea cealalta
    // opresc oferta. Pe formularul celuilalt finisaj mai ajung doar dintr-o sectiune de sine statatoare (cheia ei).
    await cuInvelitoare(colorat, { produs: t18("mat", "0,50 mm"), culoare: culoareMat }, [{ produs: zincate.find((p) => p.cod === "SUZME408019")!, cantitate: "3" }], false);
    await deComandat(colorat);
    const fc = await formulare(colorat);
    const faraLoc = fc.avertizari.find((a) => /^(F\d+: )?Nu au loc în formularul Bilka/.test(a)) ?? "";
    expect(faraLoc).toContain("Holțșuruburi zincate, metal – 4,8 × 19 mm");
    expect(faraLoc).toContain("doar pe un formular zincat");
    expect(fc.sabloane.flatMap(accesorii)).toEqual([]);

    const zincat = await ofertaNoua("T18 Zincat Cu Suruburi In Culoare", "0730 310 003");
    await cuInvelitoare(zincat, { produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }, [{ produs: inCuloare.find((p) => p.cod === "SUCME408019")!, cantitate: "4" }], false);
    await deComandat(zincat);
    const fz = await formulare(zincat);
    expect(fz.avertizari.some((a) => /^(F\d+: )?Nu au loc/.test(a))).toBe(false);
    expect(fz.sabloane.flatMap(accesorii)).toEqual([{ nume: "HOLTS. PT METAL 250 BUC 4.8*19", cantitate: "4" }]);
    const mentiune = fz.avertizari.find((a) => /se comandă pe finisajul formularului \(zincat\)/.test(a)) ?? "";
    expect(mentiune).toContain("Holțșuruburi în culoare, metal – 4,8 × 19 mm");
  });
});

// S31, oprirea 2 (hotararea lui Ionut din 21.12.2026, „Decizii la planul S31” pct. 13): BUG-33 (b) S-A STRANS -
// invelitoarea fara culoare e „incompleta” si opreste TOATE statusurile si TOATE documentele, nu doar „Comandat”
// si formularul. Testul de aici a fost adus la regula noua; testele ei intregi sunt in ofe-s31b.test.ts.
describe("BUG-33 (b) - o invelitoare fara culoare opreste statusul si documentele", () => {
  it("fara culoare: statusul, PDF-ul si „Comandat” sunt refuzate cu mesajul care numeste invelitoarea; cu culoarea pusa trec, cu formular cu tot", async () => {
    const id = await ofertaNoua("T18 Fara Culoare", "0730 310 010");
    const o = await cuInvelitoare(id, { produs: t18("zincat", "0,50 mm"), culoare: null }, []);
    expect(o.invelitori[0].culoare).toBeNull();
    // oferta se salveaza si se calculeaza (HTML-ul documentului se poate alcatui), dar nimic nu pleaca din ea
    const { html } = await htmlPentru(id, "OFERTA");
    expect(html).toContain("T18");
    for (const corp of [{ status: "TRANSMISA" }, { status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }, { status: "COMANDAT", livrareBilka: { tip: "DEPOZIT" } }]) {
      const c = await status(id, corp);
      expect(c.status, corp.status).toBe(409);
      expect(c.body.eroare).toMatch(/nu are culoare/);
      expect(c.body.eroare).toContain("T18");
    }
    const pdf = await agent.post(`/api/oferte/${id}/documente`).send({ tip: "OFERTA" });
    expect(pdf.status).toBe(409);
    expect(pdf.body.eroare).toMatch(/nu are culoare/);
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id } })).status).toBe("IN_LUCRU");
    // detaliul ofertei spune ce invelitori sunt fara culoare (ecranul le marcheaza)
    const d = (await agent.get(`/api/oferte/${id}`).expect(200)).body.oferta as Rand;
    expect(d.invelitoriFaraCuloare).toEqual([d.invelitori[0].id]);

    // cu culoarea pusa: statusurile trec, formularul se genereaza si „Comandat” trece
    await cuInvelitoare(id, { produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }, []);
    expect(((await agent.get(`/api/oferte/${id}`).expect(200)).body.oferta as Rand).invelitoriFaraCuloare).toEqual([]);
    await deComandat(id);
    expect((await agent.post(`/api/oferte/${id}/documente`).send({ tip: "OFERTA" })).status).toBe(201);
    expect((await agent.post(`/api/oferte/${id}/formulare-bilka`).send({})).status).toBe(201);
    const ok = await status(id, { status: "COMANDAT" });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
  });
});

describe("BUG-33 (d) - culoarea pe documente (propunere)", () => {
  it("„RAL” doar in fata numerelor; culoarea nu se mai scrie cand numele ei e deja in numele finisajului", () => {
    expect(textCuloare("RAL 7016", "mat")).toBe("RAL 7016");
    expect(textCuloare("7016", "lucios")).toBe("RAL 7016");
    expect(textCuloare("ZINC", "zincat")).toBe("");
    expect(textCuloare("MAGNELIS", "Magnelis")).toBe("");
    expect(textCuloare("RAL 8003", "RAL 8003")).toBe("");
    expect(textCuloare("8003", "RAL 8003")).toBe("");
    expect(textCuloare("Black Wood", "Wood")).toBe("Black Wood");
    expect(textCuloare("", "mat")).toBe("");
    expect(textCuloare(null, "mat")).toBe("");
    // finisajul pluvialului are alt nume prin natura lui: culoarea se scrie
    expect(textCuloare("RAL 8017", "pluvial mat")).toBe("RAL 8017");
  });

  it("PDF cu invelitoare zincata si fixare: „T18 · zincat · 0,50 mm”, banda „Fixare și etanșare · zincat 0,50 mm” - fara „RAL ZINC”; la o invelitoare vopsita ramane „RAL 7016”", async () => {
    const zincat = await ofertaNoua("T18 Zincat Pe PDF", "0730 310 020");
    await cuInvelitoare(zincat, { produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }, [{ produs: zincate[0], cantitate: "2" }], false);
    for (const tip of ["OFERTA", "DETALIATA", "REZUMAT", "TABEL_FACTURARE"] as const) {
      const { html } = await htmlPentru(zincat, tip);
      expect(html, tip).not.toMatch(/RAL\s+ZINC/i);
      expect(html, tip).not.toMatch(/·\s*ZINC\b/);
    }
    const mat = await ofertaNoua("T18 Mat Pe PDF", "0730 310 021");
    await cuInvelitoare(mat, { produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, [{ produs: inCuloare[0], cantitate: "2" }], false);
    expect((await htmlPentru(mat, "OFERTA")).html).toContain("RAL 7016");
  });
});
