import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Utilizator } from "../api";
import { UtilizatorContext } from "../contextUtilizator";
import { inchideDocumentul, deschideDocument, deschideFisier, documentulDeschis, numeleDinRaspuns, tipulFisierului } from "../lib/documente";
import { Export } from "../pages/Export";
import { LegaturaDocument } from "./LegaturaDocument";
import { MeniuActiuni } from "./MeniuActiuni";
import { VizualizatorDocumente } from "./VizualizatorDocumente";

// Punctul 62 (docs/FISA-SERVER.md v1.18): documentele in aplicatia instalata, un singur loc care le deschide, meniurile
// care se inchid la atingere. Desenul PDF-ului si asezarea pe ecran se verifica in browser (s62-*.mjs).

const PDF = "/api/oferte/o1/documente/d1";
const deschideri = vi.fn();
let instalata = false;
let serverul: () => Promise<Response>;

const raspuns = (corp: BodyInit, tip: string, nume: string) => new Response(corp, { status: 200, headers: { "content-type": tip, "content-disposition": `attachment; filename="x"; filename*=UTF-8''${encodeURIComponent(nume)}` } });

beforeEach(() => {
  instalata = true;
  deschideri.mockReset();
  vi.stubGlobal("open", deschideri);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("standalone") && instalata, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal("fetch", vi.fn(() => serverul()));
  serverul = () => Promise.resolve(raspuns("PK", "application/octet-stream", "DMG-0007-F6.xlsm"));
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

afterEach(async () => {
  if (documentulDeschis()) {
    inchideDocumentul();
    await waitFor(() => expect(documentulDeschis()).toBeNull());
  }
  vi.unstubAllGlobals();
  for (const k of ["share", "canShare"]) delete (navigator as unknown as Record<string, unknown>)[k];
});

const partajare = (share: () => Promise<void>, poate = true) => Object.assign(navigator, { share: vi.fn(share), canShare: () => poate });

describe("un singur loc care deschide documente (62.1)", () => {
  const fisiere = Object.entries(import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true })).filter(([f]) => !/\.test\.tsx?$/.test(f));
  const undeApare = (ce: RegExp) => fisiere.flatMap(([f, text]) => text.split("\n").filter((r) => ce.test(r)).map((r) => ({ f: f.split("/").at(-1)!, r: r.trim() })));

  it("citește tot softul", () => expect(fisiere.length).toBeGreaterThan(60));

  it("ferestre noi, adrese de fișiere și descărcări: numai în funcția unică și în vizualizator", () => {
    const locuri = undeApare(/window\.open\(|[^.\w]open\(|createObjectURL|\.download\b|\bdownload(=|>|\s*\/)|location\.(href\s*=|assign|replace)\b/);
    expect([...new Set(locuri.map((l) => l.f))].sort()).toEqual(["VizualizatorDocumente.tsx", "documente.ts"]);
  });

  it("legăturile în filă nouă: doar cele spre hartă, în afara componentei unice", () => {
    const locuri = undeApare(/_blank/).filter((l) => !["documente.ts", "LegaturaDocument.tsx", "PaginiPdf.tsx"].includes(l.f));
    expect(locuri.length).toBe(3);
    for (const l of locuri) expect(`${l.f}: ${l.r}`).toMatch(/href=\{(c\.locatieUrl|b\.locatieUrl|l\.url)\}/);
  });

  it("adresele documentelor și ale atașamentelor trec toate prin ea", () => {
    const locuri = undeApare(/caleDocument|caleAtasament|caleDescarcare|apiDocumente\.cale\b|urlSablonBilka/).filter((l) => l.f !== "api.ts");
    expect(locuri.length).toBeGreaterThanOrEqual(11);
    for (const l of locuri) expect(`${l.f}: ${l.r}`).toMatch(/<LegaturaDocument .*cale=\{|deschideDocument\(/);
  });
});

describe("în browser, ca înainte", () => {
  it("documentul se deschide în filă nouă, fără vizualizator", () => {
    instalata = false;
    render(<VizualizatorDocumente />);
    deschideDocument(PDF, "Deviz");
    expect(deschideri).toHaveBeenCalledWith(PDF, "_blank", "noopener");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("legătura e cea obișnuită: fila nouă sau, cu „peLoc”, descărcarea", () => {
    instalata = false;
    render(<><LegaturaDocument cale={PDF}>a</LegaturaDocument><LegaturaDocument cale={PDF} peLoc>b</LegaturaDocument></>);
    expect(screen.getByText("a")).toHaveAttribute("target", "_blank");
    expect(screen.getByText("b")).not.toHaveAttribute("target");
    expect(screen.getByText("a")).toHaveAttribute("href", PDF);
  });
});

describe("în aplicația instalată: vizualizatorul", () => {
  const deschide = async () => {
    render(<><VizualizatorDocumente /><LegaturaDocument cale={PDF} nume="Formular Bilka">documentul</LegaturaDocument></>);
    fireEvent.click(screen.getByText("documentul"));
    return screen.findByRole("dialog");
  };

  it("se deschide peste pagină, cu „‹ Înapoi”, numele adevărat, mărimea și „Trimite / Salvează”", async () => {
    const d = await deschide();
    expect(deschideri).not.toHaveBeenCalled();
    await screen.findByText("Fișierul acesta nu se poate arăta aici.", { exact: false });
    expect(d.querySelector(".viz-nume")).toHaveTextContent("DMG-0007-F6.xlsm");
    expect(d).toHaveTextContent("1 KB");
    expect(screen.getByRole("button", { name: "Trimite / Salvează" })).toBeEnabled();
  });

  it("„Înapoi” închide documentul, iar rutarea paginii nu află nimic", async () => {
    const rutare = vi.fn();
    window.addEventListener("popstate", rutare);
    const adresa = window.location.href;
    await deschide();
    fireEvent.click(screen.getByRole("button", { name: "‹ Înapoi" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.href).toBe(adresa);
    expect(rutare).not.toHaveBeenCalled();
    window.removeEventListener("popstate", rutare);
  });

  it("gestul „înapoi” al telefonului face același lucru", async () => {
    await deschide();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("„Trimite / Salvează” dă telefonului fișierul adus, cu numele lui; foaia închisă de om nu e o eroare", async () => {
    partajare(() => Promise.reject(new DOMException("închisă", "AbortError")));
    await deschide();
    const b = screen.getByRole("button", { name: "Trimite / Salvează" });
    await waitFor(() => expect(b).toBeEnabled());
    fireEvent.click(b);
    await waitFor(() => expect(b).toBeEnabled());
    const [{ files }] = vi.mocked(navigator.share).mock.calls[0] as [{ files: File[] }];
    expect(files[0].name).toBe("DMG-0007-F6.xlsm");
    expect(files[0].type.toLowerCase()).toBe("application/vnd.ms-excel.sheet.macroenabled.12");
    expect(screen.queryByRole("alert")).toBeNull();
    // fisierul era deja adus: o singura cerere
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("unde partajarea nu există, fișierul se descarcă", async () => {
    partajare(() => Promise.resolve(), false);
    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    await deschide();
    const b = screen.getByRole("button", { name: "Trimite / Salvează" });
    await waitFor(() => expect(b).toBeEnabled());
    fireEvent.click(b);
    expect(clic).toHaveBeenCalledTimes(1);
    expect((clic.mock.contexts[0] as HTMLAnchorElement).download).toBe("DMG-0007-F6.xlsm");
    expect(navigator.share).not.toHaveBeenCalled();
    clic.mockRestore();
  });

  it("documentul care nu se poate aduce spune de ce și lasă „Înapoi”", async () => {
    serverul = () => Promise.resolve(new Response(JSON.stringify({ eroare: "Documentul nu există" }), { status: 404 }));
    await deschide();
    expect(await screen.findByRole("alert")).toHaveTextContent("Documentul nu există");
    expect(screen.getByRole("button", { name: "Trimite / Salvează" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "‹ Înapoi" })).toBeEnabled();
  });

  it("fără semnal: o spune", async () => {
    serverul = () => Promise.reject(new TypeError("Failed to fetch"));
    await deschide();
    expect(await screen.findByRole("alert")).toHaveTextContent("verifică semnalul");
  });

  it("fișierul adus deja de pagină (fișa șoferului) se deschide la fel", async () => {
    render(<VizualizatorDocumente />);
    act(() => deschideFisier(new Blob(["x"], { type: "text/plain" }), "fisa-soferului-2026-12-27.pdf.txt", true));
    expect(await screen.findByRole("dialog")).toHaveTextContent("fisa-soferului-2026-12-27.pdf.txt");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("„Descarcă tot” trimite la browser", () => {
    const pagina = <UtilizatorContext value={{ id: "u", nume: "Admin", rol: "ADMIN_GENERAL" } as unknown as Utilizator}><Export /></UtilizatorContext>;
    const { unmount } = render(pagina);
    expect(screen.getByText(/din browser, nu din aplicația instalată/)).toBeInTheDocument();
    expect(document.querySelector("a.buton")).toBeNull();
    unmount();
    instalata = false;
    render(pagina);
    expect(document.querySelector("a.buton")).not.toBeNull();
  });
});

it("numele și tipul fișierului, din răspunsul serverului", () => {
  expect(numeleDinRaspuns("attachment; filename=\"Schita.pdf\"; filename*=UTF-8''Schi%C8%9B%C4%83.pdf")).toBe("Schiță.pdf");
  expect(numeleDinRaspuns('inline; filename="a.pdf"')).toBe("a.pdf");
  expect(numeleDinRaspuns(null)).toBeNull();
  expect(tipulFisierului("application/pdf; charset=x", "a")).toBe("application/pdf");
  expect(tipulFisierului("application/octet-stream", "poza.JPG")).toBe("image/jpeg");
});

it("meniul „⋯” se închide la atingerea oricărui loc din afară (62.2)", () => {
  render(<MeniuActiuni actiuni={[{ eticheta: "Copiază oferta" }]} />);
  fireEvent.click(screen.getByRole("button", { name: "⋯" }));
  fireEvent.pointerDown(screen.getByRole("menuitem"));
  expect(screen.getByRole("menu")).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
});
