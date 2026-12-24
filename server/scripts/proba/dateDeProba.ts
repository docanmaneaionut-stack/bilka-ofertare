import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RolUtilizator, Utilizator } from "@prisma/client";
import { creeazaApp } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";
import { env } from "../../src/env.js";
import { LUNGIME_MINIMA_PAROLA, hashParola } from "../../src/modules/accounts/auth.js";
import { inchideSesiunile } from "../../src/modules/accounts/session.js";
import { incarcaCorespondentaFormularBilka } from "../../src/modules/adm/corespondentaFormular.js";
import { incarcaOptiuniListe } from "../../src/modules/adm/optiuniListe.js";
import { CATEGORII_OFERTA_IMPLICITE } from "../../src/modules/cat/categoriiImplicite.js";
import { EroareCurs, cursulZilei, salveazaCursuri } from "../../src/modules/curs/serviciu.js";
import { type FisierIncarcat, analizeazaImport } from "../../src/modules/imp/analiza.js";
import { confirmaImport } from "../../src/modules/imp/aplicare.js";
import { activeazaLista } from "../../src/modules/lp/liste.js";
import type { IntrareOferta, RezultatOferta } from "../../src/modules/mot/tipuri.js";
// constructia ofertelor-model e CEA DIN TESTE (aceleasi functii), ca totalurile sa fie cele ale etaloanelor
import { citesteEtalon, compara, raport, spreAsteptat } from "../../tests/etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "../../tests/etalonApi.js";
import { SEMN_FIRMA_DE_PROBA as SEMN, Sesiune, citesteOfertaLunga, creeazaOfertaLunga } from "./masoara-b.mjs";

// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4, „date-de-proba”; „Decizii la planul S34” pct. 4, 9): DATELE DE PROBA.
// Pune intr-o baza GOALA (cu migrarile aplicate) tot ce ii trebuie unei instalari de proba, fara niciun rand din
// datele reale: listele din seed, contul de proba al lui Ionut si contul de rezerva, catalogul Bilka din
// docs/import/Bilka (importat si activat), doua firme de proba cu conturi pe roluri si cu sablonul de referinta al
// formularului Bilka (cel din depozit), cinci oferte-model cu totalurile etaloanelor si oferta lunga a probei.
// Aceleasi date la birou (rularea de referinta) si pe server, ca cifrele probei sa se poata compara.
//
// Refuza: pe o baza care are deja clienti, oferte, comenzi, firme sau conturi (deci si a doua rulare); in afara
// productiei, pe o baza sau pe un folder de date fara „test” in nume - asa nu ajunge niciodata pe baza de lucru.
//
// Parolele: nu se afiseaza si nu se scriu in baza decat criptate. Parola contului de masuratoare vine din variabila
// de mediu PROBA_PAROLA; parolele de inceput ale celorlalte conturi se scriu, la cerere, intr-un fisier nou
// (PROBA_FISIER_PAROLE), citibil doar de cine ruleaza; contul de rezerva primeste o parola pe care n-o arata nimeni.

export const SEMN_FIRMA_DE_PROBA: string = SEMN;
export const OFERTE_MODEL = ["E01", "E02", "E04", "E08", "E12"] as const;

export const FIRME_DE_PROBA = [
  { denumire: `Acoperișuri Demo SRL ${SEMN}`, cui: "RO00000018", nrRegCom: "J39/1/2026", adresa: "Str. Probei nr. 1", localitate: "Focșani", judet: "Vrancea", telefon: "0700000001", email: "firma1@proba.local" },
  { denumire: `Țiglă Demo Construct SRL ${SEMN}`, cui: "RO00000026", nrRegCom: "J39/2/2026", adresa: "Str. Probei nr. 2", localitate: "Focșani", judet: "Vrancea", telefon: "0700000002", email: "firma2@proba.local" },
] as const;

export interface ContDeProba {
  email: string;
  nume: string;
  rol: RolUtilizator;
  // a cata firma de proba (null = fara firma fixa)
  firma: 0 | 1 | null;
  serie?: string;
  adaosProcent?: number;
  // e-mailul administratorului sub care lucreaza
  sub?: string;
  // contul cu care lucreaza scriptul de masurare (parola lui vine din PROBA_PAROLA)
  masuratoare?: true;
}

export const CONTURI_DE_PROBA: readonly ContDeProba[] = [
  { email: "administrator1@proba.local", nume: "Administrator Probă 1", rol: "ADMINISTRATOR", firma: 0, serie: "DMA", adaosProcent: 1 },
  { email: "agent1@proba.local", nume: "Agent Probă 1", rol: "AGENT", firma: 0, serie: "DMG", adaosProcent: 1, sub: "administrator1@proba.local", masuratoare: true },
  { email: "colaborator1@proba.local", nume: "Colaborator Probă 1", rol: "COLABORATOR", firma: 0, serie: "DMC", adaosProcent: 5, sub: "administrator1@proba.local" },
  { email: "administrator2@proba.local", nume: "Administrator Probă 2", rol: "ADMINISTRATOR", firma: 1, serie: "DNA", adaosProcent: 1 },
  { email: "agent2@proba.local", nume: "Agent Probă 2", rol: "AGENT", firma: 1, serie: "DNG", adaosProcent: 1, sub: "administrator2@proba.local" },
  { email: "contabilitate@proba.local", nume: "Contabilitate Probă", rol: "CONTABILITATE", firma: null },
  { email: "gestiune@proba.local", nume: "Gestiune Probă", rol: "GESTIUNE", firma: null },
];

export const EMAIL_ADMIN_IMPLICIT = "admin-general@proba.local";
const EMAIL_REZERVA_IMPLICIT = "rezerva@proba.local";

// cele 14 fisiere ale catalogului Bilka (docs/import/Bilka), ca la importul din Zona tehnica
const FOLDER_CATALOG = fileURLToPath(new URL("../../../docs/import/Bilka/", import.meta.url));
const FISIERE_CATALOG = ["01-rezidential.csv", "02-auxiliare.csv", "03-04-pluvial.csv", "04b-pluvial-aluzinc.csv", "05-retro-faltuita.csv", "06-industrial.csv", "07-sipca-gard.csv", "08-accesorii-speciale-2ml.csv", "09-accesorii-speciale-ml.csv", "variante-profil.csv", "culori-finisaj-grosime.csv", "garantii-finisaj-grosime.csv", "liste-implicite-oferta.csv", "trepte-desfasurata.csv"];
// sablonul de referinta al formularului Bilka: cel din depozit, acelasi pe orice masina
const SABLON_DE_REFERINTA = fileURLToPath(new URL("../../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM", import.meta.url));

export class EroareDateDeProba extends Error {}

export function numeleBazei(url: string): { baza: string; schema: string; text: string } {
  const u = new URL(url);
  const baza = decodeURIComponent(u.pathname.replace(/^\//, ""));
  const schema = u.searchParams.get("schema") ?? "public";
  return { baza, schema, text: `${baza} · schema ${schema}` };
}

// „1 client”, „3 oferte”, „21 de oferte”
function cate(n: number, unu: string, multe: string): string {
  if (n === 1) return `1 ${unu}`;
  const rest = n % 100;
  return rest >= 2 && rest <= 19 ? `${n} ${multe}` : `${n} de ${multe}`;
}

export interface Numaratori {
  clienti: number;
  oferte: number;
  comenzi: number;
  firme: number;
  conturi: number;
}

export function motiveDeRefuz(o: { baza: string; schema: string; productie: boolean; numaratori: Numaratori; dateDir?: string; fisierParole?: string | null; existaFisier?: (cale: string) => boolean }): string[] {
  const motive: string[] = [];
  if (!o.productie && !/test/i.test(o.baza) && !/test/i.test(o.schema)) {
    motive.push(`baza „${o.baza} · schema ${o.schema}” nu are „test” în nume: în afara producției, datele de probă se pun doar pe o bază de test`);
  }
  if (!o.productie && o.dateDir !== undefined && !/test/i.test(o.dateDir)) motive.push("folderul de date nu are „test” în nume: în afara producției, datele de probă își țin fișierele doar într-un folder de test");
  const n = o.numaratori;
  if (n.clienti > 0) motive.push(`baza are deja ${cate(n.clienti, "client", "clienți")}`);
  if (n.oferte > 0) motive.push(`baza are deja ${cate(n.oferte, "ofertă", "oferte")}`);
  if (n.comenzi > 0) motive.push(`baza are deja ${cate(n.comenzi, "comandă", "comenzi")}`);
  if (n.firme > 0) motive.push(`baza are deja ${cate(n.firme, "firmă", "firme")}`);
  if (n.conturi > 0) motive.push(`baza are deja ${cate(n.conturi, "cont", "conturi")}`);
  if (o.fisierParole) {
    if (!path.isAbsolute(o.fisierParole)) motive.push("fișierul de parole (PROBA_FISIER_PAROLE) se dă cu calea întreagă");
    else if ((o.existaFisier ?? existsSync)(o.fisierParole)) motive.push("fișierul de parole (PROBA_FISIER_PAROLE) există deja: nu îl suprascriu");
  }
  return motive;
}

const parolaAleatoare = (): string => randomBytes(18).toString("base64url");

export interface OptiuniDateDeProba {
  // parola contului de masuratoare (PROBA_PAROLA); fara ea, contul primeste o parola aleatoare
  parolaMasuratoare?: string | null;
  // fisier NOU in care se scriu parolele de inceput ale conturilor (PROBA_FISIER_PAROLE); fara el nu se scriu nicaieri
  fisierParole?: string | null;
  // e-mailul contului de proba al lui Ionut (PROBA_ADMIN_EMAIL)
  emailAdmin?: string | null;
  spune?: (rand: string) => void;
}

async function creeazaCont(date: { email: string; nume: string; rol: RolUtilizator; parola: string; parolaTrebuieSchimbata: boolean; extra?: Record<string, unknown> }, creatDe?: Utilizator): Promise<Utilizator> {
  const cont = await prisma.utilizator.create({ data: { nume: date.nume, email: date.email, parolaHash: await hashParola(date.parola), rol: date.rol, parolaTrebuieSchimbata: date.parolaTrebuieSchimbata, ...date.extra } });
  const autor = creatDe ?? cont;
  await prisma.jurnalIntrare.create({ data: { utilizatorId: autor.id, numeUtilizatorLaMoment: autor.nume, entitate: "Utilizator", entitateId: cont.id, actiune: "creare_date_de_proba" } });
  return cont;
}

export async function creeazaDateleDeProba(optiuni: OptiuniDateDeProba = {}): Promise<void> {
  const spune = optiuni.spune ?? ((rand: string) => console.log(rand));
  const nume = numeleBazei(env.databaseUrl);
  spune(`Baza: ${nume.text}`);
  const emailAdmin = (optiuni.emailAdmin ?? EMAIL_ADMIN_IMPLICIT).trim().toLowerCase();
  const emailRezerva = (env.adminRezervaEmail || EMAIL_REZERVA_IMPLICIT).trim().toLowerCase();
  const fisierParole = optiuni.fisierParole?.trim() || null;

  // ---- cand refuza: inainte de orice scriere
  const numaratori: Numaratori = { clienti: await prisma.client.count(), oferte: await prisma.oferta.count(), comenzi: await prisma.comanda.count(), firme: await prisma.firma.count(), conturi: await prisma.utilizator.count() };
  const motive = motiveDeRefuz({ ...nume, productie: env.productie, numaratori, dateDir: path.resolve(env.dateDir), fisierParole });
  if (optiuni.parolaMasuratoare && optiuni.parolaMasuratoare.length < LUNGIME_MINIMA_PAROLA) motive.push(`parola contului de măsurătoare (PROBA_PAROLA) are sub ${LUNGIME_MINIMA_PAROLA} caractere`);
  if (emailAdmin === emailRezerva || CONTURI_DE_PROBA.some((c) => c.email === emailAdmin || c.email === emailRezerva)) motive.push("e-mailul contului de probă al lui Ionuț și cel al contului de rezervă trebuie să fie altele decât ale conturilor de probă");
  if (motive.length > 0) throw new EroareDateDeProba(`datele de probă se pun doar pe o bază goală — ${motive.join("; ")}.`);

  // ---- listele din seed
  for (const c of CATEGORII_OFERTA_IMPLICITE) await prisma.categorieOferta.upsert({ where: { denumire: c.denumire }, update: {}, create: c });
  const optiuniListe = await incarcaOptiuniListe(prisma);
  const corespondente = await incarcaCorespondentaFormularBilka(prisma);
  spune(`Listele din seed: ${CATEGORII_OFERTA_IMPLICITE.length} categorii de ofertă, ${optiuniListe} valori în listele de opțiuni, ${corespondente} rânduri în corespondența formularului Bilka.`);

  // ---- contul de rezerva (parola aleatoare, pe care n-o arata nimeni) si contul de proba al lui Ionut
  const parole = new Map<string, string>();
  const parolaRezerva = parolaAleatoare();
  const rezerva = await creeazaCont({ email: emailRezerva, nume: "Admin de rezervă (probă)", rol: "ADMIN_GENERAL", parola: parolaRezerva, parolaTrebuieSchimbata: false });
  parole.set(emailAdmin, parolaAleatoare());
  await creeazaCont({ email: emailAdmin, nume: "Admin general (probă)", rol: "ADMIN_GENERAL", parola: parole.get(emailAdmin)!, parolaTrebuieSchimbata: true }, rezerva);
  spune("Conturi de Admin general: contul de probă al lui Ionuț (parola de început trebuie schimbată) și contul de rezervă.");

  // ---- catalogul Bilka: importat din docs/import/Bilka si activat, ca din Zona tehnica -> Import
  const compartiment = await prisma.compartiment.create({ data: { denumire: "Bilka", codScurt: "BIL", tip: "FURNIZOR", moneda: "EUR", modPret: "LISTA_ACHIZITIE", formatImport: "bilka-v1" } });
  const fisiere: FisierIncarcat[] = FISIERE_CATALOG.map((f) => ({ nume: f, continut: readFileSync(path.join(FOLDER_CATALOG, f)) }));
  const propunere = await analizeazaImport({ compartimentId: compartiment.id, fisiere, utilizator: rezerva });
  const confirmata = await confirmaImport({ propunereId: propunere.id, denumire: "Bilka v10 — date de probă", valabilaDeLa: new Date("2026-09-01"), utilizator: rezerva });
  const lista = await prisma.listaPret.findUniqueOrThrow({ where: { id: confirmata.listaPretId! } });
  if (lista.status !== "ACTIVA") await activeazaLista(lista.id, rezerva);
  spune(`Catalogul Bilka: ${await prisma.produs.count({ where: { compartimentId: compartiment.id } })} produse, lista de preț „${lista.denumire}” activă; ${await prisma.listaImplicitaOferta.count()} rânduri în listele implicite.`);

  // ---- firmele de proba si conturile pe roluri
  const firme = [];
  for (const f of FIRME_DE_PROBA) firme.push(await prisma.firma.create({ data: { ...f } }));
  const dupaEmail = new Map<string, Utilizator>();
  for (const c of CONTURI_DE_PROBA) {
    const parola = c.masuratoare && optiuni.parolaMasuratoare ? optiuni.parolaMasuratoare : parolaAleatoare();
    parole.set(c.email, parola);
    const cont = await creeazaCont(
      {
        email: c.email,
        nume: c.nume,
        rol: c.rol,
        parola,
        // contul de masuratoare e folosit de un script, nu de un om: nu are ce parola schimba la prima intrare
        parolaTrebuieSchimbata: !c.masuratoare,
        extra: {
          ...(c.firma !== null ? { firmaId: firme[c.firma].id } : { accesGeneralFirme: true }),
          ...(c.serie ? { serieOferta: c.serie } : {}),
          ...(c.adaosProcent !== undefined ? { adaosProcent: c.adaosProcent } : {}),
          ...(c.sub ? { administratorId: dupaEmail.get(c.sub)!.id } : {}),
        },
      },
      rezerva,
    );
    dupaEmail.set(c.email, cont);
  }
  spune(`Firme de probă: ${firme.length}. Conturi de probă: ${CONTURI_DE_PROBA.length}, pe rolurile ${[...new Set(CONTURI_DE_PROBA.map((c) => c.rol))].join(", ")}.`);

  // ---- parolele de inceput: doar in fisierul cerut (nou, citibil doar de cine ruleaza); niciodata pe ecran
  const masuratoare = CONTURI_DE_PROBA.find((c) => c.masuratoare)!;
  if (fisierParole) {
    const randuri = [
      "# Parole de început — DATE DE PROBĂ. Fiecare cont își schimbă parola la prima intrare.",
      "# După ce le-ai notat, șterge fișierul. Coloane: e-mail, parola de început, rol.",
      `${emailAdmin}\t${parole.get(emailAdmin)}\tADMIN_GENERAL`,
      ...CONTURI_DE_PROBA.filter((c) => !c.masuratoare).map((c) => `${c.email}\t${parole.get(c.email)}\t${c.rol}`),
    ];
    writeFileSync(fisierParole, `${randuri.join("\n")}\n`, { mode: 0o600, flag: "wx" });
    spune("Parolele de început sunt scrise în fișierul cerut prin PROBA_FISIER_PAROLE (nu și pe ecran).");
  } else {
    spune("Parolele de început nu au fost scrise nicăieri (lipsește PROBA_FISIER_PAROLE): conturile de probă nu au parolă cunoscută.");
  }
  spune(optiuni.parolaMasuratoare ? `Contul de măsurătoare: ${masuratoare.email}, cu parola dată prin PROBA_PAROLA.` : `Contul de măsurătoare (${masuratoare.email}) a primit o parolă aleatoare: fără PROBA_PAROLA, măsurătoarea nu poate intra cu el.`);

  // ---- cursul: ofertele au nevoie de un curs. Cel din tabel sau cel preluat de la BNR; fara internet, unul de proba
  try {
    await cursulZilei();
  } catch (e) {
    if (!(e instanceof EroareCurs)) throw e;
    const ieri = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() - 86_400_000));
    await salveazaCursuri([{ data: ieri, curs: "5.0000", sursa: "date de probă" }]);
    spune("Cursul BNR nu a putut fi preluat: am pus un curs de probă (5,0000), marcat „date de probă”.");
  }

  // ---- ofertele: facute prin aplicatie, ca din ecran (aplicatia pornita aici, pe o adresa locala)
  const server = creeazaApp().listen(0, "127.0.0.1");
  await new Promise<void>((gata) => server.once("listening", gata));
  try {
    const adresa = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const intra = async (email: string, parola: string) => {
      const s = new Sesiune(adresa);
      await s.intra(email, parola);
      return s;
    };
    const caRezerva = await intra(emailRezerva, parolaRezerva);
    const caAgent = await intra(masuratoare.email, parole.get(masuratoare.email)!);
    const caAdministrator = await intra(masuratoare.sub!, parole.get(masuratoare.sub!)!);

    // sablonul formularului Bilka: cel de referinta din depozit, incarcat ca din Zona tehnica -> Firme
    const sablon = readFileSync(SABLON_DE_REFERINTA);
    for (const f of firme) {
      const formular = new FormData();
      formular.append("sablon", new Blob([sablon]), path.basename(SABLON_DE_REFERINTA));
      await caRezerva.vrea(200, "POST", `/api/adm/con/firme/${f.id}/sablon-bilka`, undefined, { formular });
    }
    spune(`Șablonul formularului Bilka: cel de referință din depozit (${path.basename(SABLON_DE_REFERINTA)}), la ambele firme.`);

    // ofertele-model, cu totalurile etaloanelor la zero diferenta (aceeasi constructie ca in teste)
    for (const [k, id] of OFERTE_MODEL.entries()) {
      const e = citesteEtalon(id);
      const client = { nume: `Client model ${id} — ${e.titlu.slice(0, 60)}`, telefon: `07000001${String(k + 1).padStart(2, "0")}`, adresa: `Str. Model nr. ${k + 1}`, localitate: "Focșani" };
      const { corp: creata } = await caAgent.vrea(201, "POST", "/api/oferte", { client });
      const ofertaId = creata.oferta.id as string;
      const { corp: cuProduse } = await caAgent.vrea(200, "PUT", `/api/oferte/${ofertaId}/produse`, await corpDinEtalon(e));
      await puneCursulEtalonului(ofertaId, e);
      await caAgent.vrea(200, "PUT", `/api/oferte/${ofertaId}/preturi`, preturiDinEtalon(e, cuProduse.oferta.linii));
      // cifrele intregi le citeste Administratorul firmei
      const { corp: citita } = await caAdministrator.vrea(200, "GET", `/api/oferte/${ofertaId}`);
      const rezultat = citita.oferta.preturi.rezultat as RezultatOferta | null;
      if (!rezultat) throw new EroareDateDeProba(`oferta-model ${id} nu a putut fi calculată`);
      const asteptat = { ...e.asteptat } as Record<string, unknown>;
      delete asteptat.mp_invelitori;
      delete asteptat.sipci;
      for (const cheie of Object.keys(asteptat)) if (cheie.startsWith("lucrare_")) delete asteptat[cheie];
      const diferente = compara(asteptat, spreAsteptat(rezultat, { modPrezentare: e.intrari.mod_prezentare } as IntrareOferta));
      if (diferente.length > 0) throw new EroareDateDeProba(`oferta-model ${id} NU are cifrele etalonului:\n${raport(id, "date de probă", diferente)}`);
      spune(`Oferta-model ${id}: total ${rezultat.totaluri.documentTotalLei} lei — ca în etalon (zero diferențe).`);
    }

    // oferta lunga a probei (aceeasi pe care o face si scriptul de masurare, din acelasi fisier)
    const definitie = citesteOfertaLunga();
    const lunga = await creeazaOfertaLunga(caAgent, definitie);
    spune(`Oferta lungă a probei: ${lunga.linii} linii, cu supliment.`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((gata) => server.close(() => gata()));
  }
  spune("Datele de probă sunt puse.");
}

// inchide legaturile la baza, ca programul sa se poata opri
export async function inchideDateleDeProba(): Promise<void> {
  await inchideSesiunile().catch(() => undefined);
  await prisma.$disconnect();
}
