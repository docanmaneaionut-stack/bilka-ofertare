import { prisma } from "../../db/prisma.js";
import { selectProdusEditor, spreProdusEditor, type ProdusEditor } from "./catalog.js";
import { contextPotrivire, potrivirePeCheie } from "./cheieAccesorii.js";
import { numeInvelitoare } from "./documente/continut.js";
import { invelitoriFaraCuloare, mesajFaraCuloare } from "./faraCuloare.js";
import type { OfertaCuProduse } from "./intrareMot.js";

// S31, oprirea 2 (docs/MODIFICARI-S31.md, „Decizii la planul S31” pct. 7 si 13): ce opreste o oferta NECOMANDATA
// - toate statusurile si toate documentele (PDF-urile ofertei si formularul Bilka) -, cu mesajul care numeste
// ce e de corectat. Oferta se salveaza si se lucreaza mai departe in ea; ofertele comandate nu se opresc si nu
// se schimba (documentele lor merg ca pana acum). Motorul nu e atins - regulile stau aici, intr-un singur loc.
//  1. BUG-33 (b) strans: invelitoarea fara culoare (principala sau secundara) e „incompleta”.
//  2. Aceeasi regula la accesoriul cu finisaj ramas fara cheie de culoare (fara invelitoare si fara culoarea
//     lui) in rubricile care iau cheia invelitorii: accesorii standard, speciale 2 ML, fixare si etansare.
//     La sistemul pluvial, la accesoriile la lungimi si la sipca, culoarea e ceruta inca de la salvare.
//  3. BUG-31: accesoriul legat de o invelitoare, dar pe alta cheie (finisaj / grosime) decat ea - cu regula
//     listei pe cheia invelitorii (cheieAccesorii.ts), nu dupa numele finisajului.

export const RUBRICI_CU_CHEIA_INVELITORII = ["Accesorii standard", "Accesorii speciale (2 ML)", "Fixare și etanșare"];

export type FelOprire = "invelitoare-fara-culoare" | "accesoriu-fara-culoare" | "accesoriu-alta-cheie" | "accesoriu-fara-echivalent";
export interface Oprire {
  fel: FelOprire;
  // ce e de corectat, fara urmarea („… nu are culoare: alege culoarea în fila Produse”)
  text: string;
  // S33 (M21 a): invelitorile si liniile vinovate (id-urile lor) - lista „Din ce e compus prețul” face rosu randul
  // lor. Regulile de mai jos nu se schimba: e aceeasi oprire, spusa si cu locul ei.
  invelitori: string[];
  linii: string[];
}

const lista = (nume: string[]) => (nume.length <= 3 ? nume.join("; ") : `${nume.slice(0, 3).join("; ")} și încă ${nume.length - 3}`);

export async function opririOferta(o: OfertaCuProduse): Promise<Oprire[]> {
  if (o.status === "COMANDAT") return [];
  const opriri: Oprire[] = [];

  const faraCuloare = invelitoriFaraCuloare(o.invelitori);
  if (faraCuloare.length > 0) opriri.push({ fel: "invelitoare-fara-culoare", text: mesajFaraCuloare(faraCuloare, "").replace(/ — fără ea $/, ""), invelitori: faraCuloare.map((i) => i.id), linii: [] });

  const linii = o.linii.filter((l) => RUBRICI_CU_CHEIA_INVELITORII.includes(l.rubrica));
  const faraCheie = linii.filter((l) => !l.invelitoareId && !(l.culoareRal ?? "").trim() && (l.finisaj ?? "").trim());
  if (faraCheie.length > 0) {
    const unul = faraCheie.length === 1;
    opriri.push({ fel: "accesoriu-fara-culoare", text: `${unul ? "Accesoriul" : "Accesoriile"} ${lista(faraCheie.map((l) => l.denumire))} ${unul ? "nu are" : "nu au"} culoare (${unul ? "a rămas" : "au rămas"} fără învelitoare): alege culoarea sau mută-${unul ? "l" : "le"} la învelitoare, în fila Produse`, invelitori: [], linii: faraCheie.map((l) => l.id) });
  }

  const legate = linii.filter((l) => l.invelitoareId && l.produsId);
  if (legate.length > 0) {
    const ctx = await contextPotrivire();
    const dupaId = new Map(ctx.catalog.map((p) => [p.id, p]));
    const lipsa = [...new Set(legate.map((l) => l.produsId!).filter((id) => !dupaId.has(id)))];
    if (lipsa.length > 0) for (const p of (await prisma.produs.findMany({ where: { id: { in: lipsa } }, select: selectProdusEditor })).map(spreProdusEditor)) dupaId.set(p.id, p);
    for (const inv of o.invelitori) {
      const cheie = { finisaj: inv.finisaj, grosime: inv.grosime };
      const altaCheie: string[] = [];
      const faraEchivalent: string[] = [];
      const idAltaCheie: string[] = [];
      const idFaraEchivalent: string[] = [];
      for (const l of legate.filter((x) => x.invelitoareId === inv.id)) {
        // produsul din catalog, cu finisajul si grosimea salvate pe linie
        const p: ProdusEditor | undefined = dupaId.get(l.produsId!);
        if (!p) continue;
        const potrivire = potrivirePeCheie({ ...p, finisaj: l.finisaj ?? p.finisaj, grosime: l.grosime ?? p.grosime }, cheie, ctx);
        if (potrivire.fel === "echivalent") {
          altaCheie.push(l.denumire);
          idAltaCheie.push(l.id);
        } else if (potrivire.fel === "fara-echivalent") {
          faraEchivalent.push(l.denumire);
          idFaraEchivalent.push(l.id);
        }
      }
      const nume = numeInvelitoare(inv);
      if (altaCheie.length > 0) {
        const unul = altaCheie.length === 1;
        opriri.push({ fel: "accesoriu-alta-cheie", text: `${unul ? "Accesoriul" : "Accesoriile"} ${lista(altaCheie)} ${unul ? "e" : "sunt"} pe altă cheie decât învelitoarea ${nume}: trece-${unul ? "l" : "le"} pe cheia învelitorii, din fila Produse`, invelitori: [], linii: idAltaCheie });
      }
      if (faraEchivalent.length > 0) {
        const unul = faraEchivalent.length === 1;
        opriri.push({ fel: "accesoriu-fara-echivalent", text: `${unul ? "Accesoriul" : "Accesoriile"} ${lista(faraEchivalent)} nu există pe cheia învelitorii ${nume}: scoate-${unul ? "l" : "le"} sau alege alt produs, în fila Produse`, invelitori: [], linii: idFaraEchivalent });
      }
    }
  }
  return opriri;
}

// „…: alege culoarea în fila Produse — până atunci statusul nu se schimbă.”
export function mesajOpriri(opriri: Oprire[], urmare: string): string {
  return `${opriri.map((x) => x.text).join(". ")} — până atunci ${urmare}.`;
}
