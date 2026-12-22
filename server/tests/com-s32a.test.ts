import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { coloaneModel } from "../src/modules/adm/exportDate.js";
import { citesteCsvOptiuni, incarcaOptiuniListe } from "../src/modules/adm/optiuniListe.js";
import { dateFisa, htmlFisa } from "../src/modules/com/fisaSoferului.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S32, oprirea 1 (docs/MODIFICARI-S32.md v1.3, M22; „Decizii la planul S32” pct. 2 si 5):
// - ce se incaseaza la livrare se hotaraste din lista metodelor, nu din numele „numerar”: fiecare rand al listei
//   "metoda_plata" are bifa „se încasează la livrare” cu trei stari - da / nu / necompletat;
// - fisa soferului (ecran si PDF) citeste bifa: da -> „De încasat … · metoda”, mare; nu -> „Rest … · metoda — nu se
//   încasează la livrare”; softul nu stie (fara metoda, bifa necompletata, metoda care nu mai e in lista) -> „De
//   încasat”, mare - cu numele metodei langa suma cand comanda are una („Decizii la planul S32” pct. 9), doar suma
//   la comanda fara metoda. Bifa se citeste si de pe randurile dezactivate;
// - in randul „Predat”, casuta „bani” lipseste doar unde softul stie sigur ca nu se incaseaza la livrare;
// - o metoda folosita pe o comanda sau pe o incasare nu se redenumeste (se dezactiveaza si se adauga alta);
// - migrarea 30: o coloana noua, optionala; in fisierul de pornire coloana e optionala.
// Nu se ating: metoda pe comanda si pe fiecare suma, fereastra de la „Comandat”, felul incasarii, statusul
// incasarii, motorul.

const app = creeazaApp();
const S = "-s32a@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, gestiune: `gestiune${S}` };
const NUMERAR = "numerar";
const CARD = "card";
const TRANSFER = "transfer bancar (OP)";
const REFERINTE = "/api/adm/cat/referinte/optiuni-liste";
const DE_INCASAT_DOAR_SUMA = '<span class="k">De încasat</span><span class="v big">12.400,00 lei</span>';
const CASUTA_BANI = '<span class="cb"></span> bani';

type Agent = Awaited<ReturnType<typeof autentificaAgent>>;
type Rand = Record<string, any>;
let admin1: Agent;
let adminGeneral: Agent;

function dataLocala(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

beforeAll(async () => {
  await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await incarcaOptiuniListe(prisma);
  const firma1 = (await prisma.firma.create({ data: { denumire: "Firma Livrare 1", cui: "RO32A1", nrRegCom: "J32A1", adresa: "A", telefon: "1", email: `f1${S}` } })).id;
  await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma1, serieOferta: "LVA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { accesGeneralFirme: true });
  admin1 = await autentificaAgent(app, EMAIL.admin1);
  adminGeneral = await autentificaAgent(app, EMAIL.adminGeneral);
}, 240_000);

afterAll(async () => {
  await prisma.$disconnect();
});

let nrClient = 0;
// o comanda manuala de 12.400 lei, cu metoda data (sau fara)
const comanda = async (metodaPlata: string | null, nume = "Probă S32a") => {
  nrClient += 1;
  const r = await admin1.post("/api/comenzi").send({ client: { nume: `${nume} ${nrClient}`, telefon: `07300032${String(nrClient).padStart(2, "0")}`, localitate: "Focșani" }, rezumat: "accesorii 7016", totalLei: "12400", ...(metodaPlata ? { metodaPlata } : {}) });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.comanda.id as string;
};
const bloc = async (comandaId: string) => {
  const u = await prisma.utilizator.findUniqueOrThrow({ where: { email: EMAIL.admin1 } });
  const f = await dateFisa(u, { comenzi: [comandaId], data: "2026-12-22" });
  return { b: f.blocuri[0] as unknown as Rand, html: htmlFisa(f).html };
};
const randulListei = (valoare: string) => prisma.optiuneLista.findUniqueOrThrow({ where: { lista_valoare: { lista: "metoda_plata", valoare } } });
// o metoda noua in lista, adaugata de Admin general din Referinte
const metodaNoua = async (valoare: string, incasatLaLivrare: boolean | null, ordine = 10) => {
  const r = await adminGeneral.post(REFERINTE).send({ lista: "metoda_plata", valoare, ordine, activ: true, incasatLaLivrare });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.rand as Rand;
};
const schimbaRandul = async (valoare: string, schimbari: Rand) => {
  const rand = await randulListei(valoare);
  return adminGeneral.put(`${REFERINTE}/${rand.id}`).send({ lista: rand.lista, valoare: rand.valoare, ordine: rand.ordine, activ: rand.activ, incasatLaLivrare: rand.incasatLaLivrare, ...schimbari });
};

describe("migrarea 30 (M22) e aditiva", () => {
  it("o singura coloana noua, optionala, pe lista de optiuni", () => {
    const sql = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../prisma/migrations/20261222110000_incasat_la_livrare/migration.sql"), "utf8").replace(/--[^\n]*/g, "");
    expect(sql.split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean)).toEqual(['ALTER TABLE "optiune_lista" ADD COLUMN "incasatLaLivrare" BOOLEAN']);
  });

  it("coloana intra in exportul „descarcă tot” (si, de acolo, in restaurare)", () => {
    expect(coloaneModel("OptiuneLista").map((c) => c.name)).toContain("incasatLaLivrare");
  });
});

describe("M22 - fisierul de pornire: coloana „incasat_la_livrare” e optionala", () => {
  const csvDeProba = (continut: string) => {
    const cale = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "s32a-")), "optiuni.csv");
    fs.writeFileSync(cale, continut, "utf8");
    return cale;
  };

  it("fisierul proiectului: numerar - da, card - nu, transfer bancar (OP) - nu; celelalte liste, necompletat", () => {
    const randuri = citesteCsvOptiuni();
    expect(randuri.filter((r) => r.lista === "metoda_plata").map((r) => [r.valoare, r.incasatLaLivrare])).toEqual([
      [NUMERAR, true],
      [CARD, false],
      [TRANSFER, false],
    ]);
    expect(randuri.filter((r) => r.lista !== "metoda_plata").every((r) => r.incasatLaLivrare === null)).toBe(true);
  });

  it("un fisier fara coloana se citeste ca pana acum", () => {
    const randuri = citesteCsvOptiuni(csvDeProba("lista;valoare;ordine;activ\r\nsursa_client;online;1;da\r\nmetoda_plata;numerar;1;da\r\n"));
    expect(randuri).toEqual([
      { lista: "sursa_client", valoare: "online", ordine: 1, activ: true, incasatLaLivrare: null },
      { lista: "metoda_plata", valoare: "numerar", ordine: 1, activ: true, incasatLaLivrare: null },
    ]);
  });

  it("cu coloana: da / nu / gol; altceva e refuzat, cu randul spus", () => {
    const randuri = citesteCsvOptiuni(csvDeProba("lista;valoare;ordine;activ;incasat_la_livrare\nmetoda_plata;numerar;1;da;da\nmetoda_plata;card;2;da;nu\nmetoda_plata;CEC;3;da;\n"));
    expect(randuri.map((r) => r.incasatLaLivrare)).toEqual([true, false, null]);
    expect(() => citesteCsvOptiuni(csvDeProba("lista;valoare;ordine;activ;incasat_la_livrare\nmetoda_plata;numerar;1;da;poate\n"))).toThrow(/randul 2.*incasat_la_livrare/);
  });

  it("incarcarea pune bifa pe randurile noi si nu rescrie ce a schimbat Admin general", async () => {
    // doar cele trei randuri de pornire: in suita completa baza e aceeasi pentru toate fisierele de test, iar altele isi lasa aici metodele de proba
    expect((await prisma.optiuneLista.findMany({ where: { lista: "metoda_plata", valoare: { in: [NUMERAR, CARD, TRANSFER] } }, orderBy: { ordine: "asc" } })).map((r) => [r.valoare, r.incasatLaLivrare])).toEqual([
      [NUMERAR, true],
      [CARD, false],
      [TRANSFER, false],
    ]);
    await prisma.optiuneLista.update({ where: { id: (await randulListei(CARD)).id }, data: { incasatLaLivrare: null } });
    expect(await incarcaOptiuniListe(prisma)).toBe(0);
    expect((await randulListei(CARD)).incasatLaLivrare).toBeNull();
    await prisma.optiuneLista.update({ where: { id: (await randulListei(CARD)).id }, data: { incasatLaLivrare: false } });
  });
});

describe("M22 - fisa soferului citeste bifa, nu numele", () => {
  it("da: „De încasat … · numerar”, mare", async () => {
    const { b, html } = await bloc(await comanda(NUMERAR));
    expect(b).toMatchObject({ restLei: "12400.00", metodaPlata: NUMERAR, seIncaseazaLaLivrare: true });
    expect(html).toContain('<span class="k">De încasat</span><span class="v big">12.400,00 lei · numerar</span>');
  });

  it("nu: „Rest … · card — nu se încasează la livrare”, fara evidentiere", async () => {
    const { b, html } = await bloc(await comanda(CARD));
    expect(b).toMatchObject({ metodaPlata: CARD, seIncaseazaLaLivrare: false });
    expect(html).toContain('<span class="k">Rest</span><span class="v">12.400,00 lei · card — nu se încasează la livrare</span>');
    expect(html).not.toContain("De încasat");
  });

  it("exemplul din fisa: Admin general adauga „bilet la ordin”, cu „da” -> „De încasat: 12.400,00 lei · bilet la ordin”, mare", async () => {
    await metodaNoua("bilet la ordin", true, 4);
    const { b, html } = await bloc(await comanda("bilet la ordin"));
    expect(b).toMatchObject({ metodaPlata: "bilet la ordin", seIncaseazaLaLivrare: true });
    expect(html).toContain('<span class="k">De încasat</span><span class="v big">12.400,00 lei · bilet la ordin</span>');
  });

  it("regula nu mai tine de nume: cu „nu” pe randul „numerar”, comanda in numerar apare „nu se încasează la livrare”", async () => {
    const id = await comanda(NUMERAR);
    expect((await schimbaRandul(NUMERAR, { incasatLaLivrare: false })).status).toBe(200);
    const { b, html } = await bloc(id);
    expect(b).toMatchObject({ metodaPlata: NUMERAR, seIncaseazaLaLivrare: false });
    expect(html).toContain('<span class="k">Rest</span><span class="v">12.400,00 lei · numerar — nu se încasează la livrare</span>');
    expect((await schimbaRandul(NUMERAR, { incasatLaLivrare: true })).status).toBe(200);
    expect((await bloc(id)).b.seIncaseazaLaLivrare).toBe(true);
  });

  // „Decizii la planul S32” pct. 9: unde softul nu stie, dar comanda are o metoda, fisa scrie si numele ei
  it("softul nu stie - bifa necompletata: „De încasat: 12.400,00 lei · CEC”, mare", async () => {
    await metodaNoua("CEC", null, 5);
    const { b, html } = await bloc(await comanda("CEC"));
    expect(b).toMatchObject({ metodaPlata: "CEC", seIncaseazaLaLivrare: null });
    expect(html).toContain('<span class="k">De încasat</span><span class="v big">12.400,00 lei · CEC</span>');
    expect(html).not.toContain("nu se încasează la livrare");
  });

  it("softul nu stie - comanda fara metoda: doar suma; metoda care nu mai e in lista: cu numele ei", async () => {
    const fara = await bloc(await comanda(null));
    expect(fara.b).toMatchObject({ metodaPlata: null, seIncaseazaLaLivrare: null });
    expect(fara.html).toContain(DE_INCASAT_DOAR_SUMA);
    const id = await comanda(null);
    await prisma.comanda.update({ where: { id }, data: { metodaPlata: "ordin vechi, scos din listă" } });
    const scoasa = await bloc(id);
    expect(scoasa.b).toMatchObject({ metodaPlata: "ordin vechi, scos din listă", seIncaseazaLaLivrare: null });
    expect(scoasa.html).toContain('<span class="k">De încasat</span><span class="v big">12.400,00 lei · ordin vechi, scos din listă</span>');
    expect(scoasa.html).not.toContain("nu se încasează la livrare");
  });

  it("bifa se citeste si de pe randul dezactivat: comanda veche isi pastreaza regula", async () => {
    await metodaNoua("virament (probă)", false, 6);
    const id = await comanda("virament (probă)");
    expect((await schimbaRandul("virament (probă)", { activ: false })).status).toBe(200);
    const { b, html } = await bloc(id);
    expect(b).toMatchObject({ metodaPlata: "virament (probă)", seIncaseazaLaLivrare: false });
    expect(html).toContain("virament (probă) — nu se încasează la livrare");
  });

  it("randul „Predat”: casuta „bani” lipseste doar unde softul stie sigur ca nu se incaseaza la livrare", async () => {
    const cuNu = (await bloc(await comanda(TRANSFER))).html;
    expect(cuNu).not.toContain(CASUTA_BANI);
    expect(cuNu).toContain('<span class="cb"></span> marfă');
    expect(cuNu).toContain('<span class="cb"></span> aviz semnat');
    for (const metoda of [NUMERAR, "CEC", null]) expect((await bloc(await comanda(metoda))).html, String(metoda)).toContain(CASUTA_BANI);
    // comanda incasata integral, cu o metoda care nu se incaseaza la livrare: ca pana acum - „De încasat: 0,00 lei”, cu casuta
    const id = await comanda(CARD);
    await admin1.post(`/api/comenzi/${id}/incasari`).send({ data: dataLocala(), sumaLei: "12400", fel: "REST_DE_PLATA", metodaPlata: CARD }).expect(201);
    const integral = await bloc(id);
    expect(integral.b).toMatchObject({ restLei: "0.00", seIncaseazaLaLivrare: null });
    expect(integral.html).toContain('<span class="k">De încasat</span><span class="v big">0,00 lei</span>');
    expect(integral.html).toContain(CASUTA_BANI);
  });

  it("ecranul fisei primeste aceleasi date (Gestiunea)", async () => {
    const g = await autentificaAgent(app, EMAIL.gestiune);
    const [cuDa, cuNu, nuStie] = [await comanda("bilet la ordin"), await comanda(TRANSFER), await comanda("CEC")];
    const f = (await g.post("/api/comenzi/fisa-soferului").send({ comenzi: [cuDa, cuNu, nuStie] }).expect(200)).body.fisa;
    const dupaId = new Map((f.blocuri as Rand[]).map((x) => [x.comandaId, x.seIncaseazaLaLivrare]));
    expect([dupaId.get(cuDa), dupaId.get(cuNu), dupaId.get(nuStie)]).toEqual([true, false, null]);
  });
});

describe("M22 - Zona tehnica -> Referinte: bifa si redenumirea", () => {
  it("lista o arata pe fiecare rand; schimbarea ei intra in jurnal", async () => {
    const randuri = (await adminGeneral.get(REFERINTE).expect(200)).body.randuri as Rand[];
    expect(randuri.filter((r) => r.lista === "metoda_plata" && [NUMERAR, CARD, TRANSFER].includes(r.valoare)).map((r) => [r.valoare, r.incasatLaLivrare])).toEqual([
      [NUMERAR, true],
      [CARD, false],
      [TRANSFER, false],
    ]);
    const rand = await metodaNoua("ramburs (probă)", null, 7);
    expect((await schimbaRandul("ramburs (probă)", { incasatLaLivrare: true })).status).toBe(200);
    const jurnal = await prisma.jurnalIntrare.findMany({ where: { entitate: "OptiuneLista", entitateId: rand.id, camp: "incasatLaLivrare" } });
    expect(jurnal).toHaveLength(1);
    expect(jurnal[0]).toMatchObject({ actiune: "modificare", valoareDupa: "true" });
    // inapoi la „necompletat” se poate
    expect((await schimbaRandul("ramburs (probă)", { incasatLaLivrare: null })).status).toBe(200);
    expect((await randulListei("ramburs (probă)")).incasatLaLivrare).toBeNull();
  });

  it("bifa e doar a metodelor de plata: pe alta lista e refuzata", async () => {
    const r = await adminGeneral.post(REFERINTE).send({ lista: "sursa_client", valoare: "probă s32a", ordine: 90, activ: true, incasatLaLivrare: true });
    expect(r.status).toBe(400);
    expect(r.body.eroare).toMatch(/doar la metodele de plată/);
    expect(await prisma.optiuneLista.count({ where: { lista: "sursa_client", valoare: "probă s32a" } })).toBe(0);
    // fara bifa, randul se adauga si se schimba ca pana acum
    const bun = await adminGeneral.post(REFERINTE).send({ lista: "sursa_client", valoare: "probă s32a", ordine: 90, activ: true });
    expect(bun.status, JSON.stringify(bun.body)).toBe(201);
    expect(bun.body.rand.incasatLaLivrare).toBeNull();
    await adminGeneral.put(`${REFERINTE}/${bun.body.rand.id}`).send({ lista: "sursa_client", valoare: "probă s32a (redenumită)", ordine: 91, activ: true, incasatLaLivrare: null }).expect(200);
    // randul de proba al acestui test nu ramane in lista „sursa clientului” (testele de dupa ii numara randurile)
    await prisma.optiuneLista.delete({ where: { id: bun.body.rand.id } });
  });

  it("o metoda folosita nu se redenumeste: softul spune pe cate comenzi e si ce e de facut", async () => {
    await metodaNoua("probă redenumire", true, 8);
    const peComanda = await comanda("probă redenumire");
    // a doua comanda o are doar pe o suma incasata
    const peIncasare = await comanda(null);
    await admin1.post(`/api/comenzi/${peIncasare}/incasari`).send({ data: dataLocala(), sumaLei: "400", fel: "AVANS", metodaPlata: "probă redenumire" }).expect(201);
    const r = await schimbaRandul("probă redenumire", { valoare: "probă redenumită" });
    expect(r.status).toBe(400);
    expect(r.body.eroare).toBe("Metoda e folosită pe 2 comenzi: dezactiveaz-o și adaugă alta.");
    expect((await randulListei("probă redenumire")).valoare).toBe("probă redenumire");
    expect((await prisma.comanda.findUniqueOrThrow({ where: { id: peComanda } })).metodaPlata).toBe("probă redenumire");
    // nici mutata in alta lista (ar disparea din lista metodelor)
    const mutata = await schimbaRandul("probă redenumire", { lista: "sursa_client", incasatLaLivrare: null });
    expect(mutata.status).toBe(400);
    expect(mutata.body.eroare).toBe("Metoda e folosită pe 2 comenzi: dezactiveaz-o și adaugă alta.");
    // ordinea, bifa si dezactivarea se schimba in continuare
    expect((await schimbaRandul("probă redenumire", { ordine: 9, incasatLaLivrare: false })).status).toBe(200);
    expect((await schimbaRandul("probă redenumire", { activ: false })).status).toBe(200);
    expect(await randulListei("probă redenumire")).toMatchObject({ ordine: 9, incasatLaLivrare: false, activ: false });
  });

  it("pe o singura comanda, mesajul e la singular", async () => {
    await metodaNoua("probă singular", null, 11);
    await comanda("probă singular");
    const r = await schimbaRandul("probă singular", { valoare: "alt nume" });
    expect(r.status).toBe(400);
    expect(r.body.eroare).toBe("Metoda e folosită pe o comandă: dezactiveaz-o și adaugă alta.");
  });

  it("o metoda nefolosita se redenumeste", async () => {
    await metodaNoua("probă nefolosită", false, 12);
    const r = await schimbaRandul("probă nefolosită", { valoare: "probă nefolosită, redenumită" });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(await prisma.optiuneLista.count({ where: { lista: "metoda_plata", valoare: "probă nefolosită, redenumită", incasatLaLivrare: false } })).toBe(1);
  });

  it("celelalte liste se redenumesc ca pana acum", async () => {
    const rand = await prisma.optiuneLista.findFirstOrThrow({ where: { lista: "sursa_client" }, orderBy: { ordine: "asc" } });
    await adminGeneral.put(`${REFERINTE}/${rand.id}`).send({ lista: rand.lista, valoare: `${rand.valoare} (probă)`, ordine: rand.ordine, activ: rand.activ }).expect(200);
    await adminGeneral.put(`${REFERINTE}/${rand.id}`).send({ lista: rand.lista, valoare: rand.valoare, ordine: rand.ordine, activ: rand.activ }).expect(200);
  });
});

describe("datele lasate pentru verificarea din browser", () => {
  it("trei comenzi „Probă S32a Browser”: numerar (da), transfer bancar (nu), CEC (necompletat)", async () => {
    for (const metoda of [NUMERAR, TRANSFER, "CEC"]) await comanda(metoda, "Probă S32a Browser");
    expect(await prisma.comanda.count({ where: { client: { nume: { startsWith: "Probă S32a Browser" } } } })).toBe(3);
  });
});

// pentru V14 (bara fixa a paginii ofertei pe telefon): o oferta oarecare a aceluiasi cont
describe("datele lasate pentru verificarea din browser - V14", () => {
  it("oferta „Probă S32a Bara”, „În lucru”", async () => {
    for (const delta of [0, -1]) {
      const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + delta * 24 * 3600 * 1000));
      await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
    }
    const r = await admin1.post("/api/oferte").send({ client: { nume: "Probă S32a Bara", telefon: "0730003299", adresa: "Str. Barei 1", localitate: "Adjud" } });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.oferta.status).toBe("IN_LUCRU");
  });
});
