import { finisajScurt, numeModel } from "../mot/pachete.js";
import { z, ZERO, type Suma, type Zecimal } from "../mot/zecimal.js";
import { textCuloare } from "./documente/continut.js";
import { ro } from "./documente/sablon.js";
import type { Oprire } from "./opriri.js";
import { ORDINEA_RUBRICILOR } from "./ordineAfisare.js";

// S33, oprirea 1 (docs/MODIFICARI-S33.md, M21 (a) - „Din ce e compus prețul”; „Decizii la planul S33” pct. 2,
// alegerile 1-8). Lista rubricilor de langa total: cate un rand pe fiecare invelitoare si pe fiecare rubrica /
// grupa cu ceva in ea, in ordinea rubricilor de pe ecran, fiecare cu PARTEA LUI din totalul in lei cu TVA.
//
// NU calculeaza niciun pret si nu schimba totalul: citeste rezultatul motorului (valoarea fiecarei linii si
// totalul documentului) si oferta salvata. Partea unui rand = totalul in lei x (valoarea liniilor lui / valoarea
// tuturor liniilor); restul de rotunjire se aseaza prin metoda celor mai mari resturi, deci randurile adunate
// dau exact totalul din capul paginii, iar niciun rand nu se abate cu un ban intreg de la partea lui exacta.
// Zona B nu intra in totalul ofertei (mot/zonaB.ts: e supliment) - sta pe un rand aparte, in afara adunarii.
//
// Randurile se tin dupa LOCUL lor („inv:1”, „standard:inv:1”, „pluvial:2”), nu dupa id-urile liniilor: acelea
// se schimba la fiecare salvare a produselor. Tot dupa loc le imperecheaza comparatia dintre variante (M21 b).
//
// Semnul galben („altă culoare decât învelitoarea”) e regula M18 din S31 (web/src/pages/oferta/culori.ts),
// judecata aici pe oferta SALVATA; cele doua sunt tinute la fel de un fisier comun de cazuri
// (web/src/pages/oferta/s33-alta-culoare.cazuri.json). Randul rosu vine din opririle de pe server (opriri.ts).

export type RubricaEcran = "invelitori" | "standard" | "speciale" | "fixare" | "pluvial" | "sipca" | "lungimi";

const R = {
  invelitori: "Învelitori",
  standard: "Accesorii standard",
  speciale: "Accesorii speciale (2 ML)",
  fixare: "Fixare și etanșare",
  pluvial: "Sistem pluvial",
  sipca: "Șipcă gard",
  lungimi: "Accesorii speciale la lungimi (ML)",
} as const satisfies Record<RubricaEcran, string>;
const ID_RUBRICA = new Map<string, RubricaEcran>((Object.entries(R) as [RubricaEcran, string][]).map(([id, nume]) => [nume, id]));
const CU_CHEIA_INVELITORII: RubricaEcran[] = ["standard", "speciale", "fixare"];
const LITERE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FARA = "—";

// ce citeste lista din oferta salvata (oferta cu produsele ei se potriveste)
export interface OfertaPentruCompunere {
  invelitori: { id: string; ordine: number; cod: string; denumire: string; um: string; grup: string | null; familie: string | null; variantaProfil: string | null; finisaj: string | null; grosime: string | null; culoare: string | null }[];
  linii: {
    id: string;
    ordine: number;
    rubrica: string;
    denumire: string;
    invelitoareId: string | null;
    finisaj: string | null;
    grosime: string | null;
    sistem: string | null;
    culoareRal: string | null;
    culoareFinisaj: string | null;
    culoareGrosime: string | null;
  }[];
  sipci: { id: string; linieId: string; ordine: number; model: string; culoare: string | null }[];
}
type Invelitoare = OfertaPentruCompunere["invelitori"][number];
type Linie = OfertaPentruCompunere["linii"][number];

export interface Grupa {
  // locul randului in oferta - acelasi dupa orice salvare
  loc: string;
  // rubrica de pe ecran spre care duce clicul (null: rubrica fara loc in editor)
  rubrica: RubricaEcran | null;
  nume: string;
  // „pe ce e”: model · finisaj · grosime · culoare; „—” cand nu e nimic de spus
  peCe: string;
  // „ca învelitoarea” - randul urmeaza cheia invelitorii lui
  caInvelitoarea: string | null;
  // liniile ofertei adunate in rand
  linii: string[];
  invelitoareId: string | null;
  fel: "invelitoare" | "sipca" | "produse";
  // „altă culoare decât învelitoarea” / „… decât prima din ofertă” (M18)
  altaCuloare: string | null;
}

// ------------------------------------------------------------------ impartirea totalului

// totalul (lei, doua zecimale) impartit pe ponderi, la ban: fiecare parte se taie la ban, iar banii ramasi pana la
// total se dau, cate unul, randurilor care au pierdut cel mai mult la taiere (la egalitate, in ordinea primita)
export function imparteLaBan(total: Suma, ponderi: Suma[]): Suma[] {
  if (ponderi.length === 0) return [];
  const totalBani = z(total).times(100).toDecimalPlaces(0);
  const p = ponderi.map((x) => z(x));
  const toate = p.reduce<Zecimal>((s, x) => s.plus(x), ZERO);
  const exacte = p.map((x) => (toate.isZero() ? ZERO : totalBani.times(x).div(toate)));
  const taiate = exacte.map((x) => x.floor());
  let ramasi = totalBani.minus(taiate.reduce<Zecimal>((s, x) => s.plus(x), ZERO)).toNumber();
  const ordine = exacte.map((x, i) => ({ i, rest: x.minus(taiate[i]) })).sort((a, b) => b.rest.cmp(a.rest) || a.i - b.i);
  for (let k = 0; ramasi > 0; k++, ramasi--) {
    const i = ordine[k % ordine.length].i;
    taiate[i] = taiate[i].plus(1);
  }
  return taiate.map((x) => x.div(100).toFixed(2));
}

// ------------------------------------------------------------------ randurile

const curat = (s: string | null | undefined) => (s ?? "").trim();
// „RAL 7016” = „7016”; „ZINC” = „zinc” (ca in editor)
const codCuloare = (c: string | null | undefined) => curat(c).replace(/^RAL\s*/i, "").toUpperCase();
const sir = (bucati: (string | null | undefined)[]) => bucati.map(curat).filter(Boolean).join(" · ") || FARA;
// culoarea, cum se scrie pe documente („RAL 7016”); cea cuprinsa deja in numele finisajului ramane cum e salvata
const numeCuloare = (ral: string | null | undefined, finisaj: string | null | undefined) => textCuloare(ral, finisaj) || curat(ral);

function numeInvelitoare(i: Invelitoare): string {
  const model = numeModel({ cod: i.cod, denumire: i.denumire, um: i.um, pretBazaEur: "0", grup: i.grup ?? undefined, familie: i.familie ?? undefined });
  return sir([`${model}${i.variantaProfil ? ` ${i.variantaProfil}` : ""}`, finisajScurt(i.finisaj ?? undefined), i.grosime, numeCuloare(i.culoare, i.finisaj)]);
}

// sistemul pluvial al unei linii: al ei, sau - la piesele comune - al grupului cu acelasi finisaj si aceeasi
// culoare; singure, 125 / 90 (ARH §5.4; aceeasi regula ca in editor)
const sistemPropriu = (sistem: string | null): string | null => {
  const are125 = /125/.test(sistem ?? "");
  const are150 = /150/.test(sistem ?? "");
  return are150 && !are125 ? "150 / 100" : are125 && !are150 ? "125 / 90" : null;
};
const finisajPluvial = (l: Linie) => curat(l.culoareFinisaj ?? l.finisaj);
function sistemulLiniei(l: Linie, pluvial: Linie[]): string {
  const propriu = sistemPropriu(l.sistem);
  if (propriu) return propriu;
  const grup = pluvial.filter((x) => finisajPluvial(x) === finisajPluvial(l) && curat(x.culoareRal) === curat(l.culoareRal)).map((x) => sistemPropriu(x.sistem));
  return grup.includes("150 / 100") && !grup.includes("125 / 90") ? "150 / 100" : "125 / 90";
}

// grupele in ordinea primei aparitii a cheii
function peChei<T>(elemente: T[], cheie: (e: T) => string): T[][] {
  const grupe = new Map<string, T[]>();
  for (const e of elemente) grupe.set(cheie(e), [...(grupe.get(cheie(e)) ?? []), e]);
  return [...grupe.values()];
}

// randurile ofertei salvate, in ordinea rubricilor de pe ecran, cu semnul galben pus
// locul rubricii unui rand in ordinea de pe ecran (si pentru comparatia dintre variante - fataDeVarianta.ts)
export function rangRubrica(r: { rubrica: RubricaEcran | null; nume: string }): number {
  const i = ORDINEA_RUBRICILOR.indexOf(r.rubrica ? R[r.rubrica] : r.nume);
  return i >= 0 ? i : ORDINEA_RUBRICILOR.length;
}

export function grupeleOfertei(o: OfertaPentruCompunere): Grupa[] {
  const invelitori = [...o.invelitori].sort((a, b) => a.ordine - b.ordine);
  const linii = [...o.linii].sort((a, b) => a.ordine - b.ordine);
  const idInvelitori = new Set(invelitori.map((i) => i.id));
  const legata = (l: Linie) => (l.invelitoareId && idInvelitori.has(l.invelitoareId) ? l.invelitoareId : null);
  const puse = new Set<string>();
  const grupe: Grupa[] = [];
  // rubricile independente care au o culoare, in ordinea de pe ecran (M18): cu ele se compara culoarea
  const independente: { grupa: Grupa; id: string; culoare: string }[] = [];
  const adauga = (g: Omit<Grupa, "altaCuloare">, culoare?: string | null): Grupa => {
    const grupa = { ...g, altaCuloare: null };
    g.linii.forEach((id) => puse.add(id));
    grupe.push(grupa);
    if (codCuloare(culoare)) independente.push({ grupa, id: g.loc, culoare: culoare! });
    return grupa;
  };
  const numeInv = (k: number) => (k === 0 ? "învelitoarea principală" : `învelitoarea secundară ${k + 1}`);

  // 1. invelitorile: cate un rand, cu linia ei
  invelitori.forEach((i, k) => {
    const aLor = linii.filter((l) => l.rubrica === R.invelitori && l.invelitoareId === i.id);
    adauga({ loc: `inv:${k + 1}`, rubrica: "invelitori", nume: k === 0 ? "Învelitoare principală" : `Învelitoare secundară ${k + 1}`, peCe: numeInvelitoare(i), caInvelitoarea: null, linii: aLor.map((l) => l.id), invelitoareId: i.id, fel: "invelitoare" }, k > 0 ? i.culoare : null);
  });

  // 2. accesoriile standard, specialele 2 ML, fixarea: grupa fiecarei invelitori, apoi sectiunile de sine statatoare
  for (const id of CU_CHEIA_INVELITORII) {
    const rubrica = linii.filter((l) => l.rubrica === R[id]);
    invelitori.forEach((i, k) => {
      const aLor = rubrica.filter((l) => legata(l) === i.id);
      if (aLor.length === 0) return;
      const ca = invelitori.length > 1 ? `ca ${numeInv(k)}` : "ca învelitoarea";
      // la fixare se spune culoarea pieselor colorate (cele cu finisaj); fara ele, nimic de spus
      const colorate = id !== "fixare" || aLor.some((l) => curat(l.finisaj));
      const culoarea = id === "fixare" ? (colorate ? numeCuloare(i.culoare, i.finisaj) || FARA : FARA) : sir([finisajScurt(i.finisaj ?? undefined), i.grosime, numeCuloare(i.culoare, i.finisaj)]);
      // fara nimic de spus despre culoare: la doua sau mai multe invelitori randul spune macar a cui e („Decizii la
      // planul S33”, pct. 7) - altfel doua randuri „Fixare și etanșare” cu liniuta nu se pot deosebi
      const peCe = culoarea === FARA && invelitori.length > 1 ? `pentru ${numeInv(k)}` : culoarea;
      adauga({ loc: `${id}:inv:${k + 1}`, rubrica: id, nume: R[id], peCe, caInvelitoarea: colorate && culoarea !== FARA ? ca : null, linii: aLor.map((l) => l.id), invelitoareId: i.id, fel: "produse" });
    });
    peChei(
      rubrica.filter((l) => !legata(l)),
      (l) => [l.culoareFinisaj ?? "", l.culoareGrosime ?? "", l.culoareRal ?? ""].join("|"),
    ).forEach((sectiune, n) => {
      const c = sectiune[0];
      const peCe = curat(c.culoareRal) ? sir([finisajScurt(c.culoareFinisaj ?? undefined), c.culoareGrosime, numeCuloare(c.culoareRal, c.culoareFinisaj)]) : FARA;
      adauga({ loc: `${id}:sec:${n + 1}`, rubrica: id, nume: `${R[id]} — de sine stătătoare`, peCe, caInvelitoarea: null, linii: sectiune.map((l) => l.id), invelitoareId: null, fel: "produse" }, c.culoareRal);
    });
  }

  // 3. sistemele pluviale: finisaj + sistem + culoare
  const pluvial = linii.filter((l) => l.rubrica === R.pluvial);
  peChei(pluvial, (l) => [finisajPluvial(l), sistemulLiniei(l, pluvial), curat(l.culoareRal)].join("|")).forEach((sistem, n) => {
    const c = sistem[0];
    adauga({ loc: `pluvial:${n + 1}`, rubrica: "pluvial", nume: `Sistem pluvial ${LITERE[n] ?? n + 1}`, peCe: sir([finisajScurt(finisajPluvial(c)), sistemulLiniei(c, pluvial), numeCuloare(c.culoareRal, finisajPluvial(c))]), caInvelitoarea: null, linii: sistem.map((l) => l.id), invelitoareId: null, fel: "produse" }, c.culoareRal);
  });

  // 4. rubricile de sipca, fiecare cu linia ei
  const sipci = [...o.sipci].sort((a, b) => a.ordine - b.ordine).flatMap((s) => {
    const l = linii.find((x) => x.id === s.linieId);
    return l ? [{ s, l }] : [];
  });
  sipci.forEach(({ s, l }, n) => {
    const finisaj = l.culoareFinisaj ?? l.finisaj;
    const culoare = l.culoareRal ?? s.culoare;
    adauga({ loc: `sipca:${n + 1}`, rubrica: "sipca", nume: sipci.length > 1 ? `Șipcă gard ${n + 1}` : "Șipcă gard", peCe: sir([s.model, finisajScurt(finisaj ?? undefined), l.culoareGrosime ?? l.grosime, numeCuloare(culoare, finisaj)]), caInvelitoarea: null, linii: [l.id], invelitoareId: null, fel: "sipca" }, culoare);
  });

  // 5. accesoriile la lungimi: un rand, cu culorile care apar (fiecare pozitie isi are culoarea)
  const culorile = (l: Linie[]) => sir([...new Set(l.map((x) => numeCuloare(x.culoareRal, x.culoareFinisaj ?? x.finisaj)).filter(Boolean))]);
  const lungimi = linii.filter((l) => l.rubrica === R.lungimi);
  if (lungimi.length > 0) {
    const grupa = adauga({ loc: "lungimi", rubrica: "lungimi", nume: R.lungimi, peCe: culorile(lungimi), caInvelitoarea: null, linii: lungimi.map((l) => l.id), invelitoareId: null, fel: "produse" });
    for (const l of lungimi) if (codCuloare(l.culoareRal)) independente.push({ grupa, id: `lungimi:${l.id}`, culoare: l.culoareRal! });
  }

  // 6. orice alta linie (alta rubrica, linie ramasa fara locul ei): un rand pe rubrica - nimic din total nu ramane pe dinafara
  peChei(
    linii.filter((l) => !puse.has(l.id)),
    (l) => l.rubrica,
  ).forEach((rest) => {
    adauga({ loc: `alta:${rest[0].rubrica}`, rubrica: ID_RUBRICA.get(rest[0].rubrica) ?? null, nume: rest[0].rubrica, peCe: culorile(rest), caInvelitoarea: null, linii: rest.map((l) => l.id), invelitoareId: null, fel: "produse" });
  });

  // semnul galben: culoarea se compara cu a invelitorii principale; fara invelitoare, cu prima culoare din oferta
  // (rubrica aceea nu poarta semn). Invelitoarea principala fara culoare: nu e cu ce compara.
  const principala = invelitori[0];
  const referinta = principala ? (codCuloare(principala.culoare) ? { culoare: principala.culoare!, id: null as string | null, text: "altă culoare decât învelitoarea" } : null) : independente[0] ? { culoare: independente[0].culoare, id: independente[0].id, text: "altă culoare decât prima din ofertă" } : null;
  if (referinta) for (const x of independente) if (x.id !== referinta.id && codCuloare(x.culoare) !== codCuloare(referinta.culoare)) x.grupa.altaCuloare = referinta.text;

  const rang = (g: Grupa) => {
    const i = ORDINEA_RUBRICILOR.indexOf(g.fel === "invelitoare" ? R.invelitori : g.rubrica ? R[g.rubrica] : g.nume);
    return i >= 0 ? i : ORDINEA_RUBRICILOR.length;
  };
  return grupe.map((g, i) => ({ g, i })).sort((a, b) => rang(a.g) - rang(b.g) || a.i - b.i).map((x) => x.g);
}

// ------------------------------------------------------------------ lista

export interface RandCompunere {
  loc: string;
  rubrica: RubricaEcran | null;
  nume: string;
  peCe: string;
  caInvelitoarea: string | null;
  // „150,00 mp”, „6 produse”, „420 buc”
  cat: string;
  // partea randului din total: lei, cu TVA
  lei: Suma;
  linii: string[];
  altaCuloare: string | null;
  // rubrica opreste oferta: numele opririi (cel de pe marcajul de sus) si ce e de corectat
  oprire: { nume: string; text: string } | null;
}

export interface Compunere {
  // totalul din capul paginii (al motorului, neschimbat): randurile adunate dau exact atat
  totalLei: Suma;
  randuri: RandCompunere[];
  // cate randuri sunt pe alta culoare decat invelitoarea (numarul de langa total)
  nrAltaCuloare: number;
  // Zona B nu intra in totalul ofertei: sta sub total, pe un rand aparte
  zonaB: { linii: number; lei: Suma } | null;
}

// din rezultatul motorului se citesc doar valorile liniilor, totalul si cantitatile
export interface RezultatPentruCompunere {
  linii: { id: string; rubrica: string; um: string; cantitate: Suma; valoareEur: Suma }[];
  totaluri: { documentTotalLei: Suma };
  cantitati: { invelitori: { id: string; mp: Suma }[] };
  zonaB?: { supliment: unknown[]; suplimentTotalLei: Suma };
}

const NUME_OPRIRE: Record<Oprire["fel"], string> = {
  "invelitoare-fara-culoare": "învelitoare fără culoare",
  "accesoriu-fara-culoare": "accesorii fără culoare",
  "accesoriu-alta-cheie": "accesorii pe altă cheie",
  "accesoriu-fara-echivalent": "accesorii pe altă cheie",
};
const cantitate = (v: Suma, um: string) => `${ro(v, Number.isInteger(Number(v)) ? 0 : 2)} ${um.trim().toLowerCase()}`;

export function compunePretul(o: OfertaPentruCompunere, r: RezultatPentruCompunere, opriri: Oprire[] = []): Compunere {
  const calculate = new Map(r.linii.map((l) => [l.id, l]));
  // doar liniile din rezultat intra in randuri; o linie a rezultatului ramasa fara rand isi face unul
  const grupe = grupeleOfertei(o)
    .map((g) => ({ ...g, linii: g.linii.filter((id) => calculate.has(id)) }))
    .filter((g) => g.linii.length > 0);
  const puse = new Set(grupe.flatMap((g) => g.linii));
  const ramase = r.linii.filter((l) => !puse.has(l.id));
  if (ramase.length > 0) grupe.push({ loc: "alta:", rubrica: null, nume: "Alte produse", peCe: FARA, caInvelitoarea: null, linii: ramase.map((l) => l.id), invelitoareId: null, fel: "produse", altaCuloare: null });

  const ponderi = grupe.map((g) => g.linii.reduce<Zecimal>((s, id) => s.plus(z(calculate.get(id)!.valoareEur)), ZERO).toString());
  const parti = imparteLaBan(r.totaluri.documentTotalLei, ponderi);
  const randuri = grupe.map((g, k): RandCompunere => {
    const oprire = opriri.find((x) => (g.fel === "invelitoare" && g.invelitoareId !== null && x.invelitori.includes(g.invelitoareId)) || g.linii.some((id) => x.linii.includes(id)));
    let cat = `${g.linii.length} ${g.linii.length === 1 ? "produs" : "produse"}`;
    if (g.fel === "invelitoare") cat = `${ro(r.cantitati.invelitori.find((i) => i.id === g.invelitoareId)?.mp ?? calculate.get(g.linii[0])!.cantitate, 2)} mp`;
    else if (g.fel === "sipca") cat = cantitate(calculate.get(g.linii[0])!.cantitate, calculate.get(g.linii[0])!.um);
    return { loc: g.loc, rubrica: g.rubrica, nume: g.nume, peCe: g.peCe, caInvelitoarea: g.caInvelitoarea, cat, lei: parti[k], linii: g.linii, altaCuloare: g.altaCuloare, oprire: oprire ? { nume: NUME_OPRIRE[oprire.fel], text: oprire.text } : null };
  });
  return {
    totalLei: r.totaluri.documentTotalLei,
    randuri,
    nrAltaCuloare: randuri.filter((x) => x.altaCuloare).length,
    zonaB: r.zonaB && r.zonaB.supliment.length > 0 ? { linii: r.zonaB.supliment.length, lei: r.zonaB.suplimentTotalLei } : null,
  };
}
