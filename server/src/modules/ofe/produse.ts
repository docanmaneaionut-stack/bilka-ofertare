import type { Prisma, Utilizator } from "@prisma/client";
import { z } from "zod";
import { ZodError } from "zod";
import { prisma } from "../../db/prisma.js";
import { calculeazaOferta } from "../mot/calcul.js";
import { selectProdusEditor, spreProdusEditor, type ProdusEditor } from "./catalog.js";
import { includeProduse, intrareMot, rezultatStructura, type RezultatStructura } from "./intrareMot.js";
import { memoriaDupaSalvare, preturiActive, preturileOfertei, SELECT_PRODUSELE_OFERTEI } from "./preturiBaza.js";

// Salvarea zonei produselor (FISA-OFERTARE cap. 3-10): starea editorului vine
// intreaga, serverul ia snapshot-ul fiecarui produs din catalog (cod, denumire,
// UM, finisaj, grosime, grup, familie, optiune) si inlocuieste copiii ofertei intr-o
// tranzactie. Pretul de baza (S33, BUG-36 - regula e in preturiBaza.ts): produsul care
// a fost in oferta il pastreaza pe al lui; doar produsul nou ia pretul listei active. Cat e "In lucru" nu se
// jurnalizeaza (istoricul incepe la "Transmisa", S15). Apoi motorul (INGHETAT)
// da cantitatile si structura.

const suma = z.string().trim().regex(/^-?\d+([.,]\d+)?$/, "număr");
const pozitiva = suma.refine((s) => Number(s.replace(",", ".")) > 0, "trebuie să fie mai mare decât 0");
const nenegativa = suma.refine((s) => Number(s.replace(",", ".")) >= 0, "nu poate fi negativă");
const schemaPozitie = z.object({ lungimeM: pozitiva, bucati: z.number().int().min(1) });

export const schemaProduse = z.object({
  // mentiunile pentru istoric (cap. 14), cand oferta nu mai e "In lucru"
  mentiuni: z.string().trim().max(2000).nullish(),
  grupaPct: nenegativa.optional(),
  precizariZonaB: z.string().trim().max(4000).nullish(),
  invelitori: z.array(
    z.object({
      cheie: z.string().min(1),
      produsId: z.string().min(1),
      culoare: z.string().trim().nullish(),
      latimeTotalaM: pozitiva.optional(),
      mpDirect: pozitiva.nullish(),
      panotaj: z.array(schemaPozitie).default([]),
      variantaProfil: z.string().trim().nullish(),
      // S16b: montajul tablei cutate (acoperis / perete) - doar pentru formularul Bilka
      montaj: z.enum(["acoperis", "perete"]).nullish(),
    }),
  ),
  linii: z.array(
    z.object({
      cheie: z.string().min(1),
      rubrica: z.string().trim().min(1),
      produsId: z.string().min(1),
      cantitate: pozitiva,
      invelitoare: z.string().min(1).nullish(),
      culoare: z.object({ ral: z.string().trim().min(1), finisaj: z.string().trim().nullish(), grosime: z.string().trim().nullish() }).nullish(),
      pozitii: z.array(schemaPozitie).optional(),
    }),
  ),
  // S29 (BUG-20): randurile adaugate cu "+ Adauga..." si lasate FARA cantitate - raman pe ecran, goale, pana
  // sunt scoase din cos. Nu sunt linii ale ofertei (nu ajung la motor sau pe documente): se tin separat.
  // "dupaLinii" = cate linii cu cantitate stau inaintea randului in ordinea editorului (locul lui pe ecran).
  randuriGoale: z
    .array(
      z.object({
        rubrica: z.string().trim().min(1),
        produsId: z.string().min(1),
        invelitoare: z.string().min(1).nullish(),
        // culoarea poate lipsi inca (randul de accesorii la lungimi abia adaugat): cheia fara RAL se pastreaza
        culoare: z.object({ ral: z.string().trim(), finisaj: z.string().trim().nullish(), grosime: z.string().trim().nullish() }).nullish(),
        dupaLinii: z.number().int().min(0),
      }),
    )
    .default([]),
  // rubricile de sipca (cap. 8, M1): oricate, fiecare cu linia ei
  sipci: z
    .array(
      z.object({
        linie: z.string().min(1),
        model: z.string().trim().min(1),
        culoare: z.string().trim().nullish(),
        varianta: z.enum(["comanda", "calcul"]),
        tronsoane: z.array(z.object({ lungimeSipcaM: pozitiva, lungimeTronsonM: pozitiva, distantaMm: nenegativa })).optional(),
      }),
    )
    .default([]),
  zonaB: z
    .array(
      z.object({
        denumire: z.string().trim().min(1),
        um: z.string().trim().min(1),
        cantitate: pozitiva,
        sumaLei: nenegativa,
        contineTva: z.boolean().default(false),
        preiaInFactura: z.boolean().default(false),
      }),
    )
    .default([]),
});
export type DateProduse = z.infer<typeof schemaProduse>;

export class EroareProduse extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const nr = (s: string) => s.replace(",", ".");

// produsele cerute, cu pretul de baza al fiecaruia (snapshot). S33 (BUG-36): produsul care a fost in oferta
// ("aleOfertei" - liniile ei si ce tine minte) are pretul lui din oferta - si cand intre timp a iesit din lista
// activa sau a fost dezactivat in catalog (ramane in oferta, salvarea merge). Produsul care n-a fost in oferta
// ia pretul listei active; fara pret activ nu e intors (refuzat), iar dezactivat e refuzat - ca pana acum.
async function produseCuPret(ids: string[], aleOfertei: Map<string, string>): Promise<Map<string, { editor: ProdusEditor; pret: string; activ: boolean }>> {
  const unice = [...new Set(ids)];
  const [randuri, active] = await Promise.all([prisma.produs.findMany({ where: { id: { in: unice } }, select: selectProdusEditor }), preturiActive(unice)]);
  const m = new Map<string, { editor: ProdusEditor; pret: string; activ: boolean }>();
  for (const r of randuri) {
    const alOfertei = aleOfertei.get(r.id);
    if (alOfertei !== undefined) {
      m.set(r.id, { editor: spreProdusEditor(r), pret: alOfertei, activ: true });
      continue;
    }
    const pret = active.get(r.id)?.pret;
    if (pret === undefined) continue;
    m.set(r.id, { editor: spreProdusEditor(r), pret: pret.toString(), activ: r.activ });
  }
  return m;
}

function snapshot(p: ProdusEditor, pret: string) {
  return { produsId: p.id, cod: p.cod, denumire: p.denumire, um: p.um, finisaj: p.finisaj, grosime: p.grosime, grup: p.grup, familie: p.familie, optiune: p.optiune, pretBazaEur: pret };
}

// latimea totala a invelitorii: din catalog, iar la tabla plana la mp din varianta (1,25 m)
export function latimeInvelitoare(p: ProdusEditor): string | null {
  if (p.latimeTotalaM) return p.latimeTotalaM;
  if (p.tablaPlana === "mp" && p.varianta) {
    const m = /^\s*(\d+(?:[.,]\d+)?)/.exec(p.varianta);
    if (m) return m[1].replace(",", ".");
  }
  return null;
}

export async function salveazaProduse(ofertaId: string, date: DateProduse, u: Utilizator): Promise<void> {
  const ids = [...date.invelitori.map((i) => i.produsId), ...date.linii.map((l) => l.produsId)];
  // S33 (BUG-36): ce era in oferta inaintea acestei salvari (liniile ei + ce tine minte), cu pretul de baza
  const aleOfertei = preturileOfertei(await prisma.oferta.findUniqueOrThrow({ where: { id: ofertaId }, select: SELECT_PRODUSELE_OFERTEI }));
  const produse = await produseCuPret(ids, aleOfertei);
  const ia = (id: string, ce: string) => {
    const p = produse.get(id);
    if (!p) throw new EroareProduse(`${ce}: produsul nu există în catalog sau nu are preț în lista activă`);
    if (!p.activ) throw new EroareProduse(`${ce}: produsul ${p.editor.denumire} e inactiv în catalog`);
    return p;
  };
  const cheiInvelitori = new Set(date.invelitori.map((i) => i.cheie));
  for (const l of date.linii) {
    if (l.invelitoare && !cheiInvelitori.has(l.invelitoare)) throw new EroareProduse(`Linia ${l.cheie} e legată de o învelitoare care nu există`);
    if (l.invelitoare && l.culoare) throw new EroareProduse(`Linia ${l.cheie}: o linie are fie învelitoarea, fie cheia ei de culoare, nu amândouă`);
  }
  // S29 (BUG-20): randurile fara cantitate - aceeasi regula de legare ca la linii; produsul lor se ia din
  // catalog fara conditia de pret (un produs iesit din catalog nu blocheaza salvarea: randul lui se lasa deoparte)
  for (const [k, g] of date.randuriGoale.entries()) {
    if (g.invelitoare && !cheiInvelitori.has(g.invelitoare)) throw new EroareProduse(`Rândul fără cantitate ${k + 1} e legat de o învelitoare care nu există`);
    if (g.invelitoare && g.culoare) throw new EroareProduse(`Rândul fără cantitate ${k + 1}: fie învelitoarea, fie cheia lui de culoare, nu amândouă`);
  }
  const produseGoale = new Map<string, ProdusEditor>();
  if (date.randuriGoale.length > 0) {
    const randuri = await prisma.produs.findMany({ where: { id: { in: [...new Set(date.randuriGoale.map((g) => g.produsId))] }, activ: true }, select: selectProdusEditor });
    for (const r of randuri) produseGoale.set(r.id, spreProdusEditor(r));
  }
  const liniiSipci = new Set<string>();
  for (const [k, s] of date.sipci.entries()) {
    if (!date.linii.some((l) => l.cheie === s.linie)) throw new EroareProduse(`Rubrica de șipcă ${k + 1} nu are linie în ofertă`);
    if (liniiSipci.has(s.linie)) throw new EroareProduse(`Rubrica de șipcă ${k + 1}: aceeași linie e folosită de două rubrici`);
    liniiSipci.add(s.linie);
    if (s.varianta === "calcul" && !s.tronsoane?.length) throw new EroareProduse(`Rubrica de șipcă ${k + 1} în varianta Calcul are nevoie de cel puțin un tronson`);
  }
  for (const i of date.invelitori) {
    if (i.panotaj.length === 0 && !i.mpDirect) throw new EroareProduse(`Învelitoarea ${ia(i.produsId, "învelitoare").editor.denumire} nu are cantitate: panotaj (lungime × bucăți) sau suprafață în mp`);
  }

  await prisma.$transaction(async (tx) => {
    // copiii vechi, in ordinea cheilor straine (randurile goale inaintea invelitorilor de care sunt legate)
    await tx.ofertaRandGol.deleteMany({ where: { ofertaId } });
    await tx.ofertaTronson.deleteMany({ where: { sipca: { ofertaId } } });
    await tx.ofertaSipca.deleteMany({ where: { ofertaId } });
    await tx.ofertaPozitie.deleteMany({ where: { OR: [{ linie: { ofertaId } }, { invelitoare: { ofertaId } }] } });
    await tx.ofertaLinie.deleteMany({ where: { ofertaId } });
    await tx.ofertaInvelitoare.deleteMany({ where: { ofertaId } });
    await tx.ofertaZonaB.deleteMany({ where: { ofertaId } });

    const idInvelitoare = new Map<string, string>();
    for (const [idx, i] of date.invelitori.entries()) {
      const p = ia(i.produsId, `Învelitoarea ${idx + 1}`);
      const latime = i.latimeTotalaM ? nr(i.latimeTotalaM) : latimeInvelitoare(p.editor);
      if (!latime) throw new EroareProduse(`Învelitoarea ${p.editor.denumire} nu are lățime totală în catalog; introdu-o`);
      const creat = await tx.ofertaInvelitoare.create({
        data: {
          ofertaId,
          ordine: idx + 1,
          rol: idx === 0 ? "principala" : "secundara",
          ...snapshot(p.editor, p.pret),
          culoare: i.culoare || null,
          latimeTotalaM: latime,
          mpDirect: i.mpDirect ? nr(i.mpDirect) : null,
          variantaProfil: i.variantaProfil || null,
          montaj: i.montaj ?? null,
          panotaj: { create: i.panotaj.map((poz, k) => ({ ordine: k + 1, lungimeM: nr(poz.lungimeM), bucati: poz.bucati })) },
        },
      });
      idInvelitoare.set(i.cheie, creat.id);
    }
    // linia fiecarei invelitori (rubrica Invelitori), legata de ea prin id (M1):
    // motorul o cere pentru mp si pachet; cantitatea o calculeaza el din panotaj / mp direct
    let ordine = 0;
    for (const i of date.invelitori) {
      const p = ia(i.produsId, "Învelitoarea");
      await tx.ofertaLinie.create({ data: { ofertaId, ordine: ++ordine, rubrica: "Învelitori", ...snapshot(p.editor, p.pret), sistem: p.editor.sistem, cantitate: "1", invelitoareId: idInvelitoare.get(i.cheie)! } });
    }
    const idLinie = new Map<string, string>();
    for (const [idx, l] of date.linii.entries()) {
      const p = ia(l.produsId, `Linia ${idx + 1}`);
      const creat = await tx.ofertaLinie.create({
        data: {
          ofertaId,
          ordine: ++ordine,
          rubrica: l.rubrica,
          ...snapshot(p.editor, p.pret),
          // sistemul pluvial din catalog (M2): locul de pe formularul Bilka
          sistem: p.editor.sistem,
          cantitate: nr(l.cantitate),
          invelitoareId: l.invelitoare ? idInvelitoare.get(l.invelitoare)! : null,
          culoareRal: l.culoare?.ral ?? null,
          culoareFinisaj: l.culoare?.finisaj ?? null,
          culoareGrosime: l.culoare?.grosime ?? null,
          pozitii: { create: (l.pozitii ?? []).map((poz, k) => ({ ordine: k + 1, lungimeM: nr(poz.lungimeM), bucati: poz.bucati })) },
        },
      });
      idLinie.set(l.cheie, creat.id);
    }
    for (const [k, s] of date.sipci.entries()) {
      const linie = date.linii.find((l) => l.cheie === s.linie)!;
      const p = ia(linie.produsId, `Rubrica de șipcă ${k + 1}`);
      const latime = p.editor.latimeTotalaMm;
      if (!latime) throw new EroareProduse(`${p.editor.denumire}: lățimea șipcii lipsește din catalog`);
      await tx.ofertaSipca.create({
        data: {
          ofertaId,
          ordine: k + 1,
          linieId: idLinie.get(s.linie)!,
          model: s.model,
          culoare: s.culoare || null,
          latimeSipcaMm: latime,
          varianta: s.varianta === "calcul" ? "CALCUL" : "COMANDA",
          tronsoane: { create: (s.tronsoane ?? []).map((t, j) => ({ ordine: j + 1, lungimeSipcaM: nr(t.lungimeSipcaM), lungimeTronsonM: nr(t.lungimeTronsonM), distantaMm: nr(t.distantaMm) })) },
        },
      });
    }
    // S29 (BUG-20): randurile fara cantitate, in ordinea lor, cu datele produsului copiate (fara pret)
    let ordineGol = 0;
    for (const g of date.randuriGoale) {
      const p = produseGoale.get(g.produsId);
      if (!p) continue;
      await tx.ofertaRandGol.create({
        data: {
          ofertaId,
          ordine: ++ordineGol,
          dupaLinii: Math.min(g.dupaLinii, date.linii.length),
          rubrica: g.rubrica,
          produsId: p.id,
          cod: p.cod,
          denumire: p.denumire,
          um: p.um,
          finisaj: p.finisaj,
          grosime: p.grosime,
          grup: p.grup,
          familie: p.familie,
          optiune: p.optiune,
          sistem: p.sistem,
          invelitoareId: g.invelitoare ? idInvelitoare.get(g.invelitoare)! : null,
          culoareRal: g.culoare?.ral || null,
          culoareFinisaj: g.culoare?.finisaj ?? null,
          culoareGrosime: g.culoare?.grosime ?? null,
        },
      });
    }
    if (date.zonaB.length > 0) {
      await tx.ofertaZonaB.createMany({ data: date.zonaB.map((zb, k) => ({ ofertaId, ordine: k + 1, denumire: zb.denumire, um: zb.um, cantitate: nr(zb.cantitate), sumaLei: nr(zb.sumaLei), contineTva: zb.contineTva, preiaInFactura: zb.preiaInFactura })) });
    }
    // S33 (BUG-36): oferta tine minte preturile produselor ei - cele de pana acum si cele abia intrate
    const intrate = new Map(ids.flatMap((id) => (aleOfertei.has(id) ? [] : [[id, produse.get(id)!.pret] as [string, string]])));
    const data: Prisma.OfertaUpdateInput = { modificatDe: { connect: { id: u.id } }, preturiBazaProduse: memoriaDupaSalvare(aleOfertei, intrate) };
    if (date.grupaPct !== undefined) data.grupaPct = nr(date.grupaPct);
    if (date.precizariZonaB !== undefined) data.precizariZonaB = date.precizariZonaB || null;
    await tx.oferta.update({ where: { id: ofertaId }, data });
  });
}

// rezultatul motorului pentru oferta (doar cantitati si structura); o oferta
// fara produse nu se calculeaza
export async function calculeazaStructura(ofertaId: string): Promise<{ rezultat: RezultatStructura | null; eroare: string | null }> {
  const o = await prisma.oferta.findUniqueOrThrow({ where: { id: ofertaId }, include: includeProduse });
  if (o.invelitori.length === 0 && o.linii.length === 0) return { rezultat: null, eroare: null };
  try {
    return { rezultat: rezultatStructura(calculeazaOferta(await intrareMot(o))), eroare: null };
  } catch (e) {
    if (e instanceof ZodError) return { rezultat: null, eroare: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
    return { rezultat: null, eroare: e instanceof Error ? e.message : String(e) };
  }
}
