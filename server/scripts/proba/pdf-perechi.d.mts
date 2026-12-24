// Tipurile functiilor din pdf-perechi.mjs folosite de teste.
export interface DocumentDePereche {
  tip: string;
  nume: string;
  titlu: string;
}
export const DOCUMENTE: DocumentDePereche[];
export function numeleFisierului(document: DocumentDePereche, parte: string): string;
export interface DiferentaDeText {
  pagina: number;
  randul: number;
  birou: string;
  server: string;
}
export function comparaPerechea(paginiBirou: string[], paginiServer: string[]): { pagini: { birou: number; server: number }; lafel: boolean; diferente: DiferentaDeText[] };
export function textulPaginilor(octeti: Uint8Array): Promise<string[]>;
export function compara(folder: string): Promise<{ lafel: boolean; raport: string }>;
