import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Compunere } from "../api";
import { TotalOferta } from "./oferta/CompunerePret";
import { NumarOferta } from "./oferta/NumarOferta";

// V16 (docs/OBSERVATII-ECRAN.md v1.11; „Decizii la planul S33”, pct. 8): pe telefon, la oferta oprita, randul de sus
// nu mai iese din ecran - mentiunea rosie cu numele opririi nu mai sta in el; ramane doar semnul rosu, pe butonul de
// total (numele opririi se citeste in lista deschisa din total, pe randul rosu, si in fila „Produse”). Tot pe
// telefon, varianta se scrie scurt langa numar („· v2”). Pe desktop nu se schimba nimic.
// Ce se vede pe fiecare latime hotaraste foaia de stil - masurat in browser (s33b-fata-de-varianta.cjs).

const COMPUNERE: Compunere = {
  totalLei: "1667.61",
  nrAltaCuloare: 0,
  zonaB: null,
  randuri: [{ loc: "inv:1", rubrica: "invelitori", nume: "Învelitoare principală", peCe: "T18 · lucios", caInvelitoarea: null, cat: "23,00 mp", lei: "1667.61", linii: ["l"], altaCuloare: null, oprire: null }],
};

describe("V16 - rândul de sus al ofertei, pe telefon", () => {
  it("oferta oprită: pe butonul de total stă semnul roșu, cu numele opririi la îndemână", () => {
    render(<TotalOferta total="1.667,61 lei" compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} oprire="accesorii pe altă cheie" />);
    const semn = document.querySelector("button.total-buton .total-oprire");
    expect(semn).toHaveTextContent("●");
    expect(semn).toHaveAttribute("title", "oferta e oprită: accesorii pe altă cheie");
    // totalul ramane cel citit de scripturile vechi
    expect(document.querySelector("button.total-buton strong.total-oferta")).toHaveTextContent("1.667,61 lei");
  });

  it("oferta care nu e oprită: niciun semn roșu pe total", () => {
    render(<TotalOferta total="1.667,61 lei" compunere={COMPUNERE} onRand={vi.fn()} onOprire={vi.fn()} />);
    expect(document.querySelector(".total-oprire")).toBeNull();
  });

  it("numărul ofertei: varianta se scrie întreagă, iar scurt („· v2”) o ține la îndemână pentru telefon", () => {
    const { unmount } = render(<NumarOferta numar="ZEG-0012" versiune={2} />);
    const titlu = screen.getByRole("heading", { level: 1 });
    // textul titlului ramane cel dinainte (asa il citesc si scripturile vechi)
    expect(titlu.textContent).toBe("ZEG-0012 · varianta 2");
    expect(titlu.querySelector(".varianta")).toHaveAttribute("data-scurt", " · v2");
    expect(titlu.querySelector(".varianta .varianta-lung")).toHaveTextContent("· varianta 2");
    unmount();
    render(<NumarOferta numar="ZEG-0012" versiune={1} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ZEG-0012");
    expect(document.querySelector(".varianta")).toBeNull();
  });
});
