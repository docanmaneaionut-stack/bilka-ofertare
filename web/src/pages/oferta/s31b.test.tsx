import { useState, type ReactNode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfertaDetaliu, ProdusEditor } from "../../api";
import { DialogLivrareBilka } from "../../components/DialogLivrareBilka";
import { altaCuloare, culoriInComanda, idInvelitoare, idLungimi, idPluvial, idSectiune, idSipca, intrebareAltaCuloare, randuriCulori, rubriciIndependente, treceRubricaPeCuloare } from "./culori";
import { RUBRICI, sectiuneaLiniei, spreServer, stareGoala, type InvelitoareUI, type LinieUI, type StareEditor } from "./editor";
import { ETICHETA_OPRIRE, rezumatFile } from "./file";
import { Intrebari, usePotriviri } from "./Intrebari";
import { Invelitori } from "./Invelitori";
import { Pluvial } from "./Pluvial";
import { problemeEditor } from "./probleme";
import type { Catalog } from "./Produse";
import { accesoriiPeAltaCheie, aplicaTrecerea, cheiePotrivire, daCuloareOrfanelor, liniiOrfane, mutaOrfaneleLaInvelitoare, type Potrivire } from "./schimbareCheie";
import { Speciale2ML } from "./Speciale2ML";
import { PoartaTransmisa, useAcordTransmisa } from "./Transmisa";

// S31, oprirea 2 (docs/MODIFICARI-S31.md v1.7, „Decizii la planul S31” pct. 6-8, 12 si 13; docs/CERERI-BUG-S25.md):
// - BUG-33 (b) strans: invelitoarea fara culoare e „incompleta” - e in oferta, dar opreste statusul si documentele;
//   la fel accesoriul cu finisaj ramas fara cheie de culoare (fara invelitoare si fara culoarea lui).
// - BUG-31: accesoriile legate de o invelitoare ii urmeaza cheia (finisaj + grosime) - fereastra unica la
//   schimbare („Da, continuă” / „Nu”), marcajul si butonul la ofertele salvate; spray / corector nu se marcheaza.
// - M18 si pct. 12: intrebarea la alta culoare decat a invelitorii, eticheta calculata din date, bifele de la
//   schimbarea culorii invelitorii, randul „Culori în comandă”.

const mocks = vi.hoisted(() => ({ speciale: vi.fn(), pluvial: vi.fn(), cauta: vi.fn(), sipca: vi.fn(), listaImplicita: vi.fn(), echivalente: vi.fn() }));
vi.mock("../../api", async (original) => ({ ...(await original<typeof import("../../api")>()), apiCatalogEditor: mocks }));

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

const T18 = (finisaj: string, grosime: string) => produs(`t18-${finisaj}-${grosime.slice(2, 4)}`, { grup: "Țiglă metalică", familie: "Țiglă metalică T18", um: "MP", finisaj, grosime, latimeTotalaM: "1.21", denumire: `Țiglă metalică T18 – ${finisaj} – ${grosime}` });
const BORD_MAT = produs("bord-mat", { denumire: "Bordură – mat – 0,50 mm" });
const BORD_LUC = produs("bord-luc", { denumire: "Bordură – lucios – 0,50 mm", finisaj: "lucios" });
const COAMA_MAT = produs("coama-mat", { denumire: "Coamă mică – mat – 0,50 mm" });
const SURUB = produs("surub", { denumire: "Șuruburi autoforante 4,8 × 35", finisaj: null, grosime: null, um: "CUTIE" });
const SPRAY_MAT = produs("spray-mat", { denumire: "Spray corector – mat", finisaj: null, grosime: null, varianta: "mat" });
const SPRAY_LUC = produs("spray-luc", { denumire: "Spray corector – lucios", finisaj: null, grosime: null, varianta: "lucios" });
const D10_MAT = produs("d10-mat", { denumire: "Accesoriu special 2 ML – D10 – mat – 0,50 mm", treapta: "D10" });
// pluvialul isi tine culorile pe produs (ca in catalogul real), nu in lista de referinta
const J125 = produs("j125", { denumire: "Jgheab 125 / 4m", sistem: "125 / 90", grosime: null, culoriDisponibile: "7016, 8017, 3011" });
const ML_D05 = produs("ml-d05", { denumire: "Accesoriu special la metru liniar – D05 – mat – 0,50 mm", treapta: "D05", um: "ML" });

const catalog: Catalog = {
  invelitori: [T18("mat", "0,50 mm"), T18("lucios", "0,50 mm"), T18("mat", "0,40 mm")],
  ref: {
    culori: [
      ...["7016", "8017", "3011"].map((culoare) => ({ furnizor: "Bilka", finisaj: "mat", grosime: "0,50 mm", culoare })),
      ...["7016", "3005"].map((culoare) => ({ furnizor: "Bilka", finisaj: "lucios", grosime: "0,50 mm", culoare })),
      { furnizor: "Bilka", finisaj: "mat", grosime: "0,40 mm", culoare: "7016" },
    ],
    trepte: [{ treapta: "D10", deLaMm: 451, panaLaMm: 500 }],
    variante: [],
    categorii: [],
    categoriiListe: [],
  },
};

// raspunsurile serverului la „acelasi produs pe cheia data” (regula e pe server: ofe/cheieAccesorii.ts)
const PE_LUCIOS: Record<string, Potrivire> = {
  "bord-mat": { fel: "echivalent", produs: BORD_LUC },
  "coama-mat": { fel: "fara-echivalent", produs: null },
  "spray-mat": { fel: "auxiliar", produs: SPRAY_LUC },
};
const raspuns = (cheie: { finisaj: string; grosime: string }, id: string): Potrivire => (cheie.finisaj === "lucios" ? (PE_LUCIOS[id] ?? { fel: "acelasi", produs: null }) : { fel: "acelasi", produs: null });
const potriviriPeLucios = () => new Map(Object.entries(PE_LUCIOS).map(([id, p]) => [cheiePotrivire({ finisaj: "lucios", grosime: "0,50 mm" }, id), p]));

beforeEach(() => {
  mocks.echivalente.mockImplementation(async (cheie: { finisaj: string; grosime: string }, produse: string[]) => ({ potriviri: produse.map((produsId) => ({ produsId, ...raspuns(cheie, produsId) })) }));
  mocks.speciale.mockResolvedValue({ produse: [D10_MAT] });
  mocks.pluvial.mockImplementation(async (finisaj: string) => ({ implicite: [{ ...J125, finisaj, ordine: 1, numeLista: "Jgheab 4 m" }], nerezolvate: [], restul: [] }));
  mocks.cauta.mockResolvedValue({ produse: [produs("pl-mat", { finisaj: "mat", grosime: null, sistem: "125 / 90" })], total: 1 });
  mocks.sipca.mockResolvedValue({ produse: [] });
  mocks.listaImplicita.mockResolvedValue({ produse: [], nerezolvate: [] });
});

const INV = "inv-1";
const invelitoare = (extra: Partial<InvelitoareUI> = {}): InvelitoareUI => ({ ...stareGoala().invelitori[0], cheie: INV, produsId: "t18-mat-50", furnizor: "Bilka", tip: "Țiglă metalică", model: "T18", finisaj: "mat", grosime: "0,50 mm", culoare: "RAL 7016", latimeTotalaM: "1.21", ...extra });
const legata = (cheie: string, p: ProdusEditor, cantitate: string, rubrica: string = RUBRICI.standard): LinieUI => ({ cheie, rubrica, produs: p, cantitate, invelitoare: INV, culoare: null, pozitii: null, sectiune: sectiuneaLiniei(rubrica, INV, null), dinLista: true });
const cuCheie = (cheie: string, rubrica: string, p: ProdusEditor, culoare: { ral: string; finisaj: string; grosime: string | null }, extra: Partial<LinieUI> = {}): LinieUI => ({ cheie, rubrica, produs: p, cantitate: "1", invelitoare: null, culoare, pozitii: null, sectiune: sectiuneaLiniei(rubrica, null, culoare), dinLista: true, ...extra });
const pluvial = (cheie: string, ral: string) => cuCheie(cheie, RUBRICI.pluvial, J125, { ral, finisaj: "mat", grosime: null });
const laLungimi = (cheie: string, ral: string) => cuCheie(cheie, RUBRICI.lungimi, ML_D05, { ral, finisaj: "mat", grosime: "0,50 mm" }, { pozitii: [{ lungimeM: "2,5", bucati: "4" }] });
const stare = (linii: LinieUI[], inv: Partial<InvelitoareUI> = {}): StareEditor => ({ ...stareGoala(), invelitori: [invelitoare(inv)], linii });

let ultima: StareEditor;
// editorul de proba: starea, raspunsurile serverului tinute minte si intrebarile - ca in fila Produse
function Proba({ initial, children }: { initial: StareEditor; children: (stare: StareEditor, set: (f: (s: StareEditor) => StareEditor) => void) => ReactNode }) {
  const [s, setS] = useState(initial);
  ultima = s;
  const potriviri = usePotriviri(s, true);
  return (
    <Intrebari stare={s} potriviri={potriviri}>
      {children(s, (f) => setS(f))}
    </Intrebari>
  );
}
const selectia = (eticheta: string) => within(document.querySelector('[data-bloc="principala"]') as HTMLElement).getByText(eticheta, { selector: "label.bi-rand > span" }).parentElement!.querySelector("select") as HTMLSelectElement;
const camp = (radacina: HTMLElement, eticheta: string) => within(radacina).getByText(eticheta, { selector: "label.camp > span" }).parentElement!.querySelector("select") as HTMLSelectElement;
const linia = (cheie: string) => ultima.linii.find((l) => l.cheie === cheie);

describe("BUG-33 (b) strans - fara culoare e „incomplet”", () => {
  it("invelitoarea fara culoare: „incomplet” cu motivul ei si locul culorii; e in oferta (pleaca spre server), dar opreste", () => {
    const s = stare([], { culoare: "" });
    const p = problemeEditor(s);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ fel: "incomplet", motiv: "invelitoare-fara-culoare", rubrica: "invelitori", selector: `[data-loc="culoare-inv-${INV}"] select` });
    expect(p[0].text).toMatch(/Învelitoarea principală \(T18 · mat · 0,50 mm\) nu are culoare: alege culoarea — până atunci statusul și documentele sunt oprite/);
    // oferta se salveaza si se lucreaza mai departe in ea
    expect(spreServer(s).invelitori).toHaveLength(1);
    expect(problemeEditor(stare([]))).toEqual([]);
  });

  it("invelitoarea secundara fara culoare opreste la fel", () => {
    const s: StareEditor = { ...stare([]), invelitori: [invelitoare(), invelitoare({ cheie: "inv-2", produsId: "t18-lucios-50", finisaj: "lucios", culoare: "" })] };
    const p = problemeEditor(s);
    expect(p.map((x) => x.motiv)).toEqual(["invelitoare-fara-culoare"]);
    expect(p[0].text).toMatch(/secundară/i);
  });

  it("punctul rosu al filei Produse si mentiunea spun ce opreste", () => {
    expect(ETICHETA_OPRIRE).toEqual({ "invelitoare-fara-culoare": "învelitoare fără culoare", "accesorii-fara-culoare": "accesorii fără culoare", "alta-cheie": "accesorii pe altă cheie" });
    const o = { status: "IN_LUCRU", client: { telefon: "0730 000 001" }, invelitori: [{ id: "i1" }], linii: [{ rubrica: "Învelitori" }, { rubrica: "Accesorii standard" }], structura: { rezultat: { comandabil: { da: true, motive: [] } }, eroare: null }, preturi: null } as unknown as OfertaDetaliu;
    expect(rezumatFile(o).produse.lipsa).toBeNull();
    expect(rezumatFile(o, { oprire: ETICHETA_OPRIRE["alta-cheie"] }).produse.lipsa).toBe("accesorii pe altă cheie");
    // oferta nesalvata ramane prima
    expect(rezumatFile(o, { oprire: ETICHETA_OPRIRE["alta-cheie"], produseNesalvate: true }).produse.lipsa).toBe("nesalvat");
  });

  it("accesoriul ramas fara cheie de culoare (fara invelitoare si fara culoarea lui): se vede, e marcat si opreste; cu culoarea aleasa devine sectiune de sine statatoare", async () => {
    const u = userEvent.setup();
    const orfana: LinieUI = { cheie: "o1", rubrica: RUBRICI.speciale2ml, produs: D10_MAT, cantitate: "5", invelitoare: null, culoare: null, pozitii: null, sectiune: sectiuneaLiniei(RUBRICI.speciale2ml, null, null), dinLista: true };
    const s = stare([orfana, { ...orfana, cheie: "o2", rubrica: RUBRICI.fixare, produs: SURUB, cantitate: "2", sectiune: sectiuneaLiniei(RUBRICI.fixare, null, null) }]);
    expect(liniiOrfane(s, RUBRICI.speciale2ml).map((l) => l.cheie)).toEqual(["o1"]);
    // doar produsul cu finisaj cere culoare; suruburile fara finisaj nu opresc
    const p = problemeEditor(s);
    expect(p.map((x) => x.motiv)).toEqual(["accesorii-fara-culoare"]);
    expect(p[0].text).toMatch(/D10.*nu are culoare \(a rămas fără învelitoare\) — alege culoarea sau mută-l la învelitoare/);

    render(<Proba initial={s}>{(st, set) => <Speciale2ML catalog={catalog} stare={st} set={set} poate structura={null} />}</Proba>);
    const sectiune = (await screen.findByText(/fără culoare · au rămas fără învelitoare/)).closest(".sectiune-fara-culoare") as HTMLElement;
    expect(within(sectiune).getByText(/Accesoriu special 2 ML – D10/)).toBeInTheDocument();
    // alta culoare decat a invelitorii: intrebarea de la M18, apoi sectiunea de sine statatoare cu cheia ei
    await u.selectOptions(camp(sectiune, "Culoare pentru mat · 0,50 mm"), "RAL 8017");
    await u.click(within(await screen.findByRole("dialog", { name: "Altă culoare decât învelitoarea" })).getByRole("button", { name: "Da, rămâne" }));
    expect(linia("o1")).toMatchObject({ invelitoare: null, culoare: { ral: "RAL 8017", finisaj: "mat", grosime: "0,50 mm" }, cantitate: "5" });
    expect(problemeEditor(ultima)).toEqual([]);
    expect(screen.queryByText(/fără culoare · au rămas fără învelitoare/)).toBeNull();
  });

  it("culoarea aleasa e chiar cheia invelitorii principale: accesoriul trece la invelitoare (nu se face sectiune pe cheia ei)", async () => {
    const u = userEvent.setup();
    const orfana: LinieUI = { cheie: "o1", rubrica: RUBRICI.speciale2ml, produs: D10_MAT, cantitate: "5", invelitoare: null, culoare: null, pozitii: null, sectiune: sectiuneaLiniei(RUBRICI.speciale2ml, null, null), dinLista: true };
    render(<Proba initial={stare([orfana])}>{(st, set) => <Speciale2ML catalog={catalog} stare={st} set={set} poate structura={null} />}</Proba>);
    const sectiune = (await screen.findByText(/fără culoare · au rămas fără învelitoare/)).closest(".sectiune-fara-culoare") as HTMLElement;
    await u.selectOptions(camp(sectiune, "Culoare pentru mat · 0,50 mm"), "RAL 7016");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(linia("o1")).toMatchObject({ invelitoare: INV, culoare: null, cantitate: "5" });
    expect(problemeEditor(ultima)).toEqual([]);
  });

  it("orfanele: culoarea le face sectiune de sine statatoare; „Mută la învelitoarea principală” le leaga, adunand cantitatile", () => {
    const orf = (cheie: string, p: ProdusEditor, cantitate: string): LinieUI => ({ cheie, rubrica: RUBRICI.standard, produs: p, cantitate, invelitoare: null, culoare: null, pozitii: null, sectiune: sectiuneaLiniei(RUBRICI.standard, null, null), dinLista: true });
    const s = stare([legata("a", BORD_MAT, "2"), orf("b", BORD_MAT, "5"), orf("c", COAMA_MAT, "1")]);
    const cuCuloare = daCuloareOrfanelor(s, RUBRICI.standard, { finisaj: "mat", grosime: "0,50 mm" }, "RAL 8017");
    expect(cuCuloare.linii.find((l) => l.cheie === "b")).toMatchObject({ invelitoare: null, culoare: { ral: "RAL 8017" }, sectiune: sectiuneaLiniei(RUBRICI.standard, null, { ral: "RAL 8017", finisaj: "mat", grosime: "0,50 mm" }) });
    const mutate = mutaOrfaneleLaInvelitoare(s, RUBRICI.standard);
    expect(mutate.linii.find((l) => l.cheie === "a")).toMatchObject({ cantitate: "7", invelitoare: INV });
    expect(mutate.linii.find((l) => l.cheie === "b")).toBeUndefined();
    expect(mutate.linii.find((l) => l.cheie === "c")).toMatchObject({ cantitate: "1", invelitoare: INV, culoare: null });
  });
});

describe("BUG-31 - accesoriile legate urmeaza cheia invelitorii", () => {
  const linii = () => [legata("a", BORD_MAT, "12"), legata("b", COAMA_MAT, "3"), legata("c", SURUB, "2", RUBRICI.fixare), legata("d", SPRAY_MAT, "1", RUBRICI.fixare)];

  it("regula pe ecran: ce trece, ce ramane fara echivalent; spray-ul isi urmeaza perechea doar la schimbarea cheii", () => {
    const s = stare([...linii(), legata("e", BORD_LUC, "4"), legata("f", produs("gol", {}), "")]);
    const lucios = { finisaj: "lucios", grosime: "0,50 mm" };
    const pot = new Map([...potriviriPeLucios(), [cheiePotrivire(lucios, "gol"), { fel: "fara-echivalent", produs: null } as Potrivire]]);
    // oferta salvata: spray-ul nu se marcheaza (are prin natura lui alt nume de finisaj)
    expect(accesoriiPeAltaCheie(s, { cheie: INV }, lucios, pot).trec.map((l) => l.cheie)).toEqual(["a"]);
    expect(accesoriiPeAltaCheie(s, { cheie: INV }, lucios, pot).faraEchivalent.map((l) => l.cheie)).toEqual(["b"]);
    expect(accesoriiPeAltaCheie(s, { cheie: INV }, lucios, pot, true).trec.map((l) => l.cheie)).toEqual(["a", "d"]);

    const dupa = aplicaTrecerea(s, INV, lucios, pot, true);
    const pe = (cheie: string) => dupa.linii.find((l) => l.cheie === cheie);
    // acelasi produs pe cheia noua, cu cantitatea lui; produsul aflat deja acolo isi aduna cantitatile
    expect(pe("a")).toMatchObject({ produs: { id: "bord-luc" }, cantitate: "16" });
    expect(pe("e")).toBeUndefined();
    // fara echivalent: ramane pe loc; produsul fara finisaj ramane acelasi; spray-ul trece pe pereche
    expect(pe("b")).toMatchObject({ produs: { id: "coama-mat" }, cantitate: "3" });
    expect(pe("c")).toMatchObject({ produs: { id: "surub" }, cantitate: "2" });
    expect(pe("d")).toMatchObject({ produs: { id: "spray-luc" }, cantitate: "1" });
    // randul fara cantitate care nu exista pe cheia noua nu era in oferta: dispare
    expect(pe("f")).toBeUndefined();
    // butonul ofertei salvate (fara schimbare de cheie) nu atinge spray-ul
    expect(aplicaTrecerea(s, INV, lucios, pot).linii.find((l) => l.cheie === "d")).toMatchObject({ produs: { id: "spray-mat" } });
  });

  it("problemele: accesoriile pe alta cheie si cele fara echivalent sunt „incomplet” cu motivul „alta-cheie” - opresc; spray-ul nu", () => {
    const peLucios = stare([legata("a", BORD_MAT, "12"), legata("d", SPRAY_MAT, "1", RUBRICI.fixare)], { produsId: "t18-lucios-50", finisaj: "lucios" });
    const p = problemeEditor(peLucios, potriviriPeLucios());
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ fel: "incomplet", motiv: "alta-cheie", rubrica: "invelitori", selector: `[data-loc="alta-cheie-${INV}"]` });
    expect(p[0].text).toMatch(/Accesoriul Bordură – mat – 0,50 mm e pe altă cheie decât învelitoarea principală: trece-l pe cheia învelitorii — până atunci statusul și documentele sunt oprite/);
    const fara = problemeEditor(stare([legata("b", COAMA_MAT, "3")], { produsId: "t18-lucios-50", finisaj: "lucios" }), potriviriPeLucios());
    expect(fara[0].text).toMatch(/Coamă mică – mat – 0,50 mm nu există pe cheia învelitorii: scoate-l sau alege alt produs/);
    // fara raspunsul serverului nu se marcheaza nimic; doar spray-ul: nimic de oprit
    expect(problemeEditor(peLucios)).toEqual([]);
    expect(problemeEditor(stare([legata("d", SPRAY_MAT, "1", RUBRICI.fixare)], { produsId: "t18-lucios-50", finisaj: "lucios" }), potriviriPeLucios())).toEqual([]);
  });

  it("schimbarea finisajului: fereastra unica (ce trece, ce ramane marcat); „Nu” lasa invelitoarea cum era; „Da, continuă” trece accesoriile", async () => {
    const u = userEvent.setup();
    render(<Proba initial={stare(linii())}>{(s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await u.selectOptions(selectia("Finisaj"), "lucios");
    const fereastra = await screen.findByRole("dialog", { name: "Învelitoarea se schimbă" });
    expect(within(fereastra).getByText("Cele 2 accesorii completate trec și ele pe lucios · 0,50 · RAL 7016.")).toBeInTheDocument();
    expect(within(fereastra).getByText(/Bordură – mat – 0,50 mm; Spray corector – mat — același produs pe cheia nouă, cu cantitatea lui/)).toBeInTheDocument();
    expect(within(fereastra).getByText("1 nu există pe cheia nouă și rămâne pe loc, marcat: Coamă mică – mat – 0,50 mm.")).toBeInTheDocument();
    // pana la raspuns nimic nu s-a schimbat
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "mat", produsId: "t18-mat-50" });
    await u.click(within(fereastra).getByRole("button", { name: "Nu" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "mat", grosime: "0,50 mm", culoare: "RAL 7016", produsId: "t18-mat-50" });
    expect(linia("a")).toMatchObject({ produs: { id: "bord-mat" }, cantitate: "12" });
    expect(selectia("Finisaj").value).toBe("mat");

    await u.selectOptions(selectia("Finisaj"), "lucios");
    await u.click(within(await screen.findByRole("dialog", { name: "Învelitoarea se schimbă" })).getByRole("button", { name: "Da, continuă" }));
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "lucios", produsId: "t18-lucios-50", culoare: "RAL 7016" });
    expect(linia("a")).toMatchObject({ produs: { id: "bord-luc" }, cantitate: "12", invelitoare: INV });
    expect(linia("b")).toMatchObject({ produs: { id: "coama-mat" }, cantitate: "3" });
    expect(linia("c")).toMatchObject({ produs: { id: "surub" } });
    expect(linia("d")).toMatchObject({ produs: { id: "spray-luc" }, cantitate: "1" });
    // ce a ramas fara echivalent e marcat sub invelitoare si opreste
    expect(await screen.findByText(/1 accesoriu legat nu există pe cheia învelitorii \(lucios · 0,50\): Coamă mică – mat – 0,50 mm — scoate-l sau alege alt produs/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trece accesoriile pe cheia învelitorii" })).toBeNull();
  });

  it("fara accesorii completate si fara rubrici de intrebat, schimbarea se face fara fereastra", async () => {
    const u = userEvent.setup();
    render(<Proba initial={stare([legata("c", SURUB, "2", RUBRICI.fixare)])}>{(s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await u.selectOptions(selectia("Finisaj"), "lucios");
    await waitFor(() => expect(ultima.invelitori[0]).toMatchObject({ finisaj: "lucios", produsId: "t18-lucios-50" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("oferta salvata cu accesorii pe alta cheie: marcata sub invelitoare, cu butonul care le trece pe cheia ei (aceeasi fereastra)", async () => {
    const u = userEvent.setup();
    const salvata = stare([legata("a", BORD_MAT, "12"), legata("d", SPRAY_MAT, "1", RUBRICI.fixare)], { produsId: "t18-lucios-50", finisaj: "lucios" });
    render(<Proba initial={salvata}>{(s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    expect(await screen.findByText(/1 accesoriu legat de învelitoare e pe altă cheie decât ea \(lucios · 0,50\): Bordură – mat – 0,50 mm\./)).toBeInTheDocument();
    expect(screen.getByText("Cât rămân așa, statusul și documentele sunt oprite.")).toBeInTheDocument();
    // nimic nu se corecteaza de la sine
    expect(linia("a")).toMatchObject({ produs: { id: "bord-mat" } });
    await u.click(screen.getByRole("button", { name: "Trece accesoriile pe cheia învelitorii" }));
    const fereastra = await screen.findByRole("dialog", { name: "Accesoriile trec pe cheia învelitorii" });
    expect(within(fereastra).getByText("Accesoriul completat trece pe cheia învelitorii: lucios · 0,50 · RAL 7016.")).toBeInTheDocument();
    await u.click(within(fereastra).getByRole("button", { name: "Da, continuă" }));
    expect(linia("a")).toMatchObject({ produs: { id: "bord-luc" }, cantitate: "12" });
    // spray-ul mat pe invelitoarea lucioasa nu era marcat si nu se schimba
    expect(linia("d")).toMatchObject({ produs: { id: "spray-mat" } });
    await waitFor(() => expect(screen.queryByText(/pe altă cheie decât ea/)).toBeNull());
    expect(problemeEditor(ultima, potriviriPeLucios())).toEqual([]);
  });
});

describe("M18 - alta culoare decat invelitoarea", () => {
  const cuRubrici = () => stare([pluvial("p1", "RAL 7016"), laLungimi("l1", "RAL 3011"), cuCheie("s1", RUBRICI.standard, BORD_LUC, { ral: "RAL 3005", finisaj: "lucios", grosime: "0,50 mm" })]);

  it("intrebarea: textul din hotarare; aceeasi culoare sau nicio culoare de comparat -> nicio intrebare; se compara culoarea, nu finisajul", () => {
    const s = cuRubrici();
    expect(intrebareAltaCuloare(s, { id: idPluvial("mat", "125 / 90", "RAL 3011"), nume: "sistemul pluvial", culoare: "RAL 3011" })).toBe("Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa?");
    expect(intrebareAltaCuloare(s, { id: "x", nume: "sistemul pluvial", culoare: "RAL 7016" })).toBeNull();
    expect(intrebareAltaCuloare(s, { id: "x", nume: "șipcă", culoare: "7016" })).toBeNull();
    expect(intrebareAltaCuloare(s, { id: "x", nume: "șipcă", culoare: "" })).toBeNull();
    // invelitoarea fara culoare inca: nimic de comparat
    expect(intrebareAltaCuloare(stare([], { culoare: "" }), { id: "x", nume: "șipcă", culoare: "RAL 3011" })).toBeNull();
  });

  it("eticheta se calculeaza din date: rubricile pe alta culoare o poarta, cele pe culoarea invelitorii nu", () => {
    const s = cuRubrici();
    expect(rubriciIndependente(s).map((r) => [r.nume, r.culoare])).toEqual([
      ["secțiunea de sine stătătoare de accesorii standard", "RAL 3005"],
      ["sistemul pluvial", "RAL 7016"],
      ["accesoriul la lungimi 1 (D05)", "RAL 3011"],
    ]);
    expect(altaCuloare(s, idPluvial("mat", "125 / 90", "RAL 7016"), "RAL 7016")).toBeNull();
    expect(altaCuloare(s, idLungimi("l1"), "RAL 3011")).toMatchObject({ culoare: "RAL 7016", dinInvelitoare: true });
    expect(altaCuloare(s, idSipca("x"), null)).toBeNull();
  });

  it("oferta fara invelitoare: comparatia se face cu prima culoare din oferta; rubrica aceea nu poarta eticheta", () => {
    const s: StareEditor = { ...cuRubrici(), invelitori: [] };
    const prima = idSectiune(RUBRICI.standard, { ral: "RAL 3005", finisaj: "lucios", grosime: "0,50 mm" });
    expect(altaCuloare(s, prima, "RAL 3005")).toBeNull();
    expect(altaCuloare(s, idLungimi("l1"), "RAL 3011")).toMatchObject({ culoare: "RAL 3005", dinInvelitoare: false });
    expect(intrebareAltaCuloare(s, { id: idLungimi("l2"), nume: "accesoriul la lungimi 2", culoare: "RAL 8017" })).toBe("Prima culoare din ofertă e RAL 3005. La accesoriul la lungimi 2 ai ales RAL 8017. Rămâne așa?");
    // singura rubrica din oferta isi schimba culoarea: nu are cu ce se compara
    const doarPluvial: StareEditor = { ...stare([pluvial("p1", "RAL 7016")]), invelitori: [] };
    expect(intrebareAltaCuloare(doarPluvial, { id: idPluvial("mat", "125 / 90", "RAL 3011"), inLocDe: idPluvial("mat", "125 / 90", "RAL 7016"), nume: "sistemul pluvial", culoare: "RAL 3011" })).toBeNull();
  });

  it("sistemul pluvial: la alta culoare softul intreaba o data; „Nu, schimb” lasa culoarea de dinainte, „Da, rămâne” o pune si rubrica poarta eticheta", async () => {
    const u = userEvent.setup();
    render(<Proba initial={stare([])}>{(s, set) => <Pluvial catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await waitFor(() => expect(mocks.cauta).toHaveBeenCalled());
    await u.click(await screen.findByRole("button", { name: "+ Adaugă sistem pluvial" }));
    const panou = () => screen.getByText(/^Sistem pluvial A/).closest(".panou") as HTMLElement;
    await waitFor(() => expect(camp(panou(), "Finisaj").value).toBe("mat"));
    expect(camp(panou(), "Culoare").value).toBe("");
    await u.selectOptions(camp(panou(), "Culoare"), "RAL 3011");
    const intrebare = await screen.findByRole("dialog", { name: "Altă culoare decât învelitoarea" });
    expect(within(intrebare).getByText("Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa?")).toBeInTheDocument();
    await u.click(within(intrebare).getByRole("button", { name: "Nu, schimb" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(camp(panou(), "Culoare").value).toBe("");
    expect(screen.queryByText("altă culoare decât învelitoarea")).toBeNull();

    await u.selectOptions(camp(panou(), "Culoare"), "RAL 3011");
    await u.click(within(await screen.findByRole("dialog", { name: "Altă culoare decât învelitoarea" })).getByRole("button", { name: "Da, rămâne" }));
    await waitFor(() => expect(camp(panou(), "Culoare").value).toBe("RAL 3011"));
    expect(screen.getByText("altă culoare decât învelitoarea")).toBeInTheDocument();
    // culoarea invelitorii: nicio intrebare, eticheta dispare
    await u.selectOptions(camp(panou(), "Culoare"), "RAL 7016");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(camp(panou(), "Culoare").value).toBe("RAL 7016"));
    expect(screen.queryByText("altă culoare decât învelitoarea")).toBeNull();
  });

  it("pct. 12 - randurile cu bife: bifata rubrica aflata pe culoarea invelitorii, nebifata cea aleasa pe alta culoare; unde culoarea noua nu exista, randul o spune", () => {
    const s = cuRubrici();
    expect(randuriCulori(s, catalog.ref, "RAL 7016", "RAL 8017")).toEqual([
      { id: idSectiune(RUBRICI.standard, { ral: "RAL 3005", finisaj: "lucios", grosime: "0,50 mm" }), nume: "secțiunea de sine stătătoare de accesorii standard", culoare: "RAL 3005", bifata: false, exista: false },
      { id: idPluvial("mat", "125 / 90", "RAL 7016"), nume: "sistemul pluvial", culoare: "RAL 7016", bifata: true, exista: true },
      { id: idLungimi("l1"), nume: "accesoriul la lungimi 1 (D05)", culoare: "RAL 3011", bifata: false, exista: true },
    ]);
    // rubrica aflata deja pe culoarea noua nu se intreaba
    expect(randuriCulori(s, catalog.ref, "RAL 7016", "RAL 3011").map((r) => r.nume)).not.toContain("accesoriul la lungimi 1 (D05)");
    // trecerea pe culoarea noua pastreaza produsele si cantitatile
    const dupa = treceRubricaPeCuloare(s, idPluvial("mat", "125 / 90", "RAL 7016"), "RAL 8017");
    expect(dupa.linii.find((l) => l.cheie === "p1")).toMatchObject({ culoare: { ral: "RAL 8017", finisaj: "mat" }, cantitate: "1", sectiune: sectiuneaLiniei(RUBRICI.pluvial, null, { ral: "RAL 8017", finisaj: "mat", grosime: null }) });
    expect(dupa.linii.find((l) => l.cheie === "l1")).toMatchObject({ culoare: { ral: "RAL 3011" } });
    const secundara: StareEditor = { ...s, invelitori: [...s.invelitori, invelitoare({ cheie: "inv-2", culoare: "RAL 7016" })] };
    expect(treceRubricaPeCuloare(secundara, idInvelitoare("inv-2"), "RAL 8017").invelitori[1].culoare).toBe("RAL 8017");
  });

  it("schimbarea culorii invelitorii: fereastra cu bifele; „Nu” lasa culoarea, „Da, continuă” trece rubricile bifate", async () => {
    const u = userEvent.setup();
    render(<Proba initial={cuRubrici()}>{(s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await u.selectOptions(selectia("Culoare"), "RAL 8017");
    const fereastra = await screen.findByRole("dialog", { name: "Învelitoarea se schimbă" });
    const bifa = (nume: RegExp) => within(fereastra).getByRole("checkbox", { name: nume }) as HTMLInputElement;
    expect(bifa(/sistemul pluvial \(RAL 7016\) — trece și pe RAL 8017/).checked).toBe(true);
    expect(bifa(/accesoriul la lungimi 1 \(D05\) \(RAL 3011\) — trece și pe RAL 8017/).checked).toBe(false);
    expect(within(fereastra).getByText(/secțiunea de sine stătătoare de accesorii standard \(RAL 3005\) — nu există pe RAL 8017: rămâne pe RAL 3005\./)).toBeInTheDocument();
    await u.click(within(fereastra).getByRole("button", { name: "Nu" }));
    expect(ultima.invelitori[0].culoare).toBe("RAL 7016");
    expect(linia("p1")).toMatchObject({ culoare: { ral: "RAL 7016" } });

    await u.selectOptions(selectia("Culoare"), "RAL 8017");
    await u.click(within(await screen.findByRole("dialog", { name: "Învelitoarea se schimbă" })).getByRole("button", { name: "Da, continuă" }));
    expect(ultima.invelitori[0].culoare).toBe("RAL 8017");
    expect(linia("p1")).toMatchObject({ culoare: { ral: "RAL 8017" } });
    expect(linia("l1")).toMatchObject({ culoare: { ral: "RAL 3011" } });
    expect(linia("s1")).toMatchObject({ culoare: { ral: "RAL 3005" } });
    // ce a ramas pe alta culoare poarta eticheta (din date)
    expect(altaCuloare(ultima, idLungimi("l1"), "RAL 3011")).not.toBeNull();
    expect(altaCuloare(ultima, idPluvial("mat", "125 / 90", "RAL 8017"), "RAL 8017")).toBeNull();
  });

  it("fara rubrici cu culoarea lor, culoarea invelitorii se schimba fara fereastra (accesoriile legate urmeaza singure)", async () => {
    const u = userEvent.setup();
    render(<Proba initial={stare([legata("a", BORD_MAT, "12")])}>{(s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />}</Proba>);
    await u.selectOptions(selectia("Culoare"), "RAL 8017");
    expect(ultima.invelitori[0].culoare).toBe("RAL 8017");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("randul „Culori în comandă” din fereastra de la „De comandat”: doar cand oferta are mai multe culori", () => {
    const inv = { id: "i1", culoare: "RAL 7016", finisaj: "mat" };
    const l = (rubrica: string, invelitoareId: string | null, culoareRal: string | null) => ({ rubrica, invelitoareId, culoareRal });
    const oferta = (linii: unknown[]) => ({ invelitori: [inv], linii }) as unknown as OfertaDetaliu;
    expect(culoriInComanda(oferta([l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 3011")]))).toBe("Culori în comandă: învelitoare (mat) și accesorii RAL 7016 · sistem pluvial RAL 3011");
    expect(culoriInComanda(oferta([l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 7016"), l(RUBRICI.sipca, null, "8017")]))).toBe("Culori în comandă: învelitoare (mat), accesorii și sistem pluvial RAL 7016 · șipcă RAL 8017");
    // o singura culoare: randul nu apare
    expect(culoriInComanda(oferta([l(RUBRICI.standard, "i1", null), l(RUBRICI.pluvial, null, "RAL 7016")]))).toBeNull();

    render(<DialogLivrareBilka etichetaConfirmare="Pune „De comandat”" culori="Culori în comandă: învelitoare (mat) și accesorii RAL 7016 · sistem pluvial RAL 3011" onConfirma={async () => undefined} onRenunta={() => undefined} />);
    expect(screen.getByText("Culori în comandă: învelitoare (mat) și accesorii RAL 7016 · sistem pluvial RAL 3011")).toBeInTheDocument();
  });
});

// S31, oprirea 3 (M19; „Decizii la planul S31” pct. 14): pe oferta transmisa clientului, cand prima modificare
// e una care deschide o fereastra a opririi 2, intai vine intrebarea „variantă sau aici”; la „Modific aici”
// urmeaza fereastra opririi 2; la „Creează variantă” modificarea inceputa nu se aplica. Niciodata doua deodata.
describe("pct. 14 - ordinea ferestrelor pe oferta transmisa", () => {
  // editorul de proba pe o oferta transmisa: „set”-ul trece prin poarta, ca in fila Produse
  function EditorTransmis({ initial, children }: { initial: StareEditor; children: (stare: StareEditor, set: (f: (s: StareEditor) => StareEditor) => void) => ReactNode }) {
    const cuAcord = useAcordTransmisa();
    const [s, setS] = useState(initial);
    ultima = s;
    const potriviri = usePotriviri(s, true);
    return (
      <Intrebari stare={s} potriviri={potriviri}>
        {children(s, (f) => cuAcord(() => setS(f)))}
      </Intrebari>
    );
  }
  const peTransmisa = (initial: StareEditor, varianta: () => void, copii: (stare: StareEditor, set: (f: (s: StareEditor) => StareEditor) => void) => ReactNode) =>
    render(
      <PoartaTransmisa ofertaId="o1" transmisa onVarianta={varianta}>
        <EditorTransmis initial={initial}>{copii}</EditorTransmis>
      </PoartaTransmisa>,
    );
  const singuraFereastra = async (nume: string) => {
    const f = await screen.findByRole("dialog", { name: nume });
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    return f;
  };
  const TRANSMISA = "Oferta a fost transmisă clientului";

  it("schimbarea finisajului: intai intrebarea M19, apoi - la „Modific aici” - fereastra „Învelitoarea se schimbă”", async () => {
    const u = userEvent.setup();
    const varianta = vi.fn();
    peTransmisa(stare([legata("a", BORD_MAT, "12")]), varianta, (s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />);
    await u.selectOptions(selectia("Finisaj"), "lucios");
    const intrebare = await singuraFereastra(TRANSMISA);
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "mat", produsId: "t18-mat-50" });
    await u.click(within(intrebare).getByRole("button", { name: "Modific aici" }));
    const fereastra = await singuraFereastra("Învelitoarea se schimbă");
    expect(within(fereastra).getByText("Accesoriul completat trece și el pe lucios · 0,50 · RAL 7016.")).toBeInTheDocument();
    await u.click(within(fereastra).getByRole("button", { name: "Da, continuă" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "lucios", produsId: "t18-lucios-50" });
    expect(linia("a")).toMatchObject({ produs: { id: "bord-luc" }, cantitate: "12" });
    expect(varianta).not.toHaveBeenCalled();
  });

  it("schimbarea finisajului si „Creează variantă”: nicio a doua fereastra, invelitoarea si accesoriile raman cum erau", async () => {
    const u = userEvent.setup();
    const varianta = vi.fn();
    peTransmisa(stare([legata("a", BORD_MAT, "12")]), varianta, (s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />);
    await u.selectOptions(selectia("Finisaj"), "lucios");
    await u.click(within(await singuraFereastra(TRANSMISA)).getByRole("button", { name: "Creează variantă" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(varianta).toHaveBeenCalledTimes(1);
    expect(ultima.invelitori[0]).toMatchObject({ finisaj: "mat", produsId: "t18-mat-50", culoare: "RAL 7016" });
    expect(linia("a")).toMatchObject({ produs: { id: "bord-mat" }, cantitate: "12" });
    expect(selectia("Finisaj").value).toBe("mat");
  });

  it("butonul „Trece accesoriile pe cheia învelitorii”: intai intrebarea M19, apoi fereastra lui", async () => {
    const u = userEvent.setup();
    const salvata = stare([legata("a", BORD_MAT, "12")], { produsId: "t18-lucios-50", finisaj: "lucios" });
    peTransmisa(salvata, () => undefined, (s, set) => <Invelitori catalog={catalog} stare={s} set={set} poate structura={null} />);
    await u.click(await screen.findByRole("button", { name: "Trece accesoriile pe cheia învelitorii" }));
    await u.click(within(await singuraFereastra(TRANSMISA)).getByRole("button", { name: "Modific aici" }));
    await u.click(within(await singuraFereastra("Accesoriile trec pe cheia învelitorii")).getByRole("button", { name: "Da, continuă" }));
    expect(linia("a")).toMatchObject({ produs: { id: "bord-luc" }, cantitate: "12" });
  });

  it("alta culoare intr-o rubrica: intai intrebarea M19, apoi „Altă culoare decât învelitoarea”", async () => {
    const u = userEvent.setup();
    peTransmisa(stare([pluvial("p1", "RAL 7016")]), () => undefined, (s, set) => <Pluvial catalog={catalog} stare={s} set={set} poate structura={null} />);
    const panou = async () => (await screen.findByText(/^Sistem pluvial A/)).closest(".panou") as HTMLElement;
    await waitFor(async () => expect(camp(await panou(), "Culoare").value).toBe("RAL 7016"));
    await u.selectOptions(camp(await panou(), "Culoare"), "RAL 3011");
    await u.click(within(await singuraFereastra(TRANSMISA)).getByRole("button", { name: "Modific aici" }));
    const culoare = await singuraFereastra("Altă culoare decât învelitoarea");
    expect(within(culoare).getByText("Învelitoarea e RAL 7016 mat. La sistemul pluvial ai ales RAL 3011. Rămâne așa?")).toBeInTheDocument();
    await u.click(within(culoare).getByRole("button", { name: "Da, rămâne" }));
    await waitFor(async () => expect(camp(await panou(), "Culoare").value).toBe("RAL 3011"));
    expect(linia("p1")).toMatchObject({ culoare: { ral: "RAL 3011" } });
  });
});
