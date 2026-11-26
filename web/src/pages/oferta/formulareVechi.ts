import type { DocumentOferta } from "../../api";

// S30 (BUG-28): ce spune lista de documente despre formularele Bilka - logica fara ecran.
// Un formular e „la zi” cand nu e nici „generat pe necesarul vechi” (produsele s-au schimbat dupa generare),
// nici „generat inainte de schimbarea livrarii” (M7, S26a). Cele doua marcaje raman separate.

type Formular = Pick<DocumentOferta, "tip" | "inainteDeSchimbareaLivrarii" | "peNecesarulVechi">;

const formularele = (documente: Formular[]) => documente.filter((d) => d.tip === "FORMULAR_BILKA");

// la „Comandat”: formularele din lista sunt TOATE pe necesarul vechi (niciunul pe necesarul de acum)
export function formularePeNecesarulVechi(documente: Formular[]): boolean {
  const f = formularele(documente);
  return f.length > 0 && f.every((d) => d.peNecesarulVechi === true);
}

// textul cu care ecranul cere regenerarea, cand niciun formular din lista nu mai e la zi; altfel null
export function cerereRegenerare(documente: Formular[]): string | null {
  const f = formularele(documente);
  if (f.length === 0 || f.some((d) => !d.peNecesarulVechi && !d.inainteDeSchimbareaLivrarii)) return null;
  const necesar = f.some((d) => d.peNecesarulVechi);
  const livrare = f.some((d) => d.inainteDeSchimbareaLivrarii);
  const ce = necesar && livrare ? "Produsele ofertei și livrarea de la Bilka s-au schimbat" : necesar ? "Produsele ofertei s-au schimbat" : "Livrarea de la Bilka s-a schimbat";
  return `${ce} după generarea formularelor: regenerează-le din „Formulare Bilka”, sus. Cele vechi rămân în listă, marcate.`;
}
