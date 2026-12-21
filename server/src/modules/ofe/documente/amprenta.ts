import { createHash } from "node:crypto";
import type { TipDocument as TipDocumentDb } from "@prisma/client";
import { prisma } from "../../../db/prisma.js";
import type { RezultatOferta } from "../../mot/tipuri.js";
import { includeProduse, type OfertaCuProduse } from "../intrareMot.js";
import { rezultatSauSalvat } from "../preturi.js";
import { benzi, numeInvelitoare, numeProdus, textCheie, type ContextDocument, type TipDocument } from "./continut.js";

// S31, oprirea 3 (BUG-32; docs/MODIFICARI-S31.md „Decizii la planul S31” pct. 9, docs/CERERI-BUG-S25.md): „amprenta”
// unui PDF de oferta - o semnatura scurta a CE APARE PE EL DIN OFERTA, pe tipul lui. Se noteaza pe document la
// generare (aceeasi coloana ca amprenta formularelor Bilka, BUG-28) si se compara la afisare cu cea de acum:
// daca difera, documentul e „generat pe oferta veche”. Fara amprenta (PDF-urile dinainte) = nemarcat.
//
// Ce intra: clientul si lucrarea (numele, telefonul, adresa, localitatea de pe document), numarul, data, varianta,
// cursul si TVA-ul, produsele cu numele de pe document, cantitatile, preturile, discounturile, valorile,
// totalurile, nota ofertei, suplimentul (zona B); pe oferta detaliata si panotajul (lungime × bucati); pe rezumat
// doar ce scrie el (suprafetele, ce cuprinde fiecare banda, totalul de piese); pe tabelul de facturare liniile in
// lei si liniile preluate din supliment.
// Ce NU intra (si deci nu marcheaza un document): datele firmei, ale agentului, siglele, garantiile si textele
// sablonului - nu sunt „din oferta”. Ordinea liniilor nu conteaza (aceeasi oferta scrisa in alta ordine e aceeasi
// oferta). O valoare schimbata si adusa inapoi da aceeasi amprenta.
//
// Prefixul e versiunea alcatuirii: doua amprente se compara doar daca au aceeasi versiune - o schimbare viitoare a
// alcatuirii nu marcheaza documentele vechi.

const VERSIUNE = "pdf1";
export const TIPURI_PDF: TipDocument[] = ["OFERTA", "REZUMAT", "DETALIATA", "TABEL_FACTURARE"];
const estePdf = (tip: string): tip is TipDocument => (TIPURI_PDF as string[]).includes(tip);

const txt = (v: string | null | undefined): string | null => v?.trim() || null;
const nr = (v: { toString(): string } | null | undefined): string | null => (v === null || v === undefined ? null : Number(v.toString()).toString());
const FARA_RANG = new Map<string, number>();

function totaluri(o: OfertaCuProduse, r: RezultatOferta) {
  const t = r.totaluri;
  const lista = o.modPrezentare === "LISTA_DISCOUNT_GENERAL" && t.totalListaFaraTvaEur;
  return [o.modPrezentare, lista ? [t.totalListaFaraTvaEur, nr(o.discountGeneralPct), t.discountGeneralEur ?? "0"] : null, t.documentFaraTvaEur, t.tvaEur, t.documentCuTvaEur, t.documentTotalLei];
}

// suplimentul (anexa): liniile zonei B, cum au fost scrise
const supliment = (o: OfertaCuProduse) => (o.zonaB.length === 0 ? null : [o.zonaB.map((l) => JSON.stringify([l.denumire, l.um, nr(l.cantitate), nr(l.sumaLei), l.contineTva])).sort(), txt(o.precizariZonaB)]);

function continut(tip: TipDocument, o: OfertaCuProduse, r: RezultatOferta, ctx: Pick<ContextDocument, "client" | "numarComplet" | "data" | "versiune" | "tvaPct">): unknown {
  const antet = { client: [ctx.client.nume, txt(ctx.client.telefon), txt(ctx.client.adresa), txt(ctx.client.localitate)], numar: ctx.numarComplet, data: ctx.data, varianta: ctx.versiune, curs: nr(r.cursBnr), tva: ctx.tvaPct };
  const toateBenzile = benzi(o, r, FARA_RANG);
  if (tip === "TABEL_FACTURARE") {
    const linii = toateBenzile.flatMap((b) => b.linii.map(({ l, c, invelitoare }) => JSON.stringify([invelitoare && /^învelitori/i.test(l.rubrica) ? numeInvelitoare(invelitoare) : `${numeProdus(l)}${b.cheie ? ` · ${textCheie(b.cheie)}` : ""}`, c.um, c.cantitate, c.pretNetEur ?? c.pretDocumentEur])));
    const preluate = (r.zonaB?.inFactura ?? []).map((l) => JSON.stringify([l.denumire, l.um, l.cantitate, l.pretUnitarLeiFaraTva, l.leiFaraTva, l.leiCuTva]));
    return { antet, linii: linii.sort(), preluate: preluate.sort(), total: totalDocument(tip, r) };
  }
  if (tip === "REZUMAT") {
    const mp = new Map(r.cantitati.invelitori.map((i) => [i.id, i.mp]));
    const blocuri = toateBenzile
      .filter((b) => b.eticheta !== "Învelitori")
      .map((b) => JSON.stringify([b.eticheta, [...new Set(b.linii.map((x) => (x.l.familie ?? numeProdus(x.l)).toLowerCase()))].sort(), [...new Set(b.linii.map((x) => x.c.um.toLowerCase()))].sort(), b.linii.reduce((s, x) => s + Number(x.c.cantitate), 0).toFixed(3)]));
    return { antet, invelitori: o.invelitori.map((i) => [numeInvelitoare(i), mp.get(i.id) ?? "0"]), blocuri: blocuri.sort(), totaluri: totaluri(o, r), supliment: supliment(o) };
  }
  // oferta si oferta detaliata: benzile cu liniile lor, ca in tabel
  const perLinie = o.modPrezentare === "DISCOUNT_PER_LINIE";
  const cuLista = perLinie || o.modPrezentare === "LISTA_DISCOUNT_GENERAL";
  const benziDoc = toateBenzile.map((b) =>
    JSON.stringify([
      b.eticheta,
      b.linii
        .map(({ l, c, invelitoare }) => JSON.stringify([invelitoare && /^învelitori/i.test(l.rubrica) ? numeInvelitoare(invelitoare) : numeProdus(l), c.um, c.cantitate, cuLista ? (c.pretListaEur ?? c.pretDocumentEur) : c.pretDocumentEur, perLinie ? [c.discountPct ?? null, c.pretNetEur ?? c.pretDocumentEur] : null, c.valoareEur]))
        .sort(),
    ]),
  );
  const baza = { antet, benzi: benziDoc.sort(), totaluri: totaluri(o, r), nota: txt(o.note), supliment: supliment(o) };
  if (tip === "OFERTA") return baza;
  // detaliata: panotajul de sub fiecare invelitoare (lungime × bucati, latimea, colile, suprafata directa, mp)
  const calc = new Map(r.cantitati.invelitori.map((i) => [i.id, i]));
  const panotaj = o.invelitori
    .filter((i) => i.panotaj.length > 0)
    .map((i) => [numeInvelitoare(i), i.panotaj.map((p) => `${nr(p.lungimeM)}x${p.bucati}`).sort(), nr(i.latimeTotalaM), calc.get(i.id)?.coli ?? null, calc.get(i.id)?.mpDirect ?? null, calc.get(i.id)?.mp ?? null]);
  return { ...baza, panotaj };
}

export function amprentaDocument(tip: TipDocument, o: OfertaCuProduse, r: RezultatOferta, ctx: Pick<ContextDocument, "client" | "numarComplet" | "data" | "versiune" | "tvaPct">): string {
  return `${VERSIUNE}:${createHash("sha256").update(JSON.stringify(continut(tip, o, r, ctx))).digest("hex")}`;
}

// M21 (c): totalul final scris pe document (cel de plata, in lei) - „Total în lei” pe oferta, rezumat si oferta
// detaliata; „Total de facturat” pe tabelul de facturare (oferta + liniile preluate din supliment)
export function totalDocument(tip: TipDocument, r: RezultatOferta): string {
  return tip === "TABEL_FACTURARE" && r.zonaB ? r.zonaB.tabelFacturare.totalLei : r.totaluri.documentTotalLei;
}

// ce intra pe un document ACUM: oferta salvata si rezultatul din care s-ar genera (acelasi drum ca la generare:
// la „Comandat” rezultatul salvat, iar tabelul de facturare al comenzii cu pretul ajustat - din ultima ajustare)
export async function rezultatPentruDocument(o: OfertaCuProduse, tip: TipDocument, de: { rezultat: RezultatOferta | null; eroare: string | null }): Promise<RezultatOferta | null> {
  if (tip === "TABEL_FACTURARE" && o.status === "COMANDAT") {
    const ajustare = await prisma.comandaAjustarePret.findFirst({ where: { comanda: { ofertaId: o.id } }, orderBy: { versiune: "desc" }, select: { rezultatMotor: true } });
    if (ajustare) return ajustare.rezultatMotor as unknown as RezultatOferta;
  }
  return de.rezultat;
}

export interface StareDocument {
  // „generat pe oferta veche”: ce apare pe document nu mai e ce e in oferta acum
  peOfertaVeche: boolean;
  // M21 (c): doar la documentul marcat care are totalul tinut minte - totalul de pe el si cel de acum, in lei
  totalPeDocument: string | null;
  totalAcum: string | null;
}
const LA_ZI: StareDocument = { peOfertaVeche: false, totalPeDocument: null, totalAcum: null };

type DocumentDinLista = { id: string; tip: TipDocumentDb; amprentaNecesar: string | null; totalLaGenerare: { toFixed(n: number): string } | null };

// starea fiecarui document dintr-o lista (a ofertei sau a comenzii). Oferta se citeste si se calculeaza doar daca
// lista are PDF-uri cu amprenta - altfel nu e nimic de comparat (PDF-urile dinainte raman nemarcate).
export async function stareaDocumentelor(ofertaId: string | null | undefined, documente: DocumentDinLista[], context: (o: OfertaCuProduse) => Promise<Pick<ContextDocument, "client" | "numarComplet" | "data" | "versiune" | "tvaPct">>): Promise<Map<string, StareDocument>> {
  const stari = new Map<string, StareDocument>(documente.map((d) => [d.id, LA_ZI]));
  const cuAmprenta = documente.filter((d) => estePdf(d.tip) && d.amprentaNecesar?.startsWith(`${VERSIUNE}:`));
  if (!ofertaId || cuAmprenta.length === 0) return stari;
  const o = await prisma.oferta.findUnique({ where: { id: ofertaId }, include: includeProduse });
  if (!o) return stari;
  const areProduse = o.invelitori.length > 0 || o.linii.length > 0;
  const de = areProduse ? await rezultatSauSalvat(o) : { rezultat: null, eroare: null };
  const ctx = await context(o);
  const acum = new Map<string, { amprenta: string; total: string } | null>();
  for (const d of cuAmprenta) {
    const tip = d.tip as TipDocument;
    if (!acum.has(tip)) {
      const r = await rezultatPentruDocument(o, tip, de);
      // oferta care nu se mai poate calcula (sau a ramas fara produse) nu mai e cea de pe document
      acum.set(tip, r ? { amprenta: amprentaDocument(tip, o, r, ctx), total: totalDocument(tip, r) } : null);
    }
    const a = acum.get(tip) ?? null;
    if (a && a.amprenta === d.amprentaNecesar) continue;
    const cuTotal = a !== null && d.totalLaGenerare !== null;
    stari.set(d.id, { peOfertaVeche: true, totalPeDocument: cuTotal ? d.totalLaGenerare!.toFixed(2) : null, totalAcum: cuTotal ? Number(a!.total).toFixed(2) : null });
  }
  return stari;
}
