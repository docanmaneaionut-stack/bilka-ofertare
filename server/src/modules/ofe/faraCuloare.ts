import { numeInvelitoare } from "./documente/continut.js";
import type { OfertaCuProduse } from "./intrareMot.js";

// S31 (BUG-33 b; FISA-OFERTARE 3.1): o invelitoare fara culoare se poate oferta (pretul nu depinde de culoare),
// dar NU se poate comanda - opreste „Comandat” si generarea formularului Bilka, cu mesajul care o numeste.
// Nu e „rand incomplet”: celelalte statusuri si PDF-urile raman posibile. Motorul nu e atins - regula sta aici.

type Invelitoare = OfertaCuProduse["invelitori"][number];

export function invelitoriFaraCuloare<T extends { culoare: string | null }>(invelitori: T[]): T[] {
  return invelitori.filter((i) => !(i.culoare ?? "").trim());
}

// „Învelitoarea T18 · zincat · 0,50 mm nu are culoare …”; `urmare` = ce nu se poate face fara ea
export function mesajFaraCuloare(fara: Invelitoare[], urmare: string): string {
  const nume = fara.map((i) => numeInvelitoare(i));
  const cine = nume.length === 1 ? `Învelitoarea ${nume[0]} nu are culoare` : `Învelitorile ${nume.join("; ")} nu au culoare`;
  return `${cine}: alege culoarea în fila Produse — fără ea ${urmare}`;
}
