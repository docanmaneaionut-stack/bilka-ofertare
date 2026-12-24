import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { StareServer } from "../api";
import { StareaServerului } from "./ServerSiCopii";
import { TEXT_FARA_COPII, catTimpText, copieEsuataText, copieReusitaText, durataText, marimeText, momentText, versiuneText } from "./serverText";

// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4, M3): pagina „Server și copii” din Zona tehnică, doar pentru Admin
// general. Rânduri: versiunea softului (commitul și data), ora serverului, de când merge, spațiul liber pe disc,
// ultima copie reușită în fiecare dintre cele trei locuri (când, cât de mare), cu semn roșu dacă e mai veche de
// 36 de ore, și ultima copie eșuată, dacă e mai nouă decât ultima reușită. Unde nu există copii automate
// (calculatorul din birou): „Pe această instalare copiile automate nu sunt pornite.”

const ACUM = new Date("2026-12-24T12:00:00+02:00");
const cuOre = (ore: number) => new Date(ACUM.getTime() - ore * 3_600_000).toISOString();

const STARE: StareServer = {
  versiune: { commit: "5c7688a", data: "2026-12-24T17:17:00+02:00" },
  oraServer: ACUM.toISOString(),
  fus: "Europe/Bucharest",
  pornitLa: cuOre(3 * 24 + 4),
  spatiu: { liberOcteti: 44_238_000_000, totalOcteti: 105_226_000_000 },
  copii: {
    locuri: [
      { loc: 1, ultimaReusita: { cand: cuOre(9), marimeOcteti: 156_123_456 }, veche: false, ultimaEsuata: null },
      { loc: 2, ultimaReusita: { cand: cuOre(60), marimeOcteti: 150_000_000 }, veche: true, ultimaEsuata: { cand: cuOre(12) } },
      { loc: 3, ultimaReusita: null, veche: false, ultimaEsuata: null },
    ],
  },
};

const rand = (eticheta: string) => screen.getByText(eticheta).closest(".server-rand") as HTMLElement;

describe("S34 M3 — textele paginii „Server și copii”", () => {
  it("mărimile, scrise românește", () => {
    expect(marimeText(0)).toBe("0 KB");
    expect(marimeText(900)).toBe("1 KB");
    expect(marimeText(512 * 1024)).toBe("512 KB");
    expect(marimeText(156_123_456)).toBe("148,9 MB");
    expect(marimeText(2_621_440)).toBe("2,5 MB");
    expect(marimeText(44_238_000_000)).toBe("41,2 GB");
    expect(marimeText(105_226_000_000)).toBe("98,0 GB");
  });

  it("duratele, scrise românește", () => {
    const minut = 60_000;
    const ora = 60 * minut;
    const zi = 24 * ora;
    expect(durataText(20_000)).toBe("sub un minut");
    expect(durataText(minut)).toBe("1 minut");
    expect(durataText(12 * minut)).toBe("12 minute");
    expect(durataText(25 * minut)).toBe("25 de minute");
    expect(durataText(ora)).toBe("1 oră");
    expect(durataText(5 * ora + 12 * minut)).toBe("5 ore și 12 minute");
    expect(durataText(21 * ora)).toBe("21 de ore");
    expect(durataText(zi + ora)).toBe("1 zi și 1 oră");
    expect(durataText(3 * zi + 4 * ora + 20 * minut)).toBe("3 zile și 4 ore");
    expect(durataText(20 * zi)).toBe("20 de zile");
    expect(durataText(101 * zi + 2 * ora)).toBe("101 zile și 2 ore");
  });

  it("momentul, în ora României — oricare ar fi fusul aparatului", () => {
    expect(momentText("2026-12-24T01:00:05.000Z")).toBe("24.12.2026, 03:00");
    expect(momentText("2026-07-15T21:30:00.000Z")).toBe("16.07.2026, 00:30");
    expect(momentText("2026-12-31T22:30:00Z")).toBe("01.01.2027, 00:30");
  });

  it("„acum cât timp”", () => {
    expect(catTimpText(cuOre(9), ACUM)).toBe("acum 9 ore");
    expect(catTimpText(cuOre(60), ACUM)).toBe("acum 2 zile și 12 ore");
    expect(catTimpText(cuOre(0.001), ACUM)).toBe("acum sub un minut");
  });

  it("versiunea: commitul și data lui; pe instalarea de lucru, „dezvoltare”", () => {
    expect(versiuneText({ commit: "5c7688a", data: "2026-12-24T17:17:00+02:00" })).toBe("5c7688a · 24.12.2026, 17:17");
    expect(versiuneText({ commit: "dezvoltare", data: null })).toBe("dezvoltare (instalare de lucru, fără versiune împachetată)");
  });

  it("rândul unei copii: când, cât de mare, acum cât timp; locul fără copie", () => {
    expect(copieReusitaText(STARE.copii!.locuri[0], ACUM)).toBe("24.12.2026, 03:00 · 148,9 MB · acum 9 ore");
    expect(copieReusitaText(STARE.copii!.locuri[2], ACUM)).toBe("Nicio copie până acum.");
    expect(copieEsuataText(STARE.copii!.locuri[1], ACUM)).toBe("Ultima copie a eșuat: 24.12.2026, 00:00 (acum 12 ore).");
    expect(copieEsuataText(STARE.copii!.locuri[0], ACUM)).toBeNull();
  });

  it("textul instalării fără copii automate", () => {
    expect(TEXT_FARA_COPII).toBe("Pe această instalare copiile automate nu sunt pornite.");
  });
});

describe("S34 M3 — rândurile paginii „Server și copii”", () => {
  it("versiunea softului, ora serverului, de când merge, spațiul liber pe disc", () => {
    render(<StareaServerului stare={STARE} />);
    expect(rand("Versiunea softului")).toHaveTextContent("5c7688a · 24.12.2026, 17:17");
    expect(rand("Ora serverului")).toHaveTextContent("24.12.2026, 12:00");
    expect(rand("Ora serverului")).toHaveTextContent("Europe/Bucharest");
    expect(rand("Merge de")).toHaveTextContent("3 zile și 4 ore");
    expect(rand("Merge de")).toHaveTextContent("din 21.12.2026, 08:00");
    expect(rand("Spațiu liber pe disc")).toHaveTextContent("41,2 GB din 98,0 GB");
  });

  it("cele trei locuri de copii, fiecare cu ultima copie reușită", () => {
    render(<StareaServerului stare={STARE} />);
    const copii = screen.getByRole("region", { name: "Copii" });
    expect(within(copii).getAllByRole("term").map((t) => t.textContent)).toEqual(["Locul 1 — pe server", "Locul 2 — calculatorul din birou", "Locul 3 — al treilea loc"]);
    expect(rand("Locul 1 — pe server")).toHaveTextContent("24.12.2026, 03:00 · 148,9 MB · acum 9 ore");
    expect(rand("Locul 2 — calculatorul din birou")).toHaveTextContent("22.12.2026, 00:00 · 143,1 MB · acum 2 zile și 12 ore");
    expect(rand("Locul 3 — al treilea loc")).toHaveTextContent("Nicio copie până acum.");
    expect(screen.queryByText(TEXT_FARA_COPII)).toBeNull();
  });

  it("semnul roșu: doar la locul cu ultima copie reușită mai veche de 36 de ore", () => {
    render(<StareaServerului stare={STARE} />);
    const semne = document.querySelectorAll(".semn-copie-veche");
    expect(semne).toHaveLength(1);
    expect(rand("Locul 2 — calculatorul din birou")).toContainElement(semne[0] as HTMLElement);
    expect(semne[0]).toHaveTextContent("● mai veche de 36 de ore");
    expect(rand("Locul 1 — pe server").querySelector(".semn-copie-veche")).toBeNull();
    expect(rand("Locul 3 — al treilea loc").querySelector(".semn-copie-veche")).toBeNull();
  });

  it("ultima copie eșuată se arată doar unde serverul o trimite (mai nouă decât ultima reușită)", () => {
    render(<StareaServerului stare={STARE} />);
    expect(rand("Locul 2 — calculatorul din birou")).toHaveTextContent("Ultima copie a eșuat: 24.12.2026, 00:00 (acum 12 ore).");
    expect(document.querySelectorAll(".copie-esuata")).toHaveLength(1);
    expect(rand("Locul 1 — pe server")).not.toHaveTextContent("eșuat");
  });

  it("instalarea fără copii automate (calculatorul din birou): propoziția, fără rândurile locurilor", () => {
    render(<StareaServerului stare={{ ...STARE, versiune: { commit: "dezvoltare", data: null }, copii: null }} />);
    const copii = screen.getByRole("region", { name: "Copii" });
    expect(copii).toHaveTextContent(TEXT_FARA_COPII);
    expect(within(copii).queryAllByRole("term")).toHaveLength(0);
    expect(document.querySelector(".semn-copie-veche")).toBeNull();
    expect(rand("Versiunea softului")).toHaveTextContent("dezvoltare (instalare de lucru, fără versiune împachetată)");
  });

  it("spațiul necunoscut nu strică pagina", () => {
    render(<StareaServerului stare={{ ...STARE, spatiu: null }} />);
    expect(rand("Spațiu liber pe disc")).toHaveTextContent("necunoscut");
  });
});
