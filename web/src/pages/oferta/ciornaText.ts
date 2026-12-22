import { dataRo } from "../../api";
import { textRo } from "../../lib/numere";

// S32 (M15): textele si micile reguli fara ecran ale ciornei (componentele sunt in Ciorna.tsx)

// randul de lamurire care tine locul statusurilor (dupa „Fără client, fără număr;” scris apasat)
export const LAMURIRE_CIORNA =
  "nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după „Treci la ofertă”.";
export const DUPA_TRECERE = "după „Treci la ofertă”";

// cand a fost inceputa: azi cu ora, altfel data
export function candInceputa(iso: string, acum: Date = new Date()): string {
  const d = new Date(iso);
  const aceeasiZi =
    d.getFullYear() === acum.getFullYear() &&
    d.getMonth() === acum.getMonth() &&
    d.getDate() === acum.getDate();
  return aceeasiZi
    ? `azi, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : dataRo(d);
}

// intrebarea dinaintea stergerii spune ce se sterge: pentru cine e si ce contine
export function intrebareStergere(c: {
  pentruCine: string | null;
  continut: string | null;
}): string {
  // (continutul vine de la server cu punct zecimal: pe ecran, cu virgula - ca in lista de oferte)
  const ce = [c.pentruCine, c.continut ? textRo(c.continut) : null].filter(Boolean).join(" · ");
  return ce ? `Ștergi ciorna (${ce})?` : "Ștergi ciorna?";
}
