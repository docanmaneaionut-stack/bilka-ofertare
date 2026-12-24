// Tipurile functiilor din liste-ordonate.mjs folosite de teste.
export const NUME_CU_PROBLEME: string[];
export const INTEROGARI: { titlu: string; sql: string; parametri?: unknown[] }[];
export interface Diferenta {
  lista: string;
  pozitia: number;
  birou: string;
  server: string;
}
export function scrieListele(client: { query: (sql: string, parametri?: unknown[]) => Promise<{ rows: any[] }> }): Promise<string>;
export function comparaListe(birou: string, server: string): { lafel: boolean; diferente: Diferenta[] };
export function raportulComparatiei(rezultat: { lafel: boolean; diferente: Diferenta[] }, cate?: number): string;
