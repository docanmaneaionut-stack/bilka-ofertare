import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S30 (docs/MODIFICARI-S30.md v1.5, „Decizii la planul S30” punctul 2; docs/CERERI-BUG-S25.md BUG-28):
// un formular Bilka generat INAINTE de o modificare a produselor ofertei (produs, culoare, cantitate, lungimi)
// ramane in lista cu marcajul „generat pe necesarul vechi” ("peNecesarulVechi"). Schimbarea se recunoaste dupa
// „amprenta” necesarului, notata pe formular la generare si comparata la afisare cu cea de acum:
// - o cantitate schimbata si adusa inapoi (10 -> 12 -> 10) NU marcheaza; ordinea liniilor nu conteaza;
// - zona B, grupa, precizarile si randurile goale NU conteaza;
// - marcajul de la schimbarea livrarii (M7) ramane separat;
// - regenerarea da formulare fara marcaj, cele vechi raman in lista, marcate (nimic nu se sterge);
// - formularele dinainte de S30 (fara amprenta) raman nemarcate;
// - marcajul apare si in lista de documente de pe comanda; regulile statusurilor nu se schimba („Comandat” trece).
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s30@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}`, gestiune: `gestiune${S}` };
const CAT = "/api/oferte/catalog";
const SABLON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const LUNGIMI = "Accesorii speciale la lungimi (ML)";
const SPECIALE = "Accesorii speciale (2 ML)";

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let lungimi: Rand[];
let speciale: Rand[];
let ralGrande: string;
let ralMat: string;

const ral = (c: string) => (/^\d{4}$/.test(c.trim()) ? `RAL ${c.trim()}` : c.trim());

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaCorespondentaFormularBilka(prisma);
  const firma = (await prisma.firma.create({ data: { denumire: "Firma S30 SRL", cui: "RO3030", nrRegCom: "J3030", adresa: "Str. C 30", localitate: "Focșani", judet: "Vrancea", telefon: "0700003030", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma, serieOferta: "YCA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { firmaId: firma, administratorId: admin1.id, serieOferta: "YCG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { nume: "Gestiune S30", accesGeneralFirme: true });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  const ag = await autentificaAgent(app, EMAIL.adminGeneral);
  const r = await ag.post(`/api/adm/con/firme/${firma}/sablon-bilka`).attach("sablon", SABLON);
  expect(r.status, JSON.stringify(r.body)).toBe(200);

  agent = await autentificaAgent(app, EMAIL.agent1);
  const ref = (await agent.get(`${CAT}/referinte`).expect(200)).body as Rand;
  const culoare = (finisaj: string, grosime: string) => ral((ref.culori as Rand[]).find((c) => c.finisaj === finisaj && c.grosime.replace(/\s/g, "") === grosime.replace(/\s/g, ""))!.culoare);
  lungimi = (await agent.get(`${CAT}/speciale`).query({ categorie: LUNGIMI, finisaj: "Grande Mat", grosime: "0,50 mm" }).expect(200)).body.produse;
  speciale = (await agent.get(`${CAT}/speciale`).query({ categorie: SPECIALE, finisaj: "mat", grosime: "0,50 mm" }).expect(200)).body.produse;
  ralGrande = culoare("Grande Mat", "0,50 mm");
  ralMat = culoare("mat", "0,50 mm");
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

async function ofertaNoua(nume: string, telefon: string): Promise<string> {
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon, adresa: "Str. Probei 30", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}

type Pozitie = { lungimeM: string; bucati: number };
const laLungimi = (cheie: string, treapta: string, pozitii: Pozitie[]) => ({ cheie, rubrica: LUNGIMI, produsId: lungimi.find((p) => p.treapta === treapta)!.id as string, cantitate: "1", culoare: { ral: ralGrande, finisaj: "Grande Mat", grosime: "0,50 mm" }, pozitii });
const la2ml = (cheie: string, treapta: string, cantitate: string) => ({ cheie, rubrica: SPECIALE, produsId: speciale.find((p) => p.treapta === treapta)!.id as string, cantitate, culoare: { ral: ralMat, finisaj: "mat", grosime: "0,50 mm" } });

async function salveaza(id: string, linii: Rand[], peste: Rand = {}): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({ grupaPct: "0", invelitori: [], linii, sipci: [], zonaB: [], ...peste });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta as Rand;
}

async function deComandat(id: string) {
  await agent.put(`/api/oferte/${id}/status`).send({ status: "TRANSMISA" }).expect(200);
  await agent.put(`/api/oferte/${id}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
}

async function genereaza(id: string): Promise<Rand[]> {
  const r = await agent.post(`/api/oferte/${id}/formulare-bilka`).send({});
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.documente as Rand[];
}

// formularele din lista ofertei, cele mai vechi intai: [numele, „pe necesarul vechi”, „inainte de schimbarea livrarii”]
async function formulare(id: string, cine: Agent = agent): Promise<Rand[]> {
  const r = await cine.get(`/api/oferte/${id}/documente`).expect(200);
  return (r.body.documente as Rand[]).filter((d) => d.tip === "FORMULAR_BILKA").sort((a, b) => new Date(a.generatLa).getTime() - new Date(b.generatLa).getTime());
}
const vechi = async (id: string) => (await formulare(id)).map((d) => d.peNecesarulVechi);

const BAZA = () => [laLungimi("A", "D05", [{ lungimeM: "2,5", bucati: 4 }, { lungimeM: "1,2", bucati: 3 }]), la2ml("S", "D05", "10")];

describe("BUG-28 - formularul Bilka generat inainte de o modificare a produselor: „generat pe necesarul vechi”", () => {
  it("generat -> fara marcaj; cantitatea schimbata -> marcat; adusa inapoi (10 -> 12 -> 10) -> nemarcat", async () => {
    const id = await ofertaNoua("Necesar Vechi Cantitate", "0730 300 001");
    await salveaza(id, BAZA());
    await deComandat(id);
    const generate = await genereaza(id);
    expect(generate.length).toBeGreaterThan(0);
    // raspunsul generarii si lista: formularele abia generate nu au niciun marcaj
    expect(generate.every((d) => d.peNecesarulVechi === false)).toBe(true);
    expect(await vechi(id)).toEqual(generate.map(() => false));

    await salveaza(id, [BAZA()[0], la2ml("S", "D05", "12")]);
    expect(await vechi(id)).toEqual(generate.map(() => true));
    // marcajul schimbarii livrarii (M7) e altceva si ramane cum era
    expect((await formulare(id)).every((d) => d.inainteDeSchimbareaLivrarii === false)).toBe(true);

    await salveaza(id, BAZA());
    expect(await vechi(id)).toEqual(generate.map(() => false));
    // nimic nu s-a sters si nimic nu s-a generat singur
    expect(await formulare(id)).toHaveLength(generate.length);
  });

  it("un rand lungime x bucati adaugat, o culoare sau un produs schimbat -> marcat; aceleasi linii in alta ordine -> nemarcat", async () => {
    const id = await ofertaNoua("Necesar Vechi Lungimi", "0730 300 002");
    await salveaza(id, BAZA());
    await deComandat(id);
    const n = (await genereaza(id)).length;
    const toate = (v: boolean) => Array.from({ length: n }, () => v);

    // un rand in plus la lungimi
    await salveaza(id, [laLungimi("A", "D05", [{ lungimeM: "2,5", bucati: 4 }, { lungimeM: "1,2", bucati: 3 }, { lungimeM: "3", bucati: 2 }]), BAZA()[1]]);
    expect(await vechi(id)).toEqual(toate(true));
    // bucatile unui rand
    await salveaza(id, [laLungimi("A", "D05", [{ lungimeM: "2,5", bucati: 5 }, { lungimeM: "1,2", bucati: 3 }]), BAZA()[1]]);
    expect(await vechi(id)).toEqual(toate(true));
    // alt produs (alta treapta), aceeasi cantitate
    await salveaza(id, [BAZA()[0], la2ml("S", "D06", "10")]);
    expect(await vechi(id)).toEqual(toate(true));
    // alta culoare
    await salveaza(id, [BAZA()[0], { ...la2ml("S", "D05", "10"), culoare: { ral: ralMat === "RAL 3005" ? "RAL 8017" : "RAL 3005", finisaj: "mat", grosime: "0,50 mm" } }]);
    expect(await vechi(id)).toEqual(toate(true));
    // necesarul de la generare, cu liniile in alta ordine si cu virgula / punct la numere: e acelasi necesar
    await salveaza(id, [la2ml("S", "D05", "10.0"), laLungimi("A", "D05", [{ lungimeM: "2.50", bucati: 4 }, { lungimeM: "1,2", bucati: 3 }])]);
    expect(await vechi(id)).toEqual(toate(false));
  });

  it("zona B, grupa, precizarile si randurile fara cantitate nu conteaza", async () => {
    const id = await ofertaNoua("Necesar Vechi Zona B", "0730 300 003");
    await salveaza(id, BAZA());
    await deComandat(id);
    const n = (await genereaza(id)).length;
    await salveaza(id, BAZA(), {
      grupaPct: "2",
      precizariZonaB: "montaj inclus",
      zonaB: [{ denumire: "Montaj", um: "mp", cantitate: "100", sumaLei: "2500", contineTva: true, preiaInFactura: false }],
      randuriGoale: [{ rubrica: SPECIALE, produsId: speciale.find((p) => p.treapta === "D07")!.id, culoare: { ral: ralMat, finisaj: "mat", grosime: "0,50 mm" }, dupaLinii: 2 }],
    });
    expect(await vechi(id)).toEqual(Array.from({ length: n }, () => false));
  });

  it("regenerarea: formularele noi sunt fara marcaj, cele vechi raman in lista, marcate", async () => {
    const id = await ofertaNoua("Necesar Vechi Regenerare", "0730 300 004");
    await salveaza(id, BAZA());
    await deComandat(id);
    const primele = await genereaza(id);
    await salveaza(id, [BAZA()[0], la2ml("S", "D05", "14")]);
    const noi = await genereaza(id);
    const lista = await formulare(id);
    expect(lista).toHaveLength(primele.length + noi.length);
    const dupaId = new Map(lista.map((d) => [d.id, d.peNecesarulVechi]));
    expect(primele.map((d) => dupaId.get(d.id))).toEqual(primele.map(() => true));
    expect(noi.map((d) => dupaId.get(d.id))).toEqual(noi.map(() => false));
    // fisierele vechi sunt inca pe disc si se descarca
    await agent.get(`/api/oferte/${id}/documente/${primele[0].id}`).expect(200);
  });

  it("formularele dinainte de S30 (fara amprenta) raman nemarcate; schimbarea livrarii isi pastreaza marcajul ei, separat", async () => {
    const id = await ofertaNoua("Necesar Vechi Fara Amprenta", "0730 300 005");
    await salveaza(id, BAZA());
    await deComandat(id);
    const generate = await genereaza(id);
    // un formular generat inainte de S30: fara amprenta
    await prisma.ofertaDocument.updateMany({ where: { id: { in: generate.map((d) => d.id) } }, data: { amprentaNecesar: null } });
    await salveaza(id, [BAZA()[0], la2ml("S", "D05", "99")]);
    expect(await vechi(id)).toEqual(generate.map(() => false));

    // M7: livrarea schimbata dupa generare -> marcajul ei; necesarul nu s-a schimbat fata de formularul nou
    const noi = await genereaza(id);
    await new Promise((r) => setTimeout(r, 20));
    await agent.put(`/api/oferte/${id}/livrare-bilka`).send({ tip: "SANTIER", localitate: "Cotești", telefon: "0730 300 005" }).expect(200);
    const lista = await formulare(id);
    const nou = lista.find((d) => d.id === noi[0].id)!;
    expect(nou).toMatchObject({ inainteDeSchimbareaLivrarii: true, peNecesarulVechi: false });
  });

  it("„Comandat” trece si cu formulare pe necesarul vechi (regulile statusurilor nu se schimba); marcajul apare si pe comanda", async () => {
    const e = citesteEtalon("E13");
    const corp = (await corpDinEtalon(e)) as Rand;
    const id = await ofertaNoua("Necesar Vechi Comanda", "0730 300 006");
    const rp = await agent.put(`/api/oferte/${id}/produse`).send(corp);
    expect(rp.status, JSON.stringify(rp.body)).toBe(200);
    await puneCursulEtalonului(id, e);
    const pr = await agent.put(`/api/oferte/${id}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii));
    expect(pr.status, JSON.stringify(pr.body)).toBe(200);
    await deComandat(id);
    const primele = await genereaza(id);

    // o cantitate schimbata dupa generare, apoi „Comandat” fara regenerare
    const schimbat = { ...corp, linii: (corp.linii as Rand[]).map((l, k) => (k === 0 ? { ...l, cantitate: String(Number(String(l.cantitate).replace(",", ".")) + 1) } : l)) };
    const rs = await agent.put(`/api/oferte/${id}/produse`).send(schimbat);
    expect(rs.status, JSON.stringify(rs.body)).toBe(200);
    expect(await vechi(id)).toEqual(primele.map(() => true));
    const c = await agent.put(`/api/oferte/${id}/status`).send({ status: "COMANDAT" });
    expect(c.status, JSON.stringify(c.body)).toBe(200);

    // pe comanda: lista de documente poarta acelasi marcaj
    const cmd = await prisma.comanda.findUniqueOrThrow({ where: { ofertaId: id } });
    const gestiune = await autentificaAgent(app, EMAIL.gestiune);
    const peComanda = async () => ((await gestiune.get(`/api/comenzi/${cmd.id}`).expect(200)).body.comanda.documente as Rand[]).filter((d) => d.tip === "FORMULAR_BILKA");
    expect((await peComanda()).map((d) => d.peNecesarulVechi)).toEqual(primele.map(() => true));

    // formularele generate la „Comandat” (din rezultatul salvat) sunt pe necesarul comenzii: fara marcaj
    const noi = await genereaza(id);
    const dupa = new Map((await peComanda()).map((d) => [d.id, d.peNecesarulVechi]));
    expect(noi.map((d) => dupa.get(d.id))).toEqual(noi.map(() => false));
    expect(primele.map((d) => dupa.get(d.id))).toEqual(primele.map(() => true));
    expect(await vechi(id)).toEqual([...primele.map(() => true), ...noi.map(() => false)]);
  });
});
