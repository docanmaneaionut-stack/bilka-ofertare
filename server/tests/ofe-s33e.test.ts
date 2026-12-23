import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { coloaneModel } from "../src/modules/adm/exportDate.js";
import { activeazaLista, seteazaPretManual } from "../src/modules/lp/liste.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S33, oprirea 4 - BUG-36 (docs/CERERI-BUG-S25.md; docs/MODIFICARI-S33.md, „Decizii la planul S33” pct. 9 si 11;
// planul scurt docs/verificari/S33-plan-bug36.md; FISA-OFERTARE 11.8 si cap. 15; FISA-CATALOG-PRETURI regula 6):
// INTR-O OFERTA UN PRODUS ARE UN SINGUR PRET DE BAZA - CEL CU CARE A INTRAT IN EA. Il pastreaza la orice salvare
// a produselor, in orice status, si pe varianta, si in ciorna; se schimba doar la „recalculează”.
//   - produsul care n-a fost in oferta ia, la adaugare, pretul listei active;
//   - oferta TINE MINTE preturile produselor care au fost in ea (migrarea 33, o coloana): randul golit si completat
//     din nou, produsul scos si pus la loc ori intors odata cu cheia invelitorii revine cu pretul lui;
//   - produsul scos din lista activa sau dezactivat in catalog, deja in oferta, ramane cu pretul lui si salvarea
//     merge; adaugat acum intr-o oferta in care n-a fost, e refuzat ca pana acum; atentionarea il spune pe nume;
//   - copia si „Treci la ofertă” pornesc pe lista activa (se schimba alegerea 4 de la planul S32);
//   - atentionarea spune cate PRODUSE (nu linii) sunt pe preturi vechi si pe ce lista.
// Pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12): fereastra „Treci la ofertă” primeste si totalul
// de DUPA trecere (calculat doar in citire - e cel pe care il are oferta imediat dupa); atentionarea numara separat
// produsele care AU pret in lista activa, dar altul decat cel din oferta ("produseAltPret" - forma a doua a textului).
// Testele lucreaza cu DOUA liste de pret ale compartimentului Bilka: cea „veche” (pe care se fac ofertele), apoi
// una „noua”, activa, cu preturi schimbate si cu un produs lipsa. Lista noua are, pentru toate produsele reale,
// exact preturile listei de la import - testele si verificarile din browser de dupa acest fisier vad aceleasi
// preturi ca pana acum. Produsele „de proba” au nume care nu se potrivesc cu nicio lista implicita.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s33e@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CAT = "/api/oferte/catalog";
const STANDARD = "Accesorii standard";
const FIXARE = "Fixare și etanșare";
const AICI = path.dirname(fileURLToPath(import.meta.url));
const LISTA_VECHE = "Bilka probă S33e — septembrie 2026";
const LISTA_NOUA = "Bilka probă S33e — ianuarie 2027";
const NUME_SCOASA = "Probă S33e — piesă scoasă din listă";
const NUME_CORECTATA = "Probă S33e — piesă cu preț corectat";
const NUME_TIGLA = "Probă S33e — țiglă dezactivată";

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;
type Linie = { rubrica: string; produs: Rand; cantitate: string; deSine?: boolean };

let agent: Agent;
let admin: Agent;
let adminGeneralId: string;
let compartimentBilka: string;
// produsele reale folosite (din catalogul Bilka) si cele de proba
let tigla: Rand;
let tiglaGrande: Rand;
let coama: Rand;
let bordura: Rand;
let surub: Rand;
let altul: Rand;
let coamaGrande: Rand;
let bordurGrande: Rand;
let scoasa: Rand;
let corectata: Rand;
let tiglaProba: Rand;
// preturile celor doua liste, pe produs
const pretV = new Map<string, string>();
const pretN = new Map<string, string>();
// ofertele facute pe lista veche (inainte de activarea celei noi), pe nume
const veche: Record<string, string> = {};

// preturile de baza au 4 zecimale in baza
const ca4 = (n: number) => n.toFixed(4);
const detaliu = async (id: string, cine: Agent = agent): Promise<Rand> => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const lista = async (cheie: Rand, rubrica: string): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;

let nrClient = 0;
const clientNou = (nume: string): Rand => {
  nrClient += 1;
  return { nume, telefon: `0733 305 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Listei 33", localitate: "Focșani" };
};
async function ofertaNoua(nume: string): Promise<string> {
  const r = await agent.post("/api/oferte").send({ client: clientNou(nume) });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
const corp = (linii: Linie[], opt: { tigla?: Rand; bucati?: number } = {}) => ({
  grupaPct: "0",
  invelitori: [{ cheie: "I1", produsId: (opt.tigla ?? tigla).id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: opt.bucati ?? 10 }], montaj: "acoperis" }],
  linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, ...(l.deSine ? { culoare: { ral: "RAL 7016", finisaj: "mat", grosime: "0,50 mm" } } : { invelitoare: "I1" }) })),
  sipci: [],
  zonaB: [],
});
const trimite = (id: string, linii: Linie[], opt: { tigla?: Rand; bucati?: number; cine?: Agent; mentiuni?: string } = {}) => (opt.cine ?? agent).put(`/api/oferte/${id}/produse`).send({ ...corp(linii, opt), ...(opt.mentiuni ? { mentiuni: opt.mentiuni } : {}) });
async function salveaza(id: string, linii: Linie[], opt: { tigla?: Rand; bucati?: number; cine?: Agent; mentiuni?: string } = {}): Promise<Rand> {
  const r = await trimite(id, linii, opt);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
// liniile obisnuite ale unei oferte de proba
const liniiDeBaza = (coame = "14"): Linie[] => [
  { rubrica: STANDARD, produs: coama, cantitate: coame },
  { rubrica: STANDARD, produs: bordura, cantitate: "8" },
  { rubrica: FIXARE, produs: surub, cantitate: "300" },
];
// preturile de baza ale ofertei, pe produs (le vede Administratorul firmei): produs -> preturile de pe liniile lui
async function baze(id: string): Promise<Map<string, string[]>> {
  const o = await detaliu(id, admin);
  const m = new Map<string, string[]>();
  for (const x of [...o.invelitori, ...o.linii] as Rand[]) m.set(x.produsId, [...new Set([...(m.get(x.produsId) ?? []), ca4(Number(x.pretBazaEur))])]);
  return m;
}
// la fel, citite din baza (ciorna o vede doar autorul ei - Administratorul firmei nu)
async function bazeDinBaza(id: string): Promise<Map<string, string[]>> {
  const o = await prisma.oferta.findUniqueOrThrow({ where: { id }, select: { invelitori: { select: { produsId: true, pretBazaEur: true } }, linii: { select: { produsId: true, pretBazaEur: true } } } });
  const m = new Map<string, string[]>();
  for (const x of [...o.invelitori, ...o.linii]) m.set(x.produsId!, [...new Set([...(m.get(x.produsId!) ?? []), ca4(Number(x.pretBazaEur))])]);
  return m;
}
const pret = (m: Map<string, string[]>, p: Rand): string => (m.get(p.id) ?? ["(nu e în ofertă)"]).join(" | ");
const totaluri = (o: Rand) => ({ total: o.preturi.rezultat.totaluri.documentTotalLei as string, cost: o.preturi.rezultat.totaluri.achizitieContLeiCuTva as string });
const memoria = async (id: string): Promise<Record<string, string> | null> => (await prisma.oferta.findUniqueOrThrow({ where: { id }, select: { preturiBazaProduse: true } })).preturiBazaProduse as Record<string, string> | null;
const listaDinBaza = async (id: string): Promise<string | null> => (await prisma.oferta.findUniqueOrThrow({ where: { id }, select: { listaPret: { select: { denumire: true } } } })).listaPret?.denumire ?? null;

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  adminGeneralId = ag.id;
  const compartimentId = await asiguraCatalogBilka(ag);
  compartimentBilka = compartimentId;
  const firmaId = (await prisma.firma.create({ data: { denumire: "Firma S33e SRL", cui: "RO3305", nrRegCom: "J3305", adresa: "Str. E 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003305", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S33e", firmaId, serieOferta: "ZGA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S33e", firmaId, administratorId: admin1.id, serieOferta: "ZGG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  admin = await autentificaAgent(app, EMAIL.admin1);

  // produsele reale: tigla T18 mat si Grande Mat 0,50 mm, doua accesorii standard pe fiecare cheie, un surub, inca un accesoriu
  const invelitori: Rand[] = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
  const t18 = (finisaj: string) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === "0,50 mm")!;
  tigla = t18("mat");
  tiglaGrande = t18("Grande Mat");
  const cauta = async (q: string, finisaj: string): Promise<Rand[]> => ((await agent.get(`${CAT}/cauta`).query({ q, categorie: STANDARD, finisaj, grosime: "0,50 mm" }).expect(200)).body.produse as Rand[]).filter((p) => p.finisaj === finisaj && p.grosime === "0,50 mm");
  const acelasiPe = (l: Rand[], p: Rand) => l.find((x) => x.familie === p.familie && x.varianta === p.varianta)!;
  const [coameMat, borduriMat] = [await cauta("Coam", "mat"), await cauta("Bordur", "mat")];
  coama = coameMat[0];
  bordura = borduriMat[0];
  altul = borduriMat[1];
  coamaGrande = acelasiPe(await cauta("Coam", "Grande Mat"), coama);
  bordurGrande = acelasiPe(await cauta("Bordur", "Grande Mat"), bordura);
  surub = (await lista({ finisaj: "mat", grosime: "0,50 mm" }, FIXARE)).find((p) => !p.finisaj)!;
  for (const p of [tigla, tiglaGrande, coama, bordura, altul, coamaGrande, bordurGrande, surub]) expect(p, "produs real negăsit în catalogul de test").toBeTruthy();

  // produsele de proba: copii ale unor produse reale, cu alt cod, alt nume si familia lor (nu intra in nicio lista implicita)
  const copie = async (dupa: Rand, cod: string, denumire: string, familie: string): Promise<Rand> => {
    const { id: _id, codIntern: _c, codFurnizor: _f, denumire: _d, familieId: _fam, createdAt: _ca, updatedAt: _ua, ...rest } = await prisma.produs.findUniqueOrThrow({ where: { id: dupa.id } });
    void [_id, _c, _f, _d, _fam, _ca, _ua];
    const fam = await prisma.familie.create({ data: { grupId: rest.grupId, denumire: familie, ordine: 9990 } });
    return prisma.produs.create({ data: { ...rest, codIntern: cod, codFurnizor: cod, denumire, familieId: fam.id, sursa: "test S33e" } });
  };
  scoasa = await copie(coama, "S33E-SCOASA", NUME_SCOASA, "Probă S33e scoasă");
  corectata = await copie(bordura, "S33E-CORECTATA", NUME_CORECTATA, "Probă S33e corectată");
  tiglaProba = await copie(tigla, "S33E-TIGLA", NUME_TIGLA, "Probă S33e țiglă");

  // lista de la import (cea activa acum) si cele doua liste ale testului
  const deLaImport = await prisma.listaPret.findFirstOrThrow({ where: { compartimentId, status: "ACTIVA" } });
  const preturiImport = await prisma.pretListaProdus.findMany({ where: { listaPretId: deLaImport.id }, select: { produsId: true, pret: true } });
  const laImport = new Map(preturiImport.map((p) => [p.produsId, p.pret.toString()]));
  // lista veche: produsele reale folosite in teste au pretul cu 10 % mai mic; restul, ca la import
  const schimbate = new Set([tigla, coama, bordura, surub, altul].map((p) => p.id));
  for (const p of [tigla, tiglaGrande, coama, bordura, altul, coamaGrande, bordurGrande, surub]) {
    pretN.set(p.id, ca4(Number(laImport.get(p.id))));
    pretV.set(p.id, schimbate.has(p.id) ? ca4(Number(laImport.get(p.id)) * 0.9) : ca4(Number(laImport.get(p.id))));
    if (schimbate.has(p.id)) expect(pretV.get(p.id)).not.toBe(pretN.get(p.id));
  }
  pretV.set(scoasa.id, "3.0000");
  pretV.set(corectata.id, "2.0000");
  pretN.set(corectata.id, "2.0000");
  pretV.set(tiglaProba.id, "5.0000");
  pretN.set(tiglaProba.id, "5.5000");
  const listaCu = async (denumire: string, valabilaDeLa: string, preturi: Map<string, string>, proba: Rand[]) => {
    const l = await prisma.listaPret.create({ data: { compartimentId, denumire, valabilaDeLa: new Date(valabilaDeLa), sursa: "test S33e", creataDeId: ag.id } });
    await prisma.pretListaProdus.createMany({ data: [...preturiImport.map((p) => ({ listaPretId: l.id, produsId: p.produsId, pret: preturi.get(p.produsId) ?? p.pret })), ...proba.map((p) => ({ listaPretId: l.id, produsId: p.id, pret: preturi.get(p.id)! }))] });
    await activeazaLista(l.id, ag);
    return l;
  };

  // ---- lista VECHE activa: pe ea se fac ofertele si ciornele „vechi”
  await listaCu(LISTA_VECHE, "2026-09-01", pretV, [scoasa, corectata, tiglaProba]);
  const cuScoase = (): Linie[] => [{ rubrica: STANDARD, produs: scoasa, cantitate: "6" }, ...liniiDeBaza()];
  for (const cheie of ["cantitate", "adaugat", "douaGrupe", "recalculeaza", "cheie", "transmisa", "varianta", "golit", "comandata"]) {
    veche[cheie] = await ofertaNoua(`Probă S33e ${cheie}`);
    await salveaza(veche[cheie], liniiDeBaza());
  }
  for (const cheie of ["scoase", "copie"]) {
    veche[cheie] = await ofertaNoua(`Probă S33e ${cheie}`);
    await salveaza(veche[cheie], cuScoase(), { tigla: tiglaProba });
  }
  const ciorna = async (linii: Linie[]): Promise<string> => {
    const r = await agent.post("/api/oferte/ciorna").send({});
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    await salveaza(r.body.oferta.id, linii);
    return r.body.oferta.id;
  };
  veche.ciorna = await ciorna(liniiDeBaza());
  veche.ciornaTrecere = await ciorna([{ rubrica: STANDARD, produs: scoasa, cantitate: "6" }, ...liniiDeBaza()]);
  veche.ciornaAmandoua = await ciorna(liniiDeBaza());
  // pct. 12 (1): o ciorna cu tinta „total cu TVA în lei” - totalul ei nu se misca la trecere
  veche.ciornaTotalFix = await ciorna(liniiDeBaza());
  expect((await agent.put(`/api/oferte/${veche.ciornaTotalFix}/preturi`).send({ tinta: { tip: "TOTAL_CU_TVA_LEI", valoare: "20000" } })).status).toBe(200);
  // pentru verificarea din browser (server/scripts/verificari-browser/s33e-preturi-de-baza.cjs): oferte si o ciorna
  // facute pe lista veche, neatinse de testele de aici
  for (const [nume, linii, t] of [
    ["Preturi S33e Veche", liniiDeBaza(), tigla],
    ["Preturi S33e Golit", liniiDeBaza(), tigla],
    ["Preturi S33e Copie", liniiDeBaza(), tigla],
    ["Preturi S33e Scoase", cuScoase(), tiglaProba],
    // pct. 12 (2): copiata dupa schimbarea listei, ramane doar cu piesa scoasa din lista (niciun pret de recalculat)
    ["Preturi S33e Piesa Scoasa", cuScoase(), tigla],
  ] as [string, Linie[], Rand][]) {
    await salveaza(await ofertaNoua(nume), linii, { tigla: t });
  }
  const ciornaBrowser = await ciorna(liniiDeBaza());
  await agent.put(`/api/oferte/${ciornaBrowser}/pentru-cine`).send({ pentruCine: "Preturi S33e Ciornă" }).expect(200);

  // ---- lista NOUA activa: preturile de la import pentru produsele reale; piesa „scoasă” nu mai e in ea
  await listaCu(LISTA_NOUA, "2027-01-01", pretN, [corectata, tiglaProba]);
  // ... iar tigla de proba e dezactivata in catalog (are pret in lista noua, dar nu mai e de vanzare)
  await prisma.produs.update({ where: { id: tiglaProba.id }, data: { activ: false } });
}, 300_000);

afterAll(async () => {
  await prisma.$disconnect();
});

// ------------------------------------------------------------------ migrarea, exportul

describe("migrarea 33 (BUG-36) e aditivă", () => {
  it("o singură coloană nouă pe ofertă", () => {
    const sql = fs.readFileSync(path.resolve(AICI, "../prisma/migrations/20261223110000_preturi_baza_produse/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)).toEqual(['ALTER TABLE "oferta" ADD COLUMN "preturiBazaProduse" JSONB']);
  });

  it("coloana nouă intră în export (restaurarea ei e verificată în export-restore.test.ts)", () => {
    expect(coloaneModel("Oferta").map((c) => c.name)).toContain("preturiBazaProduse");
  });
});

// ------------------------------------------------------------------ cele doua liste

describe("BUG-36 - cele două liste de preț ale testului", () => {
  it("oferta făcută pe lista veche e pe prețurile ei; lista nouă, activă, are alte prețuri", async () => {
    expect(await listaDinBaza(veche.cantitate)).toBe(LISTA_VECHE);
    const b = await baze(veche.cantitate);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    const active = await prisma.listaPret.findMany({ where: { compartimentId: compartimentBilka, status: "ACTIVA" }, select: { denumire: true } });
    expect(active.map((l) => l.denumire)).toEqual([LISTA_NOUA]);
  });
});

// ------------------------------------------------------------------ salvarea produselor

describe("BUG-36 - la salvarea produselor, ce era în ofertă își păstrează prețul de bază", () => {
  it("aceeași stare salvată din nou: prețurile de bază, achiziția și totalul nu se mișcă; „⚠ prețuri vechi” și lista ofertei rămân", async () => {
    const id = veche.cantitate;
    const inainte = await detaliu(id);
    expect(inainte.preturiVechi).toBe(true);
    const dupa = await salveaza(id, liniiDeBaza());
    expect(totaluri(dupa)).toEqual(totaluri(inainte));
    expect(dupa.preturiVechi).toBe(true);
    expect(dupa.listaPret.denumire).toBe(LISTA_VECHE);
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
  });

  it("o cantitate schimbată: toate liniile rămân pe prețul ofertei — se mișcă doar cât face cantitatea în plus", async () => {
    const id = veche.cantitate;
    const inainte = await detaliu(id, admin);
    const dupa = await salveaza(id, liniiDeBaza("16"));
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    expect(dupa.preturiVechi).toBe(true);
    expect(dupa.listaPret.denumire).toBe(LISTA_VECHE);
    // pretul de baza x cantitatea, adunat pe linii, creste exact cu 2 coame la pretul VECHI
    const eur = (o: Rand) => (o.linii as Rand[]).filter((l) => l.rubrica !== "Învelitori").reduce((t, l) => t + Number(l.pretBazaEur) * Number(l.cantitate), 0);
    const dupaAdmin = await detaliu(id, admin);
    expect(ca4(eur(dupaAdmin) - eur(inainte))).toBe(ca4(2 * Number(pretV.get(coama.id))));
  });

  it("oferta ține minte prețurile produselor ei (în bază); spre Agent nu pleacă nici ele, nici prețul de bază", async () => {
    const id = veche.cantitate;
    const m = await memoria(id);
    expect(m).not.toBeNull();
    expect(Object.keys(m!).sort()).toEqual([tigla, coama, bordura, surub].map((p) => p.id).sort());
    for (const p of [tigla, coama, bordura, surub]) expect(ca4(Number(m![p.id])), p.denumire).toBe(pretV.get(p.id));
    const text = JSON.stringify(await detaliu(id));
    expect(text).not.toMatch(/preturiBazaProduse|pretBazaEur|bazaEur/);
    // Administratorul firmei vede pretul de baza pe linii (ca pana acum), dar memoria nu pleaca spre ecran
    const textAdmin = JSON.stringify(await detaliu(id, admin));
    expect(textAdmin).toMatch(/pretBazaEur/);
    expect(textAdmin).not.toMatch(/preturiBazaProduse/);
  });

  it("produs adăugat: doar linia lui e pe lista nouă; atenționarea numără restul și spune cele două liste", async () => {
    const id = veche.adaugat;
    const dupa = await salveaza(id, [...liniiDeBaza(), { rubrica: STANDARD, produs: altul, cantitate: "5" }]);
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    expect(pret(b, altul)).toBe(pretN.get(altul.id));
    expect(pret(b, altul)).not.toBe(pretV.get(altul.id));
    expect(dupa.preturiVechi).toBe(true);
    expect(dupa.listaPret.denumire).toBe(LISTA_VECHE);
    expect(dupa.atentionarePreturi).toEqual({ produseVechi: 4, produseAltPret: 4, produseTotal: 5, listaOfertei: LISTA_VECHE, listaActiva: LISTA_NOUA, aceeasiLista: false, faraPretActiv: [], dezactivate: [] });
    // produsul nou e si el tinut minte, cu pretul cu care a intrat
    expect(ca4(Number((await memoria(id))![altul.id]))).toBe(pretN.get(altul.id));
  });

  it("același produs adăugat într-o a doua grupă (de sine stătătoare): prețul din ofertă, la amândouă liniile; se numără o dată", async () => {
    const id = veche.douaGrupe;
    const dupa = await salveaza(id, [...liniiDeBaza(), { rubrica: STANDARD, produs: coama, cantitate: "3", deSine: true }]);
    expect((dupa.linii as Rand[]).filter((l) => l.produsId === coama.id)).toHaveLength(2);
    const b = await baze(id);
    expect(b.get(coama.id)).toEqual([pretV.get(coama.id)]);
    // 4 produse (invelitoarea - o data, desi are si randul ei, si linia ei; coama - o data, desi e pe doua linii)
    expect(dupa.atentionarePreturi).toMatchObject({ produseVechi: 4, produseTotal: 4 });
  });

  it("„recalculează”: toate trec pe lista activă, atenționarea dispare, „Lista de preț” devine cea activă, memoria se golește", async () => {
    const id = veche.recalculeaza;
    expect((await detaliu(id)).atentionarePreturi).toMatchObject({ produseVechi: 4, produseTotal: 4, aceeasiLista: false });
    const r = await agent.post(`/api/oferte/${id}/recalculeaza-preturi`);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.preturiVechi).toBe(false);
    expect(r.body.oferta.atentionarePreturi).toBeNull();
    expect(r.body.oferta.listaPret.denumire).toBe(LISTA_NOUA);
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretN.get(p.id));
    expect(await memoria(id)).toBeNull();
    // de aici, oferta tine minte preturile noi
    await salveaza(id, liniiDeBaza("15"));
    const m = await memoria(id);
    for (const p of [tigla, coama, bordura, surub]) expect(ca4(Number(m![p.id])), p.denumire).toBe(pretN.get(p.id));
  });

  it("rândul golit și completat din nou, produsul scos și pus la loc: revin cu prețul din ofertă", async () => {
    const id = veche.golit;
    // salvarea automata pleaca intre timp cu randul gol: coama nu mai e linie
    await salveaza(id, liniiDeBaza().filter((l) => l.produs.id !== coama.id));
    expect((await baze(id)).has(coama.id)).toBe(false);
    await salveaza(id, liniiDeBaza("16"));
    expect(pret(await baze(id), coama)).toBe(pretV.get(coama.id));
    // la fel invelitoarea: schimbata cu alta si pusa la loc
    await salveaza(id, liniiDeBaza(), { tigla: tiglaGrande });
    expect(pret(await baze(id), tiglaGrande)).toBe(pretN.get(tiglaGrande.id));
    await salveaza(id, liniiDeBaza());
    expect(pret(await baze(id), tigla)).toBe(pretV.get(tigla.id));
    // ... si produsul adaugat intre timp (pe lista noua) revine cu pretul cu care a intrat el
    await prisma.pretListaProdus.updateMany({ where: { produsId: tiglaGrande.id, listaPret: { status: "ACTIVA" } }, data: { pret: "99.99" } });
    try {
      await salveaza(id, liniiDeBaza(), { tigla: tiglaGrande });
      expect(pret(await baze(id), tiglaGrande)).toBe(pretN.get(tiglaGrande.id));
    } finally {
      await prisma.pretListaProdus.updateMany({ where: { produsId: tiglaGrande.id, listaPret: { status: "ACTIVA" } }, data: { pret: pretN.get(tiglaGrande.id)! } });
    }
  });

  it("schimbarea cheii învelitorii (BUG-31): piesele de pe cheia nouă iau prețul listei active, restul rămân; întoarse, revin la prețul lor", async () => {
    const id = veche.cheie;
    const peGrande: Linie[] = [
      { rubrica: STANDARD, produs: coamaGrande, cantitate: "14" },
      { rubrica: STANDARD, produs: bordurGrande, cantitate: "8" },
      { rubrica: FIXARE, produs: surub, cantitate: "300" },
    ];
    const dupa = await salveaza(id, peGrande, { tigla: tiglaGrande });
    let b = await baze(id);
    for (const p of [tiglaGrande, coamaGrande, bordurGrande]) expect(pret(b, p), p.denumire).toBe(pretN.get(p.id));
    expect(pret(b, surub)).toBe(pretV.get(surub.id));
    // oferta are acum linii pe doua randuri de preturi: atentionarea ramane, cu lista ofertei cea veche
    expect(dupa.preturiVechi).toBe(true);
    expect(dupa.listaPret.denumire).toBe(LISTA_VECHE);
    expect(dupa.atentionarePreturi).toMatchObject({ produseVechi: 1, produseTotal: 4, listaOfertei: LISTA_VECHE, listaActiva: LISTA_NOUA });
    // inapoi pe mat: tigla si accesoriile revin cu preturile lor din oferta
    await salveaza(id, liniiDeBaza());
    b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
  });

  it("oferta transmisă („Modific aici”): aceeași purtare, cu istoricul ei ca până acum", async () => {
    const id = veche.transmisa;
    expect((await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" })).status).toBe(200);
    const dupa = await salveaza(id, liniiDeBaza("20"), { mentiuni: "clientul mai vrea coame" });
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    expect(dupa.listaPret.denumire).toBe(LISTA_VECHE);
    expect(dupa.preturiVechi).toBe(true);
    // pe oferta care nu mai e „În lucru”, „recalculează” ramane refuzat
    expect((await agent.post(`/api/oferte/${id}/recalculeaza-preturi`)).status).toBe(409);
  });

  it("varianta: pornește cu prețurile ofertei de bază, le păstrează la salvare și îi moștenește memoria", async () => {
    const id = veche.varianta;
    // in oferta de baza, bordura e scoasa (ramane doar in memoria ofertei)
    await salveaza(id, liniiDeBaza().filter((l) => l.produs.id !== bordura.id));
    const r = await agent.post(`/api/oferte/${id}/varianta`);
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const v = r.body.oferta.id as string;
    expect(r.body.oferta.listaPret.denumire).toBe(LISTA_VECHE);
    let b = await baze(v);
    for (const p of [tigla, coama, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    // o cantitate schimbata in varianta, apoi bordura pusa la loc: toate pe preturile ofertei
    await salveaza(v, liniiDeBaza("18").filter((l) => l.produs.id !== bordura.id));
    await salveaza(v, liniiDeBaza("18"));
    b = await baze(v);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretV.get(p.id));
    // oferta de baza nu e atinsa de ce se face in varianta
    expect((await baze(id)).has(bordura.id)).toBe(false);
  });

  it("ciorna: aceeași regulă — ce era în ea rămâne pe prețul lui", async () => {
    const id = veche.ciorna;
    const dupa = await salveaza(id, liniiDeBaza("17"));
    expect(dupa.ciorna).toBe(true);
    expect(dupa.preturiVechi).toBe(true);
    const m = await memoria(id);
    for (const p of [tigla, coama, bordura, surub]) expect(ca4(Number(m![p.id])), p.denumire).toBe(pretV.get(p.id));
    const linii = await prisma.ofertaLinie.findMany({ where: { ofertaId: id }, select: { produsId: true, pretBazaEur: true } });
    for (const l of linii) expect(ca4(Number(l.pretBazaEur))).toBe(pretV.get(l.produsId!));
  });

  it("oferta comandată nu e atinsă: produsele ei nu se mai salvează", async () => {
    const id = veche.comandata;
    await prisma.oferta.update({ where: { id }, data: { status: "COMANDAT" } });
    expect((await trimite(id, liniiDeBaza("30"))).status).toBe(409);
    const linii = await prisma.ofertaLinie.findMany({ where: { ofertaId: id }, select: { produsId: true, pretBazaEur: true } });
    for (const l of linii) expect(ca4(Number(l.pretBazaEur))).toBe(pretV.get(l.produsId!));
  });
});

// ------------------------------------------------------------------ produsul scos din lista / dezactivat

describe("BUG-36 - produsul scos din lista activă sau dezactivat în catalog, deja în ofertă", () => {
  it("salvarea merge: amândouă rămân în ofertă, aceleași produse, cu prețul lor", async () => {
    const id = veche.scoase;
    const inainte = await detaliu(id, admin);
    const r = await trimite(id, [{ rubrica: STANDARD, produs: scoasa, cantitate: "6" }, ...liniiDeBaza("16")], { tigla: tiglaProba });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const dupa = await detaliu(id, admin);
    expect((dupa.invelitori as Rand[]).map((i) => [i.produsId, i.denumire, ca4(Number(i.pretBazaEur))])).toEqual([[tiglaProba.id, NUME_TIGLA, "5.0000"]]);
    const piesa = (dupa.linii as Rand[]).find((l) => l.produsId === scoasa.id)!;
    expect([piesa.denumire, piesa.cantitate, ca4(Number(piesa.pretBazaEur))]).toEqual([NUME_SCOASA, "6", "3.0000"]);
    expect((dupa.linii as Rand[]).map((l) => l.produsId).sort()).toEqual((inainte.linii as Rand[]).map((l) => l.produsId).sort());
    expect(dupa.preturi.eroare).toBeNull();
  });

  it("atenționarea le spune pe nume: cel fără preț în lista activă și cel dezactivat", async () => {
    const o = await detaliu(veche.scoase);
    expect(o.preturiVechi).toBe(true);
    // 5 produse: tigla de proba (5,00 fata de 5,50), piesa scoasa (fara pret), coama, bordura, surubul (lista veche)
    // (dintre cele 5, piesa scoasa nu are pret in lista activa: 4 au pret acolo, dar altul)
    expect(o.atentionarePreturi).toEqual({ produseVechi: 5, produseAltPret: 4, produseTotal: 5, listaOfertei: LISTA_VECHE, listaActiva: LISTA_NOUA, aceeasiLista: false, faraPretActiv: [NUME_SCOASA], dezactivate: [NUME_TIGLA] });
  });

  it("nu e oprire: statusul merge mai departe", async () => {
    const id = veche.scoase;
    const o = await detaliu(id);
    // niciun rand rosu in lista „Din ce e compus prețul” (randurile rosii sunt opririle ofertei)
    expect((o.compunere.randuri as Rand[]).filter((r) => r.oprire !== null)).toEqual([]);
    const r = await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    await prisma.oferta.update({ where: { id }, data: { status: "IN_LUCRU" } });
  });

  it("„recalculează” rămâne refuzat pe o asemenea ofertă, cu mesajul de până acum", async () => {
    const r = await agent.post(`/api/oferte/${veche.scoase}/recalculeaza-preturi`);
    expect(r.status).toBe(409);
    expect(r.body.eroare).toBe(`Fără preț în lista activă: ${NUME_SCOASA}`);
  });

  it("adăugate acum într-o ofertă în care n-au fost: refuzate, ca până acum", async () => {
    const id = await ofertaNoua("Probă S33e adăugare refuzată");
    const cuScoasa = await trimite(id, [{ rubrica: STANDARD, produs: scoasa, cantitate: "2" }]);
    expect(cuScoasa.status).toBe(400);
    expect(cuScoasa.body.eroare).toMatch(/nu există în catalog sau nu are preț în lista activă/);
    const cuDezactivata = await trimite(id, [], { tigla: tiglaProba });
    expect(cuDezactivata.status).toBe(400);
    expect(cuDezactivata.body.eroare).toMatch(/inactiv în catalog/);
    expect(await prisma.ofertaLinie.count({ where: { ofertaId: id } })).toBe(0);
  });

  it("scoase din ofertă și puse la loc (rândul golit și completat din nou): revin, cu prețul lor", async () => {
    const id = veche.scoase;
    await salveaza(id, liniiDeBaza(), { tigla: tiglaProba });
    expect((await baze(id)).has(scoasa.id)).toBe(false);
    await salveaza(id, [{ rubrica: STANDARD, produs: scoasa, cantitate: "7" }, ...liniiDeBaza()], { tigla: tiglaProba });
    const b = await baze(id);
    expect(pret(b, scoasa)).toBe("3.0000");
    expect(pret(b, tiglaProba)).toBe("5.0000");
  });
});

// ------------------------------------------------------------------ un pret corectat in lista activa

describe("BUG-36 - un preț corectat de mână în lista activă", () => {
  it("oferta existentă nu se mișcă la salvare; atenționarea spune câte produse au alt preț decât cel de acum", async () => {
    const id = await ofertaNoua("Probă S33e preț corectat");
    await salveaza(id, [{ rubrica: STANDARD, produs: corectata, cantitate: "4" }, ...liniiDeBaza()]);
    expect((await detaliu(id)).atentionarePreturi).toBeNull();
    // pentru verificarea din browser: inca o oferta pe lista activa, facuta inaintea corectiei
    const b = await ofertaNoua("Preturi S33e Corectat");
    await salveaza(b, [{ rubrica: STANDARD, produs: corectata, cantitate: "4" }, ...liniiDeBaza()]);
    await seteazaPretManual(corectata.id, 2.4, await prisma.utilizator.findUniqueOrThrow({ where: { id: adminGeneralId } }));
    const dupa = await salveaza(id, [{ rubrica: STANDARD, produs: corectata, cantitate: "9" }, ...liniiDeBaza()]);
    expect(pret(await baze(id), corectata)).toBe("2.0000");
    expect(dupa.preturiVechi).toBe(true);
    expect(dupa.atentionarePreturi).toEqual({ produseVechi: 1, produseAltPret: 1, produseTotal: 5, listaOfertei: LISTA_NOUA, listaActiva: LISTA_NOUA, aceeasiLista: true, faraPretActiv: [], dezactivate: [] });
    // la cerere, trece pe pretul corectat
    const r = await agent.post(`/api/oferte/${id}/recalculeaza-preturi`);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(pret(await baze(id), corectata)).toBe("2.4000");
    expect(r.body.oferta.atentionarePreturi).toBeNull();
    expect((await detaliu(b)).atentionarePreturi).toMatchObject({ produseVechi: 1, produseTotal: 5, aceeasiLista: true });
  });
});

// ------------------------------------------------------------------ copia

describe("BUG-36 - copia pornește pe lista activă", () => {
  it("prețurile de bază se iau din lista activă chiar la copiere; produsul fără preț activ și cel dezactivat rămân cu prețul lor și sunt numite", async () => {
    const r = await agent.post(`/api/oferte/${veche.copie}/copie`).send({});
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const id = r.body.oferta.id as string;
    expect(r.body.oferta.listaPret.denumire).toBe(LISTA_NOUA);
    const b = await baze(id);
    for (const p of [coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretN.get(p.id));
    expect(pret(b, scoasa)).toBe("3.0000");
    expect(pret(b, tiglaProba)).toBe("5.0000");
    expect(await memoria(id)).toBeNull();
    // pct. 12 (2): cu pret in lista activa, dar altul - doar tigla dezactivata (5,00 fata de 5,50); piesa scoasa nu se numara
    expect(r.body.oferta.atentionarePreturi).toEqual({ produseVechi: 2, produseAltPret: 1, produseTotal: 5, listaOfertei: LISTA_NOUA, listaActiva: LISTA_NOUA, aceeasiLista: true, faraPretActiv: [NUME_SCOASA], dezactivate: [NUME_TIGLA] });
    // oferta de la care a plecat nu e atinsa
    const sursa = await baze(veche.copie);
    for (const p of [coama, bordura, surub]) expect(pret(sursa, p), p.denumire).toBe(pretV.get(p.id));
    expect(await listaDinBaza(veche.copie)).toBe(LISTA_VECHE);
  });

  it("cu lista neschimbată între timp: copia are exact prețurile ofertei, fără atenționare", async () => {
    const sursa = await ofertaNoua("Probă S33e copie pe lista activă");
    const o = await salveaza(sursa, liniiDeBaza());
    const r = await agent.post(`/api/oferte/${sursa}/copie`).send({});
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.oferta.atentionarePreturi).toBeNull();
    expect(r.body.oferta.preturiVechi).toBe(false);
    expect(totaluri(r.body.oferta)).toEqual(totaluri(o));
  });
});

// ------------------------------------------------------------------ „Treci la ofertă”

describe("BUG-36 - „Treci la ofertă” pornește pe lista activă", () => {
  const fereastra = async (id: string): Promise<Rand> => (await agent.get(`/api/oferte/${id}/treci-la-oferta`).expect(200)).body.trecere;
  const trece = (id: string, nume: string) => agent.post(`/api/oferte/${id}/treci-la-oferta`).send({ client: clientNou(nume) });

  it("fereastra spune că lista s-a schimbat (doar citire); la trecere prețurile de bază trec pe lista activă, „Lista de preț” devine cea activă, memoria se golește", async () => {
    const id = veche.ciornaTrecere;
    const inCiorna = await detaliu(id);
    const f = await fereastra(id);
    expect(f).toMatchObject({ cursSchimbat: false, listaSchimbata: true, totalCiornaLei: totaluri(inCiorna).total });
    // fereastra doar citeste: ciorna e neatinsa
    expect(pret(await bazeDinBaza(id), coama)).toBe(pretV.get(coama.id));
    expect(await listaDinBaza(id)).toBe(LISTA_VECHE);
    const r = await trece(id, "Probă S33e Trecere Lista");
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.oferta.ciorna).toBe(false);
    expect(r.body.oferta.listaPret.denumire).toBe(LISTA_NOUA);
    const b = await baze(id);
    for (const p of [tigla, coama, bordura, surub]) expect(pret(b, p), p.denumire).toBe(pretN.get(p.id));
    // produsul fara pret in lista activa ramane cu pretul lui si e numit
    expect(pret(b, scoasa)).toBe("3.0000");
    // pct. 12 (2): niciun produs cu pret in lista activa nu difera - ramane doar randul cu numele
    expect(r.body.oferta.atentionarePreturi).toEqual({ produseVechi: 1, produseAltPret: 0, produseTotal: 5, listaOfertei: LISTA_NOUA, listaActiva: LISTA_NOUA, aceeasiLista: true, faraPretActiv: [NUME_SCOASA], dezactivate: [] });
    expect(await memoria(id)).toBeNull();
    // raspunsul spune ce s-a schimbat, pentru mentiunea de dupa trecere
    const dupa = totaluri(r.body.oferta).total;
    expect(Number(dupa)).toBeGreaterThan(Number(totaluri(inCiorna).total));
    expect(r.body.trecere).toEqual({ totalCiornaLei: totaluri(inCiorna).total, totalLei: dupa, cursSchimbat: false, listaSchimbata: true });
    // pct. 12 (1): fereastra a aratat inainte exact totalul de dupa trecere (altul decat cel din ciorna)
    expect(f.totalDupaLei).toBe(dupa);
    expect(f.totalDupaLei).not.toBe(f.totalCiornaLei);
  });

  it("și cursul, și lista schimbate: fereastra și răspunsul le spun pe amândouă", async () => {
    const id = veche.ciornaAmandoua;
    await prisma.oferta.update({ where: { id }, data: { cursBnr: "5.0000", cursAchizitie: "5.0500", dataCurs: new Date(`${dataLocala(-10)}T00:00:00Z`), sursaCurs: "test vechi" } });
    const f = await fereastra(id);
    expect(f).toMatchObject({ cursSchimbat: true, listaSchimbata: true, cursCiorna: "5.0000" });
    // fereastra doar citeste: ciorna e tot pe cursul si pe preturile ei
    expect((await prisma.oferta.findUniqueOrThrow({ where: { id }, select: { cursBnr: true } })).cursBnr.toFixed(4)).toBe("5.0000");
    expect(pret(await bazeDinBaza(id), coama)).toBe(pretV.get(coama.id));
    const r = await trece(id, "Probă S33e Trecere Amândouă");
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.trecere).toMatchObject({ cursSchimbat: true, listaSchimbata: true });
    // pct. 12 (1): totalul de dupa trecere, aratat inainte, e cel pe care il are oferta - pe cursul zilei si pe lista activa
    expect(f.totalDupaLei).toBe(r.body.trecere.totalLei);
    expect(Number(f.totalDupaLei)).toBeGreaterThan(Number(f.totalCiornaLei));
    expect(pret(await baze(id), coama)).toBe(pretN.get(coama.id));
  });

  it("ținta „total cu TVA în lei”: lista s-a schimbat, dar totalul rămâne cel discutat (se mișcă doar restul de rotunjire, câțiva bani)", async () => {
    const id = veche.ciornaTotalFix;
    const f = await fereastra(id);
    expect(f).toMatchObject({ listaSchimbata: true, cursSchimbat: false });
    // totalul e tinta de 20.000 lei, cu restul de rotunjire al motorului (sub un leu), inainte si dupa
    for (const total of [f.totalCiornaLei, f.totalDupaLei]) expect(Math.abs(Number(total) - 20000)).toBeLessThan(1);
    const r = await trece(id, "Probă S33e Trecere Total Fix");
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    // si aici fereastra a aratat exact totalul de dupa trecere
    expect(r.body.trecere).toMatchObject({ totalCiornaLei: f.totalCiornaLei, totalLei: f.totalDupaLei, listaSchimbata: true });
  });

  it("cu lista neschimbată între timp: nimic nou în fereastră, prețurile rămân cele din ciornă", async () => {
    const c = await agent.post("/api/oferte/ciorna").send({});
    expect(c.status, JSON.stringify(c.body)).toBe(201);
    const id = c.body.oferta.id as string;
    const inCiorna = await salveaza(id, liniiDeBaza());
    expect(await fereastra(id)).toMatchObject({ cursSchimbat: false, listaSchimbata: false, totalCiornaLei: totaluri(inCiorna).total, totalDupaLei: totaluri(inCiorna).total });
    const r = await trece(id, "Probă S33e Trecere Neschimbată");
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.trecere).toEqual({ totalCiornaLei: totaluri(inCiorna).total, totalLei: totaluri(inCiorna).total, cursSchimbat: false, listaSchimbata: false });
    expect(r.body.oferta.atentionarePreturi).toBeNull();
  });
});
