import { describe, expect, it } from "vitest";
import type { DocumentOferta } from "../../api";
import { cerereRegenerare, formularePeNecesarulVechi } from "./formulareVechi";

// S30 (BUG-28, docs/CERERI-BUG-S25.md; „Decizii la planul S30” punctul 2): formularele Bilka generate inainte de
// o modificare a produselor raman in lista, marcate „generat pe necesarul vechi”. Ecranul cere regenerarea cand
// NICIUN formular din lista nu mai e la zi; la „Comandat”, daca formularele din lista sunt pe necesarul vechi,
// pagina intreaba intai. Marcajul schimbarii livrarii (M7) ramane separat. PDF-urile nu au niciun marcaj.

const doc = (peste: Partial<DocumentOferta>): DocumentOferta => ({ id: "d", tip: "FORMULAR_BILKA", eticheta: "Formular Bilka", versiune: 1, nume: "X-0001-F1.xlsm", marime: 1, pagini: null, generatLa: "2026-11-26T10:00:00Z", generatDe: null, transmisLa: null, canal: null, formularNr: 1, avertizari: null, inainteDeSchimbareaLivrarii: false, peNecesarulVechi: false, ...peste }) as DocumentOferta;
const pdf = doc({ tip: "OFERTA", eticheta: "Ofertă", formularNr: null });

describe("formularele Bilka pe necesarul vechi (S30, BUG-28)", () => {
  it("fara formulare sau cu formulare la zi: nimic de regenerat, nicio intrebare la „Comandat”", () => {
    expect(cerereRegenerare([])).toBeNull();
    expect(cerereRegenerare([pdf])).toBeNull();
    expect(cerereRegenerare([doc({}), pdf])).toBeNull();
    expect(formularePeNecesarulVechi([])).toBe(false);
    expect(formularePeNecesarulVechi([doc({}), pdf])).toBe(false);
  });

  it("toate formularele pe necesarul vechi: ecranul cere regenerarea si spune de ce; „Comandat” intreaba", () => {
    const lista = [doc({ id: "a", peNecesarulVechi: true }), doc({ id: "b", formularNr: 2, peNecesarulVechi: true }), pdf];
    expect(cerereRegenerare(lista)).toContain("Produsele ofertei s-au schimbat după generarea formularelor");
    expect(cerereRegenerare(lista)).toContain("regenerează-le");
    expect(formularePeNecesarulVechi(lista)).toBe(true);
  });

  it("dupa regenerare (cel putin un formular la zi): fara cerere si fara intrebare; cele vechi raman doar marcate", () => {
    const lista = [doc({ id: "a", peNecesarulVechi: true }), doc({ id: "nou" })];
    expect(cerereRegenerare(lista)).toBeNull();
    expect(formularePeNecesarulVechi(lista)).toBe(false);
  });

  it("schimbarea livrarii (M7) ramane separata: cere regenerarea cu textul ei si nu porneste intrebarea despre necesar", () => {
    const lista = [doc({ inainteDeSchimbareaLivrarii: true })];
    expect(cerereRegenerare(lista)).toContain("Livrarea de la Bilka s-a schimbat după generarea formularelor");
    expect(formularePeNecesarulVechi(lista)).toBe(false);
    // amandoua motivele, pe formulare diferite sau pe acelasi: textul le spune pe amandoua
    const ambele = cerereRegenerare([doc({ id: "a", peNecesarulVechi: true }), doc({ id: "b", inainteDeSchimbareaLivrarii: true })]);
    expect(ambele).toContain("Produsele ofertei și livrarea de la Bilka s-au schimbat");
  });

  it("formularele dinainte de S30 (fara amprenta) vin nemarcate: nu cer nimic", () => {
    const vechi = { ...doc({}), peNecesarulVechi: undefined } as unknown as DocumentOferta;
    expect(cerereRegenerare([vechi])).toBeNull();
    expect(formularePeNecesarulVechi([vechi])).toBe(false);
  });
});
