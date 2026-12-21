import { lei, nr } from "../../lib/numere";

// S31, oprirea 3 (BUG-32, M21 c): mentiunea unui PDF de oferta generat inainte de o modificare - „generat pe
// oferta veche” - si, cand documentul isi tine minte totalul, totalul de pe el fata de cel de acum:
// „pe document: 14.200,00 lei · acum: 16.040,00 lei (+1.840,00 lei · +13 %)”; acelasi total = „total neschimbat”.
// Documentul fara total tinut minte (generat inainte de S31, oprirea 3) primeste doar marcajul. Nimic nu se
// opreste; documentul nemarcat nu arata nimic. Un singur loc, folosit de lista ofertei si de cea a comenzii.

type Document = { peOfertaVeche?: boolean; totalPeDocument?: string | null; totalAcum?: string | null };

export function totaluriOfertaVeche(d: Document): string | null {
  if (!d.peOfertaVeche || d.totalPeDocument == null || d.totalAcum == null) return null;
  const pe = Number(d.totalPeDocument);
  const acum = Number(d.totalAcum);
  if (!Number.isFinite(pe) || !Number.isFinite(acum)) return null;
  const diferenta = Math.round((acum - pe) * 100) / 100;
  if (diferenta === 0) return "total neschimbat";
  const semn = diferenta > 0 ? "+" : "−";
  const pct = pe === 0 ? null : Math.abs(Math.round((diferenta / pe) * 100));
  const procent = pct === null ? "" : pct === 0 ? " · sub 1 %" : ` · ${semn}${pct} %`;
  return `pe document: ${lei(pe)} · acum: ${lei(acum)} (${semn}${nr(Math.abs(diferenta))} lei${procent})`;
}

export function mentiuneOfertaVeche(d: Document): string | null {
  if (!d.peOfertaVeche) return null;
  const totaluri = totaluriOfertaVeche(d);
  return `⚠ generat pe oferta veche${totaluri ? ` · ${totaluri}` : ""}`;
}
