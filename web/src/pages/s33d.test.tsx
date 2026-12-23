import { useRef, useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfertaDetaliu, ProdusEditor, StareProduse } from "../api";
import { REFERINTE } from "../referinte";
import type { Problema } from "./oferta/probleme";
import { Produse } from "./oferta/Produse";
import { BandaSalt } from "./oferta/BandaSalt";
import { problemaSalt, type Salt } from "./oferta/saltTotal";

// S33, oprirea 3 (docs/MODIFICARI-S33.md v1.3, M21 (d); „Decizii la planul S33” pct. 4 si 5; alegerile 16-18 din
// plan): mesajul de salt al totalului, pe editorul intreg. La iesirea dintr-o casuta de cantitate care avea o
// valoare la intrare si a fost schimbata, salvarea pleaca pe loc (nu dupa 0,6 s), iar daca totalul - sau, la tinta
// „total cu TVA în lei”, costul de achizitie - difera cu peste prag de cat era la intrare, pagina o spune sus, cu
// randul, valorile si sumele. La randurile noi salvarea ramane exact cea automata si mesajul nu apare. Zona B nu
// e printre cantitati. Pragul vine odata cu oferta (din baza); fara prag, mesajul nu apare.
// Serverul e simulat: totalul = o suma fixa + suprafetele si bucatile din ce s-a trimis (cifrele din specificatie).

const mocks = vi.hoisted(() => ({ invelitori: vi.fn(), referinte: vi.fn(), speciale: vi.fn(), pluvial: vi.fn(), cauta: vi.fn(), sipca: vi.fn(), listaImplicita: vi.fn(), echivalente: vi.fn(), salveaza: vi.fn() }));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  return { ...real, apiCatalogEditor: mocks, apiProduseOferta: { ...real.apiProduseOferta, salveaza: mocks.salveaza } };
});

const produs = (id: string, extra: Partial<ProdusEditor>): ProdusEditor => ({ id, cod: id.toUpperCase(), denumire: `Produs ${id}`, um: "BUC", categorie: null, compartiment: "Bilka", grup: "Accesorii", familie: null, varianta: null, optiune: null, finisaj: "mat", grosime: "0,50 mm", sistem: null, treapta: null, desfasurata: null, latimeTotalaM: null, latimeTotalaMm: null, modulCm: null, culoriDisponibile: null, tablaPlana: null, ...extra });
const T18 = produs("t18-mat-50", { grup: "Țiglă metalică", familie: "Țiglă metalică T18", um: "MP", latimeTotalaM: "1.21", denumire: "Țiglă metalică T18 – mat – 0,50 mm" });
const COAMA = produs("coama-mat", { denumire: "Coamă mică" });
const REF = { culori: [{ furnizor: "Bilka", finisaj: "mat", grosime: "0,50 mm", culoare: "7016" }], trepte: [], variante: [], categorii: [], categoriiListe: [], ordineFinisaje: ["mat"] };

const invelitoare = (id: string, mpDirect: string | null) => ({ id, produsId: T18.id, grup: T18.grup, familie: T18.familie, variantaProfil: null, montaj: null, optiune: null, finisaj: "mat", grosime: "0,50 mm", culoare: "7016", latimeTotalaM: "1.21", mpDirect, panotaj: [] });
const nr = (t: unknown) => Number(String(t ?? "0").replace(",", "."));
// „serverul”: 5.242,50 lei ficsi + 65,60 lei / mp la invelitoarea principala + 20 lei / mp la a doua + 100 lei / mp
// la a treia + 49,90 lei / bucata de coama; costul de achizitie = totalul / 1,2
function sumeDin(corp: StareProduse): { total: string; cost: string } {
  const mp = (k: number) => {
    const i = corp.invelitori[k];
    return i ? nr(i.mpDirect) + i.panotaj.reduce((t, p) => t + nr(p.lungimeM) * p.bucati * 1.21, 0) : 0;
  };
  const total = 5242.5 + 65.6 * mp(0) + 20 * mp(1) + 100 * mp(2) + 49.9 * corp.linii.reduce((t, l) => t + nr(l.cantitate), 0);
  return { total: total.toFixed(2), cost: (total / 1.2).toFixed(2) };
}
const cuSume = (o: OfertaDetaliu, s: { total: string; cost: string }): OfertaDetaliu => ({ ...o, preturi: { rezultat: { totaluri: { documentTotalLei: o.tinta.tip === "TOTAL_CU_TVA_LEI" ? "16581.10" : s.total, achizitieContLeiCuTva: s.cost } }, eroare: null } } as unknown as OfertaDetaliu);

// oferta de pornire: 150 mp + 40 mp + o invelitoare fara nimic (pentru randuri noi), 14 coame, un rand in Zona B
// -> 16.581,10 lei (exemplul din specificatie)
function oferta(extra: Partial<OfertaDetaliu> = {}): OfertaDetaliu {
  const o = {
    id: "o1",
    status: "IN_LUCRU",
    poateModifica: true,
    grupaPct: "0",
    precizariZonaB: "",
    tinta: { tip: "ADAOS_PCT", valoare: "20" },
    pragSaltTotal: 20,
    invelitori: [invelitoare("i1", "150"), invelitoare("i2", "40"), invelitoare("i3", null)],
    linii: [{ id: "l1", rubrica: "Accesorii standard", produsId: COAMA.id, cod: COAMA.cod, denumire: COAMA.denumire, um: "BUC", cantitate: "14", invelitoareId: "i1", culoareRal: null, culoareFinisaj: null, culoareGrosime: null, finisaj: "mat", grosime: "0,50 mm", pozitii: [] }],
    produseCatalog: [COAMA],
    randuriGoale: [],
    sipci: [],
    zonaB: [{ denumire: "Transport", um: "buc", cantitate: "1", sumaLei: "300", contineTva: true, preiaInFactura: false }],
    structura: null,
    ...extra,
  } as unknown as OfertaDetaliu;
  return cuSume(o, { total: "16581.10", cost: "13817.58" });
}

let acum: OfertaDetaliu;
// pagina de proba: tine oferta si mesajul, ca pagina ofertei; banda sta deasupra editorului
function Pagina({ initial }: { initial: OfertaDetaliu }) {
  const [o, setO] = useState(initial);
  const [salt, setSalt] = useState<Salt | null>(null);
  const du = useRef<((p: Problema) => void) | null>(null);
  const preia = (noua: OfertaDetaliu) => {
    acum = noua;
    setO(noua);
  };
  return (
    <>
      {salt && <BandaSalt salt={salt} onDu={() => du.current?.(problemaSalt(salt))} onCorect={() => setSalt(null)} />}
      <Produse oferta={o} onOferta={preia} salt={salt} onSalt={setSalt} duLaProblema={du} />
    </>
  );
}

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.invelitori.mockResolvedValue({ produse: [T18] });
  mocks.referinte.mockResolvedValue(REF);
  mocks.speciale.mockResolvedValue({ produse: [] });
  mocks.pluvial.mockResolvedValue({ implicite: [], nerezolvate: [], restul: [] });
  mocks.cauta.mockResolvedValue({ produse: [], total: 0 });
  mocks.sipca.mockResolvedValue({ produse: [] });
  mocks.listaImplicita.mockResolvedValue({ produse: [], nerezolvate: [] });
  mocks.echivalente.mockImplementation(async (_cheie: unknown, produse: string[]) => ({ potriviri: produse.map((produsId) => ({ produsId, fel: "acelasi", produs: null })) }));
  mocks.salveaza.mockImplementation(async (_id: string, corp: StareProduse) => ({ oferta: { ...cuSume(acum, sumeDin(corp)), linii: corp.linii.map((l, k) => ({ id: `s${k}`, rubrica: l.rubrica })) } }));
  Element.prototype.scrollIntoView = vi.fn();
});

const pauza = (ms: number) => new Promise((gata) => setTimeout(gata, ms));
async function deschide(o: OfertaDetaliu = oferta()) {
  const user = userEvent.setup();
  acum = o;
  render(<Pagina initial={o} />);
  await screen.findByLabelText("Cantitate Coamă mică");
  return user;
}
const suprafata = (k: number) => screen.getAllByLabelText("Suprafață directă (mp)")[k] as HTMLInputElement;
const coama = () => screen.getByLabelText("Cantitate Coamă mică") as HTMLInputElement;
const banda = () => document.querySelector<HTMLElement>(".banda-salt");
const textBanda = () => (banda()?.querySelector(".banda-salt-text")?.textContent ?? "").replace(/\s+/g, " ").trim();
// scrie in casuta si iese din ea (Tab)
async function schimba(user: ReturnType<typeof userEvent.setup>, casuta: HTMLInputElement, valoare: string) {
  await user.click(casuta);
  await user.clear(casuta);
  if (valoare) await user.type(casuta, valoare);
  await user.tab();
}
// salvarea a plecat pe loc: e vazuta la mult sub cele 0,6 s ale salvarii automate
async function plecataPeLoc(deCateOri: number) {
  const t0 = performance.now();
  await waitFor(() => expect(mocks.salveaza).toHaveBeenCalledTimes(deCateOri), { timeout: 350, interval: 10 });
  expect(performance.now() - t0).toBeLessThan(350);
}
const trimis = (k: number): StareProduse => mocks.salveaza.mock.calls[k][1] as StareProduse;

describe("M21 (d) - mesajul de salt al totalului, pe editor", () => {
  it("cantitate existentă mărită peste prag (Coamă mică 14 → 140): salvarea pleacă pe loc, mesajul spune rândul, valorile și totalurile", async () => {
    const user = await deschide();
    expect(banda()).toBeNull();
    await schimba(user, coama(), "140");
    await plecataPeLoc(1);
    await waitFor(() => expect(banda()).not.toBeNull());
    expect(textBanda()).toBe("Totalul a crescut cu 38 % după ultima schimbare — Coamă mică: 14 → 140 buc (16.581,10 → 22.868,50 lei). Verifică rândul.");
    // ce e scos in evidenta, ca in simulare
    expect([...banda()!.querySelectorAll("strong")].map((s) => s.textContent)).toEqual(["Totalul a crescut cu 38 %", "Coamă mică: 14 → 140 buc"]);
    expect(screen.getByRole("button", { name: /Du-mă la rând/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "E corect" })).toBeInTheDocument();
    // nu opreste nimic: oferta e salvata, cu valoarea noua
    expect(trimis(0).linii[0].cantitate).toBe("140");
    expect(mocks.salveaza).toHaveBeenCalledTimes(1);
  });

  it("în jos (suprafața 150,00 → 15,00 mp): „Totalul a scăzut cu 53 %”", async () => {
    const user = await deschide();
    await schimba(user, suprafata(0), "15");
    await plecataPeLoc(1);
    await waitFor(() => expect(banda()).not.toBeNull());
    expect(textBanda()).toBe("Totalul a scăzut cu 53 % după ultima schimbare — Învelitoare principală: 150,00 → 15,00 mp (16.581,10 → 7.725,10 lei). Verifică rândul.");
  });

  it("ținta „total cu TVA în lei”: aceeași schimbare → mesajul despre costul de achiziție, cu totalul neschimbat", async () => {
    const user = await deschide(oferta({ tinta: { tip: "TOTAL_CU_TVA_LEI", valoare: "16581.10" } }));
    await schimba(user, coama(), "140");
    await plecataPeLoc(1);
    await waitFor(() => expect(banda()).not.toBeNull());
    expect(textBanda()).toBe("Costul de achiziție a crescut cu 38 % după ultima schimbare — Coamă mică: 14 → 140 buc (13.817,58 → 19.057,08 lei); totalul rămâne cel discutat. Verifică rândul.");
    expect(acum.preturi!.rezultat!.totaluri.documentTotalLei).toBe("16581.10");
  });

  it("sub prag: salvarea pleacă tot pe loc, dar nu apare nimic", async () => {
    const user = await deschide();
    await schimba(user, coama(), "16");
    await plecataPeLoc(1);
    await pauza(60);
    expect(banda()).toBeNull();
  });

  it("valoarea lăsată cum era: nu pleacă nicio salvare", async () => {
    const user = await deschide();
    await user.click(coama());
    await user.tab();
    await schimba(user, coama(), "14");
    await pauza(750);
    expect(mocks.salveaza).not.toHaveBeenCalled();
    expect(banda()).toBeNull();
  });

  it("rând nou (căsuțe goale la intrare): salvarea rămâne cea automată, la 0,6 s — și nu apare nimic, oricât ar sări totalul", async () => {
    const user = await deschide();
    const lungime = screen.getAllByLabelText("Lungime poziția 1")[0] as HTMLInputElement;
    const bucati = screen.getAllByLabelText("Bucăți poziția 1")[0] as HTMLInputElement;
    expect(lungime.value).toBe("");
    await user.click(lungime);
    await user.type(lungime, "5");
    await user.click(bucati);
    await user.type(bucati, "100");
    await user.tab();
    // la iesirea din casuta nu pleaca nimic pe loc
    await pauza(300);
    expect(mocks.salveaza).not.toHaveBeenCalled();
    // ... pleaca salvarea automata, o singura data, cu randul intreg
    await waitFor(() => expect(mocks.salveaza).toHaveBeenCalledTimes(1), { timeout: 1500 });
    expect(trimis(0).invelitori[2].panotaj).toEqual([{ lungimeM: "5", bucati: 100 }]);
    await pauza(60);
    // totalul a sarit de la 16.581,10 la 77.081,10 lei - rand nou, niciun mesaj
    expect(acum.preturi!.rezultat!.totaluri.documentTotalLei).toBe("77081.10");
    expect(banda()).toBeNull();
    expect(mocks.salveaza).toHaveBeenCalledTimes(1);
  });

  it("ștergerea (căsuța golită): nimic, deși totalul scade cu peste prag", async () => {
    const user = await deschide();
    await schimba(user, suprafata(0), "");
    await waitFor(() => expect(mocks.salveaza).toHaveBeenCalled(), { timeout: 1500 });
    await pauza(60);
    expect(Number(acum.preturi!.rezultat!.totaluri.documentTotalLei)).toBeLessThan(16581.1 * 0.8);
    expect(banda()).toBeNull();
  });

  it("Zona B nu e printre cantități: căsuța ei nu grăbește salvarea și nu dă mesaj", async () => {
    const user = await deschide();
    const zonaB = screen.getByLabelText("Cantitate zona B rândul 1") as HTMLInputElement;
    expect(zonaB.dataset.saltLoc).toBeUndefined();
    await schimba(user, zonaB, "100");
    await pauza(300);
    expect(mocks.salveaza).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.salveaza).toHaveBeenCalledTimes(1), { timeout: 1500 });
    await pauza(60);
    expect(banda()).toBeNull();
    // celelalte casute de cantitate isi spun locul, numele si unitatea
    expect(coama().dataset).toMatchObject({ saltNume: "Coamă mică", saltUm: "buc" });
    expect(suprafata(0).dataset).toMatchObject({ saltNume: "Învelitoare principală", saltUm: "mp" });
    expect(suprafata(1).dataset).toMatchObject({ saltNume: "Învelitoare secundară 2", saltUm: "mp" });
    expect((screen.getAllByLabelText("Lungime poziția 1")[0] as HTMLInputElement).dataset).toMatchObject({ saltNume: "Învelitoare secundară 3, poziția 1", saltUm: "m" });
    expect(new Set([coama(), suprafata(0), suprafata(1)].map((c) => c.dataset.saltLoc)).size).toBe(3);
  });

  it("„E corect” îl închide; valoarea rămâne cea scrisă", async () => {
    const user = await deschide();
    await schimba(user, coama(), "140");
    await waitFor(() => expect(banda()).not.toBeNull());
    await user.click(screen.getByRole("button", { name: "E corect" }));
    expect(banda()).toBeNull();
    expect(coama().value).toBe("140");
    await pauza(700);
    expect(mocks.salveaza).toHaveBeenCalledTimes(1);
  });

  it("corectarea îl închide: același rând pus la loc (140 → 14) nu e „o scădere de 27 %”", async () => {
    const user = await deschide();
    await schimba(user, coama(), "140");
    await waitFor(() => expect(banda()).not.toBeNull());
    await schimba(user, coama(), "14");
    await plecataPeLoc(2);
    await waitFor(() => expect(banda()).toBeNull());
    expect(acum.preturi!.rezultat!.totaluri.documentTotalLei).toBe("16581.10");
  });

  it("același rând schimbat din nou, cu saltul rămas: mesajul se aduce la zi (14 → 150, față de totalul dinaintea saltului)", async () => {
    const user = await deschide();
    await schimba(user, coama(), "140");
    await waitFor(() => expect(banda()).not.toBeNull());
    await schimba(user, coama(), "150");
    await waitFor(() => expect(textBanda()).toContain("Coamă mică: 14 → 150 buc"));
    expect(textBanda()).toBe("Totalul a crescut cu 41 % după ultima schimbare — Coamă mică: 14 → 150 buc (16.581,10 → 23.367,50 lei). Verifică rândul.");
  });

  it("al doilea salt, pe alt rând, îl înlocuiește pe primul", async () => {
    const user = await deschide();
    await schimba(user, coama(), "140");
    await waitFor(() => expect(textBanda()).toContain("Coamă mică"));
    await schimba(user, suprafata(0), "15");
    await waitFor(() => expect(textBanda()).toContain("Învelitoare principală"));
    expect(textBanda()).toBe("Totalul a scăzut cu 39 % după ultima schimbare — Învelitoare principală: 150,00 → 15,00 mp (22.868,50 → 14.012,50 lei). Verifică rândul.");
    expect(document.querySelectorAll(".banda-salt")).toHaveLength(1);
  });

  it("pragul vine din date: cu alt prag se judecă altfel; fără prag (fără rând activ în listă), mesajul nu apare", async () => {
    let user = await deschide(oferta({ pragSaltTotal: 60 }));
    await schimba(user, coama(), "140");
    await plecataPeLoc(1);
    await pauza(60);
    expect(banda()).toBeNull();
    document.body.innerHTML = "";
    mocks.salveaza.mockClear();

    user = await deschide(oferta({ pragSaltTotal: null }));
    await schimba(user, coama(), "140");
    await plecataPeLoc(1);
    await pauza(60);
    expect(banda()).toBeNull();
    document.body.innerHTML = "";
    mocks.salveaza.mockClear();

    // pragul 5 %: si o schimbare mica (14 → 40 buc, +8 %) da mesaj
    user = await deschide(oferta({ pragSaltTotal: 5 }));
    await schimba(user, coama(), "40");
    await waitFor(() => expect(banda()).not.toBeNull());
    expect(textBanda()).toContain("Totalul a crescut cu 8 %");
  });

  it("salvarea refuzată: nimic de comparat, niciun mesaj", async () => {
    mocks.salveaza.mockRejectedValue(new Error("Cantitatea nu e bună"));
    const user = await deschide();
    await schimba(user, coama(), "140");
    await plecataPeLoc(1);
    await pauza(60);
    expect(banda()).toBeNull();
  });

  it("ceva nesalvat la intrarea în căsuță (un rând nou scris chiar înainte): pleacă întâi el, singur — saltul se pune pe rândul bun", async () => {
    const user = await deschide();
    const lungime = screen.getAllByLabelText("Lungime poziția 1")[0] as HTMLInputElement;
    const bucati = screen.getAllByLabelText("Bucăți poziția 1")[0] as HTMLInputElement;
    await user.click(lungime);
    await user.type(lungime, "2");
    await user.click(bucati);
    await user.type(bucati, "10");
    // direct in casuta coamei (randul nou e inca nesalvat), schimbata si parasita
    await schimba(user, coama(), "140");
    await plecataPeLoc(2);
    // prima salvare: randul nou, fara schimbarea coamei; a doua: si coama
    expect(trimis(0).invelitori[2].panotaj).toEqual([{ lungimeM: "2", bucati: 10 }]);
    expect(trimis(0).linii[0].cantitate).toBe("14");
    expect(trimis(1).linii[0].cantitate).toBe("140");
    await waitFor(() => expect(banda()).not.toBeNull());
    // totalul „de la intrare” e cel cu randul nou (16.581,10 + 2 × 10 × 1,21 × 100 = 19.001,10)
    expect(textBanda()).toBe("Totalul a crescut cu 33 % după ultima schimbare — Coamă mică: 14 → 140 buc (19.001,10 → 25.288,50 lei). Verifică rândul.");
    await pauza(700);
    expect(mocks.salveaza).toHaveBeenCalledTimes(2);
  });

  it("„Du-mă la rând” pune cursorul în căsuța rândului", async () => {
    const user = await deschide();
    await schimba(user, coama(), "140");
    await waitFor(() => expect(banda()).not.toBeNull());
    expect(document.activeElement).not.toBe(coama());
    await user.click(screen.getByRole("button", { name: /Du-mă la rând/ }));
    await waitFor(() => expect(document.activeElement).toBe(coama()));
    // mesajul ramane pana la corectare sau „E corect”
    expect(banda()).not.toBeNull();
  });
});

// „Decizii la planul S33” pct. 10, ultimul rand: paza - o casuta de cantitate adaugata mai tarziu in editor nu
// ramane, pe tacute, fara mesajul de salt. Se citesc sursele (toate locurile in care e folosita casuta, si cele
// care nu sunt pe ecran la oferta de proba) si, pe langa ele, ecranul ofertei de proba.
describe("M21 (d) - paza: toate căsuțele de cantitate din editor poartă legătura mesajului de salt, în afară de Zona B", () => {
  const surse = import.meta.glob<string>("../**/*.tsx", { query: "?raw", import: "default", eager: true });
  const folosiri = Object.entries(surse)
    .filter(([f]) => !/\.test\./.test(f) && !f.endsWith("/CasutaCantitate.tsx"))
    .flatMap(([f, text]) => (text.match(/<CasutaCantitate\b[\s\S]*?\/>/g) ?? []).map((cod) => ({ fisier: f.replace(/^.*\//, ""), cod })));
  const eticheta = (cod: string) => /eticheta=(\{`[^`]*`\}|"[^"]*")/.exec(cod)?.[1] ?? cod.slice(0, 80);

  it("în surse: fiecare folosire a căsuței de cantitate își dă numele și unitatea pentru mesaj; cele două din Zona B nu", () => {
    // paza pazei: sursele chiar au fost citite (15 casute la oprirea 3 + cea a produselor ramase fara culoare + 2 in Zona B)
    expect(folosiri.length).toBeGreaterThanOrEqual(18);
    const zonaB = folosiri.filter((x) => x.fisier === "ZonaB.tsx");
    expect(zonaB).toHaveLength(2);
    expect(zonaB.filter((x) => /\bsalt=/.test(x.cod))).toEqual([]);
    const faraLegatura = folosiri.filter((x) => x.fisier !== "ZonaB.tsx" && !/\bsalt=\{\{\s*nume:[\s\S]*\bum:/.test(x.cod));
    expect(faraLegatura.map((x) => `${x.fisier}: ${eticheta(x.cod)}`)).toEqual([]);
  });

  it("pe ecran: toate căsuțele de cantitate ale ofertei de probă au locul, numele și unitatea; cele din Zona B nu", async () => {
    await deschide();
    const casute = [...document.querySelectorAll<HTMLInputElement>("input.casuta-cantitate")];
    const dinZonaB = casute.filter((c) => c.dataset.grup === "zonaB");
    expect(dinZonaB).toHaveLength(2);
    expect(dinZonaB.filter((c) => c.dataset.saltLoc !== undefined)).toEqual([]);
    const restul = casute.filter((c) => c.dataset.grup !== "zonaB");
    expect(restul.length).toBeGreaterThanOrEqual(6);
    expect(restul.filter((c) => !c.dataset.saltLoc || !c.dataset.saltNume || !c.dataset.saltUm).map((c) => c.getAttribute("aria-label"))).toEqual([]);
    // locurile sunt diferite intre ele: „Du-mă la rând” gaseste o singura casuta
    expect(new Set(restul.map((c) => c.dataset.saltLoc)).size).toBe(restul.length);
  });
});

describe("M21 (d) - pragul în Referințe", () => {
  it("lista „prag_salt_total” se poate alege în „Liste de opțiuni”, iar descrierea spune ce e și că rândul dezactivat oprește mesajul", () => {
    const liste = REFERINTE.find((r) => r.cheie === "optiuni-liste")!;
    const coloana = liste.coloane.find((c) => c.cheie === "lista")!;
    expect((coloana.optiuni ?? []).map((o) => o.valoare)).toContain("prag_salt_total");
    expect(liste.descriere).toMatch(/prag_salt_total/);
    expect(liste.descriere).toMatch(/un singur rând/);
    expect(liste.descriere).toMatch(/dezactivat/);
  });
});
