import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, Link, RouterProvider, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PazaPlecarii } from "./pazaPlecarii";

// S30 (BUG-29a, docs/CERERI-BUG-S25.md): plecarea din pagina ofertei cu ceva nesalvat e prinsa de ACEEASI
// avertizare pe orice drum - legatura din aplicatie, butonul paginii si „Înapoi” (butonul browserului, butonul
// sau gestul de pe telefon). „Rămân” lasa pagina exact cum era; „Plec” duce la pagina ceruta; fara nimic
// nesalvat, plecarea merge direct. Schimbarea filei (aceeasi pagina) nu intreaba.

const MOTIV = "Oferta NU e salvată: un rând din fila Produse trebuie corectat.";

function Lista() {
  return (
    <div>
      <h1>Lista de oferte</h1>
      <Link to="/oferte/o1">deschide oferta</Link>
    </div>
  );
}

function Oferta() {
  const [nesalvat, setNesalvat] = useState(false);
  const [text, setText] = useState("");
  const navigate = useNavigate();
  return (
    <div>
      <h1>Pagina ofertei</h1>
      <input aria-label="lungime" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" onClick={() => setNesalvat(true)}>
        strică salvarea
      </button>
      <button type="button" onClick={() => setNesalvat(false)}>
        salvează
      </button>
      <Link to="/oferte/afla-pret">Află preț</Link>
      <button type="button" onClick={() => navigate("/oferte")}>
        ← Oferte
      </button>
      <button type="button" onClick={() => navigate("/oferte/o1#preturi", { replace: true })}>
        altă filă
      </button>
      <PazaPlecarii motiv={nesalvat ? MOTIV : null} />
    </div>
  );
}

function pornire() {
  const router = createMemoryRouter(
    [
      { path: "/oferte", element: <Lista /> },
      { path: "/oferte/afla-pret", element: <h1>Află preț — pagina</h1> },
      { path: "/oferte/:id", element: <Oferta /> },
    ],
    { initialEntries: ["/oferte", "/oferte/o1"], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const inapoi = (router: ReturnType<typeof pornire>) => act(async () => void (await router.navigate(-1)));
const clic = (nume: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name: nume })));

describe("paza la plecarea din pagina ofertei (S30, BUG-29a)", () => {
  it("fara nimic nesalvat, „Înapoi” merge direct la pagina de dinainte", async () => {
    const router = pornire();
    expect(screen.getByRole("heading", { name: "Pagina ofertei" })).toBeTruthy();
    await inapoi(router);
    expect(screen.getByRole("heading", { name: "Lista de oferte" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("salvare refuzata + „Înapoi” → avertizarea; „Rămân” lasa pagina exact cum era", async () => {
    const router = pornire();
    fireEvent.change(screen.getByLabelText("lungime"), { target: { value: "5," } });
    await clic("strică salvarea");
    await inapoi(router);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain(MOTIV);
    expect(screen.getByRole("heading", { name: "Pagina ofertei" })).toBeTruthy();
    await clic("Rămân");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Pagina ofertei" })).toBeTruthy();
    // ce era scris a ramas pe ecran, iar adresa e tot a ofertei
    expect((screen.getByLabelText("lungime") as HTMLInputElement).value).toBe("5,");
    expect(router.state.location.pathname).toBe("/oferte/o1");
    // paza ramane armata: al doilea „Înapoi” intreaba din nou
    await inapoi(router);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("salvare refuzata + „Înapoi” → „Plec” duce la pagina de dinainte", async () => {
    const router = pornire();
    await clic("strică salvarea");
    await inapoi(router);
    await clic("Plec");
    expect(screen.getByRole("heading", { name: "Lista de oferte" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/oferte");
  });

  it("legaturile si butoanele paginii trec prin aceeasi avertizare", async () => {
    const router = pornire();
    await clic("strică salvarea");
    await act(async () => void fireEvent.click(screen.getByRole("link", { name: "Află preț" })));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/oferte/o1");
    await clic("Rămân");
    await clic("← Oferte");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await clic("Plec");
    expect(screen.getByRole("heading", { name: "Lista de oferte" })).toBeTruthy();
  });

  it("schimbarea filei (aceeasi pagina) nu intreaba; dupa salvare, plecarea merge direct", async () => {
    const router = pornire();
    await clic("strică salvarea");
    await clic("altă filă");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(router.state.location.hash).toBe("#preturi");
    await clic("salvează");
    await clic("← Oferte");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Lista de oferte" })).toBeTruthy();
  });
});
