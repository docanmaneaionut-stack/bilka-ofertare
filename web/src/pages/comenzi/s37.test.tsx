import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComandaDetaliu, IncasareComanda, RandComanda, RandOferta, RandVanzari, StatisticiVanzari, Utilizator } from "../../api";
import { numesteCelulele, TabelLista } from "../../components/TabelLista";
import { UtilizatorContext } from "../../contextUtilizator";
import { faraBucatiGoale, faraModelDublat } from "../../lib/textLista";
import { Comenzi } from "../Comenzi";
import { Oferte } from "../Oferte";
import { Vanzari } from "../Vanzari";
import { textFormulare } from "./Caseta";
import { CasetaIncasari } from "./Incasari";
import { lipsesteLaIncasare } from "./plata";

// S37 (docs/MODIFICARI-S37.md): cardurile din cele trei liste (M23), comanda deschisa pe telefon (M24), notarea
// incasarii (M25) si greselile de afisare. Obligatorii: „+ Notează o încasare” si „+ Încasare” nu trimit nimic; doua
// apasari pe „Salvează” trimit o data; suma peste rest intreaba; „Renunță” nu noteaza; fiecare valoare de pe carduri are
// nume sau e una dintre cele care se inteleg singure.

const mocks = vi.hoisted(() => ({ incasare: vi.fn(), comenzi: vi.fn(), detaliu: vi.fn(), oferte: vi.fn(), vanzari: vi.fn() }));
vi.mock("../../api", async (original) => {
  const real = await original<typeof import("../../api")>();
  return {
    ...real,
    apiComenzi: { ...real.apiComenzi, incasare: mocks.incasare, lista: mocks.comenzi, detaliu: mocks.detaliu, conturi: async () => ({ conturi: [] }), firme: async () => ({ firme: [] }) },
    apiOferte: { ...real.apiOferte, lista: mocks.oferte },
    apiVanzari: { ...real.apiVanzari, lista: mocks.vanzari },
    apiUtilizatori: { ...real.apiUtilizatori, lista: async () => ({ utilizatori: [] }) },
    apiFirme: { ...real.apiFirme, lista: async () => ({ firme: [] }) },
  };
});
vi.mock("../oferta/Ciorna", () => ({ ButonCiorna: () => null, CiorneleMele: () => null }));

// ecranul: telefon sau calculator, cu intoarcerea lui
let telefon = true;
const ascultatori = new Set<() => void>();
const ecran = (e: "telefon" | "calculator") => {
  telefon = e === "telefon";
  act(() => ascultatori.forEach((f) => f()));
};
const derulat = vi.fn();
beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.incasare.mockResolvedValue({});
  telefon = true;
  ascultatori.clear();
  vi.stubGlobal("matchMedia", (q: string) => ({
    get matches() {
      return q.includes("max-width: 720px") && telefon;
    },
    addEventListener: (_: string, f: () => void) => ascultatori.add(f),
    removeEventListener: (_: string, f: () => void) => ascultatori.delete(f),
  }));
  Element.prototype.scrollIntoView = derulat;
  derulat.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const admin = { id: "a1", nume: "Admin Firmă", email: "a@x.local", rol: "ADMINISTRATOR", firmaId: "f1" };
const agent = { id: "g1", nume: "Agent Unu", email: "g@x.local", rol: "AGENT", firmaId: "f1" };
const cu = (u: Utilizator, pagina: React.ReactNode) =>
  render(
    <MemoryRouter>
      <UtilizatorContext value={u}>{pagina}</UtilizatorContext>
    </MemoryRouter>,
  );

const rand = (extra: Partial<RandComanda> = {}): RandComanda => ({
  id: "c1",
  numarComplet: "DMG-0007",
  tip: "DIN_OFERTA",
  manuala: false,
  data: "2026-12-20",
  intratLa: "2026-12-20T10:00:00Z",
  firma: { id: "f1", denumire: "Firma" },
  responsabil: { id: "g1", nume: "Agent Unu", rol: "AGENT" },
  contAlocat: { id: "g1", nume: "Agent Unu", rol: "AGENT" },
  neidentificata: false,
  ofertaId: "o1",
  completareLa: null,
  client: { nume: "Popescu Ion", telefon: "0700000001", localitate: "Focșani", adresa: "Str. Lungă 5" },
  rezumat: "T8 T8 perete 9010 mat 0,5 — 12.500 mp; coamă 9010 mat",
  montator: null,
  recomandare: null,
  pretAjustat: null,
  totalLei: "4850.00",
  totalCuTvaEur: "0.00",
  avansLei: "2000.00",
  restLei: "2850.00",
  statusLogistic: "COMANDAT",
  statusLogisticEticheta: "Comandat",
  statusLogisticLa: null,
  notaLipsuri: null,
  livratLa: null,
  livrare: { indicatii: null, nume: null, la: null, data: null },
  facturare: null,
  incasare: { status: "PARTIAL", eticheta: "încasat parțial", incasatLei: "2000.00", restLei: "2850.00", propuseLei: "0.00", propuse: 0, confirmate: 1 },
  metodaPlata: null,
  comision: null,
  inchisa: false,
  palet: null,
  retururi: [],
  locatieUrl: null,
  corectat: [],
  livrareBilka: null,
  ...extra,
});
const incasarea = (extra: Partial<IncasareComanda> = {}): IncasareComanda => ({ id: "i1", sumaLei: "2000.00", data: "2026-12-21", ceReprezinta: "Avans", stare: "CONFIRMATA", notatDe: "Admin Firmă", moment: "2026-12-21T10:00:00Z", confirmatLa: null, confirmatDe: "Admin Firmă", anulatLa: null, anulatDe: null, motivAnulare: null, metodaPlata: "numerar", fel: "AVANS", felEticheta: "Avans", ...extra });
const detaliu = (extra: Record<string, unknown> = {}, r: Partial<RandComanda> = {}): ComandaDetaliu =>
  ({
    ...rand(r),
    drepturi: { logistic: true, detalii: true, livrare: true, alocare: false, bani: true, comision: true, retur: true, anuleazaRetur: true, notaPalet: true, statusPalet: true, aviz: true, documente: true, fisaSoferului: true, locatie: true, livrareBilka: true, ajustarePret: true, montator: true, recomandare: true, corectie: false, metodaPlata: true },
    metodePlata: ["numerar", "card"],
    ajustariPret: [],
    incasari: [incasarea()],
    retururi: [],
    avize: [],
    istoric: [],
    observatii: [],
    atasamente: [],
    documente: [],
    formulareBilka: { generate: 1, transmise: 0, ultimaTrimitere: null },
    notiteOferta: [],
    atasamenteOferta: [],
    ...extra,
  }) as unknown as ComandaDetaliu;

const listaComenzi = (...comenzi: RandComanda[]) => mocks.comenzi.mockResolvedValue({ comenzi, total: comenzi.length, page: 1, pageSize: 25, numaratori: { active: 1, deReceptionat: 0, livrate: 0, neincasate: 1, comisioaneNeachitate: 0, neidentificate: 0, paletiNerecuperati: 0 }, perioada: { deLa: "", panaLa: "" } });
const card = async (text: string) => (await screen.findByText(text)).closest<HTMLElement>(".card-lista")!;

// Fiecare text de pe card sta intr-un loc cu inteles: numar, data, client, loc, total, rezumat, eticheta, buton, legatura
// spre oferta de baza - sau langa numele lui. Intoarce valorile ramase fara nume.
const faraNume = (c: HTMLElement) =>
  [...c.querySelectorAll<HTMLElement>(".card-valoare, .card-sume > div")].filter((v) => !v.querySelector(".card-nume, [class^='status-'], input") && !v.classList.contains("text-secundar")).map((v) => v.textContent);

describe("M23 - cardul din Comenzi", () => {
  it("numarul · data, statusul, clientul, totalul; incasat si rest cu numele lor; 0,00 €, „—” si numele agentului nu apar", async () => {
    listaComenzi(rand());
    cu(admin, <Comenzi />);
    const c = await card("Popescu Ion");
    const text = c.textContent!;
    expect(text).toContain("DMG-0007 · 20.12.2026");
    expect(within(c).getByText("Comandat").className).toContain("status-logistic");
    expect(c.querySelector(".card-total")!.textContent).toBe("4.850,00 lei");
    expect(text).toContain("Focșani · 0700000001");
    expect(text).toContain("Încasat 2.000,00 lei · rest 2.850,00 lei");
    expect(text).toContain("Livrare: de programat");
    expect(text).not.toMatch(/€|—(?! 12)|Agent Unu/);
    expect(faraNume(c)).toEqual([]);
    // modelul nu se repeta (greselile de afisare, pct. 4)
    expect(c.querySelector(".card-rezumat")!.textContent).toBe("T8 perete 9010 mat 0,5 — 12,500 mp; coamă 9010 mat");
  });

  it("montatorul, recomandarea, comisionul, avansul propus, metoda si lipsurile - doar cand sunt, fiecare cu numele", async () => {
    listaComenzi(
      rand({
        montator: { nume: "Mihai M", telefon: "0722" },
        recomandare: { nume: "Radu R", telefon: null },
        comision: { lei: "150.00", achitat: false, achitatLa: null, achitatDe: null },
        metodaPlata: "card",
        statusLogistic: "RECEPTIONAT_PARTIAL",
        statusLogisticEticheta: "Recepționat parțial",
        notaLipsuri: "2 coame",
        livrare: { indicatii: "marți după 14", nume: "X", la: null, data: "2026-12-29" },
        incasare: { ...rand().incasare, propuse: 1, propuseLei: "500.00" },
      }),
    );
    cu(admin, <Comenzi />);
    const c = await card("Popescu Ion");
    for (const t of ["Montator: Mihai M · 0722", "Recomandare: Radu R", "Comision recomandare: 150,00 lei · neachitat", "Metoda de plată: card", "Lipsă: 2 coame", "Livrare: marți după 14 · ziua: 29.12.2026", "Avans propus 500,00 lei — de confirmat"]) expect(c.textContent).toContain(t);
    expect(faraNume(c)).toEqual([]);
  });

  it("incasata integral: doar eticheta, fara „+ Încasare”; comanda manuala a altui cont spune al cui e; rezumatul scris de om ramane", async () => {
    listaComenzi(
      rand({ incasare: { status: "INCASAT", eticheta: "încasat", incasatLei: "4850.00", restLei: "0.00", propuseLei: "0.00", propuse: 0, confirmate: 2 } }),
      rand({ id: "c2", numarComplet: "CM-0001", manuala: true, tip: "MANUALA", client: { nume: "Ene Dan", telefon: "0733", localitate: null }, contAlocat: { id: "g9", nume: "Colaborator Nouă", rol: "COLABORATOR" }, rezumat: "T8 T8 perete" }),
      rand({ id: "c3", numarComplet: "CM-0002", manuala: true, tip: "MANUALA", client: { nume: "Al Meu", telefon: "0744", localitate: null }, contAlocat: { id: "a1", nume: "Admin Firmă", rol: "ADMINISTRATOR" } }),
    );
    cu(admin, <Comenzi />);
    const c = await card("Popescu Ion");
    expect(c.textContent).not.toMatch(/Încasat|rest /);
    expect(within(c).getByText("încasat")).toBeTruthy();
    expect(within(c).queryByRole("button", { name: "+ Încasare" })).toBeNull();
    const manuala = await card("Ene Dan");
    expect(manuala.textContent).toContain("Pentru: Colaborator Nouă");
    expect(manuala.querySelector(".card-rezumat")!.textContent).toBe("T8 T8 perete");
    expect((await card("Al Meu")).textContent).not.toContain("Pentru");
  });

  it("„+ Încasare” apare doar pentru Administratorul firmei comenzii", async () => {
    listaComenzi(rand(), rand({ id: "c2", client: { nume: "Alta Firmă", telefon: "1", localitate: null }, firma: { id: "f2", denumire: "F2" } }));
    const { unmount } = cu(admin, <Comenzi />);
    expect(within(await card("Popescu Ion")).getByRole("button", { name: "+ Încasare" })).toBeTruthy();
    expect(within(await card("Alta Firmă")).queryByRole("button", { name: "+ Încasare" })).toBeNull();
    unmount();
    cu(agent, <Comenzi />);
    expect(within(await card("Popescu Ion")).queryByRole("button", { name: "+ Încasare" })).toBeNull();
  });

  it("„+ Încasare” deschide comanda la Încasări, cu formularul desfacut, si nu trimite nimic; „Doc. ▾” duce la Documente", async () => {
    const u = userEvent.setup();
    listaComenzi(rand());
    mocks.detaliu.mockResolvedValue({ comanda: detaliu() });
    cu(admin, <Comenzi />);
    await u.click(await screen.findByRole("button", { name: "+ Încasare" }));
    expect(await screen.findByLabelText(/Suma \(lei\)/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Încasări/ }).getAttribute("aria-expanded")).toBe("true");
    await waitFor(() => expect(derulat).toHaveBeenCalled());
    expect((derulat.mock.contexts.at(-1) as HTMLElement).dataset.caseta).toBe("incasari");
    expect(mocks.incasare).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Doc. ▾" }));
    await waitFor(() => expect((derulat.mock.contexts.at(-1) as HTMLElement).dataset.caseta).toBe("documente"));
    expect(screen.getByRole("button", { name: /^Documente/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("pe calculator ramane tabelul, cu capul lui si cu toate coloanele", async () => {
    telefon = false;
    listaComenzi(rand());
    cu(admin, <Comenzi />);
    await screen.findByText("Popescu Ion");
    expect(document.querySelector(".card-lista")).toBeNull();
    expect(screen.getAllByRole("columnheader")).toHaveLength(10);
    expect(screen.queryByRole("button", { name: "+ Încasare" })).toBeNull();
  });
});

describe("M23 - cardul din Oferte si din Vânzări", () => {
  const oferta = (extra: Partial<RandOferta> = {}): RandOferta => ({ id: "o1", numarComplet: "DMG-0001", serie: "DMG", numar: 1, versiune: 1, data: "2026-12-27", status: "AVANS_LUAT", statusLa: "", comandatLa: null, avertizareCurs: null, avansLei: "1000.00", client: { id: "k", nume: "Client Unu", localitate: "Adjud", telefon: "0711" }, clientMultiplu: false, agent: { id: "g9", nume: "Alt Agent" }, firma: { id: "f1", denumire: "F" }, invelitoare: "Iberic · mat 0,50 · · 180.481 mp", totalCuTvaEur: "3178.46", totalLei: "17000.00", completareLa: null, modificatLa: "2026-12-20T08:00:00Z", ...extra });

  it("Oferte: avansul si „Modificată” cu numele lor, fara agent; invelitoarea fara culoare nu lasa punct gol; completarea, legata", async () => {
    mocks.oferte.mockResolvedValue({ oferte: [oferta({ completari: [oferta({ id: "o2", numarComplet: "DMG-0002", client: { id: "k", nume: "Client Doi", localitate: null, telefon: null }, totalCuTvaEur: null, totalLei: null, invelitoare: null, status: "IN_LUCRU", completareLa: { numarComplet: "DMG-0001", motiv: "jgheab" } })] })], total: 1, page: 1, pageSize: 25, numaratori: { total: 2, inLucru: 1, deComandat: 0, comandate: 0 }, perioada: { deLa: "", panaLa: "" } });
    cu(admin, <Oferte />);
    const c = await card("Client Unu");
    expect(c.textContent).toContain("Avans 1.000,00 lei");
    expect(c.textContent).toMatch(/Modificată 20\.12/);
    expect(c.textContent).toContain("3.178,46 €");
    expect(c.textContent).not.toContain("Alt Agent");
    expect(c.querySelector(".card-rezumat")!.textContent).toBe("Iberic · mat 0,50 · 180,481 mp");
    expect(faraNume(c)).toEqual([]);
    const k = await card("Client Doi");
    expect(k.textContent).toContain("↳ completare la DMG-0001 · jgheab");
    expect(k.textContent).not.toMatch(/—|€| lei/);
  });

  const vanzare = (extra: Partial<RandVanzari> = {}): RandVanzari => ({ comandaId: "c1", numarComplet: "DMG-0007", manuala: false, data: "2026-12-20", firma: { id: "f1", denumire: "F" }, client: { nume: "Popescu Ion", localitate: "Focșani" }, agent: { id: "g9", nume: "Alt Agent", rol: "AGENT" }, tabelulLui: "g9", tabel: "propriu", faraSume: false, costAchizitieLei: "4000.00", pretVanzareLei: "4850.00", adaosNetLei: "850.00", adaosBrutLei: "702.48", sursaRecomandarii: null, comisionRecomandare: null, comisionAgent: null, comisionAgentModificat: false, pretAjustat: null, incasare: { status: "NEINCASAT", eticheta: "neîncasat", incasatLei: "0.00", restLei: "4850.00" }, completareLa: null, lucrare: null, copii: [], retur: null, ...extra });
  const statistici: StatisticiVanzari = { comenzi: 1, faraSume: 0, costAchizitieLei: "4000.00", pretVanzareLei: "4850.00", adaosNetLei: "850.00", adaosBrutLei: "702.48", comisioaneLei: "0.00", procentAdaos: "10.48" };
  const listaVanzari = (...randuri: RandVanzari[]) => mocks.vanzari.mockResolvedValue({ randuri, statistici, perioada: null, poateScrie: true });

  it("Vânzări: cele patru sume cu numele lor; comisionul „nu e trecut”, cu „Trece”; „achitat” doar cand exista comision", async () => {
    const u = userEvent.setup();
    listaVanzari(vanzare(), vanzare({ comandaId: "c2", client: { nume: "Cu Comision", localitate: null }, comisionAgent: { lei: "300.00", achitat: false, achitatLa: null, achitatDe: null } }));
    cu(admin, <Vanzari />);
    const c = await card("Popescu Ion");
    expect([...c.querySelectorAll(".card-sume > div")].map((d) => d.textContent)).toEqual(["Cost achiziție4.000,00 lei", "Preț vânzare4.850,00 lei", "Adaos net850,00 lei", "Adaos brut702,48 lei"]);
    expect(c.textContent).toContain("Comision agent: nu e trecut");
    expect(within(c).queryByRole("checkbox")).toBeNull();
    expect(c.textContent).not.toMatch(/—|Alt Agent/);
    expect(faraNume(c)).toEqual([]);
    const k = await card("Cu Comision");
    expect(within(k).getByRole("checkbox", { name: "comision agent achitat" })).toBeTruthy();
    expect(within(k).getByRole("button", { name: "Modifică" })).toBeTruthy();
    await u.click(within(c).getByRole("button", { name: "Trece" }));
    expect(within(c).getByLabelText("Comision agent (lei)")).toBeTruthy();
  });

  it("Vânzări: „fără sume” fara locuri goale; returul si lucrarea, in aceeasi asezare", async () => {
    listaVanzari(
      vanzare({ comandaId: "c3", numarComplet: "CM-0001", manuala: true, faraSume: true, client: { nume: "Fără Sume", localitate: null }, costAchizitieLei: null, pretVanzareLei: null, adaosNetLei: null, adaosBrutLei: null }),
      vanzare({
        lucrare: { pretVanzareLei: "4350.00", costAchizitieLei: "3600.00", adaosNetLei: "750.00", adaosBrutLei: "619.83", comenzi: 1 },
        copii: [vanzare({ numarComplet: "Retur 1 la DMG-0007", client: { nume: "Client Retur", localitate: null }, pretVanzareLei: "-500.00", costAchizitieLei: "-400.00", adaosNetLei: "-100.00", adaosBrutLei: "-82.64", retur: { id: "r1", numar: 1, data: "2026-12-22", sumaCuTvaLei: "500.00", achizitieLei: "400.00", deRegularizat: true, regularizatLa: null, regularizatDe: null } })],
      }),
    );
    cu(admin, <Vanzari />);
    const f = await card("Fără Sume");
    expect(within(f).getByText("fără sume")).toBeTruthy();
    expect(within(f).getByRole("button", { name: "Completează sumele" })).toBeTruthy();
    expect(f.querySelector(".card-sume, .card-total")).toBeNull();
    expect(f.textContent).toContain("Pentru: Alt Agent");
    const r = await card("Client Retur");
    expect(r.textContent).toContain("Retur 1 la DMG-0007 · 20.12.2026");
    expect(r.querySelector(".card-total")!.textContent).toMatch(/^[-−]500,00 lei$/);
    expect(within(r).getByRole("checkbox", { name: "regularizat" })).toBeTruthy();
    const l = await card("Lucrarea DMG-0007");
    expect(l.textContent).toContain("1 comandă, cu retururile: adaosul pe lucrare");
    expect(l.querySelectorAll(".card-sume > div")).toHaveLength(4);
  });

  it("Vânzări, totalurile: „lei” o singura data, procentul cu virgula - si pe calculator", async () => {
    telefon = false;
    listaVanzari(vanzare());
    cu(admin, <Vanzari />);
    await screen.findByText("Popescu Ion");
    const s = document.querySelector(".statistici-vanzari")!.textContent!;
    expect(s).not.toContain("lei lei");
    expect(s).toContain("10,48 %");
  });
});

describe("M23, pct. 8 - celelalte tabele: valoarea poarta numele coloanei", () => {
  it("numele vine din capul tabelului, si la randurile venite mai tarziu; „—” e gol; celula pe mai multe coloane nu are nume", async () => {
    const tabel = (n: number) => (
      <TabelLista>
        <thead>
          <tr>
            <th>Firma</th>
            <th>CUI</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={3}>titlu</td>
          </tr>
          {Array.from({ length: n }, (_, k) => (
            <tr key={k}>
              <td>F{k}</td>
              <td>—</td>
              <td>
                <button>x</button>
              </td>
            </tr>
          ))}
        </tbody>
      </TabelLista>
    );
    const { rerender } = render(tabel(1));
    const nume = () => [...document.querySelectorAll("td")].map((t) => [t.dataset.nume, t.dataset.gol]);
    expect(nume()).toEqual([[undefined, undefined], ["Firma", undefined], ["CUI", ""], [undefined, undefined]]);
    rerender(tabel(2));
    await waitFor(() => expect(nume()).toHaveLength(7));
    await waitFor(() => expect(nume()[4]).toEqual(["Firma", undefined]));
    expect(() => numesteCelulele(document.createElement("table"))).not.toThrow();
  });
});

describe("M24 - comanda deschisa, pe telefon", () => {
  const deschide = async (u: ReturnType<typeof userEvent.setup>, d: ComandaDetaliu) => {
    listaComenzi(rand());
    mocks.detaliu.mockResolvedValue({ comanda: d });
    cu(admin, <Comenzi />);
    await u.click(await screen.findByRole("button", { name: "Deschide ▾" }));
    await screen.findByRole("button", { name: /^Încasări/ });
  };
  const titlu = (nume: string) => screen.getByRole("button", { name: new RegExp(`^${nume}`) });
  const desfacute = () => [...document.querySelectorAll<HTMLElement>(".cap-caseta button[aria-expanded='true'] .cap-titlu")].map((t) => t.textContent);

  it("pe titlu scrie ce e inauntru, in ordinea de azi; cu rest de incasat, doar Încasări e desfacuta", async () => {
    const u = userEvent.setup();
    await deschide(u, detaliu());
    expect([...document.querySelectorAll(".cap-caseta button")].map((b) => [...b.querySelectorAll("span")].slice(0, 2).map((s) => s.textContent))).toEqual([
      ["Încasări", "rest 2.850,00 lei"],
      ["Livrare și facturare", "de programat"],
      ["Documente", "1 formular, netrimis"],
      ["Statusuri", "Comandat"],
      ["Observații", "niciuna"],
      ["Retururi", "niciunul"],
      ["Aviz de însoțire a mărfii", "niciunul"],
    ]);
    expect(desfacute()).toEqual(["Încasări"]);
    // ce nu incape pe card e intreg aici
    expect(document.querySelector(".despre-comanda")!.textContent).toContain("Str. Lungă 5");
  });

  const incasata = { status: "INCASAT" as const, eticheta: "încasat", incasatLei: "4850.00", restLei: "0.00", propuseLei: "0.00", propuse: 0, confirmate: 1 };
  it.each([
    ["un avans de confirmat", { incasare: { ...incasata, propuse: 1, propuseLei: "100.00" } }, ["Încasări"]],
    ["incasata, nelivrata", { incasare: incasata }, ["Livrare și facturare"]],
    ["incasata si livrata", { incasare: incasata, statusLogistic: "LIVRAT" as const, livratLa: "2026-12-26T10:00:00Z" }, []],
  ])("la deschidere: %s", async (_n, r, asteptat) => {
    const u = userEvent.setup();
    await deschide(u, detaliu({}, r));
    expect(desfacute()).toEqual(asteptat);
  });

  it("ce a desfacut omul ramane, si dupa o salvare; ce s-a scris intr-o caseta stransa nu se pierde, nici la intoarcerea telefonului", async () => {
    const u = userEvent.setup();
    await deschide(u, detaliu());
    await u.click(titlu("Observații"));
    await u.type(screen.getByLabelText("Observație nouă"), "sună înainte");
    await u.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
    await u.type(screen.getByLabelText(/Suma \(lei\)/), "100");
    await u.click(screen.getByRole("button", { name: "Avans" }));
    // dupa salvare comanda e incasata integral, dar casetele raman cum erau
    mocks.detaliu.mockResolvedValue({ comanda: detaliu({}, { incasare: incasata }) });
    await u.click(screen.getByRole("button", { name: /^Salvează: 100,00 lei/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "+ Altă încasare" })).toBeTruthy());
    expect(desfacute()).toEqual(["Încasări", "Observații"]);
    await u.click(titlu("Observații"));
    expect(desfacute()).toEqual(["Încasări"]);
    ecran("calculator");
    expect(document.querySelector(".cap-caseta")).toBeNull();
    expect((screen.getByLabelText("Observație nouă") as HTMLInputElement).value).toBe("sună înainte");
    ecran("telefon");
    expect((screen.getByLabelText("Observație nouă") as HTMLInputElement).value).toBe("sună înainte");
  });

  it("„Date de facturare diferite” sta la Facturare, „Notă palet” la Palet", async () => {
    const u = userEvent.setup();
    await deschide(u, detaliu());
    await u.click(titlu("Livrare și facturare"));
    const rand = (buton: string) => screen.getByRole("button", { name: buton }).closest(".rand-caseta")!.querySelector("strong")!.textContent;
    expect(rand("Date de facturare diferite")).toBe("Facturare");
    expect(rand("Notă palet")).toBe("Palet");
    expect(rand("Programează livrarea")).toBe("Livrare");
  });

  it("pe calculator casetele raman desfacute, cu documentele in Livrare și facturare", async () => {
    telefon = false;
    const u = userEvent.setup();
    listaComenzi(rand());
    mocks.detaliu.mockResolvedValue({ comanda: detaliu() });
    cu(admin, <Comenzi />);
    await u.click(await screen.findByRole("button", { name: "Deschide ▾" }));
    await screen.findByText("Rest de încasat");
    expect([...document.querySelectorAll(".caseta > h4")].map((h) => h.textContent)).toEqual(["Încasări", "Livrare și facturare", "Statusuri", "Observații", "Retururi", "Aviz de însoțire a mărfii"]);
    expect(document.querySelector(".caseta [hidden]")).toBeNull();
    expect(screen.getByText("Formular Bilka:").closest("section")!.dataset.caseta).toBe("livrare");
  });
});

describe.each(["telefon", "calculator"] as const)("M25 - notarea incasarii, pe %s", (unde) => {
  beforeEach(() => {
    telefon = unde === "telefon";
  });
  const caseta = (c = detaliu(), ruleaza: (f: () => Promise<unknown>) => Promise<void> = async (f) => void (await f())) => render(<CasetaIncasari c={c} ocupat={false} ruleaza={ruleaza} />);
  const deschide = async (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole("button", { name: "+ Notează o încasare" }));
  const suma = () => screen.getByLabelText(/Suma \(lei\)/) as HTMLInputElement;
  const salveaza = () => screen.getByRole("button", { name: /^(Salvează|Se salvează)/ }) as HTMLButtonElement;

  it("restul e sus; „+ Notează o încasare” doar deschide formularul; „Renunță” il inchide, gol, fara sa noteze", async () => {
    const u = userEvent.setup();
    caseta();
    expect(document.querySelector(".rest-incasat")!.textContent).toContain("Rest de încasat2.850,00 lei");
    expect(document.querySelector(".rest-incasat")!.textContent).toContain("încasat 2.000,00 lei din 4.850,00 lei");
    expect(screen.queryByLabelText(/Suma \(lei\)/)).toBeNull();
    await deschide(u);
    await u.type(suma(), "500");
    await u.click(screen.getByRole("button", { name: "Avans" }));
    await u.click(screen.getByRole("button", { name: "Renunță" }));
    expect(screen.queryByLabelText(/Suma \(lei\)/)).toBeNull();
    await deschide(u);
    expect(suma().value).toBe("");
    expect(mocks.incasare).not.toHaveBeenCalled();
  });

  it("butonul spune exact ce se noteaza; cat lipseste ceva, scrie ce; Enter nu noteaza", async () => {
    const u = userEvent.setup();
    caseta();
    await deschide(u);
    expect(salveaza().disabled).toBe(true);
    expect(screen.getByText("Mai lipsește: suma; felul sau ce reprezintă.")).toBeTruthy();
    await u.type(suma(), "2000");
    expect(screen.getByText("Mai lipsește: felul sau ce reprezintă.")).toBeTruthy();
    await u.click(screen.getByRole("button", { name: "Plată parțială" }));
    await u.click(screen.getByRole("button", { name: "numerar" }));
    expect(salveaza().textContent).toBe("Salvează: 2.000,00 lei · numerar");
    expect(salveaza().disabled).toBe(false);
    await u.type(suma(), "{Enter}");
    expect(mocks.incasare).not.toHaveBeenCalled();
    await u.click(salveaza());
    expect(mocks.incasare).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByLabelText(/Suma \(lei\)/)).toBeNull());
  });

  it("doua apasari rapide noteaza o singura incasare", async () => {
    const u = userEvent.setup();
    let gata!: () => void;
    mocks.incasare.mockReturnValue(new Promise<void>((r) => (gata = r)));
    caseta();
    await deschide(u);
    await u.type(suma(), "500");
    await u.click(screen.getByRole("button", { name: "Avans" }));
    const b = salveaza();
    // amandoua in aceeasi clipa, inainte ca butonul sa apuce sa se stinga
    act(() => {
      b.click();
      b.click();
    });
    await u.dblClick(b);
    expect(mocks.incasare).toHaveBeenCalledTimes(1);
    await act(async () => gata());
    expect(mocks.incasare).toHaveBeenCalledTimes(1);
  });

  it("suma peste rest intreaba o data, cu diferenta; „Schimb suma” nu noteaza; „Da” noteaza o data", async () => {
    const u = userEvent.setup();
    caseta();
    await deschide(u);
    await u.type(suma(), "3000");
    await u.click(screen.getByRole("button", { name: "Avans" }));
    await u.click(salveaza());
    const d = screen.getByRole("dialog", { name: "Suma depășește restul" });
    expect(d.textContent).toContain("150,00 lei");
    expect(mocks.incasare).not.toHaveBeenCalled();
    await u.click(within(d).getByRole("button", { name: "Schimb suma" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(suma().value).toBe("3000");
    expect(mocks.incasare).not.toHaveBeenCalled();
    await u.click(salveaza());
    await u.dblClick(screen.getByRole("button", { name: "Da, notează 3.000,00 lei" }));
    expect(mocks.incasare).toHaveBeenCalledTimes(1);
  });

  it("refuzul serverului se vede in formular, iar ce s-a scris ramane", async () => {
    const u = userEvent.setup();
    mocks.incasare.mockRejectedValue(new Error("Refuzat de server"));
    caseta();
    await deschide(u);
    await u.type(suma(), "500");
    await u.click(screen.getByRole("button", { name: "Avans" }));
    await u.click(salveaza());
    expect((await screen.findByRole("alert")).textContent).toBe("Refuzat de server");
    expect(suma().value).toBe("500");
    expect(salveaza().disabled).toBe(false);
  });

  it("incasata integral: fara butonul mare, cu „+ Altă încasare”; fara drept, niciunul", async () => {
    const u = userEvent.setup();
    const integral = { ...rand().incasare, status: "INCASAT" as const, eticheta: "încasat", incasatLei: "4850.00", restLei: "0.00" };
    const { unmount } = caseta(detaliu({}, { incasare: integral }));
    expect(screen.queryByRole("button", { name: "+ Notează o încasare" })).toBeNull();
    await u.click(screen.getByRole("button", { name: "+ Altă încasare" }));
    expect(suma()).toBeTruthy();
    unmount();
    caseta(detaliu({ drepturi: { bani: false } }));
    expect(screen.queryByRole("button", { name: /încasare/i })).toBeNull();
  });
});

describe("textele", () => {
  it("bucata goala nu lasa punct; modelul nu se repeta, dar nimic altceva nu se schimba", () => {
    expect(faraBucatiGoale("T8 · mat 0,5 · · 12 mp + pluvial")).toBe("T8 · mat 0,5 · 12 mp + pluvial");
    expect(faraBucatiGoale("Iberic · mat 0,50 · 3005 · 180 mp")).toBe("Iberic · mat 0,50 · 3005 · 180 mp");
    expect(faraModelDublat("T8 T8 perete 9010 — 5 mp + T18 DR T18 DR acoperiș — 2 mp; coamă")).toBe("T8 perete 9010 — 5 mp + T18 DR acoperiș — 2 mp; coamă");
    expect(faraModelDublat("Iberic Standard 3005 mat 0,50 — 180.481 mp; coamă + pazie 3005 mat")).toBe("Iberic Standard 3005 mat 0,50 — 180.481 mp; coamă + pazie 3005 mat");
    expect(faraModelDublat("T80 T8 perete")).toBe("T80 T8 perete");
  });
  it("„1 formular, netrimis”; „2 formulare, netrimise”", () => {
    expect(textFormulare({ generate: 1, transmise: 0, ultimaTrimitere: null })).toBe("1 formular, netrimis");
    expect(textFormulare({ generate: 2, transmise: 0, ultimaTrimitere: null })).toBe("2 formulare, netrimise");
    expect(textFormulare({ generate: 2, transmise: 1, ultimaTrimitere: null })).toBe("2 formulare, 1 trimis");
    expect(textFormulare({ generate: 0, transmise: 0, ultimaTrimitere: null })).toBe("negenerat încă");
  });
  it("ce lipseste la incasare", () => {
    expect(lipsesteLaIncasare({ suma: "2.000,00", ce: "Avans", data: "2026-12-27" })).toBeNull();
    expect(lipsesteLaIncasare({ suma: "abc", ce: "Avans", data: "2026-12-27" })).toMatch(/nu se înțelege/);
    expect(lipsesteLaIncasare({ suma: "0", ce: "Avans", data: "2026-12-27" })).toMatch(/nu se înțelege/);
    expect(lipsesteLaIncasare({ suma: "10", ce: "Avans", data: "" })).toBe("Mai lipsește: data.");
  });
});
