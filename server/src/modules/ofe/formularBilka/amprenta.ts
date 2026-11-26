import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../db/prisma.js";

// S30 (BUG-28; docs/MODIFICARI-S30.md „Decizii la planul S30” pct. 2): „amprenta” necesarului unei oferte -
// o semnatura scurta a ce contine oferta pentru furnizor: fiecare produs (codul), culoarea, cantitatea, fiecare
// rand lungime x bucati, panotajul invelitorilor, tronsoanele de sipca. Se noteaza pe fiecare formular Bilka la
// generare si se compara la afisare cu cea de acum: daca difera, formularul e „generat pe necesarul vechi”.
//
// Ce NU intra (si deci nu marcheaza un formular): zona B, grupa, precizarile, preturile, discounturile, randurile
// fara cantitate, livrarea de la Bilka (are marcajul ei - M7). Ordinea liniilor si a randurilor nu conteaza
// (acelasi necesar scris in alta ordine e acelasi necesar); ordinea invelitorilor conteaza (principala / secundare).
// Numerele se compara ca valori (2,5 = 2.50). O cantitate schimbata si adusa inapoi da aceeasi amprenta.
//
// Prefixul e versiunea alcatuirii: doua amprente se compara doar daca au aceeasi versiune - o schimbare viitoare
// a alcatuirii nu marcheaza formularele vechi (raman „necunoscut”, ca cele dinainte de S30, fara amprenta).

const VERSIUNE = "v1";

type Numar = { toString(): string };
const nr = (v: Numar | null | undefined): string | null => (v === null || v === undefined ? null : new Prisma.Decimal(v.toString()).toString());
const txt = (v: string | null | undefined): string | null => v?.trim() || null;

export const selectNecesar = {
  invelitori: {
    orderBy: { ordine: "asc" as const },
    select: { id: true, cod: true, culoare: true, latimeTotalaM: true, mpDirect: true, variantaProfil: true, montaj: true, panotaj: { select: { lungimeM: true, bucati: true } } },
  },
  linii: {
    orderBy: { ordine: "asc" as const },
    select: { id: true, rubrica: true, cod: true, cantitate: true, invelitoareId: true, culoareRal: true, culoareFinisaj: true, culoareGrosime: true, pozitii: { select: { lungimeM: true, bucati: true } } },
  },
  sipci: { select: { linieId: true, model: true, culoare: true, varianta: true, tronsoane: { select: { lungimeSipcaM: true, lungimeTronsonM: true, distantaMm: true } } } },
} satisfies Prisma.OfertaSelect;

type Pozitie = { lungimeM: Numar; bucati: number };
export interface OfertaPentruAmprenta {
  invelitori: { id: string; cod: string; culoare: string | null; latimeTotalaM: Numar; mpDirect: Numar | null; variantaProfil: string | null; montaj: string | null; panotaj: Pozitie[] }[];
  linii: { id: string; rubrica: string; cod: string; cantitate: Numar; invelitoareId: string | null; culoareRal: string | null; culoareFinisaj: string | null; culoareGrosime: string | null; pozitii: Pozitie[] }[];
  sipci: { linieId: string; model: string; culoare: string | null; varianta: string; tronsoane: { lungimeSipcaM: Numar; lungimeTronsonM: Numar; distantaMm: Numar }[] }[];
}

const randuri = (p: Pozitie[]) => p.map((x) => `${nr(x.lungimeM)}x${x.bucati}`).sort();

export function amprentaNecesar(o: OfertaPentruAmprenta): string {
  const loc = new Map(o.invelitori.map((i, k) => [i.id, k + 1]));
  const sipca = new Map(o.sipci.map((s) => [s.linieId, s]));
  const invelitori = o.invelitori.map((i) => [i.cod, txt(i.culoare), nr(i.latimeTotalaM), nr(i.mpDirect), txt(i.variantaProfil), txt(i.montaj), randuri(i.panotaj)]);
  const linii = o.linii
    // linia fiecarei invelitori (rubrica Invelitori) e doar legatura ei cu motorul: necesarul ei e la invelitori
    .filter((l) => l.rubrica !== "Învelitori")
    .map((l) => {
      const s = sipca.get(l.id);
      return JSON.stringify([
        l.rubrica,
        l.cod,
        nr(l.cantitate),
        l.invelitoareId ? (loc.get(l.invelitoareId) ?? 0) : null,
        txt(l.culoareRal),
        txt(l.culoareFinisaj),
        txt(l.culoareGrosime),
        randuri(l.pozitii),
        s ? [s.model, txt(s.culoare), s.varianta, s.tronsoane.map((t) => `${nr(t.lungimeSipcaM)}|${nr(t.lungimeTronsonM)}|${nr(t.distantaMm)}`).sort()] : null,
      ]);
    })
    .sort();
  return `${VERSIUNE}:${createHash("sha256").update(JSON.stringify({ invelitori, linii })).digest("hex")}`;
}

// amprenta de ACUM a ofertei (din ce e salvat); dupa „Comandat” produsele sunt inghetate, deci ramane cea a comenzii
export async function amprentaOfertei(ofertaId: string): Promise<string | null> {
  const o = await prisma.oferta.findUnique({ where: { id: ofertaId }, select: selectNecesar });
  return o ? amprentaNecesar(o) : null;
}

// „generat pe necesarul vechi”: doar formularele Bilka CU amprenta (cele dinainte de S30 raman nemarcate),
// cand amprenta lor nu mai e cea de acum
export function peNecesarulVechi(d: { tip: string; amprentaNecesar: string | null }, curenta: string | null): boolean {
  if (d.tip !== "FORMULAR_BILKA" || !d.amprentaNecesar || !curenta) return false;
  if (d.amprentaNecesar.split(":")[0] !== curenta.split(":")[0]) return false;
  return d.amprentaNecesar !== curenta;
}

// amprenta de acum, citita doar daca lista are formulare cu amprenta (altfel nu e nimic de comparat)
export async function amprentaPentruLista(ofertaId: string | null | undefined, documente: { tip: string; amprentaNecesar: string | null }[]): Promise<string | null> {
  if (!ofertaId || !documente.some((d) => d.tip === "FORMULAR_BILKA" && d.amprentaNecesar)) return null;
  return amprentaOfertei(ofertaId);
}
