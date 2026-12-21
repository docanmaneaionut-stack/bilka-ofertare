import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S31, oprirea 2 (docs/MODIFICARI-S31.md v1.7 - BUG-31, „Decizii la planul S31” pct. 6, 7, 13; CERERI-BUG-S25.md):
// - BUG-33 (b) STRANS: invelitoarea fara culoare (principala sau secundara) e „incompleta” - opreste TOATE
//   statusurile si TOATE documentele (PDF-urile ofertei si formularul Bilka), cu mesajul care o numeste; oferta
//   se salveaza si se lucreaza mai departe in ea. Aceeasi regula la accesoriul cu finisaj ramas fara cheie de
//   culoare (fara invelitoare si fara culoarea lui) in rubricile care iau cheia invelitorii.
// - BUG-31: accesoriile LEGATE de o invelitoare ii urmeaza cheia. Regula „acelasi produs pe cheia noua” e pe
//   server (cheieAccesorii.ts) si o intreaba ecranul: accesoriul cu finisaj si grosime -> acelasi produs pe cheia
//   data; produsul fara finisaj ramane; holtsuruburile -> perechea de pe acelasi rand al listei (zincat <-> in
//   culoare); specialele 2 ML -> aceeasi treapta; fara produs pe cheia data -> „fara echivalent”. Oferta salvata
//   cu accesorii legate pe alta cheie e oprita (status si documente) cat nu e comandata.
// - Ofertele COMANDATE nu se opresc si nu se schimba: documentele lor merg ca pana acum.
// Motorul (mot/) nu e atins.

const app = creeazaApp();
const S = "-s31b@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CAT = "/api/oferte/catalog";
const SABLON = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const FIXARE = "Fixare și etanșare";
const STANDARD = "Accesorii standard";
const SPECIALE = "Accesorii speciale (2 ML)";
const STATUSURI = ["TRANSMISA", "DE_REVIZIONAT", "ACCEPTATA", "NEACCEPTATA", "AVANS_LUAT", "DE_COMANDAT", "COMANDAT"] as const;
const PDFURI = ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"] as const;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;

let agent: Agent;
let invelitori: Rand[];

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaCorespondentaFormularBilka(prisma);
  const firma = (await prisma.firma.create({ data: { denumire: "Firma S31b SRL", cui: "RO3132", nrRegCom: "J3132", adresa: "Str. E 32", localitate: "Focșani", judet: "Vrancea", telefon: "0700003132", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma, serieOferta: "YGA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { nume: "Agent S31b", firmaId: firma, administratorId: admin1.id, serieOferta: "YGG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }
  const ag = await autentificaAgent(app, EMAIL.adminGeneral);
  const r = await ag.post(`/api/adm/con/firme/${firma}/sablon-bilka`).attach("sablon", SABLON);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  agent = await autentificaAgent(app, EMAIL.agent1);
  invelitori = (await agent.get(`${CAT}/invelitori`).expect(200)).body.produse;
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

const t18 = (finisaj: string, grosime: string) => invelitori.find((p) => /^TCT18/.test(p.cod) && p.finisaj === finisaj && p.grosime === grosime)!;
const lista = async (cheie: Rand, rubrica = FIXARE): Promise<Rand[]> => (await agent.get(`${CAT}/liste-implicite`).query({ rubrica, ...cheie }).expect(200)).body.produse;
const cauta = async (q: string, categorie: string, cheie: Rand = {}): Promise<Rand[]> => (await agent.get(`${CAT}/cauta`).query({ q, categorie, ...cheie }).expect(200)).body.produse;
const speciale = async (cheie: Rand): Promise<Rand[]> => (await agent.get(`${CAT}/speciale`).query({ categorie: SPECIALE, ...cheie }).expect(200)).body.produse;
const potriviri = async (cheie: Rand, produse: Rand[]): Promise<Rand[]> => {
  const r = await agent.post(`${CAT}/echivalente`).send({ ...cheie, produse: produse.map((p) => p.id) });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.potriviri;
};

// cateva accesorii standard pe mat 0,50 (borduri si coame), din cautarea rubricii
const standardPeMat = async (): Promise<Rand[]> => [...(await cauta("Bordur", STANDARD, { finisaj: "mat", grosime: "0,50 mm" })), ...(await cauta("Coam", STANDARD, { finisaj: "mat", grosime: "0,50 mm" }))].filter((p) => p.finisaj === "mat" && p.grosime === "0,50 mm").slice(0, 12);

let nrClient = 0;
async function ofertaNoua(nume: string): Promise<string> {
  nrClient += 1;
  const r = await agent.post("/api/oferte").send({ client: { nume, telefon: `0731 320 ${String(nrClient).padStart(3, "0")}`, adresa: "Str. Probei 32", localitate: "Focșani" } });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.oferta.id;
}
type Inv = { produs: Rand; culoare: string | null };
type Linie = { rubrica: string; produs: Rand; cantitate: string; invelitoare?: string; culoare?: Rand };
async function salveaza(id: string, inv: Inv[], linii: Linie[]): Promise<Rand> {
  const r = await agent.put(`/api/oferte/${id}/produse`).send({
    grupaPct: "0",
    invelitori: inv.map((i, k) => ({ cheie: `I${k + 1}`, produsId: i.produs.id, culoare: i.culoare, panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" })),
    linii: linii.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produs.id, cantitate: l.cantitate, ...(l.invelitoare ? { invelitoare: l.invelitoare } : {}), ...(l.culoare ? { culoare: l.culoare } : {}) })),
    sipci: [],
    zonaB: [],
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body.oferta;
}
const status = (id: string, s: string) => agent.put(`/api/oferte/${id}/status`).send({ status: s, ...(s === "AVANS_LUAT" ? { avansLei: "0" } : {}), ...(s === "DE_COMANDAT" || s === "COMANDAT" ? { livrareBilka: { tip: "DEPOZIT" } } : {}) });
const pdf = (id: string, tip: string) => agent.post(`/api/oferte/${id}/documente`).send({ tip });
const formular = (id: string) => agent.post(`/api/oferte/${id}/formulare-bilka`).send({});
const statusulOfertei = async (id: string) => (await prisma.oferta.findUniqueOrThrow({ where: { id } })).status;

// oferta e oprita: niciun status si niciun PDF, cu mesajul dat; statusul ramane cel de dinainte
async function asteaptaOprita(id: string, mesaj: RegExp, contine: string) {
  const inainte = await statusulOfertei(id);
  for (const s of STATUSURI) {
    const r = await status(id, s);
    expect(r.status, `${s}: ${JSON.stringify(r.body)}`).toBe(409);
    expect(r.body.eroare, s).toMatch(mesaj);
    expect(r.body.eroare, s).toContain(contine);
  }
  for (const tip of PDFURI) {
    const r = await pdf(id, tip);
    expect(r.status, `${tip}: ${JSON.stringify(r.body)}`).toBe(409);
    expect(r.body.eroare, tip).toMatch(mesaj);
  }
  expect(await statusulOfertei(id)).toBe(inainte);
  expect(await prisma.ofertaDocument.count({ where: { ofertaId: id } })).toBe(0);
}

describe("BUG-33 (b) strans - invelitoarea fara culoare opreste tot", () => {
  it("fara culoare: oferta se salveaza si se calculeaza, dar niciun status si niciun PDF; cu culoarea aleasa trec toate", async () => {
    const id = await ofertaNoua("T18 Fara Culoare Strans");
    const o = await salveaza(id, [{ produs: t18("zincat", "0,50 mm"), culoare: null }], []);
    expect(o.invelitori[0].culoare).toBeNull();
    expect(o.structura.rezultat).toBeTruthy();
    await asteaptaOprita(id, /nu are culoare: alege culoarea în fila Produse — până atunci/, "T18");
    // se lucreaza mai departe in ea: alta salvare trece, detaliul spune ce invelitoare e fara culoare
    await salveaza(id, [{ produs: t18("zincat", "0,40 mm"), culoare: null }], []);
    const d = (await agent.get(`/api/oferte/${id}`).expect(200)).body.oferta as Rand;
    expect(d.invelitoriFaraCuloare).toEqual([d.invelitori[0].id]);

    await salveaza(id, [{ produs: t18("zincat", "0,50 mm"), culoare: "ZINC" }], []);
    expect((await pdf(id, "OFERTA")).status).toBe(201);
    expect((await status(id, "TRANSMISA")).status).toBe(200);
    expect((await status(id, "DE_COMANDAT")).status).toBe(200);
    expect((await formular(id)).status).toBe(201);
  });

  it("formularul Bilka e oprit si el (oferta ajunsa „De comandat” si ramasa apoi fara culoare); invelitoarea secundara fara culoare opreste la fel", async () => {
    const id = await ofertaNoua("T18 De Comandat Fara Culoare");
    await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], []);
    expect((await status(id, "DE_COMANDAT")).status).toBe(200);
    await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: null }], []);
    const f = await formular(id);
    expect(f.status).toBe(409);
    expect(f.body.eroare).toMatch(/nu are culoare/);
    expect(f.body.eroare).toContain("formularul Bilka nu se poate genera");
    const c = await status(id, "COMANDAT");
    expect(c.status).toBe(409);
    expect(c.body.eroare).toMatch(/nu are culoare/);

    const sec = await ofertaNoua("T18 Secundara Fara Culoare");
    await salveaza(sec, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }, { produs: t18("zincat", "0,50 mm"), culoare: null }], []);
    const r = await status(sec, "TRANSMISA");
    expect(r.status).toBe(409);
    expect(r.body.eroare).toMatch(/zincat.*nu are culoare/);
    expect(r.body.eroare).not.toMatch(/Învelitorile/);
    expect((await pdf(sec, "OFERTA")).status).toBe(409);
  });

  it("accesoriul special 2 ML ramas fara cheie de culoare (fara invelitoare si fara culoarea lui) opreste la fel; produsul fara finisaj nu cere culoare", async () => {
    const d10 = (await speciale({ finisaj: "mat", grosime: "0,50 mm" })).find((p) => p.treapta === "D10")!;
    const id = await ofertaNoua("Speciale Fara Culoare");
    const o = await salveaza(id, [], [{ rubrica: SPECIALE, produs: d10, cantitate: "5" }]);
    expect((o.linii as Rand[])[0]).toMatchObject({ culoareRal: null, invelitoareId: null, finisaj: "mat" });
    await asteaptaOprita(id, /nu are culoare \(a rămas fără învelitoare\): alege culoarea sau mută-l la învelitoare/, d10.denumire);
    // cu cheia ei de culoare trece
    await salveaza(id, [], [{ rubrica: SPECIALE, produs: d10, cantitate: "5", culoare: { ral: "RAL 7016", finisaj: "mat", grosime: "0,50 mm" } }]);
    expect((await status(id, "TRANSMISA")).status).toBe(200);
    expect((await pdf(id, "OFERTA")).status).toBe(201);

    // holtsuruburile nu au finisaj: fara cheie de culoare nu opresc nimic
    const suruburi = (await lista({ finisaj: "mat", grosime: "0,50 mm" })).find((p) => /holțșuruburi/i.test(p.denumire))!;
    expect(suruburi.finisaj).toBeNull();
    const fara = await ofertaNoua("Suruburi Fara Cheie");
    await salveaza(fara, [], [{ rubrica: FIXARE, produs: suruburi, cantitate: "3" }]);
    expect((await status(fara, "TRANSMISA")).status).toBe(200);
    expect((await pdf(fara, "OFERTA")).status).toBe(201);
  });

  it("oferta COMANDATA nu se opreste si nu se schimba: ramasa fara culoare (ca cele vechi), PDF-urile si formularul ei se genereaza ca pana acum", async () => {
    const id = await ofertaNoua("T18 Comandata Veche");
    await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], []);
    expect((await status(id, "DE_COMANDAT")).status).toBe(200);
    expect((await status(id, "COMANDAT")).status).toBe(200);
    // ca ofertele comandate inainte de regula: invelitoarea fara culoare, direct in baza
    await prisma.ofertaInvelitoare.updateMany({ where: { ofertaId: id }, data: { culoare: null } });
    for (const tip of PDFURI) expect((await pdf(id, tip)).status, tip).toBe(201);
    expect((await formular(id)).status).toBe(201);
    expect((await prisma.ofertaInvelitoare.findFirstOrThrow({ where: { ofertaId: id } })).culoare).toBeNull();
  });
});

describe("BUG-31 - regula „acelasi produs pe cheia invelitorii”", () => {
  it("accesoriul cu finisaj si grosime -> acelasi produs pe cheia data; fara finisaj -> ramane; speciale 2 ML -> aceeasi treapta; holtsuruburile -> perechea; fara produs pe cheie -> fara echivalent", async () => {
    const MAT = { finisaj: "mat", grosime: "0,50 mm" };
    const LUCIOS = { finisaj: "lucios", grosime: "0,50 mm" };
    const standardMat = await standardPeMat();
    expect(standardMat.length).toBeGreaterThan(3);
    const peLucios = await potriviri(LUCIOS, standardMat);
    expect(peLucios).toHaveLength(standardMat.length);
    for (const [k, r] of peLucios.entries()) {
      expect(r.fel, standardMat[k].denumire).toBe("echivalent");
      expect(r.produs).toMatchObject({ finisaj: "lucios", grosime: "0,50 mm", familie: standardMat[k].familie, um: standardMat[k].um });
      expect(r.produs.id).not.toBe(standardMat[k].id);
    }
    // pe cheia lor: aceleasi
    expect((await potriviri(MAT, standardMat)).every((r) => r.fel === "acelasi" && r.produs === null)).toBe(true);
    // alta grosime: acelasi produs pe grosimea ceruta
    const pe040 = await potriviri({ finisaj: "mat", grosime: "0,40 mm" }, standardMat.slice(0, 2));
    expect(pe040.map((r) => [r.fel, r.produs?.grosime])).toEqual([["echivalent", "0,40 mm"], ["echivalent", "0,40 mm"]]);

    // specialele 2 ML: aceeasi treapta pe cheia noua
    const d05 = (await speciale(MAT)).find((p) => p.treapta === "D05")!;
    const [s] = await potriviri({ finisaj: "Grande Mat", grosime: "0,50 mm" }, [d05]);
    expect(s).toMatchObject({ fel: "echivalent", produs: { treapta: "D05", finisaj: "Grande Mat", grosime: "0,50 mm" } });

    // produsele fara finisaj raman; holtsuruburile trec pe perechea lor doar din / in zincat
    const fixareMat = await lista(MAT);
    const fixareZincat = await lista({ finisaj: "zincat", grosime: "0,50 mm" });
    const inCuloare = fixareMat.filter((p) => /holțșuruburi/i.test(p.denumire));
    const zincate = fixareZincat.filter((p) => /holțșuruburi/i.test(p.denumire));
    const faraFinisaj = fixareMat.filter((p) => !p.finisaj && !/holțșuruburi|spray|corector/i.test(p.denumire));
    expect(faraFinisaj.length).toBeGreaterThan(3);
    expect((await potriviri(LUCIOS, [...faraFinisaj, ...inCuloare])).every((r) => r.fel === "acelasi")).toBe(true);
    const spreZincat = await potriviri({ finisaj: "zincat", grosime: "0,50 mm" }, inCuloare);
    expect(spreZincat.map((r) => r.fel)).toEqual(inCuloare.map(() => "echivalent"));
    expect(spreZincat.map((r) => r.produs.cod)).toEqual(zincate.map((p) => p.cod));
    const dinZincat = await potriviri(MAT, zincate);
    expect(dinZincat.map((r) => r.produs?.cod)).toEqual(inCuloare.map((p) => p.cod));
    expect((await potriviri({ finisaj: "zincat", grosime: "0,40 mm" }, zincate)).every((r) => r.fel === "acelasi")).toBe(true);

    // capacul de coama (finisaj fara grosime) trece pe finisajul cheii
    const capacMat = (await cauta("Capac coam", FIXARE, MAT)).find((p) => p.finisaj === "mat")!;
    const [capac] = await potriviri({ finisaj: "Grande Mat", grosime: "0,50 mm" }, [capacMat]);
    expect(capac).toMatchObject({ fel: "echivalent", produs: { finisaj: "Grande Mat" } });
    expect(capac.produs.denumire).toMatch(/^Capac coamă/);
    // auxiliarele doar mat / lucios (spray): pe un finisaj „mat”-like raman; pe lucios au perechea lucioasa, dar
    // raspunsul e „auxiliar” - nu se marcheaza si nu opresc (au prin natura lor alt nume de finisaj)
    const sprayMat = fixareMat.find((p) => /^Spray corector/.test(p.denumire))!;
    expect((await potriviri({ finisaj: "Grande Mat", grosime: "0,50 mm" }, [sprayMat]))[0].fel).toBe("acelasi");
    expect((await potriviri(LUCIOS, [sprayMat]))[0]).toMatchObject({ fel: "auxiliar", produs: { varianta: "lucios" } });

    // fara produs pe cheia data: o grosime pe care accesoriul nu exista
    const [fara] = await potriviri({ finisaj: "mat", grosime: "0,70 mm" }, [standardMat[0]]);
    expect(fara).toEqual({ produsId: standardMat[0].id, fel: "fara-echivalent", produs: null });
  });

  it("oferta salvata cu accesorii legate pe alta cheie decat invelitoarea e oprita (status si PDF), cu mesajul care le numeste; trecute pe cheia invelitorii, trece", async () => {
    const MAT = { finisaj: "mat", grosime: "0,50 mm" };
    const capacLucios = (await cauta("Capac coam", FIXARE, { finisaj: "lucios", grosime: "0,50 mm" })).find((p) => p.finisaj === "lucios")!;
    const capacMat = (await cauta("Capac coam", FIXARE, MAT)).find((p) => p.finisaj === "mat")!;
    const zincat19 = (await lista({ finisaj: "zincat", grosime: "0,50 mm" })).find((p) => p.cod === "SUZME408019")!;
    const inCuloare19 = (await lista(MAT)).find((p) => p.cod === "SUCME408019")!;
    const inv = [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }];

    const id = await ofertaNoua("T18 Mat Cu Capac Lucios");
    await salveaza(id, inv, [{ rubrica: FIXARE, produs: capacLucios, cantitate: "2", invelitoare: "I1" }]);
    await asteaptaOprita(id, /e pe altă cheie decât învelitoarea .*: trece-l pe cheia învelitorii, din fila Produse — până atunci/, capacLucios.denumire);
    // perechea de holtsuruburi: cele zincate legate de o invelitoare mat
    await salveaza(id, inv, [{ rubrica: FIXARE, produs: zincat19, cantitate: "5", invelitoare: "I1" }]);
    const r = await status(id, "TRANSMISA");
    expect(r.status).toBe(409);
    expect(r.body.eroare).toContain(zincat19.denumire);
    // pe cheia invelitorii: trece. Spray-ul lucios pe invelitoarea mat NU opreste: are prin natura lui alt nume de finisaj (pct. 7)
    const sprayLucios = (await lista({ finisaj: "lucios", grosime: "0,50 mm" })).find((p) => /^Spray corector/.test(p.denumire))!;
    expect(sprayLucios.varianta).toBe("lucios");
    await salveaza(id, inv, [
      { rubrica: FIXARE, produs: capacMat, cantitate: "2", invelitoare: "I1" },
      { rubrica: FIXARE, produs: inCuloare19, cantitate: "5", invelitoare: "I1" },
      { rubrica: FIXARE, produs: sprayLucios, cantitate: "1", invelitoare: "I1" },
    ]);
    expect((await pdf(id, "OFERTA")).status).toBe(201);
    expect((await status(id, "TRANSMISA")).status).toBe(200);
  });

  it("accesoriul legat care nu exista pe cheia invelitorii opreste cu „nu există pe cheia învelitorii”; acelasi accesoriu intr-o sectiune de sine statatoare (cheia lui) nu opreste", async () => {
    // T18 pe o cheie pe care un accesoriu standard mat 0,50 nu are produs
    const standardMat = await standardPeMat();
    let gasit: { inv: Rand; accesoriu: Rand } | null = null;
    for (const inv of invelitori.filter((p) => /^TCT18/.test(p.cod))) {
      const rez = await potriviri({ finisaj: inv.finisaj, grosime: inv.grosime }, standardMat);
      const k = rez.findIndex((x) => x.fel === "fara-echivalent");
      if (k >= 0) {
        gasit = { inv, accesoriu: standardMat[k] };
        break;
      }
    }
    expect(gasit, "o cheie T18 fără accesoriul standard").not.toBeNull();
    const culoare = (await agent.get(`${CAT}/referinte`).expect(200)).body.culori.find((c: Rand) => c.finisaj === gasit!.inv.finisaj && c.grosime === gasit!.inv.grosime)?.culoare ?? "ZINC";
    const id = await ofertaNoua("T18 Cu Accesoriu Fara Echivalent");
    await salveaza(id, [{ produs: gasit!.inv, culoare }], [{ rubrica: STANDARD, produs: gasit!.accesoriu, cantitate: "4", invelitoare: "I1" }]);
    const r = await status(id, "TRANSMISA");
    expect(r.status).toBe(409);
    expect(r.body.eroare).toMatch(/nu există pe cheia învelitorii .*: scoate-l sau alege alt produs/);
    expect(r.body.eroare).toContain(gasit!.accesoriu.denumire);
    expect((await pdf(id, "REZUMAT")).status).toBe(409);
    // de sine statator, cu cheia lui de culoare: nu e legat de invelitoare, deci nu opreste
    await salveaza(id, [{ produs: gasit!.inv, culoare }], [{ rubrica: STANDARD, produs: gasit!.accesoriu, cantitate: "4", culoare: { ral: "RAL 7016", finisaj: "mat", grosime: "0,50 mm" } }]);
    expect((await status(id, "TRANSMISA")).status).toBe(200);
  });

  it("oferta COMANDATA cu accesorii legate pe alta cheie nu se opreste si nu se schimba", async () => {
    const MAT = { finisaj: "mat", grosime: "0,50 mm" };
    const capacMat = (await cauta("Capac coam", FIXARE, MAT)).find((p) => p.finisaj === "mat")!;
    const capacLucios = (await cauta("Capac coam", FIXARE, { finisaj: "lucios", grosime: "0,50 mm" })).find((p) => p.finisaj === "lucios")!;
    const id = await ofertaNoua("T18 Comandata Cu Capac Lucios");
    await salveaza(id, [{ produs: t18("mat", "0,50 mm"), culoare: "RAL 7016" }], [{ rubrica: FIXARE, produs: capacMat, cantitate: "2", invelitoare: "I1" }]);
    expect((await status(id, "DE_COMANDAT")).status).toBe(200);
    expect((await status(id, "COMANDAT")).status).toBe(200);
    // ca ofertele comandate inainte de regula: accesoriul legat ramas pe alt finisaj, direct in baza
    await prisma.ofertaLinie.updateMany({ where: { ofertaId: id, rubrica: FIXARE }, data: { produsId: capacLucios.id, finisaj: "lucios", denumire: capacLucios.denumire } });
    for (const tip of PDFURI) expect((await pdf(id, tip)).status, tip).toBe(201);
    expect((await formular(id)).status).toBe(201);
    expect((await prisma.ofertaLinie.findFirstOrThrow({ where: { ofertaId: id, rubrica: FIXARE } })).finisaj).toBe("lucios");
  });
});
