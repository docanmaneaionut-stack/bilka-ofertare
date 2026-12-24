import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Prisma, type StatusLogistic, type TipDocument, type Utilizator } from "@prisma/client";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../../db/prisma.js";
import { env } from "../../env.js";
import { caleInDate } from "../../lib/fisiereDate.js";
import { idsCuTextul } from "../../lib/normalizare.js";
import { adresaLucrariiIntraInFisa, gasesteSauCreeazaClient, normalizeazaTelefon, numarComplet, schemaClientCuTelefon, scrieAdresaInFisa } from "../ofe/clienti.js";
import { ro } from "../ofe/documente/sablon.js";
import { EroareDocument, ETICHETA_ORICE_DOCUMENT, genereazaDocument, inainteDeSchimbareaLivrarii, starePdfuri } from "../ofe/documente/index.js";
import { amprentaPentruLista, peNecesarulVechi } from "../ofe/formularBilka/amprenta.js";
import { aceeasiLivrareBilka, descriereLivrareBilka, livrareBilkaPublic, schemaSchimbareLivrareBilka, valoriLivrareBilka } from "../ofe/livrareBilka.js";
import { retineMontatorul, schemaMontatorExecutie, textPersoana } from "../ofe/montatori.js";
import { ajustareRouter } from "./ajustarePret.js";
import { ajustarePublica, pretAjustat, selectAjustare } from "./pretAjustat.js";
import { urmatorulNumar } from "../ofe/numerotare.js";
import { avizeRouter, includeAviz, spreAviz } from "./avize.js";
import { fisaRouter } from "./fisaSoferului.js";
import { optiunileListei } from "../adm/optiuniListe.js";
import { etichetaFel, FELURI_INCASARE, metodaDinCerere } from "./plata.js";
import { includeRetur, retururiRouter, spreRetur } from "./retururi.js";
import { filtruVizibilitateComenzi, poateAloca, poateCreaComandaManuala, poateFaceFisaSoferului, poateGeneraAviz, poateModificaComision, poateModificaDetalii, poateSchimbaMetodaPlata, poateOperaLogistic, poateSchimbaStatusPalet, poateScrieBani, poateVedeaComanda, vedeDocumentulComenzii } from "./vizibilitate.js";

// Tabelul de comenzi (S19; FISA-COMENZI cap. 1, 3, 4b, 6; FISA-OFERTARE cap. 16):
// lista comuna cu numaratorile din cap, cautarea, filtrele, ordinea (invers cronologic
// dupa intrarea in tabel; comenzile inchise - Livrat, pana la S20 "Livrat si incasat" -
// la sfarsit, ascunse implicit), randul desfasurat (livrare si facturare, statusuri cu
// istoric, observatii cu istoric + notitele si atasamentele ofertei in citire),
// comenzile manuale (seria CM, contul alocat sau "neidentificata"), "Doc." din
// documentele existente ale ofertei. Incasarile si comisioanele (S20), retururile si
// paletii (S22, com/retururi.ts), avizul (S23, com/avize.ts) si fisa soferului (S23,
// com/fisaSoferului.ts) sunt aici; tabelul de facturare si detaliata se genereaza si din
// comanda (cap. 6), printr-o ruta a comenzii, fara sa se atinga modulul ofertei.

export const comenziRouter = Router();
// S22: retururile comenzii (modul separat, montat sub comanda); S23: avizele si fisa soferului
comenziRouter.use("/:id/retururi", retururiRouter);
comenziRouter.use("/:id/aviz", avizeRouter);
comenziRouter.use("/fisa-soferului", fisaRouter);
// S26b (M5): ajustarea pretului de vanzare
comenziRouter.use("/:id/ajustare-pret", ajustareRouter);

export const SERIE_MANUALA = "CM";

export const ETICHETA_STATUS_LOGISTIC: Record<StatusLogistic, string> = {
  COMANDAT: "Comandat",
  RECEPTIONAT: "Recepționat",
  RECEPTIONAT_PARTIAL: "Recepționat parțial",
  LIVRAT: "Livrat",
};

// tranzitiile logistice (cap. 3): Comandat -> Receptionat / Receptionat partial -> Livrat;
// partialul poate deveni Receptionat cand vine tot
const TRANZITII: Record<StatusLogistic, StatusLogistic[]> = {
  COMANDAT: ["RECEPTIONAT", "RECEPTIONAT_PARTIAL"],
  RECEPTIONAT_PARTIAL: ["RECEPTIONAT", "LIVRAT"],
  RECEPTIONAT: ["LIVRAT"],
  LIVRAT: [],
};

// documentele ofertei care se deschid din comanda (cap. 6): formularele Bilka, detaliata,
// tabelul de facturare, nota de retur (S22), avizul (S23); detaliata si tabelul de facturare
// se pot si genera din comanda (POST /:id/documente)
const DOCUMENTE_COMENZII: (TipDocument | "FORMULAR_BILKA" | "NOTA_RETUR" | "AVIZ")[] = ["FORMULAR_BILKA", "DETALIATA", "TABEL_FACTURARE", "NOTA_RETUR", "AVIZ"];
const DOCUMENTE_GENERABILE = ["DETALIATA", "TABEL_FACTURARE"] as const;
const schemaGenerareDocument = z.object({ tip: z.enum(DOCUMENTE_GENERABILE) });
// S23: linkul la locatie - doar adrese web http / https
const schemaLocatie = z.object({ url: z.string().trim().max(2000).regex(/^https?:\/\/\S+$/i, "adresa locației trebuie să înceapă cu http:// sau https://").nullable() });

export class EroareComanda extends Error {
  constructor(
    message: string,
    public status = 400,
    public motive?: string[],
  ) {
    super(message);
  }
}

const suma = z
  .string()
  .trim()
  .regex(/^-?\d+([.,]\d{1,2})?$/, "sumă cu cel mult două zecimale")
  .transform((s) => s.replace(",", "."));
const textOptional = z.string().trim().max(2000).nullish();
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dată în forma AAAA-LL-ZZ");

const schemaFiltre = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["COMANDAT", "RECEPTIONAT", "RECEPTIONAT_PARTIAL", "LIVRAT"]).optional(),
  // S20: statusul incasarii (derivat din incasarile confirmate)
  incasare: z.enum(["neincasat", "partial", "incasat"]).optional(),
  deLa: dataIso.optional(),
  panaLa: dataIso.optional(),
  agent: z.string().trim().max(400).optional(),
  firmaId: z.string().trim().optional(),
  // S28 (M11): comutatorul agentului "Doar ale mele" - comenzile alocate contului lui
  aleMele: z.enum(["da"]).optional(),
  inchise: z.enum(["da"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

// S31, oprirea 4 (M16): metoda de plata - text din lista de referinta "metoda_plata"; gol / null = fara metoda
const metodaOptionala = z.string().trim().max(100).nullish();

const schemaComandaManuala = z.object({
  firmaId: z.string().trim().min(1).optional(),
  // clientul: nume, telefon, localitate (cap. 4b); S26a (M6): telefonul ramane obligatoriu aici
  client: schemaClientCuTelefon.omit({ adresa: true }),
  // S28 (BUG-18): localitatea si adresa LUCRARII, tinute pe comanda (ca la oferta), amandoua optionale.
  // Localitatea lucrarii porneste de la localitatea clientului. Ce e scris efectiv ajunge si in fisa
  // clientului, cu jurnal (ca la oferta); S27b (BUG-17): un camp gol nu atinge fisa unui client existent,
  // adresa nu se completeaza niciodata din localitate, clientul nou fara adresa ramane cu ea necompletata
  localitateLucrarii: z.string().trim().max(200).nullish(),
  adresaLucrarii: z.string().trim().max(300).nullish(),
  rezumat: z.string().trim().min(1, "rezumatul comenzii lipsește").max(2000),
  totalLei: suma,
  totalCuTvaEur: suma.optional(),
  avansLei: suma.optional(),
  // S26b (M8): ambele rubrici la introducere, niciuna obligatorie - montatorul de executie (nume +
  // telefon) si recomandarea (persoana care a adus lucrarea; comisionul se scrie pe comanda)
  montator: schemaMontatorExecutie.nullish(),
  recomandare: z.object({ nume: z.string().trim().min(1).max(200), telefon: z.string().trim().max(50).nullish() }).nullish(),
  contAlocatId: z.string().trim().min(1).nullish(),
  indicatiiLivrare: textOptional,
  dataLivrarii: dataIso.nullish(),
  observatie: textOptional,
  // S31, oprirea 4 (M16): metoda de plata a comenzii, optionala (o valoare din lista de referinta)
  metodaPlata: metodaOptionala,
});

const schemaStatus = z.object({
  status: z.enum(["COMANDAT", "RECEPTIONAT", "RECEPTIONAT_PARTIAL", "LIVRAT"]),
  notaLipsuri: textOptional,
  mentiuni: textOptional,
});
const schemaLivrare = z.object({ indicatii: textOptional, dataLivrarii: dataIso.nullish() });
const schemaFacturare = z.object({ firma: textOptional, cui: z.string().trim().max(50).nullish(), adresa: textOptional });
const schemaContacte = z.object({ clientTelefon: z.string().trim().min(6).max(50).optional() });
// S26b (M8): montatorul de executie si recomandarea pe comanda, fiecare cu ruta si drepturile ei
const schemaMontatorComanda = z.object({ montator: schemaMontatorExecutie.nullable(), mentiuni: textOptional });
const schemaRecomandareComanda = z.object({ recomandare: z.object({ nume: z.string().trim().min(1, "numele e obligatoriu").max(200), telefon: z.string().trim().max(50).nullish() }).nullable(), mentiuni: textOptional });
const schemaNotaPalet = z.object({ text: z.string().trim().max(1000).nullable() });
const schemaPaletRecuperat = z.object({ recuperat: z.boolean() });
// S30 (BUG-23): corectarea comenzii manuale dupa creare - doar campurile de mai jos (numele si localitatea
// clientului tin de fisa clientului si nu se corecteaza de aici); orice alt camp = 400
const schemaCorectie = z
  .object({
    rezumat: z.string().trim().min(1, "rezumatul comenzii lipsește").max(2000).optional(),
    totalLei: suma.optional(),
    totalCuTvaEur: suma.optional(),
    localitateLucrarii: z.string().trim().max(200).nullish(),
    adresaLucrarii: z.string().trim().max(300).nullish(),
    mentiuni: textOptional,
  })
  .strict();
export const CAMPURI_CORECTIE = ["rezumat", "totalLei", "totalCuTvaEur", "localitateLucrarii", "adresaLucrarii"] as const;
const schemaFiltrePaleti = z.object({ recuperati: z.enum(["da", "nu", "toti"]).default("nu"), q: z.string().trim().max(100).optional() });
const schemaAlocare = z.object({ contAlocatId: z.string().trim().min(1).nullable(), mentiuni: textOptional });
const schemaObservatie = z.object({ text: z.string().trim().min(1, "observația e goală").max(4000) });
// S20
// S31, oprirea 4: metoda pe fiecare suma (M16) si felul incasarii (M17). „Ce reprezinta” ramane obligatoriu DOAR
// fara fel: cu fel si fara text, textul e numele felului (regula e in ruta, ca sa aiba mesajul ei)
const schemaIncasare = z.object({ sumaLei: suma, data: dataIso, ceReprezinta: z.string().trim().max(500).nullish(), fel: z.enum(FELURI_INCASARE).nullish(), metodaPlata: metodaOptionala });
const schemaConfirmare = z.object({ metodaPlata: metodaOptionala });
const schemaMetodaPlata = z.object({ metodaPlata: z.string().trim().max(100).nullable(), mentiuni: textOptional });
const schemaAnulare = z.object({ motiv: z.string().trim().min(1, "anularea cere un motiv").max(500) });
const schemaComision = z.object({ comisionLei: suma.nullable(), mentiuni: textOptional });
const schemaAchitat = z.object({ achitat: z.boolean() });

export type StatusIncasare = "NEINCASAT" | "PARTIAL" | "INCASAT";
export const ETICHETA_STATUS_INCASARE: Record<StatusIncasare, string> = { NEINCASAT: "neîncasat", PARTIAL: "încasat parțial", INCASAT: "încasat" };

// statusul incasarii si restul: din incasarile CONFIRMATE (cap. 2); propusele se arata separat
export function rezumatIncasari(c: { totalLei: Prisma.Decimal; incasari: { sumaLei: Prisma.Decimal; stare: string }[] }) {
  const confirmate = c.incasari.filter((i) => i.stare === "CONFIRMATA");
  const incasat = confirmate.reduce((s, i) => s.plus(i.sumaLei), new Prisma.Decimal(0));
  const propuse = c.incasari.filter((i) => i.stare === "PROPUSA").reduce((s, i) => s.plus(i.sumaLei), new Prisma.Decimal(0));
  const rest = c.totalLei.minus(incasat);
  const status: StatusIncasare = incasat.lte(0) ? "NEINCASAT" : rest.lte(0) ? "INCASAT" : "PARTIAL";
  return { status, eticheta: ETICHETA_STATUS_INCASARE[status], incasatLei: incasat.toFixed(2), restLei: rest.toFixed(2), propuseLei: propuse.toFixed(2), propuse: c.incasari.filter((i) => i.stare === "PROPUSA").length, confirmate: confirmate.length };
}

const dataLocala = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const dataDoar = (d: Date) => d.toISOString().slice(0, 10);
const idDin = (req: { params: Record<string, unknown> }) => String(req.params.id ?? "");
const text = (v: unknown): string | null => (v === null || v === undefined ? null : v instanceof Date ? dataDoar(v) : String(v));

type Tx = Prisma.TransactionClient | typeof prisma;

interface IntrareIstoricComanda {
  tip: string;
  camp?: string | null;
  inainte?: string | null;
  dupa?: string | null;
  mentiuni?: string | null;
}

export async function scrieIstoricComanda(tx: Tx, comandaId: string, u: Utilizator, intrari: IntrareIstoricComanda[]): Promise<void> {
  if (intrari.length === 0) return;
  await tx.comandaIstoric.createMany({
    data: intrari.map((i) => ({ comandaId, utilizatorId: u.id, numeUtilizatorLaMoment: u.nume, tip: i.tip, camp: i.camp ?? null, valoareInainte: i.inainte ?? null, valoareDupa: i.dupa ?? null, mentiuni: (i.mentiuni ?? "").trim() || null })),
  });
}

// ------------------------------------------------------------------ randul listei

export const includeRand = {
  firma: { select: { id: true, denumire: true } },
  responsabil: { select: { id: true, nume: true, rol: true } },
  contAlocat: { select: { id: true, nume: true, rol: true } },
  // S27 (M10): adresa lucrarii (a ofertei comandate); S28 (BUG-18): la comenzile manuale, cea scrisa pe comanda
  oferta: { select: { id: true, utilizatorId: true, localitate: true, adresaLucrarii: true, completareLa: { select: { serie: true, numar: true } }, motivCompletare: true } },
  incasari: { orderBy: [{ data: "asc" as const }, { moment: "asc" as const }] },
  // S22: retururile active, pe scurt (numarul, suma, "de regularizat")
  retururi: { where: { stare: "ACTIV" as const }, select: { id: true, numar: true, sumaCuTvaLei: true, deRegularizat: true }, orderBy: { numar: "asc" as const } },
  // S26b (M5): ajustarile pretului de vanzare, fara rezultatul motorului
  ajustariPret: { select: selectAjustare, orderBy: { versiune: "asc" as const } },
  // S30 (BUG-23): campurile comenzii manuale corectate dupa creare (asterisc rosu in rand)
  istoric: { where: { tip: "corectie" }, select: { camp: true } },
} satisfies Prisma.ComandaInclude;

export type ComandaCuRelatii = Prisma.ComandaGetPayload<{ include: typeof includeRand }>;

// S27 (M10) + S28 (BUG-18): localitatea si adresa de pe rand sunt ale COMENZII - ale ofertei comandate sau cele
// scrise pe comanda manuala -, NICIODATA cele din fisa clientului (care pot fi ale altei lucrari). Fara adresa
// apare doar localitatea; comanda manuala fara localitate proprie (cele dinainte de S28) arata localitatea
// scrisa atunci la client, ca pana acum. Adresa egala cu localitatea nu se repeta.
export function localitateaComenzii(c: { tip: string; clientLocalitate: string | null; localitateLucrarii: string | null }): string | null {
  return (c.tip === "MANUALA" ? c.localitateLucrarii?.trim() || null : null) ?? c.clientLocalitate;
}
function adresaComenzii(c: ComandaCuRelatii): string | null {
  const adresa = (c.oferta ? c.oferta.adresaLucrarii : c.adresaLucrarii)?.trim();
  if (!adresa || adresa === "-" || adresa === (localitateaComenzii(c) ?? "").trim()) return null;
  return adresa;
}

export function spreRand(c: ComandaCuRelatii) {
  const manuala = c.tip === "MANUALA";
  const incasare = rezumatIncasari(c);
  return {
    id: c.id,
    numarComplet: numarComplet(c.serie, c.numar),
    tip: c.tip,
    manuala,
    data: dataDoar(c.data),
    intratLa: c.createdAt,
    firma: c.firma,
    responsabil: c.responsabil,
    // "trimisa de ..." la comenzile din oferta; "adaugat de ... pentru: ..." / "neidentificata" la manuale
    contAlocat: c.contAlocat,
    neidentificata: manuala && !c.contAlocatId,
    ofertaId: c.ofertaId,
    completareLa: c.oferta?.completareLa ? { numarComplet: numarComplet(c.oferta.completareLa.serie, c.oferta.completareLa.numar), motiv: c.oferta.motivCompletare } : null,
    client: { nume: c.clientNume, telefon: c.clientTelefon, localitate: localitateaComenzii(c), adresa: adresaComenzii(c) },
    rezumat: c.rezumat,
    // S26b (M8): coloana Montator = montatorul de executie; recomandarea (persoana cu comisionul) separat
    montator: c.montatorExecutieNume ? { nume: c.montatorExecutieNume, telefon: c.montatorExecutieTelefon } : null,
    recomandare: c.montatorNume ? { nume: c.montatorNume, telefon: c.montatorTelefon } : null,
    // S26b (M5): pretul ajustat dupa "Comandat" (asterisc rosu, "Vezi istoric"); null = pretul de la "Comandat"
    pretAjustat: pretAjustat(c.ajustariPret),
    totalLei: c.totalLei.toFixed(2),
    totalCuTvaEur: c.totalCuTvaEur.toFixed(2),
    avansLei: c.avansLei.toFixed(2),
    restLei: c.restLei.toFixed(2),
    statusLogistic: c.statusLogistic,
    statusLogisticEticheta: ETICHETA_STATUS_LOGISTIC[c.statusLogistic],
    statusLogisticLa: c.statusLogisticLa,
    notaLipsuri: c.notaLipsuri,
    livratLa: c.livratLa,
    livrare: { indicatii: c.indicatiiLivrare, nume: c.indicatiiLivrareNume, la: c.indicatiiLivrareLa, data: c.dataLivrarii ? dataDoar(c.dataLivrarii) : null },
    facturare: c.facturareFirma || c.facturareCui || c.facturareAdresa ? { firma: c.facturareFirma, cui: c.facturareCui, adresa: c.facturareAdresa } : null,
    // S20: statusul incasarii din incasarile confirmate; comisionul montatorului / recomandarii
    incasare,
    comision: c.comisionLei !== null ? { lei: c.comisionLei.toFixed(2), achitat: c.comisionAchitat, achitatLa: c.comisionAchitatLa, achitatDe: c.comisionAchitatDeNume } : null,
    // "inchisa" = Livrat si incasat (cap. 1): la sfarsitul listei, ascunsa implicit
    inchisa: c.statusLogistic === "LIVRAT" && incasare.status === "INCASAT",
    // S22: nota si statusul paletului (cap. 8); retururile active pe scurt (cap. 5)
    palet: c.notaPalet === null ? null : { nota: c.notaPalet, notatDe: c.notaPaletNume, notatLa: c.notaPaletLa, recuperat: c.paletRecuperat, recuperatLa: c.paletRecuperatLa, recuperatDe: c.paletRecuperatDeNume },
    retururi: c.retururi.map((x) => ({ id: x.id, numar: x.numar, sumaCuTvaLei: x.sumaCuTvaLei.toFixed(2), deRegularizat: x.deRegularizat })),
    // S23: linkul la locatia lucrarii (cap. 4c)
    locatieUrl: c.locatieUrl,
    // S30 (BUG-23): ce s-a corectat dupa creare la comanda manuala (valoarea initiala si schimbarile sunt in istoric)
    corectat: CAMPURI_CORECTIE.filter((camp) => c.istoric.some((i) => i.camp === camp)),
    // S26a (M7): livrarea de la Bilka - textul apare doar la "direct in santier"; null = fara alegere
    livrareBilka: livrareBilkaPublic(c),
    // S31, oprirea 4 (M16): cum plateste clientul ce a ramas de platit; null = fara metoda
    metodaPlata: c.metodaPlata,
  };
}

const spreIncasare = (i: ComandaCuRelatii["incasari"][number]) => ({
  id: i.id,
  sumaLei: i.sumaLei.toFixed(2),
  data: dataDoar(i.data),
  ceReprezinta: i.ceReprezinta,
  stare: i.stare,
  notatDe: i.numeNotatLaMoment,
  moment: i.moment,
  confirmatLa: i.confirmatLa,
  confirmatDe: i.confirmatDeNume,
  anulatLa: i.anulatLa,
  anulatDe: i.anulatDeNume,
  motivAnulare: i.motivAnulare,
  // S31, oprirea 4: metoda sumei (M16) si felul ei (M17); null la incasarile de pana atunci
  metodaPlata: i.metodaPlata,
  fel: i.fel,
  felEticheta: etichetaFel(i.fel),
});

const refuzMetoda = (mesaj: string) => new EroareComanda(mesaj, 400);
// ce se scrie in istoric despre o incasare: suma · data · ce reprezinta · felul (cand nu e chiar textul) · metoda
const textIncasare = (i: { sumaLei: Prisma.Decimal; ceReprezinta: string; fel: string | null; metodaPlata: string | null }, data?: string) =>
  [`${i.sumaLei.toFixed(2)} lei`, data, i.ceReprezinta, etichetaFel(i.fel) !== i.ceReprezinta ? etichetaFel(i.fel) : null, i.metodaPlata].filter(Boolean).join(" · ");

// ------------------------------------------------------------------ lista

comenziRouter.get("/", async (req, res) => {
  const u = req.utilizator!;
  const vizibilitate = await filtruVizibilitateComenzi(u);
  if (!vizibilitate) {
    res.status(403).json({ eroare: "Contul nu are acces la comenzi" });
    return;
  }
  const f = schemaFiltre.parse(req.query);
  const conditii: Prisma.ComandaWhereInput[] = [vizibilitate];
  const panaLa = f.panaLa ?? dataLocala(new Date());
  const deLa = f.deLa ?? dataDoar(new Date(new Date(`${panaLa}T00:00:00Z`).getTime() - 90 * 24 * 3600 * 1000));
  conditii.push({ data: { gte: new Date(`${deLa}T00:00:00Z`), lte: new Date(`${panaLa}T00:00:00Z`) } });
  if (f.q) {
    const q = f.q;
    const cifre = normalizeazaTelefon(q);
    const numar = /^([A-Za-z]{2,3})-?(\d+)$/.exec(q);
    conditii.push({
      OR: [
        // S25 BUG-10: clientul, localitatea si montatorul fara diacritice
        // S28 (BUG-18): si localitatea si adresa lucrarii scrise pe comanda manuala
        { id: { in: await idsCuTextul("comanda", ["clientNume", "clientLocalitate", "montatorNume", "montatorExecutieNume", "localitateLucrarii", "adresaLucrarii"], q) } },
        // S27 (M10): si dupa adresa lucrarii a ofertei comandate (niciodata dupa cea din fisa clientului)
        { ofertaId: { in: await idsCuTextul("oferta", ["adresaLucrarii"], q) } },
        ...(cifre.length >= 4 ? [{ clientTelefon: { contains: cifre } }, { montatorTelefon: { contains: cifre } }, { montatorExecutieTelefon: { contains: cifre } }] : []),
        ...(numar ? [{ serie: { equals: numar[1].toUpperCase() }, numar: Number(numar[2]) }] : []),
      ],
    });
  }
  // agentul (Administrator, Admin general): contul alocat; "neidentificate" = fara cont
  if (f.agent && (u.rol === "ADMINISTRATOR" || u.rol === "ADMIN_GENERAL")) {
    if (f.agent === "neidentificate") conditii.push({ contAlocatId: null, tip: "MANUALA" });
    else conditii.push({ contAlocatId: { in: f.agent.split(",").map((s) => s.trim()).filter(Boolean) } });
  }
  // S28 (M11): filtrul Firma si la agent (vede toate firmele); "Doar ale mele" = comenzile alocate contului lui
  if (f.firmaId && (u.rol === "ADMIN_GENERAL" || u.rol === "ADMINISTRATOR" || u.rol === "AGENT" || u.rol === "CONTABILITATE" || u.rol === "GESTIUNE")) conditii.push({ firmaId: f.firmaId });
  const doarAleMele = f.aleMele === "da" && u.rol === "AGENT";
  if (doarAleMele) conditii.push({ contAlocatId: u.id });

  // toate comenzile vizibile din perioada; statusul incasarii e derivat, deci filtrele pe
  // status / incasare si numaratorile se fac aici, nu in SQL
  const [toate, paletiNerecuperati] = await Promise.all([
    prisma.comanda.findMany({ where: { AND: conditii }, include: includeRand }).then((l) => l.map((c) => ({ c, r: spreRand(c) }))),
    // S22: paletii nerecuperati - peste toate comenzile vizibile, indiferent de perioada (cap. 8)
    // (S28, M11: cu "Doar ale mele", doar paletii comenzilor agentului - numaratorile urmeaza ce e afisat)
    prisma.comanda.count({ where: { AND: [vizibilitate, ...(doarAleMele ? [{ contAlocatId: u.id }] : []), { notaPalet: { not: null }, paletRecuperat: false }] } }),
  ]);
  const numar = (s: StatusLogistic) => toate.filter((x) => x.c.statusLogistic === s).length;
  let filtrate = toate;
  if (f.status) filtrate = filtrate.filter((x) => x.c.statusLogistic === f.status);
  const statusIncasareCerut = f.incasare ? ({ neincasat: "NEINCASAT", partial: "PARTIAL", incasat: "INCASAT" } as const)[f.incasare] : undefined;
  if (statusIncasareCerut) filtrate = filtrate.filter((x) => x.r.incasare.status === statusIncasareCerut);

  // ordinea (cap. 1): invers cronologic dupa intrarea in tabel; comenzile inchise (Livrat si
  // incasat) la sfarsit, in aceeasi ordine, ascunse implicit ("Arata si comenzile inchise")
  const dupaIntrare = (a: { c: ComandaCuRelatii }, b: { c: ComandaCuRelatii }) => b.c.createdAt.getTime() - a.c.createdAt.getTime();
  const deschise = filtrate.filter((x) => !x.r.inchisa).sort(dupaIntrare);
  const inchise = f.inchise === "da" || f.status === "LIVRAT" || f.incasare === "incasat" ? filtrate.filter((x) => x.r.inchisa).sort(dupaIntrare) : [];
  const ordonate = [...deschise, ...inchise];
  const pagina = ordonate.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);

  res.json({
    comenzi: pagina.map((x) => x.r),
    total: ordonate.length,
    page: f.page,
    pageSize: f.pageSize,
    numaratori: {
      active: numar("COMANDAT") + numar("RECEPTIONAT") + numar("RECEPTIONAT_PARTIAL"),
      deReceptionat: numar("COMANDAT") + numar("RECEPTIONAT_PARTIAL"),
      livrate: numar("LIVRAT"),
      // S20: "neincasate complet" = statusul incasarii diferit de "incasat"; comisioane > 0 neachitate
      neincasate: toate.filter((x) => x.r.incasare.status !== "INCASAT").length,
      comisioaneNeachitate: toate.filter((x) => x.c.comisionLei !== null && x.c.comisionLei.gt(0) && !x.c.comisionAchitat).length,
      neidentificate: toate.filter((x) => x.r.neidentificata).length,
      paletiNerecuperati,
    },
    perioada: { deLa, panaLa },
  });
});

// ------------------------------------------------------------------ listele ecranului

// firmele pentru filtrul "Firma" si pentru comanda manuala: cele pe care contul le vede
comenziRouter.get("/firme", async (req, res) => {
  const u = req.utilizator!;
  const vizibilitate = await filtruVizibilitateComenzi(u);
  if (!vizibilitate) {
    res.status(403).json({ eroare: "Contul nu are acces la comenzi" });
    return;
  }
  // S28 (M11): agentul vede comenzile tuturor firmelor, deci filtrul lui le are pe toate; colaboratorul doar pe a lui
  const where = u.rol === "COLABORATOR" ? { id: u.firmaId ?? "" } : "firmaId" in vizibilitate && vizibilitate.firmaId && typeof vizibilitate.firmaId === "object" && "in" in vizibilitate.firmaId ? { id: { in: vizibilitate.firmaId.in as string[] } } : {};
  const firme = await prisma.firma.findMany({ where: { ...where, activ: true }, select: { id: true, denumire: true }, orderBy: { denumire: "asc" } });
  res.json({ firme });
});

// conturile pentru filtrul "Agent" si pentru contul alocat al comenzii manuale: conturile
// care fac oferte din firmele vazute (Administrator, Agent, Colaborator)
comenziRouter.get("/conturi", async (req, res) => {
  const u = req.utilizator!;
  const vizibilitate = await filtruVizibilitateComenzi(u);
  if (!vizibilitate || u.rol === "COLABORATOR") {
    res.status(403).json({ eroare: "Contul nu are acces la lista de conturi" });
    return;
  }
  const firme = u.rol === "AGENT" ? [u.firmaId ?? ""] : "firmaId" in vizibilitate && vizibilitate.firmaId && typeof vizibilitate.firmaId === "object" && "in" in vizibilitate.firmaId ? (vizibilitate.firmaId.in as string[]) : null;
  const conturi = await prisma.utilizator.findMany({
    where: { activ: true, rol: { in: ["ADMINISTRATOR", "AGENT", "COLABORATOR"] }, ...(firme ? { firmaId: { in: firme } } : {}) },
    select: { id: true, nume: true, rol: true, firmaId: true },
    orderBy: [{ firmaId: "asc" }, { nume: "asc" }],
  });
  res.json({ conturi });
});

// ------------------------------------------------------------------ o comanda

export async function comandaVizibila(u: Utilizator, id: string) {
  const c = await prisma.comanda.findUnique({ where: { id }, include: includeRand });
  return c && (await poateVedeaComanda(u, c)) ? c : null;
}

// "inchisa" = Livrat si incasat integral (cap. 1)
const comandaInchisa = (c: ComandaCuRelatii): boolean => c.statusLogistic === "LIVRAT" && rezumatIncasari(c).status === "INCASAT";

function drepturi(u: Utilizator, c: ComandaCuRelatii) {
  return {
    logistic: poateOperaLogistic(u),
    detalii: poateModificaDetalii(u, c),
    livrare: poateOperaLogistic(u) || (u.rol === "AGENT" && c.contAlocatId === u.id),
    alocare: poateAloca(u) && c.tip === "MANUALA",
    // S20: banii - doar Administratorul firmei; comisionul ca suma - contul ofertei si Administratorul lui
    bani: poateScrieBani(u, c),
    comision: poateModificaComision(u, c),
    // S31, oprirea 4 (M16): metoda de plata a comenzii - agentul ei si Administratorul firmei
    metodaPlata: poateSchimbaMetodaPlata(u, c),
    // S22: returul - orice cont care vede comanda, doar la comenzile din oferta; anularea si
    // regularizarea - Administratorul firmei; nota de palet - Gestiune / Administratori;
    // statusul paletului - orice Administrator si Admin general
    retur: c.tip === "DIN_OFERTA",
    anuleazaRetur: poateScrieBani(u, c),
    notaPalet: poateOperaLogistic(u),
    // S26a (M7): alegerea livrarii de la Bilka pe comanda - Administrator, Gestiune, Admin general
    livrareBilka: poateOperaLogistic(u),
    statusPalet: poateSchimbaStatusPalet(u),
    // S23: avizul si generarea detaliatei / tabelului de facturare din comanda - orice cont care vede
    // comanda, in afara colaboratorului, doar la comenzile din oferta; fisa soferului - Gestiune /
    // Administratori / Admin general; linkul la locatie - cine modifica detaliile
    aviz: poateGeneraAviz(u) && c.tip === "DIN_OFERTA",
    documente: poateGeneraAviz(u) && c.tip === "DIN_OFERTA",
    fisaSoferului: poateFaceFisaSoferului(u),
    locatie: poateModificaDetalii(u, c),
    // S26b: pretul de vanzare - doar Administratorul firmei comenzii, la comenzile din oferta (M5);
    // montatorul de executie - cine modifica detaliile (contul comenzii, Administratorii, Gestiunea);
    // recomandarea - contul ofertei si Administratorul lui (M8)
    ajustarePret: poateScrieBani(u, c) && c.tip === "DIN_OFERTA",
    montator: poateModificaDetalii(u, c),
    recomandare: poateModificaComision(u, c),
    // S30 (BUG-23): corectarea comenzii manuale - cine introduce comenzi manuale, cat nu e livrata si incasata integral
    corectie: poateCreaComandaManuala(u) && c.tip === "MANUALA" && !comandaInchisa(c),
  };
}

// S22 - evidenta paletilor (cap. 8): comenzile vizibile cu nota de palet, fara perioada;
// implicit nerecuperatii, cei mai vechi sus (dupa data notei); cu "recuperati=da" cei recuperati
comenziRouter.get("/paleti", async (req, res) => {
  const u = req.utilizator!;
  const vizibilitate = await filtruVizibilitateComenzi(u);
  if (!vizibilitate) {
    res.status(403).json({ eroare: "Contul nu are acces la comenzi" });
    return;
  }
  const f = schemaFiltrePaleti.parse(req.query);
  const conditii: Prisma.ComandaWhereInput[] = [vizibilitate, { notaPalet: { not: null } }];
  if (f.recuperati !== "toti") conditii.push({ paletRecuperat: f.recuperati === "da" });
  if (f.q) conditii.push({ id: { in: await idsCuTextul("comanda", ["clientNume", "clientLocalitate", "localitateLucrarii"], f.q) } });
  const comenzi = await prisma.comanda.findMany({ where: { AND: conditii }, include: includeRand, orderBy: [{ paletRecuperat: "asc" }, { notaPaletLa: "asc" }] });
  const nerecuperati = await prisma.comanda.count({ where: { AND: [vizibilitate, { notaPalet: { not: null }, paletRecuperat: false }] } });
  res.json({ paleti: comenzi.map(spreRand), nerecuperati, poateSchimbaStatus: poateSchimbaStatusPalet(u) });
});

comenziRouter.get("/:id", async (req, res) => {
  const u = req.utilizator!;
  const c = await comandaVizibila(u, idDin(req));
  if (!c) {
    res.status(404).json({ eroare: "Comanda nu există sau nu e vizibilă" });
    return;
  }
  const [istoric, observatii, atasamente, documente, notiteOferta, atasamenteOferta, retururi, avize] = await Promise.all([
    prisma.comandaIstoric.findMany({ where: { comandaId: c.id }, orderBy: { moment: "desc" } }),
    prisma.comandaObservatie.findMany({ where: { comandaId: c.id }, orderBy: { moment: "desc" } }),
    prisma.comandaAtasament.findMany({ where: { comandaId: c.id }, orderBy: { moment: "desc" }, include: { incarcatDe: { select: { nume: true } } } }),
    c.ofertaId ? prisma.ofertaDocument.findMany({ where: { ofertaId: c.ofertaId, tip: { in: DOCUMENTE_COMENZII as TipDocument[] } }, orderBy: [{ generatLa: "desc" }], include: { generatDe: { select: { nume: true } } } }) : Promise.resolve([]),
    c.ofertaId ? prisma.ofertaNotita.findMany({ where: { ofertaId: c.ofertaId }, orderBy: { moment: "desc" } }) : Promise.resolve([]),
    c.ofertaId ? prisma.ofertaAtasament.findMany({ where: { ofertaId: c.ofertaId }, orderBy: { moment: "desc" }, include: { incarcatDe: { select: { nume: true } } } }) : Promise.resolve([]),
    prisma.comandaRetur.findMany({ where: { comandaId: c.id }, include: includeRetur, orderBy: { numar: "asc" } }),
    prisma.comandaAviz.findMany({ where: { comandaId: c.id }, include: includeAviz, orderBy: { numar: "asc" } }),
  ]);
  const formulare = documente.filter((d) => d.tip === "FORMULAR_BILKA");
  // S30 (BUG-28): amprenta necesarului de acum (produsele comenzii sunt cele inghetate la „Comandat”)
  const amprenta = await amprentaPentruLista(c.ofertaId, documente);
  // S31, oprirea 3 (BUG-32, M21 c): PDF-urile generate pe alta oferta decat cea de acum
  const pdfuri = await starePdfuri(c.ofertaId, documente);
  res.json({
    comanda: {
      ...spreRand(c),
      drepturi: drepturi(u, c),
      // S31, oprirea 4 (M16): metodele de plata din care se alege (valorile active ale listei de referinta)
      metodePlata: (await optiunileListei(prisma, "metoda_plata")).map((o) => o.valoare),
      incasari: c.incasari.map(spreIncasare),
      // S22: retururile complete (cu linii), active si anulate; S23: avizele (unul per livrare)
      retururi: retururi.map(spreRetur),
      avize: avize.map(spreAviz),
      ajustariPret: c.ajustariPret.map(ajustarePublica),
      istoric: istoric.map((i) => ({ id: i.id, moment: i.moment, numeUtilizatorLaMoment: i.numeUtilizatorLaMoment, tip: i.tip, camp: i.camp, valoareInainte: i.valoareInainte, valoareDupa: i.valoareDupa, mentiuni: i.mentiuni })),
      observatii: observatii.map((o) => ({ id: o.id, moment: o.moment, numeUtilizatorLaMoment: o.numeUtilizatorLaMoment, text: o.text })),
      atasamente: atasamente.map((a) => ({ id: a.id, nume: a.nume, tipMime: a.tipMime, marime: a.marime, moment: a.moment, incarcatDe: a.incarcatDe?.nume ?? null })),
      // documentele ofertei (cap. 6) - doar cele pe care rolul le poate vedea
      documente: documente
        .filter((d) => vedeDocumentulComenzii(u, d.tip))
        .map((d) => ({ id: d.id, tip: d.tip, eticheta: ETICHETA_ORICE_DOCUMENT[d.tip], versiune: d.versiune, nume: d.nume, marime: d.marime, generatLa: d.generatLa, generatDe: d.generatDe?.nume ?? null, transmisLa: d.transmisLa, canal: d.canal, formularNr: d.formularNr, inainteDeSchimbareaLivrarii: inainteDeSchimbareaLivrarii(d, c.livrareBilkaLa), peNecesarulVechi: peNecesarulVechi(d, amprenta), ...(pdfuri.get(d.id) ?? { peOfertaVeche: false, totalPeDocument: null, totalAcum: null }) })),
      // "formular Bilka: N formulare, trimise la ..." (cap. 16): din documentele marcate ca transmise
      formulareBilka: { generate: formulare.length, transmise: formulare.filter((d) => d.transmisLa).length, ultimaTrimitere: formulare.map((d) => d.transmisLa).filter((d): d is Date => d !== null).sort((a, b) => b.getTime() - a.getTime())[0] ?? null },
      // notitele si atasamentele ofertei raman accesibile din comanda (cap. 14), in citire
      notiteOferta: notiteOferta.map((n) => ({ id: n.id, moment: n.moment, numeUtilizatorLaMoment: n.numeUtilizatorLaMoment, text: n.text })),
      atasamenteOferta: atasamenteOferta.map((a) => ({ id: a.id, nume: a.nume, tipMime: a.tipMime, marime: a.marime, moment: a.moment, incarcatDe: a.incarcatDe?.nume ?? null })),
    },
  });
});

// ------------------------------------------------------------------ comanda manuala (cap. 4b)

export async function creeazaComandaManuala(date: z.infer<typeof schemaComandaManuala>, u: Utilizator) {
  if (!poateCreaComandaManuala(u)) throw new EroareComanda("Comenzile manuale le adaugă Administratorii și Gestiunea", 403);
  // firma: a Administratorului; Admin general si Gestiunea o aleg (Gestiunea dintre firmele ei)
  let firmaId = u.rol === "ADMINISTRATOR" ? u.firmaId : date.firmaId;
  if (u.rol === "GESTIUNE") {
    const vizibil = await filtruVizibilitateComenzi(u);
    const firme = vizibil && "firmaId" in vizibil && vizibil.firmaId && typeof vizibil.firmaId === "object" && "in" in vizibil.firmaId ? (vizibil.firmaId.in as string[]) : null;
    if (!date.firmaId && firme?.length === 1) firmaId = firme[0];
    if (!firmaId) throw new EroareComanda("Alege firma comenzii", 400);
    if (firme && !firme.includes(firmaId)) throw new EroareComanda("Contul nu are acces la firma aleasă", 403);
  }
  if (!firmaId) throw new EroareComanda("Alege firma comenzii", 400);
  const firma = await prisma.firma.findUnique({ where: { id: firmaId }, select: { id: true } });
  if (!firma) throw new EroareComanda("Firma nu există", 404);
  let contAlocat: { id: string; nume: string } | null = null;
  if (date.contAlocatId) {
    contAlocat = await prisma.utilizator.findUnique({ where: { id: date.contAlocatId }, select: { id: true, nume: true } });
    if (!contAlocat) throw new EroareComanda("Contul alocat nu există", 404);
  }
  const total = new Prisma.Decimal(date.totalLei);
  const avans = new Prisma.Decimal(date.avansLei ?? "0");
  // S31, oprirea 4 (M16): metoda de plata, optionala; o valoare din afara listei e refuzata inainte de orice scriere
  const metodaPlata = await metodaDinCerere(date.metodaPlata, refuzMetoda);
  const acum = new Date();
  return prisma.$transaction(async (tx) => {
    // S28 (BUG-18): adresa lucrarii scrisa efectiv ajunge si in fisa clientului (ca la oferta), cu jurnal;
    // lasata goala nu atinge fisa (BUG-17). Localitatea din fisa ramane cea scrisa la client.
    // S30 (BUG-22): doar cand localitatea lucrarii e aceeasi cu a clientului sau nu e scrisa; localitatea
    // clientului = cea scrisa acum, altfel cea din fisa lui (clientul se recunoaste dupa telefon, ca mai jos)
    const adresaLucrarii = date.adresaLucrarii?.trim() || null;
    const existent = adresaLucrarii ? await tx.client.findFirst({ where: { telefonNormalizat: normalizeazaTelefon(date.client.telefon), telefonDublat: false }, select: { localitate: true } }) : null;
    const inFisa = adresaLucrarii && adresaLucrariiIntraInFisa(date.localitateLucrarii, date.client.localitate?.trim() || existent?.localitate) ? adresaLucrarii : null;
    const { client } = await gasesteSauCreeazaClient(tx, { ...date.client, adresa: inFisa }, u);
    const numar = await urmatorulNumar(tx, SERIE_MANUALA);
    const c = await tx.comanda.create({
      data: {
        firmaId: firma.id,
        responsabilId: u.id,
        serie: SERIE_MANUALA,
        numar,
        data: new Date(`${dataLocala(acum)}T00:00:00Z`),
        tip: "MANUALA",
        contAlocatId: contAlocat?.id ?? null,
        clientId: client.id,
        clientNume: date.client.nume,
        clientTelefon: date.client.telefon,
        clientLocalitate: date.client.localitate ?? null,
        // S28 (BUG-18): perechea lucrarii, pe comanda; localitatea lucrarii porneste de la a clientului
        localitateLucrarii: date.localitateLucrarii?.trim() || date.client.localitate?.trim() || null,
        adresaLucrarii,
        montatorNume: date.recomandare?.nume ?? null,
        montatorTelefon: date.recomandare?.telefon?.trim() || null,
        montatorExecutieNume: date.montator?.nume ?? null,
        montatorExecutieTelefon: date.montator?.telefon ?? null,
        rezumat: date.rezumat,
        totalLei: total,
        totalCuTvaEur: new Prisma.Decimal(date.totalCuTvaEur ?? "0"),
        avansLei: avans,
        restLei: total.minus(avans),
        statusLogisticLa: acum,
        indicatiiLivrare: date.indicatiiLivrare?.trim() || null,
        indicatiiLivrareNume: date.indicatiiLivrare?.trim() ? u.nume : null,
        indicatiiLivrareLa: date.indicatiiLivrare?.trim() ? acum : null,
        dataLivrarii: date.dataLivrarii ? new Date(`${date.dataLivrarii}T00:00:00Z`) : null,
        metodaPlata,
      },
      include: includeRand,
    });
    await scrieIstoricComanda(tx, c.id, u, [
      { tip: "creare", camp: "tip", dupa: "manuală" },
      { tip: "status", camp: "statusLogistic", inainte: null, dupa: ETICHETA_STATUS_LOGISTIC.COMANDAT },
      { tip: "alocare", camp: "contAlocat", inainte: null, dupa: contAlocat?.nume ?? "neidentificată" },
      ...(metodaPlata ? [{ tip: "plata", camp: "metodaPlata", inainte: null, dupa: metodaPlata }] : []),
    ]);
    if (date.observatie?.trim()) await tx.comandaObservatie.create({ data: { comandaId: c.id, utilizatorId: u.id, numeUtilizatorLaMoment: u.nume, text: date.observatie.trim() } });
    // S27 (BUG-16): montatorul scris la introducere intra in lista contului alocat (daca exista)
    await retineMontatorul(tx, contAlocat?.id, date.montator, u);
    return c;
  });
}

comenziRouter.post("/", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaComandaManuala.parse(req.body);
  try {
    const c = await creeazaComandaManuala(date, u);
    res.status(201).json({ comanda: spreRand(c) });
  } catch (e) {
    if (e instanceof EroareComanda) {
      res.status(e.status).json({ eroare: e.message, motive: e.motive });
      return;
    }
    throw e;
  }
});

// ------------------------------------------------------------------ corectarea comenzii manuale (S30, BUG-23)

// Rezumatul, totalul (lei si euro), localitatea si adresa lucrarii se pot corecta dupa creare, cu istoric
// (tip "corectie": valoarea dinainte, cea noua, cine, cand), de catre cei care introduc comenzi manuale, cat
// comanda nu e livrata si incasata integral. Totalul nu coboara sub ce s-a incasat; restul se recalculeaza.
// Pretul de vanzare din tabelul de vanzari NU se schimba odata cu totalul (raspunsul o spune). Adresa corectata
// urmeaza regula BUG-22 fata de fisa clientului.
export async function corecteazaComandaManuala(c: ComandaCuRelatii, date: z.infer<typeof schemaCorectie>, u: Utilizator): Promise<{ comanda: ComandaCuRelatii; avertizare: string | null }> {
  if (c.tip !== "MANUALA") throw new EroareComanda("Doar comenzile manuale se corectează de aici; comanda din ofertă își ia datele din ofertă", 409);
  if (comandaInchisa(c)) throw new EroareComanda("Comanda e livrată și încasată integral — nu se mai corectează", 409);
  if (!CAMPURI_CORECTIE.some((camp) => date[camp] !== undefined)) throw new EroareComanda("Nimic de corectat: trimite rezumatul, totalul, localitatea sau adresa lucrării", 400);

  const data: Prisma.ComandaUpdateInput = {};
  const intrari: IntrareIstoricComanda[] = [];
  const noteaza = (camp: (typeof CAMPURI_CORECTIE)[number], inainte: string | null, dupa: string | null) => intrari.push({ tip: "corectie", camp, inainte, dupa, mentiuni: date.mentiuni });

  if (date.rezumat !== undefined && date.rezumat !== c.rezumat) {
    data.rezumat = date.rezumat;
    noteaza("rezumat", c.rezumat, date.rezumat);
  }
  const incasat = new Prisma.Decimal(rezumatIncasari(c).incasatLei);
  let totalSchimbat = false;
  if (date.totalLei !== undefined) {
    const total = new Prisma.Decimal(date.totalLei);
    if (total.lt(0)) throw new EroareComanda("Totalul nu poate fi negativ", 400);
    if (!total.eq(c.totalLei)) {
      if (total.lt(incasat)) throw new EroareComanda(`Totalul nu poate coborî sub ce s-a încasat deja (${ro(incasat.toFixed(2))} lei)`, 409);
      data.totalLei = total;
      data.restLei = total.minus(incasat);
      totalSchimbat = true;
      noteaza("totalLei", c.totalLei.toFixed(2), total.toFixed(2));
    }
  }
  if (date.totalCuTvaEur !== undefined) {
    const eur = new Prisma.Decimal(date.totalCuTvaEur);
    if (eur.lt(0)) throw new EroareComanda("Totalul în euro nu poate fi negativ", 400);
    if (!eur.eq(c.totalCuTvaEur)) {
      data.totalCuTvaEur = eur;
      noteaza("totalCuTvaEur", c.totalCuTvaEur.toFixed(2), eur.toFixed(2));
    }
  }
  let localitate = c.localitateLucrarii;
  if (date.localitateLucrarii !== undefined) {
    const noua = date.localitateLucrarii?.trim() || null;
    if (noua !== (c.localitateLucrarii ?? null)) {
      data.localitateLucrarii = noua;
      localitate = noua;
      noteaza("localitateLucrarii", c.localitateLucrarii, noua);
    }
  }
  let adresaNoua: string | null | undefined;
  if (date.adresaLucrarii !== undefined) {
    const noua = date.adresaLucrarii?.trim() || null;
    if (noua !== (c.adresaLucrarii ?? null)) {
      data.adresaLucrarii = noua;
      adresaNoua = noua;
      noteaza("adresaLucrarii", c.adresaLucrarii, noua);
    }
  }
  const avertizare = totalSchimbat && c.vanzarePretLei !== null ? `Prețul de vânzare din tabelul de vânzări (${ro(c.vanzarePretLei.toFixed(2))} lei) a rămas neschimbat — se corectează separat, din Vânzări.` : null;
  if (intrari.length === 0) return { comanda: c, avertizare: null };

  const comanda = await prisma.$transaction(async (tx) => {
    await tx.comanda.update({ where: { id: c.id }, data });
    await scrieIstoricComanda(tx, c.id, u, intrari);
    // BUG-22: adresa scrisa efectiv ajunge in fisa clientului doar cand lucrarea e in localitatea lui (sau fara localitate)
    if (adresaNoua && c.clientId) {
      const client = await tx.client.findUnique({ where: { id: c.clientId }, select: { localitate: true } });
      if (client && adresaLucrariiIntraInFisa(localitate, client.localitate)) await scrieAdresaInFisa(tx, c.clientId, adresaNoua, u);
    }
    return tx.comanda.findUniqueOrThrow({ where: { id: c.id }, include: includeRand });
  });
  return { comanda, avertizare };
}

comenziRouter.put("/:id/corectie", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaCorectie.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, () => poateCreaComandaManuala(u), "Comanda manuală o corectează cei care introduc comenzi manuale: Administratorii și Gestiunea");
    const r = await corecteazaComandaManuala(c, date, u);
    res.json({ comanda: spreRand(r.comanda), avertizare: r.avertizare });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ statusul logistic (cap. 3)

export async function schimbaStatusLogistic(comandaId: string, date: z.infer<typeof schemaStatus>, u: Utilizator) {
  const c = await comandaVizibila(u, comandaId);
  if (!c) throw new EroareComanda("Comanda nu există sau nu e vizibilă", 404);
  if (!poateOperaLogistic(u)) throw new EroareComanda("Statusul logistic îl schimbă Administratorii și Gestiunea", 403);
  const permise = TRANZITII[c.statusLogistic];
  if (!permise.includes(date.status)) {
    throw new EroareComanda(`Din „${ETICHETA_STATUS_LOGISTIC[c.statusLogistic]}” se poate trece doar la ${permise.length ? permise.map((s) => `„${ETICHETA_STATUS_LOGISTIC[s]}”`).join(" sau ") : "nimic (comanda e livrată)"}`, 409);
  }
  const nota = date.notaLipsuri?.trim() || null;
  if (date.status === "RECEPTIONAT_PARTIAL" && !nota) throw new EroareComanda("La „Recepționat parțial” se notează lipsurile", 400);
  const acum = new Date();
  return prisma.$transaction(async (tx) => {
    const dupa = await tx.comanda.update({
      where: { id: c.id },
      data: { statusLogistic: date.status, statusLogisticLa: acum, notaLipsuri: date.status === "RECEPTIONAT_PARTIAL" ? nota : c.notaLipsuri, livratLa: date.status === "LIVRAT" ? acum : c.livratLa },
      include: includeRand,
    });
    await scrieIstoricComanda(tx, c.id, u, [
      { tip: "status", camp: "statusLogistic", inainte: ETICHETA_STATUS_LOGISTIC[c.statusLogistic], dupa: ETICHETA_STATUS_LOGISTIC[date.status], mentiuni: date.mentiuni },
      ...(date.status === "RECEPTIONAT_PARTIAL" ? [{ tip: "lipsuri", camp: "notaLipsuri", inainte: c.notaLipsuri, dupa: nota }] : []),
    ]);
    return dupa;
  });
}

comenziRouter.put("/:id/status-logistic", async (req, res) => {
  const date = schemaStatus.parse(req.body);
  try {
    const c = await schimbaStatusLogistic(idDin(req), date, req.utilizator!);
    res.json({ comanda: spreRand(c) });
  } catch (e) {
    if (e instanceof EroareComanda) {
      res.status(e.status).json({ eroare: e.message });
      return;
    }
    throw e;
  }
});

// ------------------------------------------------------------------ livrarea, facturarea, contactele, alocarea

export async function cuDrepturi(req: { params: Record<string, unknown> }, u: Utilizator, verifica: (c: ComandaCuRelatii) => boolean, mesaj: string) {
  const c = await comandaVizibila(u, idDin(req));
  if (!c) throw new EroareComanda("Comanda nu există sau nu e vizibilă", 404);
  if (!verifica(c)) throw new EroareComanda(mesaj, 403);
  return c;
}

export function raspunde(res: { status: (n: number) => { json: (b: unknown) => void }; json: (b: unknown) => void }, e: unknown) {
  if (e instanceof EroareComanda) {
    res.status(e.status).json({ eroare: e.message });
    return;
  }
  throw e;
}

comenziRouter.put("/:id/livrare", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaLivrare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => drepturi(u, x).livrare, "Livrarea o programează Gestiunea, Administratorii și agentul pe comenzile lui");
    const acum = new Date();
    // un camp netrimis ramane cum era; trimis gol = sters
    const indicatii = date.indicatii === undefined ? c.indicatiiLivrare : date.indicatii?.trim() || null;
    const dataLivrarii = date.dataLivrarii === undefined ? c.dataLivrarii : date.dataLivrarii ? new Date(`${date.dataLivrarii}T00:00:00Z`) : null;
    const schimbaIndicatii = indicatii !== c.indicatiiLivrare;
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({
        where: { id: c.id },
        data: {
          indicatiiLivrare: indicatii,
          indicatiiLivrareNume: schimbaIndicatii ? (indicatii ? u.nume : null) : c.indicatiiLivrareNume,
          indicatiiLivrareLa: schimbaIndicatii ? (indicatii ? acum : null) : c.indicatiiLivrareLa,
          dataLivrarii,
        },
        include: includeRand,
      });
      await scrieIstoricComanda(tx, c.id, u, [
        ...(indicatii !== c.indicatiiLivrare ? [{ tip: "livrare", camp: "indicatiiLivrare", inainte: c.indicatiiLivrare, dupa: indicatii }] : []),
        ...(text(dataLivrarii) !== text(c.dataLivrarii) ? [{ tip: "livrare", camp: "dataLivrarii", inainte: text(c.dataLivrarii), dupa: text(dataLivrarii) }] : []),
      ]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// S26a (MODIFICAREA M7): livrarea de la Bilka pe comanda - la depozit / direct in santier; o schimba
// Administratorul, Gestiunea si Admin general, cu istoric (daca masina Bilka nu ajunge, livrarea
// devine proprie); statusurile logistice nu se ating; formularele generate inainte raman, marcate
comenziRouter.put("/:id/livrare-bilka", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaSchimbareLivrareBilka.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, () => poateOperaLogistic(u), "Livrarea de la Bilka o schimbă pe comandă Administratorii și Gestiunea");
    const noi = valoriLivrareBilka(date);
    if (aceeasiLivrareBilka(c, noi)) {
      res.json({ comanda: spreRand(c) });
      return;
    }
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { ...noi, livrareBilkaLa: new Date() }, include: includeRand });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "livrare", camp: "livrareBilka", inainte: descriereLivrareBilka(c), dupa: descriereLivrareBilka(noi), mentiuni: date.mentiuni }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.put("/:id/facturare", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaFacturare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Datele de facturare le completează cine operează comanda sau contul ei");
    const noi = { facturareFirma: date.firma?.trim() || null, facturareCui: date.cui?.trim() || null, facturareAdresa: date.adresa?.trim() || null };
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: noi, include: includeRand });
      await scrieIstoricComanda(
        tx,
        c.id,
        u,
        (Object.keys(noi) as (keyof typeof noi)[]).filter((k) => noi[k] !== c[k]).map((k) => ({ tip: "facturare", camp: k, inainte: c[k], dupa: noi[k] })),
      );
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.put("/:id/contacte", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaContacte.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Contactele le modifică cine operează comanda sau contul ei");
    const noi = { clientTelefon: date.clientTelefon ?? c.clientTelefon };
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: noi, include: includeRand });
      await scrieIstoricComanda(
        tx,
        c.id,
        u,
        (Object.keys(noi) as (keyof typeof noi)[]).filter((k) => noi[k] !== c[k]).map((k) => ({ tip: "contact", camp: k, inainte: c[k], dupa: noi[k] })),
      );
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// S26b (MODIFICAREA M8): montatorul de executie al comenzii (cine monteaza si e in santier la livrare) -
// il schimba contul comenzii, orice Administrator si Gestiunea, cu istoric; completat, cere telefonul
comenziRouter.put("/:id/montator", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaMontatorComanda.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Montatorul de execuție îl schimbă contul comenzii, Administratorii și Gestiunea");
    const inainte = textPersoana(c.montatorExecutieNume, c.montatorExecutieTelefon);
    const dupaText = textPersoana(date.montator?.nume, date.montator?.telefon);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { montatorExecutieNume: date.montator?.nume ?? null, montatorExecutieTelefon: date.montator?.telefon ?? null }, include: includeRand });
      if (inainte !== dupaText) await scrieIstoricComanda(tx, c.id, u, [{ tip: "contact", camp: "montatorExecutie", inainte, dupa: dupaText, mentiuni: date.mentiuni }]);
      // S27 (BUG-16): montatorul scris pe comanda intra in lista autorului ofertei (la manuale: a contului alocat)
      await retineMontatorul(tx, c.oferta?.utilizatorId ?? c.contAlocatId, date.montator, u);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// S26b (MODIFICAREA M8): recomandarea comenzii (persoana care a adus lucrarea; comisionul ei are ruta lui) -
// o schimba contul ofertei si Administratorul lui (ca si comisionul), cu istoric; Gestiunea nu
comenziRouter.put("/:id/recomandare", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaRecomandareComanda.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaComision(u, x), "Recomandarea o schimbă contul ofertei și Administratorul firmei");
    const nume = date.recomandare?.nume ?? null;
    const telefon = date.recomandare?.telefon?.trim() || null;
    const inainte = textPersoana(c.montatorNume, c.montatorTelefon);
    const dupaText = textPersoana(nume, telefon);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { montatorNume: nume, montatorTelefon: telefon }, include: includeRand });
      if (inainte !== dupaText) await scrieIstoricComanda(tx, c.id, u, [{ tip: "contact", camp: "recomandare", inainte, dupa: dupaText, mentiuni: date.mentiuni }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.put("/:id/alocare", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaAlocare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => drepturi(u, x).alocare, "Alocarea comenzilor manuale o schimbă doar Administratorii");
    let cont: { id: string; nume: string } | null = null;
    if (date.contAlocatId) {
      cont = await prisma.utilizator.findUnique({ where: { id: date.contAlocatId }, select: { id: true, nume: true } });
      if (!cont) throw new EroareComanda("Contul alocat nu există", 404);
    }
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { contAlocatId: cont?.id ?? null }, include: includeRand });
      if ((cont?.id ?? null) !== c.contAlocatId) await scrieIstoricComanda(tx, c.id, u, [{ tip: "alocare", camp: "contAlocat", inainte: c.contAlocat?.nume ?? "neidentificată", dupa: cont?.nume ?? "neidentificată", mentiuni: date.mentiuni }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ observatii (se adauga, nu se rescriu)

comenziRouter.post("/:id/observatii", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaObservatie.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Observațiile le adaugă cine operează comanda sau contul ei");
    const o = await prisma.comandaObservatie.create({ data: { comandaId: c.id, utilizatorId: u.id, numeUtilizatorLaMoment: u.nume, text: date.text } });
    res.status(201).json({ observatie: { id: o.id, moment: o.moment, numeUtilizatorLaMoment: o.numeUtilizatorLaMoment, text: o.text } });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ paletii (S22, cap. 8)

// nota de palet: text liber, pe orice comanda (si inchisa), Gestiune / Administratori, cu istoric
comenziRouter.put("/:id/nota-palet", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaNotaPalet.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, () => poateOperaLogistic(u), "Nota de palet o scrie Gestiunea sau un Administrator");
    const text = date.text?.trim() || null;
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { notaPalet: text, notaPaletNume: text ? u.nume : c.notaPaletNume, notaPaletLa: text ? new Date() : c.notaPaletLa }, include: includeRand });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "palet", camp: "notaPalet", inainte: c.notaPalet, dupa: text }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// statusul paletului (nerecuperat / recuperat): orice Administrator si Admin general, cu istoric si data
comenziRouter.put("/:id/palet-recuperat", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaPaletRecuperat.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, () => poateSchimbaStatusPalet(u), "Statusul paletului îl schimbă un Administrator sau Admin general");
    if (c.notaPalet === null) throw new EroareComanda("Comanda n-are notă de palet", 409);
    if (c.paletRecuperat === date.recuperat) throw new EroareComanda(date.recuperat ? "Paletul e deja recuperat" : "Paletul e deja nerecuperat", 409);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { paletRecuperat: date.recuperat, paletRecuperatLa: date.recuperat ? new Date() : null, paletRecuperatDeNume: date.recuperat ? u.nume : null }, include: includeRand });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "palet", camp: "paletRecuperat", inainte: c.paletRecuperat ? "recuperat" : "nerecuperat", dupa: date.recuperat ? "recuperat" : "nerecuperat" }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ atasamente (in folderul de date, comenzi/<id>/)

const incarcare = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
const numeSigur = (nume: string) =>
  nume
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .slice(0, 120);

comenziRouter.post("/:id/atasamente", incarcare.single("fisier"), async (req, res) => {
  const u = req.utilizator!;
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Atașamentele le adaugă cine operează comanda sau contul ei");
    const f = req.file;
    if (!f) throw new EroareComanda("Lipsește fișierul", 400);
    const folder = path.join(env.dateDir, "comenzi", c.id);
    await fs.mkdir(folder, { recursive: true });
    const numeOriginal = Buffer.from(f.originalname, "latin1").toString("utf8");
    const numeFisier = `${randomUUID()}-${numeSigur(numeOriginal)}`;
    await fs.writeFile(path.join(folder, numeFisier), f.buffer);
    const a = await prisma.comandaAtasament.create({ data: { comandaId: c.id, nume: numeOriginal, fisier: path.join("comenzi", c.id, numeFisier), tipMime: f.mimetype, marime: f.size, incarcatDeId: u.id } });
    res.status(201).json({ atasament: { id: a.id, nume: a.nume, tipMime: a.tipMime, marime: a.marime, moment: a.moment, incarcatDe: u.nume } });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.get("/:id/atasamente/:aid", async (req, res) => {
  const u = req.utilizator!;
  const c = await comandaVizibila(u, idDin(req));
  if (!c) {
    res.status(404).json({ eroare: "Comanda nu există sau nu e vizibilă" });
    return;
  }
  const a = await prisma.comandaAtasament.findFirst({ where: { id: String(req.params.aid), comandaId: c.id } });
  if (!a) {
    res.status(404).json({ eroare: "Atașamentul nu există" });
    return;
  }
  res.download(caleInDate(a.fisier), a.nume);
});

// atasamentele ofertei, in citire, prin comanda (cap. 14)
comenziRouter.get("/:id/atasamente-oferta/:aid", async (req, res) => {
  const u = req.utilizator!;
  const c = await comandaVizibila(u, idDin(req));
  if (!c || !c.ofertaId) {
    res.status(404).json({ eroare: "Comanda nu există sau nu e vizibilă" });
    return;
  }
  const a = await prisma.ofertaAtasament.findFirst({ where: { id: String(req.params.aid), ofertaId: c.ofertaId } });
  if (!a) {
    res.status(404).json({ eroare: "Atașamentul nu există" });
    return;
  }
  res.download(caleInDate(a.fisier), a.nume);
});

// S23 - linkul la locatia lucrarii (cap. 4c): cine modifica detaliile comenzii, cu istoric
comenziRouter.put("/:id/locatie", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaLocatie.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaDetalii(u, x), "Locația o scriu Gestiunea, Administratorii și contul comenzii");
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { locatieUrl: date.url }, include: includeRand });
      if ((c.locatieUrl ?? null) !== (date.url ?? null)) await scrieIstoricComanda(tx, c.id, u, [{ tip: "locatie", camp: "locatieUrl", inainte: c.locatieUrl, dupa: date.url }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// S23 - detaliata si tabelul de facturare generate din comanda (cap. 6), pentru cine vede comanda fara sa
// vada oferta (Gestiune, Contabilitate); colaboratorul nu; documentul e al ofertei, ca pana acum
comenziRouter.post("/:id/documente", async (req, res) => {
  const u = req.utilizator!;
  const { tip } = schemaGenerareDocument.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, () => poateGeneraAviz(u), "Documentele comenzii nu sunt disponibile colaboratorilor (FISA-CONTURI §2)");
    if (c.tip !== "DIN_OFERTA" || !c.ofertaId) throw new EroareComanda("Comanda manuală n-are ofertă: nu are din ce se genera documentul", 409);
    const d = await genereazaDocument(c.ofertaId, tip, u);
    res.status(201).json({ document: { id: d.id, tip: d.tip, eticheta: ETICHETA_ORICE_DOCUMENT[d.tip], versiune: d.versiune, nume: d.nume, marime: d.marime, generatLa: d.generatLa, generatDe: d.generatDe?.nume ?? null, transmisLa: d.transmisLa, canal: d.canal, formularNr: d.formularNr } });
  } catch (e) {
    if (e instanceof EroareDocument) {
      res.status(e.status).json({ eroare: e.message });
      return;
    }
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ documentele ofertei, prin comanda (cap. 6)

const TIP_CONTINUT: Record<string, string> = { ".pdf": "application/pdf", ".xlsm": "application/vnd.ms-excel.sheet.macroEnabled.12" };

comenziRouter.get("/:id/documente/:did", async (req, res) => {
  const u = req.utilizator!;
  const c = await comandaVizibila(u, idDin(req));
  if (!c || !c.ofertaId) {
    res.status(404).json({ eroare: "Comanda nu există sau nu e vizibilă" });
    return;
  }
  const d = await prisma.ofertaDocument.findFirst({ where: { id: String(req.params.did), ofertaId: c.ofertaId } });
  if (!d || !(DOCUMENTE_COMENZII as string[]).includes(d.tip) || !vedeDocumentulComenzii(u, d.tip)) {
    res.status(404).json({ eroare: "Documentul nu există" });
    return;
  }
  const extensie = path.extname(d.nume).toLowerCase();
  res.setHeader("Content-Type", TIP_CONTINUT[extensie] ?? "application/octet-stream");
  res.setHeader("Content-Disposition", `${req.query.descarca === "da" || extensie !== ".pdf" ? "attachment" : "inline"}; filename="${d.nume}"`);
  res.sendFile(caleInDate(d.fisier));
});

// ------------------------------------------------------------------ S20: incasarile (cap. 2)

// restul comenzii se actualizeaza la fiecare miscare, din incasarile confirmate
async function actualizeazaRestul(tx: Tx, comandaId: string) {
  const c = await tx.comanda.findUniqueOrThrow({ where: { id: comandaId }, include: { incasari: true } });
  const r = rezumatIncasari(c);
  await tx.comanda.update({ where: { id: comandaId }, data: { restLei: new Prisma.Decimal(r.restLei) } });
}

comenziRouter.post("/:id/incasari", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaIncasare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "Încasările le notează doar Administratorul firmei comenzii");
    const sumaLei = new Prisma.Decimal(date.sumaLei);
    if (sumaLei.lte(0)) throw new EroareComanda("Suma încasată trebuie să fie mai mare ca zero", 400);
    // S31, oprirea 4 (M17): o incasare are mereu o explicatie - felul, textul sau amandoua; cu fel si fara text,
    // textul e numele felului. (M16) metoda sumei, optionala, din lista de referinta
    const fel = date.fel ?? null;
    const ceReprezinta = date.ceReprezinta?.trim() || etichetaFel(fel);
    if (!ceReprezinta) throw new EroareComanda("Scrie ce reprezintă încasarea sau alege felul ei (avans, plată parțială, rest de plată)", 400);
    const metodaPlata = await metodaDinCerere(date.metodaPlata, refuzMetoda);
    const acum = new Date();
    const dupa = await prisma.$transaction(async (tx) => {
      const i = await tx.comandaIncasare.create({
        data: { comandaId: c.id, sumaLei, data: new Date(`${date.data}T00:00:00Z`), ceReprezinta, fel, metodaPlata, stare: "CONFIRMATA", notatDeId: u.id, numeNotatLaMoment: u.nume, confirmatLa: acum, confirmatDeNume: u.nume },
      });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "incasare", camp: "incasare", inainte: null, dupa: textIncasare(i, date.data) }]);
      await actualizeazaRestul(tx, c.id);
      return i;
    });
    res.status(201).json({ incasare: spreIncasare(dupa), comanda: spreRand((await comandaVizibila(u, c.id))!) });
  } catch (e) {
    raspunde(res, e);
  }
});

// avansul propus (sau orice incasare propusa) devine confirmata cand banii ajung la birou
comenziRouter.put("/:id/incasari/:iid/confirma", async (req, res) => {
  const u = req.utilizator!;
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "Încasările le confirmă doar Administratorul firmei comenzii");
    const i = c.incasari.find((x) => x.id === String(req.params.iid));
    if (!i) throw new EroareComanda("Încasarea nu există", 404);
    if (i.stare !== "PROPUSA") throw new EroareComanda(`Încasarea e deja ${i.stare === "CONFIRMATA" ? "confirmată" : "anulată"}`, 409);
    // S31, oprirea 4 (M16): la confirmare se alege si metoda sumei (optional); fara ea, incasarea ramane cum era
    const cerere = schemaConfirmare.parse(req.body ?? {});
    const metodaPlata = cerere.metodaPlata === undefined ? i.metodaPlata : await metodaDinCerere(cerere.metodaPlata, refuzMetoda);
    const acum = new Date();
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comandaIncasare.update({ where: { id: i.id }, data: { stare: "CONFIRMATA", confirmatLa: acum, confirmatDeNume: u.nume, metodaPlata } });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "incasare", camp: "confirmare", inainte: "propusă", dupa: `confirmată · ${textIncasare(d)}` }]);
      await actualizeazaRestul(tx, c.id);
      return d;
    });
    res.json({ incasare: spreIncasare(dupa), comanda: spreRand((await comandaVizibila(u, c.id))!) });
  } catch (e) {
    raspunde(res, e);
  }
});

// o incasare gresita se anuleaza cu motiv - nu se sterge; ramane in lista, taiata, cu istoric
comenziRouter.put("/:id/incasari/:iid/anuleaza", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaAnulare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "Încasările le corectează doar Administratorul firmei comenzii");
    const i = c.incasari.find((x) => x.id === String(req.params.iid));
    if (!i) throw new EroareComanda("Încasarea nu există", 404);
    if (i.stare === "ANULATA") throw new EroareComanda("Încasarea e deja anulată", 409);
    const acum = new Date();
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comandaIncasare.update({ where: { id: i.id }, data: { stare: "ANULATA", anulatLa: acum, anulatDeNume: u.nume, motivAnulare: date.motiv } });
      await scrieIstoricComanda(tx, c.id, u, [{ tip: "incasare", camp: "anulare", inainte: `${i.stare === "PROPUSA" ? "propusă" : "confirmată"} · ${i.sumaLei.toFixed(2)} lei · ${i.ceReprezinta}`, dupa: "anulată", mentiuni: date.motiv }]);
      await actualizeazaRestul(tx, c.id);
      return d;
    });
    res.json({ incasare: spreIncasare(dupa), comanda: spreRand((await comandaVizibila(u, c.id))!) });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ S31, oprirea 4 (M16): metoda de plata a comenzii

// Cum plateste clientul ce a ramas de platit: optionala, din lista de referinta "metoda_plata". O schimba agentul
// pe comenzile lui si Administratorul firmei comenzii, cu istoric (cine, cand, ce era inainte); null = o scoate.
// Nu schimba nimic din bani: statusul incasarii si restul rezulta tot din sumele confirmate.
comenziRouter.put("/:id/metoda-plata", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaMetodaPlata.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateSchimbaMetodaPlata(u, x), "Metoda de plată o schimbă agentul comenzii și Administratorul firmei");
    const metodaPlata = await metodaDinCerere(date.metodaPlata, refuzMetoda);
    if (metodaPlata !== c.metodaPlata) {
      await prisma.$transaction(async (tx) => {
        await tx.comanda.update({ where: { id: c.id }, data: { metodaPlata } });
        await scrieIstoricComanda(tx, c.id, u, [{ tip: "plata", camp: "metodaPlata", inainte: c.metodaPlata, dupa: metodaPlata, mentiuni: date.mentiuni }]);
      });
    }
    res.json({ comanda: spreRand((await comandaVizibila(u, c.id))!) });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ S20: comisionul montatorului / recomandarii (cap. 4)

comenziRouter.put("/:id/comision", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaComision.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateModificaComision(u, x), "Comisionul îl modifică contul ofertei și Administratorul firmei");
    const nou = date.comisionLei === null ? null : new Prisma.Decimal(date.comisionLei);
    if (nou !== null && nou.lt(0)) throw new EroareComanda("Comisionul nu poate fi negativ", 400);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { comisionLei: nou }, include: includeRand });
      if ((nou?.toFixed(2) ?? null) !== (c.comisionLei?.toFixed(2) ?? null)) await scrieIstoricComanda(tx, c.id, u, [{ tip: "suma", camp: "comisionLei", inainte: c.comisionLei?.toFixed(2) ?? null, dupa: nou?.toFixed(2) ?? null, mentiuni: date.mentiuni }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.put("/:id/comision/achitat", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaAchitat.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "„Achitat” îl bifează doar Administratorul firmei comenzii");
    if (c.comisionLei === null || c.comisionLei.lte(0)) throw new EroareComanda("Comanda nu are comision de achitat", 409);
    const acum = new Date();
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { comisionAchitat: date.achitat, comisionAchitatLa: date.achitat ? acum : null, comisionAchitatDeNume: date.achitat ? u.nume : null }, include: includeRand });
      if (date.achitat !== c.comisionAchitat) await scrieIstoricComanda(tx, c.id, u, [{ tip: "comision", camp: "comisionAchitat", inainte: c.comisionAchitat ? "achitat" : "neachitat", dupa: date.achitat ? "achitat" : "neachitat" }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa) });
  } catch (e) {
    raspunde(res, e);
  }
});

// ------------------------------------------------------------------ S21: comisionul agentului si sumele manuale (OFERTARE cap. 19)

const schemaComisionAgent = z.object({ comisionAgentLei: suma.nullable(), mentiuni: textOptional });
const schemaSumeVanzare = z.object({ pretVanzareLei: suma, costAchizitieLei: suma, mentiuni: textOptional });

comenziRouter.put("/:id/comision-agent", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaComisionAgent.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "Comisionul agentului îl scrie doar Administratorul firmei");
    const nou = date.comisionAgentLei === null ? null : new Prisma.Decimal(date.comisionAgentLei);
    if (nou !== null && nou.lt(0)) throw new EroareComanda("Comisionul nu poate fi negativ", 400);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { comisionAgentLei: nou }, include: includeRand });
      if ((nou?.toFixed(2) ?? null) !== (c.comisionAgentLei?.toFixed(2) ?? null)) await scrieIstoricComanda(tx, c.id, u, [{ tip: "suma", camp: "comisionAgentLei", inainte: c.comisionAgentLei?.toFixed(2) ?? null, dupa: nou?.toFixed(2) ?? null, mentiuni: date.mentiuni }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa), comisionAgent: dupa.comisionAgentLei === null ? null : { lei: dupa.comisionAgentLei.toFixed(2), achitat: dupa.comisionAgentAchitat } });
  } catch (e) {
    raspunde(res, e);
  }
});

comenziRouter.put("/:id/comision-agent/achitat", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaAchitat.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "„Achitat” îl bifează doar Administratorul firmei comenzii");
    if (c.comisionAgentLei === null || c.comisionAgentLei.lte(0)) throw new EroareComanda("Comanda nu are comision de agent de achitat", 409);
    const acum = new Date();
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { comisionAgentAchitat: date.achitat, comisionAgentAchitatLa: date.achitat ? acum : null, comisionAgentAchitatDeNume: date.achitat ? u.nume : null }, include: includeRand });
      if (date.achitat !== c.comisionAgentAchitat) await scrieIstoricComanda(tx, c.id, u, [{ tip: "comision", camp: "comisionAgentAchitat", inainte: c.comisionAgentAchitat ? "achitat" : "neachitat", dupa: date.achitat ? "achitat" : "neachitat" }]);
      return d;
    });
    res.json({ comanda: spreRand(dupa), comisionAgent: { lei: dupa.comisionAgentLei!.toFixed(2), achitat: dupa.comisionAgentAchitat, achitatLa: dupa.comisionAgentAchitatLa, achitatDe: dupa.comisionAgentAchitatDeNume } });
  } catch (e) {
    raspunde(res, e);
  }
});

// sumele comenzii manuale (cost si vanzare), ca sa intre in adaos si comisioane (cap. 4b, 7):
// Administratorul firmei, doar cand comanda are cont alocat
comenziRouter.put("/:id/sume-vanzare", async (req, res) => {
  const u = req.utilizator!;
  const date = schemaSumeVanzare.parse(req.body);
  try {
    const c = await cuDrepturi(req, u, (x) => poateScrieBani(u, x), "Sumele comenzii manuale le completează doar Administratorul firmei");
    if (c.tip !== "MANUALA") throw new EroareComanda("Sumele comenzilor din ofertă vin din rezultatul salvat la „Comandat”", 409);
    if (!c.contAlocatId) throw new EroareComanda("Comanda e neidentificată: întâi se alocă unui cont", 409);
    const pret = new Prisma.Decimal(date.pretVanzareLei);
    const cost = new Prisma.Decimal(date.costAchizitieLei);
    if (pret.lt(0) || cost.lt(0)) throw new EroareComanda("Sumele nu pot fi negative", 400);
    const dupa = await prisma.$transaction(async (tx) => {
      const d = await tx.comanda.update({ where: { id: c.id }, data: { vanzarePretLei: pret, vanzareCostLei: cost }, include: includeRand });
      await scrieIstoricComanda(tx, c.id, u, [
        ...(pret.toFixed(2) !== (c.vanzarePretLei?.toFixed(2) ?? null) ? [{ tip: "suma", camp: "vanzarePretLei", inainte: c.vanzarePretLei?.toFixed(2) ?? null, dupa: pret.toFixed(2), mentiuni: date.mentiuni }] : []),
        ...(cost.toFixed(2) !== (c.vanzareCostLei?.toFixed(2) ?? null) ? [{ tip: "suma", camp: "vanzareCostLei", inainte: c.vanzareCostLei?.toFixed(2) ?? null, dupa: cost.toFixed(2), mentiuni: date.mentiuni }] : []),
      ]);
      return d;
    });
    res.json({ comanda: spreRand(dupa), sume: { pretVanzareLei: pret.toFixed(2), costAchizitieLei: cost.toFixed(2) } });
  } catch (e) {
    raspunde(res, e);
  }
});
