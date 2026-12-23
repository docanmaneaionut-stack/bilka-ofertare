import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { coloaneModel } from "../src/modules/adm/exportDate.js";
import type { Compunere, RandCompunere } from "../src/modules/ofe/compunere.js";
import { comparaVariante, type LaturaVarianta } from "../src/modules/ofe/fataDeVarianta.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S33, oprirea 2 (docs/MODIFICARI-S33.md v1.2, M21 (b) - „ce diferă față de varianta de bază”; „Decizii la planul
// S33” pct. 2 si 3: alegerile 9-13). Pe pagina unei variante, oferta pleaca spre ecran si cu comparatia „Față de
// varianta N”: randurile de la (a) ale celor doua variante, imperecheate dupa LOC, cu ce s-a schimbat scos in
// evidenta, cu diferenta in lei pe fiecare rand si pe total (diferentele adunate = diferenta de total, la ban).
// Oferta tine minte din ce varianta a fost facuta (migrarea 32 - o coloana, „variantaDinId”); variantele facute
// inainte se compara cu varianta dinainte (N-1), iar comparatia o spune. Rand galben la curs diferit, la acelasi
// produs cu alt pret de baza si la adaos real diferit cu peste 0,05 puncte procentuale. Doar compara: nu schimba
// nimic in niciuna dintre variante. Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s33b@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}` };
const CAT = "/api/oferte/catalog";
const STANDARD = "Accesorii standard";
const FIXARE = "Fixare și etanșare";
const AICI = path.dirname(fileURLToPath(import.meta.url));

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

const bani = (s: string) => Math.round(Number(s) * 100);

// ------------------------------------------------------------------ regula comparatiei, fara baza de date

const rand = (r: Partial<RandCompunere> & Pick<RandCompunere, "loc" | "nume" | "lei">): RandCompunere => ({ rubrica: null, peCe: "—", caInvelitoarea: null, cat: "1 produs", linii: [], altaCuloare: null, oprire: null, ...r });
const compunere = (randuri: RandCompunere[]): Compunere => ({ totalLei: (randuri.reduce((t, r) => t + bani(r.lei), 0) / 100).toFixed(2), randuri, nrAltaCuloare: 0, zonaB: null });
const linie = (id: string, cod: string, cantitate: string, bazaEur = "10.00") => ({ id, cod, cantitate, bazaEur });
const latura = (versiune: number, randuri: RandCompunere[], linii: LaturaVarianta["linii"], extra: Partial<LaturaVarianta> = {}): LaturaVarianta => ({ versiune, compunere: compunere(randuri), linii, adaosRealPct: "25.0000", cursBnr: "5.3485", dataCurs: "2026-12-22", ...extra });

// exemplul din specificatie: IDM-0061, varianta 2 facuta din varianta 1 prin trecerea invelitorii de pe mat pe Grande Mat
const V1 = latura(
  1,
  [
    rand({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", peCe: "Iberic · mat · 0,50 mm · RAL 7016", cat: "150,00 mp", lei: "8000.00", linii: ["i1"] }),
    rand({ loc: "standard:inv:1", rubrica: "standard", nume: "Accesorii standard", peCe: "mat · 0,50 mm · RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "6 produse", lei: "2010.20", linii: ["a1", "a2"] }),
    rand({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", peCe: "RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "4 produse", lei: "1386.20", linii: ["f1"] }),
    rand({ loc: "pluvial:1", rubrica: "pluvial", nume: "Sistem pluvial A", peCe: "colorat (lucios) · 125 / 90 · RAL 8017", cat: "9 produse", lei: "3204.50", linii: ["p1"] }),
  ],
  [linie("i1", "TIGIBMAT", "150"), linie("a1", "ACMICMAT", "14"), linie("a2", "ABFMAT", "8"), linie("f1", "SURUB", "1200"), linie("p1", "JGH125", "9")],
);
const V2 = latura(
  2,
  [
    rand({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", peCe: "Iberic · Grande Mat · 0,50 mm · RAL 7016", cat: "150,00 mp", lei: "9840.00", linii: ["x1"] }),
    rand({ loc: "standard:inv:1", rubrica: "standard", nume: "Accesorii standard", peCe: "Grande Mat · 0,50 mm · RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "6 produse", lei: "2150.40", linii: ["y1", "y2"] }),
    rand({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", peCe: "RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "4 produse", lei: "1386.20", linii: ["z1"] }),
    rand({ loc: "pluvial:1", rubrica: "pluvial", nume: "Sistem pluvial A", peCe: "colorat (lucios) · 125 / 90 · RAL 8017", cat: "9 produse", lei: "3204.50", linii: ["w1"] }),
  ],
  [linie("x1", "TIGIBGM", "150"), linie("y1", "ACMICGM", "14"), linie("y2", "ABFGM", "8"), linie("z1", "SURUB", "1200"), linie("w1", "JGH125", "9")],
);
const randulC = (c: { randuri: Rand[] }, loc: string): Rand => c.randuri.find((r) => r.loc === loc)!;
const evidentiate = (p: { peCe: { text: string; schimbat: boolean }[] }) => p.peCe.filter((x) => x.schimbat).map((x) => x.text);

describe("M21 (b) - regula comparației dintre două variante", () => {
  it("exemplul din specificație: finisajul schimbat — ce e scos în evidență, diferențele, totalul (+1.980,20 lei · +14 %)", () => {
    const c = comparaVariante(V1, V2);
    expect(c.randuri.map((r) => r.loc)).toEqual(["inv:1", "standard:inv:1", "fixare:inv:1", "pluvial:1"]);
    const inv = randulC(c, "inv:1");
    expect(inv).toMatchObject({ nume: "Învelitoare principală", stare: "schimbat", diferentaLei: "1840.00", nota: null });
    expect(inv.baza.lei).toBe("8000.00");
    expect(inv.aceasta.lei).toBe("9840.00");
    // doar ce difera e scos in evidenta, pe amandoua laturile
    expect(evidentiate(inv.baza)).toEqual(["mat"]);
    expect(evidentiate(inv.aceasta)).toEqual(["Grande Mat"]);
    expect(inv.baza.peCe.map((x: Rand) => x.text)).toEqual(["Iberic", "mat", "0,50 mm", "RAL 7016"]);
    expect(inv.baza.cat).toEqual({ text: "150,00 mp", schimbat: false });
    // accesoriile legate de invelitoare: „au urmat învelitoarea”
    const acc = randulC(c, "standard:inv:1");
    expect(acc).toMatchObject({ stare: "schimbat", diferentaLei: "140.20", nota: "au urmat învelitoarea" });
    expect(evidentiate(acc.aceasta)).toEqual(["Grande Mat"]);
    // la fel la ban, aceleasi produse si cantitati: „neschimbat”
    expect(randulC(c, "fixare:inv:1")).toMatchObject({ stare: "neschimbat", eticheta: "neschimbat", diferentaLei: "0.00" });
    expect(randulC(c, "pluvial:1")).toMatchObject({ stare: "neschimbat", eticheta: "neschimbat", diferentaLei: "0.00" });
    expect(c).toMatchObject({ totalBazaLei: "14600.90", totalLei: "16581.10", diferentaLei: "1980.20", procent: 14 });
    expect(c.atentionari).toEqual([]);
    expect(c.subsol).toBe("Curs și prețuri de bază: aceleași în amândouă variantele (5,3485 din 22.12.2026).");
  });

  it("diferențele de pe rânduri, adunate, dau diferența de total — la ban, și cu rubrici adăugate sau scoase", () => {
    const baza = latura(1, [rand({ loc: "inv:1", nume: "Învelitoare principală", lei: "1000.01", linii: ["i"] }), rand({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", lei: "99.99", linii: ["f"] }), rand({ loc: "sipca:1", rubrica: "sipca", nume: "Șipcă gard", lei: "310.37", linii: ["s"] })], [linie("i", "INV", "20"), linie("f", "SURUB", "3"), linie("s", "SIPCA", "40")]);
    const aceasta = latura(2, [rand({ loc: "inv:1", nume: "Învelitoare principală", lei: "1203.44", linii: ["i"] }), rand({ loc: "standard:inv:1", rubrica: "standard", nume: "Accesorii standard", lei: "77.13", linii: ["a"] }), rand({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", lei: "99.98", linii: ["f"] }), rand({ loc: "pluvial:1", rubrica: "pluvial", nume: "Sistem pluvial A", lei: "644.51", linii: ["p"] })], [linie("i", "INV", "24"), linie("a", "BORD", "2"), linie("f", "SURUB", "3"), linie("p", "JGH", "5")]);
    const c = comparaVariante(baza, aceasta);
    expect(c.randuri.reduce((t, r) => t + bani(r.diferentaLei), 0)).toBe(bani(c.totalLei) - bani(c.totalBazaLei));
    expect(c.diferentaLei).toBe(((bani(c.totalLei) - bani(c.totalBazaLei)) / 100).toFixed(2));
    // randurile celor doua variante, in ordinea rubricilor de pe ecran
    expect(c.randuri.map((r) => r.loc)).toEqual(["inv:1", "standard:inv:1", "fixare:inv:1", "pluvial:1", "sipca:1"]);
    expect(randulC(c, "standard:inv:1")).toMatchObject({ stare: "adaugat", eticheta: "nu era în varianta 1 → adăugat", baza: null, diferentaLei: "77.13" });
    expect(randulC(c, "pluvial:1")).toMatchObject({ stare: "adaugat", baza: null, diferentaLei: "644.51" });
    expect(randulC(c, "sipca:1")).toMatchObject({ stare: "scos", eticheta: "scos", aceasta: null, diferentaLei: "-310.37" });
    expect(randulC(c, "sipca:1").baza.lei).toBe("310.37");
  });

  it("etichetele: „neschimbat” doar la fel la ban; „aceleași produse și cantități — alt preț”; „alte cantități”; „alte produse”", () => {
    const r = (lei: string, cat = "2 produse", linii = ["a", "b"]) => [rand({ loc: "standard:sec:1", rubrica: "standard", nume: "Accesorii standard — de sine stătătoare", peCe: "mat · 0,50 mm · RAL 7016", cat, lei, linii })];
    const liniiBaza = [linie("a", "BORD", "4"), linie("b", "COAMA", "6")];
    const baza = latura(1, r("500.00"), liniiBaza);
    const stare = (aceasta: LaturaVarianta) => randulC(comparaVariante(baza, aceasta), "standard:sec:1");
    expect(stare(latura(2, r("500.00"), liniiBaza))).toMatchObject({ stare: "neschimbat", eticheta: "neschimbat", diferentaLei: "0.00" });
    // un ban diferenta nu mai e „neschimbat”
    expect(stare(latura(2, r("500.01"), liniiBaza))).toMatchObject({ stare: "alt-pret", eticheta: "aceleași produse și cantități — alt preț", diferentaLei: "0.01" });
    expect(stare(latura(2, r("480.00"), liniiBaza))).toMatchObject({ stare: "alt-pret", diferentaLei: "-20.00" });
    // aceleasi produse, alte cantitati (ordinea liniilor nu conteaza)
    expect(stare(latura(2, r("620.00"), [linie("b", "COAMA", "9"), linie("a", "BORD", "4")]))).toMatchObject({ stare: "alte-cantitati", eticheta: "alte cantități", diferentaLei: "120.00" });
    // aceeasi suma, dar alte cantitati: nu e „neschimbat”
    expect(stare(latura(2, r("500.00"), [linie("a", "BORD", "5"), linie("b", "COAMA", "5")]))).toMatchObject({ stare: "alte-cantitati", diferentaLei: "0.00" });
    // un produs inlocuit / un produs in plus
    expect(stare(latura(2, r("530.00"), [linie("a", "BORD", "4"), linie("b", "DOLIE", "6")]))).toMatchObject({ stare: "alte-produse", eticheta: "alte produse" });
    const plus = stare(latura(2, r("700.00", "3 produse", ["a", "b", "c"]), [...liniiBaza, linie("c", "DOLIE", "1")]));
    expect(plus).toMatchObject({ stare: "alte-produse", eticheta: "alte produse" });
    // „cât e” diferit e scos in evidenta pe amandoua laturile
    expect(plus.baza.cat).toEqual({ text: "2 produse", schimbat: true });
    expect(plus.aceasta.cat).toEqual({ text: "3 produse", schimbat: true });
  });

  it("doar culoarea schimbată (același produs, aceeași cantitate): rândul nu e „neschimbat” — culoarea e scoasă în evidență", () => {
    const r = (peCe: string, lei: string) => [rand({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", peCe, cat: "23,00 mp", lei, linii: ["i"] })];
    const c = comparaVariante(latura(1, r("T18 · mat · 0,50 mm · RAL 7016", "1210.14"), [linie("i", "TCT18", "23")]), latura(2, r("T18 · mat · 0,50 mm · RAL 8017", "1210.14"), [linie("i", "TCT18", "23")]));
    expect(c.randuri[0]).toMatchObject({ stare: "schimbat", diferentaLei: "0.00", nota: null });
    expect(evidentiate(c.randuri[0].baza!)).toEqual(["RAL 7016"]);
    expect(evidentiate(c.randuri[0].aceasta!)).toEqual(["RAL 8017"]);
    expect(c).toMatchObject({ diferentaLei: "0.00", procent: 0 });
  });

  it("procentul e rotunjit la întreg, cu semn; fără total la varianta de bază nu se scrie niciun procent", () => {
    const unRand = (lei: string) => [rand({ loc: "inv:1", nume: "Învelitoare principală", lei, linii: ["i"] })];
    const l = [linie("i", "INV", "1")];
    expect(comparaVariante(latura(1, unRand("16040.00"), l), latura(2, unRand("14200.00"), l))).toMatchObject({ diferentaLei: "-1840.00", procent: -11 });
    expect(comparaVariante(latura(1, unRand("10000.00"), l), latura(2, unRand("10049.00"), l))).toMatchObject({ diferentaLei: "49.00", procent: 0 });
    expect(comparaVariante(latura(1, unRand("10000.00"), l), latura(2, unRand("10050.00"), l))).toMatchObject({ procent: 1 });
    // varianta de baza fara produse: totul e „adăugat”, fara procent
    const gol = comparaVariante({ ...latura(1, [], []), compunere: null }, latura(2, unRand("500.00"), l));
    expect(gol).toMatchObject({ totalBazaLei: "0.00", totalLei: "500.00", diferentaLei: "500.00", procent: null });
    expect(gol.randuri[0]).toMatchObject({ stare: "adaugat", baza: null });
  });

  it("rândul galben: curs sau dată de curs diferite", () => {
    const c = comparaVariante({ ...V1, cursBnr: "5.0921", dataCurs: "2026-12-12" }, V2);
    expect(c.atentionari).toEqual(["Varianta 1 e pe cursul 5,0921 (12.12.2026), varianta 2 pe 5,3485 (22.12.2026): o parte din diferență vine din curs, nu din produse."]);
    expect(c.subsol).toBeNull();
    // acelasi curs, alta data de curs: tot se spune
    expect(comparaVariante({ ...V1, dataCurs: "2026-12-21" }, V2).atentionari).toHaveLength(1);
  });

  it("rândul galben: același produs cu alt preț de bază în cele două variante (fără cifre: prețul de bază nu pleacă spre agent)", () => {
    const cuAltPret = (n: number): LaturaVarianta => ({ ...V2, linii: V2.linii.map((l, k) => (k >= V2.linii.length - n ? { ...l, bazaEur: "11.5000" } : l)) });
    // surubul si jgheabul sunt aceleasi produse in amandoua variantele
    expect(comparaVariante(V1, cuAltPret(1)).atentionari).toEqual(["1 produs are alt preț de bază în varianta 2 decât în varianta 1: o parte din diferență vine din prețurile de listă, nu din produse."]);
    expect(comparaVariante(V1, cuAltPret(2)).subsol).toBe("Curs: același în amândouă variantele (5,3485 din 22.12.2026).");
    expect(comparaVariante(V1, cuAltPret(2)).atentionari).toEqual(["2 produse au alt preț de bază în varianta 2 decât în varianta 1: o parte din diferență vine din prețurile de listă, nu din produse."]);
    // produsele care exista doar intr-una dintre variante nu se numara (n-au cu ce se compara)
    expect(comparaVariante(V1, { ...V2, linii: V2.linii.map((l) => (l.cod === "TIGIBGM" ? { ...l, bazaEur: "99" } : l)) }).atentionari).toEqual([]);
    expect(JSON.stringify(comparaVariante(V1, cuAltPret(2)))).not.toMatch(/11[.,]5|bazaEur/);
  });

  it("rândul galben: adaos real diferit cu peste 0,05 puncte procentuale", () => {
    expect(comparaVariante(V1, { ...V2, adaosRealPct: "25.0500" }).atentionari).toEqual([]);
    expect(comparaVariante(V1, { ...V2, adaosRealPct: "24.9600" }).atentionari).toEqual([]);
    expect(comparaVariante(V1, { ...V2, adaosRealPct: "27.4000" }).atentionari).toEqual(["Varianta 1 are adaosul real 25,00 %, varianta 2 — 27,40 %: o parte din diferență vine din adaos, nu din produse."]);
    // mai multe pricini: fiecare pe randul ei, cursul intai
    const toate = comparaVariante({ ...V1, cursBnr: "5.0921", dataCurs: "2026-12-12" }, { ...V2, adaosRealPct: "20.0000", linii: V2.linii.map((l) => (l.cod === "SURUB" ? { ...l, bazaEur: "12" } : l)) });
    expect(toate.atentionari).toHaveLength(3);
    expect(toate.atentionari[0]).toMatch(/cursul/);
    expect(toate.atentionari[1]).toMatch(/preț de bază/);
    expect(toate.atentionari[2]).toMatch(/adaosul real/);
  });

  it("rândul roșu: rubrica din varianta ACEASTA care oprește oferta își păstrează oprirea", () => {
    const oprire = { nume: "accesorii pe altă cheie", text: "Accesoriul … e pe altă cheie decât învelitoarea" };
    const aceasta: LaturaVarianta = { ...V2, compunere: { ...V2.compunere!, randuri: V2.compunere!.randuri.map((r) => (r.loc === "standard:inv:1" ? { ...r, peCe: "mat · 0,50 mm · RAL 7016", oprire } : r)) } };
    const c = comparaVariante(V1, aceasta);
    expect(randulC(c, "standard:inv:1").oprire).toEqual(oprire);
    expect(randulC(c, "inv:1").oprire).toBeNull();
    // oprirea variantei de baza nu se arata aici (e a ei)
    const baza: LaturaVarianta = { ...V1, compunere: { ...V1.compunere!, randuri: V1.compunere!.randuri.map((r) => ({ ...r, oprire })) } };
    expect(comparaVariante(baza, V2).randuri.every((r) => r.oprire === null)).toBe(true);
  });
});

// ------------------------------------------------------------------ migrarea, exportul

describe("migrarea 32 (M21 b) e aditivă", () => {
  it("o singură coloană nouă pe ofertă, cu legătura și indexul ei", () => {
    const sql = fs.readFileSync(path.resolve(AICI, "../prisma/migrations/20261223100000_varianta_din/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)).toEqual([
      'ALTER TABLE "oferta" ADD COLUMN "variantaDinId" TEXT',
      'CREATE INDEX "oferta_variantaDinId_idx" ON "oferta"("variantaDinId")',
      'ALTER TABLE "oferta" ADD CONSTRAINT "oferta_variantaDinId_fkey" FOREIGN KEY ("variantaDinId") REFERENCES "oferta"("id") ON DELETE SET NULL ON UPDATE CASCADE',
    ]);
  });

  it("coloana nouă intră în export (restaurarea ei, în doi pași, e verificată în export-restore.test.ts)", () => {
    expect(coloaneModel("Oferta").map((c) => c.name)).toContain("variantaDinId");
  });
});

// ------------------------------------------------------------------ prin API, pe baza de test

let agent: Agent;
let agent2: Agent;
let admin: Agent;
let invelitori: Rand[];

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(ag);
  const firmaId = (await prisma.firma.create({ data: { denumire: "Firma S33b SRL", cui: "RO3302", nrRegCom: "J3302", adresa: "Str. B 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003302", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S33b", firmaId, serieOferta: "ZEA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S33b", firmaId, administratorId: admin1.id, serieOferta: "ZEG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { nume: "Agent Doi S33b", firmaId, administratorId: admin1.id, serieOferta: "ZEH", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  agent2 = await autentificaAgent(app, EMAIL.agent2);
  admin = await autentificaAgent(app, EMAIL.admin1);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const t18 = (finisaj: string, grosime = "0,50 mm") => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime)!;
const cauta = async (q: string, categorie: string, cheie: Rand = {}): Promise<Rand[]> => (await agent.get(`${CAT}/cauta`).query({ q, categorie, ...cheie }).expect(200)).body.produse;
const lista = async (cheie: Rand, rubrica = FIXARE): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;
const detaliu = async (id: string, cine: Agent = agent): Promise<Rand> => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const borduri = async (finisaj: string): Promise<Rand[]> => (await cauta("Bordur", STANDARD, { finisaj, grosime: "0,50 mm" })).filter((p) => p.finisaj === finisaj && p.grosime === "0,50 mm");
const randulF = (o: Rand, loc: string): Rand => {
  const r = (o.fataDeVarianta.randuri as Rand[]).find((x) => x.loc === loc);
  expect(r, `rândul ${loc} lipsește: ${(o.fataDeVarianta.randuri as Rand[]).map((x) => x.loc).join(", ")}`).toBeTruthy();
  return r!;
};
// diferentele de pe randuri, adunate, dau diferenta de total; totalurile sunt cele din capul paginilor
function verificaDiferentele(o: Rand, baza: Rand, ce: string) {
  const f = o.fataDeVarianta;
  expect(f, ce).toBeTruthy();
  expect(f.totalLei, ce).toBe(o.preturi.rezultat.totaluri.documentTotalLei);
  expect(f.totalBazaLei, ce).toBe(baza.preturi.rezultat.totaluri.documentTotalLei);
  expect(bani(f.diferentaLei), ce).toBe(bani(f.totalLei) - bani(f.totalBazaLei));
  expect((f.randuri as Rand[]).reduce((t, r) => t + bani(r.diferentaLei), 0), `${ce}: suma diferențelor`).toBe(bani(f.diferentaLei));
}

let nrClient = 0;
async function ofertaNoua(nume: string): Promise<string> {
  nrClient += 1;
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon: `0733 302 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Probei 33", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
type Inv = { produs: Rand; culoare: string | null; bucati?: number };
type Linie = { rubrica: string; produs: Rand; cantitate: string; invelitoare?: string; culoare?: Rand };
async function salveaza(id: string, inv: Inv[], linii: Linie[], extra: Rand = {}): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: inv.map((i, k) => ({ cheie: `I${k + 1}`, produsId: i.produs.id, culoare: i.culoare, panotaj: [{ lungimeM: "2", bucati: i.bucati ?? 10 }], montaj: "acoperis" })),
    linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, ...(l.invelitoare ? { invelitoare: l.invelitoare } : {}), ...(l.culoare ? { culoare: l.culoare } : {}) })),
    sipci: [],
    zonaB: [],
    ...extra,
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
async function varianta(id: string, cine: Agent = agent): Promise<Rand> {
  const r = await cine.post(`/api/oferte/${id}/varianta`).send({});
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta;
}
// oferta de pornire a testelor: T18 mat RAL 7016, o bordura legata de ea, o piesa de fixare fara culoare
async function ofertaDeBaza(nume: string): Promise<{ id: string; bordMat: Rand[]; surub: Rand }> {
  const bordMat = await borduri("mat");
  const surub = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).find((p) => !p.finisaj)!;
  const id = await ofertaNoua(nume);
  await salveaza(id, [{ produs: t18("mat"), culoare: "RAL 7016" }], [
    { rubrica: STANDARD, produs: bordMat[0], cantitate: "4", invelitoare: "I1" },
    { rubrica: FIXARE, produs: surub, cantitate: "3", invelitoare: "I1" },
  ]);
  return { id, bordMat, surub };
}

describe("M21 (b) - oferta ține minte din ce variantă a fost făcută", () => {
  it("„Creează variantă” notează varianta de bază; varianta 3 făcută din a 2-a se compară cu a 2-a, cea făcută din prima — cu prima", async () => {
    const { id } = await ofertaDeBaza("Din Ce Varianta");
    const v2 = await varianta(id);
    const v3 = await varianta(v2.id);
    const v4 = await varianta(id);
    expect([v2.versiune, v3.versiune, v4.versiune]).toEqual([2, 3, 4]);
    const inBaza = await prisma.oferta.findMany({ where: { id: { in: [id, v2.id, v3.id, v4.id] } }, select: { id: true, variantaDinId: true } });
    const din = new Map(inBaza.map((o) => [o.id, o.variantaDinId]));
    expect([din.get(id), din.get(v2.id), din.get(v3.id), din.get(v4.id)]).toEqual([null, id, v2.id, id]);
    expect(v2.fataDeVarianta).toMatchObject({ baza: { id, versiune: 1 }, versiune: 2, dinCeAFostFacuta: true, mentiune: null });
    expect(v3.fataDeVarianta).toMatchObject({ baza: { id: v2.id, versiune: 2 }, versiune: 3, dinCeAFostFacuta: true });
    // varianta 4, facuta din prima: se compara cu prima, nu cu varianta dinainte
    expect(v4.fataDeVarianta).toMatchObject({ baza: { id, versiune: 1 }, versiune: 4, dinCeAFostFacuta: true });
  });

  it("pe varianta de pornire (varianta 1) nu apare nimic; nici pe o ofertă fără variante, nici pe ciornă", async () => {
    const { id } = await ofertaDeBaza("Fara Comparatie");
    expect((await detaliu(id)).fataDeVarianta).toBeNull();
    await varianta(id);
    // varianta 1 ramane fara comparatie si dupa ce i s-a facut o varianta
    expect((await detaliu(id)).fataDeVarianta).toBeNull();
    const ciorna = await agent.post("/api/oferte/ciorna").send({});
    expect(ciorna.status, JSON.stringify(ciorna.body)).toBe(201);
    expect(ciorna.body.oferta.fataDeVarianta).toBeNull();
  });

  it("variantă făcută înainte de S33 (fără varianta de bază notată): se compară cu varianta dinainte (N−1), iar comparația o spune", async () => {
    const { id } = await ofertaDeBaza("Varianta Veche");
    const v2 = await varianta(id);
    const v3 = await varianta(id);
    // ca la variantele de pana acum: coloana goala
    await prisma.oferta.updateMany({ where: { id: { in: [v2.id, v3.id] } }, data: { variantaDinId: null } });
    const o3 = await detaliu(v3.id);
    expect(o3.fataDeVarianta).toMatchObject({ baza: { id: v2.id, versiune: 2 }, versiune: 3, dinCeAFostFacuta: false, mentiune: "softul nu știe din ce variantă a fost făcută; compar cu varianta 2" });
    expect((await detaliu(v2.id)).fataDeVarianta).toMatchObject({ baza: { id, versiune: 1 }, dinCeAFostFacuta: false, mentiune: "softul nu știe din ce variantă a fost făcută; compar cu varianta 1" });
    // nimic nu se completeaza inapoi in baza
    expect((await prisma.oferta.findMany({ where: { id: { in: [v2.id, v3.id] } }, select: { variantaDinId: true } })).map((o) => o.variantaDinId)).toEqual([null, null]);
  });
});

describe("M21 (b) - comparația, pe oferte salvate", () => {
  it("variantă abia făcută: toate rândurile „neschimbat”, același total", async () => {
    const { id } = await ofertaDeBaza("Varianta Neschimbata");
    const baza = await detaliu(id);
    const v2 = await varianta(id);
    verificaDiferentele(v2, baza, "variantă neschimbată");
    expect(v2.fataDeVarianta).toMatchObject({ diferentaLei: "0.00", procent: 0, atentionari: [] });
    expect((v2.fataDeVarianta.randuri as Rand[]).map((r) => [r.loc, r.stare])).toEqual([
      ["inv:1", "neschimbat"],
      ["standard:inv:1", "neschimbat"],
      ["fixare:inv:1", "neschimbat"],
    ]);
    expect(v2.fataDeVarianta.subsol).toMatch(/^Curs și prețuri de bază: aceleași în amândouă variantele \(5,3485 din \d{2}\.\d{2}\.\d{4}\)\.$/);
  });

  it("variantă cu finisajul schimbat (mat → lucios), cu accesoriile trecute pe cheia nouă: rândurile, ce e scos în evidență, diferențele", async () => {
    const { id, surub } = await ofertaDeBaza("Finisaj Schimbat");
    const baza = await detaliu(id);
    const v2 = await varianta(id);
    const bordLucios = await borduri("lucios");
    const o = await salveaza(v2.id, [{ produs: t18("lucios"), culoare: "RAL 7016" }], [
      { rubrica: STANDARD, produs: bordLucios[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: FIXARE, produs: surub, cantitate: "3", invelitoare: "I1" },
    ]);
    verificaDiferentele(o, baza, "finisaj schimbat");
    const inv = randulF(o, "inv:1");
    expect(inv).toMatchObject({ nume: "Învelitoare principală", stare: "schimbat" });
    expect(inv.baza.peCe.filter((x: Rand) => x.schimbat).map((x: Rand) => x.text)).toEqual(["mat"]);
    expect(inv.aceasta.peCe.filter((x: Rand) => x.schimbat).map((x: Rand) => x.text)).toEqual(["lucios"]);
    expect(inv.baza.lei).toBe((baza.compunere.randuri as Rand[]).find((r) => r.loc === "inv:1")!.lei);
    expect(inv.aceasta.lei).toBe((o.compunere.randuri as Rand[]).find((r: Rand) => r.loc === "inv:1")!.lei);
    expect(randulF(o, "standard:inv:1")).toMatchObject({ stare: "schimbat", nota: "au urmat învelitoarea" });
    // fixarea: acelasi produs, aceeasi cantitate
    expect(["neschimbat", "alt-pret"]).toContain(randulF(o, "fixare:inv:1").stare);
    expect(o.fataDeVarianta.oprire ?? null).toBeNull();
    expect((o.fataDeVarianta.randuri as Rand[]).every((r) => r.oprire === null)).toBe(true);
    // varianta de baza nu s-a schimbat prin comparare
    expect((await detaliu(id)).preturi.rezultat.totaluri.documentTotalLei).toBe(baza.preturi.rezultat.totaluri.documentTotalLei);
  });

  it("accesoriile rămase pe finisajul vechi (cazul din 19.12): rândul lor e roșu și în comparație, cu numele opririi", async () => {
    const { id, bordMat, surub } = await ofertaDeBaza("Ramase Pe Mat");
    const v2 = await varianta(id);
    const o = await salveaza(v2.id, [{ produs: t18("lucios"), culoare: "RAL 7016" }], [
      { rubrica: STANDARD, produs: bordMat[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: FIXARE, produs: surub, cantitate: "3", invelitoare: "I1" },
    ]);
    expect(randulF(o, "standard:inv:1").oprire).toMatchObject({ nume: "accesorii pe altă cheie" });
    expect(randulF(o, "inv:1").oprire).toBeNull();
  });

  it("rubrică adăugată și rubrică scoasă; doar cantități schimbate", async () => {
    const { id, bordMat, surub } = await ofertaDeBaza("Adaugat Scos");
    const baza = await detaliu(id);
    const v2 = await varianta(id);
    // fixarea scoasa; o sectiune de sine statatoare adaugata; la invelitoare, alte bucati (alta suprafata)
    const o = await salveaza(v2.id, [{ produs: t18("mat"), culoare: "RAL 7016", bucati: 12 }], [
      { rubrica: STANDARD, produs: bordMat[0], cantitate: "6", invelitoare: "I1" },
      { rubrica: STANDARD, produs: bordMat[1], cantitate: "2", culoare: { ral: "RAL 3005", finisaj: "mat", grosime: "0,50 mm" } },
    ]);
    void surub;
    verificaDiferentele(o, baza, "adăugat / scos");
    expect((o.fataDeVarianta.randuri as Rand[]).map((r) => [r.loc, r.stare])).toEqual([
      ["inv:1", "alte-cantitati"],
      ["standard:inv:1", "alte-cantitati"],
      ["standard:sec:1", "adaugat"],
      ["fixare:inv:1", "scos"],
    ]);
    const inv = randulF(o, "inv:1");
    expect(inv.baza.cat.schimbat && inv.aceasta.cat.schimbat).toBe(true);
    expect(inv.baza.peCe.every((x: Rand) => !x.schimbat)).toBe(true);
    expect(randulF(o, "standard:sec:1")).toMatchObject({ eticheta: "nu era în varianta 1 → adăugat", baza: null });
    expect(randulF(o, "fixare:inv:1")).toMatchObject({ eticheta: "scos", aceasta: null });
    expect(bani(randulF(o, "fixare:inv:1").diferentaLei)).toBeLessThan(0);
    // un produs inlocuit in aceeasi grupa: „alte produse”
    const o2 = await salveaza(v2.id, [{ produs: t18("mat"), culoare: "RAL 7016" }], [
      { rubrica: STANDARD, produs: bordMat[1], cantitate: "4", invelitoare: "I1" },
      { rubrica: FIXARE, produs: surub, cantitate: "3", invelitoare: "I1" },
    ]);
    expect(randulF(o2, "standard:inv:1")).toMatchObject({ stare: "alte-produse", eticheta: "alte produse" });
    verificaDiferentele(o2, baza, "alte produse");
  });

  it("aceleași produse și cantități, alt adaos: „alt preț” pe rânduri și rândul galben al adaosului", async () => {
    const { id } = await ofertaDeBaza("Alt Adaos");
    const baza = await detaliu(id);
    const v2 = await varianta(id);
    const adaosBaza = Number(baza.preturi.rezultat.totaluri.adaosRealPct);
    const r = await agent.put(`/api/oferte/${v2.id}/preturi`).send({ tinta: { tip: "ADAOS_PCT", valoare: String(adaosBaza + 10) } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const o = r.body.oferta;
    verificaDiferentele(o, baza, "alt adaos");
    expect((o.fataDeVarianta.randuri as Rand[]).map((x) => x.stare)).toEqual(["alt-pret", "alt-pret", "alt-pret"]);
    expect(bani(o.fataDeVarianta.diferentaLei)).toBeGreaterThan(0);
    expect(o.fataDeVarianta.atentionari).toHaveLength(1);
    expect(o.fataDeVarianta.atentionari[0]).toMatch(/^Varianta 1 are adaosul real \d+,\d{2} %, varianta 2 — \d+,\d{2} %: o parte din diferență vine din adaos, nu din produse\.$/);
  });

  it("variante pe cursuri diferite și cu alt preț de bază la același produs: rândurile galbene", async () => {
    const { id } = await ofertaDeBaza("Alt Curs");
    const v2 = await varianta(id);
    // varianta de baza ramasa pe un curs mai vechi (ca o oferta veche din care s-a facut varianta, apoi cursul variantei a fost reimprospatat)
    await prisma.oferta.update({ where: { id }, data: { cursBnr: "5.0921", cursAchizitie: "5.1500", dataCurs: new Date("2026-12-12T00:00:00Z") } });
    let o = await detaliu(v2.id);
    verificaDiferentele(o, await detaliu(id), "alt curs");
    expect(o.fataDeVarianta.atentionari).toHaveLength(1);
    expect(o.fataDeVarianta.atentionari[0]).toMatch(/^Varianta 1 e pe cursul 5,0921 \(12\.12\.2026\), varianta 2 pe 5,3485 \(\d{2}\.\d{2}\.\d{4}\): o parte din diferență vine din curs, nu din produse\.$/);
    expect(o.fataDeVarianta.subsol).toBeNull();
    // acelasi produs cu alt pret de baza in varianta (cum lasa azi o salvare de produse dupa o lista noua - BUG-36)
    const linieV2 = await prisma.ofertaLinie.findFirstOrThrow({ where: { ofertaId: v2.id, rubrica: STANDARD } });
    await prisma.ofertaLinie.update({ where: { id: linieV2.id }, data: { pretBazaEur: linieV2.pretBazaEur.plus(1) } });
    o = await detaliu(v2.id);
    expect(o.fataDeVarianta.atentionari).toHaveLength(2);
    expect(o.fataDeVarianta.atentionari[1]).toBe("1 produs are alt preț de bază în varianta 2 decât în varianta 1: o parte din diferență vine din prețurile de listă, nu din produse.");
    // pretul de baza nu pleaca spre agent nici prin comparatie
    expect(JSON.stringify(o.fataDeVarianta)).not.toMatch(/bazaEur|pretBaza|achizitie/i);
  });

  it("doar compară: nicio variantă nu se modifică la citirea comparației", async () => {
    const { id } = await ofertaDeBaza("Doar Compara");
    const v2 = await varianta(id);
    const stare = async () => JSON.stringify(await prisma.oferta.findMany({ where: { id: { in: [id, v2.id] } }, orderBy: { versiune: "asc" }, include: { invelitori: { orderBy: { ordine: "asc" } }, linii: { orderBy: { ordine: "asc" } } } }));
    const inainte = await stare();
    await detaliu(v2.id);
    await detaliu(v2.id, admin);
    await detaliu(id);
    expect(await stare()).toBe(inainte);
  });

  it("cine nu vede oferta nu vede nici comparația; Administratorul firmei vede aceeași comparație ca agentul", async () => {
    const { id } = await ofertaDeBaza("Drepturi S33b");
    const v2 = await varianta(id);
    expect((await agent2.get(`/api/oferte/${v2.id}`)).status).toBe(403);
    expect((await agent2.get(`/api/oferte/${id}`)).status).toBe(403);
    const aAgentului = (await detaliu(v2.id)).fataDeVarianta;
    expect((await detaliu(v2.id, admin)).fataDeVarianta).toEqual(aAgentului);
    expect(Object.keys(aAgentului).sort()).toEqual(["atentionari", "baza", "diferentaLei", "dinCeAFostFacuta", "mentiune", "procent", "randuri", "subsol", "totalBazaLei", "totalLei", "versiune"]);
    for (const r of aAgentului.randuri as Rand[]) expect(Object.keys(r).sort()).toEqual(["aceasta", "baza", "diferentaLei", "eticheta", "loc", "nota", "nume", "oprire", "rubrica", "stare"]);
  });

  // datele lasate pentru verificarea din browser (server/scripts/verificari-browser/s33b-fata-de-varianta.cjs)
  it("lasă pentru browser: o ofertă cu trei variante (finisaj schimbat; accesorii rămase pe mat; curs diferit) și una cu variantă veche", async () => {
    const p125 = (await agent.get(`${CAT}/pluvial`).query({ finisaj: "mat", sistem: "125 / 90" }).expect(200)).body;
    const pluvial: Rand[] = [...p125.implicite, ...p125.restul].filter((p: Rand) => p.sistem === "125 / 90").slice(0, 2);
    expect(pluvial.length).toBe(2);
    const bordMat = await borduri("mat");
    const bordLucios = await borduri("lucios");
    const surub = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).find((p) => !p.finisaj)!;
    const id = await ofertaNoua("Variante S33b");
    const liniiMat: Linie[] = [
      { rubrica: STANDARD, produs: bordMat[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: STANDARD, produs: bordMat[1], cantitate: "6", invelitoare: "I1" },
      { rubrica: FIXARE, produs: surub, cantitate: "3", invelitoare: "I1" },
      ...pluvial.map((p): Linie => ({ rubrica: "Sistem pluvial", produs: p, cantitate: "5", culoare: { ral: "RAL 8017", finisaj: "mat", grosime: null } })),
    ];
    await salveaza(id, [{ produs: t18("mat"), culoare: "RAL 7016" }], liniiMat);
    const v2 = await varianta(id);
    const liniiLucios: Linie[] = [{ rubrica: STANDARD, produs: bordLucios[0], cantitate: "4", invelitoare: "I1" }, { rubrica: STANDARD, produs: bordLucios[1] ?? bordLucios[0], cantitate: "6", invelitoare: "I1" }, ...liniiMat.slice(2)];
    const o2 = await salveaza(v2.id, [{ produs: t18("lucios"), culoare: "RAL 7016" }], liniiLucios);
    verificaDiferentele(o2, await detaliu(id), "pentru browser, varianta 2");
    expect(randulF(o2, "inv:1").stare).toBe("schimbat");
    // varianta 3, din a 2-a: accesoriile au ramas pe mat (randul rosu) si o rubrica scoasa
    const v3 = await varianta(v2.id);
    const o3 = await salveaza(v3.id, [{ produs: t18("lucios"), culoare: "RAL 7016" }], liniiMat.slice(0, 3));
    expect(o3.fataDeVarianta.baza.versiune).toBe(2);
    expect(randulF(o3, "standard:inv:1").oprire).toBeTruthy();
    // a doua oferta: varianta „veche” (fara baza notata), cu varianta de baza pe alt curs
    const idVechi = await ofertaNoua("Varianta Veche S33b");
    await salveaza(idVechi, [{ produs: t18("mat"), culoare: "RAL 7016" }], liniiMat.slice(0, 3));
    const vechi2 = await varianta(idVechi);
    await prisma.oferta.update({ where: { id: vechi2.id }, data: { variantaDinId: null } });
    await prisma.oferta.update({ where: { id: idVechi }, data: { cursBnr: "5.0921", cursAchizitie: "5.1500", dataCurs: new Date("2026-12-12T00:00:00Z") } });
    const ov = await detaliu(vechi2.id);
    expect(ov.fataDeVarianta).toMatchObject({ dinCeAFostFacuta: false });
    expect(ov.fataDeVarianta.atentionari).toHaveLength(1);
  });
});
