import type { InvelitoareSalvata, LinieSalvata, OfertaDetaliu, ProdusEditor, ReferinteEditor } from "../../api";
import { culoriPentru, ral, RUBRICI, sectiuneaLiniei, sistemulLiniei, textCheie, type LinieUI, type StareEditor } from "./editor";

// S31, oprirea 2 (MODIFICAREA M18; docs/MODIFICARI-S31.md, „Decizii la planul S31” pct. 8 si 12) - fara ecran:
// rubricile INDEPENDENTE isi aleg singure culoarea (fiecare sistem pluvial, fiecare pozitie la lungimi, fiecare
// rubrica de sipca, sectiunile de sine statatoare, invelitoarea secundara). Cand culoarea aleasa e alta decat a
// invelitorii principale, softul intreaba o data, pe loc; cat ramane asa, rubrica poarta eticheta „altă culoare
// decât învelitoarea” - calculata din date (la redeschidere nu se intreaba nimic). Se compara CULOAREA (codul
// RAL), nu finisajul si nu grosimea. Oferta fara invelitoare: comparatia se face cu prima culoare din oferta.
// Nu opreste nimic: culorile diferite raman permise.

// „RAL 7016” = „7016”; „ZINC” = „zinc”
export const codCuloare = (c: string | null | undefined): string => (c ?? "").trim().replace(/^RAL\s*/i, "").toUpperCase();
export const aceeasiCuloare = (a: string | null | undefined, b: string | null | undefined): boolean => codCuloare(a) === codCuloare(b);

export type RubricaIndependenta = {
  id: string;
  // „sistemul pluvial A”, „accesoriul la lungimi 2 (D05)” - cum apare in intrebare, dupa „La …”
  nume: string;
  culoare: string;
  finisaj: string;
  grosime: string | null;
  // produsul dupa care se citesc exceptiile de culoare (sipca, pozitia la lungimi, invelitoarea)
  produs: ProdusEditor | null;
};

export const idInvelitoare = (cheie: string) => `inv:${cheie}`;
export const idSectiune = (rubrica: string, c: { finisaj: string; grosime?: string | null; ral: string }) => `sec:${rubrica}|${c.finisaj}|${c.grosime ?? ""}|${c.ral}`;
export const idPluvial = (finisaj: string, sistem: string, culoare: string) => `pl:${finisaj}|${sistem}|${culoare}`;
export const idSipca = (cheieLinie: string) => `sipca:${cheieLinie}`;
export const idLungimi = (cheieLinie: string) => `lung:${cheieLinie}`;

const NUME_SECTIUNE: Record<string, string> = {
  [RUBRICI.standard]: "secțiunea de sine stătătoare de accesorii standard",
  [RUBRICI.speciale2ml]: "accesoriile speciale 2 ML de sine stătătoare",
  [RUBRICI.fixare]: "secțiunea de sine stătătoare de fixare și etanșare",
};
export const numeSectiune = (rubrica: string): string => NUME_SECTIUNE[rubrica] ?? "secțiunea de sine stătătoare";
const LITERE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// rubricile independente care au o culoare, in ordinea de pe ecran
export function rubriciIndependente(s: StareEditor, invelitoriCatalog: ProdusEditor[] = []): RubricaIndependenta[] {
  const r: RubricaIndependenta[] = [];
  s.invelitori.forEach((i, k) => {
    if (k === 0 || !i.produsId || !i.culoare.trim()) return;
    r.push({ id: idInvelitoare(i.cheie), nume: `învelitoarea secundară ${k + 1}`, culoare: i.culoare, finisaj: i.finisaj, grosime: i.grosime, produs: invelitoriCatalog.find((p) => p.id === i.produsId) ?? null });
  });
  for (const rubrica of [RUBRICI.standard, RUBRICI.speciale2ml, RUBRICI.fixare]) {
    const chei = new Map<string, { finisaj: string; grosime: string | null; ral: string }>();
    for (const l of s.linii) if (l.rubrica === rubrica && !l.invelitoare && l.culoare?.ral.trim()) chei.set(textCheie(l.culoare), l.culoare);
    for (const c of chei.values()) r.push({ id: idSectiune(rubrica, c), nume: numeSectiune(rubrica), culoare: c.ral, finisaj: c.finisaj, grosime: c.grosime, produs: null });
  }
  const pluvial = s.linii.filter((l) => l.rubrica === RUBRICI.pluvial && l.culoare?.ral.trim());
  const sisteme = new Map<string, RubricaIndependenta>();
  for (const l of pluvial) {
    const sistem = sistemulLiniei(l, pluvial);
    const id = idPluvial(l.culoare!.finisaj, sistem, l.culoare!.ral);
    // culorile sistemului pluvial sunt cele ale pieselor lui (din catalog), ca in lista „Culoare” a rubricii
    if (!sisteme.has(id)) sisteme.set(id, { id, nume: "sistemul pluvial", culoare: l.culoare!.ral, finisaj: l.culoare!.finisaj, grosime: "", produs: l.produs });
  }
  [...sisteme.values()].forEach((x, k, toate) => r.push({ ...x, nume: toate.length > 1 ? `sistemul pluvial ${LITERE[k] ?? k + 1}` : x.nume }));
  s.sipci.forEach((x, k) => {
    const l = s.linii.find((y) => y.cheie === x.linie);
    if (l?.culoare?.ral.trim()) r.push({ id: idSipca(l.cheie), nume: s.sipci.length > 1 ? `șipcă (rubrica ${k + 1})` : "șipcă", culoare: l.culoare.ral, finisaj: l.culoare.finisaj, grosime: l.culoare.grosime, produs: l.produs });
  });
  s.linii
    .filter((l) => l.rubrica === RUBRICI.lungimi)
    .forEach((l, k) => {
      if (l.produs.id && l.culoare?.ral.trim()) r.push({ id: idLungimi(l.cheie), nume: `accesoriul la lungimi ${k + 1}${l.produs.treapta ? ` (${l.produs.treapta})` : ""}`, culoare: l.culoare.ral, finisaj: l.culoare.finisaj, grosime: l.culoare.grosime, produs: l.produs });
    });
  return r;
}

// "id" = rubrica de la care vine culoarea, cand oferta nu are invelitoare (null = invelitoarea principala)
export type CuloareDeReferinta = { culoare: string; text: string; dinInvelitoare: boolean; id: string | null };

// culoarea cu care se compara: a invelitorii principale; fara invelitoare, prima culoare din oferta, in ordinea
// de pe ecran ("fara": rubricile care nu se iau in seama - cea in care se alege acum)
export function culoareDeReferinta(s: StareEditor, fara: (string | undefined)[] = []): CuloareDeReferinta | null {
  const principala = s.invelitori[0];
  if (principala?.produsId && principala.culoare.trim()) return { culoare: principala.culoare, text: [principala.culoare, principala.finisaj].filter(Boolean).join(" "), dinInvelitoare: true, id: null };
  if (principala?.produsId) return null;
  const prima = rubriciIndependente(s).find((x) => !fara.includes(x.id));
  return prima ? { culoare: prima.culoare, text: prima.culoare, dinInvelitoare: false, id: prima.id } : null;
}

// eticheta: rubrica e pe alta culoare decat invelitoarea (sau, fara invelitoare, decat prima culoare din oferta -
// rubrica aceea nu poarta eticheta)
export function altaCuloare(s: StareEditor, id: string, culoare: string | null | undefined): CuloareDeReferinta | null {
  if (!codCuloare(culoare)) return null;
  const ref = culoareDeReferinta(s);
  return ref && ref.id !== id && !aceeasiCuloare(ref.culoare, culoare) ? ref : null;
}
export const textEticheta = (ref: CuloareDeReferinta): string => (ref.dinInvelitoare ? "altă culoare decât învelitoarea" : "altă culoare decât prima din ofertă");

// intrebarea de la o alegere de culoare; null = nimic de intrebat (aceeasi culoare, nicio culoare de comparat)
// "inLocDe": rubrica asa cum era inainte de alegere (sistemul pluvial isi poarta culoarea in nume)
export function intrebareAltaCuloare(s: StareEditor, p: { id: string; nume: string; culoare: string; inLocDe?: string }): string | null {
  if (!codCuloare(p.culoare)) return null;
  const ref = culoareDeReferinta(s, [p.id, p.inLocDe]);
  if (!ref || aceeasiCuloare(ref.culoare, p.culoare)) return null;
  return `${ref.dinInvelitoare ? `Învelitoarea e ${ref.text}` : `Prima culoare din ofertă e ${ref.text}`}. La ${p.nume} ai ales ${p.culoare}. Rămâne așa?`;
}

// culoarea exista la rubrica (finisajul si grosimea ei, cu exceptiile de pe produs)
export function culoareaExista(ref: ReferinteEditor, r: RubricaIndependenta, culoare: string): boolean {
  return culoriPentru(ref, r.produs, r.finisaj, r.grosime ?? "").some((c) => aceeasiCuloare(ral(c), culoare));
}

// S31 (pct. 12): la schimbarea culorii invelitorii, rubricile independente aflate pe alta culoare decat cea noua
// apar una cate una, cu bifa „trece și pe RAL …” - pusa din start la cele care aveau culoarea invelitorii (o
// urmau), nepusa la cele alese anume pe alta culoare; unde culoarea noua nu exista, randul o spune si rubrica ramane
export type RandCuloare = { id: string; nume: string; culoare: string; bifata: boolean; exista: boolean };
export function randuriCulori(s: StareEditor, ref: ReferinteEditor, culoareVeche: string, culoareNoua: string, invelitoriCatalog: ProdusEditor[] = []): RandCuloare[] {
  return rubriciIndependente(s, invelitoriCatalog)
    .filter((r) => !aceeasiCuloare(r.culoare, culoareNoua))
    .map((r) => {
      const exista = culoareaExista(ref, r, culoareNoua);
      return { id: r.id, nume: r.nume, culoare: r.culoare, bifata: exista && aceeasiCuloare(r.culoare, culoareVeche), exista };
    });
}

// rubrica trece pe culoarea data, cu produsele si cantitatile ei (cheia de culoare nu schimba produsul)
export function treceRubricaPeCuloare(s: StareEditor, id: string, culoare: string): StareEditor {
  const cuCuloarea = (l: LinieUI): LinieUI => {
    const c = { ...l.culoare!, ral: culoare };
    return { ...l, culoare: c, sectiune: sectiuneaLiniei(l.rubrica, null, c) };
  };
  if (id.startsWith("inv:")) return { ...s, invelitori: s.invelitori.map((i) => (idInvelitoare(i.cheie) === id ? { ...i, culoare } : i)) };
  if (id.startsWith("sec:")) return { ...s, linii: s.linii.map((l) => (!l.invelitoare && l.culoare && idSectiune(l.rubrica, l.culoare) === id ? cuCuloarea(l) : l)) };
  if (id.startsWith("pl:")) {
    const pluvial = s.linii.filter((l) => l.rubrica === RUBRICI.pluvial && l.culoare?.ral.trim());
    return { ...s, linii: s.linii.map((l) => (l.rubrica === RUBRICI.pluvial && l.culoare?.ral.trim() && idPluvial(l.culoare.finisaj, sistemulLiniei(l, pluvial), l.culoare.ral) === id ? cuCuloarea(l) : l)) };
  }
  return { ...s, linii: s.linii.map((l) => (l.culoare && (idSipca(l.cheie) === id || idLungimi(l.cheie) === id) && (l.rubrica === RUBRICI.sipca || l.rubrica === RUBRICI.lungimi) ? cuCuloarea(l) : l)) };
}

// „Culori în comandă: învelitoare și accesorii RAL 7016 mat · sistem pluvial RAL 3011” - randul din fereastra
// de la „De comandat”, din oferta salvata; null cand oferta are o singura culoare (sau niciuna)
const PARTE: Record<string, string> = {
  [RUBRICI.standard]: "accesorii standard",
  [RUBRICI.speciale2ml]: "accesorii speciale",
  [RUBRICI.fixare]: "fixare",
  [RUBRICI.pluvial]: "sistem pluvial",
  [RUBRICI.sipca]: "șipcă",
  [RUBRICI.lungimi]: "accesorii la lungimi",
};
export function culoriInComanda(o: Pick<OfertaDetaliu, "invelitori" | "linii">): string | null {
  const invelitori = o.invelitori as InvelitoareSalvata[];
  const linii = (o.linii as LinieSalvata[]).filter((l) => l.rubrica !== RUBRICI.invelitori);
  const grupuri = new Map<string, { culoare: string; parti: string[] }>();
  const adauga = (culoare: string | null | undefined, parte: string) => {
    const cod = codCuloare(culoare);
    if (!cod) return;
    const g = grupuri.get(cod) ?? { culoare: ral(culoare!.trim()), parti: [] };
    if (!g.parti.includes(parte)) g.parti.push(parte);
    grupuri.set(cod, g);
  };
  invelitori.forEach((i, k) => {
    // S31, oprirea 3 (BUG-34 b): finisajul e al invelitorii, deci se scrie langa ea - nu la sfarsitul grupului de
    // culoare, unde parea si al sistemului pluvial („… și sistem pluvial RAL 7016 Grande Mat”)
    adauga(i.culoare, `${k === 0 ? "învelitoare" : "învelitoare secundară"}${i.finisaj?.trim() ? ` (${i.finisaj.trim()})` : ""}`);
    if (linii.some((l) => l.invelitoareId === i.id)) adauga(i.culoare, "accesorii");
  });
  for (const l of linii) if (!l.invelitoareId) adauga(l.culoareRal, PARTE[l.rubrica] ?? l.rubrica.toLowerCase());
  if (grupuri.size < 2) return null;
  const impreuna = (p: string[]) => (p.length > 1 ? `${p.slice(0, -1).join(", ")} și ${p.at(-1)}` : p[0]);
  return `Culori în comandă: ${[...grupuri.values()].map((g) => `${impreuna(g.parti)} ${g.culoare}`).join(" · ")}`;
}
