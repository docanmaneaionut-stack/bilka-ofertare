// S36, oprirea 0 — SCRIPTURILE MUTARII, „pe uscat” (docs/FISA-SERVER.md, cap. 8.3 si cap. 10, pct. 49 si 50;
// docs/verificari/S36-plan.md, punctul 1). Fara server si fara Docker: `docker`, `ssh`, `scp` si uneltele de
// Windows sunt inlocuite de martori, ca la oprirea 3 din S34 (adm-s34e, adm-s34f).
//   - dovada (server/scripts/mutare/dovada.mjs): numaratorile si sumele de control ale unei baze si ale unui folder
//     de date, calculate de PostgreSQL; ce prinde si cum numeste fiecare diferenta; nu scrie nimic si nu poarta
//     niciun continut;
//   - de la un capat la altul: export -> restaurare pe alta schema -> dovezi (motorul repetitiei);
//   - 50 b: o singura operatie odata; copia de noapte asteapta putin;
//   - 50 c: ordonarea bazei e o setare a serverului, scrisa la facerea oricarei baze goale;
//   - 50 d: numarul propunerilor de import neconfirmate se arata inaintea mutarii;
//   - muta-datele, trimite-exportul, regula origin/main din trimite-versiunea, refuzul datelor de proba pe date
//     reale, inghetarea (ingheata.sh si pornire.cmd), intoarcerea.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AdmZip from "adm-zip";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { scrieExport } from "../src/modules/adm/exportDate.js";
import { CLIPE_CU_ORA_BAZEI, COLOANE_IN_AFARA_SUMEI, NU_TREC_PRIN_EXPORT, SEMN_FIRMA_DE_PROBA, citesteExportul, comparaDovezi, cuBazaDoarCitire, faDovada, felulMigrarii } from "../scripts/mutare/dovada.mjs";
import { SEMN_FIRMA_DE_PROBA as SEMNUL_DATELOR_DE_PROBA } from "../scripts/proba/masoara-b.mjs";
import { creeazaUtilizatorTest } from "./helpers.js";

const AICI = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(AICI, "..");
const DEPOZIT = path.resolve(SERVER, "..");
const INSTALARE = path.join(DEPOZIT, "instalare");
const PE_SERVER = path.join(INSTALARE, "pe-server");
const DE_LA_BIROU = path.join(INSTALARE, "de-la-birou");
const LUCRU = path.join(SERVER, "data-test", "s36a");
// Exporturile testului NU se scriu în folderul de date al testelor: exportul arhivează tot folderul de date și
// s-ar citi pe sine la nesfârșit (la prima rulare a suitei întregi a ajuns la 14 GB). Stau în folderul temporar
// al sistemului, ca la „Descarcă tot” și ca în export-restore.test.ts, și se șterg la sfârșit.
const EXPORTURI = mkdtempSync(path.join(os.tmpdir(), "ofertare-s36a-"));
// La sfârșit testul își șterge și folderul de lucru din data-test: ține exporturi false (fișiere .zip mici), iar
// folderul de date al testelor e arhivat întreg de testele de export care rulează după el
// (export-restore.test.ts cere ca un export să nu cuprindă niciun .zip).
afterAll(() => {
  rmSync(EXPORTURI, { recursive: true, force: true });
  rmSync(LUCRU, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
});

function gasesteBash(): string {
  if (process.platform !== "win32") return "bash";
  const candidati: string[] = [];
  try {
    const git = execFileSync("where", ["git"], { encoding: "utf8" }).split(/\r?\n/)[0]?.trim();
    if (git) for (const sus of ["..", "../.."]) candidati.push(path.resolve(path.dirname(git), sus, "bin", "bash.exe"), path.resolve(path.dirname(git), sus, "usr", "bin", "bash.exe"));
  } catch {
    /* git nu e in PATH: raman locurile obisnuite */
  }
  for (const radacina of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
    if (radacina) candidati.push(path.join(radacina, "Git", "bin", "bash.exe"), path.join(radacina, "Git", "usr", "bin", "bash.exe"));
  }
  const gasit = candidati.find((c) => existsSync(c));
  if (!gasit) throw new Error("Nu găsesc bash-ul venit cu Git: testele scripturilor au nevoie de el.");
  return gasit;
}

// in arhiva unei versiuni (suita rulata din arhiva) nu exista depozit: testele scripturilor sunt sarite acolo
const IN_DEPOZIT = existsSync(path.join(DEPOZIT, ".git"));
const descrie = IN_DEPOZIT ? describe : describe.skip;
const BASH = IN_DEPOZIT ? gasesteBash() : "";
const px = (cale: string) => (process.platform === "win32" ? cale.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_m, l: string) => `/${l.toLowerCase()}`) : cale);

interface Iesire {
  cod: number | null;
  out: string;
  err: string;
}
function bash(script: string, mediu: Record<string, string> = {}): Iesire {
  const r = spawnSync(BASH, ["-c", script], { encoding: "utf8", env: { ...process.env, MSYS: "winsymlinks:lnk", ...mediu }, maxBuffer: 64 * 1024 * 1024 });
  return { cod: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
}
const text = (f: string) => readFileSync(f, "utf8");
const pauza = (ms: number) => new Promise((gata) => setTimeout(gata, ms));
const sha256 = (ce: string | Buffer) => createHash("sha256").update(ce).digest("hex");
const ROOT = '#!/usr/bin/env bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n';
const scrie = (cale: string, continut: string | Buffer) => {
  mkdirSync(path.dirname(cale), { recursive: true });
  writeFileSync(cale, continut);
};

beforeAll(() => {
  rmSync(LUCRU, { recursive: true, force: true });
  mkdirSync(LUCRU, { recursive: true });
});

// ================================================================================================ dovada
describe("S36 — dovada: numărătorile și sumele de control ale unei baze și ale unui folder de date", () => {
  const A = "test_s36a_a";
  const B = "test_s36a_b";
  const migrari = path.join(LUCRU, "migrari");
  const MIGRARE = "CREATE TABLE unu (id text);\nCREATE TABLE doi (id text);\n";
  const adresa = (schema: string) => {
    const u = new URL(process.env.DATABASE_URL as string);
    u.searchParams.set("schema", schema);
    return u.toString();
  };
  const folder = (schema: string) => path.join(LUCRU, `date-${schema}`);
  let client: pg.Client;
  const sql = (q: string, valori: unknown[] = []) => client.query(q, valori);

  // doua scheme mici, cu aceleasi tabele ca ale softului (numele lor), umplute la fel
  async function fa(schema: string, sumaMigrarii = sha256(MIGRARE)) {
    await sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await sql(`CREATE SCHEMA "${schema}"`);
    const s = `"${schema}"`;
    await sql(`CREATE TABLE ${s}.firma (id text PRIMARY KEY, denumire text NOT NULL, logo text, "sablonBilka" text)`);
    await sql(`CREATE TABLE ${s}.client (id text PRIMARY KEY, nume text NOT NULL, observatii text, valoare numeric(12,4), "createdAt" timestamp(3) NOT NULL)`);
    await sql(`CREATE TABLE ${s}.oferta_document (id text PRIMARY KEY, fisier text NOT NULL)`);
    await sql(`CREATE TABLE ${s}.oferta_atasament (id text PRIMARY KEY, fisier text NOT NULL)`);
    await sql(`CREATE TABLE ${s}.comanda_atasament (id text PRIMARY KEY, fisier text NOT NULL)`);
    await sql(`CREATE TABLE ${s}.contor_serie (serie text PRIMARY KEY, "ultimulNumar" integer NOT NULL)`);
    await sql(`CREATE TABLE ${s}.import_propunere (id text PRIMARY KEY, status text NOT NULL, randuri jsonb NOT NULL, raport text)`);
    await sql(`CREATE TABLE ${s}.session (sid text PRIMARY KEY)`);
    await sql(`CREATE TABLE ${s}._prisma_migrations (id text PRIMARY KEY, checksum text NOT NULL, migration_name text NOT NULL, finished_at timestamptz, rolled_back_at timestamptz)`);
    await sql(`INSERT INTO ${s}.firma VALUES ('f1', 'Firma Țiglă & Șindrilă SRL', 'sigle/f1.png', 'sabloane-bilka/f1.xlsm'), ('f2', 'A doua firmă', NULL, NULL)`);
    await sql(`INSERT INTO ${s}.client VALUES ('c1', 'Client Secret SRL', 'observație cu „ghilimele” și ț', 1234.5000, '2026-12-01 10:00:00.123'), ('c2', 'Ștefănescu Ion', NULL, 0.0525, '2026-12-02 23:59:59.999'), ('c3', 'Al treilea', NULL, NULL, '2026-06-30 21:30:00')`);
    await sql(`INSERT INTO ${s}.oferta_document VALUES ('d1', $1), ('d2', 'oferte/o2/documente/doc-2.pdf')`, ["oferte\\o1\\documente\\doc-1.pdf"]);
    await sql(`INSERT INTO ${s}.oferta_atasament VALUES ('a1', $1)`, ["oferte\\o1\\atasamente\\poza.jpg"]);
    await sql(`INSERT INTO ${s}.comanda_atasament VALUES ('k1', 'comenzi/k1/atasamente/aviz.pdf')`);
    await sql(`INSERT INTO ${s}.contor_serie VALUES ('STG', 12), ('CM', 4)`);
    await sql(`INSERT INTO ${s}.import_propunere VALUES ('p1', 'CONFIRMATA', '{"produse":[1,2,3]}', 'ok'), ('p2', 'PROPUSA', '{"produse":[4]}', NULL), ('p3', 'PROPUSA', '{"produse":[]}', NULL)`);
    await sql(`INSERT INTO ${s}.session VALUES ('s1'), ('s2')`);
    await sql(`INSERT INTO ${s}._prisma_migrations VALUES ('m1', $1, '20260101000000_prima', now(), NULL), ('m2', 'x', '20260102000000_intoarsa', now(), now())`, [sumaMigrarii]);
    const f = folder(schema);
    rmSync(f, { recursive: true, force: true });
    scrie(path.join(f, "sigle", "f1.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]));
    scrie(path.join(f, "sabloane-bilka", "f1.xlsm"), "sablon");
    scrie(path.join(f, "oferte", "o1", "documente", "doc-1.pdf"), "pdf unu");
    scrie(path.join(f, "oferte", "o2", "documente", "doc-2.pdf"), "pdf doi");
    scrie(path.join(f, "oferte", "o1", "atasamente", "poza.jpg"), "poza");
    scrie(path.join(f, "comenzi", "k1", "atasamente", "aviz.pdf"), "aviz");
    scrie(path.join(f, "import", "p1", "lista.csv"), "cod;pret\n");
  }
  const dovada = (schema: string) => faDovada({ adresaBazei: adresa(schema), folderDate: folder(schema), folderMigrari: migrari });
  async function perechea() {
    await fa(A);
    await fa(B);
  }
  const compara = async (optiuni: { ingaduieGolNecompletat?: string[] } = {}) => comparaDovezi(await dovada(A), await dovada(B), { numeA: "birou", numeB: "server", ...optiuni });
  // un export mic, cat sa-si spuna clipa, numaratorile si fisierele (cele ale folderului de date al schemei)
  function exportMic(schema: string, facutLa: string, numaratori: Record<string, number> = {}) {
    const zip = new AdmZip();
    const radacina = folder(schema);
    const fisiere = (readdirSync(radacina, { recursive: true }) as string[]).filter((r) => statSync(path.join(radacina, r)).isFile());
    for (const r of fisiere) zip.addFile(`fisiere/${r.split(path.sep).join("/")}`, readFileSync(path.join(radacina, r)));
    zip.addFile("README.md", Buffer.from(["# Export", "", `Data: ${facutLa}`, "Format export: 2", "Versiune soft: test", "Tip export: complet", "", "## Numărători", "", ...Object.entries(numaratori).map(([t, n]) => `- ${t}: ${n}`), `- fișiere: ${fisiere.length}`, ""].join("\n")));
    const cale = path.join(LUCRU, `export-mic-${schema}.zip`);
    zip.writeZip(cale);
    return cale;
  }
  // jurnalul si cursul, cum le tine softul (doar coloanele care conteaza aici), la fel in amandoua schemele
  async function cuJurnalSiCurs() {
    for (const s of [A, B]) {
      await sql(`CREATE TABLE "${s}".jurnal_intrare (id text PRIMARY KEY, moment timestamp(3) NOT NULL, entitate text NOT NULL, actiune text NOT NULL)`);
      await sql(`CREATE TABLE "${s}".curs_valutar (id text PRIMARY KEY, curs numeric(10,4) NOT NULL, "preluatLa" timestamp(3) NOT NULL)`);
      await sql(`INSERT INTO "${s}".jurnal_intrare VALUES ('j1', '2026-12-20 08:00:00', 'Oferta', 'creare'), ('j2', '2026-12-23 09:00:00', 'Export', 'export_descarca_tot')`);
      await sql(`INSERT INTO "${s}".curs_valutar VALUES ('k1', 5.0912, '2026-12-23 13:05:00')`);
    }
  }
  const CLIPA = "2026-12-24T10:00:00.000Z";

  beforeAll(async () => {
    scrie(path.join(migrari, "20260101000000_prima", "migration.sql"), MIGRARE);
    const u = new URL(process.env.DATABASE_URL as string);
    u.searchParams.delete("schema");
    client = new pg.Client({ connectionString: u.toString() });
    await client.connect();
  });
  afterAll(async () => {
    for (const s of [A, B]) await sql(`DROP SCHEMA IF EXISTS "${s}" CASCADE`);
    await client.end();
  });

  it("două baze cu aceleași date dau aceeași dovadă — iar ce nu trece prin export e numit, cu motivul", async () => {
    await perechea();
    const r = await compara();
    expect(r.raport).toMatch(/toate tabelele: același număr de rânduri și aceeași sumă de control/);
    expect(r.lafel, r.raport).toBe(true);
    expect(r.trece).toBe(true);
    const a = await dovada(A);
    // tabelele din sume: toate, in afara celor doua care nu trec prin export
    expect(Object.keys(a.baza.tabele).sort()).toEqual(["client", "comanda_atasament", "contor_serie", "firma", "import_propunere", "oferta_atasament", "oferta_document"]);
    expect(Object.keys(a.baza.nuTrec).sort()).toEqual(["_prisma_migrations", "session"]);
    expect(a.baza.nuTrec.session).toEqual({ randuri: 2, motiv: NU_TREC_PRIN_EXPORT.session });
    expect(r.raport).toMatch(/session: birou 2 rânduri, server 2 — sesiunile de intrare nu se mută/);
    expect(r.raport).toMatch(/_prisma_migrations: .* se compară ca listă/);
    expect(r.raport).toMatch(/coloana import_propunere\.randuri \(3 rânduri la birou\): exportul nu poartă/);
    // migrarea intoarsa (rolled back) nu e in lista; contoarele sunt comparate toate, dar numele seriilor si numerele
    // lor sunt valori din date: in raport apare doar cate sunt (pct. 59.2)
    expect(a.baza.migrari.map((m) => m.nume)).toEqual(["20260101000000_prima"]);
    expect(r.raport).toMatch(/^Contoarele seriilor: 2 serii — ultimul număr dat e același la toate\.$/m);
    expect(r.raport).not.toMatch(/\bCM\b|\bSTG\b/);
    expect(a.baza.tabele.client.randuri).toBe(3);
    expect(a.fisiere.fisiere).toBe(7);
  });

  it("dovada nu poartă niciun conținut: nici valori din rânduri, nici nume de fișiere — doar numărători, sume și nume de coloane", async () => {
    await fa(A);
    const scrisa = JSON.stringify(await dovada(A));
    for (const continut of ["Client Secret", "Ștefănescu", "ghilimele", "Șindrilă", "doc-1.pdf", "poza.jpg", "lista.csv", "1234.5"]) expect(scrisa, continut).not.toContain(continut);
    for (const nume of ["client", "observatii", "sablonBilka", "ultimulNumar"]) expect(scrisa).toContain(nume);
  });

  it("doar citește: tranzacția e „doar citire” — o scriere încercată prin ea e refuzată de bază, iar rândurile rămân cum erau", async () => {
    await fa(A);
    await expect(cuBazaDoarCitire(adresa(A), (c: pg.Client, schema: string) => c.query(`INSERT INTO "${schema}".session VALUES ('scris')`))).rejects.toThrow(/read-only/);
    await expect(cuBazaDoarCitire(adresa(A), (c: pg.Client, schema: string) => c.query(`DELETE FROM "${schema}".client`))).rejects.toThrow(/read-only/);
    await dovada(A);
    expect((await sql(`SELECT count(*)::int AS n FROM "${A}".client`)).rows[0].n).toBe(3);
    expect((await sql(`SELECT count(*)::int AS n FROM "${A}".session`)).rows[0].n).toBe(2);
  });

  it("un singur caracter schimbat într-un rând: e prins, cu tabelul, coloana și numărul de rânduri", async () => {
    await perechea();
    await sql(`UPDATE "${B}".client SET nume = 'Client Secret SRl' WHERE id = 'c1'`);
    const r = await compara();
    expect(r.lafel).toBe(false);
    expect(r.trece).toBe(false);
    expect(r.baze.tabele.map((t) => t.tabel)).toEqual(["client"]);
    expect(r.baze.tabele[0]).toMatchObject({ coloane: ["nume"], randuriDiferite: 1, doarInA: 0, doarInB: 0, doarGolNecompletat: false });
    expect(r.raport).toMatch(/client: birou 3 rânduri, server 3 rânduri — suma diferă/);
    expect(r.raport).toMatch(/coloanele care diferă: nume\./);
    expect(r.raport).toMatch(/REZULTAT: DIFERĂ — mutarea nu trece/);
    // nici la diferente nu apare continutul
    expect(r.raport).not.toMatch(/Client Secret/);
  });

  it("o zecimală, o miime de secundă, un rând în plus, un rând lipsă: fiecare e prins", async () => {
    await perechea();
    await sql(`UPDATE "${B}".client SET valoare = 0.0526 WHERE id = 'c2'`);
    expect((await compara()).baze.tabele[0]).toMatchObject({ tabel: "client", coloane: ["valoare"], randuriDiferite: 1 });
    await perechea();
    await sql(`UPDATE "${B}".client SET "createdAt" = '2026-12-02 23:59:59.998' WHERE id = 'c2'`);
    expect((await compara()).baze.tabele[0]).toMatchObject({ tabel: "client", coloane: ["createdAt"], randuriDiferite: 1 });
    await perechea();
    await sql(`INSERT INTO "${B}".client VALUES ('c9', 'In plus', NULL, NULL, '2026-12-03 00:00:00')`);
    expect((await compara()).baze.tabele[0]).toMatchObject({ tabel: "client", randuriA: 3, randuriB: 4, doarInA: 0, doarInB: 1, randuriDiferite: 0 });
    await perechea();
    await sql(`DELETE FROM "${B}".firma WHERE id = 'f2'`);
    const r = await compara();
    expect(r.baze.tabele[0]).toMatchObject({ tabel: "firma", randuriA: 2, randuriB: 1, doarInA: 1, doarInB: 0 });
    expect(r.lafel).toBe(false);
  });

  it("ordinea în care au fost scrise rândurile nu contează; fusul orar al sesiunii nu contează", async () => {
    await perechea();
    await sql(`DELETE FROM "${B}".client`);
    await sql(`INSERT INTO "${B}".client VALUES ('c3', 'Al treilea', NULL, NULL, '2026-06-30 21:30:00'), ('c2', 'Ștefănescu Ion', NULL, 0.0525, '2026-12-02 23:59:59.999'), ('c1', 'Client Secret SRL', 'observație cu „ghilimele” și ț', 1234.5000, '2026-12-01 10:00:00.123')`);
    const r = await compara();
    expect(r.lafel, r.raport).toBe(true);
  });

  it("un contor diferit: e prins și numărat, fără numele seriei și fără numerele ei", async () => {
    await perechea();
    await sql(`UPDATE "${B}".contor_serie SET "ultimulNumar" = 11 WHERE serie = 'STG'`);
    const r = await compara();
    expect(r.lafel).toBe(false);
    expect(r.raport).toMatch(/^Contoarele seriilor: 2 serii — ultimul număr dat DIFERĂ la 1 \(care anume: în cele două dovezi\)\.$/m);
    expect(r.raport).not.toMatch(/\bCM\b|\bSTG\b/);
    expect(r.baze.contoare.filter((c) => c.a !== c.b)).toEqual([{ serie: "STG", a: 12, b: 11 }]);
    expect(r.baze.tabele[0]).toMatchObject({ tabel: "contor_serie", coloane: ["ultimulNumar"] });
  });

  it("„gol” devenit „necompletat”: e prins și numit, nu ascuns; trece doar cu îngăduința dată anume — și doar dacă e singura diferență", async () => {
    await perechea();
    await sql(`UPDATE "${A}".client SET observatii = '' WHERE id IN ('c2', 'c3')`);
    await sql(`UPDATE "${A}".import_propunere SET raport = '' WHERE id = 'p2'`);
    let r = await compara();
    expect(r.lafel).toBe(false);
    expect(r.doarGolNecompletat).toBe(true);
    expect(r.trece).toBe(false);
    expect(r.baze.tabele.find((t) => t.tabel === "client")).toMatchObject({ coloane: ["observatii"], coloaneDoarGol: ["observatii"], randuriDiferite: 2, randuriDiferiteDoarGol: 2, doarGolNecompletat: true });
    expect(r.raport).toMatch(/singura diferență e „gol” \/ „necompletat”, în 1 coloană: observatii\./);
    expect(r.raport).toMatch(/REZULTAT: singura diferență e „gol” devenit „necompletat” \(client\.observatii, import_propunere\.raport\) — NU trece fără îngăduința dată anume pentru: client\.observatii, import_propunere\.raport/);
    // 53.3: ingaduinta se da pe coloane numite (tabel.coloana), nu ca „da” general — o coloana neingaduita opreste
    r = await compara({ ingaduieGolNecompletat: ["client.observatii"] });
    expect(r.doarGolNecompletat).toBe(true);
    expect(r.trece).toBe(false);
    expect(r.golNecompletat).toEqual({ coloane: ["client.observatii", "import_propunere.raport"], neingaduite: ["import_propunere.raport"] });
    expect(r.raport).toMatch(/REZULTAT: singura diferență e „gol” devenit „necompletat” \(client\.observatii, import_propunere\.raport\) — NU trece fără îngăduința dată anume pentru: import_propunere\.raport/);
    // numele altui tabel cu aceeasi coloana nu ajunge
    r = await compara({ ingaduieGolNecompletat: ["client.observatii", "firma.raport"] });
    expect(r.trece).toBe(false);
    r = await compara({ ingaduieGolNecompletat: ["import_propunere.raport", "client.observatii"] });
    expect(r.trece).toBe(true);
    expect(r.lafel).toBe(false);
    expect(r.raport).toMatch(/REZULTAT: singura diferență e „gol” devenit „necompletat” \(client\.observatii, import_propunere\.raport\) — îngăduită anume: trece/);
    // cu inca o diferenta, de alt fel, ingaduinta nu mai ajuta
    await sql(`UPDATE "${B}".client SET nume = 'Altul' WHERE id = 'c3'`);
    r = await compara({ ingaduieGolNecompletat: ["import_propunere.raport", "client.observatii"] });
    expect(r.doarGolNecompletat).toBe(false);
    expect(r.trece).toBe(false);
  });

  it("rândurile brute ale propunerilor de import sunt în afara sumei (exportul nu le poartă); propunerile sunt numărate pe stări", async () => {
    await perechea();
    await sql(`UPDATE "${B}".import_propunere SET randuri = '{"produse":[],"referinte":[],"restaurat":true}'`);
    const r = await compara();
    expect(r.lafel, r.raport).toBe(true);
    const a = await dovada(A);
    expect(a.baza.tabele.import_propunere.inAfaraSumei).toEqual(COLOANE_IN_AFARA_SUMEI.import_propunere);
    expect(a.baza.tabele.import_propunere.coloane.randuri).toBeUndefined();
    // decizia 50 d: cate propuneri sunt neconfirmate
    expect(a.baza.propuneri).toEqual({ CONFIRMATA: 1, PROPUSA: 2 });
    expect(r.raport).toMatch(/Propunerile de import la birou, pe stări: CONFIRMATA: 1; PROPUSA: 2\./);
  });

  it("fișierele: unul lipsă, unul cu alt conținut, unul în plus — fiecare e prins", async () => {
    await perechea();
    rmSync(path.join(folder(B), "import", "p1", "lista.csv"));
    let r = await compara();
    expect(r.fisiere).toMatchObject({ lafel: false, doarInA: 1, doarInB: 0, diferite: 0 });
    expect(r.lafel).toBe(false);
    expect(r.raport).toMatch(/Fișierele: .* — DIFERĂ/);
    await perechea();
    scrie(path.join(folder(B), "oferte", "o2", "documente", "doc-2.pdf"), "pdf Doi");
    r = await compara();
    expect(r.fisiere).toMatchObject({ lafel: false, doarInA: 0, doarInB: 0, diferite: 1 });
    await perechea();
    scrie(path.join(folder(B), "oferte", "o2", "documente", "nou.pdf"), "nou");
    r = await compara();
    expect(r.fisiere).toMatchObject({ lafel: false, doarInA: 0, doarInB: 1 });
    expect(r.trece).toBe(false);
  });

  it("fiecare fișier numit în bază se caută pe disc cum îl caută softul: scris ca pe Windows sau ca pe Linux, se găsește; unul lipsă oprește mutarea", async () => {
    await perechea();
    const a = await dovada(A);
    expect(a.numite.negasite).toBe(0);
    expect(a.numite.peColoane["oferta_document.fisier"]).toEqual({ numite: 2, gasite: 2, negasite: 0, scriseCaPeWindows: 1, scriseCaPeLinux: 1, inAfaraFolderului: 0 });
    expect(a.numite.peColoane["firma.logo"]).toMatchObject({ numite: 1, gasite: 1 });
    expect(a.numite.peColoane["firma.sablonBilka"]).toMatchObject({ numite: 1, gasite: 1 });
    // fisierele de pe disc pe care nu le numeste niciun rand se arata, pe foldere
    expect(a.numite.nenumitePeFoldere).toEqual({ import: { fisiere: 1, octeti: 9 } });
    // pe server lipseste de pe disc un fisier numit in baza (si din lista fisierelor): mutarea nu trece
    rmSync(path.join(folder(B), "oferte", "o1", "atasamente", "poza.jpg"));
    const r = await compara();
    expect(r.trece).toBe(false);
    expect(r.raport).toMatch(/Fișierele numite în bază, la server: 6, din care negăsite pe disc: 1\./);
    // un loc care ar iesi din folderul de date nu e cautat in afara lui: e socotit negasit
    await fa(A);
    await sql(`UPDATE "${A}".oferta_document SET fisier = $1 WHERE id = 'd1'`, ["..\\..\\.env"]);
    const rau = await dovada(A);
    expect(rau.numite.peColoane["oferta_document.fisier"]).toMatchObject({ negasite: 1, inAfaraFolderului: 1 });
  });

  it("fișierele de lucru („_temp…”, sărite de export) nu intră în lista fișierelor, dar sunt numărate aparte", async () => {
    await fa(A);
    scrie(path.join(folder(A), "_temp-export", "pe-jumatate.zip"), "abc");
    const a = await dovada(A);
    expect(a.fisiere.fisiere).toBe(7);
    expect(a.fisiereDeLucru).toMatchObject({ fisiere: 1, octeti: 3 });
  });

  it("migrările: aceeași listă trece; o migrare în plus sau cu alt conținut oprește; aceeași migrare aplicată din fișier cu sfârșit de rând de Windows e spusă și trece", async () => {
    const crlf = sha256(MIGRARE.replace(/\n/g, "\r\n"));
    expect(felulMigrarii("20260101000000_prima", sha256(MIGRARE), migrari)).toBe("lf");
    expect(felulMigrarii("20260101000000_prima", crlf, migrari)).toBe("crlf");
    expect(felulMigrarii("20260101000000_prima", sha256("altceva"), migrari)).toBe("alta");
    expect(felulMigrarii("20991231000000_nu_exista", "x", migrari)).toBe("fara-fisier");
    // la birou aplicata din fisier cu CRLF, pe server cu LF: aceeasi migrare
    await fa(A, crlf);
    await fa(B);
    let r = await compara();
    expect(r.baze.migrari).toMatchObject({ lafel: true, cuAltaSuma: ["20260101000000_prima"], doarSfarsitDeRand: ["20260101000000_prima"] });
    expect(r.lafel, r.raport).toBe(true);
    expect(r.raport).toMatch(/cu altă sumă doar din sfârșitul de rând .*: 1/);
    // alt continut sub acelasi nume: alta migrare
    await fa(A, sha256("alt continut"));
    r = await compara();
    expect(r.baze.migrari.lafel).toBe(false);
    expect(r.trece).toBe(false);
    expect(r.raport).toMatch(/cu altă sumă de control \(alt conținut\): 20260101000000_prima/);
    // o migrare in plus la un capat
    await perechea();
    await sql(`INSERT INTO "${B}"._prisma_migrations VALUES ('m3', 'y', '20260103000000_in_plus', now(), NULL)`);
    r = await compara();
    expect(r.baze.migrari).toMatchObject({ lafel: false, doarInB: ["20260103000000_in_plus"] });
    expect(r.trece).toBe(false);
  });

  it("linia de comandă: „compara” iese cu 0 la fel, cu 3 la diferențe, cu 4 la „gol / necompletat” fără îngăduință și cu 0 cu ea", async () => {
    await perechea();
    const fa1 = path.join(LUCRU, "dovada-a.json");
    const fb1 = path.join(LUCRU, "dovada-b.json");
    const scrieDovezile = async () => {
      writeFileSync(fa1, JSON.stringify(await dovada(A)));
      writeFileSync(fb1, JSON.stringify(await dovada(B)));
    };
    const ruleaza = (...args: string[]) => spawnSync(process.execPath, [path.join(SERVER, "scripts", "mutare", "dovada.mjs"), "compara", fa1, fb1, ...args], { encoding: "utf8", cwd: SERVER });
    await scrieDovezile();
    expect(ruleaza().status).toBe(0);
    await sql(`UPDATE "${A}".client SET observatii = '' WHERE id = 'c3'`);
    await scrieDovezile();
    expect(ruleaza().status).toBe(4);
    const cu = ruleaza("--ingaduie-gol-necompletat", "client.observatii");
    expect(cu.status).toBe(0);
    expect(cu.stdout).toMatch(/îngăduită anume: trece/);
    // 53.3: alta coloana decat cea ingaduita -> tot 4; fara lista sau cu altceva decat tabel.coloana -> refuz (1)
    const alta = ruleaza("--ingaduie-gol-necompletat", "client.nume,firma.logo");
    expect(alta.status).toBe(4);
    expect(alta.stdout).toMatch(/NU trece fără îngăduința dată anume pentru: client\.observatii/);
    expect(ruleaza("--ingaduie-gol-necompletat").status).toBe(1);
    expect(ruleaza("--ingaduie-gol-necompletat", "da").status).toBe(1);
    expect(ruleaza("--ingaduie-gol-necompletat", "client.observatii; DROP").status).toBe(1);
    await sql(`DELETE FROM "${B}".oferta_atasament`);
    await scrieDovezile();
    expect(ruleaza("--ingaduie-gol-necompletat", "client.observatii").status).toBe(3);
    // un fisier care nu e o dovada e refuzat
    writeFileSync(fb1, "{}");
    expect(ruleaza().status).toBe(1);
  });

  it("linia de comandă: „baza” arată numărul propunerilor de import neconfirmate (50 d) și refuză o bază ale cărei migrări nu sunt cele ale versiunii", async () => {
    await fa(A);
    const iesire = path.join(LUCRU, "dovada-cli.json");
    const r = spawnSync(process.execPath, [path.join(SERVER, "scripts", "mutare", "dovada.mjs"), "baza", "--date", folder(A), "--iesire", iesire], { encoding: "utf8", cwd: SERVER, env: { ...process.env, DATABASE_URL: adresa(A) } });
    expect(r.stdout).toMatch(/Propuneri de import NECONFIRMATE: 2 — după mutare nu mai pot fi confirmate/);
    // schema de proba are o migrare care nu e a versiunii softului: iese cu 5 si o spune
    expect(r.stdout).toMatch(/MIGRĂRILE bazei NU sunt cele ale versiunii\./);
    expect(r.status).toBe(5);
    // adresa bazei nu apare nicaieri in ce spune
    const parolaBazei = new URL(process.env.DATABASE_URL as string).password;
    expect(Boolean(parolaBazei) && (r.stdout + r.stderr).includes(parolaBazei)).toBe(false);
    expect((r.stdout + r.stderr).includes("postgresql://")).toBe(false);
    expect(JSON.parse(text(iesire)).fel).toBe("dovada-mutare");
  });

  it("53.1 — rândurile de jurnal ale exporturilor, scrise la sau după clipa exportului, sunt lăsate deoparte: numite și numărate, în afara numărătorilor și a sumelor; orice alt rând scris după export e prins", async () => {
    await perechea();
    await cuJurnalSiCurs();
    // la birou, dupa ce exportul si-a citit datele: randul lui de jurnal (chiar in clipa exportului) si inca un export, de firma
    await sql(`INSERT INTO "${A}".jurnal_intrare VALUES ('j3', '2026-12-24 10:00:00.000', 'Export', 'export_descarca_tot'), ('j4', '2026-12-24 10:07:00', 'Export', 'export_firma')`);
    const zip = exportMic(A, CLIPA);
    const cuExport = () => faDovada({ adresaBazei: adresa(A), folderDate: folder(A), folderMigrari: migrari, export: zip });
    let a = await cuExport();
    const b = await dovada(B);
    expect(a.baza.tabele.jurnal_intrare.randuri).toBe(2);
    expect(a.baza.tabele.jurnal_intrare.lasateDeoparte).toMatchObject({ randuri: 2, deLa: CLIPA });
    expect(a.baza.dupaExport).toEqual({ deLa: CLIPA, tabele: {} });
    expect(b.baza.tabele.jurnal_intrare.lasateDeoparte).toBeUndefined();
    // contorul seriei: softul ii scrie clipa direct in SQL, cu ora bazei (la birou: ora locala, inaintea UTC) — un numar dat
    // cu o jumatate de ora INAINTEA exportului arata ca „scris dupa export” daca e citit ca UTC. Nu se intreaba dupa el.
    for (const s of [A, B]) {
      await sql(`ALTER TABLE "${s}".contor_serie ADD COLUMN "updatedAt" timestamp(3)`);
      await sql(`UPDATE "${s}".contor_serie SET "updatedAt" = '2026-12-24 11:30:00'`);
    }
    expect(CLIPE_CU_ORA_BAZEI.contor_serie.coloane).toEqual(["updatedAt"]);
    expect((await cuExport()).baza.dupaExport).toEqual({ deLa: CLIPA, tabele: {} });
    for (const s of [A, B]) await sql(`ALTER TABLE "${s}".contor_serie DROP COLUMN "updatedAt"`);
    let r = comparaDovezi(a, b, { numeA: "birou", numeB: "server" });
    expect(r.lafel, r.raport).toBe(true);
    expect(r.raport).toMatch(/jurnal_intrare: lăsate deoparte la birou 2 rânduri de jurnal ale exporturilor \(entitatea „Export”\), scrise la sau după clipa exportului \(2026-12-24T10:00:00\.000Z\)/);
    expect(r.raport).toMatch(/Scrise sau schimbate la birou după clipa exportului: nimic\./);
    // fara export dat, nimic nu e lasat deoparte: randurile sunt in suma si diferenta se vede
    const fara = await dovada(A);
    expect(fara.baza.tabele.jurnal_intrare.randuri).toBe(4);
    expect(fara.baza.dupaExport).toBeUndefined();
    expect(comparaDovezi(fara, b).lafel).toBe(false);
    // un rand de jurnal al unui export scris INAINTEA clipei exportului nu e lasat deoparte
    await sql(`INSERT INTO "${A}".jurnal_intrare VALUES ('j5', '2026-12-24 09:59:59.999', 'Export', 'export_firma')`);
    a = await cuExport();
    expect(a.baza.tabele.jurnal_intrare.randuri).toBe(3);
    expect(a.baza.tabele.jurnal_intrare.lasateDeoparte?.randuri).toBe(2);
    expect(comparaDovezi(a, b).lafel).toBe(false);
    await sql(`DELETE FROM "${A}".jurnal_intrare WHERE id = 'j5'`);
    // orice alt rand scris dupa export e prins — si aratat ca „scris dupa export”: o intrare in cont, cursul luat singur de soft
    await sql(`INSERT INTO "${A}".jurnal_intrare VALUES ('j6', '2026-12-24 10:02:00', 'Autentificare', 'intrare')`);
    await sql(`UPDATE "${A}".curs_valutar SET "preluatLa" = '2026-12-24 13:10:00' WHERE id = 'k1'`);
    a = await cuExport();
    expect(a.baza.tabele.jurnal_intrare.lasateDeoparte?.randuri).toBe(2);
    expect(a.baza.dupaExport?.tabele).toEqual({ curs_valutar: 1, jurnal_intrare: 1 });
    r = comparaDovezi(a, b, { numeA: "birou", numeB: "server" });
    expect(r.trece).toBe(false);
    expect(r.baze.tabele.map((t) => t.tabel).sort()).toEqual(["curs_valutar", "jurnal_intrare"]);
    expect(r.raport).toMatch(/Scrise sau schimbate la birou după clipa exportului: curs_valutar: 1; jurnal_intrare: 1\./);
    // un export care nu-si spune clipa nu lasa nimic deoparte
    const faraClipa = await faDovada({ adresaBazei: adresa(A), folderDate: folder(A), folderMigrari: migrari, export: exportMic(A, "cândva") });
    expect(faraClipa.baza.tabele.jurnal_intrare.lasateDeoparte).toBeUndefined();
    expect(faraClipa.baza.tabele.jurnal_intrare.randuri).toBe(5);
  });

  it("53.1 și 54.5, linia de comandă: „baza --export” numește și numără rândurile lăsate deoparte și exportul rămâne „la zi”; cursul luat singur de soft după export e spus limpede, iar exportul nu mai e „la zi”", async () => {
    await perechea();
    await cuJurnalSiCurs();
    await sql(`INSERT INTO "${A}".jurnal_intrare VALUES ('j3', '2026-12-24 10:00:00.250', 'Export', 'export_descarca_tot')`);
    const zip = exportMic(A, CLIPA, { client: 3, jurnal_intrare: 2, curs_valutar: 1 });
    const iesire = path.join(LUCRU, "dovada-cli-export.json");
    const ruleaza = () => spawnSync(process.execPath, [path.join(SERVER, "scripts", "mutare", "dovada.mjs"), "baza", "--date", folder(A), "--export", zip, "--iesire", iesire], { encoding: "utf8", cwd: SERVER, env: { ...process.env, DATABASE_URL: adresa(A) } });
    let r = ruleaza();
    expect(r.stdout).toMatch(/Lăsate deoparte \(în afara numărătorilor și a sumelor\): jurnal_intrare — 1 rând de jurnal al exporturilor \(entitatea „Export”\), scris la sau după clipa exportului \(2026-12-24T10:00:00\.000Z\)\./);
    expect(r.stdout).toMatch(/Scrise sau schimbate în bază după clipa exportului: nimic\./);
    expect(r.stdout).toMatch(/Exportul față de bază: aceleași numărători, la toate tabelele; fișierele: aceleași\./);
    expect(r.stdout).not.toMatch(/EXPORTUL NU mai e la zi/);
    expect(JSON.parse(text(iesire)).baza.tabele.jurnal_intrare.lasateDeoparte.randuri).toBe(1);
    // softul isi ia singur cursul zilei dupa export: acelasi numar de randuri, alt continut — se spune si exportul nu mai e la zi
    await sql(`UPDATE "${A}".curs_valutar SET "preluatLa" = '2026-12-24 13:10:00' WHERE id = 'k1'`);
    r = ruleaza();
    expect(r.stdout).toMatch(/Scrise sau schimbate în bază după clipa exportului: curs_valutar: 1\./);
    expect(r.stdout).toMatch(/Softul a luat singur cursul zilei după export \(curs_valutar\): fă un export nou/);
    expect(r.stdout).toMatch(/EXPORTUL NU mai e la zi/);
    // (schema de proba are o migrare care nu e a versiunii softului: codul ramane 5; codul 6 e incercat la trimite-exportul)
    expect(r.status).toBe(5);
  });

  it("semnul firmelor de probă e același în dovadă și în datele de probă", () => {
    expect(SEMN_FIRMA_DE_PROBA).toBe(SEMNUL_DATELOR_DE_PROBA);
  });
});

// ================================================================================================ exportul
describe("S36 — exportul: forma lui, exportul de probă și drumul întreg, până la dovezi", () => {
  const zipComplet = path.join(EXPORTURI, "export-complet.zip");
  const rezultat = path.join(LUCRU, "proba-de-restaurare.json");
  const nod = (script: string, args: string[], mediu: Record<string, string | undefined> = {}) => spawnSync(process.execPath, [...(script.endsWith(".ts") ? ["--import", "tsx"] : []), path.join(SERVER, "scripts", "mutare", script), ...args], { encoding: "utf8", cwd: SERVER, env: { ...process.env, ...mediu } });
  let firmaId: string;

  beforeAll(async () => {
    // date putine, dar din fiecare fel care conteaza la mutare: o firma, un cont, un client cu un camp gol, o
    // propunere de import neconfirmata, un contor si fisiere scrise pe disc
    firmaId = (await prisma.firma.create({ data: { denumire: "Firma Mutare S36 SRL", cui: "RO36", nrRegCom: "J36", adresa: "M", telefon: "36", email: "mutare-s36@exemplu.local" } })).id;
    const cont = await creeazaUtilizatorTest("mutare-s36-admin@exemplu.local", "ADMINISTRATOR", { firmaId, serieOferta: "MUT", adaosProcent: 1 });
    await prisma.client.create({ data: { nume: "Client Mutare", telefon: "0736000036", telefonNormalizat: "0736000036", adresa: "Str. Mutării 36", localitate: "", creatDeId: cont.id } });
    await prisma.contorSerie.upsert({ where: { serie: "MUT" }, update: { ultimulNumar: 7 }, create: { serie: "MUT", ultimulNumar: 7 } });
    const compartiment = (await prisma.compartiment.findFirst()) ?? (await prisma.compartiment.create({ data: { denumire: "Mutare S36 Comp", codScurt: "M36", tip: "FURNIZOR", moneda: "EUR", modPret: "LISTA_ACHIZITIE" } }));
    await prisma.importPropunere.create({ data: { compartimentId: compartiment.id, creatDeId: cont.id, status: "PROPUSA", areReferinte: false, fisiere: [], diferente: { produse: {}, referinte: {} }, raport: { fisiere: [], totaluri: {}, primulImport: false }, erori: [], avertizari: [], randuri: { produse: [{ cod: "X" }], referinte: [] } } });
    scrie(path.join(env.dateDir, "sigle", "mutare-s36.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 36]));
    await prisma.firma.update({ where: { id: firmaId }, data: { logo: "sigle/mutare-s36.png" } });
    await scrieExport(zipComplet);
  }, 300_000);

  it("forma exportului: complet sau de firmă, formatul, numărătorile, fișierele — fără a despacheta nimic pe disc", async () => {
    const e = citesteExportul(zipComplet);
    expect(e).toMatchObject({ complet: true, tip: "complet", areParole: true, deProba: false });
    expect(e.format).toBeGreaterThanOrEqual(2);
    expect(e.numaratori.firma).toBe(await prisma.firma.count());
    expect(e.fisiereSpuse).toBe(e.fisiere.length);
    expect(e.fisiere.some((f) => f.cale === "sigle/mutare-s36.png" && f.marime === 5)).toBe(true);
    // un export de firma: felul e spus, numele firmei nu iese din script
    const zipFirma = path.join(EXPORTURI, "export-firma.zip");
    await scrieExport(zipFirma, { firmaId });
    const f = citesteExportul(zipFirma);
    expect(f).toMatchObject({ complet: false, tip: "firmă" });
    expect(JSON.stringify(f)).not.toContain("Firma Mutare S36");
    // un ZIP oarecare nu e un export
    const oarecare = new AdmZip();
    oarecare.addFile("ceva.txt", Buffer.from("abc"));
    const zipOarecare = path.join(EXPORTURI, "oarecare.zip");
    oarecare.writeZip(zipOarecare);
    expect(() => citesteExportul(zipOarecare)).toThrow(/nu e un export/);
    // linia de comanda: complet -> 0; de firma -> 2; felul cerut si nepotrivit -> 7
    expect(nod("dovada.mjs", ["export", zipComplet]).status).toBe(0);
    expect(nod("dovada.mjs", ["export", zipFirma]).status).toBe(2);
    expect(nod("dovada.mjs", ["export", zipOarecare]).status).toBe(1);
    const cerutDeProba = nod("dovada.mjs", ["export", zipComplet, "--doar-de-proba"]);
    expect(cerutDeProba.status).toBe(7);
    expect(cerutDeProba.stderr).toMatch(/exportul nu e de probă/);
    expect(nod("dovada.mjs", ["export", zipComplet, "--doar-reale"]).status).toBe(0);
  });

  it("un export în care toate firmele poartă semnul de probă e „de probă”; cerut ca export de date reale, e refuzat", () => {
    const zip = new AdmZip(zipComplet);
    // (scris cum scrie softul exportul: „;” intre coloane, cu semnul de inceput UTF-8)
    zip.updateFile("date/firma.csv", Buffer.from(`\uFEFFid;denumire\r\nf1;"Demo Unu SRL ${SEMN_FIRMA_DE_PROBA}"\r\nf2;"Demo Doi; SRL ${SEMN_FIRMA_DE_PROBA}"\r\n`));
    const deProba = path.join(EXPORTURI, "export-de-proba.zip");
    zip.writeZip(deProba);
    expect(citesteExportul(deProba)).toMatchObject({ complet: true, deProba: true, firme: 2, firmeDeProba: 2 });
    expect(nod("dovada.mjs", ["export", deProba, "--doar-de-proba"]).status).toBe(0);
    const r = nod("dovada.mjs", ["export", deProba, "--doar-reale"]);
    expect(r.status).toBe(7);
    expect(r.stderr).toMatch(/exportul e de probă — nu e mutarea adevărată/);
  });

  it("export-de-proba refuză o bază în care vreo firmă nu e de probă — și nu scrie niciun fișier", { timeout: 120_000 }, () => {
    const iesire = path.join(EXPORTURI, "nu-se-scrie.zip");
    // un fisier de iesire din folderul de date e refuzat inainte de orice: exportul s-ar arhiva pe sine
    const inDate = path.join(path.resolve(env.dateDir), "s36a", "s-ar-citi-pe-sine.zip");
    const refuz = nod("export-de-proba.ts", [inDate]);
    expect(refuz.status).toBe(2);
    expect(refuz.stderr).toMatch(/fișierul de ieșire e în folderul de date/);
    expect(existsSync(inDate)).toBe(false);
    const r = nod("export-de-proba.ts", [iesire]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/Refuzat: \d+ din \d+ firme nu au semnul/);
    // numele firmelor nu se arata
    expect(r.stderr + r.stdout).not.toContain("Firma Mutare S36");
    expect(existsSync(iesire)).toBe(false);
  });

  it("de la un capăt la altul: exportul e restaurat pe o schemă făcută pentru asta, dovezile sunt comparate, iar schema și folderul repetiției sunt șterse la sfârșit", { timeout: 600_000 }, async () => {
    const r = nod("proba-de-restaurare.mjs", ["--export", zipComplet, "--nume", "s36a", "--baza-de-lucru", "--rezultat", rezultat], {
      PROBA_BAZA_URL: process.env.DATABASE_URL,
      MUTARE_BAZA_DE_LUCRU_URL: process.env.DATABASE_URL,
      MUTARE_DATE_DE_LUCRU: path.resolve(env.dateDir),
    });
    const spus = r.stdout + r.stderr;
    expect(existsSync(rezultat), spus).toBe(true);
    const rez = JSON.parse(text(rezultat));
    // curatenia: schema si folderul repetitiei nu mai exista
    expect(rez.curatenie).toEqual({ schemaMaiExista: false, folderulMaiExista: false });
    expect(existsSync(path.join(SERVER, "data-test", "mutare-s36a"))).toBe(false);
    const c = new pg.Client({ connectionString: (() => { const u = new URL(process.env.DATABASE_URL as string); u.searchParams.delete("schema"); return u.toString(); })() });
    await c.connect();
    try {
      expect((await c.query("SELECT 1 FROM pg_namespace WHERE nspname = 'test_mutare_s36a'")).rowCount).toBe(0);
    } finally {
      await c.end();
    }
    expect(spus).toMatch(/Curățenia: schema test_mutare_s36a — ștearsă; folderul repetiției — șters\./);
    // ce a iesit: toate numaratorile exportului s-au regasit, fisierele sunt aceleasi, fiecare fisier numit e pe disc
    expect(rez.pasi.restaurareSecunde).toBeGreaterThanOrEqual(0);
    expect(rez.numaratoriFataDeExport).toEqual([]);
    expect(rez.comparare.fisiere.lafel).toBe(true);
    expect(rez.comparare.migrari.lafel).toBe(true);
    expect(rez.comparare.contoareLaFel).toBe(true);
    expect(rez.numite.restaurat.negasite).toBe(0);
    // campul gol al clientului s-a intors „necompletat”: e prins si numit, cu tabelul si coloana lui
    const client = rez.comparare.tabeleCareDifera.find((t: { tabel: string }) => t.tabel === "client");
    expect(client.coloaneDoarGol).toContain("localitate");
    expect(rez.detalii.client.coloane.find((x: { coloana: string }) => x.coloana === "localitate").golNecompletat).toBeGreaterThanOrEqual(1);
    expect(spus).toMatch(/localitate: \d+ rânduri, din care „gol” devenit „necompletat”: \d+/);
    expect(r.status).toBe(3);
    // propunerile neconfirmate sunt numarate (50 d)
    expect(rez.propuneri.PROPUSA).toBeGreaterThanOrEqual(1);
    // nimic din continut in rezultat sau in ce s-a spus
    for (const continut of ["Firma Mutare S36", "Client Mutare", "0736000036", "mutare-s36-admin", "Str. Mutării"]) {
      expect(text(rezultat), continut).not.toContain(continut);
      expect(spus, continut).not.toContain(continut);
    }
    // adresa bazei (cu parola ei) nu apare
    const parola = new URL(process.env.DATABASE_URL as string).password;
    expect(Boolean(parola) && (spus + text(rezultat)).includes(parola)).toBe(false);
    expect((spus + text(rezultat)).includes("postgresql://")).toBe(false);
    // baza din care s-a citit nu a fost atinsa: firma si clientul sunt tot acolo
    expect(await prisma.firma.count({ where: { id: firmaId } })).toBe(1);
  });

  it("53.1, 53.3 și 53.4 — pe o bază doar cu date de probă: export-de-proba lasă rândul de jurnal al butonului din ecran; dovada îl lasă deoparte și exportul rămâne „la zi”; proba de restaurare cu dovada dată trece doar cu îngăduința pe coloana numită", { timeout: 900_000 }, async () => {
    const schema = "test_s36a_proba";
    const u = new URL(process.env.DATABASE_URL as string);
    u.searchParams.set("schema", schema);
    const date = path.join(LUCRU, "date-proba");
    mkdirSync(date, { recursive: true });
    // setarile comenzilor pornite de aici vin doar din mediul comenzii (ca la proba de restaurare); citirea lui .env e oprita
    const mediu = {
      ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(DATABASE_URL|DATABASE_URL_TEST|SHADOW_DATABASE_URL|PROBA_|MUTARE_|SESSION_SECRET|DATE_DIR|STARE_DIR|WEB_DIST|NODE_ENV|PORT|ADMIN_)/.test(k))),
      DOTENV_CONFIG_PATH: path.join(LUCRU, "fara-env"),
      DATABASE_URL: u.toString(),
      SESSION_SECRET: "s".repeat(64),
      DATE_DIR: date,
    };
    const script = (nume: string) => path.join(SERVER, "scripts", "mutare", nume);
    const faraSchema = new URL(process.env.DATABASE_URL as string);
    faraSchema.searchParams.delete("schema");
    const c = new pg.Client({ connectionString: faraSchema.toString() });
    await c.connect();
    try {
      await c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      const migrari = spawnSync("npx prisma migrate deploy", { shell: true, cwd: SERVER, env: mediu, encoding: "utf8" });
      expect(migrari.status, (migrari.stdout + migrari.stderr).replace(/postgresql:\/\/\S+/g, "…")).toBe(0);
      // o singura firma, de proba, cu un camp de text gol intr-o coloana care poate ramane necompletata
      // (clipele scrierii, in UTC, cum le scrie softul — si dinaintea exportului)
      await c.query(`INSERT INTO "${schema}".firma (id, denumire, cui, "nrRegCom", adresa, telefon, email, observatii, "createdAt", "updatedAt") VALUES ('f-proba', $1, 'RO1', 'J1', 'A', '1', 'proba@exemplu.local', '', (now() AT TIME ZONE 'UTC') - interval '1 hour', (now() AT TIME ZONE 'UTC') - interval '1 hour')`, [`Demo SRL ${SEMN_FIRMA_DE_PROBA}`]);
      const zip = path.join(EXPORTURI, "export-proba-s36a.zip");
      const e = spawnSync(process.execPath, ["--import", "tsx", script("export-de-proba.ts"), zip], { encoding: "utf8", cwd: SERVER, env: mediu });
      expect(e.status, e.stdout + e.stderr).toBe(0);
      // acelasi rand de jurnal ca butonul din ecran (adm/routes.ts), fara cont: exportul e pornit din linia de comanda
      const jurnal = (await c.query(`SELECT "utilizatorId", "numeUtilizatorLaMoment", entitate, "entitateId", actiune, camp, "valoareInainte", "valoareDupa" FROM "${schema}".jurnal_intrare`)).rows;
      expect(jurnal).toEqual([{ utilizatorId: null, numeUtilizatorLaMoment: "export-de-proba (linia de comandă)", entitate: "Export", entitateId: "export-proba-s36a.zip", actiune: "export_descarca_tot", camp: null, valoareInainte: null, valoareDupa: expect.stringMatching(/^\d+ rânduri, 0 fișiere$/) }]);
      // dovada, cu exportul: randul e lasat deoparte, numit si numarat; exportul e „la zi” (cod 0)
      const dovada = path.join(LUCRU, "dovada-proba.json");
      const faDovada = () => spawnSync(process.execPath, [script("dovada.mjs"), "baza", "--date", date, "--export", zip, "--iesire", dovada], { encoding: "utf8", cwd: SERVER, env: mediu });
      let d = faDovada();
      expect(d.status, d.stdout + d.stderr).toBe(0);
      expect(d.stdout).toMatch(/Lăsate deoparte \(în afara numărătorilor și a sumelor\): jurnal_intrare — 1 rând de jurnal al exporturilor/);
      expect(d.stdout).toMatch(/Scrise sau schimbate în bază după clipa exportului: nimic\./);
      expect(d.stdout).toMatch(/Exportul față de bază: aceleași numărători, la toate tabelele; fișierele: aceleași\./);
      // 53.4: proba de restaurare cu dovada data (o singura citire a bazei) — golul firmei s-a intors „necompletat”
      const rezultat = path.join(LUCRU, "proba-cu-dovada.json");
      const proba = (...args: string[]) => nod("proba-de-restaurare.mjs", ["--export", zip, "--nume", "s36proba", "--dovada", dovada, "--numele-dovezii", "birou", "--rezultat", rezultat, "--doar-de-proba", ...args], { PROBA_BAZA_URL: process.env.DATABASE_URL });
      let p = proba();
      expect(p.status, p.stdout + p.stderr).toBe(3);
      expect(p.stdout).toMatch(/NU trece fără îngăduința dată anume pentru: firma\.observatii/);
      expect(p.stdout).toMatch(/jurnal_intrare: lăsate deoparte la birou 1 rând de jurnal al exporturilor/);
      expect(JSON.parse(text(rezultat)).rezultat).toBe("doar gol / necompletat");
      // ingaduinta pe alta coloana nu ajuta; pe coloana numita, trece
      expect(proba("--ingaduie-gol-necompletat", "firma.adresa").status).toBe(3);
      p = proba("--ingaduie-gol-necompletat", "firma.observatii");
      expect(p.status, p.stdout + p.stderr).toBe(0);
      expect(p.stdout).toMatch(/îngăduită anume: trece/);
      const rez = JSON.parse(text(rezultat));
      expect(rez.rezultat).toBe("doar gol / necompletat — îngăduit pe coloanele numite");
      expect(rez.comparare.golNecompletat).toEqual({ coloane: ["firma.observatii"], neingaduite: [] });
      expect(rez.curatenie).toEqual({ schemaMaiExista: false, folderulMaiExista: false });
      expect(proba("--ingaduie-gol-necompletat", "da").status).toBe(1);
      // un rand scris dupa export (o intrare in cont, de pilda): dovada o spune, iar exportul nu mai e „la zi” (6)
      await c.query(`INSERT INTO "${schema}".jurnal_intrare (id, "numeUtilizatorLaMoment", entitate, "entitateId", actiune) VALUES ('j-dupa', 'cineva', 'Autentificare', 'x', 'intrare')`);
      await c.query(`UPDATE "${schema}".jurnal_intrare SET moment = (now() AT TIME ZONE 'UTC') WHERE id = 'j-dupa'`);
      d = faDovada();
      expect(d.stdout).toMatch(/Scrise sau schimbate în bază după clipa exportului: jurnal_intrare: 1\./);
      expect(d.stdout).toMatch(/EXPORTUL NU mai e la zi/);
      expect(d.status).toBe(6);
    } finally {
      await c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await c.end();
    }
  });

  it("motorul repetiției refuză un export de firmă și o schemă sau un folder rămase de la altă rulare — și nu șterge ce nu a făcut el", { timeout: 120_000 }, async () => {
    const zipFirma = path.join(EXPORTURI, "export-firma.zip");
    const mediu = { PROBA_BAZA_URL: process.env.DATABASE_URL, MUTARE_BAZA_DE_LUCRU_URL: process.env.DATABASE_URL, MUTARE_DATE_DE_LUCRU: path.resolve(env.dateDir) };
    let r = nod("proba-de-restaurare.mjs", ["--export", zipFirma, "--nume", "s36refuz", "--baza-de-lucru", "--rezultat", path.join(LUCRU, "refuz.json")], mediu);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/nu e un export complet/);
    // un folder al repetitiei care exista deja: refuza si il lasa neatins
    const ramas = path.join(SERVER, "data-test", "mutare-s36refuz");
    scrie(path.join(ramas, "al-altcuiva.txt"), "nu se sterge");
    r = nod("proba-de-restaurare.mjs", ["--export", zipComplet, "--nume", "s36refuz", "--baza-de-lucru", "--rezultat", path.join(LUCRU, "refuz.json")], mediu);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/folderul repetiției există deja/);
    expect(existsSync(path.join(ramas, "al-altcuiva.txt"))).toBe(true);
    rmSync(ramas, { recursive: true, force: true });
    // numele repetitiei: doar litere mici, cifre si „_”
    expect(nod("proba-de-restaurare.mjs", ["--export", zipComplet, "--nume", "Rău; DROP", "--baza-de-lucru", "--rezultat", path.join(LUCRU, "refuz.json")], mediu).status).toBe(1);
  });
});

// ================================================================================================ 50 b
descrie("S36 — (50 b) o singură operație odată", () => {
  const srv = path.join(LUCRU, "operatii-srv");
  const martori = path.join(LUCRU, "operatii-martori");
  const incet = path.join(LUCRU, "incet.sh");
  const jurnale = () => (existsSync(path.join(srv, "jurnale")) ? readdirSync(path.join(srv, "jurnale")).filter((f) => f.endsWith(".jurnal")).sort() : []);
  const ruleaza = (comanda: string, mediu: Record<string, string> = {}) => bash(`PATH="${px(martori)}:$PATH"; ${comanda}`, { OFERTARE_RADACINA: px(srv), ...mediu });
  // porneste o operatie lunga fara a o astepta; intoarce cand jurnalul ei si-a scris numarul
  async function pornesteLunga(secunde: number) {
    const inainte = jurnale().length;
    const copil = spawnSync(BASH, ["-c", `PATH="${px(martori)}:$PATH"; (bash "${px(incet)}" ${secunde} > /dev/null 2>&1 &) ; sleep 0.2`], { encoding: "utf8", env: { ...process.env, MSYS: "winsymlinks:lnk", OFERTARE_RADACINA: px(srv) } });
    expect(copil.status).toBe(0);
    const inceput = Date.now();
    while (Date.now() - inceput < 20000) {
      const j = jurnale();
      if (j.length > inainte && existsSync(path.join(srv, "jurnale", `${j[j.length - 1]}.pid`))) return j[j.length - 1];
      await pauza(200);
    }
    throw new Error("operația lungă nu a pornit");
  }
  async function asteaptaSfarsitul(nume: string, ms = 40000) {
    const inceput = Date.now();
    while (Date.now() - inceput < ms) {
      if (/^=== incheiat: /m.test(text(path.join(srv, "jurnale", nume)))) return;
      await pauza(250);
    }
    throw new Error("operația nu și-a scris sfârșitul");
  }

  beforeAll(() => {
    for (const d of [srv, martori]) mkdirSync(d, { recursive: true });
    writeFileSync(path.join(martori, "id"), ROOT);
    writeFileSync(path.join(martori, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    writeFileSync(
      incet,
      `#!/usr/bin/env bash
set -euo pipefail
source "${px(path.join(PE_SERVER, "comun.sh"))}"
principal() {
  ca_operatie lunga "$@"
  spune "încep"
  sleep "\${1:-1}"
  spune "gata"
}
principal "$@"
`,
    );
    bash(`chmod +x "${px(martori)}"/* "${px(incet)}"`);
  });

  it("cât merge o operație, a doua e refuzată: i se spune care e în lucru și cum se urmărește; nu își face jurnal", { timeout: 60_000 }, async () => {
    const prima = await pornesteLunga(4);
    const r = ruleaza(`bash "${px(incet)}" 1`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/o altă operație e în lucru \(„lunga”, pornită la \d{4}-\d{2}-\d{2}_\d{6}\)/);
    expect(r.err).toMatch(/intretinere\.sh ultima-operatie/);
    expect(r.out).not.toMatch(/încep/);
    expect(jurnale()).toEqual([prima]);
    // stare.sh / intretinere.sh arata operatia in lucru; dupa ce se incheie, urmatoarea porneste
    await asteaptaSfarsitul(prima);
    await pauza(1100);
    const a_doua = ruleaza(`bash "${px(incet)}" 0`);
    expect(a_doua.cod, a_doua.err).toBe(0);
    expect(a_doua.out).toMatch(/gata/);
    expect(jurnale().length).toBe(2);
    // zavorul pornirii nu ramane in urma
    expect(existsSync(path.join(srv, "jurnale", ".porneste"))).toBe(false);
  });

  it("un jurnal rămas fără sfârșit, al unei operații care nu mai merge, nu ține în loc operațiile următoare", { timeout: 60_000 }, async () => {
    await pauza(1100);
    scrie(path.join(srv, "jurnale", "2026-12-01_010101_moarta.jurnal"), "=== operatia moarta · inceputa la 2026-12-01T01:01:01+02:00\n");
    scrie(path.join(srv, "jurnale", "2026-12-01_010101_moarta.jurnal.pid"), "999999\n");
    const r = ruleaza(`bash "${px(incet)}" 0`);
    expect(r.cod, r.err).toBe(0);
  });

  it("copia de noapte așteaptă puțin o operație în lucru; dacă tot nu poate porni, lasă rând „esuata” și o spune", { timeout: 90_000 }, async () => {
    await pauza(1100);
    rmSync(path.join(srv, "stare"), { recursive: true, force: true });
    // (1) operatia in lucru se incheie in timpul asteptarii: copia porneste (pe un server fara versiune spune ca nu are ce copia)
    let lunga = await pornesteLunga(3);
    let r = ruleaza(`bash "${px(path.join(PE_SERVER, "copie.sh"))}" noapte`, { OFERTARE_ASTEPTAREA_COPIEI: "30" });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/O altă operație e în lucru .*: aștept cel mult 30 secunde/);
    expect(r.out).toMatch(/Nicio versiune instalată încă: nu am ce copia\./);
    expect(existsSync(path.join(srv, "stare", "loc1.stare"))).toBe(false);
    await asteaptaSfarsitul(lunga);
    // (2) operatia in lucru tine mai mult decat asteptarea: copia nu porneste si lasa rand „esuata”
    await pauza(1100);
    lunga = await pornesteLunga(8);
    r = ruleaza(`bash "${px(path.join(PE_SERVER, "copie.sh"))}" noapte`, { OFERTARE_ASTEPTAREA_COPIEI: "0" });
    expect(r.cod).not.toBe(0);
    expect(r.out).toMatch(/Copia de noapte NU s-a făcut: operația „lunga” era încă în lucru/);
    expect(r.err).toMatch(/o altă operație e în lucru/);
    expect(text(path.join(srv, "stare", "loc1.stare"))).toMatch(/^\d{4}-\d{2}-\d{2}T[^;]+;esuata;0\n$/);
    await asteaptaSfarsitul(lunga);
    // copia dinaintea unei actualizari, chemata din alta operatie, nu e oprita de regula: scrie in jurnalul ei
    expect(text(path.join(PE_SERVER, "copie.sh"))).toMatch(/"\$1" == "noapte" && -z "\$\{OFERTARE_OPERATIE:-\}"/);
  });
});

// ================================================================================================ 50 c și felul datelor
descrie("S36 — (50 c) ordonarea bazei e o setare a serverului; felul datelor; scripturile de probă refuză pe date reale", () => {
  const martori = path.join(LUCRU, "server-martori");
  const server = (nume: string) => ({ radacina: path.join(LUCRU, `srv-${nume}`), urme: path.join(LUCRU, `urme-${nume}`) });
  type Srv = ReturnType<typeof server>;
  const mediu = (s: Srv, inPlus: Record<string, string> = {}) => ({ OFERTARE_RADACINA: px(s.radacina), MARTOR_DIR: px(s.urme), OFERTARE_TERMEN_SANATATE: "4", ...inPlus });
  const ruleaza = (s: Srv, script: string, args = "", inPlus: Record<string, string> = {}) => bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(PE_SERVER, script))}" ${args}`, mediu(s, inPlus));
  const dinComun = (s: Srv, comanda: string) => bash(`PATH="${px(martori)}:$PATH"; source "${px(path.join(PE_SERVER, "comun.sh"))}"; ${comanda}`, mediu(s));
  const docker = (s: Srv) => (existsSync(path.join(s.urme, "docker.log")) ? text(path.join(s.urme, "docker.log")).split("\n").filter(Boolean) : []);
  const pune = (s: Srv, nume: string, valoare: string) => writeFileSync(path.join(s.urme, nume), valoare);
  const are = (s: Srv, ...parti: string[]) => existsSync(path.join(s.radacina, ...parti));
  const SETARI = "ADRESA_APLICATIEI=proba.exemplu.test\nBAZA_NUME=ofertare_proba\nBAZA_UTILIZATOR=ofertare\nPROBA_PAROLA=parola-de-masuratoare\n";

  function pregateste(nume: string, setari = SETARI): Srv {
    const s = server(nume);
    for (const d of [s.radacina, s.urme]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    scrie(path.join(s.radacina, "setari", "server.env"), setari);
    scrie(path.join(s.radacina, "setari", "versiune.env"), "ETICHETA=abc1234\nDATA=2026-12-25T01:00:00+02:00\n");
    scrie(path.join(s.radacina, "curenta", "instalare", "compose.yml"), text(path.join(INSTALARE, "compose.yml")));
    return s;
  }
  // exportul si dovada de la birou, asa cum le lasa trimite-exportul in folderul mutarii
  function cuExport(s: Srv, nume = "export-2026-12-25.zip") {
    scrie(path.join(s.radacina, "mutare", nume), "continutul exportului");
    scrie(path.join(s.radacina, "mutare", "dovada-birou.json"), "{}");
    return nume;
  }
  const ordinea = (s: Srv, ...bucati: string[]) => {
    const log = docker(s);
    let de = -1;
    for (const b of bucati) {
      const i = log.findIndex((rand, n) => n > de && rand.includes(b));
      expect(i, `„${b}” nu apare (în ordine) în ce i s-a cerut lui docker:\n${log.join("\n")}`).toBeGreaterThan(de);
      de = i;
    }
  };

  beforeAll(() => {
    rmSync(martori, { recursive: true, force: true });
    mkdirSync(martori, { recursive: true });
    writeFileSync(path.join(martori, "id"), ROOT);
    writeFileSync(path.join(martori, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    // pe Windows nu exista utilizatorul 1000: „install” doar face folderul (si tine minte ce i s-a cerut), „chown” nu face nimic
    writeFileSync(path.join(martori, "install"), '#!/usr/bin/env bash\nprintf \'%s\\n\' "$*" >> "$MARTOR_DIR/install.log"\nmkdir -p "${@: -1}"\n');
    writeFileSync(path.join(martori, "chown"), "#!/usr/bin/env bash\nexit 0\n");
    // docker, inlocuit de un martor: tine minte ce i s-a cerut; baza si folderul de date sunt doua numere tinute
    // in fisiere; aplicatia „merge” cat exista un fisier-semn; fiecare pas al mutarii iese cu codul cerut de test
    writeFileSync(
      path.join(martori, "docker"),
      `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$MARTOR_DIR/docker.log"
toate="$*"
citeste() { if [[ -e "$MARTOR_DIR/$1" ]]; then cat "$MARTOR_DIR/$1"; else printf '%s' "$2"; fi; }
case "$1" in
  run)
    if [[ "$toate" == *"find /date -mindepth 1 -delete"* ]]; then printf 0 > "$MARTOR_DIR/fisiere"
    elif [[ "$toate" == *"find /date -mindepth 1 | wc -l"* ]]; then printf '%s\\n' "$(citeste fisiere 0)"
    fi ;;
  compose)
    if [[ "$toate" == *" ps --quiet --status running aplicatie"* ]]; then
      if [[ -e "$MARTOR_DIR/aplicatia-merge" ]]; then echo abc123; fi
    elif [[ "$toate" == *"/api/sanatate"* ]]; then
      [[ -e "$MARTOR_DIR/aplicatia-merge" && ! -e "$MARTOR_DIR/aplicatia-nu-raspunde" ]] || exit 1
      echo '{"status":"ok","versiune":{"commit":"abc1234","data":null}}'
    elif [[ "$toate" == *" stop aplicatie" ]]; then rm -f "$MARTOR_DIR/aplicatia-merge"
    elif [[ "$toate" == *"query_to_xml"* ]]; then printf 'client;%s\\nfirma;0\\n' "$(citeste randuri 0)"
    elif [[ "$toate" == *"DROP DATABASE"* ]]; then
      # ca baza adevarata: nu se lasa stearsa cat aplicatia e legata la ea
      if [[ -e "$MARTOR_DIR/aplicatia-merge" ]]; then
        echo "ERROR:  database is being accessed by other users" >&2
        exit 1
      fi
      printf 0 > "$MARTOR_DIR/randuri"
    elif [[ "$toate" == *"export-de-proba.ts"* ]]; then
      # exportul de proba al serverului: fisierul apare in folderul dat containerului ca /mutare
      gazda="$(sed -n 's/.* -v \\([^ ]*\\):\\/mutare:rw .*/\\1/p' <<< "$toate")"
      [[ "$(citeste cod-export-proba 0)" != "0" ]] || echo "export" > "$gazda/\${toate##*/mutare/}"
      exit "$(citeste cod-export-proba 0)"
    elif [[ "$toate" == *"pg_collation"* ]]; then citeste ordonare-cunoscuta 1
    elif [[ "$toate" == *"datlocprovider"* ]]; then echo "icu: und"
    elif [[ "$toate" == *"dovada.mjs export"* ]]; then exit "$(citeste cod-export 0)"
    elif [[ "$toate" == *"npm run --silent restore"* ]]; then
      printf 5 > "$MARTOR_DIR/randuri"
      printf 3 > "$MARTOR_DIR/fisiere"
      exit "$(citeste cod-restaurare 0)"
    elif [[ "$toate" == *"dovada.mjs baza"* ]]; then
      gazda="$(sed -n 's/.* -v \\([^ ]*\\):\\/mutare:rw .*/\\1/p' <<< "$toate")"
      iesire="\${toate##*--iesire /mutare/}"
      [[ -z "$gazda" || "$(citeste cod-dovada 0)" != "0" ]] || echo "{}" > "$gazda/\${iesire%% *}"
      exit "$(citeste cod-dovada 0)"
    elif [[ "$toate" == *"dovada.mjs compara"* ]]; then
      echo "REZULTAT: martor"
      exit "$(citeste cod-compara 0)"
    elif [[ "$toate" == *" up --detach --no-build" ]]; then touch "$MARTOR_DIR/aplicatia-merge"
    fi ;;
esac
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
  });

  it("orice bază goală e făcută cu ordonarea din setare, scrisă explicit — implicit „und”", () => {
    const s = pregateste("ordonare");
    let r = dinComun(s, "ordonarea_bazei; echo; fa_baza_goala ofertare_proba_noua");
    expect(r.cod, r.err).toBe(0);
    expect(r.out.trim()).toBe("und");
    expect(docker(s).at(-1)).toMatch(/CREATE DATABASE "ofertare_proba_noua" TEMPLATE template0 ENCODING 'UTF8' LOCALE_PROVIDER icu ICU_LOCALE 'und'/);
    // cu setarea pusa: baza goala o poarta
    writeFileSync(path.join(s.radacina, "setari", "server.env"), `${SETARI}BAZA_ORDONARE=ro\n`);
    r = dinComun(s, "fa_baza_goala ofertare_proba_noua");
    expect(docker(s).at(-1)).toMatch(/LOCALE_PROVIDER icu ICU_LOCALE 'ro'/);
    // o setare care nu arata a ordonare e refuzata, nu trimisa bazei
    writeFileSync(path.join(s.radacina, "setari", "server.env"), `${SETARI}BAZA_ORDONARE=ro'; DROP DATABASE x; --\n`);
    const inainte = docker(s).length;
    r = dinComun(s, "fa_baza_goala ofertare_proba_noua");
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/BAZA_ORDONARE nu arată a ordonare ICU/);
    expect(docker(s).length).toBe(inainte);
    // un nume de baza cu semne neasteptate e refuzat
    expect(dinComun(pregateste("ordonare"), 'fa_baza_goala "x\\"; DROP"').cod).not.toBe(0);
  });

  it("niciun script nu mai face o bază goală altfel: prima instalare ia ordonarea din setare, restul trec prin „fa_baza_goala”", () => {
    expect(text(path.join(INSTALARE, "compose.yml"))).toContain('POSTGRES_INITDB_ARGS: "--encoding=UTF8 --locale-provider=icu --icu-locale=${BAZA_ORDONARE:-und}"');
    const cuCreate = readdirSync(PE_SERVER).filter((f) => f.endsWith(".sh") && /CREATE DATABASE/.test(text(path.join(PE_SERVER, f))));
    expect(cuCreate).toEqual(["comun.sh"]);
    expect(text(path.join(PE_SERVER, "comun.sh")).match(/CREATE DATABASE/g)?.length).toBe(1);
    for (const [script, de] of [["restaureaza.sh", 2], ["teste.sh", 1], ["muta-datele.sh", 1]] as const) expect(text(path.join(PE_SERVER, script)).match(/fa_baza_goala "/g)?.length, script).toBe(de);
    expect(text(path.join(PE_SERVER, "pregateste-sistemul.sh"))).toMatch(/pune_setare_daca_lipseste BAZA_ORDONARE "\$ORDONARE_IMPLICITA"/);
    expect(text(path.join(INSTALARE, "server.env.exemplu"))).toMatch(/^BAZA_ORDONARE=$/m);
  });

  it("intretinere.sh ordonarea: arată setarea și ce poartă baza; schimbă setarea doar cu o ordonare pe care baza o cunoaște — fără a atinge restul setărilor", () => {
    const s = pregateste("intretinere");
    let r = ruleaza(s, "intretinere.sh", "ordonarea");
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/Ordonarea bazei — setarea serverului: und/);
    expect(r.out).toMatch(/Baza aplicației a fost făcută cu: icu: und/);
    r = ruleaza(s, "intretinere.sh", "ordonarea ro");
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/Setarea e acum: ro\./);
    expect(text(path.join(s.radacina, "setari", "server.env"))).toBe(`${SETARI}BAZA_ORDONARE=ro\n`);
    // inca o schimbare: randul e inlocuit, nu adaugat a doua oara
    expect(ruleaza(s, "intretinere.sh", "ordonarea en-US").cod).toBe(0);
    expect(text(path.join(s.radacina, "setari", "server.env"))).toBe(`${SETARI}BAZA_ORDONARE=en-US\n`);
    // o ordonare pe care baza nu o cunoaste, sau una cu semne neasteptate: refuzata, setarea ramane
    pune(s, "ordonare-cunoscuta", "0");
    r = ruleaza(s, "intretinere.sh", "ordonarea xx");
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/baza nu cunoaște ordonarea „xx”/);
    expect(ruleaza(s, "intretinere.sh", '"ordonarea" "ro;rm"').cod).not.toBe(0);
    expect(text(path.join(s.radacina, "setari", "server.env"))).toBe(`${SETARI}BAZA_ORDONARE=en-US\n`);
    // parola din setari nu a fost afisata
    expect(r.out + r.err).not.toContain("parola-de-masuratoare");
  });

  it("stare.sh spune felul datelor („de-proba” până la mutare, „reale” după) și răspunde la întrebările dinaintea mutării", () => {
    const s = pregateste("stare");
    expect(ruleaza(s, "stare.sh", "date").out.trim()).toBe("de-proba");
    pune(s, "randuri", "12");
    pune(s, "fisiere", "4");
    pune(s, "aplicatia-merge", "");
    expect(ruleaza(s, "stare.sh", "mutare").out.trim().split("\n")).toEqual(["versiune=abc1234", "date=de-proba", "aplicatia=merge", "randuri=12", "fisiere=4", "operatie=niciuna"]);
    rmSync(path.join(s.urme, "aplicatia-merge"));
    pune(s, "randuri", "0");
    pune(s, "fisiere", "0");
    expect(ruleaza(s, "stare.sh", "mutare").out).toMatch(/aplicatia=oprita\nranduri=0\nfisiere=0\n/);
    scrie(path.join(s.radacina, "setari", "date-reale"), "MUTATE_LA=2026-12-28T10:00:00+02:00\nVERSIUNE=abc1234\n");
    expect(ruleaza(s, "stare.sh", "date").out.trim()).toBe("reale");
    expect(ruleaza(s, "stare.sh", "mutare").out).toMatch(/^date=reale$/m);
    // un server fara nicio versiune instalata: o spune, fara sa intrebe docker
    const gol = pregateste("stare-gol");
    rmSync(path.join(gol.radacina, "curenta"), { recursive: true, force: true });
    expect(ruleaza(gol, "stare.sh", "mutare").out).toMatch(/aplicatia=neinstalata/);
    expect(docker(gol)).toEqual([]);
  });

  it("pe un server cu date reale, datele de probă și măsurătoarea B sunt refuzate de la început", () => {
    const s = pregateste("reale");
    scrie(path.join(s.radacina, "setari", "date-reale"), "MUTATE_LA=2026-12-28T10:00:00+02:00\nVERSIUNE=abc1234\n");
    for (const [script, args] of [["date-de-proba.sh", ""], ["date-de-proba.sh", "parola"], ["proba-b.sh", ""], ["proba-b.sh", "parola"]] as const) {
      const r = ruleaza(s, script, args);
      expect(r.cod, `${script} ${args}`).not.toBe(0);
      expect(r.err, `${script} ${args}`).toMatch(/serverul poartă date reale \(mutate la 2026-12-28T10:00:00\+02:00\)/);
      expect(r.out + r.err).not.toContain("parola-de-masuratoare");
    }
    expect(docker(s)).toEqual([]);
    expect(are(s, "jurnale")).toBe(false);
  });

  // ---------------------------------------------------------------------------------------------- muta-datele
  it("muta-datele, mutarea adevărată: migrări → restaurare → dovadă → comparare → pornire → semnul; exportul e șters de pe server", { timeout: 60_000 }, () => {
    const s = pregateste("mutare");
    const nume = cuExport(s);
    const r = ruleaza(s, "muta-datele.sh", nume);
    expect(r.cod, r.err + r.out).toBe(0);
    ordinea(s, "dovada.mjs export /mutare/export-2026-12-25.zip --doar-reale", "prisma migrate deploy", "npm run --silent restore -- /mutare/export-2026-12-25.zip", "dovada.mjs baza --iesire /mutare/dovada-server.json", "dovada.mjs compara /mutare/dovada-birou.json /mutare/dovada-server.json", "up --detach --no-build");
    // exportul trece intr-un folder doar al utilizatorului fara drepturi al imaginii (1000), nu al tuturor
    expect(text(path.join(s.urme, "install.log"))).toMatch(/^-d -m 700 -o 1000 -g 1000 \S+\/mutare\/pentru-container$/m);
    // restaurarea citeste exportul fara a-l putea schimba
    expect(docker(s).find((x) => x.includes("npm run --silent restore"))).toMatch(/pentru-container:\/mutare:ro aplicatie/);
    // aplicatia a pornit abia dupa comparare; semnul e scris, citibil doar de root, cu data si versiunea
    expect(existsSync(path.join(s.urme, "aplicatia-merge"))).toBe(true);
    expect(text(path.join(s.radacina, "setari", "date-reale"))).toMatch(/^MUTATE_LA=\d{4}-\d{2}-\d{2}T\S+\nVERSIUNE=abc1234\nEXPORT=export-2026-12-25\.zip\n$/);
    expect(r.out).toMatch(/Gata — MUTAREA a reușit/);
    expect(r.out).toMatch(/Urmează, imediat: prima copie a datelor reale/);
    // exportul nu mai e nicaieri pe server; dovezile (fara continut) raman pentru raport
    expect(r.out).toMatch(/Exportul a fost șters de pe server\./);
    expect(are(s, "mutare", nume)).toBe(false);
    expect(are(s, "mutare", "pentru-container")).toBe(false);
    expect(are(s, "mutare", "dovezi", "dovada-birou.json")).toBe(true);
    // a mers ca operatie: are jurnal, incheiat cu bine
    const jurnal = readdirSync(path.join(s.radacina, "jurnale")).find((f) => f.endsWith("_muta-datele.jurnal")) as string;
    expect(text(path.join(s.radacina, "jurnale", jurnal))).toMatch(/=== incheiat: .* · cod 0\n$/);
    // a doua oara, peste date reale: refuzata — si exportul adus din nou e sters
    rmSync(path.join(s.urme, "aplicatia-merge"));
    cuExport(s);
    const iar = ruleaza(s, "muta-datele.sh", nume);
    expect(iar.cod).not.toBe(0);
    expect(iar.out).toMatch(/serverul poartă deja date reale/);
    expect(are(s, "mutare", nume)).toBe(false);
  });

  it("muta-datele --repetitie: același drum, cu un export de probă; semnul „date reale” NU se scrie", { timeout: 60_000 }, () => {
    const s = pregateste("repetitie");
    const nume = cuExport(s);
    const r = ruleaza(s, "muta-datele.sh", `${nume} --repetitie`);
    expect(r.cod, r.err + r.out).toBe(0);
    ordinea(s, "dovada.mjs export /mutare/export-2026-12-25.zip --doar-de-proba", "prisma migrate deploy", "npm run --silent restore", "dovada.mjs compara", "up --detach --no-build");
    expect(r.out).toMatch(/REPETIȚIA a reușit/);
    expect(are(s, "setari", "date-reale")).toBe(false);
    expect(are(s, "mutare", nume)).toBe(false);
    expect(ruleaza(s, "stare.sh", "date").out.trim()).toBe("de-proba");
  });

  it("muta-datele: dacă verificarea nu iese, aplicația NU pornește, semnul NU se scrie, ce s-a restaurat se golește la loc, iar exportul e șters", { timeout: 60_000 }, () => {
    const s = pregateste("nu-iese");
    const nume = cuExport(s);
    pune(s, "cod-compara", "3");
    const r = ruleaza(s, "muta-datele.sh", nume);
    expect(r.cod).not.toBe(0);
    expect(r.out).toMatch(/verificarea NU a ieșit/);
    expect(r.out).toMatch(/MUTAREA NU A REUȘIT: aplicația nu a fost pornită/);
    expect(docker(s).some((x) => x.endsWith(" up --detach --no-build"))).toBe(false);
    expect(existsSync(path.join(s.urme, "aplicatia-merge"))).toBe(false);
    expect(are(s, "setari", "date-reale")).toBe(false);
    // baza a fost facuta din nou goala (cu ordonarea din setare), folderul de date a fost golit
    ordinea(s, "dovada.mjs compara", 'DROP DATABASE "ofertare_proba"', 'CREATE DATABASE "ofertare_proba" TEMPLATE template0', "find /date -mindepth 1 -delete");
    expect(r.out).toMatch(/baza: 0 rânduri; folderul de date: 0 fișiere\./);
    expect(are(s, "mutare", nume)).toBe(false);
    expect(are(s, "mutare", "pentru-container")).toBe(false);
    // „gol / necompletat” fara ingaduinta: la fel, cu mesajul lui; cu ingaduinta, steagul ajunge la comparare
    const g = pregateste("gol");
    cuExport(g);
    pune(g, "cod-compara", "4");
    const fara = ruleaza(g, "muta-datele.sh", nume);
    expect(fara.cod).not.toBe(0);
    expect(fara.out).toMatch(/singura diferență e „gol” devenit „necompletat”, iar îngăduința nu a fost dată/);
    expect(are(g, "setari", "date-reale")).toBe(false);
    const cu = pregateste("gol-ingaduit");
    cuExport(cu);
    expect(ruleaza(cu, "muta-datele.sh", `${nume} --ingaduie-gol-necompletat comanda.clientLocalitate`).cod).toBe(0);
    expect(docker(cu).find((x) => x.includes("dovada.mjs compara"))).toMatch(/dovada-server\.json --ingaduie-gol-necompletat comanda\.clientLocalitate$/);
    // 53.3: ingaduinta e o lista de coloane numite (cate una la fiecare „--ingaduie-gol-necompletat”), nu un „da” general
    const doua = pregateste("gol-doua");
    cuExport(doua);
    expect(ruleaza(doua, "muta-datele.sh", `${nume} --ingaduie-gol-necompletat comanda.clientLocalitate --ingaduie-gol-necompletat client.observatii`).cod).toBe(0);
    expect(docker(doua).find((x) => x.includes("dovada.mjs compara"))).toMatch(/dovada-server\.json --ingaduie-gol-necompletat comanda\.clientLocalitate --ingaduie-gol-necompletat client\.observatii$/);
    for (const gresit of ["--ingaduie-gol-necompletat", "--ingaduie-gol-necompletat da", "--ingaduie-gol-necompletat --repetitie", "--ingaduie-gol-necompletat comanda"]) {
      const general = pregateste("gol-general");
      cuExport(general);
      const r3 = ruleaza(general, "muta-datele.sh", `${nume} ${gresit}`);
      expect(r3.cod, gresit).not.toBe(0);
      expect(r3.out + r3.err, gresit).toMatch(/îngăduința se dă pe coloane numite/);
      expect(docker(general), gresit).toEqual([]);
    }
    // restaurarea insasi care nu reuseste: tot asa — golit la loc, fara aplicatie, fara semn
    const p = pregateste("restaurare-picata");
    cuExport(p);
    pune(p, "cod-restaurare", "1");
    const picata = ruleaza(p, "muta-datele.sh", nume);
    expect(picata.cod).not.toBe(0);
    expect(picata.out).toMatch(/restaurarea nu a reușit/);
    expect(docker(p).some((x) => x.includes("dovada.mjs compara"))).toBe(false);
    ordinea(p, "npm run --silent restore", 'DROP DATABASE "ofertare_proba"', "find /date -mindepth 1 -delete");
    expect(are(p, "mutare", nume)).toBe(false);
  });

  it("muta-datele refuză — fără să restaureze nimic și fără să golească ceva: aplicația merge, baza nu e goală, folderul de date nu e gol, export nepotrivit, dovadă lipsă", { timeout: 90_000 }, () => {
    const nume = "export-2026-12-25.zip";
    const cazuri: [string, (s: Srv) => void, RegExp, string?][] = [
      ["merge", (s) => pune(s, "aplicatia-merge", ""), /aplicația merge: întâi restaureaza\.sh --pune-deoparte/],
      ["baza", (s) => pune(s, "randuri", "3"), /baza nu e goală: întâi restaureaza\.sh --pune-deoparte/],
      ["folder", (s) => pune(s, "fisiere", "2"), /folderul de date nu e gol: întâi restaureaza\.sh --pune-deoparte/],
      ["export", (s) => pune(s, "cod-export", "7"), /exportul nu e bun pentru mutare/],
      ["export-rep", (s) => pune(s, "cod-export", "7"), /exportul nu e bun pentru repetiție/, "--repetitie"],
      ["dovada", (s) => rmSync(path.join(s.radacina, "mutare", "dovada-birou.json")), /lipsește dovada de la birou/],
    ];
    for (const [caz, strica, mesaj, argument] of cazuri) {
      const s = pregateste(`refuz-${caz}`);
      cuExport(s);
      strica(s);
      const r = ruleaza(s, "muta-datele.sh", `${nume} ${argument ?? ""}`);
      expect(r.cod, caz).not.toBe(0);
      expect(r.out, caz).toMatch(mesaj);
      const log = docker(s).join("\n");
      for (const interzis of ["prisma migrate deploy", "npm run --silent restore", "DROP DATABASE", "-delete", " up --detach --no-build\n"]) expect(`${log}\n`, `${caz}: ${interzis}`).not.toContain(interzis);
      expect(are(s, "setari", "date-reale"), caz).toBe(false);
      // exportul nu ramane pe server nici la refuz
      expect(are(s, "mutare", nume), caz).toBe(false);
      // ce era in baza si in folderul de date inainte a ramas neatins
      if (caz === "baza") expect(text(path.join(s.urme, "randuri"))).toBe("3");
      if (caz === "folder") expect(text(path.join(s.urme, "fisiere"))).toBe("2");
    }
    // fara export, cu un nume cu semne neasteptate, cu un argument necunoscut
    const s = pregateste("refuz-nume");
    expect(ruleaza(s, "muta-datele.sh", nume).out).toMatch(/nu găsesc exportul în folderul mutării/);
    expect(ruleaza(s, "muta-datele.sh", '"../export.zip"').out).toMatch(/semne neașteptate/);
    cuExport(s);
    expect(ruleaza(s, "muta-datele.sh", `${nume} --altceva`).out).toMatch(/argument necunoscut/);
    expect(docker(s)).toEqual([]);
  });

  it("54.1 — muta-datele: aplicația pornită care nu răspunde la /api/sanatate e întâi oprită, apoi se golește ce s-a restaurat; mesajul spune ce s-a întâmplat; semnul NU se scrie", { timeout: 60_000 }, () => {
    const s = pregateste("nu-raspunde");
    const nume = cuExport(s);
    pune(s, "aplicatia-nu-raspunde", "");
    const r = ruleaza(s, "muta-datele.sh", nume);
    expect(r.cod).not.toBe(0);
    expect(r.out).toMatch(/aplicația nu răspunde la \/api\/sanatate după 4 secunde/);
    // intai oprita, abia apoi golit ce s-a restaurat
    ordinea(s, "dovada.mjs compara", " up --detach --no-build", " stop aplicatie", 'DROP DATABASE "ofertare_proba"', 'CREATE DATABASE "ofertare_proba" TEMPLATE template0', "find /date -mindepth 1 -delete");
    expect(existsSync(path.join(s.urme, "aplicatia-merge"))).toBe(false);
    expect(r.out).toMatch(/baza: 0 rânduri; folderul de date: 0 fișiere\./);
    expect(r.out).not.toMatch(/nu am putut goli/);
    // mesajul spune ce s-a intamplat: pornita, n-a raspuns, oprita — nu „nu a fost pornita”
    expect(r.out).toMatch(/MUTAREA NU A REUȘIT: aplicația a fost pornită, nu a răspuns la \/api\/sanatate în 4 secunde și a fost oprită; ce s-a restaurat a fost golit\. Serverul e gol și oprit; semnul „date reale” nu a fost scris\. Datele de la birou nu au fost atinse\./);
    expect(r.out).not.toMatch(/aplicația nu a fost pornită/);
    expect(are(s, "setari", "date-reale")).toBe(false);
    expect(are(s, "mutare", nume)).toBe(false);
    // un singur fel de esec: serverul gol si oprit
    expect(ruleaza(s, "stare.sh", "mutare").out).toMatch(/date=de-proba\naplicatia=oprita\nranduri=0\nfisiere=0\n/);
    // la fel la repetitie
    const rep = pregateste("nu-raspunde-rep");
    cuExport(rep);
    pune(rep, "aplicatia-nu-raspunde", "");
    const r2 = ruleaza(rep, "muta-datele.sh", `${nume} --repetitie`);
    expect(r2.cod).not.toBe(0);
    expect(r2.out).toMatch(/aplicația a fost pornită, nu a răspuns la \/api\/sanatate în 4 secunde și a fost oprită/);
    expect(r2.out).not.toMatch(/REPETIȚIA a reușit/);
  });

  it("54.2 — un export rămas pe server: stare.sh spune câte și de când, fără nume; intretinere.sh scoate-exporturile le scoate, dar nu cât merge o operație", () => {
    const s = pregateste("ramas");
    expect(ruleaza(s, "stare.sh", "exporturi").out.trim()).toBe("Exporturi rămase în folderul mutării: niciunul.");
    const unu = path.join(s.radacina, "mutare", "export-2026-12-25.zip");
    const doi = path.join(s.radacina, "mutare", "pentru-container", "export-vechi.zip");
    scrie(unu, "continutul exportului");
    scrie(doi, "alt export");
    scrie(path.join(s.radacina, "mutare", "dovezi", "dovada-birou.json"), "{}");
    utimesSync(unu, new Date("2026-12-25T10:00:00"), new Date("2026-12-25T10:00:00"));
    utimesSync(doi, new Date("2026-12-20T08:30:00"), new Date("2026-12-20T08:30:00"));
    const r = ruleaza(s, "stare.sh", "exporturi");
    expect(r.out).toMatch(/ATENȚIE: în folderul mutării au rămas 2 exporturi \(cel mai vechi: din 2026-12-20 08:30\)\. Poartă parolele criptate ale conturilor: intretinere\.sh scoate-exporturile \(README, „un export rămas pe server”\)\./);
    // fara nume
    expect(r.out).not.toContain("export-2026");
    expect(r.out).not.toContain("export-vechi");
    // starea intreaga spune acelasi lucru
    expect(text(path.join(PE_SERVER, "stare.sh"))).toMatch(/\n  exporturi_ramase\n/);
    // cat merge o operatie (o mutare, de pilda), exporturile nu se scot
    const jurnalFals = path.join(s.radacina, "jurnale", "2026-12-25_100000_muta-datele.jurnal");
    scrie(jurnalFals, "=== operatia: muta-datele\n");
    const refuz = bash(`PATH="${px(martori)}:$PATH"; OFERTARE_OPERATIE="${px(jurnalFals)}" sleep 8 & echo $! > "${px(jurnalFals)}.pid"; bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" scoate-exporturile; cod=$?; kill %1 2> /dev/null; exit $cod`, mediu(s));
    rmSync(path.join(s.radacina, "jurnale"), { recursive: true, force: true });
    expect(refuz.cod).not.toBe(0);
    expect(refuz.err).toMatch(/o altă operație e în lucru \(„muta-datele”/);
    expect(existsSync(unu)).toBe(true);
    expect(existsSync(doi)).toBe(true);
    const scos = ruleaza(s, "intretinere.sh", "scoate-exporturile");
    expect(scos.cod, scos.err + scos.out).toBe(0);
    expect(scos.out).toMatch(/Am scos 2 exporturi din folderul mutării\./);
    expect(existsSync(unu)).toBe(false);
    expect(existsSync(doi)).toBe(false);
    // dovezile (numaratori si sume) raman
    expect(are(s, "mutare", "dovezi", "dovada-birou.json")).toBe(true);
    expect(ruleaza(s, "stare.sh", "exporturi").out.trim()).toBe("Exporturi rămase în folderul mutării: niciunul.");
    expect(ruleaza(s, "intretinere.sh", "scoate-exporturile").out).toMatch(/Niciun export de scos/);
    expect(text(path.join(INSTALARE, "README.md"))).toMatch(/un export rămas pe server/);
  });

  it("întoarcerea, partea de pe server: export-de-proba.sh face exportul de probă și dovada serverului (cu exportul ei) în folderul mutării; refuză pe date reale; „sterge” scoate ce a lăsat", { timeout: 60_000 }, () => {
    const s = pregateste("intoarcere");
    pune(s, "aplicatia-merge", "");
    const r = ruleaza(s, "export-de-proba.sh", "fa");
    expect(r.cod, r.err + r.out).toBe(0);
    ordinea(s, "scripts/mutare/export-de-proba.ts /mutare/export-de-proba-server.zip", "dovada.mjs baza --export /mutare/export-de-proba-server.zip --iesire /mutare/dovada-server-intoarcere.json");
    expect(text(path.join(s.urme, "install.log"))).toMatch(/^-d -m 700 -o 1000 -g 1000 \S+\/mutare\/intoarcere$/m);
    expect(are(s, "mutare", "intoarcere", "export-de-proba-server.zip")).toBe(true);
    expect(are(s, "mutare", "intoarcere", "dovada-server-intoarcere.json")).toBe(true);
    expect(r.out).toMatch(/Urmează, de la birou: adu-intoarcerea\.sh <folder>/);
    // a mers ca operatie
    expect(readdirSync(path.join(s.radacina, "jurnale")).some((x) => x.endsWith("_export-de-proba.jurnal"))).toBe(true);
    // a doua oara, cu exportul inca acolo: refuza
    expect(ruleaza(s, "export-de-proba.sh", "fa").out).toMatch(/există deja un export al întoarcerii/);
    const st = ruleaza(s, "export-de-proba.sh", "sterge");
    expect(st.cod, st.err + st.out).toBe(0);
    expect(are(s, "mutare", "intoarcere")).toBe(false);
    // aplicatia oprita: refuza (exportul se face din datele cu care merge aplicatia)
    rmSync(path.join(s.urme, "aplicatia-merge"));
    expect(ruleaza(s, "export-de-proba.sh", "fa").out).toMatch(/aplicația nu merge/);
    // pe date reale: refuzat de la inceput, fara docker
    const reale = pregateste("intoarcere-reale");
    scrie(path.join(reale.radacina, "setari", "date-reale"), "MUTATE_LA=2026-12-28T10:00:00+02:00\nVERSIUNE=abc1234\n");
    const refuz = ruleaza(reale, "export-de-proba.sh", "fa");
    expect(refuz.cod).not.toBe(0);
    expect(refuz.err).toMatch(/serverul poartă date reale/);
    expect(docker(reale)).toEqual([]);
  });

  it("repetiția, R1 și R7: dovada.sh ține minte dovada datelor de probă cu care merge aplicația și compară două dovezi; refuză pe date reale", { timeout: 60_000 }, () => {
    const s = pregateste("dovada-la-cerere");
    pune(s, "aplicatia-merge", "");
    let r = ruleaza(s, "dovada.sh", "fa s0");
    expect(r.cod, r.err + r.out).toBe(0);
    expect(docker(s).find((x) => x.includes("dovada.mjs baza"))).toMatch(/:\/mutare:rw aplicatie node scripts\/mutare\/dovada\.mjs baza --iesire \/mutare\/dovada-stare-s0\.json$/);
    expect(are(s, "mutare", "dovezi", "dovada-stare-s0.json")).toBe(true);
    expect(are(s, "mutare", "dovada-in-lucru")).toBe(false);
    expect(r.out).toMatch(/Dovada „s0” e ținută minte/);
    // nu scrie peste o dovada cu acelasi nume; numele: doar litere mici, cifre, liniuta
    expect(ruleaza(s, "dovada.sh", "fa s0").err).toMatch(/există deja o dovadă cu numele „s0”/);
    expect(ruleaza(s, "dovada.sh", "fa ../s1").err).toMatch(/numele dovezii/);
    expect(ruleaza(s, "dovada.sh", "fa").err).toMatch(/numele dovezii/);
    expect(ruleaza(s, "dovada.sh", "fa s1").cod).toBe(0);
    // compararea: dovezile sunt date containerului doar la citit; codul e cel al compararii
    r = ruleaza(s, "dovada.sh", "compara s0 s1");
    expect(r.cod, r.err + r.out).toBe(0);
    expect(docker(s).find((x) => x.includes("dovada.mjs compara"))).toMatch(/-e DOVADA_NUME_A=s0 -e DOVADA_NUME_B=s1 -v \S+:\/mutare:ro aplicatie node scripts\/mutare\/dovada\.mjs compara \/mutare\/dovada-stare-s0\.json \/mutare\/dovada-stare-s1\.json$/);
    expect(r.out).toMatch(/REZULTAT: martor/);
    pune(s, "cod-compara", "3");
    expect(ruleaza(s, "dovada.sh", "compara s0 s1").cod).toBe(3);
    expect(are(s, "mutare", "dovada-in-lucru")).toBe(false);
    expect(ruleaza(s, "dovada.sh", "compara s0 s9").err).toMatch(/nu am nicio dovadă cu numele „s9”/);
    // aplicatia oprita: dovada nu se scoate
    rmSync(path.join(s.urme, "aplicatia-merge"));
    expect(ruleaza(s, "dovada.sh", "fa s2").err).toMatch(/aplicația nu merge/);
    // pe date reale: refuzat de la inceput, fara docker
    const reale = pregateste("dovada-la-cerere-reale");
    scrie(path.join(reale.radacina, "setari", "date-reale"), "MUTATE_LA=2026-12-28T10:00:00+02:00\nVERSIUNE=abc1234\n");
    const refuz = ruleaza(reale, "dovada.sh", "fa s0");
    expect(refuz.cod).not.toBe(0);
    expect(refuz.err).toMatch(/serverul poartă date reale/);
    expect(docker(reale)).toEqual([]);
  });

  it("muta-datele nu pornește cât altă operație e în lucru; pe-server.sh îl primește, cu argumentele lui", () => {
    expect(text(path.join(PE_SERVER, "muta-datele.sh"))).toMatch(/principal\(\) \{\n  cere_root\n  ca_operatie muta-datele "\$@"\n/);
    const birou = text(path.join(DE_LA_BIROU, "pe-server.sh"));
    for (const argument of ["export-2026-12-25.zip", "--repetitie", "--ingaduie-gol-necompletat", "comanda.clientLocalitate"]) expect(/^[A-Za-z0-9._/:@=+-]+$/.test(argument)).toBe(true);
    expect(birou).toContain('-f "$AICI/../pe-server/$script.sh"');
    expect(existsSync(path.join(PE_SERVER, "muta-datele.sh"))).toBe(true);
  });
});

// ================================================================================================ de la birou
descrie("S36 — de la birou: trimite-exportul, regula origin/main, înghețarea, întoarcerea", () => {
  const lucru = path.join(LUCRU, "birou");
  const depozit = path.join(lucru, "depozit");
  const martori = path.join(lucru, "martori");
  const urme = path.join(lucru, "urme");
  const setari = path.join(lucru, "ssh");
  const copii = path.join(lucru, "copii");
  const mutare = path.join(copii, "mutare");
  const EXPORT = "export-2026-12-25.zip";
  const SECRET = "parola-bazei-de-lucru";
  const git = (...args: string[]) => execFileSync("git", ["-C", depozit, "-c", "user.name=Test", "-c", "user.email=test@exemplu.local", "-c", "core.autocrlf=false", ...args], { encoding: "utf8" }).trim();
  const ruleaza = (script: string, args: string, mediu: Record<string, string> = {}, folder = depozit) =>
    bash(`cd "${px(folder)}" && PATH="${px(martori)}:$PATH" bash "${px(script)}" ${args}`, { ROOFDATA_SETARI_DIR: px(setari), MARTOR_DIR: px(urme), MUTARE_BAZA_URL: "", MUTARE_DATE_DIR: "", DATABASE_URL: "", ...mediu });
  const trimite = (args: string, mediu: Record<string, string> = {}) => ruleaza(path.join(DE_LA_BIROU, "trimite-exportul.sh"), args, mediu);
  const jurnal = (nume: string) => (existsSync(path.join(urme, nume)) ? text(path.join(urme, nume)).split("\n").filter(Boolean) : []);
  const pune = (nume: string, valoare: string) => writeFileSync(path.join(urme, nume), valoare);
  const curata = () => {
    rmSync(urme, { recursive: true, force: true });
    mkdirSync(urme, { recursive: true });
  };
  let scurt: string;
  const raspuns = (schimbari: Record<string, string> = {}) => {
    const r: Record<string, string> = { versiune: scurt, date: "de-proba", aplicatia: "oprita", randuri: "0", fisiere: "0", operatie: "niciuna", ...schimbari };
    pune("raspuns-mutare", Object.entries(r).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
  };
  const gata = () => {
    curata();
    raspuns();
    pune("suma-pe-server", sha256(readFileSync(path.join(mutare, EXPORT))));
  };

  beforeAll(() => {
    for (const d of [depozit, martori, urme, setari, mutare]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    // martorii: ssh raspunde ca serverul; scp tine minte ce a plecat; node tine minte ce i s-a cerut si cu ce baza
    writeFileSync(
      path.join(martori, "ssh"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/ssh.log"
case "$*" in
  *"stare.sh mutare"*) cat "$MARTOR_DIR/raspuns-mutare" ;;
  *"sha256sum"*) printf '%s  export\\n' "$(cat "$MARTOR_DIR/suma-pe-server")" ;;
  *"stare.sh' date"*) if [[ -e "$MARTOR_DIR/felul-datelor" ]]; then cat "$MARTOR_DIR/felul-datelor"; else echo de-proba; fi ;;
esac
`,
    );
    writeFileSync(
      path.join(martori, "scp"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/scp.log"
# o aducere de pe server: fisierele apar in folderul dat la sfarsit
ultimul="\${@: -1}"
if [[ "$ultimul" != *:* && -d "$ultimul" ]]; then
  for a in "$@"; do
    if [[ "$a" == roofdata-app:* ]]; then echo adus > "$ultimul/$(basename "$a")"; fi
  done
fi
exit 0
`,
    );
    writeFileSync(
      path.join(martori, "node"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/node.log"
printf '%s\\n' "\${DATABASE_URL:-fara}" >> "$MARTOR_DIR/node-baza.log"
cod() { if [[ -e "$MARTOR_DIR/$1" ]]; then cat "$MARTOR_DIR/$1"; else printf 0; fi; }
case "$*" in
  *"dovada.mjs export"*) exit "$(cod cod-export)" ;;
  *"dovada.mjs baza"*)
    while (($#)); do
      if [[ "$1" == "--iesire" ]]; then echo '{"fel":"dovada-mutare"}' > "$2"; fi
      shift
    done
    echo "Propuneri de import NECONFIRMATE: 2 — după mutare nu mai pot fi confirmate"
    exit "$(cod cod-dovada)" ;;
  *"proba-de-restaurare.mjs"*)
    echo "REZULTAT: martorul probei de la birou"
    exit "$(cod cod-proba)" ;;
  *"dovada.mjs compara"*)
    echo "REZULTAT: martorul comparării"
    exit "$(cod cod-compara)" ;;
esac
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
    writeFileSync(path.join(setari, "config_roofdata_app"), "Host roofdata-app\n  HostName server.exemplu.local\n  User root\n");
    writeFileSync(path.join(setari, "folder_copii_roofdata_app"), `${px(copii)}\n`);
    writeFileSync(path.join(mutare, EXPORT), "continutul exportului");
    // un depozit mic, cu asezarea noastra; server/.env e ignorat de git si poarta adresa bazei de lucru
    execFileSync("git", ["init", "-q", "-b", "main", depozit]);
    scrie(path.join(depozit, ".gitignore"), ".env\n*.env\nserver/data/\n");
    scrie(path.join(depozit, ".gitattributes"), "VERSIUNE export-subst\n");
    scrie(path.join(depozit, "VERSIUNE"), "$Format:%h$ $Format:%cI$\n");
    scrie(path.join(depozit, "server", "package.json"), "{}\n");
    scrie(path.join(depozit, "web", "package.json"), "{}\n");
    scrie(path.join(depozit, "instalare", "README.md"), "# instalare\n");
    scrie(path.join(depozit, "docs", "import", "a.csv"), "a\n");
    scrie(path.join(depozit, "docs", "etalon", "E01.json"), "{}\n");
    scrie(path.join(depozit, "docs", "design", "sigle", "s.svg"), "<svg/>\n");
    scrie(path.join(depozit, "docs", "Liste", "Bilka", "2026-09", "Formular comanda v10    03.06.2026.XLSM"), "sablon\n");
    git("add", "-A");
    git("commit", "-q", "-m", "prima versiune");
    scurt = git("rev-parse", "--short", "HEAD");
    scrie(path.join(depozit, "server", ".env"), `DATABASE_URL="postgresql://ofertare:${SECRET}@localhost:5432/ofertare_dev?schema=public"\nDATABASE_URL_TEST="postgresql://x/y?schema=test"\n`);
  });

  it("trimite-exportul, când totul e în regulă: dovada bazei de lucru (doar citire), apoi exportul și dovada pleacă pe server, într-un folder doar al lui root", () => {
    gata();
    const r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    // intai forma exportului, apoi serverul, apoi dovada — si abia apoi trimiterea
    expect(jurnal("node.log")[0]).toMatch(/dovada\.mjs export .*export-2026-12-25\.zip --doar-reale$/);
    expect(jurnal("node.log")[1]).toMatch(/dovada\.mjs baza --date data --export .*export-2026-12-25\.zip --iesire .*dovada-birou\.json$/);
    // adresa bazei de lucru ajunge la dovada doar prin mediul comenzii — nu in linia de comanda si nu pe ecran
    const cuCeBaza = jurnal("node-baza.log");
    expect(cuCeBaza.length).toBe(3);
    expect(cuCeBaza[0] === "fara").toBe(true);
    expect(cuCeBaza[1] === `postgresql://ofertare:${SECRET}@localhost:5432/ofertare_dev?schema=public`).toBe(true);
    // 53.4: proba de la birou, cu exportul zilei si cu ACEEASI dovada (o singura citire a bazei de lucru: proba nu mai primeste adresa ei)
    expect(jurnal("node.log")[2]).toMatch(/^scripts\/mutare\/proba-de-restaurare\.mjs --export .*export-2026-12-25\.zip --nume birou --dovada .*dovada-birou\.json --numele-dovezii birou --rezultat .*\/mutare\/proba-de-la-birou-export-2026-12-25\.json$/);
    expect(cuCeBaza[2] === "fara").toBe(true);
    expect(r.out).toMatch(/4\. Proba de la birou[^\n]*\n(.*\n)*5\. Trimit exportul și dovada pe server/);
    // 54.3: dovada trimisa e pastrata si la birou, in folderul mutarii — intocmai cea trimisa
    expect(text(path.join(mutare, "dovada-birou-export-2026-12-25.json"))).toBe('{"fel":"dovada-mutare"}\n');
    expect(r.out).toMatch(/Dovada trimisă e păstrată și la birou, în folderul mutării \(dovada-birou-export-2026-12-25\.json\)/);
    expect(jurnal("node.log").join("\n")).not.toContain(SECRET);
    expect(r.out + r.err).not.toContain(SECRET);
    expect(r.out + r.err).not.toContain("postgresql://");
    // numarul propunerilor neconfirmate se vede inaintea mutarii (50 d)
    expect(r.out).toMatch(/Propuneri de import NECONFIRMATE: 2/);
    const ssh = jurnal("ssh.log");
    expect(ssh[0]).toMatch(/\/srv\/ofertare\/unelte\/pe-server\/stare\.sh mutare$/);
    expect(ssh[1]).toMatch(/install -d -m 700 '\/srv\/ofertare\/mutare'/);
    const scp = jurnal("scp.log");
    expect(scp.length).toBe(1);
    expect(scp[0]).toMatch(/export-2026-12-25\.zip .*dovada-birou\.json roofdata-app:\/srv\/ofertare\/mutare\/$/);
    expect(ssh[2]).toMatch(/chmod 600 .*sha256sum '\/srv\/ofertare\/mutare\/export-2026-12-25\.zip'/);
    expect(r.out).toMatch(/Urmează: pe-server\.sh muta-datele export-2026-12-25\.zip$/m);
  });

  it("trimite-exportul --repetitie: dovada se scoate din baza de test dată în mediul comenzii; baza de lucru nu e citită", () => {
    gata();
    const test = "postgresql://ofertare:alta@localhost:5432/ofertare_dev?schema=test_proba_mutare";
    const r = trimite(`"${px(path.join(mutare, EXPORT))}" --repetitie`, { MUTARE_BAZA_URL: test, MUTARE_DATE_DIR: "data-test/proba-mutare" });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("node.log")[0]).toMatch(/--doar-de-proba$/);
    expect(jurnal("node.log")[1]).toMatch(/dovada\.mjs baza --date data-test\/proba-mutare /);
    expect(jurnal("node-baza.log")[1] === test).toBe(true);
    expect(r.out).toMatch(/Urmează: pe-server\.sh muta-datele export-2026-12-25\.zip --repetitie$/m);
    // fara baza de test data, sau cu o schema fara „test” in nume: refuza; la mutarea adevarata, o baza data in mediu e refuzata
    gata();
    expect(trimite(`"${px(path.join(mutare, EXPORT))}" --repetitie`).err).toMatch(/MUTARE_BAZA_URL, MUTARE_DATE_DIR/);
    expect(trimite(`"${px(path.join(mutare, EXPORT))}" --repetitie`, { MUTARE_BAZA_URL: "postgresql://x/y?schema=public", MUTARE_DATE_DIR: "data" }).err).toMatch(/„test” în nume/);
    expect(trimite(`"${px(path.join(mutare, EXPORT))}"`, { MUTARE_BAZA_URL: test, MUTARE_DATE_DIR: "data" }).err).toMatch(/baza e cea de lucru/);
    expect(jurnal("scp.log")).toEqual([]);
  });

  it("trimite-exportul refuză — și nu trimite nimic: fișier din alt folder, nume ciudat, export nepotrivit, depozit cu modificări", () => {
    gata();
    // un fisier din afara folderului mutarii — chiar daca e un export bun
    const altundeva = path.join(lucru, "descarcari", EXPORT);
    scrie(altundeva, "continutul exportului");
    let r = trimite(`"${px(altundeva)}"`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/doar fișiere din folderul mutării/);
    // un nume cu semne neasteptate, un fisier care nu exista, niciun argument
    scrie(path.join(mutare, "export cu spatii.zip"), "x");
    expect(trimite(`"${px(path.join(mutare, "export cu spatii.zip"))}"`).err).toMatch(/semne neașteptate/);
    expect(trimite(`"${px(path.join(mutare, "nu-exista.zip"))}"`).err).toMatch(/nu găsesc fișierul/);
    expect(trimite("").err).toMatch(/folosire/);
    expect(jurnal("node.log")).toEqual([]);
    // forma exportului: de firma, un ZIP oarecare (2 sau 1), de proba la mutarea adevarata (7)
    for (const cod of ["2", "1", "7"]) {
      pune("cod-export", cod);
      r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
      expect(r.cod).not.toBe(0);
      expect(r.err).toMatch(/fișierul nu e bun pentru mutare/);
    }
    rmSync(path.join(urme, "cod-export"));
    expect(jurnal("ssh.log")).toEqual([]);
    // modificari necomise: softul de la birou trebuie sa fie exact un commit
    scrie(path.join(depozit, "server", "package.json"), '{ "schimbat": true }\n');
    r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
    expect(r.err).toMatch(/modificări necomise/);
    git("checkout", "--", "server/package.json");
    expect(jurnal("ssh.log")).toEqual([]);
    expect(jurnal("scp.log")).toEqual([]);
    // fara folderul de copii hotarat
    const faraCopii = ruleaza(path.join(DE_LA_BIROU, "trimite-exportul.sh"), `"${px(path.join(mutare, EXPORT))}"`, { ROOFDATA_SETARI_DIR: px(path.join(lucru, "nu-exista")) });
    expect(faraCopii.err).toMatch(/cheia-copiilor\.sh/);
  });

  it("trimite-exportul refuză — și nu trimite nimic: serverul nu e pregătit, baza de la birou are alte migrări, exportul nu mai e la zi", () => {
    const cazuri: [Record<string, string>, RegExp][] = [
      [{ versiune: "0000000" }, /trebuie să fie același commit/],
      [{ date: "reale" }, /serverul poartă deja date reale/],
      [{ aplicatia: "merge" }, /aplicația de pe server nu e oprită/],
      [{ aplicatia: "neinstalata" }, /aplicația de pe server nu e oprită/],
      [{ randuri: "17" }, /baza de pe server nu e goală \(17 rânduri\)/],
      [{ randuri: "?" }, /baza de pe server nu e goală/],
      [{ fisiere: "3" }, /folderul de date de pe server nu e gol/],
      [{ operatie: "2026-12-25_030000_copie" }, /pe server e o operație în lucru/],
    ];
    for (const [schimbare, mesaj] of cazuri) {
      gata();
      raspuns(schimbare);
      const r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
      expect(r.cod, JSON.stringify(schimbare)).not.toBe(0);
      expect(r.err, JSON.stringify(schimbare)).toMatch(mesaj);
      expect(jurnal("scp.log"), JSON.stringify(schimbare)).toEqual([]);
      // baza de la birou nici nu a fost citita
      expect(jurnal("node.log").some((x) => x.includes("dovada.mjs baza"))).toBe(false);
    }
    for (const [cod, mesaj] of [["5", /migrările bazei de la birou nu sunt cele ale versiunii/], ["6", /exportul nu mai e la zi/], ["1", /dovada bazei de la birou nu a ieșit/]] as const) {
      gata();
      pune("cod-dovada", cod);
      const r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
      expect(r.cod, cod).not.toBe(0);
      expect(r.err, cod).toMatch(mesaj);
      expect(jurnal("scp.log"), cod).toEqual([]);
      expect(jurnal("ssh.log").some((x) => x.includes("install -d"))).toBe(false);
    }
    // exportul ajuns pe server nu e intocmai cel trimis
    gata();
    pune("suma-pe-server", "0".repeat(64));
    const r = trimite(`"${px(path.join(mutare, EXPORT))}"`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/nu e întocmai cel trimis/);
  });

  it("53.4 — proba de la birou, cu exportul zilei, înainte de a trimite ceva: dacă nu trece, nu se trimite nimic și serverul rămâne neatins; îngăduința pe coloane numite ajunge la probă și la comanda de pe server; --doar-proba nu atinge serverul deloc", () => {
    const zip = `"${px(path.join(mutare, EXPORT))}"`;
    const pastrata = path.join(mutare, "dovada-birou-export-2026-12-25.json");
    const deLaCapat = () => {
      gata();
      rmSync(pastrata, { force: true });
    };
    // proba nu trece: mutarea se opreste acolo — nimic trimis, nimic pregatit pe server, nicio dovada pastrata
    deLaCapat();
    pune("cod-proba", "3");
    let r = trimite(zip);
    expect(r.cod).not.toBe(0);
    expect(r.out).toMatch(/REZULTAT: martorul probei de la birou/);
    expect(r.err).toMatch(/proba de la birou NU a trecut.*Nu s-a trimis nimic: serverul e neatins\./);
    expect(jurnal("scp.log")).toEqual([]);
    expect(jurnal("ssh.log").some((x) => x.includes("install -d"))).toBe(false);
    expect(existsSync(pastrata)).toBe(false);
    // ingaduinta, pe coloane numite: ajunge la proba de la birou si in comanda care urmeaza pe server
    deLaCapat();
    r = trimite(`${zip} --ingaduie-gol-necompletat comanda.clientLocalitate --ingaduie-gol-necompletat client.observatii`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("node.log")[2]).toMatch(/--rezultat \S+ --ingaduie-gol-necompletat comanda\.clientLocalitate --ingaduie-gol-necompletat client\.observatii$/);
    expect(r.out).toMatch(/Urmează: pe-server\.sh muta-datele export-2026-12-25\.zip --ingaduie-gol-necompletat comanda\.clientLocalitate --ingaduie-gol-necompletat client\.observatii$/m);
    // un „da” general nu exista
    for (const general of ["--ingaduie-gol-necompletat", "--ingaduie-gol-necompletat da", "--ingaduie-gol-necompletat --repetitie"]) {
      deLaCapat();
      r = trimite(`${zip} ${general}`);
      expect(r.cod, general).not.toBe(0);
      expect(r.err, general).toMatch(/îngăduința se dă pe coloane numite/);
      expect(jurnal("node.log"), general).toEqual([]);
    }
    // --doar-proba (repetitia cu datele reale): aceiasi pasi, fara server — nimic intrebat, nimic trimis, nimic pastrat
    deLaCapat();
    r = trimite(`${zip} --doar-proba --ingaduie-gol-necompletat comanda.clientLocalitate`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("ssh.log")).toEqual([]);
    expect(jurnal("scp.log")).toEqual([]);
    expect(jurnal("node.log").map((x) => x.split(" ").slice(0, 2).join(" "))).toEqual(["scripts/mutare/dovada.mjs export", "scripts/mutare/dovada.mjs baza", "scripts/mutare/proba-de-restaurare.mjs --export"]);
    expect(jurnal("node.log")[2]).toMatch(/--ingaduie-gol-necompletat comanda\.clientLocalitate$/);
    expect(r.out).toMatch(/Proba de la birou a trecut\. Nu s-a trimis nimic \(--doar-proba\): serverul nu a fost întrebat și nu a fost atins\./);
    expect(existsSync(pastrata)).toBe(false);
    // --doar-proba, cu un export care nu mai e la zi: proba se face oricum (ca sa se vada tot ce difera), dar rezultatul e „nu trece”
    deLaCapat();
    pune("cod-dovada", "6");
    r = trimite(`${zip} --doar-proba`);
    expect(r.cod).not.toBe(0);
    expect(jurnal("node.log").some((x) => x.includes("proba-de-restaurare.mjs"))).toBe(true);
    expect(r.err).toMatch(/exportul nu mai e la zi/);
    expect(jurnal("ssh.log")).toEqual([]);
    // la repetitie, proba cere un export de proba
    deLaCapat();
    r = trimite(`${zip} --repetitie`, { MUTARE_BAZA_URL: "postgresql://ofertare:alta@localhost:5432/ofertare_dev?schema=test_proba_mutare", MUTARE_DATE_DIR: "data-test/proba-mutare" });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("node.log")[2]).toMatch(/proba-de-restaurare\.mjs .* --doar-de-proba$/);
    // un argument necunoscut
    deLaCapat();
    expect(trimite(`${zip} --altceva`).err).toMatch(/argument necunoscut/);
    rmSync(pastrata, { force: true });
  });

  it("trimite-versiunea: pe un server cu date de probă trimite orice commit, ca până acum; pe unul cu date reale, doar ce e pe origin/main — și la --doar-uneltele", () => {
    const trimiteVersiunea = (args: string) => ruleaza(path.join(DE_LA_BIROU, "trimite-versiunea.sh"), args);
    // „GitHub”: un depozit alaturat, in care e impins doar primul commit
    const github = path.join(lucru, "github.git");
    rmSync(github, { recursive: true, force: true });
    execFileSync("git", ["init", "-q", "--bare", "-b", "main", github]);
    git("remote", "add", "origin", github);
    git("push", "-q", "origin", "main");
    scrie(path.join(depozit, "server", "nou.ts"), "export {};\n");
    git("add", "-A");
    git("commit", "-q", "-m", "neimpins");
    const neimpins = git("rev-parse", "--short", "HEAD");
    // date de proba: commitul neimpins pleaca
    curata();
    let r = trimiteVersiunea(`${neimpins} --doar-uneltele`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("ssh.log")[0]).toMatch(/stare\.sh' date; else echo fara-unelte; fi$/);
    expect(jurnal("scp.log").length).toBe(1);
    // date reale: commitul neimpins e refuzat, si la --doar-uneltele; nimic nu pleaca
    for (const fel of ["", " --doar-uneltele"]) {
      curata();
      pune("felul-datelor", "reale\n");
      r = trimiteVersiunea(`${neimpins}${fel}`);
      expect(r.cod, fel).not.toBe(0);
      expect(r.err, fel).toMatch(new RegExp(`commitul ${neimpins} nu e pe origin/main`));
      expect(jurnal("scp.log"), fel).toEqual([]);
    }
    // date reale: commitul de pe origin/main pleaca
    curata();
    pune("felul-datelor", "reale\n");
    r = trimiteVersiunea(`${scurt} --doar-uneltele`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(new RegExp(`Serverul poartă date reale: commitul ${scurt} e pe origin/main\\.`));
    expect(jurnal("scp.log").length).toBe(1);
    // dupa push, si commitul cel nou pleaca
    git("push", "-q", "origin", "main");
    curata();
    pune("felul-datelor", "reale\n");
    expect(trimiteVersiunea(`${neimpins} --doar-uneltele`).cod).toBe(0);
    // GitHub nu raspunde: refuza, nu presupune
    git("remote", "set-url", "origin", path.join(lucru, "nu-exista.git"));
    curata();
    pune("felul-datelor", "reale\n");
    r = trimiteVersiunea(`${neimpins} --doar-uneltele`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/GitHub nu răspunde/);
    expect(jurnal("scp.log")).toEqual([]);
    // serverul nu spune limpede ce fel de date poarta: refuza
    curata();
    pune("felul-datelor", "Versiunea care merge: abc\n");
    r = trimiteVersiunea(`${neimpins} --doar-uneltele`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/nu a spus limpede ce fel de date poartă/);
    expect(jurnal("scp.log")).toEqual([]);
    git("remote", "remove", "origin");
  });

  // semnul de inghetare din depozitul adevarat: continutul lui sau null, daca nu exista
  const semnulAdevarat = () => (existsSync(path.join(DEPOZIT, "INGHETAT.txt")) ? text(path.join(DEPOZIT, "INGHETAT.txt")) : null);

  it("înghețarea: pornire.cmd nu pornește nimic cât există semnul; fișierul rămâne CRLF", () => {
    const cmd = text(path.join(DEPOZIT, "pornire.cmd"));
    expect(cmd.includes("\r\n") && !/[^\r]\n/.test(cmd)).toBe(true);
    const semn = cmd.indexOf('if exist "%~dp0INGHETAT.txt" (');
    expect(semn).toBeGreaterThan(0);
    // verificarea semnului e inaintea oricarei porniri, iar ramura ei iese fara sa porneasca nimic
    for (const pornire of ["sc query", 'start "Ofertare - server"', 'start "Ofertare - interfata"', 'start "" http://localhost:5173']) expect(cmd.indexOf(pornire), pornire).toBeGreaterThan(semn);
    const ramura = cmd.slice(semn, cmd.indexOf("\r\n)\r\n", semn));
    expect(ramura).toMatch(/type "%~dp0INGHETAT\.txt"/);
    expect(ramura).toMatch(/exit \/b 1/);
    expect(ramura).not.toMatch(/\bstart\b/);
    // semnul adevarat (pct. 59.1): de la mutare exista cu buna stiinta; daca exista, e intreg - adresa si data mutarii,
    // apoi cele doua randuri de lamurire, fara diacritice, cu CRLF, cum il scrie ingheata.sh
    const adevarat = semnulAdevarat();
    if (adevarat !== null) {
      expect(adevarat).toMatch(/^Softul s-a mutat la https:\/\/[a-z0-9.-]+, la \d{2}\.\d{2}\.\d{4}\.\r\nPe acest calculator nu se mai lucreaza[^\r\n]*\.\r\nDezghetarea se face doar [^\r\n]*\.\r\n$/);
      expect(/^[\x00-\x7f]*$/.test(adevarat)).toBe(true);
    }
  });

  it("ingheata.sh: doar la cuvântul „Merge”; oprește ce ascultă pe 4000 și 5173 cu fereastra care le-a pornit, arată că nu mai răspund și abia apoi pune semnul", () => {
    // scriptul e incercat pe o copie, intr-un depozit de proba: semnul nu are voie sa ajunga in depozitul adevarat,
    // iar cel de acolo, daca exista, ramane neatins (pct. 59.1)
    const inainte = semnulAdevarat();
    cpSync(path.join(DE_LA_BIROU, "ingheata.sh"), path.join(depozit, "instalare", "de-la-birou", "ingheata.sh"));
    cpSync(path.join(DE_LA_BIROU, "comun.sh"), path.join(depozit, "instalare", "de-la-birou", "comun.sh"));
    const ingheata = (args: string) => ruleaza(path.join(depozit, "instalare", "de-la-birou", "ingheata.sh"), args);
    // martorii uneltelor de Windows: ce asculta (fisiere-semn pe port), cine a pornit pe cine, ce a fost oprit
    writeFileSync(
      path.join(martori, "netstat"),
      `#!/usr/bin/env bash
echo "  Proto  Local Address          Foreign Address        State           PID"
[[ -e "$MARTOR_DIR/port-4000" ]] && echo "  TCP    0.0.0.0:4000           0.0.0.0:0              LISTENING       4001"
[[ -e "$MARTOR_DIR/port-5173" ]] && echo "  TCP    [::1]:5173             [::]:0                 LISTENING       5101"
echo "  TCP    0.0.0.0:54000          0.0.0.0:0              LISTENING       777"
echo "  TCP    127.0.0.1:50123        127.0.0.1:4000         ESTABLISHED     888"
exit 0
`,
    );
    // 4001 (node) <- 4002 (node, supraveghetorul) <- 4003 (cmd, fereastra) <- 4004 (explorer); 5101 (node) <- 5102 (explorer)
    writeFileSync(
      path.join(martori, "powershell"),
      `#!/usr/bin/env bash
case "$*" in
  *"ProcessId=4001'"*) echo "4002 node.exe" ;;
  *"ProcessId=4002'"*) echo "4003 node.exe" ;;
  *"ProcessId=4003'"*) echo "4004 cmd.exe" ;;
  *"ProcessId=4004'"*) echo "1 explorer.exe" ;;
  *"ProcessId=5101'"*) echo "5102 node.exe" ;;
  *"ProcessId=5102'"*) echo "1 explorer.exe" ;;
esac
`,
    );
    writeFileSync(
      path.join(martori, "taskkill"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/taskkill.log"
[[ -e "$MARTOR_DIR/nu-se-opreste" ]] && exit 0
case "$*" in
  *"/PID 4003 "*) rm -f "$MARTOR_DIR/port-4000" ;;
  *"/PID 5101 "*) rm -f "$MARTOR_DIR/port-5173" ;;
esac
`,
    );
    writeFileSync(path.join(martori, "curl"), '#!/usr/bin/env bash\ncase "$*" in *":4000/"*) [[ -e "$MARTOR_DIR/port-4000" ]] ;; *":5173/"*) [[ -e "$MARTOR_DIR/port-5173" ]] ;; *) exit 1 ;; esac\n');
    bash(`chmod +x "${px(martori)}"/*`);
    // inainte de orice: uneltele chemate de script sunt martorii, nu cele adevarate
    const care = bash(`PATH="${px(martori)}:$PATH"; command -v taskkill netstat powershell curl`);
    expect(care.out.trim().split("\n")).toEqual(["taskkill", "netstat", "powershell", "curl"].map((u) => `${px(martori)}/${u}`));
    const semn = path.join(depozit, "INGHETAT.txt");
    const porneste = () => {
      curata();
      pune("port-4000", "");
      pune("port-5173", "");
    };

    porneste();
    let r = ingheata("stare");
    expect(r.out).toMatch(/Portul 4000: RĂSPUNDE\.\nPortul 5173: RĂSPUNDE\.\nSemnul de înghețare: nu e pus\./);
    // fara cuvant, fara adresa: nu opreste nimic
    for (const args of ["acum", "acum app.exemplu.test", "acum app.exemplu.test --altceva", "acum --la-cuvantul-merge", ""]) {
      r = ingheata(args);
      expect(r.cod, args).not.toBe(0);
    }
    expect(jurnal("taskkill.log")).toEqual([]);
    expect(existsSync(semn)).toBe(false);
    // daca ceva tot mai asculta dupa oprire, semnul NU se pune
    pune("nu-se-opreste", "");
    r = ingheata("acum app.exemplu.test --la-cuvantul-merge");
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/pe portul 4000 încă ascultă ceva: nu pun semnul/);
    expect(existsSync(semn)).toBe(false);
    // la cuvantul „Merge”
    porneste();
    r = ingheata("acum app.exemplu.test --la-cuvantul-merge");
    expect(r.cod, r.err + r.out).toBe(0);
    // serverul: se opreste fereastra (cmd) care a pornit supraveghetorul, cu tot ce a pornit ea; interfata: programul insusi
    expect(jurnal("taskkill.log")).toEqual(["/PID 4003 /T /F", "/PID 5101 /T /F"]);
    expect(r.out).toMatch(/Portul 4000: nu mai răspunde\.\nPortul 5173: nu mai răspunde\./);
    expect(text(semn)).toMatch(/^Softul s-a mutat la https:\/\/app\.exemplu\.test, la \d{2}\.\d{2}\.\d{4}\.\r\nPe acest calculator nu se mai lucreaza/);
    // semnul e scris pentru fereastra de comenzi: fara diacritice, CRLF
    expect(/^[\x00-\x7f]*$/.test(text(semn))).toBe(true);
    expect(ingheata("stare").out).toMatch(/Portul 4000: nu răspunde\.\nPortul 5173: nu răspunde\.\nSemnul de înghețare: pus\./);
    rmSync(semn);
    // nimic din depozitul adevarat nu a fost atins: aceeasi stare si acelasi continut ca inainte
    expect(semnulAdevarat()).toBe(inainte);
    // scriptul nu atinge baza de date si nu opreste PostgreSQL
    const sursa = text(path.join(DE_LA_BIROU, "ingheata.sh"));
    const comenzi = sursa.split("\n").filter((rand) => !rand.trim().startsWith("#")).join("\n");
    expect(comenzi).not.toMatch(/postgres|psql|sc stop|net stop|Stop-Service/i);
  });

  it("întoarcerea: restaurează doar un export de probă, pe schema ei de test, și compară cu dovada adusă de pe server", () => {
    curata();
    const intoarcerea = (args: string) => ruleaza(path.join(DE_LA_BIROU, "intoarcerea.sh"), args, {}, lucru);
    expect(intoarcerea("").err).toMatch(/folosire/);
    expect(intoarcerea(`"${px(path.join(lucru, "nu-exista.zip"))}" x y`).err).toMatch(/nu găsesc exportul/);
    const dovada = path.join(lucru, "dovada-server.json");
    writeFileSync(dovada, "{}");
    const r = intoarcerea(`"${px(path.join(mutare, EXPORT))}" "${px(dovada)}" "${px(path.join(lucru, "rezultat.json"))}"`);
    expect(r.cod, r.err).toBe(0);
    expect(jurnal("node.log")[0]).toMatch(/^scripts\/mutare\/proba-de-restaurare\.mjs --export .*export-2026-12-25\.zip --nume intoarcere --dovada .*dovada-server\.json --rezultat .*rezultat\.json --doar-de-proba$/);
    // motorul refuza o schema fara „test” in nume si nu atinge schema suitei de teste: numele schemei e facut de el
    const motor = text(path.join(SERVER, "scripts", "mutare", "proba-de-restaurare.mjs"));
    expect(motor).toContain("const schema = `test_mutare_${o.nume}`;");
    expect(motor).toMatch(/Refuz: schema \$\{schema\} există deja/);
  });

  it("54.3 — după înghețare: dovada bazei de la birou e scoasă din nou, cu același export și aceeași regulă, și comparată cu cea păstrată la trimitere", () => {
    cpSync(path.join(DE_LA_BIROU, "ingheata.sh"), path.join(depozit, "instalare", "de-la-birou", "ingheata.sh"));
    cpSync(path.join(DE_LA_BIROU, "comun.sh"), path.join(depozit, "instalare", "de-la-birou", "comun.sh"));
    const ingheata = (args: string, mediu: Record<string, string> = {}) => ruleaza(path.join(depozit, "instalare", "de-la-birou", "ingheata.sh"), args, mediu);
    const zip = `"${px(path.join(mutare, EXPORT))}"`;
    const pastrata = path.join(mutare, "dovada-birou-export-2026-12-25.json");
    // fara dovada pastrata la trimitere nu are cu ce compara — si nu citeste baza
    curata();
    rmSync(pastrata, { force: true });
    let r = ingheata(`dovada ${zip}`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/nu găsesc dovada păstrată la trimitere/);
    expect(jurnal("node.log")).toEqual([]);
    // la fel: se spune, pentru JURNAL
    writeFileSync(pastrata, '{"fel":"dovada-mutare"}\n');
    r = ingheata(`dovada ${zip}`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("node.log")[0]).toMatch(/^scripts\/mutare\/dovada\.mjs baza --date data --export .*export-2026-12-25\.zip --iesire .*\/mutare\/dovada-dupa-inghetare-export-2026-12-25\.json$/);
    expect(jurnal("node.log")[1]).toMatch(/^scripts\/mutare\/dovada\.mjs compara .*\/mutare\/dovada-birou-export-2026-12-25\.json .*\/mutare\/dovada-dupa-inghetare-export-2026-12-25\.json$/);
    // baza de lucru e doar citita, o singura data; adresa ei ajunge doar in mediul dovezii, niciodata pe ecran
    const cuCeBaza = jurnal("node-baza.log");
    expect(cuCeBaza[0] === `postgresql://ofertare:${SECRET}@localhost:5432/ofertare_dev?schema=public`).toBe(true);
    expect(cuCeBaza[1] === "fara").toBe(true);
    expect(r.out + r.err).not.toContain(SECRET);
    expect(r.out + r.err).not.toContain("postgresql://");
    expect(r.out).toMatch(/LA FEL: între dovada trimisă și înghețare nu s-a scris nimic în baza de la birou\. Se trece în JURNAL\./);
    // dovada pastrata nu e atinsa
    expect(text(pastrata)).toBe('{"fel":"dovada-mutare"}\n');
    // altfel: tabelele si numarul de randuri (spuse de comparare) ajung la Ionut; exportul „nu mai e la zi” nu opreste — tocmai asta se cauta
    curata();
    pune("cod-dovada", "6");
    pune("cod-compara", "3");
    r = ingheata(`dovada ${zip}`);
    expect(r.cod).toBe(3);
    expect(jurnal("node.log").length).toBe(2);
    expect(r.out).toMatch(/REZULTAT: martorul comparării/);
    expect(r.out).toMatch(/DIFERĂ: tabelele și numărul de rânduri de mai sus ajung la Ionuț, care hotărăște \(se trec de mână pe server\)\. Un curs nou luat singur de soft se spune, dar nu cere nimic\./);
    // la repetitie: din baza de test data in mediul comenzii
    curata();
    const test = "postgresql://ofertare:alta@localhost:5432/ofertare_dev?schema=test_proba_mutare";
    r = ingheata(`dovada ${zip} --repetitie`, { MUTARE_BAZA_URL: test, MUTARE_DATE_DIR: "data-test/proba-mutare" });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("node.log")[0]).toMatch(/dovada\.mjs baza --date data-test\/proba-mutare /);
    expect(jurnal("node-baza.log")[0] === test).toBe(true);
    // doar fisiere din folderul mutarii; dovada care nu iese deloc opreste
    curata();
    const altundeva = path.join(lucru, "descarcari", EXPORT);
    scrie(altundeva, "continutul exportului");
    expect(ingheata(`dovada "${px(altundeva)}"`).err).toMatch(/doar fișiere din folderul mutării/);
    expect(ingheata("dovada").err).toMatch(/folosire/);
    pune("cod-dovada", "1");
    expect(ingheata(`dovada ${zip}`).err).toMatch(/dovada bazei de la birou nu a ieșit/);
    rmSync(pastrata, { force: true });
    rmSync(path.join(mutare, "dovada-dupa-inghetare-export-2026-12-25.json"), { force: true });
  });

  it("întoarcerea: îngăduința pe coloane numite ajunge la probă; adu-intoarcerea.sh aduce de pe server exportul de probă și dovada, le verifică și spune ce urmează", () => {
    curata();
    const intoarcerea = (args: string) => ruleaza(path.join(DE_LA_BIROU, "intoarcerea.sh"), args, {}, lucru);
    const dovada = path.join(lucru, "dovada-server.json");
    writeFileSync(dovada, "{}");
    const cele3 = `"${px(path.join(mutare, EXPORT))}" "${px(dovada)}" "${px(path.join(lucru, "rezultat.json"))}"`;
    expect(intoarcerea(`${cele3} --ingaduie-gol-necompletat firma.observatii`).cod).toBe(0);
    expect(jurnal("node.log")[0]).toMatch(/--rezultat .*rezultat\.json --doar-de-proba --ingaduie-gol-necompletat firma\.observatii$/);
    expect(intoarcerea(`${cele3} --ingaduie-gol-necompletat da`).err).toMatch(/îngăduința se dă pe coloane numite/);
    // aducerea de pe server
    curata();
    const adu = (args: string) => ruleaza(path.join(DE_LA_BIROU, "adu-intoarcerea.sh"), args, {}, lucru);
    expect(adu("").err).toMatch(/folosire/);
    expect(adu(`"${px(path.join(lucru, "nu-exista"))}"`).err).toMatch(/folderul nu există/);
    const unde = path.join(lucru, "adus");
    rmSync(unde, { recursive: true, force: true });
    mkdirSync(unde, { recursive: true });
    pune("suma-pe-server", sha256("adus\n"));
    let r = adu(`"${px(unde)}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnal("ssh.log")[0]).toMatch(/stare\.sh' date$/);
    expect(jurnal("scp.log")[0]).toMatch(/roofdata-app:\/srv\/ofertare\/mutare\/intoarcere\/export-de-proba-server\.zip roofdata-app:\/srv\/ofertare\/mutare\/intoarcere\/dovada-server-intoarcere\.json \S+\/adus\/?$/);
    expect(existsSync(path.join(unde, "export-de-proba-server.zip"))).toBe(true);
    expect(existsSync(path.join(unde, "dovada-server-intoarcere.json"))).toBe(true);
    expect(r.out).toMatch(/Urmează: intoarcerea\.sh .*export-de-proba-server\.zip .*dovada-server-intoarcere\.json <rezultat\.json>; apoi pe-server\.sh export-de-proba sterge/);
    // a doua oara, peste fisierele aduse: refuza, nu scrie peste ele
    expect(adu(`"${px(unde)}"`).err).toMatch(/există deja/);
    // ce a ajuns nu e intocmai ce e pe server
    rmSync(unde, { recursive: true, force: true });
    mkdirSync(unde, { recursive: true });
    pune("suma-pe-server", "0".repeat(64));
    expect(adu(`"${px(unde)}"`).err).toMatch(/nu e întocmai cel de pe server/);
    // de pe un server cu date reale nu se aduce nimic
    curata();
    pune("felul-datelor", "reale\n");
    rmSync(unde, { recursive: true, force: true });
    mkdirSync(unde, { recursive: true });
    r = adu(`"${px(unde)}"`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/serverul poartă date reale/);
    expect(jurnal("scp.log")).toEqual([]);
  });

  it("README-ul trece scripturile mutării și ce nu a putut fi dovedit la birou", () => {
    const readme = text(path.join(INSTALARE, "README.md"));
    for (const nume of ["muta-datele.sh", "trimite-exportul.sh", "intoarcerea.sh", "ingheata.sh", "stare.sh [adresa \\| date \\| mutare \\| exporturi]", "export-de-proba.sh", "adu-intoarcerea.sh", "--doar-proba", "ingheata.sh dovada", "scoate-exporturile", "o singură dată", "BAZA_ORDONARE", "intretinere.sh ultima-operatie", "origin/main"]) expect(readme, nume).toContain(nume);
  });
});
