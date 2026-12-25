import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/prisma.js";
import { cursulZilei, preiaCursuri } from "../src/modules/curs/serviciu.js";

// BUG-44 (FISA-SERVER cap. 10, pct. 54.4): in zilele fara curs nou sursa oficiala da tot ultimul curs publicat;
// softul nu are voie sa-l scrie din nou peste randul pe care il tine deja (nici macar „preluat la”) - altfel
// baza se schimba singura, fara ca cineva sa lucreze. Cu un preluator fals: nicio cerere in afara.

// zile departe de orice alt test: vineri 14.03.2031 (ultimul curs publicat), sambata 15.03, luni 17.03
const VINERI = "2031-03-14";
const LUNI = "2031-03-17";
const PRELUAT_ATUNCI = new Date("2031-03-14T11:05:00.000Z");
const laData = (zi: string) => new Date(`${zi}T00:00:00Z`);
const xmlBnr = (zi: string, curs: string) => `<?xml version="1.0"?><DataSet><Body><Cube date="${zi}"><Rate currency="EUR">${curs}</Rate><Rate currency="USD">4.61</Rate></Cube></Body></DataSet>`;
const preluatorCu = (zi: string, curs: string) => {
  const cereri: string[] = [];
  const preluator = async (url: string) => {
    cereri.push(url);
    return xmlBnr(zi, curs);
  };
  return { preluator, cereri };
};
const randul = (zi: string) => prisma.cursValutar.findUnique({ where: { data_moneda: { data: laData(zi), moneda: "EUR" } } });
const curata = () => prisma.cursValutar.deleteMany({ where: { data: { in: [laData(VINERI), laData(LUNI)] } } });

beforeAll(async () => {
  await curata();
  await prisma.cursValutar.create({ data: { data: laData(VINERI), moneda: "EUR", curs: "5.1111", sursa: "BNR", preluatLa: PRELUAT_ATUNCI } });
});

afterAll(async () => {
  await curata();
});

describe("BUG-44 — un curs deja ținut, cu aceeași valoare, nu se rescrie", () => {
  it("zi fără curs nou: după trei încercări rândul e neschimbat, cu „preluat la” cel dinainte", async () => {
    const inainte = await randul(VINERI);
    const { preluator, cereri } = preluatorCu(VINERI, "5.1111");
    for (let i = 0; i < 3; i++) {
      const r = await preiaCursuri({ preluator });
      // preluarea a reusit (sursa a raspuns): pagina „Curs BNR” spune in continuare ca are cursul
      expect(r).toMatchObject({ salvate: 1, sursa: "BNR" });
    }
    expect(cereri).toHaveLength(3);
    const dupa = await randul(VINERI);
    expect(dupa).toEqual(inainte);
    expect(dupa?.preluatLa.toISOString()).toBe(PRELUAT_ATUNCI.toISOString());
  });

  it("calculul care cere cursul zilei, sâmbăta după 13:00: încearcă preluarea, întoarce același curs și nu atinge rândul", async () => {
    const inainte = await randul(VINERI);
    const { preluator, cereri } = preluatorCu(VINERI, "5.1111");
    const sambata = new Date("2031-03-15T14:00:00+02:00");
    const curs = await cursulZilei(sambata, preluator);
    expect(cereri.length).toBeGreaterThanOrEqual(1);
    expect(curs).toMatchObject({ cursBnr: "5.1111", dataCurs: VINERI, sursaCurs: "BNR" });
    expect(await randul(VINERI)).toEqual(inainte);
  });

  it("curs nou: rând nou; cel dinainte rămâne neatins", async () => {
    const vineri = await randul(VINERI);
    const r = await preiaCursuri({ preluator: preluatorCu(LUNI, "5.1234").preluator });
    expect(r).toMatchObject({ salvate: 1, sursa: "BNR" });
    const luni = await randul(LUNI);
    expect(luni?.curs.toFixed(4)).toBe("5.1234");
    expect(luni?.sursa).toBe("BNR");
    expect(await randul(VINERI)).toEqual(vineri);
  });

  it("aceeași dată cu altă valoare: rândul se actualizează, cu „preluat la” nou", async () => {
    const inainte = await randul(VINERI);
    const r = await preiaCursuri({ preluator: preluatorCu(VINERI, "5.2222").preluator });
    expect(r).toMatchObject({ salvate: 1, sursa: "BNR" });
    const dupa = await randul(VINERI);
    expect(dupa?.id).toBe(inainte?.id);
    expect(dupa?.curs.toFixed(4)).toBe("5.2222");
    // „preluat la” e clipa acestei preluari, nu cea tinuta inainte (zilele testului sunt in viitor, deci nu „mai mare”)
    expect(dupa!.preluatLa.toISOString()).not.toBe(PRELUAT_ATUNCI.toISOString());
    expect(Math.abs(dupa!.preluatLa.getTime() - Date.now())).toBeLessThan(60_000);
  });
});
