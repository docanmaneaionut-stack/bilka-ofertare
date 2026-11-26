import { describe, expect, it } from "vitest";
import type { IntrareIstoricComanda } from "../../api";
import { campuriCorectate, corpCorectie, formularCorectie, istoricCorectii, textCorectat } from "./corectie";

// S30 (BUG-23, docs/CERERI-BUG-S25.md): corectarea comenzii manuale dupa creare - logica fara ecran:
// formularul porneste de la valorile comenzii, spre server pleaca doar ce s-a schimbat (un numar scris altfel
// nu e o schimbare), iar istoricul arata pe fiecare camp valoarea initiala si fiecare schimbare, cu cine si cand.

const comanda = { rezumat: "țiglă 120 mp", totalLei: "12000.00", totalCuTvaEur: "2400.00", client: { localitate: "Golești", adresa: "Str. Casei nr. 1" }, corectat: [] as string[] };
const intrare = (peste: Partial<IntrareIstoricComanda>): IntrareIstoricComanda => ({ id: Math.random().toString(), moment: "2026-11-26T10:00:00Z", numeUtilizatorLaMoment: "Gestiune", tip: "corectie", camp: "rezumat", valoareInainte: null, valoareDupa: null, mentiuni: null, ...peste });

describe("corectarea comenzii manuale (S30, BUG-23)", () => {
  it("formularul porneste de la valorile comenzii; fara nicio schimbare nu pleaca nimic", () => {
    const f = formularCorectie(comanda);
    expect(f).toEqual({ rezumat: "țiglă 120 mp", totalLei: "12000,00", totalCuTvaEur: "2400,00", localitateLucrarii: "Golești", adresaLucrarii: "Str. Casei nr. 1", mentiuni: "" });
    expect(corpCorectie(comanda, f)).toBeNull();
    // un numar scris altfel (punct, fara zecimale, spatii) nu e o schimbare
    expect(corpCorectie(comanda, { ...f, totalLei: " 12000 ", totalCuTvaEur: "2400.0" })).toBeNull();
  });

  it("spre server pleaca doar campurile schimbate, cu mentiunile", () => {
    const f = formularCorectie(comanda);
    expect(corpCorectie(comanda, { ...f, rezumat: "  țiglă 125 mp ", mentiuni: " greșeală de scriere " })).toEqual({ rezumat: "țiglă 125 mp", mentiuni: "greșeală de scriere" });
    expect(corpCorectie(comanda, { ...f, totalLei: "12.500,50" })).toEqual({ totalLei: "12500.50" });
    expect(corpCorectie(comanda, { ...f, totalCuTvaEur: "2500,1" })).toEqual({ totalCuTvaEur: "2500.1" });
    // punctul urmat de trei cifre e separator de mii: „12.500” = douasprezece mii cinci sute
    expect(corpCorectie(comanda, { ...f, totalLei: "12.500" })).toEqual({ totalLei: "12500" });
    expect(corpCorectie(comanda, { ...f, totalLei: "12.000" })).toBeNull();
    expect(corpCorectie(comanda, { ...f, localitateLucrarii: "Mărășești", adresaLucrarii: "" })).toEqual({ localitateLucrarii: "Mărășești", adresaLucrarii: null });
    // comanda fara adresa: campul lasat gol nu e o schimbare
    expect(corpCorectie({ ...comanda, client: { localitate: null, adresa: null } }, { ...formularCorectie({ ...comanda, client: { localitate: null, adresa: null } }) })).toBeNull();
  });

  it("ce s-a corectat: pe scurt, pentru asteriscul din rand", () => {
    expect(campuriCorectate({ ...comanda, corectat: [] })).toEqual({ rezumat: false, total: false, lucrare: false });
    expect(campuriCorectate({ ...comanda, corectat: ["totalCuTvaEur", "adresaLucrarii"] })).toEqual({ rezumat: false, total: true, lucrare: true });
    expect(textCorectat(["rezumat", "totalLei", "localitateLucrarii"])).toBe("rezumatul, totalul (lei), localitatea lucrării");
  });

  it("istoricul: pe fiecare camp valoarea initiala si fiecare schimbare, cu cine si cand, in ordinea in care s-au facut", () => {
    const istoric = [
      // serverul le da cele mai noi intai
      intrare({ camp: "rezumat", valoareInainte: "țiglă 125 mp", valoareDupa: "țiglă 125 mp + accesorii", moment: "2026-11-26T12:00:00Z", numeUtilizatorLaMoment: "Admin" }),
      intrare({ camp: "totalLei", valoareInainte: "12000.00", valoareDupa: "12500.50", moment: "2026-11-26T11:00:00Z", mentiuni: "preț greșit" }),
      intrare({ tip: "status", camp: "statusLogistic", valoareDupa: "Recepționat" }),
      intrare({ camp: "rezumat", valoareInainte: "țiglă 120 mp", valoareDupa: "țiglă 125 mp", moment: "2026-11-26T10:00:00Z" }),
    ];
    expect(istoricCorectii(istoric)).toEqual([
      {
        camp: "rezumat",
        eticheta: "Rezumatul",
        initial: "țiglă 120 mp",
        schimbari: [
          { dupa: "țiglă 125 mp", de: "Gestiune", la: "2026-11-26T10:00:00Z", mentiuni: null },
          { dupa: "țiglă 125 mp + accesorii", de: "Admin", la: "2026-11-26T12:00:00Z", mentiuni: null },
        ],
      },
      { camp: "totalLei", eticheta: "Totalul (lei)", initial: "12.000,00", schimbari: [{ dupa: "12.500,50", de: "Gestiune", la: "2026-11-26T11:00:00Z", mentiuni: "preț greșit" }] },
    ]);
    expect(istoricCorectii([intrare({ tip: "status" })])).toEqual([]);
  });
});
