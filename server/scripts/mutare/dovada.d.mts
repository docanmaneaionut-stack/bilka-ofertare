// tipurile scriptului de dovada (dovada.mjs e Node simplu: ruleaza la fel la birou si in containerul aplicatiei)
import type pg from "pg";

export const FORMAT_DOVADA: number;
export const SEMN_FIRMA_DE_PROBA: string;
export const NU_TREC_PRIN_EXPORT: Record<string, string>;
export const COLOANE_IN_AFARA_SUMEI: Record<string, Record<string, string>>;
export const FISIERE_NUMITE: { tabel: string; coloana: string }[];
export const LASATE_DEOPARTE: Record<string, { coloane: string[]; conditie: string; ce: [string, string]; motiv: string }>;
export const CLIPELE_SCRIERII: string[];
export const CLIPE_CU_ORA_BAZEI: Record<string, { coloane: string[]; motiv: string }>;
export const COLOANA_NUMITA: RegExp;

export interface DovadaTabel {
  randuri: number;
  suma: string;
  sumaIngaduitoare: string;
  coloane: Record<string, [string, string]>;
  faraCheie: boolean;
  inAfaraSumei?: Record<string, string>;
  peRand?: Record<string, string>;
  // randurile lasate deoparte cand dovada a primit exportul (pct. 53.1): numarate, in afara sumelor
  lasateDeoparte?: { randuri: number; deLa: string; motiv: string };
}
export interface Migrare {
  nume: string;
  suma: string;
  fel: "lf" | "crlf" | "alta" | "fara-fisier";
}
export interface DovadaBaza {
  sistem: { versiuneaBazei: string; codarea: string; ordonarea: string };
  tabele: Record<string, DovadaTabel>;
  nuTrec: Record<string, { randuri: number; motiv: string }>;
  migrari: Migrare[];
  migrarileVersiunii: string[];
  contoare: { serie: string; ultimul: number }[];
  propuneri: Record<string, number>;
  // cu exportul dat: cate randuri din sume au fost scrise sau schimbate la sau dupa clipa lui, pe tabele
  dupaExport?: { deLa: string; tabele: Record<string, number> };
}
export interface Fisier {
  cale: string;
  marime: number;
  suma: string;
}
export interface RezumatFisiere {
  fisiere: number;
  octeti: number;
  sumaListei: string;
  peFoldere: Record<string, { fisiere: number; octeti: number }>;
  intrari: Record<string, string>;
}
export interface Numite {
  peColoane: Record<string, { numite: number; gasite: number; negasite: number; scriseCaPeWindows: number; scriseCaPeLinux: number; inAfaraFolderului: number }>;
  negasite: number;
  nenumitePeFoldere: Record<string, { fisiere: number; octeti: number }>;
}
export interface Export {
  firme: number | null;
  firmeDeProba: number | null;
  deProba: boolean;
  complet: boolean;
  tip: "complet" | "firmă" | "necunoscut";
  format: number;
  versiuneaSoftului: string;
  facutLa: string;
  areParole: boolean;
  numaratori: Record<string, number>;
  fisiereSpuse: number | null;
  fisiere: Fisier[];
}
export interface Dovada {
  fel: "dovada-mutare";
  format: number;
  facutaLa: string;
  sistemul: string;
  baza: DovadaBaza;
  fisiere: RezumatFisiere;
  fisiereDeLucru: Omit<RezumatFisiere, "intrari">;
  numite: Numite;
  export?: Omit<Export, "fisiere" | "firmeDeProba"> & { fisiere: RezumatFisiere };
}
export interface DiferentaTabel {
  tabel: string;
  fel: "difera" | "lipseste";
  lipsesteDin?: "A" | "B";
  randuriA: number | null;
  randuriB: number | null;
  coloane: string[];
  coloaneDoarGol: string[];
  coloaneLipsa: string[];
  doarGolNecompletat: boolean;
  doarInA?: number;
  doarInB?: number;
  randuriDiferite?: number;
  randuriDiferiteDoarGol?: number;
}
export interface ComparareBaze {
  lafel: boolean;
  doarGolNecompletat: boolean;
  tabeleComparate: number;
  tabele: DiferentaTabel[];
  migrari: { lafel: boolean; aceleasiNume: boolean; doarInA: string[]; doarInB: string[]; cuAltaSuma: string[]; doarSfarsitDeRand: string[] };
  contoare: { serie: string; a: number | null; b: number | null }[];
  contoareLaFel: boolean;
}
export interface ComparareFisiere {
  lafel: boolean;
  doarInA: number;
  doarInB: number;
  diferite: number;
}
export interface Comparare {
  lafel: boolean;
  doarGolNecompletat: boolean;
  // coloanele (tabel.coloana) in care apare „gol / necompletat” si cele pentru care ingaduinta nu a fost data
  golNecompletat: { coloane: string[]; neingaduite: string[] };
  trece: boolean;
  baze: ComparareBaze;
  fisiere: ComparareFisiere;
  raport: string;
}

export function cuBazaDoarCitire<T>(adresa: string, lucru: (client: pg.Client, schema: string) => Promise<T>): Promise<T>;
export function felulMigrarii(nume: string, suma: string, folderMigrari?: string): Migrare["fel"];
export function migrarileVersiunii(folderMigrari?: string): string[];
export function dovadaBazei(client: pg.Client, schema: string, optiuni?: { cuRanduri?: boolean; folderMigrari?: string; clipaExportului?: string | null }): Promise<DovadaBaza>;
export function locurileNumite(client: pg.Client, schema: string): Promise<{ unde: string; loc: string }[]>;
export function fisiereleFolderului(folder: string): Promise<Fisier[]>;
export function eDeLucru(cale: string): boolean;
export function citesteExportul(caleZip: string): Export;
export function rezumaFisierele(lista: Fisier[]): RezumatFisiere;
export function comparaFisierele(a: Pick<RezumatFisiere, "intrari">, b: Pick<RezumatFisiere, "intrari">): ComparareFisiere;
export function verificaNumite(locuri: { unde: string; loc: string }[], listaFisierelor: Fisier[]): Numite;
export function faDovada(optiuni: { adresaBazei: string; folderDate: string; export?: string | null; cuRanduri?: boolean; folderMigrari?: string }): Promise<Dovada>;
export function comparaBazele(a: DovadaBaza, b: DovadaBaza): ComparareBaze;
export function comparaDovezi(a: Dovada, b: Dovada, optiuni?: { numeA?: string; numeB?: string; ingaduieGolNecompletat?: string[] }): Comparare;
export function spuneLasateDeoparte(baza: DovadaBaza, unde: string): string[];
export function spuneScriseDupaExport(baza: DovadaBaza): string | null;
