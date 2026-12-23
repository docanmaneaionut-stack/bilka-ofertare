import type { Suma } from "../mot/zecimal.js";
import { rangRubrica, type Compunere, type RandCompunere, type RubricaEcran } from "./compunere.js";
import { ro } from "./documente/sablon.js";

// S33, oprirea 2 (docs/MODIFICARI-S33.md, M21 (b) - „ce diferă față de varianta de bază”; „Decizii la planul S33”
// pct. 2 si 3, alegerile 9-13). Comparatia dintre o varianta si cea din care a fost facuta: randurile listei de la
// (a) ale celor doua variante (compunere.ts), IMPERECHEATE DUPA LOC („inv:1” cu „inv:1”, accesoriile primei
// invelitori cu accesoriile primei invelitori) - nu dupa culoare si nu dupa id-urile liniilor, care se schimba la
// fiecare salvare. Pe fiecare rand: ce era, ce e, ce s-a schimbat (scos in evidenta) si diferenta in lei.
//
// NU calculeaza niciun pret: sumele sunt cele ale listei de la (a) - parti din totalul motorului -, deci
// diferentele de pe randuri, adunate, dau exact diferenta de total. Doar compara: nu schimba nimic in niciuna
// dintre variante.
//
// Randul galben (o parte din diferenta nu vine din produse): curs sau data de curs diferite; ACELASI PRODUS cu alt
// pret de baza in cele doua variante (numele listei de pret nu ajunge pentru asta - BUG-36) - fara cifre, fiindca
// pretul de baza nu pleaca spre agent; adaos real diferit cu peste 0,05 puncte procentuale.

// o varianta, cat ii trebuie comparatiei: lista ei de la (a) si, din rezultatul motorului, liniile si adaosul
export interface LaturaVarianta {
  versiune: number;
  // null = varianta fara produse (nimic de comparat pe partea ei: totalul e 0)
  compunere: Compunere | null;
  linii: { id: string; cod: string; cantitate: Suma; bazaEur: Suma }[];
  adaosRealPct: Suma;
  cursBnr: string;
  // AAAA-LL-ZZ
  dataCurs: string;
}

export interface ParteText {
  text: string;
  // difera de cealalta varianta: se scoate in evidenta
  schimbat: boolean;
}
export interface ParteVarianta {
  // „pe ce e”, pe bucati (model · finisaj · grosime · culoare)
  peCe: ParteText[];
  // „cât e” (mp, numar de produse, cantitatea sipcii)
  cat: ParteText;
  lei: Suma;
}
export type StareRand = "neschimbat" | "alt-pret" | "alte-cantitati" | "alte-produse" | "schimbat" | "adaugat" | "scos";

export interface RandFataDe {
  loc: string;
  rubrica: RubricaEcran | null;
  nume: string;
  // null = rubrica nu era in varianta de baza
  baza: ParteVarianta | null;
  // null = rubrica a fost scoasa
  aceasta: ParteVarianta | null;
  stare: StareRand;
  // „neschimbat” · „aceleași produse și cantități — alt preț” · „alte cantități” · „alte produse” · „nu era în
  // varianta 1 → adăugat” · „scos”; la „schimbat” vorbeste ce e scos in evidenta
  eticheta: string | null;
  // „au urmat învelitoarea” - accesoriile legate de o invelitoare careia i s-a schimbat cheia
  nota: string | null;
  // aceasta - baza, cu semn („140.20”, „-310.37”, „0.00”)
  diferentaLei: Suma;
  // rubrica din varianta ACEASTA opreste oferta (randul rosu de la (a))
  oprire: { nume: string; text: string } | null;
}

export interface ComparatieVariante {
  randuri: RandFataDe[];
  totalBazaLei: Suma;
  totalLei: Suma;
  diferentaLei: Suma;
  // diferenta in procente fata de varianta de baza, rotunjita la intreg, cu semn (ca la M21 c); null cand varianta
  // de baza nu are total
  procent: number | null;
  // randurile galbene: de unde mai vine diferenta, in afara produselor
  atentionari: string[];
  // „Curs: același în amândouă variantele (…)”; null cand cursul e cel din randul galben
  subsol: string | null;
}

export interface FataDeVarianta extends ComparatieVariante {
  // varianta cu care se compara
  baza: { id: string; versiune: number };
  versiune: number;
  // false = varianta facuta inainte de S33: softul nu stie din care a fost facuta si o compara cu varianta dinainte
  dinCeAFostFacuta: boolean;
  mentiune: string | null;
}

const ETICHETA: Record<Exclude<StareRand, "schimbat" | "adaugat">, string> = {
  neschimbat: "neschimbat",
  "alt-pret": "aceleași produse și cantități — alt preț",
  "alte-cantitati": "alte cantități",
  "alte-produse": "alte produse",
  scos: "scos",
};
const SEPARATOR = " · ";
// pragul adaosului real: peste 0,05 puncte procentuale (sub el sunt doar rotunjiri)
const PRAG_ADAOS_PP = 0.05;

const bani = (s: Suma | undefined) => Math.round(Number(s ?? 0) * 100);
const dinBani = (b: number): Suma => (b / 100).toFixed(2);
const dataRo = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const bucati = (peCe: string) => peCe.split(SEPARATOR);

function parte(r: RandCompunere, cealalta: RandCompunere | undefined): ParteVarianta {
  const alteBucati = cealalta ? new Set(bucati(cealalta.peCe)) : null;
  return {
    peCe: bucati(r.peCe).map((text) => ({ text, schimbat: alteBucati !== null && !alteBucati.has(text) })),
    cat: { text: r.cat, schimbat: cealalta !== undefined && cealalta.cat !== r.cat },
    lei: r.lei,
  };
}

// Randurile celor doua variante, la un loc: ordinea variantei ACESTEIA (cea de pe ecran), cu randurile care sunt
// doar in varianta de baza („scos”) asezate la locul lor - dupa randul dinaintea lor din varianta de baza, la
// sfarsitul rubricii lor.
function locurile(randuriBaza: RandCompunere[], randuriAcum: RandCompunere[]): string[] {
  const toate = [...randuriAcum];
  const deAcum = new Set(randuriAcum.map((r) => r.loc));
  let ultim = -1;
  for (const b of randuriBaza) {
    if (deAcum.has(b.loc)) {
      ultim = toate.findIndex((r) => r.loc === b.loc);
      continue;
    }
    let unde = ultim + 1;
    while (unde < toate.length && rangRubrica(toate[unde]) <= rangRubrica(b)) unde += 1;
    toate.splice(unde, 0, b);
    ultim = unde;
  }
  return toate.map((r) => r.loc);
}

export function comparaVariante(baza: LaturaVarianta, aceasta: LaturaVarianta): ComparatieVariante {
  const randuriBaza = baza.compunere?.randuri ?? [];
  const randuriAcum = aceasta.compunere?.randuri ?? [];
  const dinBaza = new Map(randuriBaza.map((r) => [r.loc, r]));
  const deAcum = new Map(randuriAcum.map((r) => [r.loc, r]));
  const liniiBaza = new Map(baza.linii.map((l) => [l.id, l]));
  const liniiAcum = new Map(aceasta.linii.map((l) => [l.id, l]));
  // produsele si cantitatile unui rand, fara ordine
  const produse = (r: RandCompunere, linii: typeof liniiBaza) => r.linii.map((id) => linii.get(id)).filter((l): l is LaturaVarianta["linii"][number] => l !== undefined);
  const semnatura = (r: RandCompunere, linii: typeof liniiBaza, cuCantitati: boolean) =>
    produse(r, linii)
      .map((l) => (cuCantitati ? `${l.cod}|${Number(l.cantitate)}` : l.cod))
      .sort()
      .join("\n");

  const randuri = locurile(randuriBaza, randuriAcum).map((loc): RandFataDe => {
    const b = dinBaza.get(loc);
    const t = deAcum.get(loc);
    const r = (t ?? b)!;
    const diferentaLei = dinBani(bani(t?.lei) - bani(b?.lei));
    const comun = { loc, rubrica: r.rubrica, nume: r.nume, diferentaLei, oprire: t?.oprire ?? null };
    if (!b) return { ...comun, baza: null, aceasta: parte(t!, undefined), stare: "adaugat", eticheta: `nu era în varianta ${baza.versiune} → adăugat`, nota: null };
    if (!t) return { ...comun, baza: parte(b, undefined), aceasta: null, stare: "scos", eticheta: ETICHETA.scos, nota: null };

    const acelasiPeCe = b.peCe === t.peCe;
    const aceleasiLinii = semnatura(b, liniiBaza, true) === semnatura(t, liniiAcum, true);
    const aceleasiProduse = semnatura(b, liniiBaza, false) === semnatura(t, liniiAcum, false);
    let stare: StareRand;
    if (aceleasiLinii && acelasiPeCe && b.cat === t.cat) stare = b.lei === t.lei ? "neschimbat" : "alt-pret";
    // alt model / finisaj / grosime / alta culoare: vorbeste ce e scos in evidenta
    else if (!acelasiPeCe && (aceleasiLinii || !aceleasiProduse)) stare = "schimbat";
    else stare = aceleasiProduse ? "alte-cantitati" : "alte-produse";
    // accesoriile legate de invelitoare care i-au urmat cheia (cele ramase pe cheia veche sunt randul rosu)
    const nota = stare === "schimbat" && t.caInvelitoarea !== null && b.caInvelitoarea !== null && t.oprire === null ? "au urmat învelitoarea" : null;
    return { ...comun, baza: parte(b, t), aceasta: parte(t, b), stare, eticheta: stare === "schimbat" ? null : ETICHETA[stare], nota };
  });

  const totalBaza = bani(baza.compunere?.totalLei);
  const total = bani(aceasta.compunere?.totalLei);
  const diferenta = total - totalBaza;
  const procent = totalBaza === 0 ? null : Math.sign(diferenta) * Math.round(Math.abs(diferenta / totalBaza) * 100) || 0;

  const atentionari: string[] = [];
  const altCurs = Number(baza.cursBnr) !== Number(aceasta.cursBnr) || baza.dataCurs !== aceasta.dataCurs;
  const curs = (l: LaturaVarianta) => `${ro(l.cursBnr, 4)} (${dataRo(l.dataCurs)})`;
  if (altCurs) atentionari.push(`Varianta ${baza.versiune} e pe cursul ${curs(baza)}, varianta ${aceasta.versiune} pe ${curs(aceasta)}: o parte din diferență vine din curs, nu din produse.`);
  // acelasi produs (acelasi cod) cu alt pret de baza; produsele care sunt doar intr-una dintre variante nu se numara
  const bazaPeCod = new Map(baza.linii.map((l) => [l.cod, Number(l.bazaEur)]));
  const cuAltPret = new Set(aceasta.linii.filter((l) => bazaPeCod.has(l.cod) && bazaPeCod.get(l.cod) !== Number(l.bazaEur)).map((l) => l.cod)).size;
  if (cuAltPret > 0) atentionari.push(`${cuAltPret} ${cuAltPret === 1 ? "produs are" : "produse au"} alt preț de bază în varianta ${aceasta.versiune} decât în varianta ${baza.versiune}: o parte din diferență vine din prețurile de listă, nu din produse.`);
  if (baza.compunere && aceasta.compunere && Math.abs(Number(baza.adaosRealPct) - Number(aceasta.adaosRealPct)) > PRAG_ADAOS_PP + 1e-9) {
    atentionari.push(`Varianta ${baza.versiune} are adaosul real ${ro(baza.adaosRealPct, 2)} %, varianta ${aceasta.versiune} — ${ro(aceasta.adaosRealPct, 2)} %: o parte din diferență vine din adaos, nu din produse.`);
  }

  return {
    randuri,
    totalBazaLei: dinBani(totalBaza),
    totalLei: dinBani(total),
    diferentaLei: dinBani(diferenta),
    procent,
    atentionari,
    // (numele listei de pret nu spune daca preturile de baza sunt aceleasi - BUG-36 -, asa ca se spune ce s-a verificat)
    subsol: altCurs ? null : `${cuAltPret > 0 ? "Curs: același" : "Curs și prețuri de bază: aceleași"} în amândouă variantele (${ro(aceasta.cursBnr, 4)} din ${dataRo(aceasta.dataCurs)}).`,
  };
}

// latura unei variante, din oferta salvata, din rezultatul motorului si din lista ei de la (a)
export function laturaVariantei(
  o: { versiune: number; cursBnr: { toFixed(n: number): string }; dataCurs: Date },
  rezultat: { linii: { id: string; cod: string; cantitate: Suma; bazaEur: Suma }[]; totaluri: { adaosRealPctExact: Suma } } | null,
  compunere: Compunere | null,
): LaturaVarianta {
  return {
    versiune: o.versiune,
    compunere,
    linii: (rezultat?.linii ?? []).map((l) => ({ id: l.id, cod: l.cod, cantitate: l.cantitate, bazaEur: l.bazaEur })),
    adaosRealPct: rezultat?.totaluri.adaosRealPctExact ?? "0",
    cursBnr: o.cursBnr.toFixed(4),
    dataCurs: o.dataCurs.toISOString().slice(0, 10),
  };
}

// comparatia unei variante cu varianta ei de baza; `notata` = baza e cea tinuta minte pe oferta (variantaDinId)
export function fataDeVarianta(baza: LaturaVarianta & { id: string }, aceasta: LaturaVarianta, notata: boolean): FataDeVarianta {
  const { id, ...laturaBazei } = baza;
  return {
    baza: { id, versiune: baza.versiune },
    versiune: aceasta.versiune,
    dinCeAFostFacuta: notata,
    mentiune: notata ? null : `softul nu știe din ce variantă a fost făcută; compar cu varianta ${baza.versiune}`,
    ...comparaVariante(laturaBazei, aceasta),
  };
}
