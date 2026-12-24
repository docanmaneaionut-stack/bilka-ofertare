// Tipurile functiilor din suita-din-arhiva.mjs folosite de teste.
export interface Copiere {
  etapa: string;
  din: string | null;
  surse: string[];
  dest: string;
  inFolder: boolean;
}
export function copieriDinDockerfile(text: string, tinta: string): Copiere[];
export function mediulServiciului(compunere: string, serviciu: string): Record<string, string>;
