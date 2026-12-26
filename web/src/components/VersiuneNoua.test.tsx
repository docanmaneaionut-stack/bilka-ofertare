import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VersiuneNoua } from "./VersiuneNoua";

// Punctul 60.4 (docs/FISA-SERVER.md v1.15): o aplicație ținută deschisă zile întregi ar rămâne pe versiunea veche. Când
// omul revine în ea, interfața întreabă /api/sanatate; dacă versiunea nu mai e cea de la încărcare, arată banda „A apărut
// o versiune nouă” cu „Reîncarcă”. Nu reîncarcă niciodată singură, iar o întrebare fără răspuns nu arată nimic.

const raspuns = (commit: string, status = 200) => Promise.resolve(new Response(JSON.stringify(status === 200 ? { status: "ok", versiune: { commit, data: null } } : { status: "eroare" }), { status }));
const cereri = vi.fn<(cale: string, o?: RequestInit) => Promise<Response>>();
let vizibila = "visible";

const linisteste = () => act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
async function revine() {
  vizibila = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  vizibila = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  await linisteste();
}
const banda = () => screen.queryByRole("status", { name: "Versiune nouă" });

beforeEach(() => {
  cereri.mockReset();
  vi.stubGlobal("fetch", cereri);
  vizibila = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => vizibila as DocumentVisibilityState);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("60.4 — banda „A apărut o versiune nouă”", () => {
  it("la încărcare ține minte versiunea; la revenire, cu aceeași versiune, nu arată nimic", async () => {
    cereri.mockImplementation(() => raspuns("aaa1111"));
    render(<VersiuneNoua />);
    await linisteste();
    expect(cereri).toHaveBeenCalledTimes(1);
    expect(cereri.mock.calls[0][0]).toBe("/api/sanatate");
    await revine();
    expect(cereri).toHaveBeenCalledTimes(2);
    expect(banda()).toBeNull();
  });

  it("la revenire, cu altă versiune: banda cu butonul „Reîncarcă”; nu reîncarcă singură, doar la apăsare", async () => {
    const reincarca = vi.fn();
    cereri.mockImplementationOnce(() => raspuns("aaa1111")).mockImplementation(() => raspuns("bbb2222"));
    render(<VersiuneNoua reincarca={reincarca} />);
    await linisteste();
    expect(banda()).toBeNull();
    await revine();
    expect(banda()).toHaveTextContent("A apărut o versiune nouă");
    await revine();
    expect(reincarca).not.toHaveBeenCalled();
    // cât e banda pe ecran nu mai are ce întreba
    expect(cereri).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Reîncarcă" }));
    expect(reincarca).toHaveBeenCalledTimes(1);
  });

  it("o întrebare fără răspuns nu arată nimic: fără semnal, server oprit, bază care nu răspunde, răspuns de neînțeles", async () => {
    cereri.mockImplementationOnce(() => raspuns("aaa1111"));
    render(<VersiuneNoua />);
    await linisteste();
    for (const pica of [() => Promise.reject(new TypeError("Failed to fetch")), () => raspuns("bbb2222", 503), () => Promise.resolve(new Response("<html>", { status: 200 })), () => Promise.resolve(new Response("{}", { status: 200 }))]) {
      cereri.mockImplementationOnce(pica);
      await revine();
      expect(banda()).toBeNull();
    }
    // semnalul a revenit: abia acum se află
    cereri.mockImplementationOnce(() => raspuns("bbb2222"));
    await revine();
    expect(banda()).not.toBeNull();
  });

  it("dacă întrebarea de la încărcare n-a avut răspuns, prima reușită devine reperul", async () => {
    cereri.mockImplementationOnce(() => Promise.reject(new TypeError("Failed to fetch"))).mockImplementationOnce(() => raspuns("aaa1111")).mockImplementationOnce(() => raspuns("bbb2222"));
    render(<VersiuneNoua />);
    await linisteste();
    await revine();
    expect(banda()).toBeNull();
    await revine();
    expect(banda()).not.toBeNull();
  });

  it("întreabă doar când omul revine: nu cât e ascunsă și nu de două ori deodată", async () => {
    cereri.mockImplementation(() => raspuns("aaa1111"));
    render(<VersiuneNoua />);
    await linisteste();
    vizibila = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    await linisteste();
    expect(cereri).toHaveBeenCalledTimes(1);
    vizibila = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    await linisteste();
    expect(cereri).toHaveBeenCalledTimes(2);
  });
});
