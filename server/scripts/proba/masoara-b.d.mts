// tipurile scriptului de masurare (masoara-b.mjs e Node simplu, ca sa ruleze fara nimic de instalat)
export const SEMN_FIRMA_DE_PROBA: string;
export const RULARI_INCALZIRE: number;
export const RULARI_MASURATE: number;
export const PDFURI_DEODATA: number;
export const CALE_OFERTA_LUNGA: string;
export const MASURATORI: Record<"B1" | "B2" | "B3" | "B4" | "B5", string>;
export class EroareProba extends Error {}
export interface Statistici {
  n: number;
  minim: number;
  median: number;
  p95: number;
  maxim: number;
}
export function statistici(valori: number[]): Statistici;
export interface RezultatMasuratoare {
  eticheta: string;
  adresa: string;
  b3PrimaRulare: number;
  oferta: { numar: string | null; linii: number; formulareBilka: number };
  masuratori: Record<string, { incalzire: number[]; valori: number[] }>;
  statistici: Record<string, Statistici>;
}
export function tabel(rezultat: Pick<RezultatMasuratoare, "masuratori"> & { b3PrimaRulare?: number | null }): string;
export function parseazaArgumente(argv: string[]): { adresa: string; cont: string; eticheta: string; iesire: string | null };
export interface RaspunsProba {
  status: number;
  corp: any;
  octeti: Buffer;
  ms: number;
}
export class Sesiune {
  constructor(adresa: string);
  adresa: string;
  cookie: string | null;
  faraProxy: boolean;
  cere(metoda: string, cale: string, corp?: unknown, optiuni?: { binar?: boolean; formular?: FormData | null }): Promise<RaspunsProba>;
  vrea(statusAsteptat: number, metoda: string, cale: string, corp?: unknown, optiuni?: { binar?: boolean; formular?: FormData | null }): Promise<RaspunsProba>;
  intra(cont: string, parola: string): Promise<{ id: string; email: string; rol: string }>;
}
export function esteFirmaDeProba(denumire: unknown): boolean;
export function verificaFirmaDeProba(sesiune: Sesiune): Promise<string>;
export interface OfertaLunga {
  descriere: string;
  client: { nume: string; telefon: string; adresa: string; localitate: string };
  grupaPct: string;
  tinta: { tip: string; valoare: string };
  invelitori: { cheie: string; cod: string; denumire: string }[];
  linii: { cheie: string; cod: string; denumire: string; cantitate: string }[];
  sipci: unknown[];
  zonaB: unknown[];
}
export function citesteOfertaLunga(cale?: string): OfertaLunga;
export function corpulOferteiLungi(sesiune: Sesiune, definitie: OfertaLunga): Promise<Record<string, unknown>>;
export function creeazaOfertaLunga(sesiune: Sesiune, definitie?: OfertaLunga, corpGata?: Record<string, unknown> | null): Promise<{ id: string; numar: string | null; corpProduse: Record<string, unknown>; linii: number }>;
export function masoara(sesiune: Sesiune, optiuni?: { eticheta?: string; definitie?: OfertaLunga; spune?: (rand: string) => void }): Promise<RezultatMasuratoare>;
