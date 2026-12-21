import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentOferta, OfertaDetaliu, ProdusEditor, StructuraOferta } from "../../api";
import { RezultatPeScurt } from "./Benzi";
import { culoriInComanda } from "./culori";
import { Documente } from "./Documente";
import { mentiuneOfertaVeche, totaluriOfertaVeche } from "./ofertaVeche";
import { PoartaTransmisa, TEXT_TRANSMISA, useAcordTransmisa } from "./Transmisa";
import { RUBRICI, sectiuneaLiniei, stareGoala, type InvelitoareUI, type LinieUI, type StareEditor } from "./editor";
import { oprireaOfertei, textOprire } from "./file";
import { problemeEditor, type Problema } from "./probleme";
import { cheiePotrivire, type Potrivire } from "./schimbareCheie";
import { Structura } from "./Structura";

// S31, oprirea 3 (docs/MODIFICARI-S31.md v1.8, „Decizii la planul S31” pct. 9 si 14; docs/CERERI-BUG-S25.md):
// - BUG-34 (a): pe o oferta oprita, randul de jos al filei Produse (si rezultatul din fila Preturi) spune ce o
//   opreste, nu „Oferta se poate comanda”; (b) in randul „Culori în comandă”, finisajul sta langa „învelitoare”.
// - BUG-32 si M21 (c): in lista de documente, PDF-ul generat inainte de o modificare poarta „generat pe oferta
//   veche” si, cand isi tine minte totalul, totalul de pe el fata de cel de acum; mentiunea „transmis” ramane.
// - M19: pe oferta transmisa clientului, prima modificare intreaba o data - „Creează variantă” / „Modific aici”.

const mocks = vi.hoisted(() => ({ lista: vi.fn() }));
vi.mock("../../api", async (original) => {
  const real = await original<typeof import("../../api")>();
  return { ...real, apiDocumente: { ...real.apiDocumente, lista: mocks.lista } };
});

const produs = (id: string, extra: Partial<ProdusEditor>): ProdusEditor => ({
  id,
  cod: id.toUpperCase(),
  denumire: `Produs ${id}`,
  um: "BUC",
  categorie: null,
  compartiment: "Bilka",
  grup: "Accesorii",
  familie: null,
  varianta: null,
  optiune: null,
  finisaj: "mat",
  grosime: "0,50 mm",
  sistem: null,
  treapta: null,
  desfasurata: null,
  latimeTotalaM: null,
  latimeTotalaMm: null,
  modulCm: null,
  culoriDisponibile: null,
  tablaPlana: null,
  ...extra,
});
const BORD_MAT = produs("bord-mat", { denumire: "Bordură – mat – 0,50 mm" });
const BORD_LUC = produs("bord-luc", { denumire: "Bordură – lucios – 0,50 mm", finisaj: "lucios" });

const INV = "inv-1";
const invelitoare = (extra: Partial<InvelitoareUI> = {}): InvelitoareUI => ({ ...stareGoala().invelitori[0], cheie: INV, produsId: "t18-mat-50", furnizor: "Bilka", tip: "Țiglă metalică", model: "T18", finisaj: "mat", grosime: "0,50 mm", culoare: "RAL 7016", latimeTotalaM: "1.21", panotaj: [{ lungimeM: "2,00", bucati: "10" }], ...extra });
const legata = (cheie: string, p: ProdusEditor, cantitate: string): LinieUI => ({ cheie, rubrica: RUBRICI.standard, produs: p, cantitate, invelitoare: INV, culoare: null, pozitii: null, sectiune: sectiuneaLiniei(RUBRICI.standard, INV, null), dinLista: true });
const stare = (linii: LinieUI[], inv: Partial<InvelitoareUI> = {}): StareEditor => ({ ...stareGoala(), invelitori: [invelitoare(inv)], linii });

const structura = (comandabil = true): { rezultat: StructuraOferta; eroare: null } => ({
  rezultat: {
    cantitati: { invelitori: [{ id: "i1", mp: "24.200", mpPanotaj: "24.200", mpDirect: "0.000", coli: 10, integralPanotata: comandabil }], accesoriiMl: [], sipci: [] },
    comandabil: { da: comandabil, motive: comandabil ? [] : ["învelitoarea 1 are suprafață directă"] },
    linii: [],
    pachete: [],
    formulareBilka: [],
    textFormulare: "Se va genera 1 formular Bilka: F1 — T18 mat 0,50",
    avertizari: [],
  } as unknown as StructuraOferta,
  eroare: null,
});

// ce stie pagina despre fila Produse (ca in Produse.tsx): refuzul salvarii, randurile incomplete, oprirea cu motiv
const dinProbleme = (p: Problema[]) => {
  const incomplete = p.filter((x) => x.fel === "incomplet" && !x.motiv);
  return { refuz: p.find((x) => x.fel === "refuz") ?? null, incomplet: incomplete[0] ?? null, nrIncomplete: incomplete.length, oprire: p.find((x) => x.fel === "incomplet" && x.motiv) ?? null };
};

describe("BUG-34 (a) - „Oferta se poate comanda” doar cand nimic nu o opreste", () => {
  it("fara culoare, accesorii pe alta cheie, rand incomplet: oprirea poarta numele de pe marcajul de sus si duce la loc", () => {
    const faraCuloare = oprireaOfertei(dinProbleme(problemeEditor(stare([], { culoare: "" }))));
    expect(faraCuloare?.nume).toBe("învelitoare fără culoare");
    expect(faraCuloare?.problema.motiv).toBe("invelitoare-fara-culoare");

    const peLucios: Map<string, Potrivire> = new Map([[cheiePotrivire({ finisaj: "lucios", grosime: "0,50 mm" }, "bord-mat"), { fel: "echivalent", produs: BORD_LUC }]]);
    const altaCheie = oprireaOfertei(dinProbleme(problemeEditor(stare([legata("a", BORD_MAT, "4")], { produsId: "t18-lucios-50", finisaj: "lucios" }), peLucios)));
    expect(altaCheie?.nume).toBe("accesorii pe altă cheie");

    // lungime fara bucati: rand incomplet (S29b)
    const incomplet = oprireaOfertei(dinProbleme(problemeEditor(stare([], { panotaj: [{ lungimeM: "2,00", bucati: "10" }, { lungimeM: "3,00", bucati: "" }] }))));
    expect(incomplet?.nume).toBe("1 rând incomplet");
    expect(incomplet?.problema.fel).toBe("incomplet");

    // nimic de corectat: nicio oprire
    expect(oprireaOfertei(dinProbleme(problemeEditor(stare([legata("a", BORD_MAT, "4")]))))).toBeNull();
    // salvarea refuzata e prima (nimic din ce s-a scris nu e in oferta)
    const refuz: Problema = { fel: "refuz", text: "Lungimea „5,” nu e terminată", rubrica: "invelitori", selector: null };
    expect(oprireaOfertei({ refuz, incomplet: null, nrIncomplete: 0, oprire: null })?.nume).toBe("oferta nu e salvată");
    expect(textOprire("accesorii pe altă cheie")).toBe("Oferta e oprită: accesorii pe altă cheie — statusul și documentele nu merg până e corectat.");
  });

  it("randul de jos al filei Produse: cu oprire spune oprirea (cu clic spre loc) si pastreaza numarul de formulare; fara oprire, „Oferta se poate comanda.”", async () => {
    const u = userEvent.setup();
    const du = vi.fn();
    const { rerender } = render(<RezultatPeScurt structura={structura()} oprire={{ nume: "accesorii pe altă cheie", onDu: du }} onMergiLaPreturi={() => undefined} />);
    expect(screen.queryByText(/Oferta se poate comanda/)).toBeNull();
    const buton = screen.getByRole("button", { name: /Oferta e oprită: accesorii pe altă cheie/ });
    expect(buton.closest(".rand-rezultat-scurt")).toHaveTextContent("Oferta e oprită: accesorii pe altă cheie — statusul și documentele nu merg până e corectat. Se va genera 1 formular Bilka.");
    await u.click(buton);
    expect(du).toHaveBeenCalledTimes(1);

    // dupa corectare
    rerender(<RezultatPeScurt structura={structura()} oprire={null} onMergiLaPreturi={() => undefined} />);
    expect(screen.getByText("Oferta se poate comanda.")).toBeInTheDocument();
    expect(screen.queryByText(/Oferta e oprită/)).toBeNull();
    expect(screen.getByText(/Se va genera 1 formular Bilka\./)).toBeInTheDocument();
  });

  it("oferta oprita care nici nu e integral in lungimi × bucati: raman amandoua, fara „se poate comanda”", () => {
    render(<RezultatPeScurt structura={structura(false)} oprire={{ nume: "învelitoare fără culoare", onDu: () => undefined }} onMergiLaPreturi={() => undefined} />);
    expect(screen.getByRole("button", { name: /Oferta e oprită: învelitoare fără culoare/ })).toBeInTheDocument();
    expect(screen.getByText("Nu se poate comanda:")).toBeInTheDocument();
    expect(screen.queryByText(/Oferta se poate comanda/)).toBeNull();
  });

  it("rezultatul din fila Prețuri și documente spune la fel: oprirea in locul lui „Oferta se poate comanda”", async () => {
    const u = userEvent.setup();
    const du = vi.fn();
    const { rerender } = render(<Structura structura={structura()} oprire={{ nume: "1 rând incomplet", onDu: du }} />);
    expect(screen.queryByText(/Oferta se poate comanda/)).toBeNull();
    expect(screen.getByText(/Oferta e oprită: 1 rând incomplet — statusul și documentele nu merg până e corectat\./)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Du-mă acolo →" }));
    expect(du).toHaveBeenCalledTimes(1);
    rerender(<Structura structura={structura()} oprire={null} />);
    expect(screen.getByText(/Oferta se poate comanda: fiecare învelitoare e integral în lungimi × bucăți\./)).toBeInTheDocument();
  });
});

describe("BUG-34 (b) - „Culori în comandă”: finisajul sta langa „învelitoare”", () => {
  const l = (rubrica: string, invelitoareId: string | null, culoareRal: string | null) => ({ rubrica, invelitoareId, culoareRal });
  const oferta = (invelitori: unknown[], linii: unknown[]) => ({ invelitori, linii }) as unknown as OfertaDetaliu;

  it("invelitoare Grande Mat RAL 7016 + sistem pluvial RAL 7016 + sipca RAL 8017: finisajul apare doar langa „învelitoare”", () => {
    const inv = { id: "i1", culoare: "RAL 7016", finisaj: "Grande Mat" };
    expect(culoriInComanda(oferta([inv], [l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 7016"), l(RUBRICI.sipca, null, "8017")]))).toBe("Culori în comandă: învelitoare (Grande Mat), accesorii și sistem pluvial RAL 7016 · șipcă RAL 8017");
    expect(culoriInComanda(oferta([inv], [l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 3011")]))).toBe("Culori în comandă: învelitoare (Grande Mat) și accesorii RAL 7016 · sistem pluvial RAL 3011");
  });

  it("invelitoarea secundara isi poarta finisajul ei; o singura culoare: randul nu apare", () => {
    const invelitori = [
      { id: "i1", culoare: "RAL 7016", finisaj: "mat" },
      { id: "i2", culoare: "RAL 8017", finisaj: "lucios" },
    ];
    expect(culoriInComanda(oferta(invelitori, [l(RUBRICI.standard, "i1", null)]))).toBe("Culori în comandă: învelitoare (mat) și accesorii RAL 7016 · învelitoare secundară (lucios) RAL 8017");
    expect(culoriInComanda(oferta([invelitori[0]], [l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 7016")]))).toBeNull();
  });
});

describe("BUG-32 si M21 (c) - PDF-ul generat pe oferta veche, cu totalul de pe el fata de cel de acum", () => {
  const doc = (peste: Partial<DocumentOferta>): DocumentOferta => ({ id: "d", tip: "OFERTA", eticheta: "Ofertă", versiune: 1, nume: "X-0001.pdf", marime: 1024, pagini: 2, generatLa: "2026-12-21T10:00:00Z", generatDe: "Agent", transmisLa: null, canal: null, formularNr: null, avertizari: null, ...peste });

  it("textul: cele doua totaluri si diferenta (14.200 -> 16.040: +1.840,00 lei · +13 %); acelasi total = „total neschimbat”; fara total tinut minte = doar marcajul", () => {
    expect(mentiuneOfertaVeche(doc({ peOfertaVeche: true, totalPeDocument: "14200.00", totalAcum: "16040.00" }))).toBe("⚠ generat pe oferta veche · pe document: 14.200,00 lei · acum: 16.040,00 lei (+1.840,00 lei · +13 %)");
    // totalul a scazut
    expect(totaluriOfertaVeche(doc({ peOfertaVeche: true, totalPeDocument: "16040.00", totalAcum: "14200.00" }))).toBe("pe document: 16.040,00 lei · acum: 14.200,00 lei (−1.840,00 lei · −11 %)");
    // diferenta mica: procentul nu se rotunjeste la „0 %”
    expect(totaluriOfertaVeche(doc({ peOfertaVeche: true, totalPeDocument: "14200.00", totalAcum: "14212.00" }))).toBe("pe document: 14.200,00 lei · acum: 14.212,00 lei (+12,00 lei · sub 1 %)");
    expect(mentiuneOfertaVeche(doc({ peOfertaVeche: true, totalPeDocument: "14200.00", totalAcum: "14200.00" }))).toBe("⚠ generat pe oferta veche · total neschimbat");
    // document generat inainte de S31, oprirea 3: fara total -> doar marcajul
    expect(mentiuneOfertaVeche(doc({ peOfertaVeche: true, totalPeDocument: null, totalAcum: null }))).toBe("⚠ generat pe oferta veche");
    // nemarcat: nimic, chiar daca ar avea totaluri
    expect(mentiuneOfertaVeche(doc({ peOfertaVeche: false, totalPeDocument: "14200.00", totalAcum: "16040.00" }))).toBeNull();
    expect(mentiuneOfertaVeche(doc({}))).toBeNull();
  });

  it("lista de documente a ofertei: randul marcat isi arata totalurile; cel transmis si depasit arata ambele mentiuni; cel la zi, nimic", async () => {
    mocks.lista.mockResolvedValue({
      tipuriPermise: ["OFERTA", "REZUMAT"],
      documente: [
        doc({ id: "nou", nume: "X-0001-nou.pdf" }),
        doc({ id: "vechi", nume: "X-0001-vechi.pdf", peOfertaVeche: true, totalPeDocument: "14200.00", totalAcum: "16040.00", transmisLa: "2026-12-20T09:00:00Z", canal: "WHATSAPP" }),
        doc({ id: "acelasi", tip: "REZUMAT", eticheta: "Rezumat", nume: "X-0001-rezumat.pdf", peOfertaVeche: true, totalPeDocument: "16040.00", totalAcum: "16040.00" }),
        doc({ id: "fara", nume: "X-0001-demult.pdf", peOfertaVeche: true, totalPeDocument: null, totalAcum: null }),
      ],
    });
    const oferta = { id: "o1", updatedAt: "x", status: "TRANSMISA", poateModifica: true, invelitori: [{}], linii: [] } as unknown as OfertaDetaliu;
    render(<Documente oferta={oferta} reincarca={0} mentiuni="" />);
    const rand = async (nume: string) => (await screen.findByText(new RegExp(nume))).closest("tr") as HTMLElement;
    const vechi = await rand("X-0001-vechi.pdf");
    expect(within(vechi).getByText("⚠ generat pe oferta veche · pe document: 14.200,00 lei · acum: 16.040,00 lei (+1.840,00 lei · +13 %)")).toBeInTheDocument();
    // mentiunea „transmis” ramane langa marcaj
    expect(within(vechi).getByText(/WhatsApp · /)).toBeInTheDocument();
    expect(within(await rand("X-0001-rezumat.pdf")).getByText("⚠ generat pe oferta veche · total neschimbat")).toBeInTheDocument();
    expect(within(await rand("X-0001-demult.pdf")).getByText("⚠ generat pe oferta veche")).toBeInTheDocument();
    expect(within(await rand("X-0001-nou.pdf")).queryByText(/generat pe oferta veche/)).toBeNull();
    // nimic nu e oprit: documentul vechi ramane de deschis
    expect(within(vechi).getByRole("link", { name: "Ofertă" })).toHaveAttribute("href", expect.stringContaining("/documente/vechi"));
  });
});

describe("M19 - oferta transmisa: la prima modificare softul intreaba o data", () => {
  let modificari: string[];
  beforeEach(() => {
    modificari = [];
  });
  // un camp de cantitate legat la poarta, ca randurile editorului: modificarea trece prin „cuAcord”
  function Cantitate({ renunta, cheie }: { renunta?: () => void; cheie?: string }) {
    const cuAcord = useAcordTransmisa();
    const [v, setV] = useState("10");
    return (
      <input
        aria-label="Cantitate"
        value={v}
        onChange={(e) => {
          const nou = e.target.value;
          cuAcord(
            () => {
              modificari.push(nou);
              setV(nou);
            },
            { renunta, cheie },
          );
        }}
      />
    );
  }
  const intrebarea = () => screen.findByRole("dialog", { name: "Oferta a fost transmisă clientului" });

  it("oferta „Transmisă”: prima modificare de cantitate aduce intrebarea; „Modific aici” face modificarea si nu mai intreaba a doua oara", async () => {
    const u = userEvent.setup();
    const varianta = vi.fn();
    render(
      <PoartaTransmisa ofertaId="o1" transmisa onVarianta={varianta}>
        <Cantitate />
      </PoartaTransmisa>,
    );
    const camp = screen.getByLabelText("Cantitate") as HTMLInputElement;
    await u.type(camp, "5");
    const fereastra = await intrebarea();
    expect(within(fereastra).getByText("Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?")).toBeInTheDocument();
    expect(TEXT_TRANSMISA).toBe("Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?");
    expect(within(fereastra).getAllByRole("button").map((b) => b.textContent)).toEqual(["Creează variantă", "Modific aici"]);
    // pana la raspuns, nimic nu s-a schimbat
    expect(camp.value).toBe("10");
    expect(modificari).toEqual([]);

    await u.click(within(fereastra).getByRole("button", { name: "Modific aici" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(camp.value).toBe("105");
    // cursorul se intoarce in camp si se lucreaza mai departe, fara a doua intrebare
    await waitFor(() => expect(camp).toHaveFocus());
    await u.type(camp, "0");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(camp.value).toBe("1050");
    expect(varianta).not.toHaveBeenCalled();
  });

  it("„Creează variantă”: modificarea inceputa nu se aplica, se cere varianta, iar campul scris revine", async () => {
    const u = userEvent.setup();
    const varianta = vi.fn();
    const renunta = vi.fn();
    render(
      <PoartaTransmisa ofertaId="o1" transmisa onVarianta={varianta}>
        <Cantitate renunta={renunta} />
      </PoartaTransmisa>,
    );
    const camp = screen.getByLabelText("Cantitate") as HTMLInputElement;
    await u.type(camp, "5");
    await u.click(within(await intrebarea()).getByRole("button", { name: "Creează variantă" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(camp.value).toBe("10");
    expect(modificari).toEqual([]);
    expect(varianta).toHaveBeenCalledTimes(1);
    expect(renunta).toHaveBeenCalledTimes(1);
    // daca omul ramane pe oferta transmisa (varianta n-a pornit), urmatoarea modificare intreaba din nou
    await u.type(camp, "7");
    expect(await intrebarea()).toBeInTheDocument();
  });

  it("modificarea pornita cu Enter nu raspunde ea insasi la intrebare: niciun buton nu are cursorul", async () => {
    const u = userEvent.setup();
    const varianta = vi.fn();
    function Pret() {
      const cuAcord = useAcordTransmisa();
      return <input aria-label="Adaos" defaultValue="20" onKeyDown={(e) => e.key === "Enter" && cuAcord(() => modificari.push("adaos"))} />;
    }
    render(
      <PoartaTransmisa ofertaId="o1" transmisa onVarianta={varianta}>
        <Pret />
      </PoartaTransmisa>,
    );
    await u.type(screen.getByLabelText("Adaos"), "{Enter}");
    const fereastra = await intrebarea();
    for (const b of within(fereastra).getAllByRole("button")) expect(b).not.toHaveFocus();
    expect(fereastra.querySelector(".dialog")).toHaveFocus();
    // inca un Enter (tasta tinuta apasata): tot fara raspuns
    await u.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Oferta a fost transmisă clientului" })).toBeInTheDocument();
    expect(varianta).not.toHaveBeenCalled();
    expect(modificari).toEqual([]);
  });

  it("oferta „În lucru”, netransmisa: nicio intrebare", async () => {
    const u = userEvent.setup();
    render(
      <PoartaTransmisa ofertaId="o1" transmisa={false} onVarianta={() => undefined}>
        <Cantitate />
      </PoartaTransmisa>,
    );
    await u.type(screen.getByLabelText("Cantitate"), "5");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(modificari).toEqual(["105"]);
  });

  it("aceeasi modificare ceruta de doua ori cat intrebarea e deschisa se face o singura data; raspunsul tine doar pentru oferta deschisa", async () => {
    const u = userEvent.setup();
    const { rerender } = render(
      <PoartaTransmisa ofertaId="o1" transmisa onVarianta={() => undefined}>
        <Cantitate cheie="cantitate" />
      </PoartaTransmisa>,
    );
    const camp = screen.getByLabelText("Cantitate") as HTMLInputElement;
    await u.type(camp, "5");
    await intrebarea();
    // a doua cerere cu aceeasi cheie (Enter si apoi iesirea din camp)
    await u.type(camp, "5");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await u.click(screen.getByRole("button", { name: "Modific aici" }));
    expect(modificari).toEqual(["105"]);
    // pagina trece la alta oferta transmisa: intrebarea vine din nou
    rerender(
      <PoartaTransmisa ofertaId="o2" transmisa onVarianta={() => undefined}>
        <Cantitate cheie="cantitate" />
      </PoartaTransmisa>,
    );
    await u.type(camp, "9");
    expect(await intrebarea()).toBeInTheDocument();
  });
});
