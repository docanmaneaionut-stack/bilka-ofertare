import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { calculeazaOferta } from "../src/modules/mot/calcul.js";
import { grupeleOfertei, imparteLaBan, type OfertaPentruCompunere } from "../src/modules/ofe/compunere.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon, incarcaEtalon, listeazaEtaloane } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S33, oprirea 1 (docs/MODIFICARI-S33.md v1.1, M21 (a) - „Din ce e compus prețul”; „Decizii la planul S33”
// pct. 2: alegerile 1-8): oferta pleaca spre ecran si cu lista rubricilor - cate un rand pe fiecare invelitoare
// si pe fiecare rubrica / grupa cu ceva in ea, fiecare cu partea lui din TOTALUL in lei cu TVA. Adunate, randurile
// dau exact totalul din capul paginii (restul de rotunjire: metoda celor mai mari resturi); totalul e cel al
// motorului, neschimbat. Zona B (supliment) sta in afara adunarii. Semnul galben („altă culoare decât
// învelitoarea”, regula M18 din S31) se judeca pe oferta SALVATA - aceleasi cazuri ca in editor
// (web/src/pages/oferta/s33-alta-culoare.cazuri.json, citite si de testul de ecran). Randul rosu vine din opririle
// de pe server (S31), fara nicio regula schimbata. Doar arata: nu schimba niciun pret si nu opreste nimic.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s33a@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, agent2: `agent2${S}` };
const CAT = "/api/oferte/catalog";
const STANDARD = "Accesorii standard";
const SPECIALE = "Accesorii speciale (2 ML)";
const FIXARE = "Fixare și etanșare";
const AICI = path.dirname(fileURLToPath(import.meta.url));

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let agent2: Agent;
let admin: Agent;
let invelitori: Rand[];

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(ag);
  const firmaId = (await prisma.firma.create({ data: { denumire: "Firma S33a SRL", cui: "RO3301", nrRegCom: "J3301", adresa: "Str. A 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003301", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S33a", firmaId, serieOferta: "ZDA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S33a", firmaId, administratorId: admin1.id, serieOferta: "ZDG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent2, "AGENT", { nume: "Agent Doi S33a", firmaId, administratorId: admin1.id, serieOferta: "ZDH", adaosProcent: 1 });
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

const bani = (s: string) => Math.round(Number(s) * 100);
const sumaBani = (sume: string[]) => sume.reduce((t, s) => t + bani(s), 0);
const t18 = (finisaj: string, grosime: string) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime)!;
const cauta = async (q: string, categorie: string, cheie: Rand = {}): Promise<Rand[]> => (await agent.get(`${CAT}/cauta`).query({ q, categorie, ...cheie }).expect(200)).body.produse;
const speciale = async (cheie: Rand): Promise<Rand[]> => (await agent.get(`${CAT}/speciale`).query({ categorie: SPECIALE, ...cheie }).expect(200)).body.produse;
const lista = async (cheie: Rand, rubrica = FIXARE): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;
const detaliu = async (id: string, cine: Agent = agent): Promise<Rand> => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const randul = (o: Rand, loc: string): Rand => {
  const r = (o.compunere.randuri as Rand[]).find((x) => x.loc === loc);
  expect(r, `rândul ${loc} lipsește: ${(o.compunere.randuri as Rand[]).map((x) => x.loc).join(", ")}`).toBeTruthy();
  return r!;
};
// adunate, randurile dau exact totalul din capul paginii
function verificaAdunarea(o: Rand, ce: string) {
  expect(o.preturi.eroare, ce).toBeNull();
  const total = o.preturi.rezultat.totaluri.documentTotalLei as string;
  expect(o.compunere, ce).toBeTruthy();
  expect(o.compunere.totalLei, ce).toBe(total);
  expect(sumaBani((o.compunere.randuri as Rand[]).map((r) => r.lei)), `${ce}: suma rândurilor`).toBe(bani(total));
  for (const r of o.compunere.randuri as Rand[]) expect(r.lei, `${ce}: ${r.loc}`).toMatch(/^\d+\.\d{2}$/);
}

let nrClient = 0;
async function ofertaNoua(nume: string, cine: Agent = agent): Promise<string> {
  nrClient += 1;
  const r = await cine.post("/api/oferte").send({ client: { nume, telefon: `0733 301 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Probei 33", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
// oferta-model construita din ecran: produsele, cursul etalonului, apoi zona de preturi (tinta, modul, fixurile)
// (oferta-model de completare se face ca in ecran: „Completare la această ofertă”, pe oferta ei de baza)
async function construieste(e: ReturnType<typeof citesteEtalon>): Promise<string> {
  let id: string;
  if (e.intrari.completare_la) {
    const rc = await agent.post(`/api/oferte/${await construieste(citesteEtalon(e.intrari.completare_la))}/completare`).send({ motiv: "Greșeala agentului", text: "pe costul nostru" });
    expect(rc.status, JSON.stringify(rc.body)).toBe(201);
    id = rc.body.oferta.id;
  } else id = await ofertaNoua(`Model ${e.id}`);
  const rp = await agent.put(`/api/oferte/${id}/produse`).send(await corpDinEtalon(e));
  expect(rp.status, JSON.stringify(rp.body)).toBe(200);
  await puneCursulEtalonului(id, e);
  const r = await agent.put(`/api/oferte/${id}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return id;
}
type Inv = { produs: Rand; culoare: string | null };
type Linie = { rubrica: string; produs: Rand; cantitate: string; invelitoare?: string; culoare?: Rand };
async function salveaza(id: string, inv: Inv[], linii: Linie[], extra: Rand = {}, cine: Agent = agent): Promise<Rand> {
  const r = await cine.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: inv.map((i, k) => ({ cheie: `I${k + 1}`, produsId: i.produs.id, culoare: i.culoare, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" })),
    linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, ...(l.invelitoare ? { invelitoare: l.invelitoare } : {}), ...(l.culoare ? { culoare: l.culoare } : {}) })),
    sipci: [],
    zonaB: [],
    ...extra,
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
const MAT = { finisaj: "mat", grosime: "0,50 mm" };
const bordurileMat = async (): Promise<Rand[]> => (await cauta("Bordur", STANDARD, MAT)).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");

describe("împărțirea totalului la ban (metoda celor mai mari resturi)", () => {
  it("părțile dau exact totalul; banii rămași merg, câte unul, la rândurile care au pierdut cel mai mult la tăiere", () => {
    expect(imparteLaBan("100.00", ["1", "1", "1"])).toEqual(["33.34", "33.33", "33.33"]);
    // 10,00 pe ponderile 1 : 2 : 3 : 1 -> 1,428…; 2,857…; 4,285…; 1,428… -> banul ramas il ia randul cu restul cel mai mare
    expect(imparteLaBan("10.00", ["1", "2", "3", "1"])).toEqual(["1.43", "2.86", "4.28", "1.43"]);
    expect(imparteLaBan("16581.10", ["8000", "2010.20", "1386.20", "3204.50"]).reduce((t, s) => t + bani(s), 0)).toBe(1658110);
    // niciun rand nu se abate cu un ban intreg de la partea lui exacta
    const ponderi = ["812.37", "19.99", "0.01", "4410.02", "77.77", "1503.60"];
    const parti = imparteLaBan("7000.03", ponderi);
    const totalPonderi = ponderi.reduce((t, p) => t + Number(p), 0);
    expect(sumaBani(parti)).toBe(700003);
    parti.forEach((p, k) => expect(Math.abs(Number(p) - (7000.03 * Number(ponderi[k])) / totalPonderi)).toBeLessThan(0.01));
  });

  it("total 0 -> toate rândurile 0,00; un singur rând ia tot; fără rânduri -> nimic", () => {
    expect(imparteLaBan("0.00", ["5", "7"])).toEqual(["0.00", "0.00"]);
    expect(imparteLaBan("999.96", ["12.3456"])).toEqual(["999.96"]);
    expect(imparteLaBan("999.96", [])).toEqual([]);
    // ponderi toate zero (nu ar trebui sa apara): totalul tot se imparte intreg, de la primul rand
    expect(sumaBani(imparteLaBan("0.05", ["0", "0", "0"]))).toBe(5);
  });

  it("pe fiecare dintre cele 13 oferte-model, din rezultatul motorului: părțile pe rubrici dau totalul în lei, la ban", () => {
    const ids = listeazaEtaloane();
    expect(ids).toHaveLength(13);
    for (const id of ids) {
      const { etalon, intrare } = incarcaEtalon(id);
      const r = calculeazaOferta(intrare);
      const grupe = new Map<string, number>();
      for (const l of r.linii) grupe.set(`${l.rubrica}|${l.invelitoare ?? ""}`, (grupe.get(`${l.rubrica}|${l.invelitoare ?? ""}`) ?? 0) + Number(l.valoareEur));
      const parti = imparteLaBan(r.totaluri.documentTotalLei, [...grupe.values()].map((v) => v.toFixed(2)));
      expect(sumaBani(parti), `${id} ${etalon.titlu}`).toBe(bani(r.totaluri.documentTotalLei));
    }
  });
});

describe("semnul galben pe oferta salvată — aceleași cazuri ca în editor (M18)", () => {
  type Caz = { nume: string; invelitori: { culoare: string | null }[]; linii: { rubrica: string; invelitoare?: number; sistem?: string; sipca?: boolean; culoare?: { ral: string; finisaj: string; grosime: string | null } }[]; asteptat: Record<string, string> };
  const cazuri = JSON.parse(fs.readFileSync(path.resolve(AICI, "../../web/src/pages/oferta/s33-alta-culoare.cazuri.json"), "utf8")) as Caz[];

  function ofertaDinCaz(c: Caz): OfertaPentruCompunere {
    const inv = c.invelitori.map((i, k) => ({ id: `i${k + 1}`, ordine: k, cod: "TIGLA", denumire: "Țiglă metalică Probă", um: "MP", grup: "Țiglă metalică", familie: "Țiglă metalică Probă", variantaProfil: null, finisaj: "mat", grosime: "0,50 mm", culoare: i.culoare }));
    const liniiInv = inv.map((i, k) => ({ id: `li${k + 1}`, ordine: k, rubrica: "Învelitori", denumire: i.denumire, invelitoareId: i.id, finisaj: i.finisaj, grosime: i.grosime, sistem: null, culoareRal: null, culoareFinisaj: null, culoareGrosime: null }));
    const linii = c.linii.map((l, k) => ({
      id: `l${k + 1}`,
      ordine: inv.length + k,
      rubrica: l.rubrica,
      denumire: `Produs ${k + 1}`,
      invelitoareId: l.invelitoare ? `i${l.invelitoare}` : null,
      finisaj: l.culoare?.finisaj ?? "mat",
      grosime: l.culoare?.grosime ?? null,
      sistem: l.sistem ?? null,
      culoareRal: l.culoare?.ral ?? null,
      culoareFinisaj: l.culoare?.finisaj ?? null,
      culoareGrosime: l.culoare?.grosime ?? null,
    }));
    const sipci = c.linii.flatMap((l, k) => (l.sipca ? [{ id: `s${k + 1}`, linieId: `l${k + 1}`, ordine: k, model: "Oslo", culoare: l.culoare?.ral ?? null }] : []));
    return { invelitori: inv, linii: [...liniiInv, ...linii], sipci };
  }

  it("fișierul comun are cazurile (cu și fără învelitoare, secundară, secțiuni, sisteme pluviale, șipcă, lungimi)", () => {
    expect(cazuri.length).toBeGreaterThanOrEqual(11);
  });

  for (const c of cazuri) {
    it(c.nume, () => {
      const semne = Object.fromEntries(grupeleOfertei(ofertaDinCaz(c)).flatMap((g) => (g.altaCuloare ? [[g.loc, g.altaCuloare]] : [])));
      expect(semne).toEqual(c.asteptat);
    });
  }
});

describe("suma rândurilor = totalul din capul paginii", () => {
  it("pe fiecare dintre cele 13 oferte-model, construite din ecran (produse + prețuri): la ban", async () => {
    for (const id of listeazaEtaloane()) {
      const e = citesteEtalon(id);
      const o = await detaliu(await construieste(e));
      verificaAdunarea(o, `${id} ${e.titlu}`);
      // tot ce intra in total e intr-un rand: fiecare linie a ofertei apare in exact un rand
      const inRanduri = (o.compunere.randuri as Rand[]).flatMap((r) => r.linii as string[]);
      expect([...inRanduri].sort(), id).toEqual((o.preturi.rezultat.linii as Rand[]).map((l) => l.id).sort());
    }
  }, 600_000);

  it("în cele trei moduri de prezentare, cu ținta ca total în lei (R6), cu un preț fix pe o linie și cu „Grupă %”", async () => {
    const e = citesteEtalon("E02");
    const id = await construieste(e);
    verificaAdunarea(await detaliu(id), "simplu, adaos %");

    const pret = async (corp: Rand) => {
      const r = await agent.put(`/api/oferte/${id}/preturi`).send(corp);
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      return r.body.oferta as Rand;
    };
    let o = await pret({ modPrezentare: "LISTA_DISCOUNT_GENERAL", discountGeneralPct: "12" });
    expect(o.preturi.rezultat.totaluri.documentTotalLei).toBeTruthy();
    verificaAdunarea(o, "listă + discount general");
    // randurile sunt dupa discount: adunate dau totalul de platit, nu valoarea de lista
    o = await pret({ modPrezentare: "DISCOUNT_PER_LINIE", discountImplicitPct: "7" });
    verificaAdunarea(o, "discount pe linie");
    o = await pret({ modPrezentare: "SIMPLU", tinta: { tip: "TOTAL_CU_TVA_LEI", valoare: "17000" } });
    expect(o.preturi.rezultat.totaluri.documentTotalLei).toBe("17000.00");
    verificaAdunarea(o, "ținta total în lei");
    // un pret fix in lei cu TVA pe o linie de accesorii
    const linie = (o.linii as Rand[]).find((l) => l.rubrica === STANDARD)!;
    o = await pret({ tinta: { tip: "ADAOS_PCT", valoare: "18" }, linii: [{ id: linie.id, pretFix: { tip: "lei_cu_tva", valoare: "99.90" } }] });
    verificaAdunarea(o, "preț fix pe o linie");
    // „Grupă %” (se salveaza cu produsele)
    const cuGrupa = await agent.put(`/api/oferte/${id}/produse`).send({ ...(await corpDinEtalon(e)), grupaPct: "5" });
    expect(cuGrupa.status, JSON.stringify(cuGrupa.body)).toBe(200);
    verificaAdunarea(cuGrupa.body.oferta, "Grupă 5 %");
    // raspunsul de la salvarea produselor aduce lista la zi, ca totalul
    expect(cuGrupa.body.oferta.compunere.totalLei).toBe(cuGrupa.body.oferta.preturi.rezultat.totaluri.documentTotalLei);
  }, 240_000);
});

describe("rândurile: câte unul pe fiecare învelitoare și pe fiecare rubrică / grupă", () => {
  it("E01 (două învelitori, accesoriile fiecăreia, sistem pluvial): numele, „pe ce e”, „cât e”, ordinea rubricilor", async () => {
    const e = citesteEtalon("E01");
    const o = await detaliu(await construieste(e));
    const randuri = o.compunere.randuri as Rand[];
    expect(randuri[0]).toMatchObject({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală" });
    expect(randuri[1]).toMatchObject({ loc: "inv:2", rubrica: "invelitori", nume: "Învelitoare secundară 2" });
    // „pe ce e” la invelitoare: modelul, finisajul, grosimea, culoarea - textul de pe documente
    const inv = o.invelitori as Rand[];
    for (const [k, i] of inv.entries()) {
      expect(randuri[k].peCe).toContain(i.finisaj);
      expect(randuri[k].peCe).toContain(i.grosime);
      expect(randuri[k].peCe).toContain(String(i.culoare).replace(/^RAL\s*/, ""));
      // „cât e”: suprafata in mp, cu doua zecimale
      const mp = Number((o.preturi.rezultat.cantitati.invelitori as Rand[])[k].mp);
      expect(randuri[k].cat).toBe(`${mp.toFixed(2).replace(".", ",")} mp`);
      expect(randuri[k].linii).toHaveLength(1);
    }
    // accesoriile fiecarei invelitori, pe randul lor, „ca învelitoarea …” (doua invelitori -> spune care)
    const acc1 = randul(o, "standard:inv:1");
    expect(acc1).toMatchObject({ rubrica: "standard", nume: "Accesorii standard", caInvelitoarea: "ca învelitoarea principală" });
    expect(acc1.peCe).toContain(inv[0].finisaj);
    const nrAcc1 = (o.linii as Rand[]).filter((l) => l.rubrica === STANDARD && l.invelitoareId === inv[0].id).length;
    expect(acc1.cat).toBe(`${nrAcc1} ${nrAcc1 === 1 ? "produs" : "produse"}`);
    for (const r of randuri.filter((x) => /:inv:2$/.test(x.loc))) expect(r.caInvelitoarea ?? "ca învelitoarea secundară 2").toBe("ca învelitoarea secundară 2");
    // sistemul pluvial: finisajul, sistemul, culoarea; pe alta culoare decat invelitoarea -> semnul galben
    const pl = randul(o, "pluvial:1");
    expect(pl).toMatchObject({ rubrica: "pluvial", nume: "Sistem pluvial A", caInvelitoarea: null });
    expect(pl.peCe).toMatch(/125 \/ 90|150 \/ 100/);
    expect(pl.peCe).toContain("RAL 3005");
    // ordinea rubricilor de pe ecran: invelitori, accesorii standard, speciale, fixare, pluvial …
    const ordinea = ["invelitori", "standard", "speciale", "fixare", "pluvial", "sipca", "lungimi", null];
    const ranguri = randuri.map((r) => ordinea.indexOf(r.rubrica));
    expect(ranguri).toEqual([...ranguri].sort((a, b) => a - b));
    // fara Zona B -> niciun rand in afara totalului
    expect(o.compunere.zonaB).toBeNull();
    verificaAdunarea(o, "E01");
  }, 120_000);

  it("E07: Zona B nu e rând în adunare — stă sub total, „în afara totalului”, cu numărul de linii și suma ei", async () => {
    const e = citesteEtalon("E07");
    const o = await detaliu(await construieste(e));
    verificaAdunarea(o, "E07");
    expect((o.compunere.randuri as Rand[]).some((r) => /zona b/i.test(r.nume))).toBe(false);
    expect(o.compunere.zonaB).toEqual({ linii: e.intrari.zona_b!.length, lei: o.preturi.rezultat.zonaB.suplimentTotalLei });
    expect(o.compunere.totalLei).toBe("17000.00");
  }, 120_000);

  it("E12 (două rubrici de șipcă), E06 (șipcă fără învelitoare): rândurile de șipcă, cu cantitatea și unitatea ei", async () => {
    const o12 = await detaliu(await construieste(citesteEtalon("E12")));
    verificaAdunarea(o12, "E12");
    const s1 = randul(o12, "sipca:1");
    const s2 = randul(o12, "sipca:2");
    expect(s1).toMatchObject({ rubrica: "sipca", nume: "Șipcă gard 1" });
    expect(s2.nume).toBe("Șipcă gard 2");
    for (const s of [s1, s2]) expect(s.cat).toMatch(/^\d+(\.\d{3})*(,\d+)? (buc|ml|mp|m)$/);
    expect(s1.peCe).toContain((o12.sipci as Rand[])[0].model);

    const o6 = await detaliu(await construieste(citesteEtalon("E06")));
    verificaAdunarea(o6, "E06");
    expect(randul(o6, "sipca:1").nume).toBe("Șipcă gard");
    // fara invelitoare, o singura culoare: nimic de semnalat
    expect(o6.compunere.nrAltaCuloare).toBe(0);
  }, 120_000);

  it("E13 (speciale 2 ML de sine stătătoare), E03 (accesorii la lungimi): secțiunea de sine stătătoare și rândul „la lungimi”, cu culorile lor", async () => {
    const o13 = await detaliu(await construieste(citesteEtalon("E13")));
    verificaAdunarea(o13, "E13");
    const sec = (o13.compunere.randuri as Rand[]).filter((r) => r.rubrica === "speciale");
    expect(sec.length).toBeGreaterThanOrEqual(1);
    for (const [k, r] of sec.entries()) {
      expect(r).toMatchObject({ loc: `speciale:sec:${k + 1}`, nume: "Accesorii speciale (2 ML) — de sine stătătoare", caInvelitoarea: null });
      expect(r.peCe).toMatch(/RAL \d{4}/);
    }
    // fara invelitoare, doua culori: a doua poarta semnul „altă culoare decât prima din ofertă”
    const culori = new Set((o13.linii as Rand[]).map((l) => l.culoareRal));
    if (culori.size > 1) expect((o13.compunere.randuri as Rand[]).filter((r) => r.altaCuloare).map((r) => r.altaCuloare)).toContain("altă culoare decât prima din ofertă");

    const o3 = await detaliu(await construieste(citesteEtalon("E03")));
    verificaAdunarea(o3, "E03");
    const lung = randul(o3, "lungimi");
    expect(lung).toMatchObject({ rubrica: "lungimi", nume: "Accesorii speciale la lungimi (ML)" });
    const nrLung = (o3.linii as Rand[]).filter((l) => l.rubrica === "Accesorii speciale la lungimi (ML)").length;
    expect(lung.cat).toBe(`${nrLung} ${nrLung === 1 ? "produs" : "produse"}`);
    for (const c of new Set((o3.linii as Rand[]).filter((l) => l.rubrica === "Accesorii speciale la lungimi (ML)").map((l) => l.culoareRal as string))) expect(lung.peCe).toContain(c);
  }, 120_000);

  it("o învelitoare: accesoriile ei „ca învelitoarea”; secțiune de sine stătătoare pe altă culoare, cu semnul galben; numărul de lângă total", async () => {
    const borduri = await bordurileMat();
    const id = await ofertaNoua("Sectiune Alta Culoare");
    const o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [
      { rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: STANDARD, produs: borduri[1], cantitate: "2", culoare: { ral: "RAL 3005", ...MAT } },
      { rubrica: STANDARD, produs: borduri[0], cantitate: "1", culoare: { ral: "RAL 7016", ...MAT } },
    ]);
    verificaAdunarea(o, "secțiuni");
    expect((o.compunere.randuri as Rand[]).map((r) => r.loc)).toEqual(["inv:1", "standard:inv:1", "standard:sec:1", "standard:sec:2"]);
    expect(randul(o, "inv:1")).toMatchObject({ nume: "Învelitoare principală", altaCuloare: null, oprire: null });
    expect(randul(o, "standard:inv:1")).toMatchObject({ caInvelitoarea: "ca învelitoarea", altaCuloare: null, cat: "1 produs" });
    expect(randul(o, "standard:inv:1").peCe).toMatch(/mat.*0,50 mm.*RAL 7016/);
    expect(randul(o, "standard:sec:1")).toMatchObject({ nume: "Accesorii standard — de sine stătătoare", altaCuloare: "altă culoare decât învelitoarea", caInvelitoarea: null });
    expect(randul(o, "standard:sec:1").peCe).toMatch(/RAL 3005/);
    expect(randul(o, "standard:sec:2").altaCuloare).toBeNull();
    expect(o.compunere.nrAltaCuloare).toBe(1);
  });

  it("două învelitori, fiecare cu accesoriile ei: rândurile spun a cui sunt; secundara pe altă culoare poartă semnul, accesoriile ei nu", async () => {
    const borduri = await bordurileMat();
    const bordZincat = (await cauta("Bordur", STANDARD, { finisaj: "zincat", grosime: "0,50 mm" })).find((p) => p.finisaj === "zincat" && p.grosime === "0,50 mm");
    const id = await ofertaNoua("Doua Invelitori");
    const o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, { produs: bordZincat ? t18("zincat", "0,50 mm") : t18("mat", "0,50 mm"), culoare: bordZincat ? "ZINC" : "RAL 8017" }], [
      { rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: STANDARD, produs: bordZincat ?? borduri[1], cantitate: "2", invelitoare: "I2" },
    ]);
    verificaAdunarea(o, "două învelitori");
    expect((o.compunere.randuri as Rand[]).map((r) => r.loc)).toEqual(["inv:1", "inv:2", "standard:inv:1", "standard:inv:2"]);
    expect(randul(o, "inv:2")).toMatchObject({ nume: "Învelitoare secundară 2", altaCuloare: "altă culoare decât învelitoarea" });
    expect(randul(o, "standard:inv:1")).toMatchObject({ caInvelitoarea: "ca învelitoarea principală", altaCuloare: null });
    expect(randul(o, "standard:inv:2")).toMatchObject({ caInvelitoarea: "ca învelitoarea secundară 2", altaCuloare: null, oprire: null });
    expect(o.compunere.nrAltaCuloare).toBe(1);
  });

  it("fixare și etanșare: culoarea pieselor colorate (a învelitorii), liniuță când nu e nicio piesă colorată", async () => {
    const fixare = await lista(MAT);
    const colorat = fixare.find((p) => p.finisaj)!;
    const necolorat = fixare.find((p) => !p.finisaj)!;
    expect(colorat && necolorat).toBeTruthy();
    const id = await ofertaNoua("Fixare Culori");
    let o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: FIXARE, produs: necolorat, cantitate: "3", invelitoare: "I1" }]);
    expect(randul(o, "fixare:inv:1")).toMatchObject({ nume: "Fixare și etanșare", peCe: "—", caInvelitoarea: null, cat: "1 produs" });
    o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [
      { rubrica: FIXARE, produs: necolorat, cantitate: "3", invelitoare: "I1" },
      { rubrica: FIXARE, produs: colorat, cantitate: "2", invelitoare: "I1" },
    ]);
    expect(randul(o, "fixare:inv:1")).toMatchObject({ peCe: "RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "2 produse" });
    verificaAdunarea(o, "fixare");
  });

  // „Decizii la planul S33”, pct. 7: la doua sau mai multe invelitori, randul fara nicio piesa colorata spune a cui e
  it("două învelitori, fixare fără nicio piesă colorată la fiecare: rândul spune a cui e — „pentru învelitoarea …” în loc de liniuță", async () => {
    const fixare = await lista(MAT);
    const necolorat = fixare.find((p) => !p.finisaj)!;
    const colorat = fixare.find((p) => p.finisaj)!;
    const id = await ofertaNoua("Fixare Doua Invelitori");
    const inv = [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, { produs: t18("mat", "0,50 mm"), culoare: "RAL 8017" }];
    let o = await salveaza(id, inv, [
      { rubrica: FIXARE, produs: necolorat, cantitate: "3", invelitoare: "I1" },
      { rubrica: FIXARE, produs: necolorat, cantitate: "2", invelitoare: "I2" },
    ]);
    expect(randul(o, "fixare:inv:1")).toMatchObject({ nume: "Fixare și etanșare", peCe: "pentru învelitoarea principală", caInvelitoarea: null });
    expect(randul(o, "fixare:inv:2")).toMatchObject({ nume: "Fixare și etanșare", peCe: "pentru învelitoarea secundară 2", caInvelitoarea: null, altaCuloare: null });
    verificaAdunarea(o, "fixare, două învelitori");
    // cu o piesa colorata, randul spune iar culoarea ei si „ca învelitoarea …”
    o = await salveaza(id, inv, [
      { rubrica: FIXARE, produs: necolorat, cantitate: "3", invelitoare: "I1" },
      { rubrica: FIXARE, produs: necolorat, cantitate: "2", invelitoare: "I2" },
      { rubrica: FIXARE, produs: colorat, cantitate: "2", invelitoare: "I2" },
    ]);
    expect(randul(o, "fixare:inv:1")).toMatchObject({ peCe: "pentru învelitoarea principală", caInvelitoarea: null });
    expect(randul(o, "fixare:inv:2")).toMatchObject({ peCe: "RAL 8017", caInvelitoarea: "ca învelitoarea secundară 2" });
  });
});

describe("rândul roșu: rubrica ce oprește oferta (opririle din S31, arătate și lângă preț)", () => {
  it("învelitoare fără culoare (principală și secundară): rândul ei e roșu, cu numele opririi; cu culoarea aleasă, nimic", async () => {
    const id = await ofertaNoua("Rosu Invelitoare");
    let o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, { produs: t18("zincat", "0,50 mm"), culoare: null }], []);
    expect(randul(o, "inv:1").oprire).toBeNull();
    expect(randul(o, "inv:2").oprire).toMatchObject({ nume: "învelitoare fără culoare" });
    expect(randul(o, "inv:2").oprire.text).toMatch(/nu are culoare/);
    verificaAdunarea(o, "învelitoare fără culoare");
    o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, { produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }], []);
    expect((o.compunere.randuri as Rand[]).every((r) => r.oprire === null)).toBe(true);
  });

  it("accesoriu fără culoare (rămas fără învelitoare): rândul secțiunii e roșu", async () => {
    const d10 = (await speciale(MAT)).find((p) => p.treapta === "D10")!;
    const id = await ofertaNoua("Rosu Fara Culoare");
    const o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: SPECIALE, produs: d10, cantitate: "5" }]);
    const r = (o.compunere.randuri as Rand[]).find((x) => x.rubrica === "speciale")!;
    expect(r.oprire).toMatchObject({ nume: "accesorii fără culoare" });
    expect(r.oprire.text).toContain(d10.denumire);
    expect(randul(o, "inv:1").oprire).toBeNull();
    verificaAdunarea(o, "accesoriu fără culoare");
  });

  it("accesoriu pe altă cheie decât învelitoarea lui (BUG-31): rândul accesoriilor învelitorii e roșu; celelalte rânduri nu", async () => {
    const borduri = await bordurileMat();
    const bordLucios = (await cauta("Bordur", STANDARD, { finisaj: "lucios", grosime: "0,50 mm" })).find((p) => p.finisaj === "lucios" && p.grosime === "0,50 mm")!;
    const necolorat = (await lista(MAT)).find((p) => !p.finisaj)!;
    const id = await ofertaNoua("Rosu Alta Cheie");
    const o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [
      { rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" },
      { rubrica: STANDARD, produs: bordLucios, cantitate: "2", invelitoare: "I1" },
      { rubrica: FIXARE, produs: necolorat, cantitate: "3", invelitoare: "I1" },
    ]);
    const r = randul(o, "standard:inv:1");
    expect(r.oprire).toMatchObject({ nume: "accesorii pe altă cheie" });
    expect(r.oprire.text).toContain(bordLucios.denumire);
    expect(randul(o, "fixare:inv:1").oprire).toBeNull();
    expect(randul(o, "inv:1").oprire).toBeNull();
    // e chiar oprirea de pe server: statusul nu trece, cu acelasi text
    const s = await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" });
    expect(s.status).toBe(409);
    expect(s.body.eroare).toContain(r.oprire.text);
    verificaAdunarea(o, "accesoriu pe altă cheie");
  });
});

describe("unde apare: ciorna, oferta comandată, alt cont", () => {
  it("ciorna are lista ei, cu aceeași regulă de adunare", async () => {
    const r = await agent.post("/api/oferte/ciorna").send({});
    expect([200, 201], JSON.stringify(r.body)).toContain(r.status);
    const borduri = await bordurileMat();
    const o = await salveaza(r.body.oferta.id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" }]);
    expect(o.ciorna).toBe(true);
    verificaAdunarea(o, "ciorna");
    expect((o.compunere.randuri as Rand[]).map((x) => x.loc)).toEqual(["inv:1", "standard:inv:1"]);
  });

  it("oferta fără produse nu are listă; oferta comandată o are din rezultatul salvat și nu are rânduri roșii", async () => {
    const goala = await ofertaNoua("Fara Produse");
    expect((await detaliu(goala)).compunere).toBeNull();

    const id = await ofertaNoua("Comandata S33a");
    const borduri = await bordurileMat();
    await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" }]);
    const inainte = await detaliu(id);
    for (const s of ["DE_COMANDAT", "COMANDAT"]) {
      const rs = await agent.put(`/api/oferte/${id}/status`).send({ status: s, livrareBilka: { tip: "DEPOZIT" } });
      expect(rs.status, JSON.stringify(rs.body)).toBe(200);
    }
    // ca ofertele comandate inainte de regula culorii: invelitoarea fara culoare, direct in baza - nu se opreste
    await prisma.ofertaInvelitoare.updateMany({ where: { ofertaId: id }, data: { culoare: null } });
    const o = await detaliu(id);
    expect(o.status).toBe("COMANDAT");
    verificaAdunarea(o, "comandată");
    expect(o.compunere.totalLei).toBe(inainte.compunere.totalLei);
    expect((o.compunere.randuri as Rand[]).every((x) => x.oprire === null)).toBe(true);
  });

  it("lista poartă doar prețuri de document (lei, cu TVA): nimic despre prețul de bază sau adaos; alt cont nu vede oferta", async () => {
    const id = await ofertaNoua("Drepturi S33a");
    const borduri = await bordurileMat();
    const o = await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: STANDARD, produs: borduri[0], cantitate: "4", invelitoare: "I1" }]);
    expect(Object.keys(o.compunere).sort()).toEqual(["nrAltaCuloare", "randuri", "totalLei", "zonaB"]);
    for (const r of o.compunere.randuri as Rand[]) expect(Object.keys(r).sort()).toEqual(["altaCuloare", "caInvelitoarea", "cat", "lei", "linii", "loc", "nume", "oprire", "peCe", "rubrica"]);
    expect(JSON.stringify(o.compunere)).not.toMatch(/baza|adaos|achizitie/i);
    // Administratorul firmei vede aceeasi lista; agentul celalalt nu vede oferta deloc
    expect((await detaliu(id, admin)).compunere).toEqual(o.compunere);
    expect((await agent2.get(`/api/oferte/${id}`)).status).toBe(403);
  });
});
