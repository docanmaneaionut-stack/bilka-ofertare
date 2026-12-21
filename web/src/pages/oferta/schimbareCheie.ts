import type { ProdusEditor } from "../../api";
import { areCantitate, RUBRICI, sectiuneaLiniei, type InvelitoareUI, type LinieUI, type StareEditor } from "./editor";

// S31, oprirea 2 (BUG-31; docs/MODIFICARI-S31.md, „Decizii la planul S31” pct. 6-7) - fara ecran: accesoriile
// LEGATE de o invelitoare (standard, speciale 2 ML, fixare si etansare) ii urmeaza cheia - finisajul si grosimea.
// Ce inseamna „acelasi produs pe cheia noua” hotaraste serverul (ofe/cheieAccesorii.ts: acelasi produs pe cheia
// data, perechea de holtsuruburi de pe acelasi rand al listei, aceeasi treapta la specialele 2 ML, „fara
// echivalent”); ecranul ii tine minte raspunsurile ("potriviri") si aici doar le aplica.

// "auxiliar" = produsul care are prin natura lui alt nume de finisaj (spray, corector: doar mat / lucios): NU se
// marcheaza si nu opreste nimic (pct. 7); la schimbarea finisajului invelitorii isi urmeaza perechea, in fereastra
export type FelPotrivire = "acelasi" | "echivalent" | "auxiliar" | "fara-echivalent";
export type Potrivire = { fel: FelPotrivire; produs: ProdusEditor | null };
export type Potriviri = ReadonlyMap<string, Potrivire>;
type Cheie = { finisaj: string; grosime: string };

export const RUBRICI_LEGATE: string[] = [RUBRICI.standard, RUBRICI.speciale2ml, RUBRICI.fixare];
export const cheiePotrivire = (c: Cheie, produsId: string): string => `${c.finisaj}|${c.grosime}|${produsId}`;
export const potrivireaLiniei = (l: LinieUI, c: Cheie, potriviri: Potriviri): Potrivire | null => potriviri.get(cheiePotrivire(c, l.produs.id)) ?? null;

export const liniiLegate = (s: StareEditor, cheieInv: string): LinieUI[] => s.linii.filter((l) => l.invelitoare === cheieInv && RUBRICI_LEGATE.includes(l.rubrica) && Boolean(l.produs.id));

// accesoriile completate (cu cantitate) ale invelitorii care NU sunt pe cheia data: cele care au acelasi produs pe
// ea („trec”) si cele fara produs pe ea („faraEchivalent”). Ce nu are inca raspuns de la server nu se marcheaza.
// "cuAuxiliare": la schimbarea cheii invelitorii, spray-ul si corectorul isi urmeaza si ele perechea
export function accesoriiPeAltaCheie(s: StareEditor, inv: Pick<InvelitoareUI, "cheie">, cheie: Cheie, potriviri: Potriviri, cuAuxiliare = false): { trec: LinieUI[]; faraEchivalent: LinieUI[] } {
  const completate = liniiLegate(s, inv.cheie).filter(areCantitate);
  const trece = (fel: FelPotrivire | undefined) => fel === "echivalent" || (cuAuxiliare && fel === "auxiliar");
  return {
    trec: completate.filter((l) => trece(potrivireaLiniei(l, cheie, potriviri)?.fel)),
    faraEchivalent: completate.filter((l) => potrivireaLiniei(l, cheie, potriviri)?.fel === "fara-echivalent"),
  };
}

const numar = (t: string) => Number(t.replace(",", ".")) || 0;
const suma = (a: string, b: string) => String(numar(a) + numar(b)).replace(".", ",");

// „Da, continuă”: fiecare accesoriu legat trece pe acelasi produs in cheia data, cu cantitatea lui. Ce nu exista
// pe cheia data ramane pe loc (marcat pe ecran); randurile fara cantitate care nu exista pe cheia data dispar
// (nu erau in oferta). In sectiunile cu un rand pe produs (standard, fixare), produsul aflat deja acolo isi
// aduna cantitatile; la specialele 2 ML fiecare rand ramane rand (aceeasi treapta poate aparea de doua ori).
export function aplicaTrecerea(s: StareEditor, cheieInv: string, cheie: Cheie, potriviri: Potriviri, cuAuxiliare = false): StareEditor {
  const linii: LinieUI[] = [];
  for (const l of s.linii) {
    if (l.invelitoare !== cheieInv || !RUBRICI_LEGATE.includes(l.rubrica) || !l.produs.id) {
      linii.push(l);
      continue;
    }
    const p = potrivireaLiniei(l, cheie, potriviri);
    if (!p || p.fel === "acelasi" || (p.fel === "auxiliar" && !cuAuxiliare)) {
      linii.push(l);
      continue;
    }
    if (p.fel === "fara-echivalent" || !p.produs) {
      if (areCantitate(l)) linii.push(l);
      continue;
    }
    const noua: LinieUI = { ...l, produs: p.produs };
    const k = l.rubrica === RUBRICI.speciale2ml ? -1 : linii.findIndex((x) => x.sectiune === l.sectiune && x.produs.id === p.produs!.id);
    if (k < 0) linii.push(noua);
    else if (areCantitate(l)) linii[k] = { ...linii[k], cantitate: areCantitate(linii[k]) ? suma(linii[k].cantitate, l.cantitate) : l.cantitate };
  }
  // un rand mutat poate gasi in urma lui (mai jos in lista) produsul nou deja completat: se aduna si acolo
  const unice: LinieUI[] = [];
  for (const l of linii) {
    const k = l.invelitoare === cheieInv && l.rubrica !== RUBRICI.speciale2ml && RUBRICI_LEGATE.includes(l.rubrica) ? unice.findIndex((x) => x.sectiune === l.sectiune && x.produs.id === l.produs.id) : -1;
    if (k < 0) unice.push(l);
    else if (areCantitate(l)) unice[k] = { ...unice[k], cantitate: areCantitate(unice[k]) ? suma(unice[k].cantitate, l.cantitate) : l.cantitate };
  }
  return { ...s, linii: unice };
}

// --- accesoriile ramase fara cheie de culoare (BUG-33 b strans, pct. 13): linia din rubricile care iau cheia
// invelitorii, nelegata de nicio invelitoare si fara culoarea ei - asa raman liniile legate cand invelitoarea e
// scoasa. Pana acum nu se vedeau deloc pe ecran, desi erau in oferta.
export const esteOrfana = (l: LinieUI): boolean => RUBRICI_LEGATE.includes(l.rubrica) && !l.invelitoare && !l.culoare && Boolean(l.produs.id);
export const liniiOrfane = (s: StareEditor, rubrica: string): LinieUI[] => s.linii.filter((l) => l.rubrica === rubrica && esteOrfana(l));
// produsul cu finisaj cere o culoare; cel fara finisaj (suruburi, membrane) nu
export const cereCuloare = (l: LinieUI): boolean => Boolean((l.produs.finisaj ?? "").trim());

// culoarea aleasa pentru orfanele unui finisaj si ale unei grosimi: devin o sectiune de sine statatoare
export function daCuloareOrfanelor(s: StareEditor, rubrica: string, c: { finisaj: string; grosime: string | null }, culoare: string): StareEditor {
  return {
    ...s,
    linii: s.linii.map((l) => {
      if (l.rubrica !== rubrica || !esteOrfana(l) || (l.produs.finisaj ?? "") !== c.finisaj || (l.produs.grosime ?? null) !== c.grosime) return l;
      const cheie = { ral: culoare, finisaj: c.finisaj, grosime: c.grosime };
      return { ...l, culoare: cheie, sectiune: sectiuneaLiniei(rubrica, null, cheie) };
    }),
  };
}

// orfanele rubricii devin ale invelitorii principale (acelasi produs deja acolo isi aduna cantitatile);
// "grup": doar cele cu finisajul si grosimea date
export function mutaOrfaneleLaInvelitoare(s: StareEditor, rubrica: string, grup?: { finisaj: string; grosime: string | null }): StareEditor {
  const principala = s.invelitori[0];
  if (!principala) return s;
  const deMutat = (l: LinieUI) => l.rubrica === rubrica && esteOrfana(l) && (!grup || ((l.produs.finisaj ?? "") === grup.finisaj && (l.produs.grosime ?? null) === grup.grosime));
  const linii: LinieUI[] = s.linii.filter((l) => !deMutat(l));
  for (const l of s.linii.filter(deMutat)) {
    const sectiune = sectiuneaLiniei(rubrica, principala.cheie, null);
    const k = rubrica === RUBRICI.speciale2ml ? -1 : linii.findIndex((x) => x.sectiune === sectiune && x.produs.id === l.produs.id);
    if (k >= 0) linii[k] = { ...linii[k], cantitate: areCantitate(linii[k]) ? suma(linii[k].cantitate, l.cantitate) : l.cantitate };
    else linii.push({ ...l, invelitoare: principala.cheie, culoare: null, sectiune });
  }
  return { ...s, linii };
}
