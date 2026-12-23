import { describe, expect, it } from "vitest";
import { EXPLICATIE_COPIE, LAMURIRE_COPIE } from "./copieText";

// S33, pasul scurt de dupa oprirea 4 (docs/MODIFICARI-S33.md v1.6, „Decizii la planul S33” pct. 12, (3)):
// de la BUG-36 copia porneste pe cursul si pe lista de preturi de azi, deci totalul ei poate diferi de al ofertei
// copiate. Cele doua texte de la „Copiază oferta” - din meniul „⋯” si din panou - o spun; „aceleași produse și
// prețuri” nu mai apare nicaieri pe pagina ofertei.

const surse = import.meta.glob("../**/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const pagina = Object.entries(surse).find(([cale]) => cale.endsWith("/OfertaDetaliu.tsx"))?.[1] ?? "";

describe("pct. 12 (3) - „Copiază oferta”: cele două texte", () => {
  it("în meniul „⋯”: ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi", () => {
    expect(EXPLICATIE_COPIE).toBe("ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi");
  });

  it("în panou: același fel de a face prețul; pornește pe cursul și pe lista de azi, deci totalul poate diferi", () => {
    expect(LAMURIRE_COPIE).toBe(
      "Ofertă nouă, cu număr nou, aceleași produse și același fel de a face prețul (ținta, discounturile, prețurile fixe), „În lucru”, fără istoric. Pornește pe cursul și pe lista de prețuri de azi, deci totalul poate diferi de al ofertei copiate. Clientul: același sau altul (vecinul cu un acoperiș asemănător).",
    );
  });

  it("pagina ofertei le folosește pe amândouă și nu mai spune „aceleași produse și prețuri”", () => {
    expect(pagina).not.toBe("");
    expect(pagina).toContain("explicatie: EXPLICATIE_COPIE");
    expect(pagina).toContain("{LAMURIRE_COPIE}");
    for (const sursa of Object.values(surse)) expect(sursa).not.toContain("aceleași produse și prețuri");
  });
});
