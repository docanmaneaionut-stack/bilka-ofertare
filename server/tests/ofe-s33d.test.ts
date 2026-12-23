import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { citesteCsvOptiuni, incarcaOptiuniListe, LISTE_OPTIUNI, pragSaltTotal } from "../src/modules/adm/optiuniListe.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S33, oprirea 3 (docs/MODIFICARI-S33.md v1.3, M21 (d) - „salt mare de total după o cantitate schimbată”; „Decizii
// la planul S33” pct. 4: pragul sta DOAR in baza). Mesajul de salt il face ecranul (la iesirea dintr-o casuta de
// cantitate); serverul ii da doar pragul si cele doua sume pe care se judeca saltul:
//   - pragul sta in lista de optiuni "prag_salt_total" (Zona tehnica -> Referinte; un singur rand activ, numar
//     intreg intre 1 si 99; il schimba doar Admin general) si pleaca spre ecran odata cu oferta;
//   - fara rand activ nu exista prag (mesajul nu apare) - softul NU citeste fisierul de configurare la rulare;
//     valoarea de pornire (un rand in docs/import/configurare/optiuni-liste.csv) ajunge in baza doar prin incarcare;
//   - totalul ofertei (cel din capul paginii) si, pentru ofertele cu tinta „total cu TVA în lei”, costul de
//     achizitie al contului (cel din fila „Prețuri și documente”) - la ele o cantitate schimbata nu muta totalul.
// Fara migrare. Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s33d@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CAT = "/api/oferte/catalog";
const REF = "/api/adm/cat/referinte/optiuni-liste";
const LISTA = "prag_salt_total";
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

let agent: Agent;
let admin: Agent;
let adminGeneral: Agent;
let invelitori: Rand[] = [];

beforeAll(async () => {
  const ag = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(ag);
  const firmaId = (await prisma.firma.create({ data: { denumire: "Firma S33d SRL", cui: "RO3304", nrRegCom: "J3304", adresa: "Str. D 33", localitate: "Focșani", judet: "Vrancea", telefon: "0700003304", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { nume: "Admin S33d", firmaId, serieOferta: "ZFA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S33d", firmaId, administratorId: admin1.id, serieOferta: "ZFG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  agent = await autentificaAgent(app, EMAIL.agent1);
  admin = await autentificaAgent(app, EMAIL.admin1);
  adminGeneral = await autentificaAgent(app, EMAIL.adminGeneral);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
}, 240_000);

afterAll(async () => {
  // pentru verificarea din browser: pragul ramane cel de pornire, un singur rand activ
  await prisma.optiuneLista.deleteMany({ where: { lista: LISTA } });
  await incarcaOptiuniListe(prisma);
  await prisma.$disconnect();
});

const t18 = (finisaj: string, grosime = "0,50 mm") => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime)!;
const cauta = async (q: string, categorie: string, cheie: Rand = {}): Promise<Rand[]> => (await agent.get(`${CAT}/cauta`).query({ q, categorie, ...cheie }).expect(200)).body.produse;
const lista = async (cheie: Rand, rubrica = FIXARE): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;
const detaliu = async (id: string, cine: Agent = agent): Promise<Rand> => (await cine.get(`/api/oferte/${id}`).expect(200)).body.oferta;
const randurile = async (): Promise<Rand[]> => ((await adminGeneral.get(REF).expect(200)).body.randuri as Rand[]).filter((r) => r.lista === LISTA);

let nrClient = 0;
async function ofertaNoua(nume: string): Promise<string> {
  nrClient += 1;
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon: `0733 304 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Saltului 33", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
type Linie = { rubrica: string; produs: Rand; cantitate: string };
async function salveaza(id: string, bucati: number, linii: Linie[]): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: [{ cheie: "I1", produsId: t18("mat").id, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati }], montaj: "acoperis" }],
    linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, invelitoare: "I1" })),
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
const total = (o: Rand): number => bani(o.preturi.rezultat.totaluri.documentTotalLei);
const cost = (o: Rand): number => bani(o.preturi.rezultat.totaluri.achizitieContLeiCuTva);

describe("M21 (d) - pragul saltului de total stă doar în bază", () => {
  it("fișierul de configurare: lista „prag_salt_total” are un singur rând, activ — valoarea de pornire 20", () => {
    expect(LISTE_OPTIUNI).toContain(LISTA);
    const randuri = citesteCsvOptiuni().filter((r) => r.lista === LISTA);
    expect(randuri.map((r) => [r.valoare, r.activ, r.incasatLaLivrare])).toEqual([["20", true, null]]);
  });

  it("fără rând în bază nu există prag — softul nu citește fișierul de configurare la rulare", async () => {
    await prisma.optiuneLista.deleteMany({ where: { lista: LISTA } });
    expect(await pragSaltTotal(prisma)).toBeNull();
    const id = await ofertaNoua("Fara Prag S33d");
    const o = await detaliu(id);
    expect(o).toHaveProperty("pragSaltTotal");
    expect(o.pragSaltTotal).toBeNull();
    // in codul serverului, fisierul de configurare e citit doar de incarcare (seed / „npm run optiuni-liste”)
    const sursa = (cale: string) => fs.readFileSync(path.join(AICI, "..", "src", cale), "utf8");
    for (const f of ["modules/ofe/oferte.ts", "modules/ofe/produse.ts", "modules/ofe/preturi.ts", "modules/cat/referinte.ts"]) expect(sursa(f), f).not.toMatch(/citesteCsvOptiuni|CALE_CSV_OPTIUNI|incarcaOptiuniListe/);
    // iar pragul nu e scris in cod: functia il ia din lista, cu valoarea verificata
    const functia = sursa("modules/adm/optiuniListe.ts").split("export async function pragSaltTotal")[1] ?? "";
    expect(functia).toContain(`lista: "${LISTA}"`);
    expect(functia.split("\n}")[0]).not.toMatch(/\b20\b/);
  });

  it("după încărcare, rândul e în bază și pragul pleacă spre ecran odată cu oferta — și la salvarea produselor, și pe ciornă", async () => {
    expect(await incarcaOptiuniListe(prisma)).toBeGreaterThanOrEqual(1);
    // a doua incarcare nu mai adauga nimic (ce a schimbat Admin general ramane)
    expect(await incarcaOptiuniListe(prisma)).toBe(0);
    expect(await pragSaltTotal(prisma)).toBe(20);
    expect((await randurile()).map((r) => [r.valoare, r.activ])).toEqual([["20", true]]);
    const id = await ofertaNoua("Cu Prag S33d");
    expect((await detaliu(id)).pragSaltTotal).toBe(20);
    const surub = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).find((p) => !p.finisaj)!;
    const dupa = await salveaza(id, 10, [{ rubrica: FIXARE, produs: surub, cantitate: "3" }]);
    expect(dupa.pragSaltTotal).toBe(20);
    // administratorul firmei il primeste la fel
    expect((await detaliu(id, admin)).pragSaltTotal).toBe(20);
    const ciorna = await agent.post("/api/oferte/ciorna").send({});
    expect(ciorna.status, JSON.stringify(ciorna.body)).toBe(201);
    expect(ciorna.body.oferta.pragSaltTotal).toBe(20);
  });

  it("îl schimbă doar Admin general, din Referințe: valoarea nouă se aplică pe loc; o nouă încărcare din fișier nu o strică", async () => {
    const [rand] = await randurile();
    await agent.put(`${REF}/${rand.id}`).send({ lista: LISTA, valoare: "35", ordine: 1, activ: true }).expect(403);
    await admin.put(`${REF}/${rand.id}`).send({ lista: LISTA, valoare: "35", ordine: 1, activ: true }).expect(403);
    expect(await pragSaltTotal(prisma)).toBe(20);
    const r = await adminGeneral.put(`${REF}/${rand.id}`).send({ lista: LISTA, valoare: "35", ordine: 1, activ: true });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(await pragSaltTotal(prisma)).toBe(35);
    const id = await ofertaNoua("Prag Schimbat S33d");
    expect((await detaliu(id)).pragSaltTotal).toBe(35);
    // fisierul are „20”, baza are „35”: lista are un singur rand, deci incarcarea nu mai adauga randul de pornire
    // langa cel schimbat de Admin general (altfel ar fi doua randuri active si pragul s-ar pierde)
    expect(await incarcaOptiuniListe(prisma)).toBe(0);
    expect((await randurile()).map((x) => [x.valoare, x.activ])).toEqual([["35", true]]);
    expect(await pragSaltTotal(prisma)).toBe(35);
  });

  it("valoarea se verifică la salvare: număr întreg între 1 și 99; un singur rând activ", async () => {
    const [rand] = await randurile();
    for (const valoare of ["0", "100", "abc", "12,5", "12.5", "-5", "20 %", "020"]) {
      const r = await adminGeneral.put(`${REF}/${rand.id}`).send({ lista: LISTA, valoare, ordine: 1, activ: true });
      expect(r.status, `„${valoare}”: ${JSON.stringify(r.body)}`).toBe(400);
      expect(r.body.eroare, valoare).toMatch(/număr întreg între 1 și 99/);
    }
    for (const valoare of ["1", "99", "35"]) {
      const r = await adminGeneral.put(`${REF}/${rand.id}`).send({ lista: LISTA, valoare, ordine: 1, activ: true });
      expect(r.status, `„${valoare}”: ${JSON.stringify(r.body)}`).toBe(200);
    }
    // un al doilea rand activ e refuzat, cu rândul de acum spus in mesaj
    const alDoilea = await adminGeneral.post(REF).send({ lista: LISTA, valoare: "50", ordine: 2, activ: true });
    expect(alDoilea.status, JSON.stringify(alDoilea.body)).toBe(400);
    expect(alDoilea.body.eroare).toMatch(/un singur rând activ/);
    expect(alDoilea.body.eroare).toContain("35");
    // dezactivat, al doilea rand se poate tine in lista; activarea lui, cat primul e activ, e refuzata
    const inactiv = await adminGeneral.post(REF).send({ lista: LISTA, valoare: "50", ordine: 2, activ: false });
    expect(inactiv.status, JSON.stringify(inactiv.body)).toBe(201);
    const activare = await adminGeneral.put(`${REF}/${inactiv.body.rand.id}`).send({ lista: LISTA, valoare: "50", ordine: 2, activ: true });
    expect(activare.status).toBe(400);
    expect(await pragSaltTotal(prisma)).toBe(35);
    // incarcarea din fisier nu adauga nimic nici acum
    expect(await incarcaOptiuniListe(prisma)).toBe(0);
    expect(await pragSaltTotal(prisma)).toBe(35);
    expect((await randurile()).filter((x) => x.activ).map((x) => x.valoare)).toEqual(["35"]);
    // celelalte liste nu sunt atinse de regula pragului
    const sursa = await adminGeneral.post(REF).send({ lista: "sursa_client", valoare: "probă s33d", ordine: 90, activ: true });
    expect(sursa.status, JSON.stringify(sursa.body)).toBe(201);
    await prisma.optiuneLista.deleteMany({ where: { lista: "sursa_client", valoare: "probă s33d" } });
  });

  it("rândul dezactivat e întrerupătorul: fără rând activ, oferta pleacă fără prag", async () => {
    const activ = (await randurile()).find((r) => r.activ)!;
    const r = await adminGeneral.put(`${REF}/${activ.id}`).send({ lista: LISTA, valoare: activ.valoare, ordine: 1, activ: false });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(await pragSaltTotal(prisma)).toBeNull();
    const id = await ofertaNoua("Prag Oprit S33d");
    expect((await detaliu(id)).pragSaltTotal).toBeNull();
    // pus la loc: pragul e din nou cel al randului
    await adminGeneral.put(`${REF}/${activ.id}`).send({ lista: LISTA, valoare: "20", ordine: 1, activ: true }).expect(200);
    expect(await pragSaltTotal(prisma)).toBe(20);
  });

  it("date stricate pe altă cale (două rânduri active, o valoare care nu e număr): softul nu ghicește — fără prag", async () => {
    const randuri = await randurile();
    const inactiv = randuri.find((r) => !r.activ)!;
    await prisma.optiuneLista.update({ where: { id: inactiv.id }, data: { activ: true } });
    expect(await pragSaltTotal(prisma)).toBeNull();
    await prisma.optiuneLista.update({ where: { id: inactiv.id }, data: { activ: false } });
    const activ = randuri.find((r) => r.activ)!;
    await prisma.optiuneLista.update({ where: { id: activ.id }, data: { valoare: "mult" } });
    expect(await pragSaltTotal(prisma)).toBeNull();
    await prisma.optiuneLista.update({ where: { id: activ.id }, data: { valoare: "20" } });
    expect(await pragSaltTotal(prisma)).toBe(20);
  });
});

describe("M21 (d) - pe ce se judecă saltul: totalul ofertei sau, la ținta „total cu TVA în lei”, costul de achiziție", () => {
  it("ținta pe adaos: o cantitate mărită mută totalul din capul paginii (și costul de achiziție)", async () => {
    const bord = (await cauta("Bordur", STANDARD, { finisaj: "mat", grosime: "0,50 mm" })).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm")[0];
    const id = await ofertaNoua("Salt Pe Total S33d");
    const inainte = await salveaza(id, 10, [{ rubrica: STANDARD, produs: bord, cantitate: "4" }]);
    const dupa = await salveaza(id, 10, [{ rubrica: STANDARD, produs: bord, cantitate: "40" }]);
    expect(inainte.tinta.tip).not.toBe("TOTAL_CU_TVA_LEI");
    expect(total(dupa)).toBeGreaterThan(total(inainte));
    expect(cost(dupa)).toBeGreaterThan(cost(inainte));
  });

  it("ținta „total cu TVA în lei”: aceeași schimbare lasă totalul neatins, dar costul de achiziție crește", async () => {
    const bord = (await cauta("Bordur", STANDARD, { finisaj: "mat", grosime: "0,50 mm" })).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm")[0];
    const id = await ofertaNoua("Salt Pe Cost S33d");
    await salveaza(id, 10, [{ rubrica: STANDARD, produs: bord, cantitate: "4" }]);
    const r = await agent.put(`/api/oferte/${id}/preturi`).send({ tinta: { tip: "TOTAL_CU_TVA_LEI", valoare: "3000" } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const inainte = await detaliu(id);
    expect(inainte.tinta.tip).toBe("TOTAL_CU_TVA_LEI");
    // totalul e suma discutata (la cativa bani, din rotunjirea preturilor pe linii) - inainte si dupa
    expect(Math.abs(total(inainte) - 300000)).toBeLessThan(200);
    const dupa = await salveaza(id, 10, [{ rubrica: STANDARD, produs: bord, cantitate: "40" }]);
    expect(Math.abs(total(dupa) - 300000)).toBeLessThan(200);
    // ... iar costul de achizitie creste mult: pe el se judeca saltul
    expect(cost(dupa)).toBeGreaterThan(cost(inainte) * 1.2);
    // cele doua sume sunt in lei cu doua zecimale - ecranul le compara la ban
    expect(dupa.preturi.rezultat.totaluri.achizitieContLeiCuTva).toMatch(/^\d+\.\d{2}$/);
    expect(dupa.preturi.rezultat.totaluri.documentTotalLei).toMatch(/^\d+\.\d{2}$/);
  });
});

describe("M21 (d) - datele pentru verificarea din browser", () => {
  it("lasă două oferte cu cantități completate: „Salt S33d” (ținta pe adaos) și „Salt Total Fix S33d” (ținta „total cu TVA în lei”)", async () => {
    const borduri = (await cauta("Bordur", STANDARD, { finisaj: "mat", grosime: "0,50 mm" })).filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm");
    const fixare = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).filter((p) => !p.finisaj);
    expect(borduri.length).toBeGreaterThanOrEqual(2);
    expect(fixare.length).toBeGreaterThanOrEqual(2);
    const linii: Linie[] = [
      { rubrica: STANDARD, produs: borduri[0], cantitate: "14" },
      { rubrica: STANDARD, produs: borduri[1], cantitate: "6" },
      { rubrica: FIXARE, produs: fixare[0], cantitate: "3" },
      { rubrica: FIXARE, produs: fixare[1], cantitate: "2" },
    ];
    const a = await ofertaNoua("Salt S33d");
    const oa = await salveaza(a, 40, linii);
    expect(total(oa)).toBeGreaterThan(0);
    expect(oa.pragSaltTotal).toBe(20);
    const b = await ofertaNoua("Salt Total Fix S33d");
    await salveaza(b, 40, linii);
    const r = await agent.put(`/api/oferte/${b}/preturi`).send({ tinta: { tip: "TOTAL_CU_TVA_LEI", valoare: "9000" } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(Math.abs(total(await detaliu(b)) - 900000)).toBeLessThan(200);
  });
});
