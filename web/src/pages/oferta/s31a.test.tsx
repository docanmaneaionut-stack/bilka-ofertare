import { useState, type ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProdusEditor } from "../../api";
import { culoareDupaSchimbare, faraProdus, mutaLaInvelitoare, RUBRICI, spreServer, stareGoala, type InvelitoareUI, type LinieUI, type StareEditor } from "./editor";
import { Lungimi } from "./Lungimi";
import { Pluvial } from "./Pluvial";
import { problemeEditor } from "./probleme";
import type { Catalog } from "./Produse";
import { NouaSectiuneDeSine } from "./Rubrica";

// S31, prima oprire (docs/MODIFICARI-S31.md v1.5, „Decizii la planul S31” pct. 5; docs/CERERI-BUG-S25.md):
// - BUG-33 (a): cand lista de culori a finisajului si grosimii alese are O SINGURA valoare, softul o completeaza
//   singur - oriunde se alege o culoare; cu doua sau mai multe ramane „alege…”. La o oferta salvata nimic nu se
//   completeaza de la sine (regula lucreaza doar la o alegere facuta de om).
// - BUG-33 (c), propunere: sectiunea de sine statatoare e pentru ALTA cheie - cu cheia invelitorii principale nu
//   se deschide; una salvata asa se muta la invelitoare cu „Mută la învelitoare”.
// - BUG-30: la accesoriile la lungimi nimic nu se alege singur - pozitia noua porneste cu treapta, finisajul si
//   grosimea pe „alege…”; pozitia cu randuri completate si fara una dintre ele e „incomplet” si nu pleaca spre server.

const mocks = vi.hoisted(() => ({ speciale: vi.fn(), pluvial: vi.fn(), cauta: vi.fn(), sipca: vi.fn() }));
vi.mock("../../api", async (original) => ({ ...(await original<typeof import("../../api")>()), apiCatalogEditor: mocks }));

const produs = (id: string, extra: Partial<ProdusEditor>): ProdusEditor => ({ id, cod: id.toUpperCase(), denumire: `Produs ${id}`, um: "ML", categorie: null, compartiment: "Bilka", grup: "Accesorii", familie: "Accesoriu special la metru liniar", varianta: null, optiune: null, finisaj: "Grande Mat", grosime: "0,50 mm", sistem: null, treapta: null, latimeTotalaM: null, latimeTotalaMm: null, modulCm: null, tablaPlana: null, culoriDisponibile: null, ...extra }) as ProdusEditor;

// lungimi: D01 si D05, pe zincat 0,50 (o singura culoare: ZINC) si pe mat 0,50 / 0,40 (doua culori la 0,50)
const LUNGIMI_CATALOG = ["D01", "D05"].flatMap((t) => [
  produs(`ml-${t}-zn`, { treapta: t, finisaj: "zincat", grosime: "0,50 mm", denumire: `Accesoriu special la metru liniar – ${t} – zincat – 0,50 mm` }),
  produs(`ml-${t}-mat50`, { treapta: t, finisaj: "mat", grosime: "0,50 mm", denumire: `Accesoriu special la metru liniar – ${t} – mat – 0,50 mm` }),
  produs(`ml-${t}-mat40`, { treapta: t, finisaj: "mat", grosime: "0,40 mm", denumire: `Accesoriu special la metru liniar – ${t} – mat – 0,40 mm` }),
]);
const P125 = [produs("j125", { sistem: "125 / 90", finisaj: "Magnelis", grosime: null, um: "BUC", denumire: "Jgheab 125 / 4m – pluvial Magnelis" })];

const catalog: Catalog = {
  invelitori: [],
  ref: {
    culori: [
      { furnizor: "Bilka", finisaj: "zincat", grosime: "0,50 mm", culoare: "ZINC" },
      { furnizor: "Bilka", finisaj: "mat", grosime: "0,50 mm", culoare: "7016" },
      { furnizor: "Bilka", finisaj: "mat", grosime: "0,50 mm", culoare: "8017" },
      { furnizor: "Bilka", finisaj: "mat", grosime: "0,40 mm", culoare: "7016" },
      // pluvialul: culorile pe finisaj, fara grosime
      { furnizor: "Bilka", finisaj: "Magnelis", grosime: "", culoare: "MAGNELIS" },
      { furnizor: "Bilka", finisaj: "mat", grosime: "", culoare: "7016" },
      { furnizor: "Bilka", finisaj: "mat", grosime: "", culoare: "8017" },
    ],
    trepte: [
      { treapta: "D01", deLaMm: 1, panaLaMm: 50 },
      { treapta: "D05", deLaMm: 201, panaLaMm: 250 },
    ],
    variante: [],
    categorii: [],
    categoriiListe: [],
  },
};

beforeEach(() => {
  mocks.speciale.mockImplementation(async () => ({ produse: LUNGIMI_CATALOG }));
  mocks.pluvial.mockImplementation(async (finisaj: string) => ({ implicite: P125.map((p, k) => ({ ...p, finisaj, ordine: k + 1, numeLista: "Jgheab 4 m" })), nerezolvate: [], restul: [] }));
  mocks.cauta.mockResolvedValue({ produse: ["Magnelis", "mat"].map((f) => produs(`pl-${f}`, { finisaj: f, grosime: null, sistem: "125 / 90", um: "BUC" })), total: 2 });
  mocks.sipca.mockResolvedValue({ produse: [] });
});

let ultima: StareEditor;
function Proba({ initial, children }: { initial: StareEditor; children: (stare: StareEditor, set: (f: (s: StareEditor) => StareEditor) => void) => ReactNode }) {
  const [stare, setStare] = useState(initial);
  ultima = stare;
  return <>{children(stare, (f) => setStare(f))}</>;
}
const camp = (radacina: HTMLElement, eticheta: string) => within(radacina).getByText(eticheta, { selector: "label.camp > span" }).parentElement!.querySelector("select") as HTMLSelectElement;
const blocuri = () => [...document.querySelectorAll<HTMLElement>(".bloc-randuri")];
const fara = (): StareEditor => ({ ...stareGoala(), invelitori: [] });

describe("BUG-33 (a) - culoarea unica se pune singura", () => {
  it("regula: culoarea de dinainte ramane daca mai exista; altfel singura culoare a listei; cu doua sau mai multe, „alege…”", () => {
    expect(culoareDupaSchimbare(["ZINC"], "")).toBe("ZINC");
    expect(culoareDupaSchimbare(["8003"], "")).toBe("RAL 8003");
    expect(culoareDupaSchimbare(["Black Wood"], "RAL 7016")).toBe("Black Wood");
    expect(culoareDupaSchimbare(["7016", "8017"], "")).toBe("");
    expect(culoareDupaSchimbare(["7016", "8017"], "RAL 8017")).toBe("RAL 8017");
    expect(culoareDupaSchimbare(["7016", "8017"], "RAL 3005")).toBe("");
    expect(culoareDupaSchimbare([], "RAL 7016")).toBe("");
  });

  it("sectiunea de sine statatoare: zincat 0,50 -> ZINC pus singur, sectiunea se poate deschide; mat 0,50 (doua culori) -> „alege…”", async () => {
    const u = userEvent.setup();
    const deschise: unknown[] = [];
    render(<NouaSectiuneDeSine catalog={catalog} onAdauga={(c) => deschise.push(c)} />);
    await u.click(screen.getByRole("button", { name: /Secțiune de sine stătătoare/ }));
    await u.selectOptions(camp(document.body, "Finisaj"), "zincat");
    await u.selectOptions(camp(document.body, "Grosime"), "0,50 mm");
    expect(camp(document.body, "Culoare").value).toBe("ZINC");
    expect(screen.getByRole("button", { name: "Deschide secțiunea" })).toBeEnabled();
    await u.selectOptions(camp(document.body, "Finisaj"), "mat");
    await u.selectOptions(camp(document.body, "Grosime"), "0,50 mm");
    expect(camp(document.body, "Culoare").value).toBe("");
    expect(screen.getByRole("button", { name: "Deschide secțiunea" })).toBeDisabled();
    // o singura culoare si la mat 0,40
    await u.selectOptions(camp(document.body, "Grosime"), "0,40 mm");
    expect(camp(document.body, "Culoare").value).toBe("RAL 7016");
    await u.click(screen.getByRole("button", { name: "Deschide secțiunea" }));
    expect(deschise).toEqual([{ finisaj: "mat", grosime: "0,40 mm", ral: "RAL 7016" }]);
  });

  it("sistemul pluvial: finisajul cu o singura culoare o primeste singur", async () => {
    const u = userEvent.setup();
    render(<Proba initial={fara()}>{(s, set) => <Pluvial catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await waitFor(() => expect(mocks.cauta).toHaveBeenCalled());
    await u.click(await screen.findByRole("button", { name: "+ Adaugă sistem pluvial" }));
    const panou = () => screen.getByText("Sistem pluvial A").closest(".panou") as HTMLElement;
    await waitFor(() => expect([...camp(panou(), "Finisaj").options].map((o) => o.value)).toContain("Magnelis"));
    await u.selectOptions(camp(panou(), "Finisaj"), "Magnelis");
    await waitFor(() => expect(camp(panou(), "Culoare").value).toBe("MAGNELIS"));
    // doua culori la mat: ramane „alege…”
    await u.selectOptions(camp(panou(), "Finisaj"), "mat");
    await waitFor(() => expect(camp(panou(), "Culoare").value).toBe(""));
  });
});

describe("BUG-33 (c) - sectiunea de sine statatoare e pentru alta cheie (propunere)", () => {
  const PRINCIPALA = { finisaj: "zincat", grosime: "0,50 mm", ral: "ZINC" };

  it("cu cheia invelitorii principale sectiunea nu se deschide, iar ecranul spune unde se trec produsele", async () => {
    const u = userEvent.setup();
    const deschise: unknown[] = [];
    render(<NouaSectiuneDeSine catalog={catalog} onAdauga={(c) => deschise.push(c)} cheiaPrincipalei={PRINCIPALA} />);
    await u.click(screen.getByRole("button", { name: /Secțiune de sine stătătoare/ }));
    await u.selectOptions(camp(document.body, "Finisaj"), "zincat");
    await u.selectOptions(camp(document.body, "Grosime"), "0,50 mm");
    expect(screen.getByText(/e chiar cheia învelitorii principale/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deschide secțiunea" })).toBeDisabled();
    expect(deschise).toEqual([]);
    // alta cheie se deschide ca pana acum
    await u.selectOptions(camp(document.body, "Finisaj"), "mat");
    await u.selectOptions(camp(document.body, "Grosime"), "0,40 mm");
    expect(screen.queryByText(/e chiar cheia învelitorii principale/)).toBeNull();
    await u.click(screen.getByRole("button", { name: "Deschide secțiunea" }));
    expect(deschise).toHaveLength(1);
  });

  it("„Mută la învelitoare”: liniile sectiunii salvate cu cheia invelitorii devin ale invelitorii; acelasi produs deja acolo isi aduna cantitatile", () => {
    const inv = { cheie: "inv-1", finisaj: "zincat", grosime: "0,50 mm", culoare: "ZINC" } as InvelitoareUI;
    const linie = (cheie: string, p: string, cantitate: string, legata: boolean, rubrica: string = RUBRICI.fixare): LinieUI => ({ cheie, rubrica, produs: produs(p, { um: "CUTIE" }), cantitate, invelitoare: legata ? "inv-1" : null, culoare: legata ? null : { ral: "ZINC", finisaj: "zincat", grosime: "0,50 mm" }, pozitii: null, sectiune: "s", dinLista: true });
    const stare: StareEditor = { ...stareGoala(), invelitori: [inv], linii: [linie("a", "suz19", "2", true), linie("b", "suz19", "5", false), linie("c", "suz35", "1", false), linie("d", "x", "4", false, RUBRICI.standard), { ...linie("e", "y", "3", false), culoare: { ral: "RAL 7016", finisaj: "mat", grosime: "0,50 mm" } }] };
    const dupa = mutaLaInvelitoare(stare, RUBRICI.fixare, { ral: "ZINC", finisaj: "zincat", grosime: "0,50 mm" });
    const pe = (cheie: string) => dupa.linii.find((l) => l.cheie === cheie);
    expect(pe("a")).toMatchObject({ cantitate: "7", invelitoare: "inv-1", culoare: null });
    expect(pe("b")).toBeUndefined();
    expect(pe("c")).toMatchObject({ cantitate: "1", invelitoare: "inv-1", culoare: null });
    // alta rubrica si alta cheie raman cum erau
    expect(pe("d")).toMatchObject({ invelitoare: null });
    expect(pe("e")).toMatchObject({ invelitoare: null, culoare: { ral: "RAL 7016" } });
  });
});

describe("BUG-30 - la accesoriile la lungimi nimic nu se alege singur", () => {
  async function lungimi(stare: StareEditor) {
    render(<Proba initial={stare}>{(s, set) => <Lungimi catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await waitFor(() => expect(mocks.speciale).toHaveBeenCalled());
  }

  it("pozitia noua porneste cu treapta, finisajul si grosimea pe „alege…”, fara produs; dupa cele trei alegeri are produsul lor", async () => {
    const u = userEvent.setup();
    await lungimi(fara());
    await u.click(await screen.findByRole("button", { name: "+ Adaugă accesoriu la lungimi" }));
    const bloc = blocuri()[0];
    expect([camp(bloc, "Treaptă").value, camp(bloc, "Finisaj").value, camp(bloc, "Grosime").value, camp(bloc, "Culoare").value]).toEqual(["", "", "", ""]);
    expect(faraProdus(ultima.linii[0])).toBe(true);
    await u.selectOptions(camp(bloc, "Treaptă"), "D05");
    await u.selectOptions(camp(bloc, "Finisaj"), "mat");
    expect(faraProdus(ultima.linii[0])).toBe(true);
    await u.selectOptions(camp(bloc, "Grosime"), "0,50 mm");
    expect(ultima.linii[0].produs).toMatchObject({ id: "ml-D05-mat50", treapta: "D05" });
    // doua culori la mat 0,50: ramane „alege…”
    expect(camp(blocuri()[0], "Culoare").value).toBe("");
  });

  it("BUG-33 (a) la lungimi: finisajul cu o singura culoare o primeste singur", async () => {
    const u = userEvent.setup();
    await lungimi(fara());
    await u.click(await screen.findByRole("button", { name: "+ Adaugă accesoriu la lungimi" }));
    const bloc = blocuri()[0];
    await u.selectOptions(camp(bloc, "Treaptă"), "D01");
    await u.selectOptions(camp(bloc, "Finisaj"), "zincat");
    await u.selectOptions(camp(bloc, "Grosime"), "0,50 mm");
    expect(ultima.linii[0].produs.id).toBe("ml-D01-zn");
    expect(ultima.linii[0].culoare).toMatchObject({ ral: "ZINC", finisaj: "zincat", grosime: "0,50 mm" });
  });

  it("pozitia cu randuri completate si fara treapta, finisaj sau grosime e „incomplet”: marcata, nu pleaca spre server", async () => {
    const u = userEvent.setup();
    await lungimi(fara());
    await u.click(await screen.findByRole("button", { name: "+ Adaugă accesoriu la lungimi" }));
    const bloc = blocuri()[0];
    await u.selectOptions(camp(bloc, "Treaptă"), "D05");
    await u.type(within(bloc).getByLabelText("Lungime poziția 1"), "2,5");
    await u.type(within(bloc).getByLabelText("Bucăți poziția 1"), "4");
    await u.tab();
    const probleme = problemeEditor(ultima);
    expect(probleme).toHaveLength(1);
    expect(probleme[0]).toMatchObject({ fel: "incomplet", rubrica: "lungimi" });
    expect(probleme[0].text).toMatch(/alege .*finisajul/);
    expect(spreServer(ultima).linii).toEqual([]);
    expect(spreServer(ultima).randuriGoale).toEqual([]);
    // pozitia goala, fara randuri completate, nu e o problema
    expect(problemeEditor({ ...ultima, linii: ultima.linii.map((l) => ({ ...l, pozitii: [{ lungimeM: "", bucati: "" }] })) })).toEqual([]);
  });
});
