import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfertaDetaliu } from "../api";
import { ButonCiorna, CiorneleMele, DateGeneraleCiorna, StergeCiorna } from "./oferta/Ciorna";
import { LAMURIRE_CIORNA, candInceputa, intrebareStergere } from "./oferta/ciornaText";
import { numeFilei, rezumatFile, FILE } from "./oferta/file";

// S32, oprirea 2 (docs/MODIFICARI-S32.md v1.4, M15 - ciorna, partea 1; „Decizii la planul S32” pct. 3, 4, 7):
// - langa „+ Ofertă nouă”, butonul „Ciornă” deschide direct pagina cu produse si preturi;
// - „Ciornele mele (n)”: pe rand - „Pentru cine e” (primul), cand a fost inceputa, ce contine, totalul,
//   „Deschide” si cosul; fara ciorne, lista nu apare; cosul intreaba („Da, șterge / Nu”);
// - pagina ciornei: fila a treia se numeste „Prețuri”, fila Date generale spune „clientul, la trecere”,
//   are lamurirea si campul „Pentru cine e”; „Șterge ciorna” intreaba doar cand ciorna are ceva in ea.

const mocks = vi.hoisted(() => ({
  deschide: vi.fn(),
  lista: vi.fn(),
  pentruCine: vi.fn(),
  sterge: vi.fn(),
}));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  return {
    ...real,
    apiCiorne: {
      ...real.apiCiorne,
      deschide: mocks.deschide,
      lista: mocks.lista,
      pentruCine: mocks.pentruCine,
      sterge: mocks.sterge,
    },
  };
});

const CIORNE = [
  {
    id: "c2",
    inceputaLa: new Date(2026, 10, 24, 9, 30).toISOString(),
    pentruCine: null,
    continut: "fără învelitoare · 3 linii",
    totalLei: "1542.80",
  },
  {
    id: "c1",
    inceputaLa: new Date(2026, 10, 20, 14, 5).toISOString(),
    pentruCine: "dl. Popescu, Mărășești — sună joi",
    continut: "Iberic · mat 0,50 · 7016 · 150 mp + pluvial",
    totalLei: "24560.12",
  },
];

function cuRute(element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={["/oferte"]}>
      <Routes>
        <Route path="/oferte" element={element} />
        <Route path="/oferte/:id" element={<p>pagina ofertei deschise</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const ciorna = (extra: Partial<OfertaDetaliu> = {}): OfertaDetaliu =>
  ({
    id: "c1",
    ciorna: true,
    ciornaGoala: false,
    pentruCine: null,
    numarComplet: "Ciornă",
    status: "IN_LUCRU",
    data: "2026-11-26",
    client: { id: "tehnic", nume: "(ciornă — fără client)", telefon: null },
    invelitori: [{ id: "i1" }],
    linii: [{ id: "l1", rubrica: "Accesorii standard" }],
    curs: {
      cursBnr: "5.3485",
      cursAchizitie: "5.4020",
      dataCurs: "2026-11-26",
      sursaCurs: "BNR",
      avertizareCurs: null,
    },
    listaPret: { id: "lp", denumire: "Bilka 2026", status: "ACTIVA" },
    preturi: {
      rezultat: {
        totaluri: { documentTotalLei: "24560.12" },
        garda: { aplicata: false, respectata: true },
      },
      eroare: null,
    },
    ...extra,
  }) as unknown as OfertaDetaliu;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lista.mockResolvedValue({ ciorne: CIORNE, numar: 2 });
  mocks.sterge.mockResolvedValue({ stearsa: true });
});

describe("M15 - butonul „Ciornă”", () => {
  it("un clic creeaza (sau redeschide) ciorna si duce direct in pagina ei", async () => {
    mocks.deschide.mockResolvedValue({ oferta: { id: "c9" }, noua: true });
    cuRute(<ButonCiorna />);
    await userEvent.click(screen.getByRole("button", { name: "Ciornă" }));
    expect(mocks.deschide).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText("pagina ofertei deschise"),
    ).toBeInTheDocument();
  });

  it("refuzul serverului (de pilda lipsa cursului) se spune pe loc, fara plecare din lista", async () => {
    mocks.deschide.mockRejectedValue(
      new Error("Nu există niciun curs BNR în baza de date."),
    );
    cuRute(<ButonCiorna />);
    await userEvent.click(screen.getByRole("button", { name: "Ciornă" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nu există niciun curs BNR",
    );
    expect(screen.queryByText("pagina ofertei deschise")).toBeNull();
  });
});

describe("M15 - „Ciornele mele”", () => {
  it("numarul in titlu; pe rand: „Pentru cine e” primul, cand a fost inceputa, ce contine, totalul, „Deschide” si cosul", async () => {
    cuRute(<CiorneleMele />);
    const lista = await screen.findByRole("region", { name: /Ciornele mele/ });
    expect(within(lista).getByRole("heading")).toHaveTextContent(
      "Ciornele mele",
    );
    expect(within(lista).getByText("2")).toBeInTheDocument();
    const randuri = within(lista).getAllByRole("listitem");
    expect(randuri).toHaveLength(2);
    // randul cu „Pentru cine e”: numele e primul, inaintea datei si a continutului
    const text = randuri[1].textContent ?? "";
    expect(text.indexOf("dl. Popescu, Mărășești — sună joi")).toBe(0);
    expect(text).toContain("20.11.2026");
    expect(text).toContain("Iberic · mat 0,50 · 7016 · 150 mp + pluvial");
    expect(text).toContain("24.560,12 lei");
    expect(
      within(randuri[1]).getByRole("link", { name: "Deschide" }),
    ).toHaveAttribute("href", "/oferte/c1");
    expect(
      within(randuri[1]).getByRole("button", { name: /Șterge ciorna/ }),
    ).toBeInTheDocument();
    // randul fara „Pentru cine e” incepe cu data
    expect((randuri[0].textContent ?? "").startsWith("24.11.2026")).toBe(true);
    expect(randuri[0].textContent).toContain("1.542,80 lei");
  });

  it("fara ciorne, lista nu apare deloc", async () => {
    mocks.lista.mockResolvedValue({ ciorne: [], numar: 0 });
    const { container } = cuRute(<CiorneleMele />);
    await waitFor(() => expect(mocks.lista).toHaveBeenCalled());
    expect(container.querySelector(".ciornele-mele")).toBeNull();
    expect(screen.queryByText(/Ciornele mele/)).toBeNull();
  });

  it("cosul intreaba, cu ce contine ciorna: „Nu” o lasa, „Da, șterge” o sterge si lista se reciteste", async () => {
    const u = userEvent.setup();
    cuRute(<CiorneleMele />);
    const randuri = within(
      await screen.findByRole("region", { name: /Ciornele mele/ }),
    ).getAllByRole("listitem");
    await u.click(
      within(randuri[1]).getByRole("button", { name: /Șterge ciorna/ }),
    );
    expect(
      within(randuri[1]).getByText(
        "Ștergi ciorna (dl. Popescu, Mărășești — sună joi · Iberic · mat 0,50 · 7016 · 150 mp + pluvial)?",
      ),
    ).toBeInTheDocument();
    await u.click(within(randuri[1]).getByRole("button", { name: "Nu" }));
    expect(mocks.sterge).not.toHaveBeenCalled();
    expect(within(randuri[1]).queryByText(/Ștergi ciorna/)).toBeNull();
    await u.click(
      within(randuri[1]).getByRole("button", { name: /Șterge ciorna/ }),
    );
    mocks.lista.mockResolvedValue({ ciorne: [CIORNE[0]], numar: 1 });
    await u.click(
      within(randuri[1]).getByRole("button", { name: "Da, șterge" }),
    );
    expect(mocks.sterge).toHaveBeenCalledWith("c1");
    await waitFor(() =>
      expect(screen.getAllByRole("listitem")).toHaveLength(1),
    );
  });

  it("cand a fost inceputa: azi cu ora, altfel data", () => {
    const acum = new Date(2026, 10, 26, 16, 0);
    expect(
      candInceputa(new Date(2026, 10, 26, 14, 5).toISOString(), acum),
    ).toBe("azi, 14:05");
    expect(
      candInceputa(new Date(2026, 10, 24, 9, 30).toISOString(), acum),
    ).toBe("24.11.2026");
  });
});

describe("M15 - pagina ciornei", () => {
  it("fila a treia se numeste „Prețuri” cat e ciorna; la oferta ramane „Prețuri și documente”", () => {
    const preturi = FILE.find((f) => f.id === "preturi")!;
    expect(numeFilei(preturi, true)).toBe("Prețuri");
    expect(numeFilei(preturi, false)).toBe("Prețuri și documente");
    expect(
      numeFilei(
        FILE.find((f) => f.id === "generale")!,
        true,
      ),
    ).toBe("Date generale");
    expect(
      numeFilei(
        FILE.find((f) => f.id === "produse")!,
        true,
      ),
    ).toBe("Produse");
  });

  it("fila Date generale spune „clientul, la trecere”, fara punct rosu (ciorna n-are client si nici telefon de cerut)", () => {
    const r = rezumatFile(ciorna());
    expect(r.generale).toEqual({ text: "clientul, la trecere", lipsa: null });
    expect(r.produse.text).toBe("1 învelitoare · 1 produs");
    expect(r.preturi.text).toBe("24.560,12 lei");
    // la o oferta fara telefon punctul rosu ramane
    expect(rezumatFile(ciorna({ ciorna: false })).generale).toEqual({
      text: "fără telefon",
      lipsa: "fără telefon",
    });
  });

  it("randul de lamurire spune ce lipseste si cand apare", () => {
    expect(LAMURIRE_CIORNA).toBe(
      "nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după „Treci la ofertă”.",
    );
  });

  it("fila Date generale in ciorna: lamurirea despre client si campul „Pentru cine e”, salvat la iesirea din camp", async () => {
    const u = userEvent.setup();
    const laOferta = vi.fn();
    mocks.pentruCine.mockResolvedValue({
      oferta: ciorna({ pentruCine: "dl. Popescu — sună joi" }),
    });
    render(<DateGeneraleCiorna oferta={ciorna()} onOferta={laOferta} />);
    expect(
      screen.getByText(/Clientul se completează la „Treci la ofertă”/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Montatorul, recomandarea, locația lucrării, notele, notițele și atașamentele vin după trecere/,
      ),
    ).toBeInTheDocument();
    const camp = screen.getByLabelText(/Pentru cine e/);
    expect(camp).toHaveAttribute("maxlength", "200");
    expect(camp).toHaveAttribute(
      "placeholder",
      "dl. Popescu, Mărășești — sună joi",
    );
    await u.type(camp, "dl. Popescu — sună joi");
    expect(mocks.pentruCine).not.toHaveBeenCalled();
    await u.tab();
    expect(mocks.pentruCine).toHaveBeenCalledWith(
      "c1",
      "dl. Popescu — sună joi",
    );
    await waitFor(() => expect(laOferta).toHaveBeenCalled());
    // nu e formular de client: niciun camp de nume, telefon sau adresa
    expect(screen.queryByLabelText(/Telefon/)).toBeNull();
    expect(screen.queryByLabelText(/Adresa/)).toBeNull();
  });

  it("campul neschimbat nu trimite nimic", async () => {
    const u = userEvent.setup();
    render(
      <DateGeneraleCiorna
        oferta={ciorna({ pentruCine: "dna Ionescu" })}
        onOferta={() => undefined}
      />,
    );
    expect(screen.getByLabelText(/Pentru cine e/)).toHaveValue("dna Ionescu");
    await u.click(screen.getByLabelText(/Pentru cine e/));
    await u.tab();
    expect(mocks.pentruCine).not.toHaveBeenCalled();
  });
});

describe("M15 - „Șterge ciorna”", () => {
  it("intrebarea spune ce contine ciorna; ciorna goala n-are intrebare", () => {
    expect(
      intrebareStergere({
        pentruCine: null,
        continut: "Iberic · 150 mp, sistem pluvial",
      }),
    ).toBe("Ștergi ciorna (Iberic · 150 mp, sistem pluvial)?");
    expect(
      intrebareStergere({ pentruCine: "dl. Popescu", continut: null }),
    ).toBe("Ștergi ciorna (dl. Popescu)?");
    expect(intrebareStergere({ pentruCine: null, continut: null })).toBe(
      "Ștergi ciorna?",
    );
  });

  it("ciorna cu ceva in ea: intreaba, cu „Da, șterge / Nu”; „Da” sterge si anunta pagina", async () => {
    const u = userEvent.setup();
    const stearsa = vi.fn();
    render(
      <StergeCiorna
        oferta={ciorna({ pentruCine: "dl. Popescu" })}
        onStearsa={stearsa}
      />,
    );
    await u.click(screen.getByRole("button", { name: "Șterge ciorna" }));
    expect(mocks.sterge).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        "Ștergi ciorna (dl. Popescu · Iberic · mat 0,50 · 7016 · 150 mp + pluvial)?",
      ),
    ).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Nu" }));
    expect(screen.queryByText(/Ștergi ciorna/)).toBeNull();
    expect(mocks.sterge).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Șterge ciorna" }));
    await u.click(await screen.findByRole("button", { name: "Da, șterge" }));
    expect(mocks.sterge).toHaveBeenCalledWith("c1");
    await waitFor(() => expect(stearsa).toHaveBeenCalledTimes(1));
  });

  it("ciorna goala se sterge fara intrebare", async () => {
    const stearsa = vi.fn();
    render(
      <StergeCiorna
        oferta={ciorna({ ciornaGoala: true, invelitori: [], linii: [] })}
        onStearsa={stearsa}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Șterge ciorna" }),
    );
    expect(mocks.sterge).toHaveBeenCalledWith("c1");
    await waitFor(() => expect(stearsa).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Ștergi ciorna/)).toBeNull();
  });
});
