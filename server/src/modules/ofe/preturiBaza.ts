import { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma.js";

// S33, oprirea 4 - BUG-36 (docs/CERERI-BUG-S25.md; docs/MODIFICARI-S33.md, „Decizii la planul S33” pct. 9 si 11;
// FISA-OFERTARE 11.8; FISA-CATALOG-PRETURI regula 6): PRETURILE DE BAZA PE OFERTA, intr-un singur loc.
// Regula: intr-o oferta un produs are un singur pret de baza - cel cu care a intrat in ea. Il pastreaza la orice
// salvare a produselor; se schimba doar la „recalculează”. Produsul care n-a fost in oferta ia pretul listei
// active. Oferta TINE MINTE preturile produselor care au fost in ea (coloana "preturiBazaProduse", migrarea 33):
// randul golit si completat din nou, produsul scos si pus la loc revin cu pretul lor. O oferta NOUA - copia,
// oferta nascuta din ciorna - porneste pe lista activa. Aici nu se calculeaza nimic: motorul (mot/) nu e atins.

type Db = Prisma.TransactionClient | typeof prisma;
type CuPret = { produsId: string | null; pretBazaEur: Prisma.Decimal };

// pretul activ al fiecarui produs: din lista activa a compartimentului lui (fiecare compartiment - Bilka, mai
// tarziu Fakro - are lista lui; la mai multe, cea activata ultima)
export async function preturiActive(ids: string[], db: Db = prisma): Promise<Map<string, { pret: Prisma.Decimal; listaPretId: string }>> {
  const m = new Map<string, { pret: Prisma.Decimal; listaPretId: string }>();
  if (ids.length === 0) return m;
  const randuri = await db.pretListaProdus.findMany({
    where: { produsId: { in: ids }, listaPret: { status: "ACTIVA" } },
    select: { produsId: true, pret: true, listaPretId: true, listaPret: { select: { activataLa: true } } },
  });
  randuri.sort((a, b) => (b.listaPret.activataLa?.getTime() ?? 0) - (a.listaPret.activataLa?.getTime() ?? 0));
  for (const r of randuri) if (!m.has(r.produsId)) m.set(r.produsId, { pret: r.pret, listaPretId: r.listaPretId });
  return m;
}

// lista de preturi pe care porneste o oferta noua: cea activa (activata ultima)
export function listaActiva(db: Db = prisma): Promise<{ id: string; denumire: string } | null> {
  return db.listaPret.findFirst({ where: { status: "ACTIVA" }, orderBy: { activataLa: "desc" }, select: { id: true, denumire: true } });
}

// ------------------------------------------------------------- memoria ofertei

export type ProduseleOfertei = { preturiBazaProduse: Prisma.JsonValue | null; invelitori: CuPret[]; linii: CuPret[] };

// preturile de baza ale produselor ofertei, pe produs: memoria ei + liniile de acum. Liniile au intaietate (sunt
// ce e in oferta); la ofertele dinaintea migrarii 33 memoria e goala si se porneste de la linii.
export function preturileOfertei(o: ProduseleOfertei): Map<string, string> {
  const m = new Map<string, string>();
  const tinute = o.preturiBazaProduse;
  if (tinute && typeof tinute === "object" && !Array.isArray(tinute)) {
    for (const [produsId, pret] of Object.entries(tinute)) if (typeof pret === "string" && /^\d+(\.\d+)?$/.test(pret)) m.set(produsId, pret);
  }
  const peLinii = new Map<string, string>();
  for (const x of [...o.invelitori, ...o.linii]) if (x.produsId && !peLinii.has(x.produsId)) peLinii.set(x.produsId, x.pretBazaEur.toString());
  for (const [produsId, pret] of peLinii) m.set(produsId, pret);
  return m;
}

export const SELECT_PRODUSELE_OFERTEI = { preturiBazaProduse: true, invelitori: { select: { produsId: true, pretBazaEur: true } }, linii: { select: { produsId: true, pretBazaEur: true } } } satisfies Prisma.OfertaSelect;

// memoria de scris dupa o salvare: tot ce tinea minte oferta + produsele abia intrate, cu pretul cu care au intrat
export function memoriaDupaSalvare(aleOfertei: Map<string, string>, intrate: Map<string, string>): Prisma.InputJsonValue {
  return Object.fromEntries([...aleOfertei, ...intrate]);
}

// ------------------------------------------------------------- oferta noua, pe lista activa

// pretul din lista activa al produselor date, doar pentru cele ACTIVE in catalog: produsul fara pret in lista
// activa sau dezactivat ramane cu pretul lui (nu se trece)
async function preturiDeTrecere(ids: string[], db: Db): Promise<Map<string, Prisma.Decimal>> {
  const unice = [...new Set(ids)];
  const m = new Map<string, Prisma.Decimal>();
  if (unice.length === 0) return m;
  const [active, inCatalog] = await Promise.all([preturiActive(unice, db), db.produs.findMany({ where: { id: { in: unice }, activ: true }, select: { id: true } })]);
  for (const p of inCatalog) {
    const a = active.get(p.id);
    if (a) m.set(p.id, a.pret);
  }
  return m;
}

const cuProdus = (x: CuPret[]): string[] => x.map((r) => r.produsId).filter((id): id is string => Boolean(id));

// copia si „Treci la ofertă”: o oferta noua nu se naste pe preturi vechi - preturile de baza ale produselor ei
// trec pe lista activa (in tranzactia apelantului). Lista scrisa pe oferta si memoria le pune apelantul.
export async function trecePeListaActiva(tx: Prisma.TransactionClient, ofertaId: string): Promise<void> {
  const invelitori = await tx.ofertaInvelitoare.findMany({ where: { ofertaId }, select: { id: true, produsId: true, pretBazaEur: true } });
  const linii = await tx.ofertaLinie.findMany({ where: { ofertaId }, select: { id: true, produsId: true, pretBazaEur: true } });
  const noi = await preturiDeTrecere(cuProdus([...invelitori, ...linii]), tx);
  for (const i of invelitori) {
    const p = i.produsId ? noi.get(i.produsId) : undefined;
    if (p && !p.equals(i.pretBazaEur)) await tx.ofertaInvelitoare.update({ where: { id: i.id }, data: { pretBazaEur: p } });
  }
  for (const l of linii) {
    const p = l.produsId ? noi.get(l.produsId) : undefined;
    if (p && !p.equals(l.pretBazaEur)) await tx.ofertaLinie.update({ where: { id: l.id }, data: { pretBazaEur: p } });
  }
}

// oferta asa cum ar arata dupa trecerea pe lista activa, DOAR IN MEMORIE (nimic nu se scrie): aceleasi randuri, cu
// preturile de baza pe care le-ar pune trecePeListaActiva. Din ea se calculeaza totalul de dupa trecere, aratat in
// fereastra „Treci la ofertă” inainte de confirmare (S33, pasul scurt de dupa oprirea 4; „Decizii…” pct. 12).
export async function cuPreturileListeiActive<I extends CuPret, L extends CuPret, T extends { invelitori: I[]; linii: L[] }>(o: T): Promise<T> {
  const noi = await preturiDeTrecere(cuProdus([...o.invelitori, ...o.linii]), prisma);
  const cuPret = <R extends CuPret>(r: R): R => {
    const p = r.produsId ? noi.get(r.produsId) : undefined;
    return p ? { ...r, pretBazaEur: p } : r;
  };
  return { ...o, invelitori: o.invelitori.map(cuPret), linii: o.linii.map(cuPret) };
}

// ar schimba trecerea pe lista activa vreun pret de baza al ofertei? (fereastra „Treci la ofertă”; doar citire)
export async function arSchimbaListaActiva(ofertaId: string): Promise<boolean> {
  const o = await prisma.oferta.findUnique({ where: { id: ofertaId }, select: SELECT_PRODUSELE_OFERTEI });
  if (!o) return false;
  const toate = [...o.invelitori, ...o.linii];
  const noi = await preturiDeTrecere(cuProdus(toate), prisma);
  return toate.some((x) => {
    const p = x.produsId ? noi.get(x.produsId) : undefined;
    return p !== undefined && !p.equals(x.pretBazaEur);
  });
}

// ------------------------------------------------------------- atentionarea „⚠ prețuri vechi”

// ce spune fila „Prețuri și documente” despre preturile de baza ale ofertei. Se numara PRODUSELE, nu liniile
// (un produs aflat pe mai multe linii - o data; invelitoarea - o data). Fara cifre de pret: pretul de baza nu
// pleaca spre Agent. null = nimic de spus.
export interface AtentionarePreturi {
  // produsele al caror pret de baza din oferta difera de cel de acum din lista activa (sau nu mai au pret in ea)
  produseVechi: number;
  // dintre ele, cele care AU pret in lista activa, dar altul decat cel din oferta - pe ele le numara forma a doua
  // a textului („… au alt preț decât cel de acum din lista activă”) si doar ele au ce recalcula (pct. 12)
  produseAltPret: number;
  produseTotal: number;
  // lista scrisa pe oferta si cea activa acum; "aceeasiLista" = oferta e pe lista activa (un pret din ea a fost corectat)
  listaOfertei: string | null;
  listaActiva: string | null;
  aceeasiLista: boolean;
  // produsele fara pret in lista activa („recalculează” e refuzat cat sunt in oferta) si cele dezactivate in
  // catalog care mai au pret in ea - pe nume, in ordinea din oferta
  faraPretActiv: string[];
  dezactivate: string[];
}

type ProdusPeOferta = CuPret & { denumire: string };

export async function atentionarePreturi(o: { listaPretId: string | null; listaPret: { denumire: string } | null; invelitori: ProdusPeOferta[]; linii: ProdusPeOferta[] }): Promise<AtentionarePreturi | null> {
  const produse = new Map<string, { denumire: string; preturi: Prisma.Decimal[] }>();
  for (const x of [...o.invelitori, ...o.linii]) {
    if (!x.produsId) continue;
    const p = produse.get(x.produsId);
    if (p) p.preturi.push(x.pretBazaEur);
    else produse.set(x.produsId, { denumire: x.denumire, preturi: [x.pretBazaEur] });
  }
  if (produse.size === 0) return null;
  const ids = [...produse.keys()];
  const [active, inactive] = await Promise.all([preturiActive(ids), prisma.produs.findMany({ where: { id: { in: ids }, activ: false }, select: { id: true } })]);
  const dezactivat = new Set(inactive.map((p) => p.id));
  let produseVechi = 0;
  let produseAltPret = 0;
  const faraPretActiv: string[] = [];
  const dezactivate: string[] = [];
  for (const [id, p] of produse) {
    const a = active.get(id);
    const altPret = a !== undefined && p.preturi.some((x) => !a.pret.equals(x));
    if (!a || altPret) produseVechi += 1;
    if (altPret) produseAltPret += 1;
    if (!a) faraPretActiv.push(p.denumire);
    else if (dezactivat.has(id)) dezactivate.push(p.denumire);
  }
  if (produseVechi === 0 && faraPretActiv.length === 0 && dezactivate.length === 0) return null;
  const activa = await listaActiva();
  return {
    produseVechi,
    produseAltPret,
    produseTotal: produse.size,
    listaOfertei: o.listaPret?.denumire ?? null,
    listaActiva: activa?.denumire ?? null,
    aceeasiLista: o.listaPretId !== null && o.listaPretId === activa?.id,
    faraPretActiv,
    dezactivate,
  };
}
