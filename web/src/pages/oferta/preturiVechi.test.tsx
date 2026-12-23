import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AtentionarePreturi } from "../../api";
import { PreturiVechi } from "./PreturiVechi";
import { textPreturiVechi } from "./preturiVechiText";

// S33, oprirea 4 - BUG-36 (docs/MODIFICARI-S33.md, „Decizii la planul S33” pct. 11, „Textul atenționării”):
// atentionarea din fila „Prețuri și documente” spune, in cuvintele agentului (el nu vede preturile de baza),
// CATE PRODUSE sunt pe preturi vechi si pe ce lista - doua forme - si, pe randul urmator, produsele care nu mai
// sunt in lista activa, pe nume. Se numara produsele, nu liniile (numaratoarea vine de la server). Pe oferta care
// nu mai e „În lucru”: acelasi text, fara buton.
// Pasul scurt de dupa oprirea 4 (pct. 12, (2)): forma a doua („… au alt preț decât cel de acum din lista activă”)
// numara doar produsele care AU pret in lista activa, iar acesta difera de cel din oferta; produsul fara pret in
// lista activa e spus doar pe randul lui. Cand nu ramane niciunul de numarat, propozitia si butonul lipsesc, iar
// randurile cu numele raman. Forma intai nu se schimba.

const A: AtentionarePreturi = { produseVechi: 12, produseAltPret: 12, produseTotal: 15, listaOfertei: "Bilka septembrie 2026", listaActiva: "Bilka ianuarie 2027", aceeasiLista: false, faraPretActiv: [], dezactivate: [] };
const B: AtentionarePreturi = { produseVechi: 2, produseAltPret: 2, produseTotal: 15, listaOfertei: "Bilka ianuarie 2027", listaActiva: "Bilka ianuarie 2027", aceeasiLista: true, faraPretActiv: [], dezactivate: [] };

describe("BUG-36 - textul atenționării „⚠ prețuri vechi”", () => {
  it("oferta făcută pe altă listă decât cea activă: câte produse și cele două liste", () => {
    expect(textPreturiVechi(A)).toEqual({ cate: "12 din 15 produse", rest: "sunt pe prețurile listei „Bilka septembrie 2026”; lista de acum e „Bilka ianuarie 2027”.", faraPret: null, dezactivate: null });
  });

  it("lista ofertei e tot cea activă, dar un preț din ea a fost corectat: câte produse au alt preț", () => {
    expect(textPreturiVechi(B)).toEqual({ cate: "2 din 15 produse", rest: "au alt preț decât cel de acum din lista activă.", faraPret: null, dezactivate: null });
  });

  it("un singur produs: la singular; de la 20 de produse în sus, cu „de”", () => {
    expect(textPreturiVechi({ ...A, produseVechi: 1 }).rest).toBe("e pe prețurile listei „Bilka septembrie 2026”; lista de acum e „Bilka ianuarie 2027”.");
    expect(textPreturiVechi({ ...B, produseVechi: 1, produseAltPret: 1 }).rest).toBe("are alt preț decât cel de acum din lista activă.");
    expect(textPreturiVechi({ ...A, produseTotal: 19 }).cate).toBe("12 din 19 produse");
    expect(textPreturiVechi({ ...A, produseTotal: 20 }).cate).toBe("12 din 20 de produse");
    expect(textPreturiVechi({ ...A, produseVechi: 31, produseTotal: 112 }).cate).toBe("31 din 112 produse");
    expect(textPreturiVechi({ ...A, produseVechi: 31, produseTotal: 120 }).cate).toBe("31 din 120 de produse");
    expect(textPreturiVechi({ ...A, produseVechi: 1, produseTotal: 1 }).cate).toBe("1 din 1 produs");
  });

  it("oferta fără listă scrisă pe ea (sau fără listă activă): forma fără nume de liste", () => {
    expect(textPreturiVechi({ ...A, listaOfertei: null }).rest).toBe("au alt preț decât cel de acum din lista activă.");
    expect(textPreturiVechi({ ...A, listaActiva: null }).rest).toBe("au alt preț decât cel de acum din lista activă.");
  });

  it("forma a doua numără doar produsele care au preț în lista activă; forma întâi le numără pe toate cele vechi", () => {
    // trei produse vechi, dintre care unul nu mai are pret in lista activa
    const cuUnulScos = { produseVechi: 3, produseAltPret: 2, faraPretActiv: ["Coamă mică"] };
    expect(textPreturiVechi({ ...B, ...cuUnulScos })).toMatchObject({ cate: "2 din 15 produse", rest: "au alt preț decât cel de acum din lista activă." });
    expect(textPreturiVechi({ ...A, ...cuUnulScos })).toMatchObject({ cate: "3 din 15 produse", rest: "sunt pe prețurile listei „Bilka septembrie 2026”; lista de acum e „Bilka ianuarie 2027”." });
  });

  it("forma a doua, când niciun produs cu preț în lista activă nu diferă: propoziția lipsește, rândul cu numele rămâne", () => {
    expect(textPreturiVechi({ ...B, produseVechi: 1, produseAltPret: 0, faraPretActiv: ["Coamă mică"] })).toEqual({ cate: null, rest: null, faraPret: "Nu mai e în lista activă: Coamă mică — „recalculează” merge doar după ce e scos sau înlocuit.", dezactivate: null });
  });

  it("produsele care nu mai sunt în lista activă, pe nume — și de ce „recalculează” nu merge cu ele", () => {
    expect(textPreturiVechi({ ...A, faraPretActiv: ["Coamă mică", "Bordură stânga"] }).faraPret).toBe("Nu mai sunt în lista activă: Coamă mică, Bordură stânga — „recalculează” merge doar după ce sunt scoase sau înlocuite.");
    expect(textPreturiVechi({ ...A, faraPretActiv: ["Coamă mică"] }).faraPret).toBe("Nu mai e în lista activă: Coamă mică — „recalculează” merge doar după ce e scos sau înlocuit.");
  });

  it("produsele dezactivate în catalog (care mai au preț în lista activă), pe nume, pe rândul lor", () => {
    expect(textPreturiVechi({ ...A, dezactivate: ["Țiglă veche", "Jgheab vechi"] }).dezactivate).toBe("Dezactivate în catalog: Țiglă veche, Jgheab vechi — rămân în ofertă, dar nu mai pot fi adăugate.");
    expect(textPreturiVechi({ ...A, dezactivate: ["Țiglă veche"] }).dezactivate).toBe("Dezactivat în catalog: Țiglă veche — rămâne în ofertă, dar nu mai poate fi adăugat.");
  });

  it("niciun produs pe preț vechi, doar unul dezactivat: nu se spune „prețuri vechi”", () => {
    expect(textPreturiVechi({ ...B, produseVechi: 0, produseAltPret: 0, dezactivate: ["Țiglă veche"] })).toEqual({ cate: null, rest: null, faraPret: null, dezactivate: "Dezactivat în catalog: Țiglă veche — rămâne în ofertă, dar nu mai poate fi adăugat." });
  });
});

describe("BUG-36 - atenționarea pe ecran", () => {
  it("numărul de produse scris apăsat, textul și butonul „recalculează”", async () => {
    const onRecalculeaza = vi.fn();
    render(<PreturiVechi atentionare={A} cuButon lucru={false} onRecalculeaza={onRecalculeaza} />);
    const m = screen.getByRole("status");
    expect(m).toHaveTextContent("⚠ prețuri vechi: 12 din 15 produse sunt pe prețurile listei „Bilka septembrie 2026”; lista de acum e „Bilka ianuarie 2027”.");
    expect(m.querySelector("strong")).toHaveTextContent("12 din 15 produse");
    await userEvent.click(screen.getByRole("button", { name: "recalculează" }));
    expect(onRecalculeaza).toHaveBeenCalledTimes(1);
  });

  it("pe oferta care nu mai e „În lucru”: același text, fără buton", () => {
    render(<PreturiVechi atentionare={B} cuButon={false} lucru={false} onRecalculeaza={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("⚠ prețuri vechi: 2 din 15 produse au alt preț decât cel de acum din lista activă.");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("rândurile cu produsele pe nume stau sub text, fiecare pe rândul lui", () => {
    render(<PreturiVechi atentionare={{ ...A, faraPretActiv: ["Coamă mică"], dezactivate: ["Țiglă veche"] }} cuButon lucru={false} onRecalculeaza={() => undefined} />);
    const randuri = [...screen.getByRole("status").querySelectorAll(".rand-preturi-vechi")].map((r) => r.textContent);
    expect(randuri).toEqual([
      "Nu mai e în lista activă: Coamă mică — „recalculează” merge doar după ce e scos sau înlocuit.",
      "Dezactivat în catalog: Țiglă veche — rămâne în ofertă, dar nu mai poate fi adăugat.",
    ]);
  });

  it("doar un produs dezactivat (niciun preț vechi): rândul lui, fără „prețuri vechi” și fără buton", () => {
    render(<PreturiVechi atentionare={{ ...B, produseVechi: 0, produseAltPret: 0, dezactivate: ["Țiglă veche"] }} cuButon lucru={false} onRecalculeaza={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent(/^Dezactivat în catalog: Țiglă veche/);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("după o copie cu un produs scos din listă (forma a doua, nimic de numărat): doar rândul cu numele, fără „prețuri vechi” și fără buton", () => {
    render(<PreturiVechi atentionare={{ ...B, produseVechi: 1, produseAltPret: 0, faraPretActiv: ["Coamă mică"] }} cuButon lucru={false} onRecalculeaza={() => undefined} />);
    const m = screen.getByRole("status");
    expect(m).toHaveTextContent(/^Nu mai e în lista activă: Coamă mică — „recalculează” merge doar după ce e scos sau înlocuit\.$/);
    expect(m).not.toHaveTextContent("prețuri vechi");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("nimic de spus: nimic pe ecran", () => {
    const { container } = render(<PreturiVechi atentionare={null} cuButon lucru={false} onRecalculeaza={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
