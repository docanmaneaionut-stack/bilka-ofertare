import { useLayoutEffect, useRef } from "react";
import { MARGINE } from "./locInEcran";

// Punctul 63 (docs/FISA-SERVER.md v1.19): pe telefon, statusurile si rubricile ofertei si filtrele din Oferte si Comenzi
// stau pe UN SINGUR RAND, tras cu degetul la stanga si la dreapta. Pastila activa se vede mereu intreaga: la deschidere
// si la schimbarea ei, randul se trage singur, doar cat e nevoie, fara sa miste pagina. Daca omul trage randul, ramane
// unde l-a lasat, pana la urmatoarea schimbare. Marginea unde randul continua e estompata (index.css, „.rand-tras”).
// Pe calculator nu se schimba nimic.

const PE_TELEFON = "(max-width: 720px)";
// cat din margine e estompat (index.css); pastila activa sta dincolo de el
export const ESTOMPAT = 24;

export function undeSeTrage(rand: { derulat: number; latime: number; total: number }, pastila: { stanga: number; latime: number }): number {
  const loc = ESTOMPAT + MARGINE / 2;
  let x = Math.max(rand.derulat, pastila.stanga + pastila.latime + loc - rand.latime);
  x = Math.min(x, pastila.stanga - loc);
  return Math.round(Math.max(0, Math.min(x, rand.total - rand.latime)));
}

export const undeContinua = (r: { derulat: number; latime: number; total: number }) => [r.derulat > 1 && "stanga", r.derulat < r.total - r.latime - 1 && "dreapta"].filter(Boolean).join(" ");

// „activ”: ce pastila e activa - la schimbarea ei, randul se trage iar
export function useRandTras<T extends HTMLElement>(activ: string | null) {
  const ref = useRef<T>(null);
  // unde l-am tras noi ultima data: daca e in alta parte, l-a tras omul
  const pus = useRef(0);

  useLayoutEffect(() => {
    const e = ref.current;
    if (!e || !window.matchMedia) return;
    const telefon = window.matchMedia(PE_TELEFON);
    let latime = -1;
    const masura = () => ({ derulat: e.scrollLeft, latime: e.clientWidth, total: e.scrollWidth });
    const margini = () => {
      const unde = telefon.matches ? undeContinua(masura()) : "";
      if (unde) e.dataset.continua = unde;
      else delete e.dataset.continua;
    };
    const trage = () => {
      const p = e.querySelector<HTMLElement>(".activ, .activa, .status-curent");
      if (telefon.matches && p && e.clientWidth > 0) {
        const r = p.getBoundingClientRect();
        e.scrollLeft = undeSeTrage(masura(), { stanga: r.left - e.getBoundingClientRect().left + e.scrollLeft, latime: r.width });
        pus.current = e.scrollLeft;
      }
      margini();
    };
    trage();
    e.addEventListener("scroll", margini, { passive: true });
    // randul care abia apare (alta fila), ecranul intors, numerele venite mai tarziu in pastile
    const lucru = () => {
      const eraAscuns = latime === 0;
      latime = e.clientWidth;
      // (randul mai lat sau pastilele mai scurte: browserul il impinge singur inapoi, la capat - nu l-a tras omul)
      const asteptat = Math.min(pus.current, e.scrollWidth - e.clientWidth);
      if (eraAscuns || Math.abs(e.scrollLeft - asteptat) <= 2) trage();
      else margini();
    };
    const urmareste = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(lucru);
    urmareste?.observe(e);
    for (const b of e.children) urmareste?.observe(b);
    return () => {
      e.removeEventListener("scroll", margini);
      urmareste?.disconnect();
    };
  }, [activ]);

  return ref;
}
