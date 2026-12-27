import { describe, expect, it } from "vitest";
import { locMeniu, MARGINE } from "./locInEcran";

// Punctul 62.2 (docs/FISA-SERVER.md v1.18): pe telefon, meniul deschis de un buton se vede intreg - 8 px pana la margini,
// nu mai lat decat ecranul, in sus cand jos nu incape, derulabil cand nu incape nicaieri.
const ECRAN = { latime: 430, inaltime: 932 };
const buton = (left: number, top: number) => ({ left, right: left + 32, top, bottom: top + 24 });
const inEcran = (l: ReturnType<typeof locMeniu>, e = ECRAN) => {
  expect(l.stanga).toBeGreaterThanOrEqual(MARGINE);
  expect(l.stanga + l.latime).toBeLessThanOrEqual(e.latime - MARGINE);
  expect(l.varf).toBeGreaterThanOrEqual(MARGINE);
  expect(l.varf + l.inaltime).toBeLessThanOrEqual(e.inaltime - MARGINE);
};

describe("62.2 — locul meniului pe telefon", () => {
  it("butonul din stânga (captura lui Ionuț, lista de oferte): meniul nu mai iese prin stânga", () => {
    const l = locMeniu(buton(150, 400), { latime: 300, inaltime: 290 }, ECRAN);
    inEcran(l);
    expect(l).toEqual({ stanga: 8, latime: 300, inaltime: 290, varf: 426 });
  });
  it("butonul din dreapta: ca pe calculator, sub el, aliniat la marginea lui din dreapta", () => {
    const l = locMeniu(buton(380, 100), { latime: 300, inaltime: 290 }, ECRAN);
    inEcran(l);
    expect(l).toEqual({ stanga: 112, latime: 300, inaltime: 290, varf: 126 });
  });
  it("pe ultimul rând se deschide în sus, întreg", () => {
    const l = locMeniu(buton(150, 880), { latime: 300, inaltime: 290 }, ECRAN);
    inEcran(l);
    expect(l.inaltime).toBe(290);
    expect(l.varf + l.inaltime).toBe(878);
  });
  it("un meniu mai înalt decât locul liber: în partea cu mai mult loc, derulabil", () => {
    for (const sus of [100, 460, 800]) {
      const l = locMeniu(buton(150, sus), { latime: 300, inaltime: 1200 }, ECRAN);
      inEcran(l);
      expect(l.inaltime).toBeGreaterThan(400);
    }
  });
  it("un meniu mai lat decât ecranul se îngustează", () => {
    const e = { latime: 360, inaltime: 740 };
    const l = locMeniu(buton(20, 300), { latime: 520, inaltime: 200 }, e);
    inEcran(l, e);
    expect(l.latime).toBe(344);
  });
});
