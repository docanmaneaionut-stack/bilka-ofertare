import { useLayoutEffect, type RefObject } from "react";

// Punctul 62.2 (docs/FISA-SERVER.md v1.18): pe telefon, ce se deschide de la un buton (meniul „⋯”, „PDF ▾”) se vede
// INTREG: cel putin 8 px pana la marginile ecranului, netaiat de cadrul listei din care face parte, iar pe ultimul rand
// se deschide in sus sau, daca nu incape nicaieri, se deruleaza pana la capat. Pe calculator nu se schimba nimic.

export const MARGINE = 8;
const SUB_BUTON = 2;
export const PE_TELEFON = "(max-width: 720px), (pointer: coarse)";

type Buton = { left: number; right: number; top: number; bottom: number };

export function locMeniu(buton: Buton, meniu: { latime: number; inaltime: number }, ecran: { latime: number; inaltime: number }) {
  const latime = Math.min(meniu.latime, ecran.latime - 2 * MARGINE);
  // ca pe calculator, cu marginea din dreapta sub cea a butonului - atat cat incape
  const stanga = Math.max(MARGINE, Math.min(buton.right - latime, ecran.latime - MARGINE - latime));
  const jos = ecran.inaltime - MARGINE - (buton.bottom + SUB_BUTON);
  const sus = buton.top - SUB_BUTON - MARGINE;
  const inJos = meniu.inaltime <= jos || jos >= sus;
  const inaltime = Math.min(meniu.inaltime, Math.max(0, inJos ? jos : sus));
  return { stanga, latime, inaltime, varf: inJos ? buton.bottom + SUB_BUTON : buton.top - SUB_BUTON - inaltime };
}

// cat din ecran e liber in jos: banda „A apărut o versiune nouă” sta peste pagina
const josulEcranului = () => Math.min(window.innerHeight, document.querySelector(".banda-versiune")?.getBoundingClientRect().top ?? Infinity);

export function useMeniuInEcran(deschis: boolean, buton: RefObject<HTMLElement | null>, meniu: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const m = meniu.current;
    if (!deschis || !m || !window.matchMedia?.(PE_TELEFON).matches) return;
    const aseaza = () => {
      const b = buton.current?.getBoundingClientRect();
      if (!b) return;
      const ecran = { latime: document.documentElement.clientWidth, inaltime: josulEcranului() };
      // marimea fireasca a meniului, neapasat de nimic
      const derulat = m.scrollTop;
      Object.assign(m.style, { position: "fixed", left: "0px", top: "0px", right: "auto", margin: "0", width: "max-content", maxWidth: `${ecran.latime - 2 * MARGINE}px`, maxHeight: "none", overflowY: "auto" });
      const l = locMeniu(b, { latime: Math.ceil(m.getBoundingClientRect().width), inaltime: Math.ceil(m.getBoundingClientRect().height) }, ecran);
      Object.assign(m.style, { left: `${l.stanga}px`, top: `${l.varf}px`, width: `${l.latime}px`, maxHeight: `${l.inaltime}px` });
      m.scrollTop = derulat;
    };
    const laDerulare = (e: Event) => e.target !== m && aseaza();
    aseaza();
    window.addEventListener("scroll", laDerulare, true);
    window.addEventListener("resize", aseaza);
    return () => {
      window.removeEventListener("scroll", laDerulare, true);
      window.removeEventListener("resize", aseaza);
      m.removeAttribute("style");
    };
  }, [deschis, buton, meniu]);
}

// lista „Din ce e compus prețul”: latimea o da foaia de stil; aici, doar cat incape in jos
export function useInaltimeInEcran(deschis: boolean, lista: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const m = lista.current;
    if (!deschis || !m || !window.matchMedia?.(PE_TELEFON).matches) return;
    const aseaza = () => {
      m.style.maxHeight = `${Math.max(120, Math.min(window.innerHeight * 0.74, josulEcranului() - MARGINE - m.getBoundingClientRect().top))}px`;
    };
    const laDerulare = (e: Event) => e.target !== m && aseaza();
    aseaza();
    window.addEventListener("scroll", laDerulare, true);
    window.addEventListener("resize", aseaza);
    return () => {
      window.removeEventListener("scroll", laDerulare, true);
      window.removeEventListener("resize", aseaza);
      m.style.maxHeight = "";
    };
  }, [deschis, lista]);
}
