import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, Link, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiCurs, apiOfertare, apiOferte, EroareCerere } from "../api";
import { UtilizatorContext } from "../contextUtilizator";
import { OfertaNoua } from "./OfertaNoua";

// Punctul 61.1 (docs/FISA-SERVER.md v1.16): „Ofertă nouă” întreabă înainte să se piardă ce e scris - la reîncărcare și
// la plecarea din pagină, cu aceeași pază ca pagina ofertei. Întreabă doar dacă omul a scris ceva; după o salvare
// reușită nu întreabă; după una refuzată rămâne în pagină, cu ce era scris.

function pornire() {
  const router = createMemoryRouter(
    [
      { path: "/oferte", element: <h1>Lista de oferte</h1> },
      { path: "/oferte/noua", element: <><Link to="/comenzi">Comenzi</Link><OfertaNoua /></> },
      { path: "/oferte/:id", element: <h1>Pagina ofertei</h1> },
      { path: "/comenzi", element: <h1>Tabelul de comenzi</h1> },
    ],
    { initialEntries: ["/oferte", "/oferte/noua"], initialIndex: 1 },
  );
  render(
    <UtilizatorContext.Provider value={{ id: "u1", nume: "Agent Probă", email: "agent@exemplu.local", rol: "AGENT", firmaId: "f1" }}>
      <RouterProvider router={router} />
    </UtilizatorContext.Provider>,
  );
  return router;
}
const linisteste = () => act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
const camp = (nume: RegExp) => screen.getByLabelText(nume) as HTMLInputElement;
const scrie = (nume: RegExp, value: string) => fireEvent.change(camp(nume), { target: { value } });
const clic = (nume: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name: nume })));
const titlu = (nume: string) => screen.queryByRole("heading", { name: nume });
// reîncărcarea sau închiderea: browserul întreabă doar dacă pagina oprește evenimentul
const reincarcareaIntreaba = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
const trimite = async () => {
  await act(async () => void fireEvent.submit(document.querySelector("form") as HTMLFormElement));
  await linisteste();
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiOfertare, "cont").mockResolvedValue({ firma: { denumire: "Firma Probă" } } as never);
  vi.spyOn(apiCurs, "azi").mockResolvedValue({ azi: { cursBnr: "5.0000", cursAchizitie: "5.0500", dataCurs: "2026-12-24", avertizareCurs: null } } as never);
});

describe("61.1 — „Ofertă nouă” întreabă înainte să se piardă ce e scris", () => {
  it("formular gol: nu întreabă, deși data, firma și agentul sunt puse de soft", async () => {
    pornire();
    await linisteste();
    expect(camp(/^Firma/).value).toBe("Firma Probă");
    expect(camp(/^Data ofertei/).value).not.toBe("");
    expect(reincarcareaIntreaba()).toBe(false);
    await clic("Renunță");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(titlu("Lista de oferte")).not.toBeNull();
  });

  it.each([
    ["numele clientului", /^Nume/, "Client Probă"],
    ["observațiile", /^Observații/, "sună după 17"],
    ["sursa clientului", /^Sursa clientului/, "recomandare"],
    ["data schimbată de om", /^Data ofertei/, "2026-01-15"],
  ])("ceva scris (%s): întreabă la reîncărcare și la plecare; „Rămân” păstrează tot, „Plec” pleacă", async (_ce, eticheta, valoare) => {
    const router = pornire();
    await linisteste();
    scrie(eticheta, valoare);
    expect(reincarcareaIntreaba()).toBe(true);
    // butonul paginii, legătura din meniu și „Înapoi”: aceeași întrebare
    for (const pleaca of [() => clic("Renunță"), () => act(async () => void fireEvent.click(screen.getByRole("link", { name: "Comenzi" }))), () => act(async () => void (await router.navigate(-1)))]) {
      await pleaca();
      expect(screen.getByRole("dialog").textContent).toContain("nu e salvată");
      await clic("Rămân");
      expect(router.state.location.pathname).toBe("/oferte/noua");
      expect(camp(eticheta).value).toBe(valoare);
    }
    await clic("Renunță");
    await clic("Plec");
    expect(titlu("Lista de oferte")).not.toBeNull();
  });

  it("ce a scris, șters la loc: nu mai întreabă", async () => {
    pornire();
    await linisteste();
    scrie(/^Nume/, "Cl");
    scrie(/^Nume/, "");
    expect(reincarcareaIntreaba()).toBe(false);
  });

  it("salvare reușită: ajunge la ofertă, fără nicio întrebare", async () => {
    const creeaza = vi.spyOn(apiOferte, "creeaza").mockResolvedValue({ oferta: { id: "o1" } } as never);
    const router = pornire();
    await linisteste();
    scrie(/^Nume/, "Client Probă");
    scrie(/^Adresa lucrării/, "Str. Probei 1");
    await trimite();
    expect(creeaza).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(titlu("Pagina ofertei")).not.toBeNull();
    expect(router.state.location.pathname).toBe("/oferte/o1");
    expect(reincarcareaIntreaba()).toBe(false);
  });

  it("salvare refuzată: rămâne în pagină, cu ce era scris și cu motivul, iar plecarea întreabă", async () => {
    vi.spyOn(apiOferte, "creeaza").mockRejectedValue(new EroareCerere("Seria nu e pusă", 409));
    const router = pornire();
    await linisteste();
    scrie(/^Nume/, "Client Probă");
    await trimite();
    expect(router.state.location.pathname).toBe("/oferte/noua");
    expect(screen.getByText(/Seria nu e pusă/)).toBeTruthy();
    expect(camp(/^Nume/).value).toBe("Client Probă");
    expect(reincarcareaIntreaba()).toBe(true);
    await clic("Renunță");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
