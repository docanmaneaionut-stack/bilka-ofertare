import { describe, expect, it } from "vitest";
import type { OfertaDetaliu } from "../../api";
import { masuraSalt, textSalt, urmatorulSalt, type MasuraSalt, type Salt, type SchimbareCantitate } from "./saltTotal";

// S33, oprirea 3 (docs/MODIFICARI-S33.md v1.3, M21 (d)): regula mesajului de salt, fara ecran. La iesirea dintr-o
// casuta de cantitate care avea o valoare la intrare, daca totalul difera cu PESTE prag (strict; la ban) de cat era
// la intrare - in sus sau in jos -, pagina o spune, cu randul, valorile si totalurile. La ofertele cu tinta „total
// cu TVA în lei” saltul se judeca pe costul de achizitie. Pragul vine din date; fara prag, mesajul nu apare.
// Alegerile 17 si 18 din plan: procentul rotunjit la intreg, comparatia pe valoarea nerotunjita; mesajul dispare
// la corectare cand totalul revine la mai putin de prag fata de totalul DINAINTEA saltului; daca acelasi rand e
// schimbat din nou si saltul ramane, mesajul se aduce la zi.

const total = (lei: string): MasuraSalt => ({ fel: "total", bani: Math.round(Number(lei) * 100) });
const cost = (lei: string): MasuraSalt => ({ fel: "cost", bani: Math.round(Number(lei) * 100) });
const COAMA: SchimbareCantitate = { loc: "standard-inv-1:3:cantitate", rubrica: "standard", nume: "Coamă mică", um: "buc", inainte: "14", dupa: "140" };
const SUPRAFATA: SchimbareCantitate = { loc: "inv-0:mp", rubrica: "invelitori", nume: "Învelitoare principală", um: "mp", inainte: "150,00", dupa: "15,00" };
const judeca = (a: Partial<Parameters<typeof urmatorulSalt>[0]>): Salt | null => urmatorulSalt({ prag: 20, curent: null, schimbare: COAMA, inainte: total("16581.10"), dupa: total("22868.50"), ...a });

const oferta = (tip: string, totaluri: Record<string, string> | null): Pick<OfertaDetaliu, "tinta" | "preturi"> => ({ tinta: { tip, valoare: "0" }, preturi: totaluri ? ({ rezultat: { totaluri }, eroare: null } as unknown as OfertaDetaliu["preturi"]) : ({ rezultat: null, eroare: "fără produse" } as unknown as OfertaDetaliu["preturi"]) });

describe("M21 (d) - pe ce se judecă saltul", () => {
  it("ținta pe adaos: totalul din capul paginii; ținta „total cu TVA în lei”: costul de achiziție al contului", () => {
    const sume = { documentTotalLei: "16581.10", achizitieContLeiCuTva: "13817.58" };
    expect(masuraSalt(oferta("ADAOS_PCT", sume))).toEqual({ fel: "total", bani: 1658110 });
    expect(masuraSalt(oferta("ADAOS_PCT_PASTRAT", sume))).toEqual({ fel: "total", bani: 1658110 });
    expect(masuraSalt(oferta("TOTAL_CU_TVA_LEI", sume))).toEqual({ fel: "cost", bani: 1381758 });
  });

  it("oferta fără total (fără rezultat, total zero): nu are pe ce se judeca", () => {
    expect(masuraSalt(oferta("ADAOS_PCT", null))).toBeNull();
    expect(masuraSalt(oferta("ADAOS_PCT", { documentTotalLei: "0.00", achizitieContLeiCuTva: "0.00" }))).toBeNull();
    expect(masuraSalt(oferta("TOTAL_CU_TVA_LEI", { documentTotalLei: "9000.00" }))).toBeNull();
    expect(masuraSalt({ tinta: { tip: "ADAOS_PCT", valoare: "0" }, preturi: undefined } as unknown as Pick<OfertaDetaliu, "tinta" | "preturi">)).toBeNull();
  });
});

describe("M21 (d) - regula saltului", () => {
  it("exemplul din specificație: Coamă mică 14 → 140 buc, 16.581,10 → 22.868,50 lei — „Totalul a crescut cu 38 %”", () => {
    const s = judeca({})!;
    expect(s).toMatchObject({ fel: "total", sens: "crescut", procent: 38, loc: COAMA.loc, rubrica: "standard", nume: "Coamă mică", um: "buc", inainte: "14", dupa: "140", baniInainte: 1658110, baniDupa: 2286850 });
    expect(textSalt(s)).toEqual({ titlu: "Totalul a crescut cu 38 %", rand: "Coamă mică: 14 → 140 buc", sume: "16.581,10 → 22.868,50 lei", coada: null });
  });

  it("valorile se scriu la fel pe amândouă părțile săgeții: bucățile întregi, restul cu cel puțin două zecimale (150,000 → 15 e scris 150,00 → 15,00 mp)", () => {
    const cu = (um: string, inainte: string, dupa: string) => textSalt({ loc: "x", rubrica: null, nume: "Rând", um, inainte, dupa, fel: "total", sens: "crescut", procent: 30, baniInainte: 100, baniDupa: 130 }).rand;
    // suprafata incarcata din oferta are trei zecimale, cea scrisa de mana niciuna
    expect(cu("mp", "150,000", "15")).toBe("Rând: 150,00 → 15,00 mp");
    expect(cu("mp", "150.5", "1500")).toBe("Rând: 150,50 → 1.500,00 mp");
    // a treia zecimala nu se pierde cand exista (lungimi)
    expect(cu("m", "2,155", "21,55")).toBe("Rând: 2,155 → 21,55 m");
    // milimetrii (distanta dintre sipci) raman intregi, ca bucatile
    expect(cu("mm", "20", "200")).toBe("Rând: 20 → 200 mm");
    // bucatile raman intregi
    expect(cu("buc", "14", "140")).toBe("Rând: 14 → 140 buc");
    expect(cu("buc", "1400", "14")).toBe("Rând: 1.400 → 14 buc");
    // o unitate vanduta la bucata cu zecimale (role, kg) nu pierde zecimalele
    expect(cu("rola", "1,5", "15")).toBe("Rând: 1,50 → 15,00 rola");
  });

  it("scăderea: suprafața 150,00 → 15,00 mp, 16.581,10 → 7.725,10 lei — „Totalul a scăzut cu 53 %”", () => {
    const s = judeca({ schimbare: SUPRAFATA, dupa: total("7725.10") })!;
    expect(s).toMatchObject({ sens: "scazut", procent: 53, inainte: "150,00", dupa: "15,00" });
    expect(textSalt(s)).toEqual({ titlu: "Totalul a scăzut cu 53 %", rand: "Învelitoare principală: 150,00 → 15,00 mp", sume: "16.581,10 → 7.725,10 lei", coada: null });
  });

  it("ținta „total cu TVA în lei”: saltul se judecă pe costul de achiziție — „Costul de achiziție a crescut cu 38 % … totalul rămâne cel discutat”", () => {
    const s = judeca({ inainte: cost("13817.58"), dupa: cost("19057.08") })!;
    expect(s).toMatchObject({ fel: "cost", sens: "crescut", procent: 38, baniInainte: 1381758, baniDupa: 1905708 });
    expect(textSalt(s)).toEqual({ titlu: "Costul de achiziție a crescut cu 38 %", rand: "Coamă mică: 14 → 140 buc", sume: "13.817,58 → 19.057,08 lei", coada: "totalul rămâne cel discutat" });
  });

  it("sub prag și exact la prag: nimic; un ban peste prag: mesaj (comparația e la ban, pe valoarea nerotunjită)", () => {
    expect(judeca({ inainte: total("1000.00"), dupa: total("1150.00") })).toBeNull();
    // exact 20 %, in sus si in jos
    expect(judeca({ inainte: total("1000.00"), dupa: total("1200.00") })).toBeNull();
    expect(judeca({ inainte: total("1000.00"), dupa: total("800.00") })).toBeNull();
    // suma la care impartirea cu virgula mobila ar da 20,000000000000004
    expect(judeca({ inainte: total("16581.10"), dupa: total("19897.32") })).toBeNull();
    expect(judeca({ inainte: total("16581.10"), dupa: total("19897.33") })).toMatchObject({ sens: "crescut", procent: 20 });
    expect(judeca({ inainte: total("1000.00"), dupa: total("1200.01") })).toMatchObject({ sens: "crescut", procent: 20 });
    expect(judeca({ inainte: total("1000.00"), dupa: total("799.99") })).toMatchObject({ sens: "scazut", procent: 20 });
    // procentul din mesaj e rotunjit la intreg
    expect(judeca({ inainte: total("1000.00"), dupa: total("1376.40") })).toMatchObject({ procent: 38 });
    expect(judeca({ inainte: total("1000.00"), dupa: total("1375.00") })).toMatchObject({ procent: 38 });
    expect(judeca({ inainte: total("1000.00"), dupa: total("1374.90") })).toMatchObject({ procent: 37 });
  });

  it("pragul vine din date: alt prag → altă judecată; fără prag, mesajul nu apare (și cel de pe ecran se stinge)", () => {
    const pana = { inainte: total("1000.00"), dupa: total("1300.00") };
    expect(judeca({ ...pana, prag: 20 })).toMatchObject({ procent: 30 });
    expect(judeca({ ...pana, prag: 35 })).toBeNull();
    expect(judeca({ ...pana, prag: 5 })).toMatchObject({ procent: 30 });
    expect(judeca({ ...pana, prag: null })).toBeNull();
    expect(judeca({ ...pana, prag: null, curent: judeca({})! })).toBeNull();
  });

  it("rând nou (de la gol la o valoare): nimic; rând golit sau pus pe 0 (ștergere): nimic", () => {
    expect(judeca({ schimbare: { ...COAMA, inainte: "" } })).toBeNull();
    expect(judeca({ schimbare: { ...COAMA, inainte: "  " } })).toBeNull();
    expect(judeca({ schimbare: { ...COAMA, dupa: "" }, dupa: total("9000.00") })).toBeNull();
    expect(judeca({ schimbare: { ...COAMA, dupa: "0" }, dupa: total("9000.00") })).toBeNull();
    expect(judeca({ schimbare: { ...COAMA, dupa: "0,0" }, dupa: total("9000.00") })).toBeNull();
    expect(judeca({ schimbare: { ...COAMA, dupa: "," }, dupa: total("9000.00") })).toBeNull();
  });

  it("oferta nu avea total înaintea schimbării, salvarea n-a dat un total, ori s-a schimbat pe ce se judecă: nimic", () => {
    expect(judeca({ inainte: null })).toBeNull();
    expect(judeca({ dupa: null })).toBeNull();
    expect(judeca({ inainte: cost("13817.58"), dupa: total("22868.50") })).toBeNull();
  });

  it("corectarea îl închide: același rând schimbat din nou, iar totalul revine la mai puțin de prag față de totalul DINAINTEA saltului", () => {
    const s = judeca({})!;
    // 140 → 14: fata de totalul de la intrarea in casuta (22.868,50) ar fi o scadere de 27 % - dar e corectarea
    const inapoi = { ...COAMA, inainte: "140", dupa: "14" };
    expect(judeca({ curent: s, schimbare: inapoi, inainte: total("22868.50"), dupa: total("16581.10") })).toBeNull();
    // 140 → 16: nu chiar valoarea veche, dar sub prag fata de totalul dinaintea saltului
    expect(judeca({ curent: s, schimbare: { ...COAMA, inainte: "140", dupa: "16" }, inainte: total("22868.50"), dupa: total("16680.90") })).toBeNull();
  });

  it("același rând schimbat din nou, iar saltul rămâne: mesajul se aduce la zi — valoarea și totalul de la început, cele de acum", () => {
    const s = judeca({})!;
    const adus = judeca({ curent: s, schimbare: { ...COAMA, inainte: "140", dupa: "150" }, inainte: total("22868.50"), dupa: total("23367.50") })!;
    expect(adus).toMatchObject({ sens: "crescut", procent: 41, inainte: "14", dupa: "150", baniInainte: 1658110, baniDupa: 2336750 });
    expect(textSalt(adus).rand).toBe("Coamă mică: 14 → 150 buc");
    // de la un salt in sus la unul in jos, pe acelasi rand: tot fata de totalul dinaintea primului salt
    const jos = judeca({ curent: s, schimbare: { ...COAMA, inainte: "140", dupa: "1" }, inainte: total("22868.50"), dupa: total("9000.00") })!;
    expect(jos).toMatchObject({ sens: "scazut", procent: 46, inainte: "14", dupa: "1", baniInainte: 1658110 });
    // randul cu mesaj, golit: mesajul dispare
    expect(judeca({ curent: s, schimbare: { ...COAMA, inainte: "140", dupa: "" }, inainte: total("22868.50"), dupa: total("15882.50") })).toBeNull();
  });

  it("al doilea salt, pe alt rând, îl înlocuiește pe primul; o schimbare fără salt pe alt rând îl lasă pe cel vechi", () => {
    const primul = judeca({})!;
    const alDoilea = judeca({ curent: primul, schimbare: SUPRAFATA, inainte: total("22868.50"), dupa: total("14012.50") })!;
    expect(alDoilea).toMatchObject({ loc: SUPRAFATA.loc, sens: "scazut", procent: 39, baniInainte: 2286850, baniDupa: 1401250 });
    // alt rand, schimbare mica: mesajul primului salt ramane neatins
    const mic = { loc: "fixare-inv-1:0:cantitate", rubrica: "fixare" as const, nume: "Holțșurub", um: "buc", inainte: "3", dupa: "4" };
    expect(judeca({ curent: primul, schimbare: mic, inainte: total("22868.50"), dupa: total("22950.00") })).toBe(primul);
    // alt rand, rand nou sau rand golit: la fel
    expect(judeca({ curent: primul, schimbare: { ...mic, inainte: "" }, inainte: total("22868.50"), dupa: total("40000.00") })).toBe(primul);
    expect(judeca({ curent: primul, schimbare: { ...mic, dupa: "" }, inainte: total("22868.50"), dupa: total("10000.00") })).toBe(primul);
  });
});
