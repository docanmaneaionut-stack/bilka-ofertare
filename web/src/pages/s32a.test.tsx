import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocFisa } from "../api";
import { incasareFisa } from "./comenzi/plata";
import { TabelReferinta } from "./TabelReferinta";

// S32, oprirea 1 (docs/MODIFICARI-S32.md v1.3, M22; „Decizii la planul S32” pct. 5):
// - in Zona tehnica -> Referinte, lista de optiuni are coloana „Se încasează la livrare” (da / nu / necompletat),
//   doar pe randurile „metoda_plata”; la celelalte liste celula e goala si nu se poate completa;
// - fisa soferului citeste ce hotaraste serverul din bifa: da -> „De încasat … · metoda”, mare; nu -> „Rest … —
//   nu se încasează la livrare”; softul nu stie (bifa necompletata, metoda care nu mai e in lista) -> „De
//   încasat”, mare, doar suma - ca pana la S31.

const mocks = vi.hoisted(() => ({ lista: vi.fn(), actualizeaza: vi.fn(), creeaza: vi.fn() }));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  return { ...real, apiReferinte: { ...real.apiReferinte, lista: mocks.lista, actualizeaza: mocks.actualizeaza, creeaza: mocks.creeaza } };
});

const COLOANA = "Se încasează la livrare";
const RANDURI = [
  { id: "m1", lista: "metoda_plata", valoare: "numerar", ordine: 1, activ: true, incasatLaLivrare: true },
  { id: "m2", lista: "metoda_plata", valoare: "card", ordine: 2, activ: true, incasatLaLivrare: false },
  { id: "m3", lista: "metoda_plata", valoare: "bilet la ordin", ordine: 4, activ: true, incasatLaLivrare: null },
  { id: "s1", lista: "sursa_client", valoare: "online", ordine: 1, activ: true, incasatLaLivrare: null },
];

function deschide() {
  render(
    <MemoryRouter initialEntries={["/r/optiuni-liste"]}>
      <Routes>
        <Route path="/r/:cheie" element={<TabelReferinta />} />
      </Routes>
    </MemoryRouter>,
  );
}
// randul din tabel care are aceasta valoare in coloana „Valoare”
const randul = async (valoare: string) => (await screen.findByDisplayValue(valoare)).closest("tr")!;
const bifa = (rand: HTMLElement) => within(rand).queryByLabelText(COLOANA) as HTMLSelectElement | null;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lista.mockResolvedValue({ randuri: RANDURI });
  mocks.actualizeaza.mockResolvedValue({ rand: {} });
  mocks.creeaza.mockResolvedValue({ rand: {} });
});

describe("M22 - Referințe: „Se încasează la livrare” pe metodele de plată", () => {
  it("coloana apare, cu cele trei stari, pe randurile „metoda_plata”; valorile sunt cele din baza", async () => {
    deschide();
    expect(await screen.findByRole("columnheader", { name: COLOANA })).toBeInTheDocument();
    const numerar = bifa(await randul("numerar"))!;
    expect([...numerar.options].map((o) => o.textContent)).toEqual(["necompletat", "da", "nu"]);
    expect(numerar.selectedOptions[0].textContent).toBe("da");
    expect(bifa(await randul("card"))!.selectedOptions[0].textContent).toBe("nu");
    expect(bifa(await randul("bilet la ordin"))!.selectedOptions[0].textContent).toBe("necompletat");
  });

  it("la celelalte liste celula e goala: nimic de completat", async () => {
    deschide();
    const sursa = await randul("online");
    expect(bifa(sursa)).toBeNull();
    // restul randului se lucreaza ca pana acum
    expect(within(sursa).getByLabelText("Valoare")).toHaveValue("online");
  });

  it("schimbarea se salveaza ca da / nu / necompletat; „Salvează” se aprinde doar pe randul schimbat", async () => {
    const user = userEvent.setup();
    deschide();
    const rand = await randul("bilet la ordin");
    expect(within(rand).getByRole("button", { name: "Salvează" })).toBeDisabled();
    await user.selectOptions(bifa(rand)!, "da");
    await user.click(within(rand).getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(mocks.actualizeaza).toHaveBeenCalledTimes(1));
    expect(mocks.actualizeaza).toHaveBeenCalledWith("optiuni-liste", "m3", { lista: "metoda_plata", valoare: "bilet la ordin", ordine: 4, activ: true, incasatLaLivrare: true });

    const card = await randul("card");
    await user.selectOptions(bifa(card)!, "necompletat");
    await user.click(within(card).getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(mocks.actualizeaza).toHaveBeenCalledTimes(2));
    expect(mocks.actualizeaza.mock.calls[1][2]).toMatchObject({ valoare: "card", incasatLaLivrare: null });

    const numerar = await randul("numerar");
    await user.selectOptions(bifa(numerar)!, "nu");
    await user.click(within(numerar).getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(mocks.actualizeaza).toHaveBeenCalledTimes(3));
    expect(mocks.actualizeaza.mock.calls[2][2]).toMatchObject({ valoare: "numerar", incasatLaLivrare: false });
  });

  it("un rand din alta lista se salveaza fara bifa (necompletat)", async () => {
    const user = userEvent.setup();
    deschide();
    const sursa = await randul("online");
    await user.clear(within(sursa).getByLabelText("Ordine"));
    await user.type(within(sursa).getByLabelText("Ordine"), "7");
    await user.click(within(sursa).getByRole("button", { name: "Salvează" }));
    await waitFor(() => expect(mocks.actualizeaza).toHaveBeenCalledTimes(1));
    expect(mocks.actualizeaza).toHaveBeenCalledWith("optiuni-liste", "s1", { lista: "sursa_client", valoare: "online", ordine: 7, activ: true, incasatLaLivrare: null });
  });

  it("pe randul nou, bifa apare doar cand lista aleasa e „metoda_plata”", async () => {
    const user = userEvent.setup();
    deschide();
    await randul("numerar");
    const nou = screen.getByRole("button", { name: "Adaugă" }).closest("tr")!;
    expect(bifa(nou)).toBeNull();
    await user.selectOptions(within(nou).getByLabelText("Lista"), "metoda_plata");
    expect(bifa(nou)).not.toBeNull();
    await user.type(within(nou).getByLabelText("Valoare"), "CEC");
    await user.selectOptions(bifa(nou)!, "da");
    await user.click(within(nou).getByRole("button", { name: "Adaugă" }));
    await waitFor(() => expect(mocks.creeaza).toHaveBeenCalledTimes(1));
    expect(mocks.creeaza.mock.calls[0][1]).toMatchObject({ lista: "metoda_plata", valoare: "CEC", incasatLaLivrare: true });
  });

  it("refuzul serverului la redenumirea unei metode folosite se vede pe rand", async () => {
    const user = userEvent.setup();
    mocks.actualizeaza.mockRejectedValueOnce(new Error("Metoda e folosită pe 14 comenzi: dezactiveaz-o și adaugă alta."));
    deschide();
    const rand = await randul("numerar");
    const valoare = within(rand).getByLabelText("Valoare");
    await user.clear(valoare);
    await user.type(valoare, "cash");
    await user.click(within(rand).getByRole("button", { name: "Salvează" }));
    expect(await screen.findByText("Metoda e folosită pe 14 comenzi: dezactiveaz-o și adaugă alta.")).toBeInTheDocument();
  });

  it("textul de ajutor spune regula: fisa soferului citeste bifa, iar o metoda folosita nu se redenumeste", async () => {
    deschide();
    await randul("numerar");
    expect(screen.getByText(/„Se încasează la livrare”/)).toBeInTheDocument();
    expect(screen.getByText(/nu se redenumește/)).toBeInTheDocument();
  });
});

describe("M22 - fișa șoferului: cele trei cazuri pornesc de la ce hotaraste serverul din bifa", () => {
  const b = (extra: Partial<BlocFisa>) => ({ restLei: "12400.00", metodaPlata: null, seIncaseazaLaLivrare: null, ...extra }) as BlocFisa;

  it("da: o metoda noua care se preda soferului apare „De încasat”, mare, cu numele ei", () => {
    expect(incasareFisa(b({ metodaPlata: "bilet la ordin", seIncaseazaLaLivrare: true }))).toEqual({ eticheta: "De încasat", suma: "12.400,00 lei", dupa: " · bilet la ordin", mare: true });
  });

  it("nu: „Rest … — nu se încasează la livrare”, chiar daca metoda se numeste „numerar”", () => {
    expect(incasareFisa(b({ metodaPlata: "numerar", seIncaseazaLaLivrare: false }))).toEqual({ eticheta: "Rest", suma: "12.400,00 lei", dupa: " · numerar — nu se încasează la livrare", mare: false });
  });

  // „Decizii la planul S32” pct. 9: unde softul nu stie, dar comanda are o metoda, fisa scrie si numele ei
  it("softul nu stie (bifa necompletata, metoda care nu mai e in lista): „De încasat”, mare, cu numele metodei", () => {
    expect(incasareFisa(b({ metodaPlata: "CEC", seIncaseazaLaLivrare: null }))).toEqual({ eticheta: "De încasat", suma: "12.400,00 lei", dupa: " · CEC", mare: true });
  });

  it("comanda fara metoda: doar suma; comanda incasata integral: „De încasat: 0,00 lei”, oricare ar fi metoda", () => {
    expect(incasareFisa(b({ metodaPlata: null, seIncaseazaLaLivrare: null }))).toEqual({ eticheta: "De încasat", suma: "12.400,00 lei", dupa: "", mare: true });
    expect(incasareFisa(b({ restLei: "0.00", metodaPlata: "CEC", seIncaseazaLaLivrare: null }))).toEqual({ eticheta: "De încasat", suma: "0,00 lei", dupa: "", mare: true });
  });
});
