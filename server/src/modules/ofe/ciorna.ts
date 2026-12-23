import { Prisma, type Utilizator } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma.js";
import { env } from "../../env.js";
import { cursulZilei } from "../curs/serviciu.js";
import { ADRESA_NECOMPLETATA, gasesteSauCreeazaClient, numarComplet, type schemaClient } from "./clienti.js";
import { includeProduse } from "./intrareMot.js";
import { urmatorulNumar } from "./numerotare.js";
import { rezultatOfertei } from "./preturi.js";
import { arSchimbaListaActiva, cuPreturileListeiActive, listaActiva as listaDePretActiva, trecePeListaActiva } from "./preturiBaza.js";
import { ID_CLIENT_TEHNIC, NUME_CLIENT_TEHNIC, SERIE_CIORNE } from "./vizibilitate.js";

// S32 (MODIFICAREA M15; docs/MODIFICARI-S32.md, „Decizii la planul S32” pct. 3, 4, 6, 7): CIORNA - calcul fara
// client si fara numar, in afara listei de oferte. E o oferta salvata cu semnul "ciorna": numar tehnic pe seria
// rezervata si clientul tehnic unic (ofe/vizibilitate.ts). Nu consuma numar pe seria contului si nu lasa niciun
// client in baza comuna. „Treci la ofertă” ii da, in aceeasi tranzactie, clientul adevarat, seria si numarul
// urmator al contului, data si cursul zilei - cu tot ce s-a lucrat in ea. „Șterge ciorna” nu sterge nimic din
// baza: pune momentul stergerii. Ciorna o vede doar autorul ei; nu scrie nimic in jurnal sau in istoric.

export class EroareCiorna extends Error {
  constructor(
    mesaj: string,
    readonly status = 409,
  ) {
    super(mesaj);
  }
}

export const MESAJ_DOAR_DUPA_TRECERE = "Ciorna nu are statusuri, documente, formulare Bilka, variante, completări, copii, notițe, atașamente sau date de client — apar după „Treci la ofertă”.";

// ce se poate face pe o ciorna (de catre autorul ei): citirea, produsele, preturile, cursul, „Pentru cine e”,
// stergerea si trecerea la oferta. Orice alta ruta cu :id e refuzata - de aici, dintr-un singur loc.
const PERMISE_PE_CIORNA = new Set(["GET /", "PUT /produse", "PUT /preturi", "POST /curs", "POST /recalculeaza-preturi", "PUT /pentru-cine", "DELETE /ciorna", "GET /treci-la-oferta", "POST /treci-la-oferta"]);

// poarta ciornei: sta inaintea TUTUROR rutelor cu :id (si a celor montate separat: istoric, documente,
// formulare Bilka, notite, atasamente). O oferta obisnuita trece mai departe neatinsa.
export async function gardaCiorna(req: Request, res: Response, next: NextFunction): Promise<void> {
  const o = await prisma.oferta.findUnique({ where: { id: String(req.params.id ?? "") }, select: { ciorna: true, ciornaStearsaLa: true, utilizatorId: true } });
  if (!o || !o.ciorna) {
    next();
    return;
  }
  // ciorna stearsa nu mai exista pentru nimeni; ciorna altui cont nu exista nici pentru Administrator / Admin general
  if (o.ciornaStearsaLa || o.utilizatorId !== req.utilizator?.id) {
    res.status(404).json({ eroare: "Oferta nu există" });
    return;
  }
  const cale = req.path.replace(/\/+$/, "") || "/";
  if (!PERMISE_PE_CIORNA.has(`${req.method} ${cale}`)) {
    res.status(409).json({ eroare: MESAJ_DOAR_DUPA_TRECERE });
    return;
  }
  next();
}

// „goala” = fara niciun produs si fara „Pentru cine e”: nu apare in „Ciornele mele”, iar butonul „Ciornă” o redeschide
const FARA_CONTINUT = { invelitori: { none: {} }, linii: { none: {} }, sipci: { none: {} }, zonaB: { none: {} }, randuriGoale: { none: {} }, ciornaPentruCine: null } satisfies Prisma.OfertaWhereInput;
const ciornaContului = (u: Utilizator): Prisma.OfertaWhereInput => ({ utilizatorId: u.id, ciorna: true, ciornaStearsaLa: null });

export async function esteCiornaGoala(id: string): Promise<boolean> {
  return (await prisma.oferta.count({ where: { id, ...FARA_CONTINUT } })) > 0;
}

// butonul „Ciornă”: ciorna goala a contului (daca are una), adusa la ziua si cursul de azi; altfel una noua.
// Nu cere serie de oferta si nu cere client. („azi” = data locala, YYYY-MM-DD)
export async function deschideCiorna(u: Utilizator, azi: string): Promise<{ id: string; noua: boolean }> {
  if (!u.firmaId) throw new EroareCiorna("Contul nu are firmă", 400);
  const curs = await cursulZilei();
  const listaActiva = await prisma.listaPret.findFirst({ where: { status: "ACTIVA" }, orderBy: { activataLa: "desc" }, select: { id: true } });
  const aleZilei = {
    data: new Date(`${azi}T00:00:00Z`),
    cursBnr: curs.cursBnr,
    cursAchizitie: curs.cursAchizitie,
    dataCurs: new Date(`${curs.dataCurs}T00:00:00Z`),
    sursaCurs: curs.sursaCurs,
    avertizareCurs: curs.avertizareCurs,
    listaPretId: listaActiva?.id ?? null,
  };
  const goala = await prisma.oferta.findFirst({ where: { ...ciornaContului(u), ...FARA_CONTINUT }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (goala) {
    await prisma.oferta.update({ where: { id: goala.id }, data: { ...aleZilei, createdAt: new Date(), statusLa: new Date(), modificatDeId: u.id } });
    return { id: goala.id, noua: false };
  }
  const firmaId = u.firmaId;
  const oferta = await prisma.$transaction(async (tx) => {
    // clientul tehnic: unul singur, creat de soft la prima ciorna (fara telefon, fara autor, fara jurnal)
    await tx.client.upsert({ where: { id: ID_CLIENT_TEHNIC }, update: {}, create: { id: ID_CLIENT_TEHNIC, nume: NUME_CLIENT_TEHNIC, adresa: ADRESA_NECOMPLETATA } });
    const numar = await urmatorulNumar(tx, SERIE_CIORNE);
    return tx.oferta.create({
      data: {
        ...aleZilei,
        ciorna: true,
        firmaId,
        utilizatorId: u.id,
        serie: SERIE_CIORNE,
        numar,
        clientId: ID_CLIENT_TEHNIC,
        tvaPct: env.tvaPct,
        tintaTip: "ADAOS_PCT",
        tintaValoare: env.adaosTintaImplicitPct,
        creatDeId: u.id,
        modificatDeId: u.id,
      },
      select: { id: true },
    });
  });
  return { id: oferta.id, noua: true };
}

// „Ciornele mele”: ciornele contului care au ceva in ele, cele mai noi sus (continutul si totalul le pune apelantul)
export async function ciorneleContului(u: Utilizator): Promise<{ id: string; inceputaLa: Date; pentruCine: string | null }[]> {
  const ciorne = await prisma.oferta.findMany({ where: { ...ciornaContului(u), NOT: FARA_CONTINUT }, orderBy: [{ createdAt: "desc" }, { numar: "desc" }], select: { id: true, createdAt: true, ciornaPentruCine: true } });
  return ciorne.map((c) => ({ id: c.id, inceputaLa: c.createdAt, pentruCine: c.ciornaPentruCine }));
}

// „Pentru cine e” (pct. 7): text scurt, optional; nu creeaza client si nu intra in sugestii
export const schemaPentruCine = z.object({ pentruCine: z.string().trim().max(200, "„Pentru cine e” are cel mult 200 de caractere").nullish() });

export async function seteazaPentruCine(id: string, u: Utilizator, pentruCine: string | null | undefined): Promise<void> {
  const r = await prisma.oferta.updateMany({ where: { id, ...ciornaContului(u) }, data: { ciornaPentruCine: pentruCine || null } });
  if (r.count !== 1) throw new EroareCiorna("„Pentru cine e” se scrie doar pe o ciornă");
}

// „Șterge ciorna”: nimic nu se sterge din baza - ciorna e marcata si nu se mai vede nicaieri
export async function stergeCiorna(id: string, u: Utilizator): Promise<void> {
  const r = await prisma.oferta.updateMany({ where: { id, ...ciornaContului(u) }, data: { ciornaStearsaLa: new Date() } });
  if (r.count !== 1) throw new EroareCiorna("Se șterg doar ciornele; ofertele nu se șterg");
}

// „Treci la ofertă”: clientul dupa regulile de la „+ Ofertă nouă”, seria si numarul urmator al contului, data si
// cursul zilei - toate intr-o tranzactie. S33 (BUG-36, „Decizii la planul S33” pct. 11 - se schimba alegerea 4
// de la planul S32): oferta se naste in ziua trecerii, deci PORNESTE PE LISTA ACTIVA - preturile de baza trec pe
// ea (produsul fara pret activ sau dezactivat ramane cu pretul lui), „Lista de preț” devine cea activa, iar
// memoria preturilor se goleste.
// Daca intre timp ciorna a fost trecuta sau stearsa de alta cerere, tranzactia se intoarce cu totul: niciun
// numar consumat, niciun client creat.
export const MESAJ_FARA_SERIE = "Contul nu are serie de ofertă; Administratorul o setează în Utilizatori";

// fereastra „Treci la ofertă” (S32, oprirea 3): CE PRIMESTE OFERTA, aratat inainte de trecere - numarul urmator
// pe seria contului, data si cursul zilei, cursul ciornei alaturi (daca difera, preturile se recalculeaza) si
// „Pentru cine e”, ca reamintire. Doar citire: numarul e cel pe care l-ar da contorul acum, nu se consuma.
// Contul fara serie isi afla aici mesajul, inainte sa completeze clientul.
export async function cePrimesteOferta(id: string, u: Utilizator, azi: string) {
  const o = await prisma.oferta.findFirst({ where: { id, ...ciornaContului(u) }, select: { cursBnr: true, ciornaPentruCine: true } });
  if (!o) throw new EroareCiorna("Oferta nu e ciornă: nu are ce trece la ofertă");
  const curs = await cursulZilei();
  const contor = u.serieOferta ? await prisma.contorSerie.findUnique({ where: { serie: u.serieOferta } }) : null;
  const cursCiorna = o.cursBnr.toFixed(4);
  const cursBnr = Number(curs.cursBnr).toFixed(4);
  return {
    numarComplet: u.serieOferta ? numarComplet(u.serieOferta, (contor?.ultimulNumar ?? 0) + 1) : null,
    faraSerie: u.serieOferta ? null : MESAJ_FARA_SERIE,
    data: azi,
    cursBnr,
    dataCurs: curs.dataCurs,
    avertizareCurs: curs.avertizareCurs,
    cursCiorna,
    cursSchimbat: cursCiorna !== cursBnr,
    // S33 (BUG-36): vreun pret de baza din ciorna difera de cel din lista activa - la trecere se recalculeaza si pe ea
    listaSchimbata: await arSchimbaListaActiva(id),
    pentruCine: o.ciornaPentruCine,
  };
}

// ce schimba trecerea in preturi: cursul zilei fata de cel al ciornei si lista activa fata de preturile de baza
// ale ciornei (S33, BUG-36). Doar citire - fereastra le spune inainte, mentiunea de dupa trecere le spune dupa.
export async function ceSchimbaTrecerea(id: string): Promise<{ cursSchimbat: boolean; listaSchimbata: boolean }> {
  const o = await prisma.oferta.findUnique({ where: { id }, select: { cursBnr: true } });
  if (!o) return { cursSchimbat: false, listaSchimbata: false };
  const curs = await cursulZilei();
  return { cursSchimbat: o.cursBnr.toFixed(4) !== Number(curs.cursBnr).toFixed(4), listaSchimbata: await arSchimbaListaActiva(id) };
}

// S33, pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12): TOTALUL DE DUPA TRECERE, aratat in fereastra
// inainte de confirmare (trecerea nu se poate desface, iar pretul spus clientului e cel din ciorna). Calculat doar
// in citire: aceeasi ciorna, in memorie, cu cursul zilei si cu preturile de baza ale listei active - exact ce
// scrie treciLaOferta -, trecuta prin acelasi calcul ca orice oferta. null = fara produse sau nu se poate calcula.
export async function totalDupaTrecere(id: string): Promise<string | null> {
  const o = await prisma.oferta.findUnique({ where: { id }, include: includeProduse });
  if (!o) return null;
  const curs = await cursulZilei();
  const dupa = await cuPreturileListeiActive({ ...o, cursBnr: new Prisma.Decimal(curs.cursBnr) });
  return (await rezultatOfertei(dupa)).rezultat?.totaluri.documentTotalLei ?? null;
}

export async function treciLaOferta(
  id: string,
  u: Utilizator,
  azi: string,
  date: { client: z.infer<typeof schemaClient>; clientExistentId?: string | null; antet?: { sursaClient?: string | null; adresaLucrarii?: string | null; localitate?: string | null; note?: string | null } },
): Promise<void> {
  if (!u.serieOferta) throw new EroareCiorna(MESAJ_FARA_SERIE, 400);
  const serie = u.serieOferta;
  const curs = await cursulZilei();
  const lista = await listaDePretActiva();
  await prisma.$transaction(async (tx) => {
    const { client } = await gasesteSauCreeazaClient(tx, date.client, u, date.clientExistentId);
    const numar = await urmatorulNumar(tx, serie);
    const acum = new Date();
    const r = await tx.oferta.updateMany({
      where: { id, ...ciornaContului(u) },
      data: {
        ciorna: false,
        ciornaPentruCine: null,
        serie,
        numar,
        clientId: client.id,
        // adresa lucrarii: din antet daca e data, altfel copiata de la client (ca la „+ Ofertă nouă”)
        adresaLucrarii: date.antet?.adresaLucrarii || date.client.adresa,
        localitate: date.antet?.localitate || date.client.localitate || null,
        sursaClient: date.antet?.sursaClient || null,
        note: date.antet?.note || null,
        data: new Date(`${azi}T00:00:00Z`),
        cursBnr: curs.cursBnr,
        cursAchizitie: curs.cursAchizitie,
        dataCurs: new Date(`${curs.dataCurs}T00:00:00Z`),
        sursaCurs: curs.sursaCurs,
        avertizareCurs: curs.avertizareCurs,
        // S33 (BUG-36): oferta porneste pe lista activa, cu memoria preturilor goala
        ...(lista ? { listaPretId: lista.id } : {}),
        preturiBazaProduse: Prisma.DbNull,
        // oferta „se naste” acum: momentul crearii si al statusului sunt ale trecerii, nu ale ciornei
        createdAt: acum,
        statusLa: acum,
        modificatDeId: u.id,
      },
    });
    if (r.count !== 1) throw new EroareCiorna("Ciorna a fost deja trecută la ofertă sau ștearsă");
    await trecePeListaActiva(tx, id);
  });
}
