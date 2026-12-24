import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P6; „Decizii la planul S34” pct. 6): VERSIUNEA softului =
// commitul scurt si data lui. Vine din fisierul VERSIUNE de la radacina depozitului, pe care „git archive” il
// completeaza singur la impachetare (.gitattributes: export-subst) - arhiva unei versiuni ramane exact arhiva
// unui commit, fara niciun fisier adaugat de mana. In depozit (la birou) fisierul e necompletat: „dezvoltare”.

export interface Versiune {
  commit: string;
  data: string | null;
}

export const VERSIUNE_DEZVOLTARE: Versiune = { commit: "dezvoltare", data: null };

// radacina depozitului / a versiunii despachetate: la fel din server/src si din server/dist
export const CALE_VERSIUNE = fileURLToPath(new URL("../../VERSIUNE", import.meta.url));

const FORMA = /^([0-9a-f]{7,40}) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2})$/;

export function versiuneDinText(text: string | null): Versiune {
  const m = FORMA.exec((text ?? "").trim());
  return m ? { commit: m[1], data: m[2] } : VERSIUNE_DEZVOLTARE;
}

export function citesteVersiunea(cale: string = CALE_VERSIUNE): Versiune {
  try {
    return versiuneDinText(readFileSync(cale, "utf8"));
  } catch {
    return VERSIUNE_DEZVOLTARE;
  }
}
