import type { AtentionarePreturi } from "../../api";

// S33, oprirea 4 - BUG-36 (docs/MODIFICARI-S33.md, „Decizii la planul S33” pct. 11): textul atentionarii
// „⚠ prețuri vechi” din fila „Prețuri și documente”, in cuvintele agentului (el nu vede preturile de baza).
// Doua forme: oferta facuta pe alta lista decat cea activa / lista ofertei e tot cea activa, dar un pret din ea
// a fost corectat. Pe randul urmator, produsele care nu mai sunt in lista activa, pe nume; pe al lor, cele
// dezactivate in catalog care mai au pret in ea. Numaratoarea (pe produse, nu pe linii) vine de la server.
// Pasul scurt de dupa oprirea 4 (pct. 12, (2)): forma a doua numara doar produsele care AU pret in lista activa,
// dar altul decat cel din oferta; produsul fara pret in lista activa e spus doar pe randul lui. Cand nu ramane
// niciunul de numarat, propozitia (si butonul „recalculează”) lipseste, iar randurile cu numele raman.

export interface TextPreturiVechi {
  // „12 din 15 produse” (scris apasat) si restul propozitiei; null cand niciun produs nu e pe pret vechi
  cate: string | null;
  rest: string | null;
  faraPret: string | null;
  dezactivate: string | null;
}

// „15 produse”, „20 de produse”, „1 produs”
const produse = (n: number) => (n === 1 ? "1 produs" : `${n} ${n % 100 === 0 || n % 100 >= 20 ? "de " : ""}produse`);

export function textPreturiVechi(a: AtentionarePreturi): TextPreturiVechi {
  const peAltaLista = !a.aceeasiLista && a.listaOfertei !== null && a.listaActiva !== null;
  const cate = peAltaLista ? a.produseVechi : a.produseAltPret;
  const unul = cate === 1;
  const rest = peAltaLista
    ? `${unul ? "e" : "sunt"} pe prețurile listei „${a.listaOfertei}”; lista de acum e „${a.listaActiva}”.`
    : `${unul ? "are" : "au"} alt preț decât cel de acum din lista activă.`;
  const f = a.faraPretActiv;
  const d = a.dezactivate;
  return {
    cate: cate > 0 ? `${cate} din ${produse(a.produseTotal)}` : null,
    rest: cate > 0 ? rest : null,
    faraPret:
      f.length === 0
        ? null
        : f.length === 1
          ? `Nu mai e în lista activă: ${f[0]} — „recalculează” merge doar după ce e scos sau înlocuit.`
          : `Nu mai sunt în lista activă: ${f.join(", ")} — „recalculează” merge doar după ce sunt scoase sau înlocuite.`,
    dezactivate:
      d.length === 0
        ? null
        : d.length === 1
          ? `Dezactivat în catalog: ${d[0]} — rămâne în ofertă, dar nu mai poate fi adăugat.`
          : `Dezactivate în catalog: ${d.join(", ")} — rămân în ofertă, dar nu mai pot fi adăugate.`,
  };
}
