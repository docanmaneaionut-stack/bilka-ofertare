import { prisma } from "../../db/prisma.js";
import { finisajAuxiliar, potrivesteCheia, rezolvaNumeLista, selectProdusEditor, spreProdusEditor, type CheieEditor, type ProdusEditor } from "./catalog.js";

// S31, oprirea 2 (BUG-31; docs/MODIFICARI-S31.md „Decizii la planul S31” pct. 6-7): accesoriile LEGATE de o
// invelitoare ii urmeaza cheia (finisaj + grosime). Aici e regula, intr-un singur loc - o folosesc fereastra de
// la schimbarea cheii invelitorii, marcajul ofertelor salvate si oprirea de pe server:
// - produsul fara finisaj (membrane, benzi, suruburi) ramane acelasi la orice cheie;
// - produsul cu finisaj si grosime -> ACELASI produs pe cheia noua (acelasi grup, aceeasi familie, varianta,
//   treapta - la specialele 2 ML aceeasi treapta -, optiune, unitate);
// - perechile din lista implicita (M20: randul cu finisajul completat ia locul randului cu acelasi numar de
//   ordine) -> perechea de pe acelasi rand: holtsuruburile zincate <-> cele in culoare. Regula sta in date;
// - auxiliarele care exista doar mat / lucios (spray, corector) au prin natura lor alt nume de finisaj: NU se
//   marcheaza si nu opresc nimic, oricare ar fi varianta lor (pct. 7). Raspunsul „auxiliar” spune doar care e
//   perechea dupa regula listei (finisajul „mat”-like ia varianta mat, restul lucios) - o urmeaza la schimbarea
//   finisajului invelitorii, in fereastra;
// - fara produs pe cheia noua -> „fara echivalent”: ramane pe loc, marcat, si opreste statusul si documentele.

export type FelPotrivire = "acelasi" | "echivalent" | "auxiliar" | "fara-echivalent";
export interface Potrivire {
  fel: FelPotrivire;
  // produsul de pe cheia data (la „echivalent” si la „auxiliar”)
  produs: ProdusEditor | null;
}

const norm = (s: string | null | undefined) => (s ?? "").replace(/\s/g, "").toLowerCase();
const ACELASI: Potrivire = { fel: "acelasi", produs: null };
const FARA: Potrivire = { fel: "fara-echivalent", produs: null };
const unic = <T>(lista: T[]): T | null => (lista.length === 1 ? lista[0] : null);

// acelasi produs pe alta cheie: tot ce il descrie, afara de finisaj si grosime. Varianta poate fi chiar finisajul
// (accesorii care isi poarta finisajul in varianta) - atunci nu deosebeste produsele.
export function acelasiProdus(a: ProdusEditor, b: ProdusEditor): boolean {
  const varianta = norm(a.varianta) === norm(b.varianta) || (norm(a.varianta) === norm(a.finisaj) && norm(b.varianta) === norm(b.finisaj));
  return a.compartiment === b.compartiment && a.grup === b.grup && norm(a.familie) === norm(b.familie) && a.um === b.um && norm(a.treapta) === norm(b.treapta) && norm(a.sistem) === norm(b.sistem) && norm(a.optiune) === norm(b.optiune) && varianta;
}

// perechile listei implicite: randul „doar la finisajul F” si randul general cu acelasi numar de ordine
export interface PerecheLista {
  finisaj: string;
  peFinisaj: string;
  general: string;
}

export async function perechiLista(): Promise<PerecheLista[]> {
  const randuri = await prisma.listaImplicitaOferta.findMany({ where: { activ: true }, select: { rubrica: true, categorieInvelitoare: true, ordine: true, produs: true, finisaj: true } });
  return randuri
    .filter((r) => r.finisaj)
    .flatMap((r) => {
      const general = randuri.find((x) => !x.finisaj && x.rubrica === r.rubrica && x.categorieInvelitoare === r.categorieInvelitoare && x.ordine === r.ordine);
      return general ? [{ finisaj: r.finisaj!, peFinisaj: r.produs, general: general.produs }] : [];
    });
}

export interface ContextPotrivire {
  catalog: ProdusEditor[];
  perechi: PerecheLista[];
  // rezolvarile de nume, tinute minte (numele din lista + cheia -> produsul)
  memo: Map<string, ProdusEditor | null>;
}

export async function contextPotrivire(): Promise<ContextPotrivire> {
  const [produse, perechi] = await Promise.all([prisma.produs.findMany({ where: { activ: true }, select: selectProdusEditor }), perechiLista()]);
  return { catalog: produse.map(spreProdusEditor), perechi, memo: new Map() };
}

function rezolva(ctx: ContextPotrivire, nume: string, cheie: CheieEditor): ProdusEditor | null {
  const k = `${nume}|${norm(cheie.finisaj)}|${norm(cheie.grosime)}`;
  if (!ctx.memo.has(k)) ctx.memo.set(k, unic(rezolvaNumeLista(nume, ctx.catalog, cheie)));
  return ctx.memo.get(k) ?? null;
}

// produsul p fata de cheia data (finisaj + grosime)
export function potrivirePeCheie(p: ProdusEditor, cheie: CheieEditor, ctx: ContextPotrivire): Potrivire {
  // 1. perechile listei (holtsuruburile zincate <-> in culoare)
  for (const pr of ctx.perechi) {
    const laFinisaj = norm(cheie.finisaj) === norm(pr.finisaj);
    const peFinisaj = rezolva(ctx, pr.peFinisaj, { finisaj: pr.finisaj, grosime: cheie.grosime });
    if (peFinisaj && peFinisaj.id === p.id) {
      if (laFinisaj) return ACELASI;
      const general = rezolva(ctx, pr.general, cheie);
      return general ? { fel: "echivalent", produs: general } : FARA;
    }
    if (laFinisaj && peFinisaj) {
      const generalAlLui = rezolva(ctx, pr.general, p.finisaj ? { finisaj: p.finisaj, grosime: p.grosime } : cheie);
      if (generalAlLui && generalAlLui.id === p.id) return { fel: "echivalent", produs: peFinisaj };
    }
  }
  // 2. produsul fara finisaj / grosime sau deja pe cheia data
  if (potrivesteCheia(p, cheie, true)) {
    // auxiliarele cu finisajul in varianta (spray, corector: mat / lucios), fara finisaj in catalog
    if (!p.finisaj && cheie.finisaj && /^(mat|lucios)$/i.test((p.varianta ?? "").trim()) && norm(p.varianta) !== finisajAuxiliar(cheie.finisaj)) {
      const pereche = unic(ctx.catalog.filter((c) => c.id !== p.id && !c.finisaj && norm(c.varianta) === finisajAuxiliar(cheie.finisaj!) && acelasiProdus({ ...c, varianta: null }, { ...p, varianta: null })));
      if (pereche) return { fel: "auxiliar", produs: pereche };
    }
    return ACELASI;
  }
  // 3. acelasi produs pe cheia data
  const peCheie = ctx.catalog.filter((c) => c.id !== p.id && Boolean(c.finisaj) && acelasiProdus(c, p) && potrivesteCheia(c, cheie, true));
  if (peCheie.length === 1) return { fel: "echivalent", produs: peCheie[0] };
  if (peCheie.length > 1) return FARA;
  // 4. regula listei: cand produsul nu exista deloc pe finisajul cheii, se potriveste si finisajul auxiliar
  // (mat / lucios) - cautarea din „+ Adaugă…” il arata pe cheia aceea, deci nu se marcheaza. Auxiliarul fara
  // grosime (capacul de coama) trece pe varianta lui mat / lucios; tabla cu grosime nu se ghiceste.
  const existaPeFinisaj = ctx.catalog.some((c) => acelasiProdus(c, p) && norm(c.finisaj) === norm(cheie.finisaj));
  if (!existaPeFinisaj) {
    if (potrivesteCheia(p, cheie, false)) return ACELASI;
    if (!norm(p.grosime) || norm(p.grosime) === "—") {
      const aux = unic(ctx.catalog.filter((c) => c.id !== p.id && acelasiProdus(c, p) && potrivesteCheia(c, cheie, false)));
      if (aux) return { fel: "echivalent", produs: aux };
    }
  }
  return FARA;
}

// produsele cerute (dupa id), fiecare fata de cheia data - pentru editor
export async function potriviriPentru(ids: string[], cheie: CheieEditor): Promise<{ produsId: string; fel: FelPotrivire; produs: ProdusEditor | null }[]> {
  if (ids.length === 0) return [];
  const ctx = await contextPotrivire();
  const dupaId = new Map(ctx.catalog.map((p) => [p.id, p]));
  // produsele scoase din catalog (inactive) se judeca dupa ce stiu ele despre ele
  const lipsa = ids.filter((id) => !dupaId.has(id));
  if (lipsa.length > 0) for (const p of (await prisma.produs.findMany({ where: { id: { in: lipsa } }, select: selectProdusEditor })).map(spreProdusEditor)) dupaId.set(p.id, p);
  return ids.flatMap((id) => {
    const p = dupaId.get(id);
    return p ? [{ produsId: id, ...potrivirePeCheie(p, cheie, ctx) }] : [];
  });
}
