import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Comenzi } from "../pages/Comenzi";
import { Oferte } from "../pages/Oferte";
import { Vanzari } from "../pages/Vanzari";
import { perioadaRo } from "./dataAzi";

// BUG-38 (docs/CERERI-BUG-S25.md v2.25; „Decizii la planul S33”, pct. 8): filtrele de perioada gata facute din
// Oferte, Comenzi si Vânzări isi iau capetele dupa ora Romaniei - „Luna aceasta” = de la 1 ale lunii pana azi,
// „Anul acesta” = de la 1 ianuarie pana azi, la orice ora. Pana acum „Luna aceasta” pornea de la ultima zi a lunii
// trecute (30.11 in loc de 01.12), iar intre miezul noptii si ora 2 (3 vara) „până la” era ziua de ieri.
// Regula datei sta intr-un singur loc (lib/dataAzi.ts - cel de la BUG-37).

const mocks = vi.hoisted(() => ({ oferte: vi.fn(), comenzi: vi.fn(), vanzari: vi.fn() }));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  const nimic = () => Promise.reject(new Error("fără date în test"));
  return {
    ...real,
    apiOferte: { ...real.apiOferte, lista: mocks.oferte },
    apiComenzi: { ...real.apiComenzi, lista: mocks.comenzi, conturi: nimic, firme: nimic },
    apiVanzari: { ...real.apiVanzari, lista: mocks.vanzari },
    apiUtilizatori: { ...real.apiUtilizatori, lista: nimic },
    apiFirme: { ...real.apiFirme, lista: nimic },
  };
});
vi.mock("../contextUtilizator", () => ({ useUtilizator: () => ({ id: "u1", nume: "Agent Test", rol: "AGENT", serie: "TST" }) }));

type Capete = { deLa: string; panaLa: string };
// clipa (ora universala) -> capetele asteptate (ora Romaniei)
const CEASURI: [string, string, Capete, Capete][] = [
  ["1 ale lunii, 00:30 ora României (iarna)", "2026-11-30T22:30:00Z", { deLa: "2026-12-01", panaLa: "2026-12-01" }, { deLa: "2026-01-01", panaLa: "2026-12-01" }],
  ["1 ale lunii, 00:30 ora României (vara)", "2026-06-30T21:30:00Z", { deLa: "2026-07-01", panaLa: "2026-07-01" }, { deLa: "2026-01-01", panaLa: "2026-07-01" }],
  ["ultima zi a lunii, 23:30 ora României (iarna)", "2026-12-31T21:30:00Z", { deLa: "2026-12-01", panaLa: "2026-12-31" }, { deLa: "2026-01-01", panaLa: "2026-12-31" }],
  ["ultima zi a lunii, 23:30 ora României (vara)", "2026-07-31T20:30:00Z", { deLa: "2026-07-01", panaLa: "2026-07-31" }, { deLa: "2026-01-01", panaLa: "2026-07-31" }],
  ["1 ianuarie, 00:30 ora României", "2026-12-31T22:30:00Z", { deLa: "2027-01-01", panaLa: "2027-01-01" }, { deLa: "2027-01-01", panaLa: "2027-01-01" }],
  ["o zi obișnuită, la prânz", "2026-12-23T10:00:00Z", { deLa: "2026-12-01", panaLa: "2026-12-23" }, { deLa: "2026-01-01", panaLa: "2026-12-23" }],
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  for (const m of Object.values(mocks)) m.mockReset().mockRejectedValue(new Error("fără date în test"));
});
afterEach(() => {
  vi.useRealTimers();
});

const alege = async (acum: string, valoare: string) => {
  const filtru = screen.getByDisplayValue(acum);
  await userEvent.selectOptions(filtru, valoare);
};
const ultimaCerere = (m: typeof mocks.oferte) => m.mock.calls[m.mock.calls.length - 1][0] as Record<string, unknown>;

describe("BUG-38 - capetele perioadelor gata făcute, după ora României", () => {
  it.each(CEASURI)("regula: „Luna aceasta” și „Anul acesta” — %s", (_nume, clipa, luna, an) => {
    expect(perioadaRo("luna", new Date(clipa))).toEqual(luna);
    expect(perioadaRo("an", new Date(clipa))).toEqual(an);
    vi.setSystemTime(new Date(clipa));
    expect(perioadaRo("luna")).toEqual(luna);
    expect(perioadaRo("an")).toEqual(an);
  });

  it.each(CEASURI)("Oferte: filtrele cer lista cu capetele bune — %s", async (_nume, clipa, luna, an) => {
    vi.setSystemTime(new Date(clipa));
    render(
      <MemoryRouter>
        <Oferte />
      </MemoryRouter>,
    );
    await alege("Ultimele 90 de zile", "luna");
    await waitFor(() => expect(ultimaCerere(mocks.oferte)).toMatchObject(luna));
    await alege("Luna aceasta", "an");
    await waitFor(() => expect(ultimaCerere(mocks.oferte)).toMatchObject(an));
  });

  it.each(CEASURI)("Comenzi: filtrele cer lista cu capetele bune — %s", async (_nume, clipa, luna, an) => {
    vi.setSystemTime(new Date(clipa));
    render(
      <MemoryRouter>
        <Comenzi />
      </MemoryRouter>,
    );
    await alege("Ultimele 90 de zile", "luna");
    await waitFor(() => expect(ultimaCerere(mocks.comenzi)).toMatchObject(luna));
    await alege("Luna aceasta", "an");
    await waitFor(() => expect(ultimaCerere(mocks.comenzi)).toMatchObject(an));
  });

  it.each(CEASURI)("Vânzări: „Anul acesta” cere capetele bune; „Luna aceasta” o hotărăște serverul (tot după ora României) — %s", async (_nume, clipa, _luna, an) => {
    vi.setSystemTime(new Date(clipa));
    render(
      <MemoryRouter>
        <Vanzari />
      </MemoryRouter>,
    );
    // la deschidere: „Luna aceasta”, fara capete trimise - luna o pune serverul (com/vanzari.ts, dataLocala)
    await waitFor(() => expect(mocks.vanzari).toHaveBeenCalled());
    expect(ultimaCerere(mocks.vanzari).deLa).toBeUndefined();
    expect(ultimaCerere(mocks.vanzari).panaLa).toBeUndefined();
    await alege("Luna aceasta", "an");
    await waitFor(() => expect(ultimaCerere(mocks.vanzari)).toMatchObject(an));
  });

  // paza: nicio pagina nu-si mai taie singura data din ora universala
  it("nicio pagină nu mai ia o dată tăind clipa după ora universală (toISOString().slice(0, 10))", () => {
    const surse = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
    const fisiere = Object.keys(surse).filter((f) => !/\.test\./.test(f));
    expect(fisiere.length).toBeGreaterThan(50);
    expect(fisiere.filter((f) => /toISOString\(\)\s*\.slice\(0,\s*10\)/.test(surse[f]))).toEqual([]);
  });
});
