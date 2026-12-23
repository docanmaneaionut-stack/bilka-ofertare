import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Compunere, RandCompunere } from "../api";
import { CompunerePret, TotalOferta } from "./oferta/CompunerePret";
import { altaCuloare, idInvelitoare, idLungimi, idPluvial, idSectiune, idSipca, textEticheta } from "./oferta/culori";
import { RUBRICI, sistemulLiniei, type InvelitoareUI, type LinieUI, type StareEditor } from "./oferta/editor";
import cazuriText from "./oferta/s33-alta-culoare.cazuri.json?raw";

// S33, oprirea 1 (docs/MODIFICARI-S33.md v1.1, M21 (a) - „Din ce e compus prețul”):
// - totalul din capul paginii se poate deschide: clic pe el arata lista, din orice fila; al doilea clic, clicul in
//   afara ei sau Esc o inchid; langa total, semnul galben cu numarul rubricilor pe alta culoare;
// - lista: cate un rand pe rubrica (numele, pe ce e, cat e, cat face cu TVA in lei), randul de total, Zona B sub
//   el („în afara totalului”), semnul galben, randul rosu cu numele opririi si „Du-mă acolo”;
// - clicul pe un rand duce la rubrica lui;
// - semnul galben al listei (pus pe server, pe oferta salvata) e tinut la fel cu eticheta din editor (M18, S31)
//   prin fisierul comun de cazuri - acelasi pe care il citeste testul de server (server/tests/ofe-s33a.test.ts).

const rand = (r: Partial<RandCompunere> & Pick<RandCompunere, "loc" | "nume" | "lei">): RandCompunere => ({ rubrica: null, peCe: "—", caInvelitoarea: null, cat: "1 produs", linii: ["l"], altaCuloare: null, oprire: null, ...r });

// exemplul din specificatie: IDM-0061, 16.581,10 lei
const COMPUNERE: Compunere = {
  totalLei: "16581.10",
  nrAltaCuloare: 1,
  zonaB: null,
  randuri: [
    rand({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", peCe: "Iberic · Grande Mat · 0,50 mm · RAL 7016", cat: "150,00 mp", lei: "9840.00" }),
    rand({ loc: "standard:inv:1", rubrica: "standard", nume: "Accesorii standard", peCe: "Grande Mat · 0,50 mm · RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "6 produse", lei: "2150.40" }),
    rand({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", peCe: "RAL 7016", caInvelitoarea: "ca învelitoarea", cat: "4 produse", lei: "1386.20" }),
    rand({ loc: "pluvial:1", rubrica: "pluvial", nume: "Sistem pluvial A", peCe: "colorat (lucios) · 125 / 90 · RAL 8017", cat: "9 produse", lei: "3204.50", altaCuloare: "altă culoare decât învelitoarea" }),
  ],
};
const OPRITA: Compunere = {
  ...COMPUNERE,
  nrAltaCuloare: 0,
  zonaB: { linii: 2, lei: "1500.00" },
  randuri: COMPUNERE.randuri.map((r) => (r.loc === "standard:inv:1" ? { ...r, peCe: "mat · 0,50 mm · RAL 7016", oprire: { nume: "accesorii pe altă cheie", text: "Accesoriul Coamă mică e pe altă cheie decât învelitoarea Iberic · Grande Mat · 0,50 mm · RAL 7016: trece-l pe cheia învelitorii, în fila Produse" } } : { ...r, altaCuloare: null })),
};

describe("M21 (a) - lista „Din ce e compus prețul”", () => {
  it("câte un rând pe rubrică: numele, pe ce e, cât e, cât face cu TVA în lei; rândul de total; ce face lista", () => {
    render(<CompunerePret compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} />);
    const lista = screen.getByRole("region", { name: "Din ce e compus prețul" });
    expect(within(lista).getByText(/cu TVA, în lei — ca totalul de sus/)).toBeInTheDocument();
    const randuri = within(lista).getAllByRole("listitem");
    expect(randuri).toHaveLength(4);
    expect(randuri[0]).toHaveTextContent("Învelitoare principală");
    expect(randuri[0]).toHaveTextContent("Iberic · Grande Mat · 0,50 mm · RAL 7016");
    expect(randuri[0]).toHaveTextContent("150,00 mp");
    expect(randuri[0]).toHaveTextContent("9.840,00");
    expect(randuri[1]).toHaveTextContent("Grande Mat · 0,50 mm · RAL 7016 · ca învelitoarea");
    expect(randuri[1]).toHaveTextContent("6 produse");
    expect(randuri[1]).toHaveTextContent("2.150,40");
    expect(randuri[3]).toHaveTextContent("Sistem pluvial A");
    expect(randuri[3]).toHaveTextContent("3.204,50");
    // randul de total: exact totalul din capul paginii
    expect(within(lista).getByText("Total").closest(".compunere-total")).toHaveTextContent("16.581,10 lei");
    expect(within(lista).getByText(/Doar arată: nu schimbă niciun preț și nu oprește nimic\. Clic pe un rând te duce la rubrica lui, în fila Produse\./)).toBeInTheDocument();
    // fara Zona B si cu oferta salvata: niciun rand in plus
    expect(within(lista).queryByText(/În afara totalului/)).toBeNull();
    expect(within(lista).queryByText(/se aduce la zi după salvare/)).toBeNull();
  });

  it("semnul galben stă pe rândul rubricii aflate pe altă culoare, și doar pe el", () => {
    render(<CompunerePret compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} />);
    const randuri = screen.getAllByRole("listitem");
    expect(within(randuri[3]).getByText(/altă culoare decât învelitoarea/)).toHaveClass("cr-alta-culoare");
    for (const r of randuri.slice(0, 3)) expect(within(r).queryByText(/altă culoare/)).toBeNull();
    expect(randuri[3]).toHaveClass("galben");
    expect(randuri[3]).not.toHaveClass("rosu");
  });

  it("rândul roșu: numele opririi, „oprește oferta” și „Du-mă acolo”; Zona B stă sub total, în afara adunării", async () => {
    const onOprire = vi.fn();
    const onRand = vi.fn();
    render(<CompunerePret compunere={OPRITA} onRand={onRand} onOprire={onOprire} />);
    const randuri = screen.getAllByRole("listitem");
    expect(randuri[1]).toHaveClass("rosu");
    expect(randuri[1]).toHaveTextContent("accesorii pe altă cheie — oprește oferta");
    expect(within(randuri[1]).getByText(/Accesoriul Coamă mică e pe altă cheie/)).toBeInTheDocument();
    for (const k of [0, 2, 3]) expect(randuri[k]).not.toHaveClass("rosu");
    await userEvent.click(within(randuri[1]).getByRole("button", { name: /Du-mă acolo/ }));
    expect(onOprire).toHaveBeenCalledTimes(1);
    expect(onOprire.mock.calls[0][0]).toMatchObject({ loc: "standard:inv:1" });
    expect(onRand).not.toHaveBeenCalled();
    // Zona B: dupa randul de total, nu printre randurile adunate
    const zonaB = screen.getByText(/În afara totalului — Zona B \(supliment\): 2 linii · 1\.500,00 lei/);
    expect(zonaB.closest("li")).toBeNull();
    expect(screen.getByText("Total").compareDocumentPosition(zonaB) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("clicul pe un rând duce la rubrica lui; cât e ceva nesalvat, lista o spune pe un rând", async () => {
    const onRand = vi.fn();
    render(<CompunerePret compunere={COMPUNERE} nesalvat onRand={onRand} onOprire={vi.fn()} />);
    expect(screen.getByText(/Lista arată oferta salvată — se aduce la zi după salvare\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Sistem pluvial A/ }));
    expect(onRand).toHaveBeenCalledTimes(1);
    expect(onRand.mock.calls[0][0]).toMatchObject({ loc: "pluvial:1", rubrica: "pluvial" });
    // si de la tastatura
    screen.getByRole("button", { name: /Învelitoare principală/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onRand.mock.calls[1][0]).toMatchObject({ loc: "inv:1" });
  });
});

// capul paginii cu cele trei file, ca in pagina ofertei: totalul sta in zona fixa, deasupra filelor
function Pagina({ compunere, onRand = vi.fn() }: { compunere: Compunere | null; onRand?: (r: RandCompunere) => void }) {
  const [fila, setFila] = useState("generale");
  return (
    <div>
      <div className="oferta-fix">
        <TotalOferta total="16.581,10 lei" compunere={compunere} onRand={onRand} onOprire={vi.fn()} />
        {["generale", "produse", "preturi"].map((f) => (
          <button key={f} type="button" role="tab" aria-selected={fila === f} onClick={() => setFila(f)}>
            fila {f}
          </button>
        ))}
      </div>
      <p>conținutul filei {fila}</p>
    </div>
  );
}
const totalul = () => screen.getByRole("button", { name: /16\.581,10 lei/ });
const lista = () => screen.queryByRole("dialog", { name: "Din ce e compus prețul" });

describe("M21 (a) - totalul din capul paginii se poate deschide", () => {
  it("clic pe total arată lista, din fiecare filă; al doilea clic o închide", async () => {
    render(<Pagina compunere={COMPUNERE} />);
    expect(lista()).toBeNull();
    expect(totalul()).toHaveAttribute("aria-expanded", "false");
    for (const f of ["generale", "produse", "preturi"]) {
      await userEvent.click(screen.getByRole("tab", { name: `fila ${f}` }));
      expect(screen.getByText(`conținutul filei ${f}`)).toBeInTheDocument();
      await userEvent.click(totalul());
      expect(totalul()).toHaveAttribute("aria-expanded", "true");
      expect(within(lista()!).getAllByRole("listitem")).toHaveLength(4);
      expect(within(lista()!).getByText("Total").closest(".compunere-total")).toHaveTextContent("16.581,10 lei");
      await userEvent.click(totalul());
      expect(lista()).toBeNull();
    }
  });

  it("Esc o închide și lasă cursorul pe total; clicul în afara ei o închide", async () => {
    render(<Pagina compunere={COMPUNERE} />);
    await userEvent.click(totalul());
    expect(lista()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(lista()).toBeNull();
    expect(totalul()).toHaveFocus();
    await userEvent.click(totalul());
    expect(lista()).not.toBeNull();
    // clicul in lista nu o inchide
    await userEvent.click(within(lista()!).getByText("Total"));
    expect(lista()).not.toBeNull();
    await userEvent.click(screen.getByText("conținutul filei generale"));
    expect(lista()).toBeNull();
  });

  it("clicul pe un rând duce la rubrica lui și închide lista", async () => {
    const onRand = vi.fn();
    render(<Pagina compunere={COMPUNERE} onRand={onRand} />);
    await userEvent.click(totalul());
    await userEvent.click(within(lista()!).getByRole("button", { name: /Accesorii standard/ }));
    expect(onRand).toHaveBeenCalledTimes(1);
    expect(onRand.mock.calls[0][0]).toMatchObject({ loc: "standard:inv:1", rubrica: "standard" });
    expect(lista()).toBeNull();
  });

  it("lângă total: semnul galben cu numărul rubricilor pe altă culoare; fără niciuna, niciun semn", () => {
    const { unmount } = render(<Pagina compunere={COMPUNERE} />);
    expect(totalul()).toHaveTextContent("⚠");
    expect(totalul()).toHaveTextContent("1 pe altă culoare");
    // pe telefon ramane doar semnul: textul e cel care se ascunde
    expect(within(totalul()).getByText(/1 pe altă culoare/)).toHaveClass("doar-lat");
    unmount();
    render(<Pagina compunere={OPRITA} />);
    expect(totalul()).not.toHaveTextContent("⚠");
    expect(totalul()).not.toHaveTextContent("pe altă culoare");
  });

  it("fără listă (ofertă fără rezultat), totalul rămâne un text simplu", () => {
    render(<Pagina compunere={null} />);
    expect(screen.queryByRole("button", { name: /16\.581,10 lei/ })).toBeNull();
    expect(screen.getByText("16.581,10 lei")).toBeInTheDocument();
  });
});

describe("semnul galben al listei = eticheta din editor (M18) — aceleași cazuri ca pe server", () => {
  type Caz = { nume: string; invelitori: { culoare: string | null }[]; linii: { rubrica: string; invelitoare?: number; sistem?: string; sipca?: boolean; culoare?: { ral: string; finisaj: string; grosime: string | null } }[]; asteptat: Record<string, string> };
  const cazuri = JSON.parse(cazuriText) as Caz[];
  const ID_RUBRICA: Record<string, string> = { [RUBRICI.standard]: "standard", [RUBRICI.speciale2ml]: "speciale", [RUBRICI.fixare]: "fixare" };

  // starea editorului pentru un caz, si eticheta fiecarui loc al listei, asa cum o da editorul
  function semneleEditorului(c: Caz): Record<string, string> {
    const invelitori = c.invelitori.map((i, k) => ({ cheie: `I${k + 1}`, produsId: `p-inv-${k + 1}`, finisaj: "mat", grosime: "0,50 mm", culoare: i.culoare ?? "" }) as InvelitoareUI);
    const linii = c.linii.map((l, k) => ({ cheie: `L${k + 1}`, rubrica: l.rubrica, produs: { id: `p${k + 1}`, sistem: l.sistem ?? null, treapta: null }, cantitate: "1", invelitoare: l.invelitoare ? `I${l.invelitoare}` : null, culoare: l.culoare ?? null, pozitii: null, sectiune: "", dinLista: false }) as unknown as LinieUI);
    const s = { grupaPct: "0", precizariZonaB: "", invelitori, linii, sipci: c.linii.flatMap((l, k) => (l.sipca ? [{ linie: `L${k + 1}`, profil: "Oslo", capat: "drept", varianta: "comanda", tronsoane: [] }] : [])), zonaB: [] } as StareEditor;
    const semne: Record<string, string> = {};
    const pune = (loc: string, id: string, culoare: string | null | undefined) => {
      const ref = altaCuloare(s, id, culoare);
      if (ref) semne[loc] = textEticheta(ref);
    };
    invelitori.forEach((i, k) => k > 0 && pune(`inv:${k + 1}`, idInvelitoare(i.cheie), i.culoare));
    for (const [rubrica, id] of Object.entries(ID_RUBRICA)) {
      // sectiunile de sine statatoare ale rubricii, in ordinea primei aparitii (si cele fara cheie isi au locul)
      const chei = [...new Set(linii.filter((l) => l.rubrica === rubrica && !l.invelitoare).map((l) => JSON.stringify(l.culoare)))];
      chei.forEach((cheie, n) => {
        const culoare = JSON.parse(cheie) as LinieUI["culoare"];
        if (culoare) pune(`${id}:sec:${n + 1}`, idSectiune(rubrica, culoare), culoare.ral);
      });
    }
    const pluvial = linii.filter((l) => l.rubrica === RUBRICI.pluvial);
    [...new Set(pluvial.map((l) => idPluvial(l.culoare!.finisaj, sistemulLiniei(l, pluvial), l.culoare!.ral)))].forEach((id, n) => pune(`pluvial:${n + 1}`, id, id.split("|").at(-1)));
    s.sipci.forEach((x, n) => pune(`sipca:${n + 1}`, idSipca(x.linie), linii.find((l) => l.cheie === x.linie)?.culoare?.ral));
    for (const l of linii.filter((x) => x.rubrica === RUBRICI.lungimi)) pune("lungimi", idLungimi(l.cheie), l.culoare?.ral);
    return semne;
  }

  it("fișierul comun are cazurile", () => {
    expect(cazuri.length).toBeGreaterThanOrEqual(11);
  });
  for (const c of cazuri) {
    it(c.nume, () => {
      expect(semneleEditorului(c)).toEqual(c.asteptat);
    });
  }
});
