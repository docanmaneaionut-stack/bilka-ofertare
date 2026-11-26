import type { IntrareIstoricComanda } from "../../api";
import { nr } from "../../lib/numere";

// S30 (BUG-23): corectarea comenzii manuale dupa creare - logica fara ecran. Se corecteaza rezumatul, totalul
// (lei si euro), localitatea si adresa lucrarii; numele si localitatea clientului tin de fisa clientului.

export const CAMPURI_CORECTIE = ["rezumat", "totalLei", "totalCuTvaEur", "localitateLucrarii", "adresaLucrarii"] as const;
export type CampCorectie = (typeof CAMPURI_CORECTIE)[number];

const ETICHETA: Record<CampCorectie, string> = { rezumat: "rezumatul", totalLei: "totalul (lei)", totalCuTvaEur: "totalul (euro)", localitateLucrarii: "localitatea lucrării", adresaLucrarii: "adresa lucrării" };
const eCamp = (c: string | null): c is CampCorectie => (CAMPURI_CORECTIE as readonly string[]).includes(c ?? "");
const eSuma = (c: CampCorectie) => c === "totalLei" || c === "totalCuTvaEur";

type ComandaDeCorectat = { rezumat: string; totalLei: string; totalCuTvaEur: string; client: { localitate?: string | null; adresa?: string | null }; corectat?: string[] };
export type FormularCorectie = { rezumat: string; totalLei: string; totalCuTvaEur: string; localitateLucrarii: string; adresaLucrarii: string; mentiuni: string };
export type CorpCorectie = { rezumat?: string; totalLei?: string; totalCuTvaEur?: string; localitateLucrarii?: string | null; adresaLucrarii?: string | null; mentiuni?: string };

// suma scrisa de mana („12.500,50”, „12.500”, „12500.5”, „ 12000 ”) -> forma serverului („12500.50”); punctul urmat de
// exact trei cifre e separator de mii, ca in restul aplicatiei
const sumaCurata = (text: string): string =>
  text
    .trim()
    .replace(/\s/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
const aceeasiSuma = (a: string, b: string): boolean => {
  const x = Number(sumaCurata(a));
  const y = Number(sumaCurata(b));
  return Number.isFinite(x) && Number.isFinite(y) && x === y;
};

export function formularCorectie(c: ComandaDeCorectat): FormularCorectie {
  return { rezumat: c.rezumat, totalLei: c.totalLei.replace(".", ","), totalCuTvaEur: c.totalCuTvaEur.replace(".", ","), localitateLucrarii: c.client.localitate ?? "", adresaLucrarii: c.client.adresa ?? "", mentiuni: "" };
}

// ce pleaca spre server: doar campurile schimbate; null = nimic de corectat
export function corpCorectie(c: ComandaDeCorectat, f: FormularCorectie): CorpCorectie | null {
  const corp: CorpCorectie = {};
  if (f.rezumat.trim() !== c.rezumat.trim()) corp.rezumat = f.rezumat.trim();
  if (!aceeasiSuma(f.totalLei, c.totalLei)) corp.totalLei = sumaCurata(f.totalLei);
  if (!aceeasiSuma(f.totalCuTvaEur, c.totalCuTvaEur)) corp.totalCuTvaEur = sumaCurata(f.totalCuTvaEur);
  if (f.localitateLucrarii.trim() !== (c.client.localitate ?? "").trim()) corp.localitateLucrarii = f.localitateLucrarii.trim() || null;
  if (f.adresaLucrarii.trim() !== (c.client.adresa ?? "").trim()) corp.adresaLucrarii = f.adresaLucrarii.trim() || null;
  if (Object.keys(corp).length === 0) return null;
  if (f.mentiuni.trim()) corp.mentiuni = f.mentiuni.trim();
  return corp;
}

// asteriscul rosu din rand: ce parte a comenzii a fost corectata dupa creare
export function campuriCorectate(c: { corectat?: string[] }): { rezumat: boolean; total: boolean; lucrare: boolean } {
  const are = (camp: CampCorectie) => (c.corectat ?? []).includes(camp);
  return { rezumat: are("rezumat"), total: are("totalLei") || are("totalCuTvaEur"), lucrare: are("localitateLucrarii") || are("adresaLucrarii") };
}
export const textCorectat = (campuri: string[]): string => campuri.filter(eCamp).map((c) => ETICHETA[c]).join(", ");

export type IstoricCamp = { camp: CampCorectie; eticheta: string; initial: string | null; schimbari: { dupa: string | null; de: string; la: string; mentiuni: string | null }[] };

// „Vezi istoric”: pe fiecare camp corectat, valoarea initiala si fiecare schimbare (cine, cand), in ordinea lor
export function istoricCorectii(istoric: IntrareIstoricComanda[]): IstoricCamp[] {
  const corectii = istoric.filter((i) => i.tip === "corectie" && eCamp(i.camp)).sort((a, b) => new Date(a.moment).getTime() - new Date(b.moment).getTime());
  const valoare = (camp: CampCorectie, v: string | null) => (v !== null && eSuma(camp) ? nr(v, 2) : v);
  return CAMPURI_CORECTIE.flatMap((camp) => {
    const ale = corectii.filter((i) => i.camp === camp);
    if (ale.length === 0) return [];
    const eticheta = ETICHETA[camp];
    return [{ camp, eticheta: eticheta[0].toUpperCase() + eticheta.slice(1), initial: valoare(camp, ale[0].valoareInainte), schimbari: ale.map((i) => ({ dupa: valoare(camp, i.valoareDupa), de: i.numeUtilizatorLaMoment, la: i.moment, mentiuni: i.mentiuni })) }];
  });
}
