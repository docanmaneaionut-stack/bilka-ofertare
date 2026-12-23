import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Prisma, PrismaClient } from "@prisma/client";

// Listele de optiuni configurabile (S14; FISA-OFERTARE cap. 2 - sursa clientului,
// cap. 2b - motivul completarii). Valorile initiale stau in
// docs/import/configurare/optiuni-liste.csv (lista;valoare;ordine;activ[;incasat_la_livrare]) si se
// incarca prin `npm run seed`, idempotent: se adauga doar valorile care lipsesc;
// nimic nu se rescrie si nimic nu se sterge din ce a modificat Admin general in
// Zona tehnica -> Referinte. Nu stau in migrari: restaurarea unui export cere o
// baza goala dupa migrari.

// S29b (M14): "ordine_finisaj" - ordinea finisajelor in listele de selectie (valoarea = numele finisajului din
// catalog, ordinea = locul lui); o lista de referinta, nu o lista derulanta a ofertei
// S31, oprirea 4 (M16): "metoda_plata" - metodele de plata (numerar · card · transfer bancar (OP)), alese pe comanda
// si pe fiecare suma incasata; valorile stau aici, nu in cod, si le schimba Admin general din Referinte
// S33, oprirea 3 (M21 d): "prag_salt_total" - pragul, in procente, peste care pagina ofertei anunta un salt de total
// dupa o cantitate schimbata. Un singur rand activ; valoarea = numar intreg intre 1 si 99. Sta DOAR in baza: softul
// nu citeste fisierul de configurare la rulare, iar fara rand activ mesajul nu apare (dezactivarea = intrerupatorul).
export const LISTE_OPTIUNI = ["motiv_completare", "sursa_client", "ordine_finisaj", "metoda_plata", "prag_salt_total"] as const;
export type ListaOptiuni = (typeof LISTE_OPTIUNI)[number];

// listele cu un singur rand: randul de pornire din fisier se adauga doar cat lista e goala in baza (altfel, dupa ce
// Admin general schimba valoarea, incarcarea ar pune langa ea si randul de pornire)
export const LISTE_CU_UN_RAND: readonly string[] = ["prag_salt_total"];

export const CALE_CSV_OPTIUNI = fileURLToPath(new URL("../../../../docs/import/configurare/optiuni-liste.csv", import.meta.url));

export interface RandOptiune {
  lista: string;
  valoare: string;
  ordine: number;
  activ: boolean;
  // S32 (M22): doar pe randurile "metoda_plata" - se incaseaza la livrare: da (true) / nu (false) / necompletat (null)
  incasatLaLivrare: boolean | null;
}

export function citesteCsvOptiuni(cale = CALE_CSV_OPTIUNI): RandOptiune[] {
  const text = fs.readFileSync(cale, "utf8").replace(/^﻿/, "");
  const randuri = text.split(/\r?\n/).filter((r) => r.trim() !== "");
  const antet = randuri[0]?.split(";").map((c) => c.trim());
  const idx = (nume: string) => {
    const i = antet?.indexOf(nume) ?? -1;
    if (i < 0) throw new Error(`${path.basename(cale)}: lipseste coloana "${nume}" (asteptat: lista;valoare;ordine;activ)`);
    return i;
  };
  const iLista = idx("lista");
  const iValoare = idx("valoare");
  const iOrdine = idx("ordine");
  const iActiv = idx("activ");
  // S32 (M22): coloana "incasat_la_livrare" e optionala - fisierul fara ea se citeste ca pana acum
  const iLaLivrare = antet?.indexOf("incasat_la_livrare") ?? -1;
  return randuri.slice(1).map((r, k) => {
    const c = r.split(";").map((x) => x.trim());
    const lista = c[iLista] ?? "";
    const valoare = c[iValoare] ?? "";
    if (!lista || !valoare) throw new Error(`${path.basename(cale)} randul ${k + 2}: lista si valoarea sunt obligatorii`);
    const ordine = Number(c[iOrdine] ?? "0");
    const laLivrare = iLaLivrare < 0 ? "" : (c[iLaLivrare] ?? "");
    if (!/^(|da|nu)$/i.test(laLivrare)) throw new Error(`${path.basename(cale)} randul ${k + 2}: coloana "incasat_la_livrare" primeste doar „da”, „nu” sau nimic (a primit „${laLivrare}”)`);
    return { lista, valoare, ordine: Number.isFinite(ordine) ? ordine : 0, activ: !/^(nu|0|false)$/i.test(c[iActiv] ?? "da"), incasatLaLivrare: laLivrare === "" ? null : /^da$/i.test(laLivrare) };
  });
}

type Client = PrismaClient | Prisma.TransactionClient;

// adauga doar ce lipseste (cheia: lista + valoare); intoarce cate randuri a adaugat
export async function incarcaOptiuniListe(prisma: Client, randuri: RandOptiune[] = citesteCsvOptiuni()): Promise<number> {
  let adaugate = 0;
  for (const r of randuri) {
    const existent = await prisma.optiuneLista.findUnique({ where: { lista_valoare: { lista: r.lista, valoare: r.valoare } } });
    if (existent) continue;
    if (LISTE_CU_UN_RAND.includes(r.lista) && (await prisma.optiuneLista.count({ where: { lista: r.lista } })) > 0) continue;
    await prisma.optiuneLista.create({ data: r });
    adaugate += 1;
  }
  return adaugate;
}

// S32 (MODIFICAREA M22; pana la ea regula tinea de numele „numerar”): ce se incaseaza la livrare se hotaraste din
// lista metodelor - bifa „se incaseaza la livrare” de pe fiecare rand "metoda_plata": true = da, false = nu,
// null = necompletat. Se citesc TOATE randurile, si cele dezactivate (comenzile vechi isi pastreaza regula).
// O metoda care nu e in harta (nu mai e in lista) = softul nu stie, ca la bifa necompletata.
export async function incasateLaLivrare(prisma: Client): Promise<Map<string, boolean | null>> {
  const randuri = await prisma.optiuneLista.findMany({ where: { lista: "metoda_plata" }, select: { valoare: true, incasatLaLivrare: true } });
  return new Map(randuri.map((r) => [r.valoare, r.incasatLaLivrare]));
}

// S32 (M22): pe cate comenzi e folosita o metoda - pe comanda sau pe vreuna dintre sumele ei incasate (metoda e
// tinuta acolo ca text: redenumita in lista, comenzile vechi n-ar mai fi gasite)
export async function comenziCuMetoda(prisma: Client, metoda: string): Promise<number> {
  return prisma.comanda.count({ where: { OR: [{ metodaPlata: metoda }, { incasari: { some: { metodaPlata: metoda } } }] } });
}

export class EroareMetodaPlata extends Error {}

// metoda de plata primita de la ecran: null / gol = fara metoda; altfel trebuie sa fie o valoare ACTIVA a listei
export async function metodaPlataValida(prisma: Client, metoda: string | null | undefined): Promise<string | null> {
  const m = (metoda ?? "").trim();
  if (!m) return null;
  const active = (await optiunileListei(prisma, "metoda_plata")).map((o) => o.valoare);
  if (!active.includes(m)) throw new EroareMetodaPlata(`Metoda de plată „${m}” nu e în listă (${active.join(" · ")})`);
  return m;
}

// S33, oprirea 3 (M21 d): pragul saltului de total. Valoarea randului: numar intreg intre 1 si 99 (procente).
const PRAG_SALT = /^[1-9]\d?$/;
export function pragSaltValid(valoare: string): boolean {
  return PRAG_SALT.test(valoare);
}
// pragul de acum, citit din baza la fiecare oferta: randul activ al listei; fara rand activ - sau cu date pe care
// softul nu le poate citi fara sa ghiceasca (mai multe randuri active, o valoare care nu e numar) - nu exista prag
export async function pragSaltTotal(prisma: Client): Promise<number | null> {
  const active = await prisma.optiuneLista.findMany({ where: { lista: "prag_salt_total", activ: true }, select: { valoare: true } });
  const valoare = active.length === 1 ? active[0]!.valoare : null;
  return valoare !== null && pragSaltValid(valoare) ? Number(valoare) : null;
}

// valorile active ale unei liste, in ordine (pentru ecrane)
export async function optiunileListei(prisma: Client, lista: string): Promise<{ valoare: string; ordine: number }[]> {
  const randuri = await prisma.optiuneLista.findMany({ where: { lista, activ: true }, orderBy: [{ ordine: "asc" }, { valoare: "asc" }], select: { valoare: true, ordine: true } });
  return randuri;
}
