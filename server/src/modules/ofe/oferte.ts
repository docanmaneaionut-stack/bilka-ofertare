import type { Prisma, StatusOferta, Utilizator } from "@prisma/client";
import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma.js";
import { idsCuTextul } from "../../lib/normalizare.js";
import { env } from "../../env.js";
import { cereAutentificare, cereRol } from "../accounts/middleware.js";
import { scrieCreare, scrieModificari } from "../adm/jurnal.js";
import { cursulZilei, EroareCurs } from "../curs/serviciu.js";
import { clientPublic, clientulOfertei, gasesteSauCreeazaClient, normalizeazaTelefon, numarComplet, schemaClient } from "./clienti.js";
import { pretAjustat, selectAjustare } from "../com/pretAjustat.js";
import { aceeasiLivrareBilka, descriereLivrareBilka, livrareBilkaPublic, schemaSchimbareLivrareBilka, valoriLivrareBilka } from "./livrareBilka.js";
import { descriereLocatie, FARA_LOCATIE, interpreteazaLocatia, PRAG_PRECIZIE_M, verificaPozitia } from "./locatie.js";
import { LISTE_OPTIUNI, optiunileListei, pragSaltTotal } from "../adm/optiuniListe.js";
import { finisajScurt, numarRal, numeModel } from "../mot/pachete.js";
import { campuriCuIstoric, diferenteCampuri, diferenteProduse, istoricRouter, produsePentruIstoric, scrieIstoric } from "./istoric.js";
import { EroareMontator, schemaMontatorOferta, seteazaMontatorOferta } from "./montatori.js";
import { notiteRouter } from "./notite.js";
import { documenteRouter } from "./documente/index.js";
import { formulareBilkaRouter } from "./formularBilka/index.js";
import { EroareStatus, schemaStatus, schimbaStatus } from "./statusuri.js";
import { catalogEditorRouter, selectProdusEditor, spreProdusEditor } from "./catalog.js";
import {
  blocPreturi,
  copiazaOferta,
  creeazaCompletare,
  leagaCaCompletare,
  rezultatSauSalvat,
  schemaLegare,
  creeazaVarianta,
  EroareGarda,
  EroarePreturi,
  faCurenta,
  preiaPreturiDinOferta,
  recalculeazaPreturiDeBaza,
  reimprospateazaCursul,
  renuntaLaPreluare,
  salveazaPreturi,
  schemaCompletare,
  schemaPreturi,
  surseDePreluare,
  versiunile,
} from "./preturi.js";
import { ciorneleContului, deschideCiorna, EroareCiorna, esteCiornaGoala, gardaCiorna, schemaPentruCine, seteazaPentruCine, stergeCiorna, cePrimesteOferta, ceSchimbaTrecerea, totalDupaTrecere, treciLaOferta } from "./ciorna.js";
import { atentionarePreturi } from "./preturiBaza.js";
import { includeProduse } from "./intrareMot.js";
import { calculeazaStructura, EroareProduse, salveazaProduse, schemaProduse } from "./produse.js";
import { seteazaContor, urmatorulNumar } from "./numerotare.js";
import { filtruVizibilitateOferte, poateModificaOferta, poateVedeaOferta, ROLURI_CU_OFERTE, vedePreturiDeBaza } from "./vizibilitate.js";

// /api/oferte (S12): lista cu filtre si vizibilitate pe rol, crearea ofertei
// (antet + client -> "In lucru", numar dat la prima salvare, cele doua cursuri
// inghetate), citirea, antetul si clientul. Produsele vin la S13, preturile la
// S14, statusurile si istoricul la S15.

export const oferteRouter = Router();
oferteRouter.use(cereAutentificare);
// catalogul pentru editor (inainte de rutele cu :id)
oferteRouter.use("/catalog", catalogEditorRouter);

// S32 (M15): poarta ciornei, inaintea tuturor rutelor cu :id - ciorna o vede doar autorul ei si are doar
// produse si preturi; restul (statusuri, documente, formulare, notite...) apare dupa „Treci la ofertă”
oferteRouter.use("/:id", gardaCiorna);

// istoricul (cap. 14), notitele si atasamentele (S15)
oferteRouter.use("/:id/istoric", istoricRouter);
oferteRouter.use("/:id/documente", documenteRouter);
oferteRouter.use("/:id/formulare-bilka", formulareBilkaRouter);
oferteRouter.use("/:id", notiteRouter);

// listele de optiuni configurabile (S14): motivele completarii, sursa clientului; (S29b, M14) ordinea finisajelor
oferteRouter.get("/optiuni/:lista", async (req, res) => {
  const lista = String(req.params.lista);
  if (!(LISTE_OPTIUNI as readonly string[]).includes(lista)) {
    res.status(404).json({ eroare: "Listă necunoscută" });
    return;
  }
  res.json({ lista, optiuni: await optiunileListei(prisma, lista) });
});

const STATUSURI: StatusOferta[] = ["IN_LUCRU", "TRANSMISA", "DE_REVIZIONAT", "ACCEPTATA", "NEACCEPTATA", "AVANS_LUAT", "DE_COMANDAT", "COMANDAT"];

function dataDoar(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function dataLocalaAzi(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// ---------------------------------------------------------------- lista

const schemaFiltre = z.object({
  q: z.string().trim().optional(),
  status: z.enum(STATUSURI as [StatusOferta, ...StatusOferta[]]).optional(),
  deLa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  panaLa: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  // "toate" sau lista de id-uri separate prin virgula (Administrator)
  agent: z.string().trim().optional(),
  firmaId: z.string().trim().optional(),
  clientMultiplu: z.enum(["da"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
});

const selectLista = {
  id: true,
  serie: true,
  numar: true,
  versiune: true,
  data: true,
  status: true,
  statusLa: true,
  comandatLa: true,
  avertizareCurs: true,
  avansLei: true,
  motivCompletare: true,
  completareLaId: true,
  localitate: true,
  createdAt: true,
  updatedAt: true,
  client: { select: { id: true, nume: true, localitate: true, telefon: true, telefonNormalizat: true, telefonDublat: true } },
  utilizator: { select: { id: true, nume: true } },
  firma: { select: { id: true, denumire: true } },
  completareLa: { select: { serie: true, numar: true } },
  _count: { select: { invelitori: true, linii: true } },
} satisfies Prisma.OfertaSelect;

type RandLista = Prisma.OfertaGetPayload<{ select: typeof selectLista }>;

interface RandOferta {
  id: string;
  numarComplet: string;
  serie: string;
  numar: number;
  versiune: number;
  data: string;
  status: StatusOferta;
  statusLa: Date;
  comandatLa: Date | null;
  avertizareCurs: string | null;
  avansLei: string | null;
  client: { id: string; nume: string; localitate: string | null; telefon: string | null };
  clientMultiplu: boolean;
  // S26a (M6): semnul "fără telefon"; "telefon dublat" doar pentru Admin general
  faraTelefon: boolean;
  telefonDublat: boolean;
  agent: { id: string; nume: string };
  firma: { id: string; denumire: string };
  invelitoare: string | null;
  totalCuTvaEur: string | null;
  totalLei: string | null;
  completareLa: { numarComplet: string; motiv: string | null } | null;
  modificatLa: Date;
}

function spreRandSimplu(o: RandLista, clientiMultipli: Set<string> | null): RandOferta {
  return {
    id: o.id,
    numarComplet: numarComplet(o.serie, o.numar),
    serie: o.serie,
    numar: o.numar,
    versiune: o.versiune,
    data: dataDoar(o.data),
    status: o.status,
    statusLa: o.statusLa,
    comandatLa: o.comandatLa,
    avertizareCurs: o.avertizareCurs,
    avansLei: o.avansLei?.toString() ?? null,
    client: { id: o.client.id, nume: o.client.nume, localitate: o.localitate ?? o.client.localitate, telefon: o.client.telefon },
    clientMultiplu: clientiMultipli ? clientiMultipli.has(o.client.id) : false,
    faraTelefon: !o.client.telefon,
    telefonDublat: clientiMultipli ? o.client.telefonDublat : false,
    agent: o.utilizator,
    firma: o.firma,
    // invelitoarea si totalul vin cu produsele (S13) si preturile (S14)
    invelitoare: null as string | null,
    totalCuTvaEur: null as string | null,
    totalLei: null as string | null,
    completareLa: o.completareLa ? { numarComplet: numarComplet(o.completareLa.serie, o.completareLa.numar), motiv: o.motivCompletare } : null,
    modificatLa: o.updatedAt,
  };
}

function spreRand(o: RandLista, clientiMultipli: Set<string> | null): RandOferta & { completari: RandOferta[] } {
  return { ...spreRandSimplu(o, clientiMultipli), completari: [] };
}

// ordinea din cap. 15: cronologic descrescator indiferent de status; blocul
// "Comandat" la sfarsit, dupa data comenzii, ultima comandata prima; S26a (BUG-14):
// dupa el blocul "Neacceptata", ultimul, cronologic descrescator (o oferta revenita
// pe alt status urca la locul ei)
function ordoneaza(oferte: RandLista[]): RandLista[] {
  const dupaData = (a: RandLista, b: RandLista) => b.data.getTime() - a.data.getTime() || b.createdAt.getTime() - a.createdAt.getTime();
  const active = oferte.filter((o) => o.status !== "COMANDAT" && o.status !== "NEACCEPTATA").sort(dupaData);
  const comandate = oferte
    .filter((o) => o.status === "COMANDAT")
    .sort((a, b) => (b.comandatLa?.getTime() ?? 0) - (a.comandatLa?.getTime() ?? 0) || dupaData(a, b));
  const neacceptate = oferte.filter((o) => o.status === "NEACCEPTATA").sort(dupaData);
  return [...active, ...comandate, ...neacceptate];
}

oferteRouter.get("/", async (req, res) => {
  const u = req.utilizator!;
  const vizibilitate = filtruVizibilitateOferte(u);
  if (!vizibilitate) {
    res.status(403).json({ eroare: "Ofertele se văd prin comenzi (Etapa 5)" });
    return;
  }
  const f = schemaFiltre.parse(req.query);

  const conditii: Prisma.OfertaWhereInput[] = [vizibilitate, { curenta: true }];
  // perioada: implicit ultimele 90 de zile
  const panaLa = f.panaLa ?? dataLocalaAzi();
  const deLa = f.deLa ?? dataDoar(new Date(new Date(`${panaLa}T00:00:00Z`).getTime() - 90 * 24 * 3600 * 1000));
  conditii.push({ data: { gte: new Date(`${deLa}T00:00:00Z`), lte: new Date(`${panaLa}T00:00:00Z`) } });
  if (f.q) {
    const q = f.q;
    const cifre = normalizeazaTelefon(q);
    const numar = /^([A-Za-z]{2,3})-?(\d+)$/.exec(q);
    conditii.push({
      OR: [
        // S25 BUG-10: clientul (nume, localitate) fara diacritice
        { clientId: { in: await idsCuTextul("client", ["nume", "localitate"], q) } },
        ...(cifre.length >= 4 ? [{ client: { telefonNormalizat: { contains: cifre } } }] : []),
        ...(numar ? [{ serie: { equals: numar[1].toUpperCase() }, numar: Number(numar[2]) }] : []),
        ...(/^[A-Za-z]{2,3}$/.test(q) ? [{ serie: { equals: q.toUpperCase() } }] : []),
      ],
    });
  }
  if (u.rol === "ADMINISTRATOR") {
    // implicit ofertele lui; "toate" sau o lista de agenti ai firmei la un clic
    if (!f.agent) conditii.push({ utilizatorId: u.id });
    else if (f.agent !== "toate") conditii.push({ utilizatorId: { in: f.agent.split(",").map((s) => s.trim()).filter(Boolean) } });
  }
  if (u.rol === "ADMIN_GENERAL" && f.firmaId) conditii.push({ firmaId: f.firmaId });
  const whereFaraStatus: Prisma.OfertaWhereInput = { AND: conditii };
  const where: Prisma.OfertaWhereInput = f.status ? { AND: [...conditii, { status: f.status }] } : whereFaraStatus;

  const [toate, numaratori] = await Promise.all([
    prisma.oferta.findMany({ where, select: selectLista }),
    prisma.oferta.groupBy({ by: ["status"], where: whereFaraStatus, _count: { _all: true } }),
  ]);

  // marcajul "client cu mai multe oferte" (Admin general): acelasi client pe mai multe oferte
  // (S26a: dupa client, nu dupa telefon - clientii fara telefon nu se amesteca intre ei)
  let clientiMultipli: Set<string> | null = null;
  if (u.rol === "ADMIN_GENERAL") {
    const grupuri = await prisma.oferta.groupBy({ by: ["clientId"], where: { curenta: true, ciorna: false }, _count: { _all: true }, having: { clientId: { _count: { gt: 1 } } } });
    clientiMultipli = new Set(grupuri.map((g) => g.clientId));
  }
  let filtrate = toate;
  if (f.clientMultiplu && clientiMultipli) filtrate = toate.filter((o) => clientiMultipli!.has(o.client.id));

  // completarile apar sub oferta initiala (cand initiala e in lista), indentate
  const ids = new Set(filtrate.map((o) => o.id));
  const parinti = ordoneaza(filtrate.filter((o) => !o.completareLaId || !ids.has(o.completareLaId)));
  const copii = filtrate.filter((o) => o.completareLaId && ids.has(o.completareLaId));
  const total = parinti.length;
  const pagina = parinti.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);
  const randuri = pagina.map((o) => {
    const rand = spreRand(o, clientiMultipli);
    rand.completari = ordoneaza(copii.filter((c) => c.completareLaId === o.id)).map((c) => spreRandSimplu(c, clientiMultipli));
    return rand;
  });

  // invelitoarea si totalurile fiecarui rand afisat (cap. 15), din motor sau din rezultatul salvat la "Comandat"
  await completeazaTotaluri([...randuri, ...randuri.flatMap((r) => r.completari)]);

  const numar = (s: StatusOferta) => numaratori.find((n) => n.status === s)?._count._all ?? 0;
  res.json({
    oferte: randuri,
    total,
    page: f.page,
    pageSize: f.pageSize,
    numaratori: { total: numaratori.reduce((s, n) => s + n._count._all, 0), inLucru: numar("IN_LUCRU"), deComandat: numar("DE_COMANDAT"), comandate: numar("COMANDAT") },
    perioada: { deLa, panaLa },
  });
});

// invelitoarea (model · culoare · finisaj · grosime · mp, + pluvial / + sipca) si
// totalul cu TVA (EUR si lei) pe randurile paginii afisate
async function completeazaTotaluri(randuri: Pick<RandOferta, "id" | "invelitoare" | "totalCuTvaEur" | "totalLei">[]): Promise<void> {
  if (randuri.length === 0) return;
  const oferte = await prisma.oferta.findMany({ where: { id: { in: randuri.map((r) => r.id) } }, include: includeProduse });
  for (const o of oferte) {
    const rand = randuri.find((r) => r.id === o.id);
    if (!rand || (o.invelitori.length === 0 && o.linii.length === 0)) continue;
    const { rezultat } = await rezultatSauSalvat(o);
    if (!rezultat) continue;
    rand.totalCuTvaEur = rezultat.totaluri.documentCuTvaEur;
    rand.totalLei = rezultat.totaluri.documentTotalLei;
    const principala = o.invelitori[0];
    if (principala) {
      const mp = rezultat.cantitati.invelitori.find((c) => c.id === principala.id)?.mp;
      const p = { cod: principala.cod, denumire: principala.denumire, um: principala.um, pretBazaEur: "0", grup: principala.grup ?? undefined, familie: principala.familie ?? undefined };
      const extra = [o.invelitori.length > 1 ? `+ ${o.invelitori.length - 1} secundar${o.invelitori.length > 2 ? "e" : "ă"}` : "", o.linii.some((l) => /pluvial/i.test(l.rubrica)) ? "+ pluvial" : "", o.sipci.length > 0 ? "+ șipcă" : ""].filter(Boolean).join(" ");
      rand.invelitoare = `${numeModel(p)} · ${finisajScurt(principala.finisaj ?? undefined)} ${(principala.grosime ?? "").replace(/\s*mm$/i, "")} · ${numarRal(principala.culoare ?? undefined)}${mp ? ` · ${mp} mp` : ""}${extra ? ` ${extra}` : ""}`.replace(/\s+/g, " ").trim();
    } else {
      rand.invelitoare = `fără învelitoare · ${o.linii.length} linii`;
    }
  }
}

// ---------------------------------------------------------------- creare

const schemaAntet = z.object({
  mentiuni: z.string().trim().max(2000).nullish(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sursaClient: z.string().trim().max(200).nullish(),
  note: z.string().trim().max(4000).nullish(),
  // adresa lucrarii si localitatea stau pe oferta (migrarea 7; cap. 2b)
  adresaLucrarii: z.string().trim().max(400).nullish(),
  localitate: z.string().trim().max(200).nullish(),
});

oferteRouter.post("/", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const u = req.utilizator!;
  // S27 (BUG-15): "clientExistentId" = clientul ales din sugestiile pe nume
  const corp = z.object({ client: schemaClient, antet: schemaAntet.optional(), clientExistentId: z.string().min(1).nullish() }).parse(req.body);
  if (!u.serieOferta) {
    res.status(400).json({ eroare: "Contul nu are serie de ofertă; Administratorul o setează în Utilizatori" });
    return;
  }
  if (!u.firmaId) {
    res.status(400).json({ eroare: "Contul nu are firmă" });
    return;
  }
  let curs;
  try {
    curs = await cursulZilei();
  } catch (e) {
    if (e instanceof EroareCurs) {
      res.status(409).json({ eroare: e.message });
      return;
    }
    throw e;
  }
  const listaActiva = await prisma.listaPret.findFirst({ where: { status: "ACTIVA" }, orderBy: { activataLa: "desc" }, select: { id: true } });
  const serie = u.serieOferta;

  const oferta = await prisma.$transaction(async (tx) => {
    const { client } = await gasesteSauCreeazaClient(tx, corp.client, u, corp.clientExistentId);
    const numar = await urmatorulNumar(tx, serie);
    return tx.oferta.create({
      data: {
        firmaId: u.firmaId!,
        utilizatorId: u.id,
        serie,
        numar,
        data: new Date(`${corp.antet?.data ?? dataLocalaAzi()}T00:00:00Z`),
        clientId: client.id,
        // adresa lucrarii: din antet daca e data, altfel copiata de la client
        adresaLucrarii: corp.antet?.adresaLucrarii || corp.client.adresa,
        localitate: corp.antet?.localitate || corp.client.localitate || null,
        sursaClient: corp.antet?.sursaClient || null,
        note: corp.antet?.note || null,
        cursBnr: curs.cursBnr,
        cursAchizitie: curs.cursAchizitie,
        dataCurs: new Date(`${curs.dataCurs}T00:00:00Z`),
        sursaCurs: curs.sursaCurs,
        avertizareCurs: curs.avertizareCurs,
        listaPretId: listaActiva?.id ?? null,
        tvaPct: env.tvaPct,
        tintaTip: "ADAOS_PCT",
        tintaValoare: env.adaosTintaImplicitPct,
        creatDeId: u.id,
        modificatDeId: u.id,
      },
    });
  });
  await scrieCreare(u, "Oferta", oferta.id);
  res.status(201).json({ oferta: await detaliu(oferta.id, u) });
});

// ---------------------------------------------------------------- ciorna (S32, M15)

function raspundeEroareCiorna(res: Response, e: unknown): boolean {
  if (e instanceof EroareCiorna) {
    res.status(e.status).json({ eroare: e.message });
    return true;
  }
  if (e instanceof EroareCurs) {
    res.status(409).json({ eroare: e.message });
    return true;
  }
  return false;
}

// butonul „Ciornă”: aceleasi conturi care au „+ Ofertă nouă”; nu cere serie si nu cere client
oferteRouter.post("/ciorna", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const u = req.utilizator!;
  try {
    const { id, noua } = await deschideCiorna(u, dataLocalaAzi());
    res.status(noua ? 201 : 200).json({ oferta: await detaliu(id, u), noua });
  } catch (e) {
    if (!raspundeEroareCiorna(res, e)) throw e;
  }
});

// „Ciornele mele”: doar ale contului, doar cele cu ceva in ele; cu ce contin si cat fac
oferteRouter.get("/ciorne", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const ciorne = (await ciorneleContului(req.utilizator!)).map((c) => ({ ...c, invelitoare: null as string | null, totalCuTvaEur: null as string | null, totalLei: null as string | null }));
  await completeazaTotaluri(ciorne);
  res.json({ ciorne: ciorne.map((c) => ({ id: c.id, inceputaLa: c.inceputaLa, pentruCine: c.pentruCine, continut: c.invelitoare, totalLei: c.totalLei })), numar: ciorne.length });
});

// totalul documentului in lei (null cat oferta n-are niciun produs)
async function totalulInLei(id: string, u: Utilizator): Promise<string | null> {
  const n = (await prisma.oferta.findUniqueOrThrow({ where: { id }, select: { _count: { select: { invelitori: true, linii: true, sipci: true, zonaB: true } } } }))._count;
  if (n.invelitori + n.linii + n.sipci + n.zonaB === 0) return null;
  return (await blocPreturi(id, u)).rezultat?.totaluri.documentTotalLei ?? null;
}

// „Pentru cine e” (ruta nu se numeste „/ciorna”: „PUT /contor/CIORNA” ar nimeri in ea)
oferteRouter.put("/:id/pentru-cine", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const { pentruCine } = schemaPentruCine.parse(req.body);
  try {
    await seteazaPentruCine(r.oferta.id, req.utilizator!, pentruCine);
  } catch (e) {
    if (raspundeEroareCiorna(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// „Șterge ciorna” (ofertele nu se sterg: ruta le refuza)
oferteRouter.delete("/:id/ciorna", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  try {
    await stergeCiorna(r.oferta.id, req.utilizator!);
  } catch (e) {
    if (raspundeEroareCiorna(res, e)) return;
    throw e;
  }
  res.json({ stearsa: true });
});

// fereastra „Treci la ofertă”: ce primeste oferta (numarul urmator, data si cursul zilei), inainte de trecere - doar citire
oferteRouter.get("/:id/treci-la-oferta", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const u = req.utilizator!;
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  try {
    const trecere = await cePrimesteOferta(r.oferta.id, u, dataLocalaAzi());
    // S33, pasul scurt de dupa oprirea 4 (pct. 12): langa totalul din ciorna, cel de dupa trecere (doar citire)
    res.json({ trecere: { ...trecere, totalCiornaLei: await totalulInLei(r.oferta.id, u), totalDupaLei: await totalDupaTrecere(r.oferta.id) } });
  } catch (e) {
    if (raspundeEroareCiorna(res, e)) return;
    throw e;
  }
});

// „Treci la ofertă”: raspunsul da si totalul din ciorna langa cel de la trecere („Decizii la planul S32” pct. 8)
oferteRouter.post("/:id/treci-la-oferta", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const u = req.utilizator!;
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const corp = z.object({ client: schemaClient, antet: schemaAntet.optional(), clientExistentId: z.string().min(1).nullish() }).parse(req.body);
  const totalCiornaLei = await totalulInLei(r.oferta.id, u);
  // S33 (BUG-36): ce schimba trecerea in preturi (cursul, lista) - citit inaintea ei, pentru mentiunea de dupa
  const schimbari = await ceSchimbaTrecerea(r.oferta.id);
  try {
    await treciLaOferta(r.oferta.id, u, dataLocalaAzi(), corp);
  } catch (e) {
    if (raspundeEroareCiorna(res, e)) return;
    throw e;
  }
  await scrieCreare(u, "Oferta", r.oferta.id);
  const oferta = await detaliu(r.oferta.id, u);
  res.json({ oferta, trecere: { totalCiornaLei, totalLei: oferta.preturi.rezultat?.totaluri.documentTotalLei ?? null, ...schimbari } });
});

// ---------------------------------------------------------------- detaliu

async function detaliu(id: string, u: Utilizator) {
  const o = await prisma.oferta.findUniqueOrThrow({
    where: { id },
    include: {
      client: true,
      firma: { select: { id: true, denumire: true, cui: true, nrRegCom: true, adresa: true, telefon: true, email: true, localitate: true, judet: true } },
      utilizator: { select: { id: true, nume: true, telefon: true, email: true, serieOferta: true } },
      completareLa: { select: { id: true, serie: true, numar: true } },
      preluataDin: { select: { id: true, serie: true, numar: true } },
      montator: true,
      comanda: { select: { id: true, rezumat: true, totalCuTvaEur: true, totalLei: true, avansLei: true, restLei: true, statusLogistic: true, data: true, responsabil: { select: { nume: true } }, livrareBilka: true, livrareBilkaLocalitate: true, livrareBilkaTelefon: true, livrareBilkaLa: true, montatorExecutieNume: true, montatorExecutieTelefon: true, locatieUrl: true, ajustariPret: { select: selectAjustare } } },
      _count: { select: { notite: true, atasamente: true, istoric: true, documente: true } },
      completari: { where: { curenta: true }, select: { id: true, serie: true, numar: true, motivCompletare: true, status: true } },
      listaPret: { select: { id: true, denumire: true, status: true } },
      invelitori: { orderBy: { ordine: "asc" }, include: { panotaj: { orderBy: { ordine: "asc" } } } },
      linii: { orderBy: { ordine: "asc" }, include: { pozitii: { orderBy: { ordine: "asc" } } } },
      sipci: { orderBy: { ordine: "asc" }, include: { tronsoane: { orderBy: { ordine: "asc" } } } },
      zonaB: { orderBy: { ordine: "asc" } },
      randuriGoale: { orderBy: { ordine: "asc" } },
    },
  });
  const cuPreturi = vedePreturiDeBaza(u);
  // S33 (BUG-36): atentionarea despre preturile de baza - cate produse sunt pe preturi vechi, pe ce lista, si
  // produsele care nu mai sunt in lista activa, pe nume (fara cifre de pret: pleaca si spre Agent)
  const atentionare = await atentionarePreturi(o);
  const preturiVechi = (atentionare?.produseVechi ?? 0) > 0;
  // S30 (M13): locatia lucrarii - a ofertei pana la "Comandat"; apoi cea de pe comanda (acolo se corecteaza):
  // neschimbata = cu tot ce stia oferta (coordonate, de unde vine); corectata pe comanda = doar linkul de acolo
  const locatiaOfertei = o.locatieUrl ? { url: o.locatieUrl, lat: o.locatieLat?.toString() ?? null, lng: o.locatieLng?.toString() ?? null, sursa: o.locatieSursa, precizieM: o.locatiePrecizieM, de: o.locatieDeNume, la: o.locatieLa } : null;
  const locatieDinComanda = o.status === "COMANDAT" && o.comanda !== null;
  let locatie: typeof locatiaOfertei = locatiaOfertei;
  if (locatieDinComanda) {
    const peComanda = o.comanda!.locatieUrl;
    if (!peComanda) locatie = null;
    else if (peComanda !== o.locatieUrl) {
      const ultima = await prisma.comandaIstoric.findFirst({ where: { comandaId: o.comanda!.id, tip: "locatie" }, orderBy: { moment: "desc" }, select: { numeUtilizatorLaMoment: true, moment: true } });
      locatie = { url: peComanda, lat: null, lng: null, sursa: "COMANDA", precizieM: null, de: ultima?.numeUtilizatorLaMoment ?? null, la: ultima?.moment ?? null };
    }
  }
  // S29b (BUG-24 c, BUG-26, BUG-27): produsele din catalog ale liniilor si ale randurilor goale, in forma
  // editorului (fara preturi) - de aici isi ia editorul treapta, sistemul pluvial si culorile fiecarei linii
  // salvate, ca la redeschidere sa arate exact produsul salvat si sa nu-l schimbe pe tacute. Si cele inactive.
  const idsProduse = [...new Set([...o.linii, ...o.randuriGoale].map((x) => x.produsId).filter((x): x is string => Boolean(x)))];
  const produseCatalog = idsProduse.length > 0 ? (await prisma.produs.findMany({ where: { id: { in: idsProduse } }, select: selectProdusEditor })).map(spreProdusEditor) : [];
  const faraBaza = <T extends { pretBazaEur: unknown }>(x: T) => {
    if (cuPreturi) return x;
    const { pretBazaEur, ...rest } = x;
    void pretBazaEur;
    return rest;
  };
  return {
    id: o.id,
    // S32 (M15): ciorna nu are numar pe ecran (cel tehnic ramane in baza) si nici client (clientul tehnic)
    ciorna: o.ciorna,
    pentruCine: o.ciorna ? o.ciornaPentruCine : null,
    ciornaGoala: o.ciorna ? await esteCiornaGoala(o.id) : false,
    numarComplet: o.ciorna ? "Ciornă" : numarComplet(o.serie, o.numar),
    serie: o.serie,
    numar: o.numar,
    versiune: o.versiune,
    curenta: o.curenta,
    data: dataDoar(o.data),
    status: o.status,
    statusLa: o.statusLa,
    comandatLa: o.comandatLa,
    firma: o.firma,
    cont: o.utilizator,
    client: clientPublic(o.client),
    sursaClient: o.sursaClient,
    adresaLucrarii: o.adresaLucrarii,
    localitate: o.localitate,
    precizariZonaB: o.precizariZonaB,
    // S26a (M7): alegerea livrarii de la Bilka (null = inca nealeasa)
    livrareBilka: livrareBilkaPublic(o),
    curs: { cursBnr: o.cursBnr.toFixed(4), cursAchizitie: o.cursAchizitie.toFixed(4), dataCurs: dataDoar(o.dataCurs), sursaCurs: o.sursaCurs, avertizareCurs: o.avertizareCurs },
    listaPret: o.listaPret,
    tvaPct: o.tvaPct.toString(),
    modPrezentare: o.modPrezentare,
    discountGeneralPct: o.discountGeneralPct?.toString() ?? null,
    discountImplicitPct: o.discountImplicitPct?.toString() ?? null,
    tinta: { tip: o.tintaTip, valoare: o.tintaValoare.toString() },
    // "⚠ preturi vechi" (11.8): un pret de baza din snapshot difera de lista activa a produsului
    preturiVechi,
    atentionarePreturi: atentionare,
    preluataDin: o.preluataDin ? { id: o.preluataDin.id, numarComplet: numarComplet(o.preluataDin.serie, o.preluataDin.numar) } : null,
    // S15: avansul, montatorul / recomandarea, comanda minima, rezultatul salvat, istoricul
    avansLei: o.avansLei?.toString() ?? null,
    montator: o.montator ? { id: o.montator.id, nume: o.montator.nume, telefon: o.montator.telefon, localitate: o.montator.localitate, tip: o.montator.tip } : null,
    comisionRecomandareLei: o.comisionRecomandareLei?.toString() ?? null,
    comisionAchitat: o.comisionAchitat,
    // S26b (M8): montatorul de executie (pana la "Comandat"; apoi e al comenzii)
    montatorExecutie: o.montatorExecutieNume ? { nume: o.montatorExecutieNume, telefon: o.montatorExecutieTelefon } : null,
    comanda: o.comanda ? { ...o.comanda, totalCuTvaEur: o.comanda.totalCuTvaEur.toString(), totalLei: o.comanda.totalLei.toString(), avansLei: o.comanda.avansLei.toString(), restLei: o.comanda.restLei.toString(), data: dataDoar(o.comanda.data), responsabil: o.comanda.responsabil.nume, livrareBilka: livrareBilkaPublic(o.comanda),
          // S26b: montatorul de executie al comenzii (M8) si nota "pret ajustat pe comanda" (M5)
          montator: o.comanda.montatorExecutieNume ? { nume: o.comanda.montatorExecutieNume, telefon: o.comanda.montatorExecutieTelefon } : null,
          pretAjustat: pretAjustat(o.comanda.ajustariPret),
          ajustariPret: undefined,
        }
      : null,
    rezultatSalvatLa: o.rezultatSalvatLa,
    areIstoric: o.status !== "IN_LUCRU",
    // S31, oprirea 3 (M19): oferta a fost transmisa clientului - statusul nu mai e „În lucru” sau are un PDF marcat
    // „transmis”; la prima modificare de produse sau preturi, ecranul intreaba: varianta noua sau modifici aici
    aFostTransmisa: o.status !== "IN_LUCRU" || (await prisma.ofertaDocument.count({ where: { ofertaId: o.id, tip: { not: "FORMULAR_BILKA" }, transmisLa: { not: null } } })) > 0,
    sumeModificate: await campuriCuIstoric(o.id),
    // S31 (BUG-33 b): invelitorile salvate fara culoare - ecranul le marcheaza; opresc „Comandat” si formularul Bilka
    invelitoriFaraCuloare: o.invelitori.filter((i) => !(i.culoare ?? "").trim()).map((i) => i.id),
    // S30 (M13): locatia lucrarii si pragul de precizie al pozitiei luate cu „Ia locația de aici” (un singur loc)
    locatie,
    locatieDinComanda,
    pragLocatieM: PRAG_PRECIZIE_M,
    numaratori: { notite: o._count.notite, atasamente: o._count.atasamente, istoric: o._count.istoric, documente: o._count.documente },
    versiuni: await versiunile(o.serie, o.numar),
    grupaPct: o.grupaPct.toString(),
    completareLa: o.completareLa ? { id: o.completareLa.id, numarComplet: numarComplet(o.completareLa.serie, o.completareLa.numar) } : null,
    motivCompletare: o.motivCompletare,
    completari: o.completari.map((c) => ({ id: c.id, numarComplet: numarComplet(c.serie, c.numar), motiv: c.motivCompletare, status: c.status })),
    preluataDinId: o.preluataDinId,
    note: o.note,
    invelitori: o.invelitori.map((i) => faraBaza({ ...i, latimeTotalaM: i.latimeTotalaM.toString(), mpDirect: i.mpDirect?.toString() ?? null, panotaj: i.panotaj.map((p) => ({ ...p, lungimeM: p.lungimeM.toString() })) })),
    linii: o.linii.map((l) => faraBaza({ ...l, cantitate: l.cantitate.toString(), pretFixValoare: l.pretFixValoare?.toString() ?? null, discountPct: l.discountPct?.toString() ?? null, pozitii: l.pozitii.map((p) => ({ ...p, lungimeM: p.lungimeM.toString() })) })),
    sipci: o.sipci.map((s) => ({ ...s, latimeSipcaMm: s.latimeSipcaMm.toString(), tronsoane: s.tronsoane.map((t) => ({ ...t, lungimeSipcaM: t.lungimeSipcaM.toString(), lungimeTronsonM: t.lungimeTronsonM.toString(), distantaMm: t.distantaMm.toString() })) })),
    zonaB: o.zonaB.map((zb) => ({ ...zb, cantitate: zb.cantitate.toString(), sumaLei: zb.sumaLei.toString() })),
    // S29 (BUG-20): randurile adaugate cu "+" si lasate fara cantitate (editorul le arata goale, la locul lor)
    randuriGoale: o.randuriGoale,
    produseCatalog,
    structura: await calculeazaStructura(o.id),
    // S33 (M21 a): „preturi” = rezultatul si eroarea, ca pana acum; „compunere” = lista rubricilor de langa total
    ...(await preturiSiCompunere(o.id, u)),
    // S33, oprirea 3 (M21 d): pragul saltului de total (procente), din lista de optiuni "prag_salt_total"; null =
    // fara rand activ - mesajul de salt nu apare. Saltul il judeca ecranul, la iesirea dintr-o casuta de cantitate
    pragSaltTotal: await pragSaltTotal(prisma),
    // "Comandat" ingheata produsele, cantitatile si preturile (cap. 14); sumele,
    // montatorul, notitele si atasamentele raman ale celui care poate modifica
    poateModifica: poateModificaOferta(u, o) && o.status !== "COMANDAT",
    poateModificaSume: poateModificaOferta(u, o),
    creatDeId: o.creatDeId,
    modificatDeId: o.modificatDeId,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

async function preturiSiCompunere(id: string, u: Utilizator) {
  // S33 (M21 b): „fataDeVarianta” = pe o varianta, comparatia cu varianta din care a fost facuta
  const { compunere, fataDeVarianta, ...preturi } = await blocPreturi(id, u);
  return { preturi, compunere, fataDeVarianta };
}

async function incarcaCuDrepturi(req: Parameters<typeof oferteRouter.get>[1] extends never ? never : { params: { id?: string }; utilizator?: Utilizator }, pentruModificare: boolean) {
  const u = req.utilizator!;
  const o = await prisma.oferta.findUnique({ where: { id: req.params.id ?? "" }, select: { id: true, utilizatorId: true, firmaId: true, status: true } });
  if (!o) return { eroare: { status: 404, mesaj: "Oferta nu există" } };
  if (!poateVedeaOferta(u, o)) return { eroare: { status: 403, mesaj: "Nu ai acces la această ofertă" } };
  if (pentruModificare && !poateModificaOferta(u, o)) return { eroare: { status: 403, mesaj: "Doar cine a făcut oferta și Administratorul firmei o pot modifica" } };
  if (pentruModificare && o.status === "COMANDAT") return { eroare: { status: 409, mesaj: "Oferta e comandată: produsele, cantitățile, prețurile, antetul și clientul sunt înghețate; se mai pot schimba avansul, montatorul, notițele și atașamentele (cap. 14)" } };
  return { oferta: o };
}

oferteRouter.get("/:id", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// antetul: data, sursa clientului, note (S12); restul campurilor la S14-S15
oferteRouter.put("/:id/antet", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const date = schemaAntet.parse(req.body);
  const u = req.utilizator!;
  const inainte = await prisma.oferta.findUniqueOrThrow({ where: { id: r.oferta.id }, select: { data: true, sursaClient: true, note: true, adresaLucrarii: true, localitate: true } });
  const dupa = {
    data: date.data ? new Date(`${date.data}T00:00:00Z`) : inainte.data,
    sursaClient: date.sursaClient === undefined ? inainte.sursaClient : date.sursaClient || null,
    note: date.note === undefined ? inainte.note : date.note || null,
    adresaLucrarii: date.adresaLucrarii === undefined ? inainte.adresaLucrarii : date.adresaLucrarii || null,
    localitate: date.localitate === undefined ? inainte.localitate : date.localitate || null,
  };
  await prisma.oferta.update({ where: { id: r.oferta.id }, data: { ...dupa, modificatDeId: u.id } });
  await scrieModificari(u, "Oferta", r.oferta.id, ["data", "sursaClient", "note", "adresaLucrarii", "localitate"], inainte, dupa);
  await scrieIstoric(prisma, r.oferta, u, diferenteCampuri("antet", ["data", "sursaClient", "note", "adresaLucrarii", "localitate"], inainte, dupa), date.mentiuni);
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// clientul ofertei: datele lui (baza comuna) sau, la alt telefon existent,
// legarea de clientul existent
oferteRouter.put("/:id/client", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const date = schemaClient.parse(req.body);
  // S26a (M6): raspunsul la propunerea de legare - "leaga" (acelasi client) / "pastreaza" (client nou, telefon dublat)
  const { mentiuni, legare, clientExistentId } = z.object({ mentiuni: z.string().trim().max(2000).nullish(), legare: z.enum(["leaga", "pastreaza"]).optional(), clientExistentId: z.string().min(1).nullish() }).parse(req.body);
  const u = req.utilizator!;
  const inainte = await prisma.oferta.findUniqueOrThrow({ where: { id: r.oferta.id }, select: { clientId: true, client: { select: { nume: true, telefon: true, adresa: true, localitate: true } } } });
  // un refuz (EroareClient: propunerea de legare, numar existent) ajunge la raspuns prin middleware-ul de erori
  await prisma.$transaction(async (tx) => {
    const client = { id: await clientulOfertei(tx, inainte.clientId, date, legare, u, clientExistentId) };
    if (client.id !== inainte.clientId) {
      await tx.oferta.update({ where: { id: r.oferta.id }, data: { clientId: client.id, modificatDeId: u.id } });
      await tx.jurnalIntrare.create({ data: { utilizatorId: u.id, numeUtilizatorLaMoment: u.nume, entitate: "Oferta", entitateId: r.oferta.id, actiune: "modificare", camp: "clientId", valoareInainte: inainte.clientId, valoareDupa: client.id } });
    }
    // istoricul (cap. 14): clientul schimbat sau datele lui modificate
    const dupa = await tx.client.findUniqueOrThrow({ where: { id: client.id }, select: { nume: true, telefon: true, adresa: true, localitate: true } });
    const textClient = (c: { nume: string; telefon: string | null; adresa: string; localitate: string | null }) => [c.nume, c.telefon, c.adresa, c.localitate].filter(Boolean).join(" · ");
    if (textClient(inainte.client) !== textClient(dupa)) await scrieIstoric(tx, r.oferta, u, [{ tip: "client", camp: "client", inainte: textClient(inainte.client), dupa: textClient(dupa) }], mentiuni);
  });
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// ------------------------------------------------------------- preturi (S14)

function raspundeEroarePreturi(res: Response, e: unknown): boolean {
  if (e instanceof EroareGarda) {
    res.status(409).json({ eroare: e.message, liniiSubAchizitie: e.linii });
    return true;
  }
  if (e instanceof EroarePreturi) {
    res.status(e.status).json({ eroare: e.message });
    return true;
  }
  if (e instanceof EroareCurs) {
    res.status(409).json({ eroare: e.message });
    return true;
  }
  return false;
}

// tinta, modul de prezentare, preturile fixe si discounturile pe linie (cap. 11);
// garda refuza cu 409 si liniile vinovate, fara sa salveze nimic
oferteRouter.put("/:id/preturi", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const date = schemaPreturi.parse(req.body);
  const campuriPret = ["tintaTip", "tintaValoare", "modPrezentare", "discountGeneralPct", "discountImplicitPct"];
  const stare = () => prisma.oferta.findUniqueOrThrow({ where: { id: r.oferta.id }, select: { tintaTip: true, tintaValoare: true, modPrezentare: true, discountGeneralPct: true, discountImplicitPct: true, linii: { orderBy: { ordine: "asc" } } } });
  const inainte = await stare();
  try {
    await salveazaPreturi(r.oferta.id, date, req.utilizator!);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  const dupa = await stare();
  await scrieIstoric(prisma, r.oferta, req.utilizator!, [...diferenteCampuri("pret", campuriPret, inainte, dupa), ...diferenteProduse(produsePentruIstoric(inainte.linii), produsePentruIstoric(dupa.linii))], date.mentiuni);
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// 11.7: "Creeaza varianta" - versiune noua sub acelasi numar
oferteRouter.post("/:id/varianta", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  const id = await creeazaVarianta(r.oferta.id, u);
  await scrieCreare(u, "Oferta", id);
  res.status(201).json({ oferta: await detaliu(id, u) });
});

// versiunea curenta a numarului (cea acceptata o va face automat S15)
oferteRouter.put("/:id/curenta", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  await faCurenta(r.oferta.id, req.utilizator!);
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// 11.11: "Preia preturi din oferta ..." - ofertele vizibile contului, cu produse
oferteRouter.get("/:id/surse-preluare", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  res.json({ oferte: await surseDePreluare(req.utilizator!, r.oferta.id, q) });
});

oferteRouter.post("/:id/preia-preturi", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const { sursaId } = z.object({ sursaId: z.string().min(1) }).parse(req.body);
  try {
    await preiaPreturiDinOferta(r.oferta.id, sursaId, req.utilizator!);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

oferteRouter.post("/:id/renunta-preluare", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const { tinta } = z.object({ tinta: z.object({ tip: z.enum(["ADAOS_PCT", "TOTAL_CU_TVA_LEI"]), valoare: z.string().trim().regex(/^-?\d+([.,]\d+)?$/) }) }).parse(req.body);
  try {
    await renuntaLaPreluare(r.oferta.id, tinta, req.utilizator!);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// cap. 2b: "Completare la aceasta oferta" - oferta noua, legata de cea initiala
oferteRouter.post("/:id/completare", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  if (!poateModificaOferta(u, r.oferta)) {
    res.status(403).json({ eroare: "Completarea o face cine a făcut oferta inițială sau Administratorul firmei" });
    return;
  }
  const date = schemaCompletare.parse(req.body);
  let id: string;
  try {
    id = await creeazaCompletare(r.oferta.id, date, u);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  await scrieCreare(u, "Oferta", id);
  res.status(201).json({ oferta: await detaliu(id, u) });
});

// 11.8: "Reimprospateaza cursul" cat e "In lucru"
oferteRouter.post("/:id/curs", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  try {
    await reimprospateazaCursul(r.oferta.id, req.utilizator!);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// "⚠ preturi vechi · recalculeaza": snapshot-urile de baza din lista activa
oferteRouter.post("/:id/recalculeaza-preturi", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  try {
    await recalculeazaPreturiDeBaza(r.oferta.id, req.utilizator!);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// ------------------------------------------------------------- S15: statusuri, montator, legare, copie

// cap. 14: cele 8 statusuri, orice ordine, cu istoric; "Comandat" ireversibil
oferteRouter.put("/:id/status", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  if (!poateModificaOferta(u, r.oferta)) {
    res.status(403).json({ eroare: "Statusul îl schimbă cine a făcut oferta și Administratorul firmei" });
    return;
  }
  const date = schemaStatus.parse(req.body);
  try {
    await schimbaStatus(r.oferta.id, date, u);
  } catch (e) {
    if (e instanceof EroareStatus) {
      // S26a: ce lipseste, pe campuri (telefonul clientului, alegerea livrarii de la Bilka)
      res.status(e.status).json({ eroare: e.message, motive: e.motive, ...(e.campuri.length > 0 ? { campuri: e.campuri } : {}) });
      return;
    }
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// S26a (MODIFICAREA M7): alegerea livrarii de la Bilka se poate schimba cat oferta nu e "Comandat"
// (formularele generate inainte raman in lista, marcate; ecranul cere regenerarea), cu istoric;
// dupa "Comandat" se schimba pe comanda
oferteRouter.put("/:id/livrare-bilka", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  if (!poateModificaOferta(u, r.oferta)) {
    res.status(403).json({ eroare: "Livrarea de la Bilka o alege cine a făcut oferta și Administratorul firmei" });
    return;
  }
  if (r.oferta.status === "COMANDAT") {
    res.status(409).json({ eroare: "Oferta e comandată: livrarea de la Bilka se schimbă pe comandă (Administrator sau Gestiune)" });
    return;
  }
  const date = schemaSchimbareLivrareBilka.parse(req.body);
  const inainte = await prisma.oferta.findUniqueOrThrow({ where: { id: r.oferta.id }, select: { livrareBilka: true, livrareBilkaLocalitate: true, livrareBilkaTelefon: true } });
  const dupa = valoriLivrareBilka(date);
  if (!aceeasiLivrareBilka(inainte, dupa)) {
    await prisma.$transaction(async (tx) => {
      await tx.oferta.update({ where: { id: r.oferta.id }, data: { ...dupa, livrareBilkaLa: new Date(), modificatDeId: u.id } });
      await scrieIstoric(tx, r.oferta, u, [{ tip: "livrare", camp: "livrareBilka", inainte: descriereLivrareBilka(inainte), dupa: descriereLivrareBilka(dupa) }], date.mentiuni);
    });
  }
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// cap. 12: montatorul / recomandarea si comisionul, oricand (si dupa "Comandat"), cu istoric
oferteRouter.put("/:id/montator", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  if (!poateModificaOferta(u, r.oferta)) {
    res.status(403).json({ eroare: "Montatorul și comisionul le schimbă cine a făcut oferta și Administratorul lui" });
    return;
  }
  const date = schemaMontatorOferta.parse(req.body);
  try {
    await seteazaMontatorOferta(r.oferta.id, date, u);
  } catch (e) {
    if (e instanceof EroareMontator) {
      res.status(e.status).json({ eroare: e.message });
      return;
    }
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// cap. 2b "sau ulterior": legarea unei oferte existente ca completare (si dupa comanda)
oferteRouter.put("/:id/completare-la", async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  if (!poateModificaOferta(u, r.oferta)) {
    res.status(403).json({ eroare: "Legarea o face cine a făcut oferta și Administratorul lui" });
    return;
  }
  const date = schemaLegare.parse(req.body);
  try {
    await leagaCaCompletare(r.oferta.id, date, u);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  res.json({ oferta: await detaliu(r.oferta.id, u) });
});

// cap. 15 (meniul ⋯): "copiaza oferta" - oferta noua cu aceleasi produse si preturi
oferteRouter.post("/:id/copie", cereRol(...ROLURI_CU_OFERTE), async (req, res) => {
  const r = await incarcaCuDrepturi(req, false);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const u = req.utilizator!;
  const corp = z.object({ client: schemaClient.optional() }).parse(req.body ?? {});
  let id: string;
  try {
    id = await copiazaOferta(r.oferta.id, u, corp.client);
  } catch (e) {
    if (raspundeEroarePreturi(res, e)) return;
    throw e;
  }
  await scrieCreare(u, "Oferta", id);
  res.status(201).json({ oferta: await detaliu(id, u) });
});

// S30 (MODIFICAREA M13; FISA-NOTITE-SCHITA §3): locatia lucrarii, pe oferta - un link de harta lipit sau
// coordonate scrise ("text"), pozitia aparatului ("gps", cu precizia ei; peste prag nu se salveaza) ori
// stergerea ("sterge"). O scrie cine poate modifica oferta, pana la "Comandat"; apoi e a comenzii. Cine si
// cand raman pe oferta; istoricul ofertei o noteaza dupa regula generala (de la "Transmisă").
const schemaLocatieOferta = z
  .object({
    text: z.string().trim().min(1).max(2100).optional(),
    gps: z.object({ lat: z.number(), lng: z.number(), precizieM: z.number() }).optional(),
    sterge: z.literal(true).optional(),
    mentiuni: z.string().trim().max(2000).nullish(),
  })
  .strict();

oferteRouter.put("/:id/locatie", async (req, res) => {
  const u = req.utilizator!;
  const o = await prisma.oferta.findUnique({ where: { id: String(req.params.id ?? "") }, select: { id: true, utilizatorId: true, firmaId: true, status: true, locatieUrl: true, locatieLat: true, locatieLng: true, locatieSursa: true, locatiePrecizieM: true } });
  if (!o) {
    res.status(404).json({ eroare: "Oferta nu există" });
    return;
  }
  if (!poateVedeaOferta(u, o)) {
    res.status(403).json({ eroare: "Nu ai acces la această ofertă" });
    return;
  }
  if (!poateModificaOferta(u, o)) {
    res.status(403).json({ eroare: "Locația lucrării o scrie cine a făcut oferta și Administratorul firmei" });
    return;
  }
  if (o.status === "COMANDAT") {
    res.status(409).json({ eroare: "Oferta e comandată: locația lucrării e a comenzii și se corectează din comandă (caseta „Livrare și facturare”)" });
    return;
  }
  const date = schemaLocatieOferta.parse(req.body);
  const refuz = (mesaj: string) => res.status(400).json({ eroare: mesaj, campuri: [{ camp: "locatie", eticheta: "Locația lucrării", mesaj }] });
  if ([date.text, date.gps, date.sterge].filter((x) => x !== undefined).length !== 1) {
    refuz("Locația: trimite un link de hartă sau coordonate, poziția aparatului ori ștergerea — una singură");
    return;
  }
  let noua: { locatieUrl: string | null; locatieLat: number | null; locatieLng: number | null; locatieSursa: string | null; locatiePrecizieM: number | null } = FARA_LOCATIE;
  let avertizare: string | null = null;
  if (date.text !== undefined) {
    const citit = interpreteazaLocatia(date.text);
    if (citit.fel === "refuz") {
      refuz(citit.mesaj);
      return;
    }
    if (citit.fel === "link") noua = { locatieUrl: citit.url, locatieLat: null, locatieLng: null, locatieSursa: "LINK", locatiePrecizieM: null };
    else {
      noua = { locatieUrl: citit.url, locatieLat: citit.lat, locatieLng: citit.lng, locatieSursa: "COORDONATE", locatiePrecizieM: null };
      avertizare = citit.avertizare;
    }
  } else if (date.gps !== undefined) {
    const p = verificaPozitia(date.gps);
    if (!p.ok) {
      refuz(p.mesaj);
      return;
    }
    noua = { locatieUrl: p.url, locatieLat: p.lat, locatieLng: p.lng, locatieSursa: "GPS", locatiePrecizieM: p.precizieM };
    avertizare = p.avertizare;
  }
  const descrie = (l: typeof noua | typeof o) => descriereLocatie({ url: l.locatieUrl, lat: l.locatieLat, lng: l.locatieLng, sursa: l.locatieSursa, precizieM: l.locatiePrecizieM });
  const [inainte, dupa] = [descrie(o), descrie(noua)];
  // aceeasi locatie trimisa din nou: nimic de scris (nici cine / cand, nici istoric)
  if (inainte !== dupa) {
    await prisma.oferta.update({ where: { id: o.id }, data: { ...noua, locatieDeNume: noua.locatieUrl ? u.nume : null, locatieLa: noua.locatieUrl ? new Date() : null, modificatDeId: u.id } });
    await scrieModificari(u, "Oferta", o.id, ["locatieUrl", "locatieLat", "locatieLng", "locatieSursa", "locatiePrecizieM"], o, noua);
    await scrieIstoric(prisma, o, u, [{ tip: "locatie", camp: "locatie", inainte, dupa }], date.mentiuni);
  }
  res.json({ oferta: await detaliu(o.id, u), avertizare });
});

// zona produselor (cap. 3-10): salvare automata cu snapshot, apoi structura din motor
oferteRouter.put("/:id/produse", async (req, res) => {
  const r = await incarcaCuDrepturi(req, true);
  if (r.eroare) {
    res.status(r.eroare.status).json({ eroare: r.eroare.mesaj });
    return;
  }
  const date = schemaProduse.parse(req.body);
  const liniile = () => prisma.ofertaLinie.findMany({ where: { ofertaId: r.oferta.id }, orderBy: { ordine: "asc" } });
  const inainte = r.oferta.status === "IN_LUCRU" ? [] : await liniile();
  try {
    await salveazaProduse(r.oferta.id, date, req.utilizator!);
  } catch (e) {
    if (e instanceof EroareProduse) {
      res.status(e.status).json({ eroare: e.message });
      return;
    }
    throw e;
  }
  // istoricul (cap. 14): produse adaugate / scoase, cantitati schimbate - de la "Transmisa"
  if (r.oferta.status !== "IN_LUCRU") await scrieIstoric(prisma, r.oferta, req.utilizator!, diferenteProduse(produsePentruIstoric(inainte), produsePentruIstoric(await liniile())), date.mentiuni);
  res.json({ oferta: await detaliu(r.oferta.id, req.utilizator!) });
});

// contorul unei serii poate porni de la un numar dat (Admin general), cu jurnal
oferteRouter.put("/contor/:serie", cereRol("ADMIN_GENERAL"), async (req, res) => {
  const serie = z.string().regex(/^[A-Z]{2,3}$/).parse(req.params.serie);
  const { ultimulNumar } = z.object({ ultimulNumar: z.number().int().min(0) }).parse(req.body);
  try {
    await seteazaContor(serie, ultimulNumar, req.utilizator!);
  } catch (e) {
    res.status(409).json({ eroare: e instanceof Error ? e.message : String(e) });
    return;
  }
  res.json({ serie, ultimulNumar });
});

oferteRouter.get("/contor/:serie", cereRol("ADMIN_GENERAL"), async (req, res) => {
  const serie = z.string().regex(/^[A-Z]{2,3}$/).parse(req.params.serie);
  const contor = await prisma.contorSerie.findUnique({ where: { serie } });
  res.json({ serie, ultimulNumar: contor?.ultimulNumar ?? 0 });
});
