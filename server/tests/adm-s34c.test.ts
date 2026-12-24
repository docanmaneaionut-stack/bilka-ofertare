import { execSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { verificaParola } from "../src/modules/accounts/auth.js";
import { CONTURI_DE_PROBA, FIRME_DE_PROBA, OFERTE_MODEL, SEMN_FIRMA_DE_PROBA, motiveDeRefuz, numeleBazei } from "../scripts/proba/dateDeProba.js";
import { EroareProba, RULARI_INCALZIRE, RULARI_MASURATE, SEMN_FIRMA_DE_PROBA as SEMN_IN_MASURATOARE, citesteOfertaLunga, esteFirmaDeProba, parseazaArgumente, statistici, tabel } from "../scripts/proba/masoara-b.mjs";
import { citesteEtalon } from "./etalon/incarcaEtalon.js";

// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4: M1, „date-de-proba”; „Decizii la planul S34” pct. 4, 9):
//   - DATELE DE PROBA (`npm run date-de-proba`): doua firme de proba, conturi pe roluri, contul de proba al lui
//     Ionut (Admin general, parola de inceput aleatoare, „trebuie schimbata”), contul de rezerva, catalogul Bilka
//     importat si activ, listele din seed, cinci oferte-model cu totalurile etaloanelor si oferta lunga a probei.
//     Refuza pe o baza care nu e goala si, in afara productiei, pe o baza fara „test” in nume.
//   - SCRIPTUL DE MASURARE (scripts/proba/masoara-b.mjs): cifrele (median, al 95-lea procent), parola niciodata
//     in linia de comanda, doar conturi ale firmelor de proba.
// Scriptul de date e rulat aici ca program, pe o SCHEMA A LUI (test_date_proba) din baza de test - nu pe schema
// suitei -, cu un folder de date al lui (ca testul restaurarii, pe test_restore).

const SCHEMA = "test_date_proba";
const AICI = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(AICI, "..");
const SABLON_DE_REFERINTA = path.resolve(AICI, "../../docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM");
const DATE_DIR = path.join(SERVER, "data-test", "s34c-date-de-proba");
const FISIER_PAROLE = path.join(SERVER, "data-test", "s34c-parole-de-inceput.txt");
const PAROLA_MASURATOARE = "parola-de-masuratoare-s34c-7Kq2";
const EMAIL_ADMIN = "ionut-proba-s34c@exemplu.local";

let url: string;
// numele bazei de test, din adresa ei (la birou `ofertare_dev`; pe server, altul)
let numeBaza: string;
let baza: PrismaClient;

interface Rulare {
  cod: number | null;
  iesire: string;
}

function ruleaza(mediuInPlus: Record<string, string> = {}): Promise<Rulare> {
  return new Promise((gata) => {
    const copil = spawn(process.execPath, ["--import", "tsx", "scripts/date-de-proba.ts"], {
      cwd: SERVER,
      env: { ...process.env, DATABASE_URL: url, DATE_DIR, PROBA_PAROLA: PAROLA_MASURATOARE, PROBA_FISIER_PAROLE: FISIER_PAROLE, PROBA_ADMIN_EMAIL: EMAIL_ADMIN, ...mediuInPlus },
    });
    let iesire = "";
    copil.stdout.on("data", (d: Buffer) => (iesire += d.toString("utf8")));
    copil.stderr.on("data", (d: Buffer) => (iesire += d.toString("utf8")));
    copil.on("close", (cod) => gata({ cod, iesire }));
  });
}

let prima: Rulare;

beforeAll(async () => {
  const u = new URL(process.env.DATABASE_URL!);
  if (!/test/i.test(u.pathname) && !/test/i.test(u.searchParams.get("schema") ?? "")) throw new Error("Refuz: testul merge doar pe baza de test");
  u.searchParams.set("schema", SCHEMA);
  url = u.toString();
  numeBaza = decodeURIComponent(u.pathname.replace(/^\//, ""));
  // schema testului: migrarile la zi, apoi goala (ca la testul restaurarii)
  execSync("npx prisma migrate deploy", { stdio: "pipe", cwd: SERVER, env: { ...process.env, DATABASE_URL: url } });
  const pool = new pg.Pool({ connectionString: url });
  try {
    const { rows } = await pool.query<{ tablename: string }>(`SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename <> '_prisma_migrations'`, [SCHEMA]);
    if (rows.length) await pool.query(`TRUNCATE TABLE ${rows.map((r) => `"${SCHEMA}"."${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  } finally {
    await pool.end();
  }
  rmSync(DATE_DIR, { recursive: true, force: true });
  rmSync(FISIER_PAROLE, { force: true });
  mkdirSync(DATE_DIR, { recursive: true });
  baza = new PrismaClient({ datasources: { db: { url } } });
  // cursul zilei, ca rularea sa nu depinda de internet (ca in celelalte teste)
  const zi = (delta: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + delta * 86_400_000));
  for (const d of [zi(0), zi(-1)]) await baza.cursValutar.create({ data: { data: new Date(`${d}T00:00:00Z`), moneda: "EUR", curs: "5.3485", sursa: "test" } });
  prima = await ruleaza();
}, 600_000);

afterAll(async () => {
  await baza?.$disconnect();
  rmSync(FISIER_PAROLE, { force: true });
});

describe("S34 — date-de-proba: când refuză", () => {
  const gol = { clienti: 0, oferte: 0, comenzi: 0, firme: 0, conturi: 0 };

  it("numele bazei se arată fără utilizator și fără parolă", () => {
    expect(numeleBazei("postgresql://cineva:parola-secreta@gazda:5432/ofertare_dev?schema=test_proba")).toEqual({ baza: "ofertare_dev", schema: "test_proba", text: "ofertare_dev · schema test_proba" });
    expect(numeleBazei("postgresql://cineva:parola-secreta@gazda:5432/ofertare").text).toBe("ofertare · schema public");
    expect(JSON.stringify(numeleBazei("postgresql://cineva:parola-secreta@gazda:5432/ofertare"))).not.toMatch(/cineva|parola-secreta|gazda/);
  });

  it("pe o bază goală, cu „test” în nume: nimic de obiectat", () => {
    expect(motiveDeRefuz({ baza: "ofertare_dev", schema: "test_proba", productie: false, numaratori: gol })).toEqual([]);
    expect(motiveDeRefuz({ baza: "ofertare_test", schema: "public", productie: false, numaratori: gol })).toEqual([]);
  });

  it("în afara producției, pe o bază fără „test” în nume — baza de lucru de la birou — refuză", () => {
    const motive = motiveDeRefuz({ baza: "ofertare_dev", schema: "public", productie: false, numaratori: gol });
    expect(motive).toEqual(["baza „ofertare_dev · schema public” nu are „test” în nume: în afara producției, datele de probă se pun doar pe o bază de test"]);
  });

  it("în producție (serverul) numele nu contează — dar baza trebuie să fie goală", () => {
    expect(motiveDeRefuz({ baza: "ofertare", schema: "public", productie: true, numaratori: gol })).toEqual([]);
    expect(motiveDeRefuz({ baza: "ofertare", schema: "public", productie: true, numaratori: { ...gol, oferte: 3 } })).toEqual(["baza are deja 3 oferte"]);
  });

  it("pe o bază cu clienți, oferte sau comenzi refuză — la fel cu firme sau conturi", () => {
    const cu = (n: Partial<typeof gol>) => motiveDeRefuz({ baza: "x_test", schema: "public", productie: false, numaratori: { ...gol, ...n } });
    expect(cu({ clienti: 1 })).toEqual(["baza are deja 1 client"]);
    expect(cu({ oferte: 21 })).toEqual(["baza are deja 21 de oferte"]);
    expect(cu({ comenzi: 2 })).toEqual(["baza are deja 2 comenzi"]);
    expect(cu({ firme: 1 })).toEqual(["baza are deja 1 firmă"]);
    expect(cu({ conturi: 4 })).toEqual(["baza are deja 4 conturi"]);
    expect(cu({ clienti: 5, oferte: 7, comenzi: 1, firme: 2, conturi: 9 })).toHaveLength(5);
  });
});

describe("S34 — date-de-proba: ce creează, pe o bază goală de test", () => {
  it("rularea reușește și spune pe ce bază lucrează — fără utilizator și parolă", () => {
    expect(prima.cod, prima.iesire).toBe(0);
    expect(prima.iesire).toContain(`Baza: ${numeBaza} · schema ${SCHEMA}`);
    expect(numeleBazei(url)).toEqual({ baza: numeBaza, schema: SCHEMA, text: `${numeBaza} · schema ${SCHEMA}` });
    const u = new URL(url);
    if (u.password) expect(prima.iesire).not.toContain(u.password);
    expect(prima.iesire).not.toContain("postgresql://");
    expect(prima.iesire).toContain("Datele de probă sunt puse.");
  });

  it("două firme de probă, purtând semnul după care le recunoaște scriptul de măsurare", async () => {
    const firme = await baza.firma.findMany({ orderBy: { denumire: "asc" } });
    expect(firme.map((f) => f.denumire).sort()).toEqual(FIRME_DE_PROBA.map((f) => f.denumire).sort());
    expect(firme).toHaveLength(2);
    for (const f of firme) expect(f.denumire).toContain(SEMN_FIRMA_DE_PROBA);
    expect(SEMN_FIRMA_DE_PROBA).toBe("(firmă de probă)");
    expect(SEMN_IN_MASURATOARE).toBe(SEMN_FIRMA_DE_PROBA);
  });

  it("conturi de probă pe roluri, cu serii la cele care fac oferte", async () => {
    const conturi = await baza.utilizator.findMany({ include: { firma: true } });
    const dupaEmail = new Map(conturi.map((c) => [c.email, c]));
    for (const c of CONTURI_DE_PROBA) {
      const cont = dupaEmail.get(c.email);
      expect(cont, c.email).toBeDefined();
      expect(cont!.rol, c.email).toBe(c.rol);
      expect(cont!.firma?.denumire ?? null, c.email).toBe(c.firma === null ? null : FIRME_DE_PROBA[c.firma].denumire);
      expect(cont!.serieOferta, c.email).toBe(c.serie ?? null);
    }
    expect(new Set(conturi.map((c) => c.rol))).toEqual(new Set(["ADMIN_GENERAL", "ADMINISTRATOR", "AGENT", "COLABORATOR", "CONTABILITATE", "GESTIUNE"]));
    // conturile de proba + contul lui Ionut + contul de rezerva
    expect(conturi).toHaveLength(CONTURI_DE_PROBA.length + 2);
    // agentul si colaboratorul lucreaza sub administratorul firmei lor
    const admin1 = conturi.find((c) => c.rol === "ADMINISTRATOR" && c.firma?.denumire === FIRME_DE_PROBA[0].denumire)!;
    for (const c of conturi.filter((x) => (x.rol === "AGENT" || x.rol === "COLABORATOR") && x.firmaId === admin1.firmaId)) expect(c.administratorId).toBe(admin1.id);
  });

  it("contul de probă al lui Ionuț: Admin general, parolă de început aleatoare, „trebuie schimbată”", async () => {
    const cont = await baza.utilizator.findUniqueOrThrow({ where: { email: EMAIL_ADMIN } });
    expect(cont.rol).toBe("ADMIN_GENERAL");
    expect(cont.parolaTrebuieSchimbata).toBe(true);
    expect(cont.activ).toBe(true);
    // parola de inceput e in fisierul cerut, si doar acolo
    const randul = readFileSync(FISIER_PAROLE, "utf8").split(/\r?\n/).find((r) => r.startsWith(`${EMAIL_ADMIN}\t`));
    expect(randul).toBeDefined();
    const parola = randul!.split("\t")[1];
    expect(parola.length).toBeGreaterThanOrEqual(20);
    expect(await verificaParola(parola, cont.parolaHash)).toBe(true);
  });

  it("contul de rezervă cerut de seed: Admin general, cu parolă aleatoare pe care n-o arată nimeni", async () => {
    const rezerva = await baza.utilizator.findUniqueOrThrow({ where: { email: process.env.ADMIN_REZERVA_EMAIL! } });
    expect(rezerva.rol).toBe("ADMIN_GENERAL");
    expect(rezerva.parolaHash).toMatch(/^\$2[aby]\$/);
    expect(readFileSync(FISIER_PAROLE, "utf8")).not.toContain(rezerva.email);
  });

  it("parolele de început nu rămân nicăieri în clar: nici în ieșirea rulării, nici în bază", async () => {
    const parole = readFileSync(FISIER_PAROLE, "utf8").split(/\r?\n/).filter((r) => r.includes("\t") && !r.startsWith("#")).map((r) => r.split("\t")[1]);
    // toate conturile, in afara de cel de rezerva si de cel de masuratoare
    expect(parole).toHaveLength(CONTURI_DE_PROBA.length + 1 - 1);
    expect(new Set(parole).size).toBe(parole.length);
    for (const p of [...parole, PAROLA_MASURATOARE]) expect(prima.iesire.includes(p), "o parolă a ajuns în ieșirea rulării").toBe(false);
    const conturi = await baza.utilizator.findMany();
    for (const c of conturi) expect(c.parolaHash, c.email).toMatch(/^\$2[aby]\$\d\d\$.{53}$/);
    const totBazaConturi = JSON.stringify(conturi);
    for (const p of [...parole, PAROLA_MASURATOARE]) expect(totBazaConturi.includes(p)).toBe(false);
    // parola de masuratoare (data prin mediul comenzii) e a contului de masuratoare si nu ajunge in fisier
    const masuratoare = conturi.find((c) => c.email === CONTURI_DE_PROBA.find((x) => x.masuratoare)!.email)!;
    expect(await verificaParola(PAROLA_MASURATOARE, masuratoare.parolaHash)).toBe(true);
    expect(masuratoare.parolaTrebuieSchimbata).toBe(false);
    expect(readFileSync(FISIER_PAROLE, "utf8")).not.toContain(PAROLA_MASURATOARE);
    // celelalte conturi de proba trebuie sa-si schimbe parola la prima intrare
    for (const c of conturi.filter((x) => x.email !== masuratoare.email && x.email !== process.env.ADMIN_REZERVA_EMAIL)) expect(c.parolaTrebuieSchimbata, c.email).toBe(true);
  });

  it("catalogul Bilka e importat din docs/import/Bilka și e activ; listele din seed și listele implicite sunt la locul lor", async () => {
    const compartiment = await baza.compartiment.findFirstOrThrow({ where: { denumire: "Bilka" } });
    expect(await baza.produs.count({ where: { compartimentId: compartiment.id } })).toBeGreaterThanOrEqual(3425);
    expect(await baza.produs.count({ where: { compartimentId: compartiment.id, activ: true } })).toBeGreaterThan(3000);
    expect(await baza.pretListaProdus.count({ where: { listaPret: { status: "ACTIVA" } } })).toBeGreaterThan(3000);
    const liste = await baza.listaPret.findMany({ where: { compartimentId: compartiment.id } });
    expect(liste.filter((l) => l.status === "ACTIVA")).toHaveLength(1);
    expect(await baza.categorieOferta.count()).toBeGreaterThan(0);
    expect(await baza.optiuneLista.count()).toBeGreaterThan(0);
    expect(await baza.corespondentaFormularBilka.count()).toBeGreaterThan(0);
    expect(await baza.listaImplicitaOferta.count()).toBeGreaterThan(0);
  });

  it("șablonul formularului Bilka al firmelor e cel de referință din depozit, nu cel din folderul de date al instanței de lucru", async () => {
    const referinta = createHash("sha256").update(readFileSync(SABLON_DE_REFERINTA)).digest("hex");
    const firme = await baza.firma.findMany();
    for (const f of firme) {
      expect(f.sablonBilka, f.denumire).toBe(`sabloane-bilka/${f.id}.xlsm`);
      expect(createHash("sha256").update(readFileSync(path.join(DATE_DIR, f.sablonBilka!))).digest("hex"), f.denumire).toBe(referinta);
      expect(f.sablonBilkaVersiune, f.denumire).toMatch(/^Formular comanda v10 {4}03\.06\.2026\.XLSM/);
    }
  });

  it("ofertele-model au totalurile etaloanelor, la zero diferență", async () => {
    expect(OFERTE_MODEL.length).toBeGreaterThanOrEqual(3);
    expect(OFERTE_MODEL.length).toBeLessThanOrEqual(5);
    // Comparatia cifra cu cifra o face scriptul insusi, cu aceleasi functii ca testele ofertelor-model
    // (tests/ofe-preturi.test.ts), prin aplicatie: la orice diferenta se opreste cu eroare. Aici: rularea a reusit,
    // a spus totalul fiecarui etalon, iar ofertele din baza au intrarile etalonului (liniile, cursul, tinta).
    for (const id of OFERTE_MODEL) {
      const e = citesteEtalon(id);
      const asteptat = e.asteptat.totaluri as Record<string, string>;
      expect(prima.iesire).toContain(`Oferta-model ${id}: total ${asteptat.document_total_lei} lei — ca în etalon (zero diferențe).`);
      const oferta = await baza.oferta.findFirstOrThrow({ where: { client: { nume: { startsWith: `Client model ${id} ` } } }, include: { _count: { select: { linii: true } }, utilizator: true } });
      expect(oferta._count.linii, id).toBe(e.intrari.linii.length);
      expect(Number(oferta.cursBnr), id).toBe(Number(e.intrari.curs_bnr));
      expect(Number(oferta.tintaValoare), id).toBe(Number(e.intrari.tinta.valoare));
      expect(oferta.utilizator.email, id).toBe(CONTURI_DE_PROBA.find((c) => c.masuratoare)!.email);
    }
    expect(prima.iesire).not.toContain("NU are cifrele etalonului");
  });

  it("oferta lungă a probei există, cu 68 de linii și cu supliment", async () => {
    const definitie = citesteOfertaLunga();
    const oferta = await baza.oferta.findFirstOrThrow({ where: { client: { nume: definitie.client.nume } }, include: { _count: { select: { linii: true } } } });
    expect(definitie.invelitori.length + definitie.linii.length).toBe(68);
    expect(oferta._count.linii).toBe(68);
    expect(definitie.zonaB).toHaveLength(1);
    expect(await baza.ofertaZonaB.count({ where: { ofertaId: oferta.id } })).toBe(1);
    expect(oferta.tintaTip).toBe("ADAOS_PCT");
    expect(Number(oferta.tintaValoare)).toBe(20);
    expect(prima.iesire).toContain("Oferta lungă a probei: 68 linii, cu supliment.");
  });

  it("a doua rulare e refuzată și nu schimbă nimic", async () => {
    const inainte = { conturi: await baza.utilizator.count(), oferte: await baza.oferta.count(), firme: await baza.firma.count() };
    const parole = readFileSync(FISIER_PAROLE, "utf8");
    const a_doua = await ruleaza();
    expect(a_doua.cod, a_doua.iesire).toBe(1);
    expect(a_doua.iesire).toContain("Refuzat:");
    expect(a_doua.iesire).toMatch(/baza are deja \d+ (de )?clienți/);
    expect(a_doua.iesire).toMatch(/baza are deja \d+ (de )?oferte/);
    expect({ conturi: await baza.utilizator.count(), oferte: await baza.oferta.count(), firme: await baza.firma.count() }).toEqual(inainte);
    expect(readFileSync(FISIER_PAROLE, "utf8")).toBe(parole);
  }, 120_000);

  it("fișierul de parole nu e niciodată suprascris: dacă există deja, e motiv de refuz", () => {
    expect(existsSync(FISIER_PAROLE)).toBe(true);
    const gol = { clienti: 0, oferte: 0, comenzi: 0, firme: 0, conturi: 0 };
    expect(motiveDeRefuz({ baza: "x_test", schema: "public", productie: false, numaratori: gol, fisierParole: FISIER_PAROLE })).toEqual(["fișierul de parole (PROBA_FISIER_PAROLE) există deja: nu îl suprascriu"]);
    expect(motiveDeRefuz({ baza: "x_test", schema: "public", productie: false, numaratori: gol, fisierParole: "parole.txt" })).toEqual(["fișierul de parole (PROBA_FISIER_PAROLE) se dă cu calea întreagă"]);
  });

  it("în afara producției, folderul de date trebuie să aibă și el „test” în nume", () => {
    const gol = { clienti: 0, oferte: 0, comenzi: 0, firme: 0, conturi: 0 };
    expect(motiveDeRefuz({ baza: "x_test", schema: "public", productie: false, numaratori: gol, dateDir: path.resolve("data") })).toHaveLength(1);
    expect(motiveDeRefuz({ baza: "x_test", schema: "public", productie: false, numaratori: gol, dateDir: path.resolve("data-test") })).toEqual([]);
    expect(motiveDeRefuz({ baza: "ofertare", schema: "public", productie: true, numaratori: gol, dateDir: "/srv/date" })).toEqual([]);
  });
});

describe("S34 M1 — scriptul de măsurare", () => {
  it("al 95-lea procent din 20 de valori e a 19-a, în ordine; medianul, mijlocul dintre a 10-a și a 11-a", () => {
    const valori = [20, 3, 17, 1, 19, 5, 7, 9, 11, 13, 15, 2, 4, 6, 8, 10, 12, 14, 16, 18];
    expect(statistici(valori)).toEqual({ n: 20, minim: 1, median: 10.5, p95: 19, maxim: 20 });
    expect(RULARI_MASURATE).toBe(20);
    expect(RULARI_INCALZIRE).toBe(3);
  });

  it("cifrele altor mărimi de șir: o valoare, un număr impar, zecimale", () => {
    expect(statistici([42.26])).toEqual({ n: 1, minim: 42.3, median: 42.3, p95: 42.3, maxim: 42.3 });
    expect(statistici([5, 1, 3])).toEqual({ n: 3, minim: 1, median: 3, p95: 5, maxim: 5 });
    expect(() => statistici([])).toThrow(EroareProba);
  });

  it("tabelul: median, al 95-lea procent, maxim — și prima rulare de la B3, separat", () => {
    const valori = Array.from({ length: 20 }, (_, k) => 100 + k);
    const text = tabel({ masuratori: { B1: { incalzire: [], valori }, B3: { incalzire: [], valori: valori.map((v) => v * 10) } }, b3PrimaRulare: 4321.5 });
    expect(text).toMatch(/B1\s+deschiderea ofertei\s+109,5\s+118,0\s+119,0/);
    expect(text).toMatch(/B3\s+PDF-ul ofertei\s+1095,0\s+1180,0\s+1190,0/);
    expect(text).toMatch(/B3, prima rulare \(notată separat\)\s+4321,5/);
  });

  it("parola nu se primește în linia de comandă", () => {
    for (const argumente of [["--adresa", "http://localhost:4010", "--cont", "a@b.c", "--parola", "x"], ["--parola=x", "--adresa", "http://localhost:4010", "--cont", "a@b.c"], ["--adresa", "http://localhost:4010", "--cont", "a@b.c", "--password", "x"]]) {
      expect(() => parseazaArgumente(argumente)).toThrow(/Parola nu se dă în linia de comandă/);
    }
    expect(() => parseazaArgumente(["--adresa", "http://cont:parola@localhost:4010", "--cont", "a@b.c"])).toThrow(/nu poartă cont și parolă/);
    expect(parseazaArgumente(["--adresa", "http://localhost:4010/", "--cont", "a@b.c", "--eticheta", "birou-lucru"])).toEqual({ adresa: "http://localhost:4010", cont: "a@b.c", eticheta: "birou-lucru", iesire: null });
    const sursa = readFileSync(path.join(SERVER, "scripts/proba/masoara-b.mjs"), "utf8");
    expect(sursa).toContain("process.env.PROBA_PAROLA");
    expect(sursa).not.toMatch(/argv[^\n]*parola\s*=/i);
  });

  it("lucrează doar cu un cont al unei firme de probă", () => {
    expect(esteFirmaDeProba(FIRME_DE_PROBA[0].denumire)).toBe(true);
    expect(esteFirmaDeProba(FIRME_DE_PROBA[1].denumire)).toBe(true);
    for (const altceva of ["Roof Shop SRL", "Firma de proba SRL", "", null, undefined, 7]) expect(esteFirmaDeProba(altceva), String(altceva)).toBe(false);
  });

  it("oferta lungă de probă e scrisă pe coduri de produs, nu pe id-uri — aceeași pe orice mașină", () => {
    const text = readFileSync(path.join(SERVER, "scripts/proba/oferta-lunga.json"), "utf8");
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    expect(text).not.toContain("produsId");
    const d = citesteOfertaLunga();
    for (const l of [...d.invelitori, ...d.linii]) {
      expect(l.cod, JSON.stringify(l)).toMatch(/^[A-Z0-9][A-Z0-9 ._/-]+$/i);
      expect(l.denumire.length).toBeGreaterThan(3);
    }
  });
});
