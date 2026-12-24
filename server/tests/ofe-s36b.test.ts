import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { incarcaOptiuniListe } from "../src/modules/adm/optiuniListe.js";
import { inchideBrowserPdf } from "../src/modules/ofe/documente/pdf.js";
import { asiguraCatalogBilka } from "./catalogTest.js";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";
import { corpDinEtalon, preturiDinEtalon, puneCursulEtalonului } from "./etalonApi.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S36, oprirea 0 - BUG-41 (docs/CERERI-BUG-S25.md; docs/FISA-SERVER.md, cap. 10, pct. 49.1):
// locul unui fisier (PDF, formular, aviz, nota de retur, atasament) e tinut in baza asa cum
// l-a scris sistemul pe care rula softul: la birou (Windows) cu "\", pe server (Linux) cu "/".
// Softul trebuie sa gaseasca fisierul oricum ar fi scris locul lui, pe orice sistem - altfel,
// dupa mutarea datelor pe server, niciun document facut la birou nu s-ar mai deschide.
// Datele nu se rescriu: se schimba doar citirea, in cele cinci locuri in care se deschide un
// fisier numit in baza. Un loc care ar iesi din folderul de date e refuzat.

const app = creeazaApp();
const S = "-s36b@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${S}`, admin1: `admin1${S}`, agent1: `agent1${S}` };
const CLIENT = { nume: "Client Loc Fișier", telefon: "0730000362", adresa: "Str. Locului 1", localitate: "Focșani" };
type Agent = Awaited<ReturnType<typeof autentificaAgent>>;

function dataLocala(delta = 0): string {
  const d = new Date(Date.now() + delta * 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

async function ia(agent: Agent, url: string) {
  return agent.get(url).buffer(true).parse((res, cb) => {
    const bucati: Buffer[] = [];
    res.on("data", (b: Buffer) => bucati.push(b));
    res.on("end", () => cb(null, Buffer.concat(bucati)));
  });
}

const caWindows = (loc: string) => loc.split(/[\\/]+/).join("\\");
const caLinux = (loc: string) => loc.split(/[\\/]+/).join("/");

let ofertaId: string;
let comandaId: string;
let documentOferta: string;
let documentComanda: string;
let atasamentOferta: string;
let atasamentComanda: string;
const CONTINUT_OFERTA = Buffer.from("schița acoperișului — atașament de ofertă");
const CONTINUT_COMANDA = Buffer.from("dovada plății — atașament de comandă");

beforeAll(async () => {
  const adminGeneral = await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  await asiguraCatalogBilka(adminGeneral);
  await incarcaOptiuniListe(prisma);
  const firma = (await prisma.firma.create({ data: { denumire: "Firma Loc Fișier SRL", cui: "RO362", nrRegCom: "J362/1/2026", adresa: "Str. Locului 1", telefon: "0700000362", email: `f1${S}` } })).id;
  const admin1 = await creeazaUtilizatorTest(EMAIL.admin1, "ADMINISTRATOR", { firmaId: firma, serieOferta: "LFA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent1, "AGENT", { firmaId: firma, administratorId: admin1.id, serieOferta: "LFG", adaosProcent: 1 });
  for (const d of [dataLocala(0), dataLocala(-1)]) {
    await prisma.cursValutar.upsert({ where: { data_moneda: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR" } }, update: { curs: "5.3485" }, create: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  }

  const agent = await autentificaAgent(app, EMAIL.agent1);
  const { body } = await agent.post("/api/oferte").send({ client: CLIENT }).expect(201);
  ofertaId = body.oferta.id as string;
  const e = citesteEtalon("E01");
  const rp = await agent.put(`/api/oferte/${ofertaId}/produse`).send(await corpDinEtalon(e));
  expect(rp.status, JSON.stringify(rp.body)).toBe(200);
  await puneCursulEtalonului(ofertaId, e);
  const r = await agent.put(`/api/oferte/${ofertaId}/preturi`).send(preturiDinEtalon(e, rp.body.oferta.linii));
  expect(r.status, JSON.stringify(r.body)).toBe(200);

  const pdf = await agent.post(`/api/oferte/${ofertaId}/documente`).send({ tip: "OFERTA" });
  expect(pdf.status, JSON.stringify(pdf.body)).toBe(201);
  documentOferta = pdf.body.document.id as string;
  const ao = await agent.post(`/api/oferte/${ofertaId}/atasamente`).attach("fisier", CONTINUT_OFERTA, "schiță acoperiș.txt");
  expect(ao.status, JSON.stringify(ao.body)).toBe(201);
  atasamentOferta = ao.body.atasament.id as string;

  await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "TRANSMISA" }).expect(200);
  await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "DE_COMANDAT", livrareBilka: { tip: "DEPOZIT" } }).expect(200);
  const c = await agent.put(`/api/oferte/${ofertaId}/status`).send({ status: "COMANDAT", livrareBilka: { tip: "DEPOZIT" } });
  expect(c.status, JSON.stringify(c.body)).toBe(200);
  comandaId = (await prisma.comanda.findUniqueOrThrow({ where: { ofertaId } })).id;
  const tf = await agent.post(`/api/comenzi/${comandaId}/documente`).send({ tip: "TABEL_FACTURARE" });
  expect(tf.status, JSON.stringify(tf.body)).toBe(201);
  documentComanda = tf.body.document.id as string;
  const ac = await agent.post(`/api/comenzi/${comandaId}/atasamente`).attach("fisier", CONTINUT_COMANDA, "dovada plății.txt");
  expect(ac.status, JSON.stringify(ac.body)).toBe(201);
  atasamentComanda = ac.body.atasament.id as string;
}, 300_000);

afterAll(async () => {
  await inchideBrowserPdf();
  await prisma.$disconnect();
});

describe("BUG-41 — locul din bază, citit la fel pe Windows și pe Linux", () => {
  it("același fișier, oricum ar fi scris locul: cu „\\”, cu „/” sau amestecat — și cu regulile Linux-ului, și cu ale Windows-ului", async () => {
    const { caleInDate } = await import("../src/lib/fisiereDate.js");
    // pe Linux (serverul): locul scris la birou, cu "\", duce la fisierul din folderul de date
    for (const loc of ["oferte\\ab-12\\documente\\DMG-0001-oferta.pdf", "oferte/ab-12/documente/DMG-0001-oferta.pdf", "oferte\\ab-12/documente\\DMG-0001-oferta.pdf"]) {
      expect(caleInDate(loc, "/srv/ofertare/date", path.posix)).toBe("/srv/ofertare/date/oferte/ab-12/documente/DMG-0001-oferta.pdf");
      expect(caleInDate(loc, "D:\\SOFT\\server\\data", path.win32)).toBe("D:\\SOFT\\server\\data\\oferte\\ab-12\\documente\\DMG-0001-oferta.pdf");
    }
    // un nume cu spatii, diacritice si puncte ramane cum e
    expect(caleInDate("comenzi\\c1\\3f2a-dovada plății v1.2.txt", "/date", path.posix)).toBe("/date/comenzi/c1/3f2a-dovada plății v1.2.txt");
    // pe sistemul pe care ruleaza testul, cu folderul de date al testelor
    expect(caleInDate("oferte\\x\\a.pdf")).toBe(path.resolve(env.dateDir, "oferte", "x", "a.pdf"));
    expect(caleInDate("oferte/x/a.pdf")).toBe(path.resolve(env.dateDir, "oferte", "x", "a.pdf"));
  });

  it("un loc care ar ieși din folderul de date e refuzat: „..”, cale absolută, literă de disc, loc gol", async () => {
    const { caleInDate, EroareLocFisier } = await import("../src/lib/fisiereDate.js");
    const rele = ["..\\..\\.env", "../../.env", "oferte/../../.env", "oferte\\..\\..\\.env", "oferte/x/..", "/etc/passwd", "\\\\server\\share\\a.pdf", "\\Windows\\win.ini", "C:\\Windows\\win.ini", "c:/Windows/win.ini", "", ".", "/"];
    for (const loc of rele) {
      for (const p of [path.posix, path.win32]) {
        expect(() => caleInDate(loc, p === path.posix ? "/srv/date" : "D:\\date", p), `${JSON.stringify(loc)} (${p === path.posix ? "Linux" : "Windows"})`).toThrow(EroareLocFisier);
      }
    }
  });

  // cele cinci locuri in care softul deschide un fisier numit in baza
  const LOCURI: { nume: string; url: () => string; rand: () => Promise<{ fisier: string }>; scrie: (fisier: string) => Promise<unknown>; continut?: Buffer }[] = [
    { nume: "documentul ofertei", url: () => `/api/oferte/${ofertaId}/documente/${documentOferta}`, rand: () => prisma.ofertaDocument.findUniqueOrThrow({ where: { id: documentOferta } }), scrie: (fisier) => prisma.ofertaDocument.update({ where: { id: documentOferta }, data: { fisier } }) },
    { nume: "atașamentul ofertei (notițe)", url: () => `/api/oferte/${ofertaId}/atasamente/${atasamentOferta}`, rand: () => prisma.ofertaAtasament.findUniqueOrThrow({ where: { id: atasamentOferta } }), scrie: (fisier) => prisma.ofertaAtasament.update({ where: { id: atasamentOferta }, data: { fisier } }), continut: CONTINUT_OFERTA },
    { nume: "atașamentul comenzii", url: () => `/api/comenzi/${comandaId}/atasamente/${atasamentComanda}`, rand: () => prisma.comandaAtasament.findUniqueOrThrow({ where: { id: atasamentComanda } }), scrie: (fisier) => prisma.comandaAtasament.update({ where: { id: atasamentComanda }, data: { fisier } }), continut: CONTINUT_COMANDA },
    { nume: "atașamentul ofertei, citit prin comandă", url: () => `/api/comenzi/${comandaId}/atasamente-oferta/${atasamentOferta}`, rand: () => prisma.ofertaAtasament.findUniqueOrThrow({ where: { id: atasamentOferta } }), scrie: (fisier) => prisma.ofertaAtasament.update({ where: { id: atasamentOferta }, data: { fisier } }), continut: CONTINUT_OFERTA },
    { nume: "documentul comenzii", url: () => `/api/comenzi/${comandaId}/documente/${documentComanda}`, rand: () => prisma.ofertaDocument.findUniqueOrThrow({ where: { id: documentComanda } }), scrie: (fisier) => prisma.ofertaDocument.update({ where: { id: documentComanda }, data: { fisier } }) },
  ];

  for (const loc of LOCURI) {
    it(`${loc.nume}: se descarcă și cu locul scris ca pe Windows, și cu locul scris ca pe Linux; un loc cu „..” e refuzat`, async () => {
      const agent = await autentificaAgent(app, EMAIL.agent1);
      const initial = (await loc.rand()).fisier;
      const peDisc = await fs.readFile(path.join(env.dateDir, ...initial.split(/[\\/]+/)));
      try {
        for (const scriere of [caWindows(initial), caLinux(initial)]) {
          await loc.scrie(scriere);
          const r = await ia(agent, loc.url());
          expect(r.status, `locul ${JSON.stringify(scriere)}`).toBe(200);
          expect(Buffer.compare(r.body as Buffer, peDisc), `locul ${JSON.stringify(scriere)}`).toBe(0);
          if (loc.continut) expect(Buffer.compare(r.body as Buffer, loc.continut)).toBe(0);
        }
        // fisierul .env al softului e la un pas de folderul de date: un loc care urca nu trebuie urmat
        for (const rau of ["..\\.env", "../.env", `${caLinux(initial)}/../../../../.env`, path.resolve(env.dateDir, "..", ".env")]) {
          await loc.scrie(rau);
          const r = await ia(agent, loc.url());
          expect(r.status, `locul ${JSON.stringify(rau)}`).toBe(404);
          expect(JSON.parse((r.body as Buffer).toString("utf8"))).toEqual({ eroare: "Fișierul nu există" });
        }
      } finally {
        await loc.scrie(initial);
      }
    }, 60_000);
  }

  it("în soft nu mai rămâne niciun loc care lipește direct folderul de date de locul din bază", async () => {
    const radacina = path.resolve(import.meta.dirname, "../src/modules");
    const gasite: string[] = [];
    const cauta = async (folder: string) => {
      for (const e of await fs.readdir(folder, { withFileTypes: true })) {
        const cale = path.join(folder, e.name);
        if (e.isDirectory()) await cauta(cale);
        else if (e.name.endsWith(".ts")) {
          const randuri = (await fs.readFile(cale, "utf8")).split("\n");
          randuri.forEach((r, i) => {
            if (/path\.(join|resolve)\(env\.dateDir,\s*[a-zA-Z]+\.fisier\b/.test(r)) gasite.push(`${path.relative(radacina, cale)}:${i + 1}`);
          });
        }
      }
    };
    await cauta(radacina);
    expect(gasite).toEqual([]);
  });
});
