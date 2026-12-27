import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ESTOMPAT, undeContinua, undeSeTrage, useRandTras } from "./randTras";

// Punctul 63 (docs/FISA-SERVER.md v1.19); asezarea adevarata se masoara in browser (s63-randuri-trase.mjs)

describe("rândul tras cu degetul", () => {
  const rand = { derulat: 0, latime: 360, total: 900 };

  it("pastila care se vede întreagă nu mișcă rândul", () => {
    expect(undeSeTrage(rand, { stanga: 100, latime: 80 })).toBe(0);
    expect(undeSeTrage({ ...rand, derulat: 200 }, { stanga: 300, latime: 80 })).toBe(200);
  });

  it("pastila ascunsă în dreapta sau în stânga: rândul se trage cât să se vadă întreagă, dincolo de partea estompată", () => {
    const dreapta = undeSeTrage(rand, { stanga: 500, latime: 80 });
    expect(580 - dreapta).toBeLessThanOrEqual(360 - ESTOMPAT);
    const stanga = undeSeTrage({ ...rand, derulat: 500 }, { stanga: 300, latime: 80 });
    expect(300 - stanga).toBeGreaterThanOrEqual(ESTOMPAT);
  });

  it("prima și ultima pastilă: rândul merge până la capăt, nu mai departe", () => {
    expect(undeSeTrage({ ...rand, derulat: 300 }, { stanga: 0, latime: 70 })).toBe(0);
    expect(undeSeTrage(rand, { stanga: 820, latime: 80 })).toBe(540);
    expect(undeSeTrage({ ...rand, total: 360 }, { stanga: 280, latime: 80 })).toBe(0);
  });

  it("marginile unde rândul continuă", () => {
    expect(undeContinua(rand)).toBe("dreapta");
    expect(undeContinua({ ...rand, derulat: 200 })).toBe("stanga dreapta");
    expect(undeContinua({ ...rand, derulat: 540 })).toBe("stanga");
    expect(undeContinua({ ...rand, total: 360 })).toBe("");
  });
});

describe("cu pagina", () => {
  afterEach(() => vi.unstubAllGlobals());

  // sase pastile de cate 100 px, intr-un rand de 300 px
  function Rand({ activ }: { activ: number }) {
    const ref = useRandTras<HTMLDivElement>(String(activ));
    return (
      <div
        ref={(e) => {
          ref.current = e;
          if (!e || "masurat" in e.dataset) return;
          e.dataset.masurat = "da";
          Object.defineProperties(e, { clientWidth: { get: () => 300, configurable: true }, scrollWidth: { get: () => 600, configurable: true } });
          e.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;
        }}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            className={i === activ ? "activ" : undefined}
            ref={(b) => {
              if (b) b.getBoundingClientRect = () => ({ left: i * 100 - (b.parentElement?.scrollLeft ?? 0), width: 100 }) as DOMRect;
            }}
          >
            {i}
          </button>
        ))}
      </div>
    );
  }
  const ecran = (telefon: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: telefon }));

  it("pe telefon: la deschidere și la schimbare, cea activă e la vedere; tras de om, rămâne până la schimbare", () => {
    ecran(true);
    const { container, rerender } = render(<Rand activ={5} />);
    const r = container.firstChild as HTMLElement;
    expect(r.scrollLeft).toBe(300);
    expect(r.dataset.continua).toBe("stanga");
    r.scrollLeft = 40;
    rerender(<Rand activ={5} />);
    expect(r.scrollLeft).toBe(40);
    rerender(<Rand activ={0} />);
    expect(r.scrollLeft).toBe(0);
    expect(r.dataset.continua).toBe("dreapta");
  });

  it("ecranul întors: rândul împins înapoi de browser nu e „tras de om”; cel tras de om rămâne", () => {
    ecran(true);
    let schimbat = () => undefined as void;
    vi.stubGlobal("ResizeObserver", class { constructor(f: () => void) { schimbat = f; } observe() {} disconnect() {} });
    const { container } = render(<Rand activ={5} />);
    const r = container.firstChild as HTMLElement;
    const masoara = (latime: number, total: number) => { vi.spyOn(r, "clientWidth", "get").mockReturnValue(latime); vi.spyOn(r, "scrollWidth", "get").mockReturnValue(total); };
    // mai lat: capatul e la 200, iar browserul duce randul acolo; apoi se ingusteaza la loc
    masoara(400, 600);
    r.scrollLeft = 200;
    schimbat();
    masoara(300, 600);
    schimbat();
    expect(r.scrollLeft).toBe(300);
    // tras de om
    r.scrollLeft = 40;
    masoara(320, 600);
    schimbat();
    expect(r.scrollLeft).toBe(40);
  });

  it("pe calculator: nimic", () => {
    ecran(false);
    const { container } = render(<Rand activ={5} />);
    const r = container.firstChild as HTMLElement;
    expect(r.scrollLeft).toBe(0);
    expect(r.dataset.continua).toBeUndefined();
  });
});
