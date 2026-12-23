import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Compunere, FataDeVarianta, RandCompunere, RandFataDe } from "../api";
import { TotalOferta } from "./oferta/CompunerePret";
import { CasetaFataDe } from "./oferta/FataDeVarianta";
import { textFataDe, textFataDeScurt } from "./oferta/fataDeText";

// S33, oprirea 2 (docs/MODIFICARI-S33.md v1.2, M21 (b) - „ce diferă față de varianta de bază”; simularea S33,
// pagina 2). Comparatia vine de pe server odata cu oferta (ofe/fataDeVarianta.ts); aici doar se arata:
// - caseta „Față de varianta N” (prima in fila „Prețuri și documente” a variantei): rubrica · varianta de baza ·
//   aceasta · diferenta; ce s-a schimbat e scos in evidenta; „neschimbat” / „alte cantități” / „adăugat” / „scos”;
//   randul de total cu diferenta in lei si in procente; randul rosu cu „Du-mă acolo”; randurile galbene;
// - langa total: „+1.980,20 lei față de varianta 1” (pe telefon, pe al doilea rand al butonului de total:
//   „+1.980,20 · față de v1”); clicul duce la caseta.

const parte = (peCe: string, cat: string, lei: string, schimbate: string[] = [], catSchimbat = false) => ({ peCe: peCe.split(" · ").map((text) => ({ text, schimbat: schimbate.includes(text) })), cat: { text: cat, schimbat: catSchimbat }, lei });
const randF = (r: Partial<RandFataDe> & Pick<RandFataDe, "loc" | "nume" | "diferentaLei">): RandFataDe => ({ rubrica: null, baza: null, aceasta: null, stare: "neschimbat", eticheta: "neschimbat", nota: null, oprire: null, ...r });

// exemplul din specificatie: IDM-0061, varianta 2 (Grande Mat) fata de varianta 1 (mat)
const FATA_DE: FataDeVarianta = {
  baza: { id: "v1", versiune: 1 },
  versiune: 2,
  dinCeAFostFacuta: true,
  mentiune: null,
  randuri: [
    randF({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", baza: parte("Iberic · mat · 0,50 mm · RAL 7016", "150,00 mp", "8000.00", ["mat"]), aceasta: parte("Iberic · Grande Mat · 0,50 mm · RAL 7016", "150,00 mp", "9840.00", ["Grande Mat"]), stare: "schimbat", eticheta: null, diferentaLei: "1840.00" }),
    randF({ loc: "standard:inv:1", rubrica: "standard", nume: "Accesorii standard", baza: parte("mat · 0,50 mm · RAL 7016", "6 produse", "2010.20", ["mat"]), aceasta: parte("Grande Mat · 0,50 mm · RAL 7016", "6 produse", "2150.40", ["Grande Mat"]), stare: "schimbat", eticheta: null, nota: "au urmat învelitoarea", diferentaLei: "140.20" }),
    randF({ loc: "fixare:inv:1", rubrica: "fixare", nume: "Fixare și etanșare", baza: parte("RAL 7016", "4 produse", "1386.20"), aceasta: parte("RAL 7016", "4 produse", "1386.20"), diferentaLei: "0.00" }),
    randF({ loc: "pluvial:1", rubrica: "pluvial", nume: "Sistem pluvial A", baza: parte("colorat (lucios) · 125 / 90 · RAL 8017", "9 produse", "3204.50"), aceasta: parte("colorat (lucios) · 125 / 90 · RAL 8017", "9 produse", "3204.50"), diferentaLei: "0.00" }),
  ],
  totalBazaLei: "14600.90",
  totalLei: "16581.10",
  diferentaLei: "1980.20",
  procent: 14,
  atentionari: [],
  subsol: "Curs: același în amândouă variantele (5,3485 din 22.12.2026).",
};
const caseta = (f: FataDeVarianta, onOprire = vi.fn()) => {
  render(
    <MemoryRouter>
      <CasetaFataDe fataDe={f} onOprire={onOprire} />
    </MemoryRouter>,
  );
  return screen.getByRole("region", { name: `Față de varianta ${f.baza.versiune}` });
};

describe("M21 (b) - caseta „Față de varianta N”", () => {
  it("capul casetei: cu ce se compară, „Deschide varianta 1”, coloanele celor două variante", () => {
    const c = caseta(FATA_DE);
    expect(within(c).getByRole("heading", { name: "Față de varianta 1" })).toBeInTheDocument();
    expect(within(c).getByText("varianta din care a fost făcută aceasta")).toBeInTheDocument();
    expect(within(c).getByRole("link", { name: "Deschide varianta 1" })).toHaveAttribute("href", "/oferte/v1");
    const antet = c.querySelector(".fd-antet")!;
    expect(antet).toHaveTextContent("Rubrica");
    expect(antet).toHaveTextContent("Varianta 1");
    expect(antet).toHaveTextContent("Varianta 2 — aceasta");
    expect(antet).toHaveTextContent("Diferența (lei)");
  });

  it("rândurile: ce era, ce e, ce s-a schimbat scos în evidență, diferența cu semn; „neschimbat” fără diferență", () => {
    const c = caseta(FATA_DE);
    const randuri = within(c).getAllByRole("listitem");
    expect(randuri).toHaveLength(4);
    expect(randuri[0]).toHaveTextContent("Învelitoare principală");
    const baza = randuri[0].querySelector(".fd-baza")!;
    const aceasta = randuri[0].querySelector(".fd-aceasta")!;
    expect(baza).toHaveTextContent("Iberic · mat · 0,50 mm · RAL 7016");
    expect(baza).toHaveTextContent("150,00 mp");
    expect(baza).toHaveTextContent("8.000,00");
    expect(aceasta).toHaveTextContent("Iberic · Grande Mat · 0,50 mm · RAL 7016");
    expect(aceasta).toHaveTextContent("9.840,00");
    // doar ce difera e scos in evidenta
    expect([...baza.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["mat"]);
    expect([...aceasta.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["Grande Mat"]);
    expect(randuri[0].querySelector(".fd-diferenta")).toHaveTextContent("+1.840,00");
    // accesoriile care au urmat invelitoarea
    expect(randuri[1]).toHaveTextContent("au urmat învelitoarea");
    expect(randuri[1].querySelector(".fd-diferenta")).toHaveTextContent("+140,20");
    // neschimbat: fara evidentieri, liniuta la diferenta
    expect(randuri[2]).toHaveTextContent("neschimbat");
    expect(randuri[2].querySelectorAll("mark")).toHaveLength(0);
    expect(randuri[2].querySelector(".fd-diferenta")).toHaveTextContent("—");
    expect(randuri[2].querySelector(".fd-baza")).toHaveTextContent("1.386,20");
    expect(randuri[2].querySelector(".fd-aceasta")).toHaveTextContent("1.386,20");
  });

  it("rândul de total: cele două totaluri, diferența în lei și în procente", () => {
    const total = caseta(FATA_DE).querySelector(".fd-total")!;
    expect(total).toHaveTextContent("Total cu TVA");
    expect(total).toHaveTextContent("14.600,90 lei");
    expect(total).toHaveTextContent("16.581,10 lei");
    expect(total).toHaveTextContent("+1.980,20 lei");
    expect(total).toHaveTextContent("+14 %");
  });

  it("diferența în minus, sub 1 %, același total, fără total la varianta de bază", () => {
    const { unmount } = render(
      <MemoryRouter>
        <CasetaFataDe fataDe={{ ...FATA_DE, totalBazaLei: "16040.00", totalLei: "14200.00", diferentaLei: "-1840.00", procent: -11 }} onOprire={vi.fn()} />
      </MemoryRouter>,
    );
    expect(document.querySelector(".fd-total")).toHaveTextContent("−1.840,00 lei");
    expect(document.querySelector(".fd-total")).toHaveTextContent("−11 %");
    unmount();
    const sub = render(
      <MemoryRouter>
        <CasetaFataDe fataDe={{ ...FATA_DE, totalBazaLei: "10000.00", totalLei: "10049.00", diferentaLei: "49.00", procent: 0 }} onOprire={vi.fn()} />
      </MemoryRouter>,
    );
    expect(document.querySelector(".fd-total")).toHaveTextContent("+49,00 lei");
    expect(document.querySelector(".fd-total")).toHaveTextContent("sub 1 %");
    sub.unmount();
    const la = render(
      <MemoryRouter>
        <CasetaFataDe fataDe={{ ...FATA_DE, totalBazaLei: "16581.10", diferentaLei: "0.00", procent: 0 }} onOprire={vi.fn()} />
      </MemoryRouter>,
    );
    expect(document.querySelector(".fd-total")).toHaveTextContent("același total");
    expect(document.querySelector(".fd-total")).not.toHaveTextContent("%");
    la.unmount();
    render(
      <MemoryRouter>
        <CasetaFataDe fataDe={{ ...FATA_DE, totalBazaLei: "0.00", diferentaLei: "16581.10", procent: null }} onOprire={vi.fn()} />
      </MemoryRouter>,
    );
    expect(document.querySelector(".fd-total")).toHaveTextContent("+16.581,10 lei");
    expect(document.querySelector(".fd-total")).not.toHaveTextContent("%");
  });

  it("rubrica adăugată și rubrica scoasă: „nu era în varianta 1 → adăugat”, „scos”; etichetele celorlalte stări", () => {
    const f: FataDeVarianta = {
      ...FATA_DE,
      randuri: [
        randF({ loc: "inv:1", nume: "Învelitoare principală", baza: parte("T18 · mat", "20,00 mp", "1000.00", [], true), aceasta: parte("T18 · mat", "24,00 mp", "1200.00", [], true), stare: "alte-cantitati", eticheta: "alte cantități", diferentaLei: "200.00" }),
        randF({ loc: "standard:sec:1", nume: "Accesorii standard — de sine stătătoare", aceasta: parte("mat · 0,50 mm · RAL 3005", "1 produs", "77.13"), stare: "adaugat", eticheta: "nu era în varianta 1 → adăugat", diferentaLei: "77.13" }),
        randF({ loc: "fixare:inv:1", nume: "Fixare și etanșare", baza: parte("—", "1 produs", "99.99"), stare: "scos", eticheta: "scos", diferentaLei: "-99.99" }),
        randF({ loc: "pluvial:1", nume: "Sistem pluvial A", baza: parte("mat · 125 / 90 · RAL 8017", "2 produse", "500.00"), aceasta: parte("mat · 125 / 90 · RAL 8017", "2 produse", "500.01"), stare: "alt-pret", eticheta: "aceleași produse și cantități — alt preț", diferentaLei: "0.01" }),
      ],
    };
    const randuri = within(caseta(f)).getAllByRole("listitem");
    // „cât e” schimbat e scos in evidenta
    expect([...randuri[0].querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["20,00 mp", "24,00 mp"]);
    expect(randuri[0]).toHaveTextContent("alte cantități");
    expect(randuri[1]).toHaveClass("adaugat");
    expect(randuri[1]).toHaveTextContent("nu era în varianta 1 → adăugat");
    expect(randuri[1].querySelector(".fd-baza")).toHaveTextContent("—");
    expect(randuri[1].querySelector(".fd-diferenta")).toHaveTextContent("+77,13");
    expect(randuri[2]).toHaveClass("scos");
    expect(randuri[2].querySelector(".fd-aceasta")).toHaveTextContent("scos");
    expect(randuri[2].querySelector(".fd-diferenta")).toHaveTextContent("−99,99");
    expect(randuri[3]).toHaveTextContent("aceleași produse și cantități — alt preț");
    expect(randuri[3].querySelector(".fd-diferenta")).toHaveTextContent("+0,01");
  });

  it("rubrica din varianta aceasta care oprește oferta: rând roșu, numele opririi și „Du-mă acolo”", async () => {
    const onOprire = vi.fn();
    const oprit = { ...FATA_DE.randuri[1], nota: null, oprire: { nume: "accesorii pe altă cheie", text: "Accesoriul Coamă mică e pe altă cheie decât învelitoarea: trece-l pe cheia învelitorii, din fila Produse" } };
    const c = caseta({ ...FATA_DE, randuri: FATA_DE.randuri.map((r) => (r.loc === "standard:inv:1" ? oprit : r)) }, onOprire);
    const rand = within(c).getAllByRole("listitem")[1];
    expect(rand).toHaveClass("rosu");
    expect(rand).toHaveTextContent("accesorii pe altă cheie — oprește oferta");
    expect(rand).not.toHaveTextContent("au urmat învelitoarea");
    await userEvent.click(within(rand).getByRole("button", { name: /Du-mă acolo/ }));
    expect(onOprire).toHaveBeenCalledWith(expect.objectContaining({ loc: "standard:inv:1", rubrica: "standard" }));
    expect(within(c).getAllByRole("listitem").filter((r) => r.classList.contains("rosu"))).toHaveLength(1);
  });

  it("rândurile galbene (curs, preț de bază, adaos) și subsolul; „doar compară”", () => {
    const curs = "Varianta 1 e pe cursul 5,0921 (12.12.2026), varianta 2 pe 5,3485 (22.12.2026): o parte din diferență vine din curs, nu din produse.";
    const adaos = "Varianta 1 are adaosul real 25,00 %, varianta 2 — 27,40 %: o parte din diferență vine din adaos, nu din produse.";
    const c = caseta({ ...FATA_DE, atentionari: [curs, adaos], subsol: null });
    const galbene = [...c.querySelectorAll(".fd-atentionare")];
    expect(galbene.map((g) => g.textContent)).toEqual([`⚠ ${curs}`, `⚠ ${adaos}`]);
    expect(c.querySelector(".fd-nota")).toHaveTextContent("Doar compară: nu schimbă nimic în niciuna dintre variante.");
    expect(c.querySelector(".fd-nota")).not.toHaveTextContent("Curs: același");
  });

  it("fără atenționări: subsolul spune că e același curs; nu apare niciun rând galben", () => {
    const c = caseta(FATA_DE);
    expect(c.querySelectorAll(".fd-atentionare")).toHaveLength(0);
    expect(c.querySelector(".fd-nota")).toHaveTextContent("Curs: același în amândouă variantele (5,3485 din 22.12.2026). Doar compară: nu schimbă nimic în niciuna dintre variante.");
  });

  it("variantă făcută înainte de S33: caseta spune că softul nu știe din ce variantă a fost făcută", () => {
    const c = caseta({ ...FATA_DE, baza: { id: "v2", versiune: 2 }, versiune: 3, dinCeAFostFacuta: false, mentiune: "softul nu știe din ce variantă a fost făcută; compar cu varianta 2" });
    expect(within(c).getByRole("heading", { name: "Față de varianta 2" })).toBeInTheDocument();
    expect(within(c).getByText("softul nu știe din ce variantă a fost făcută; compar cu varianta 2")).toBeInTheDocument();
    expect(within(c).queryByText("varianta din care a fost făcută aceasta")).toBeNull();
    expect(within(c).getByRole("link", { name: "Deschide varianta 2" })).toHaveAttribute("href", "/oferte/v2");
    expect(c.querySelector(".fd-antet")).toHaveTextContent("Varianta 3 — aceasta");
  });
});

describe("M21 (b) - lângă total", () => {
  it("textul diferenței: în plus, în minus, același total; pe telefon, scurt", () => {
    expect(textFataDe(FATA_DE)).toBe("+1.980,20 lei față de varianta 1");
    expect(textFataDe({ ...FATA_DE, diferentaLei: "-1840.00" })).toBe("−1.840,00 lei față de varianta 1");
    expect(textFataDe({ ...FATA_DE, diferentaLei: "0.00" })).toBe("același total ca varianta 1");
    expect(textFataDeScurt(FATA_DE)).toBe("+1.980,20 · față de v1");
    expect(textFataDeScurt({ ...FATA_DE, diferentaLei: "-1840.00", baza: { id: "v2", versiune: 2 } })).toBe("−1.840,00 · față de v2");
    expect(textFataDeScurt({ ...FATA_DE, diferentaLei: "0.00" })).toBe("la fel ca v1");
  });

  const rand = (r: Partial<RandCompunere> & Pick<RandCompunere, "loc" | "nume" | "lei">): RandCompunere => ({ rubrica: null, peCe: "—", caInvelitoarea: null, cat: "1 produs", linii: ["l"], altaCuloare: null, oprire: null, ...r });
  const COMPUNERE: Compunere = { totalLei: "16581.10", nrAltaCuloare: 0, zonaB: null, randuri: [rand({ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", lei: "16581.10" })] };

  it("pe o variantă, lângă total stă diferența; clicul duce la casetă", async () => {
    const onFataDe = vi.fn();
    render(<TotalOferta total="16.581,10 lei" compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} fataDe={FATA_DE} onFataDe={onFataDe} />);
    const buton = screen.getByRole("button", { name: "+1.980,20 lei față de varianta 1" });
    expect(buton).toHaveClass("fata-de-buton");
    await userEvent.click(buton);
    expect(onFataDe).toHaveBeenCalledTimes(1);
    // clicul pe diferenta nu deschide lista de la (a)
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pe telefon diferența stă pe al doilea rând al butonului de total; lista deschisă are deasupra legătura spre casetă", async () => {
    const onFataDe = vi.fn();
    render(<TotalOferta total="16.581,10 lei" compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} fataDe={FATA_DE} onFataDe={onFataDe} />);
    const total = document.querySelector("button.total-buton")!;
    expect(total.querySelector(".total-fata-de")).toHaveTextContent("+1.980,20 · față de v1");
    expect(total.querySelector("strong.total-oferta")).toHaveTextContent("16.581,10 lei");
    await userEvent.click(total);
    const lista = screen.getByRole("dialog", { name: "Din ce e compus prețul" });
    await userEvent.click(within(lista).getByRole("button", { name: /Față de varianta 1 — vezi diferențele/ }));
    expect(onFataDe).toHaveBeenCalledTimes(1);
    // legatura inchide lista
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pe varianta de pornire (fără comparație) nu apare nimic în plus lângă total și nici în listă", async () => {
    render(<TotalOferta total="16.581,10 lei" compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} />);
    expect(document.querySelector(".fata-de-buton")).toBeNull();
    expect(document.querySelector(".total-fata-de")).toBeNull();
    await userEvent.click(document.querySelector("button.total-buton")!);
    expect(within(screen.getByRole("dialog")).queryByText(/Față de varianta/)).toBeNull();
  });
});
