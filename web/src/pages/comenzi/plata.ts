import type { BlocFisa } from "../../api";
import { lei } from "../../lib/numere";

// S31, oprirea 4 (docs/MODIFICARI-S31.md, M16 si M17; „Decizii la planul S31” pct. 10 si 16) - bucatile comune
// ale platilor: felurile incasarii (fixe), textele de sub suma si de pe
// fisa soferului. Metodele NU sunt scrise aici: vin din lista de referinta "metoda_plata" (de pe server);
// butoanele cu care se alege una sunt in ./AlegeMetoda.tsx.

// ------------------------------------------------------------------ M17: felul incasarii

export const FELURI_INCASARE = ["AVANS", "PLATA_PARTIALA", "REST_DE_PLATA"] as const;
export type FelIncasare = (typeof FELURI_INCASARE)[number];
export const ETICHETA_FEL: Record<FelIncasare, string> = { AVANS: "Avans", PLATA_PARTIALA: "Plată parțială", REST_DE_PLATA: "Rest de plată" };

// Textul „ce reprezintă” dupa un clic pe o bifa: bifa il completeaza cu numele ei cand e gol sau cand e chiar
// numele bifei de dinainte (pus tot de o bifa); scoasa, il goleste. Textul scris de mana nu e atins niciodata.
export function textDupaFel(text: string, felVechi: FelIncasare | null, felNou: FelIncasare | null): string {
  const pusDeBifa = text.trim() === "" || (felVechi !== null && text.trim() === ETICHETA_FEL[felVechi]);
  if (!pusDeBifa) return text;
  return felNou ? ETICHETA_FEL[felNou] : "";
}

// "3.400,00" / "3400,5" / "3400.50" / "1.000" -> numar; null cand nu e o suma
export function sumaNumar(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(t)) return null;
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// suma asa cum o asteapta serverul (fara separatorul de mii): "1.000" -> "1000", "3400,00" ramane
export function sumaPentruServer(s: string): string {
  const t = s.trim().replace(/\s/g, "");
  return /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) ? t.replace(/\./g, "") : t;
}

// sub suma: cat ramane de incasat dupa aceasta incasare (propunerea de la M17); null cat suma nu e un numar
export function ramaneDupa(restLei: string, suma: string): string | null {
  const n = sumaNumar(suma);
  if (n === null || n <= 0) return null;
  const ramane = Math.round((Number(restLei) - n) * 100) / 100;
  return ramane < 0 ? `depășește restul de încasat cu ${lei(-ramane)}` : `rămâne după această încasare: ${lei(ramane)}`;
}

// S37 (M25, pct. 4): ce mai trebuie ca incasarea sa se poata nota, spus sub butonul de salvare; null = nimic
export function lipsesteLaIncasare(i: { suma: string; ce: string; data: string }): string | null {
  const n = sumaNumar(i.suma);
  if (i.suma.trim() !== "" && (n === null || n <= 0)) return "Suma nu se înțelege: scrie-o, de pildă, 2.000,00.";
  const lipsa = [n === null && "suma", !i.ce.trim() && "felul sau ce reprezintă", !i.data && "data"].filter(Boolean);
  return lipsa.length === 0 ? null : `Mai lipsește: ${lipsa.join("; ")}.`;
}

// ------------------------------------------------------------------ M16: fisa soferului, cele trei cazuri

// numerar -> „De încasat”, mare, cu metoda langa suma; card / transfer bancar -> „Rest … — nu se încasează la
// livrare”, fara evidentiere; fara metoda (sau fara nimic de incasat) -> ca pana la S31. Ce inseamna fiecare
// metoda pentru sofer hotaraste serverul (`seIncaseazaLaLivrare`). S32 („Decizii la planul S32” pct. 9): unde
// softul nu stie, dar comanda are o metoda si mai e ceva de incasat, numele ei se scrie langa suma.
export function incasareFisa(b: Pick<BlocFisa, "restLei" | "metodaPlata" | "seIncaseazaLaLivrare">): { eticheta: string; suma: string; dupa: string; mare: boolean } {
  if (b.seIncaseazaLaLivrare === false) return { eticheta: "Rest", suma: lei(b.restLei), dupa: ` · ${b.metodaPlata ?? ""} — nu se încasează la livrare`, mare: false };
  return { eticheta: "De încasat", suma: lei(b.restLei), dupa: b.metodaPlata && Number(b.restLei) > 0 ? ` · ${b.metodaPlata}` : "", mare: true };
}
