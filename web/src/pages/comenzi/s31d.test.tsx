import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocFisa, ComandaDetaliu, IncasareComanda, OfertaDetaliu } from "../../api";
import { Statusuri } from "../oferta/Statusuri";
import { CasetaIncasari } from "./Incasari";
import { incasareFisa, ramaneDupa, textDupaFel } from "./plata";

// S31, oprirea 4 (docs/MODIFICARI-S31.md v1.9, M16 si M17; „Decizii la planul S31” pct. 10 si 16):
// - M16: metoda de plata pe fiecare suma (la notare si la confirmarea unei incasari propuse) si pe comanda
//   (sub lista de incasari de la S37, schimbata de cine are dreptul); la „Comandat”, fereastra PAGINII cu textul
//   „e ireversibil…” si campul optional „Metoda de plată” ia locul intrebarii browserului, dupa intrebarea de la
//   BUG-28; fisa soferului pe cele trei cazuri.
// - M17: trei bife rapide (Avans · Plată parțială · Rest de plată), cel mult una; completeaza textul „ce
//   reprezintă”; „Rest de plată” pe o suma necompletata pune restul; sub suma, cat ramane dupa incasare.

const mocks = vi.hoisted(() => ({ incasare: vi.fn(), confirma: vi.fn(), metodaPlata: vi.fn(), schimba: vi.fn(), documente: vi.fn(), optiuni: vi.fn() }));
vi.mock("../../api", async (original) => {
  const real = await original<typeof import("../../api")>();
  return {
    ...real,
    apiComenzi: { ...real.apiComenzi, incasare: mocks.incasare, confirmaIncasare: mocks.confirma, metodaPlata: mocks.metodaPlata },
    apiStatus: { ...real.apiStatus, schimba: mocks.schimba },
    apiDocumente: { ...real.apiDocumente, lista: mocks.documente },
    apiOptiuni: { ...real.apiOptiuni, lista: mocks.optiuni },
  };
});

const METODE = ["numerar", "card", "transfer bancar (OP)"];
const incasarea = (extra: Partial<IncasareComanda>): IncasareComanda => ({ id: "i1", sumaLei: "4000.00", data: "2026-11-12", ceReprezinta: "Avans", stare: "CONFIRMATA", notatDe: "Admin Firmă", moment: "2026-11-12T10:00:00Z", confirmatLa: "2026-11-12T10:00:00Z", confirmatDe: "Admin Firmă", anulatLa: null, anulatDe: null, motivAnulare: null, metodaPlata: null, fel: null, felEticheta: null, ...extra });
const comanda = (extra: Record<string, unknown> = {}): ComandaDetaliu =>
  ({
    id: "c1",
    totalLei: "12400.00",
    pretAjustat: null,
    metodaPlata: "transfer bancar (OP)",
    metodePlata: METODE,
    incasare: { status: "PARTIAL", eticheta: "încasat parțial", incasatLei: "9000.00", restLei: "3400.00", propuseLei: "0.00", propuse: 0, confirmate: 2 },
    incasari: [incasarea({ id: "i1", fel: "AVANS", felEticheta: "Avans", metodaPlata: "numerar" }), incasarea({ id: "i2", sumaLei: "5000.00", data: "2026-11-26", ceReprezinta: "Plată parțială", fel: "PLATA_PARTIALA", felEticheta: "Plată parțială", metodaPlata: "card" })],
    drepturi: { bani: true, metodaPlata: true },
    ...extra,
  }) as unknown as ComandaDetaliu;
const ruleaza = async (f: () => Promise<unknown>) => {
  await f();
};
const caseta = (c: ComandaDetaliu) => render(<CasetaIncasari c={c} ocupat={false} ruleaza={ruleaza} />);
// S37 (M25): formularul se deschide din „+ Notează o încasare”
const cuFormular = async (u: ReturnType<typeof userEvent.setup>, c: ComandaDetaliu) => {
  caseta(c);
  await u.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
};
const salveaza = () => screen.getByRole("button", { name: /^Salvează/ }) as HTMLButtonElement;
const feluri = () => within(screen.getByRole("group", { name: "Felul încasării" }));
const metodeSuma = () => within(screen.getByRole("group", { name: "Metoda încasării" }));
const apasat = (b: HTMLElement) => b.getAttribute("aria-pressed") === "true";

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.incasare.mockResolvedValue({});
  mocks.confirma.mockResolvedValue({});
  mocks.metodaPlata.mockResolvedValue({});
  mocks.documente.mockResolvedValue({ documente: [] });
  mocks.optiuni.mockResolvedValue({ lista: "metoda_plata", optiuni: METODE.map((valoare, k) => ({ valoare, ordine: k + 1 })) });
});

describe("M17 - felul incasarii: regulile textului", () => {
  it("bifa completeaza textul gol cu numele ei; schimbata, il inlocuieste; scoasa, il goleste", () => {
    expect(textDupaFel("", null, "AVANS")).toBe("Avans");
    expect(textDupaFel("Avans", "AVANS", "REST_DE_PLATA")).toBe("Rest de plată");
    expect(textDupaFel("Rest de plată", "REST_DE_PLATA", null)).toBe("");
  });

  it("textul scris de mana nu e atins de bife", () => {
    expect(textDupaFel("600 € la 5,05", null, "AVANS")).toBe("600 € la 5,05");
    expect(textDupaFel("Avans — luat de agent", "AVANS", "PLATA_PARTIALA")).toBe("Avans — luat de agent");
    expect(textDupaFel("Avans — luat de agent", "AVANS", null)).toBe("Avans — luat de agent");
  });

  it("sub suma: cat ramane dupa incasare; nimic cat suma nu e un numar", () => {
    expect(ramaneDupa("3400.00", "3400,00")).toBe("rămâne după această încasare: 0,00 lei");
    expect(ramaneDupa("3400.00", "1.000")).toBe("rămâne după această încasare: 2.400,00 lei");
    expect(ramaneDupa("3400.00", "1000.5")).toBe("rămâne după această încasare: 2.399,50 lei");
    expect(ramaneDupa("3400.00", "4000")).toBe("depășește restul de încasat cu 600,00 lei");
    expect(ramaneDupa("3400.00", "")).toBeNull();
    expect(ramaneDupa("3400.00", "abc")).toBeNull();
  });
});

describe("caseta Încasări (M16, M17)", () => {
  it("in lista, felul apare ca eticheta langa suma, urmat de metoda; textul egal cu felul nu se repeta; incasarile vechi raman cu textul lor", () => {
    caseta(comanda({ incasari: [incasarea({ id: "i1", fel: "AVANS", felEticheta: "Avans", metodaPlata: "numerar" }), incasarea({ id: "i0", sumaLei: "800.00", ceReprezinta: "tranșa 2 numerar" }), incasarea({ id: "i3", ceReprezinta: "Avans — luat de agent", fel: "AVANS", felEticheta: "Avans" })] }));
    const randuri = screen.getAllByRole("row");
    expect(randuri[0].querySelector("td.suma")!.textContent).toMatch(/4\.000,00 lei\s*Avans\s*numerar/);
    expect(within(randuri[0]).getAllByText("Avans")).toHaveLength(1);
    expect(randuri[1].querySelector("td.suma")!.textContent).toMatch(/^800,00 lei$/);
    expect(within(randuri[1]).getByText("tranșa 2 numerar")).toBeTruthy();
    expect(within(randuri[2]).getByText("Avans — luat de agent")).toBeTruthy();
    expect(randuri[2].querySelector("td.suma .eticheta-fel")!.textContent).toBe("Avans");
  });

  it("trei bife, cel mult una: bifa completeaza „Ce reprezintă”, al doilea clic pe aceeasi o scoate", async () => {
    const u = userEvent.setup();
    await cuFormular(u, comanda());
    const ce = screen.getByLabelText(/Ce reprezintă/) as HTMLInputElement;
    expect(feluri().getAllByRole("button").map((b) => b.textContent)).toEqual(["Avans", "Plată parțială", "Rest de plată"]);
    await u.click(feluri().getByRole("button", { name: "Avans" }));
    expect(ce.value).toBe("Avans");
    await u.click(feluri().getByRole("button", { name: "Plată parțială" }));
    expect(ce.value).toBe("Plată parțială");
    expect(feluri().getAllByRole("button").filter(apasat).map((b) => b.textContent)).toEqual(["Plată parțială"]);
    await u.click(feluri().getByRole("button", { name: "Plată parțială" }));
    expect(ce.value).toBe("");
    expect(feluri().getAllByRole("button").filter(apasat)).toHaveLength(0);
  });

  it("exemplul din fisa: 5.000 → „Plată parțială” → „card” → se noteaza cu felul, metoda si textul bifei", async () => {
    const u = userEvent.setup();
    await cuFormular(u, comanda());
    // metoda sumei porneste de la cea a comenzii
    expect(metodeSuma().getAllByRole("button").filter(apasat).map((b) => b.textContent)).toEqual(["transfer bancar (OP)"]);
    await u.type(screen.getByLabelText(/Suma \(lei\)/), "5000");
    await u.click(feluri().getByRole("button", { name: "Plată parțială" }));
    await u.click(metodeSuma().getByRole("button", { name: "card" }));
    // S37 (M25): suma e peste restul de 3.400 lei - intreaba o data, cu diferenta
    await u.click(salveaza());
    expect(mocks.incasare).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Da, notează 5.000,00 lei" }));
    await waitFor(() => expect(mocks.incasare).toHaveBeenCalledTimes(1));
    expect(mocks.incasare.mock.calls[0]).toEqual(["c1", expect.objectContaining({ sumaLei: "5000", ceReprezinta: "Plată parțială", fel: "PLATA_PARTIALA", metodaPlata: "card" })]);
    // dupa salvare formularul se inchide (S37); deschis iar, e gol si metoda revine la cea a comenzii
    await waitFor(() => expect(screen.queryByLabelText(/Suma \(lei\)/)).toBeNull());
    await u.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
    expect((screen.getByLabelText(/Suma \(lei\)/) as HTMLInputElement).value).toBe("");
    expect(feluri().getAllByRole("button").filter(apasat)).toHaveLength(0);
    expect(metodeSuma().getAllByRole("button").filter(apasat).map((b) => b.textContent)).toEqual(["transfer bancar (OP)"]);
  });

  it("„Rest de plată” pe o suma necompletata pune restul de incasat; sub suma se vede cat ramane; suma se poate schimba", async () => {
    const u = userEvent.setup();
    await cuFormular(u, comanda());
    const suma = screen.getByLabelText(/Suma \(lei\)/) as HTMLInputElement;
    expect(screen.queryByText(/rămâne după această încasare/)).toBeNull();
    await u.click(feluri().getByRole("button", { name: "Rest de plată" }));
    expect(suma.value).toBe("3400,00");
    expect(screen.getByText("rămâne după această încasare: 0,00 lei")).toBeTruthy();
    await u.clear(suma);
    await u.type(suma, "1000");
    expect(screen.getByText("rămâne după această încasare: 2.400,00 lei")).toBeTruthy();
    await u.click(metodeSuma().getByRole("button", { name: "numerar" }));
    await u.click(salveaza());
    await waitFor(() => expect(mocks.incasare).toHaveBeenCalledTimes(1));
    expect(mocks.incasare.mock.calls[0][1]).toMatchObject({ sumaLei: "1000", fel: "REST_DE_PLATA", ceReprezinta: "Rest de plată", metodaPlata: "numerar" });
  });

  it("„Rest de plată” pe o suma deja scrisa nu o schimba", async () => {
    const u = userEvent.setup();
    await cuFormular(u, comanda());
    const suma = screen.getByLabelText(/Suma \(lei\)/) as HTMLInputElement;
    await u.type(suma, "500");
    await u.click(feluri().getByRole("button", { name: "Rest de plată" }));
    expect(suma.value).toBe("500");
  });

  it("fara bifa si fara text nu se poate nota; cu text scris de mana si fara bifa, ca pana acum; metoda se poate scoate", async () => {
    const u = userEvent.setup();
    await cuFormular(u, comanda());
    await u.type(screen.getByLabelText(/Suma \(lei\)/), "600");
    expect(salveaza().disabled).toBe(true);
    await u.type(screen.getByLabelText(/Ce reprezintă/), "600 € la 5,05");
    await u.click(metodeSuma().getByRole("button", { name: "transfer bancar (OP)" })); // al doilea clic pe cea aleasa o scoate
    await u.click(salveaza());
    await waitFor(() => expect(mocks.incasare).toHaveBeenCalledTimes(1));
    expect(mocks.incasare.mock.calls[0][1]).toMatchObject({ sumaLei: "600", ceReprezinta: "600 € la 5,05", fel: null, metodaPlata: null });
  });

  it("confirmarea unei incasari propuse: se alege metoda sumei (nimic ales de la sine), apoi „Confirmă încasarea”", async () => {
    const u = userEvent.setup();
    caseta(comanda({ incasari: [incasarea({ id: "p1", stare: "PROPUSA", ceReprezinta: "avans luat de agent (la „Avans luat”)", fel: "AVANS", felEticheta: "Avans", confirmatLa: null, confirmatDe: null })] }));
    expect(screen.queryByRole("group", { name: "Metoda sumei confirmate" })).toBeNull();
    await u.click(screen.getByRole("button", { name: "Confirmă" }));
    const grup = within(screen.getByRole("group", { name: "Metoda sumei confirmate" }));
    expect(grup.getAllByRole("button").filter(apasat)).toHaveLength(0);
    await u.click(grup.getByRole("button", { name: "numerar" }));
    await u.click(screen.getByRole("button", { name: "Confirmă încasarea" }));
    await waitFor(() => expect(mocks.confirma).toHaveBeenCalledWith("c1", "p1", "numerar"));
  });

  it("confirmarea fara metoda aleasa merge ca pana acum", async () => {
    const u = userEvent.setup();
    caseta(comanda({ incasari: [incasarea({ id: "p1", stare: "PROPUSA", confirmatLa: null, confirmatDe: null })] }));
    await u.click(screen.getByRole("button", { name: "Confirmă" }));
    await u.click(screen.getByRole("button", { name: "Confirmă încasarea" }));
    await waitFor(() => expect(mocks.confirma).toHaveBeenCalledWith("c1", "p1", null));
  });

  it("metoda comenzii sta sub lista (S37, M25); cine are dreptul o schimba cu un clic", async () => {
    const u = userEvent.setup();
    caseta(comanda());
    const rand = screen.getByText("Metoda de plată:").closest("div")!;
    expect(rand.textContent).toContain("transfer bancar (OP)");
    // e sub lista de incasari
    expect(rand.compareDocumentPosition(document.querySelector("table.tabel-incasari")!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    await u.click(within(rand).getByRole("button", { name: "Schimbă" }));
    const grup = within(screen.getByRole("group", { name: "Metoda de plată a comenzii" }));
    expect(grup.getAllByRole("button").filter(apasat).map((b) => b.textContent)).toEqual(["transfer bancar (OP)"]);
    await u.click(grup.getByRole("button", { name: "numerar" }));
    await waitFor(() => expect(mocks.metodaPlata).toHaveBeenCalledWith("c1", "numerar"));
  });

  it("comanda fara metoda: „nealeasă”, cu „Alege”; fara drept, fara buton; cine nu noteaza incasari nu vede formularul", async () => {
    const u = userEvent.setup();
    const { unmount } = caseta(comanda({ metodaPlata: null }));
    const rand = screen.getByText("Metoda de plată:").closest("div")!;
    expect(rand.textContent).toContain("nealeasă");
    expect(within(rand).getByRole("button", { name: "Alege" })).toBeTruthy();
    // metoda sumei: nimic ales de la sine
    await u.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
    expect(metodeSuma().getAllByRole("button").filter(apasat)).toHaveLength(0);
    unmount();
    caseta(comanda({ drepturi: { bani: false, metodaPlata: false } }));
    expect(within(screen.getByText("Metoda de plată:").closest("div")!).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: /Notează o încasare|Altă încasare|^Salvează/ })).toBeNull();
    expect(screen.getByText(/Încasările le notează și le confirmă doar Administratorul firmei/)).toBeTruthy();
  });
});

describe("fisa soferului (M16): cele trei cazuri", () => {
  const b = (extra: Partial<BlocFisa>) => ({ restLei: "8400.00", metodaPlata: null, seIncaseazaLaLivrare: null, ...extra }) as BlocFisa;
  it("numerar: „De încasat”, mare, cu metoda", () => {
    expect(incasareFisa(b({ metodaPlata: "numerar", seIncaseazaLaLivrare: true }))).toEqual({ eticheta: "De încasat", suma: "8.400,00 lei", dupa: " · numerar", mare: true });
  });
  it("card sau transfer bancar: „Rest … — nu se încasează la livrare”, fara evidentiere", () => {
    expect(incasareFisa(b({ metodaPlata: "transfer bancar (OP)", seIncaseazaLaLivrare: false }))).toEqual({ eticheta: "Rest", suma: "8.400,00 lei", dupa: " · transfer bancar (OP) — nu se încasează la livrare", mare: false });
  });
  it("fara metoda: ca pana acum", () => {
    expect(incasareFisa(b({}))).toEqual({ eticheta: "De încasat", suma: "8.400,00 lei", dupa: "", mare: true });
  });
});

describe("„Comandat”: fereastra paginii, cu metoda de plata optionala (M16, pct. 10 si 16)", () => {
  const oferta = (extra: Record<string, unknown> = {}): OfertaDetaliu =>
    ({ id: "o1", status: "DE_COMANDAT", avansLei: null, poateModifica: true, poateModificaSume: true, livrareBilka: { tip: "DEPOZIT" }, sumeModificate: [], comanda: null, localitate: "Adjud", client: { localitate: "Adjud", telefon: "0730000001" }, ...extra }) as unknown as OfertaDetaliu;
  const pagina = (o = oferta()) => render(<Statusuri oferta={o} onOferta={() => {}} mentiuni="" />);
  const fereastra = () => screen.findByRole("dialog", { name: "Comandat" });

  beforeEach(() => {
    mocks.schimba.mockResolvedValue({ oferta: oferta({ status: "COMANDAT" }) });
    vi.spyOn(window, "confirm").mockImplementation(() => {
      throw new Error("intrebarea browserului nu mai trebuie folosita la „Comandat”");
    });
  });

  it("clicul pe „Comandat” deschide fereastra paginii, cu textul „e ireversibil…” si cele trei metode, niciuna aleasa; nimic nu pleaca inca", async () => {
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    const d = await fereastra();
    expect(d.textContent).toContain("„Comandat” e ireversibil: oferta se îngheață (produse, cantități, prețuri), rezultatul se salvează și se creează rândul de comandă.");
    const grup = within(within(d).getByRole("group", { name: "Metoda de plată (opțional)" }));
    expect(grup.getAllByRole("button").map((x) => x.textContent)).toEqual(METODE);
    expect(grup.getAllByRole("button").filter(apasat)).toHaveLength(0);
    expect(mocks.schimba).not.toHaveBeenCalled();
    expect(mocks.optiuni).toHaveBeenCalledWith("metoda_plata");
  });

  it("„Renunță” inchide fereastra si nu schimba nimic", async () => {
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    await u.click(within(await fereastra()).getByRole("button", { name: "Renunță" }));
    expect(screen.queryByRole("dialog", { name: "Comandat" })).toBeNull();
    expect(mocks.schimba).not.toHaveBeenCalled();
  });

  it("cu metoda aleasa: statusul pleaca impreuna cu ea", async () => {
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    const d = await fereastra();
    await u.click(within(d).getByRole("button", { name: "transfer bancar (OP)" }));
    await u.click(within(d).getByRole("button", { name: "Pune „Comandat”" }));
    await waitFor(() => expect(mocks.schimba).toHaveBeenCalledTimes(1));
    expect(mocks.schimba.mock.calls[0].slice(0, 2)).toEqual(["o1", "COMANDAT"]);
    expect(mocks.schimba.mock.calls[0][2]).toMatchObject({ metodaPlata: "transfer bancar (OP)" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Comandat" })).toBeNull());
  });

  it("lasata goala nu opreste nimic: statusul pleaca fara metoda", async () => {
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    await u.click(within(await fereastra()).getByRole("button", { name: "Pune „Comandat”" }));
    await waitFor(() => expect(mocks.schimba).toHaveBeenCalledTimes(1));
    expect(mocks.schimba.mock.calls[0][2].metodaPlata ?? null).toBeNull();
  });

  it("Enter nu confirma de la sine: cursorul nu sta pe niciun buton al ferestrei", async () => {
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    const d = await fereastra();
    expect(document.activeElement?.tagName).not.toBe("BUTTON");
    expect(d.contains(document.activeElement)).toBe(true);
    await u.keyboard("{Enter}");
    expect(mocks.schimba).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Comandat" })).toBeTruthy();
  });

  it("lista de metode care nu se poate citi nu opreste „Comandat”: fereastra apare fara camp", async () => {
    mocks.optiuni.mockRejectedValue(new Error("fara retea"));
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    const d = await fereastra();
    expect(within(d).queryByRole("group", { name: "Metoda de plată (opțional)" })).toBeNull();
    await u.click(within(d).getByRole("button", { name: "Pune „Comandat”" }));
    await waitFor(() => expect(mocks.schimba).toHaveBeenCalledTimes(1));
  });

  it("ordinea ferestrelor: intrebarea de la BUG-28 vine inaintea ei, niciodata doua deodata", async () => {
    mocks.documente.mockResolvedValue({ documente: [{ id: "d1", tip: "FORMULAR_BILKA", peNecesarulVechi: true, inainteDeSchimbareaLivrarii: false }] });
    const u = userEvent.setup();
    pagina();
    await u.click(screen.getByRole("button", { name: "Comandat" }));
    const intrebare = await screen.findByRole("dialog", { name: "Formulare Bilka pe necesarul vechi" });
    expect(screen.queryByRole("dialog", { name: "Comandat" })).toBeNull();
    await u.click(within(intrebare).getByRole("button", { name: "Continui așa" }));
    const d = await fereastra();
    expect(screen.queryByRole("dialog", { name: "Formulare Bilka pe necesarul vechi" })).toBeNull();
    expect(mocks.schimba).not.toHaveBeenCalled();
    await u.click(within(d).getByRole("button", { name: "card" }));
    await u.click(within(d).getByRole("button", { name: "Pune „Comandat”" }));
    await waitFor(() => expect(mocks.schimba).toHaveBeenCalledTimes(1));
    expect(mocks.schimba.mock.calls[0][2]).toMatchObject({ metodaPlata: "card" });
  });
});
