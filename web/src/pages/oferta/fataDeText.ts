import type { FataDeVarianta } from "../../api";
import { nr } from "../../lib/numere";

// S33 (M21 b): cum se scrie diferenta fata de varianta de baza - langa total si in caseta „Față de varianta N”
export const MINUS = "−";
export const bani = (s: string) => Math.round(Number(s) * 100);
// „+1.840,00” / „−99,99”; fara semn la zero
export const cuSemn = (s: string) => `${bani(s) > 0 ? "+" : bani(s) < 0 ? MINUS : ""}${nr(Math.abs(bani(s)) / 100)}`;

// langa total, pe pagina unei variante
export function textFataDe(f: FataDeVarianta): string {
  return bani(f.diferentaLei) === 0 ? `același total ca varianta ${f.baza.versiune}` : `${cuSemn(f.diferentaLei)} lei față de varianta ${f.baza.versiune}`;
}
// pe telefon, pe al doilea rand al butonului de total
export function textFataDeScurt(f: FataDeVarianta): string {
  return bani(f.diferentaLei) === 0 ? `la fel ca v${f.baza.versiune}` : `${cuSemn(f.diferentaLei)} · față de v${f.baza.versiune}`;
}
