import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComandaDetaliu } from "../api";
import { CasetaIncasari } from "../pages/comenzi/Incasari";
import { CursBnr } from "../pages/CursBnr";
import { OfertaNoua } from "../pages/OfertaNoua";
import { aziRo } from "./dataAzi";

// BUG-37 (docs/CERERI-BUG-S25.md v2.24; „Decizii la planul S33”, pct. 7): formularele care propun „azi” iau ziua dupa
// ora Romaniei, nu dupa ora universala - intre miezul noptii si ora 2 (3 vara) cele doua nu sunt aceeasi zi.
// „Notează încasare” e cel raportat; la fel au fost gasite si reparate „Data ofertei” (oferta noua), data cursului
// introdus de mana si „Valabilă de la” (lista de preturi din import).

const mocks = vi.hoisted(() => ({ cursAzi: vi.fn(), cont: vi.fn() }));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  return { ...real, apiCurs: { ...real.apiCurs, azi: mocks.cursAzi }, apiOfertare: { ...real.apiOfertare, cont: mocks.cont } };
});
vi.mock("../contextUtilizator", () => ({ useUtilizator: () => ({ id: "u1", nume: "Agent Test", rol: "AGENT", serie: "TST" }) }));

// clipa (ora universala) -> ziua asteptata (ora Romaniei)
const CEASURI: [string, string, string][] = [
  ["iarna, 00:30 ora României", "2026-12-22T22:30:00Z", "2026-12-23"],
  ["iarna, 01:59 ora României", "2026-12-22T23:59:00Z", "2026-12-23"],
  ["vara, 00:30 ora României", "2026-07-09T21:30:00Z", "2026-07-10"],
  ["vara, 02:59 ora României", "2026-07-09T23:59:00Z", "2026-07-10"],
  ["iarna, 12:00 ora României", "2026-12-23T10:00:00Z", "2026-12-23"],
  ["vara, 12:00 ora României", "2026-07-10T09:00:00Z", "2026-07-10"],
  ["iarna, 23:30 ora României", "2026-12-23T21:30:00Z", "2026-12-23"],
  ["noaptea de Anul Nou, 00:10 ora României", "2026-12-31T22:10:00Z", "2027-01-01"],
];

const comanda = () =>
  ({
    id: "c1",
    totalLei: "12400.00",
    pretAjustat: null,
    metodaPlata: "numerar",
    metodePlata: ["numerar", "card"],
    incasare: { status: "NEINCASAT", eticheta: "neîncasat", incasatLei: "0.00", restLei: "12400.00", propuseLei: "0.00", propuse: 0, confirmate: 0 },
    incasari: [],
    drepturi: { bani: true, metodaPlata: true },
  }) as unknown as ComandaDetaliu;
const campData = (c: HTMLElement) => c.querySelector<HTMLInputElement>('input[type="date"]');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  mocks.cursAzi.mockResolvedValue({ azi: null, ultimele: [], ultimaIncercare: null });
  mocks.cont.mockResolvedValue({ firma: { denumire: "Firma Test" } });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("BUG-37 - „azi” după ora României", () => {
  it.each(CEASURI)("ziua de azi — %s", (_nume, clipa, zi) => {
    expect(aziRo(new Date(clipa))).toBe(zi);
    vi.setSystemTime(new Date(clipa));
    expect(aziRo()).toBe(zi);
  });

  it.each(CEASURI)("„Notează încasare” propune ziua de azi — %s", (_nume, clipa, zi) => {
    vi.setSystemTime(new Date(clipa));
    const { container } = render(<CasetaIncasari c={comanda()} ocupat={false} ruleaza={async (f) => void (await f())} />);
    // S37 (M25): formularul se deschide din buton
    fireEvent.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
    expect(campData(container)?.value).toBe(zi);
  });

  it.each(CEASURI.slice(0, 5))("„Ofertă nouă” propune ca dată a ofertei ziua de azi — %s", async (_nume, clipa, zi) => {
    vi.setSystemTime(new Date(clipa));
    const { container } = render(
      <MemoryRouter>
        <OfertaNoua />
      </MemoryRouter>,
    );
    expect(campData(container)?.value).toBe(zi);
    await waitFor(() => expect(mocks.cursAzi).toHaveBeenCalled());
  });

  it.each(CEASURI.slice(0, 5))("cursul introdus de mână propune ziua de azi — %s", async (_nume, clipa, zi) => {
    vi.setSystemTime(new Date(clipa));
    const { container } = render(<CursBnr />);
    expect(campData(container)?.value).toBe(zi);
    await waitFor(() => expect(mocks.cursAzi).toHaveBeenCalled());
  });

  // paza: niciun ecran nu mai ia „azi” taind clipa de acum dupa ora universala (asa era si „Valabilă de la” din import)
  it("niciun ecran nu mai propune „azi” din ora universală (new Date().toISOString().slice(0, 10))", () => {
    const surse = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
    const fisiere = Object.keys(surse).filter((f) => !/\.test\./.test(f));
    expect(fisiere.length).toBeGreaterThan(50);
    expect(fisiere.filter((f) => /new Date\(\)\s*\.toISOString\(\)\s*\.slice\(0,\s*10\)/.test(surse[f]))).toEqual([]);
  });
});
