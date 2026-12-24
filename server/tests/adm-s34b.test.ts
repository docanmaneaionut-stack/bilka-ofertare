import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { FISIER_STARE, ORE_COPIE_VECHE, randuriDeStare, stareaLocului, stareaServerului } from "../src/modules/adm/stareServer.js";
import { citesteVersiunea } from "../src/versiune.js";
import { autentificaAgent, creeazaUtilizatorTest } from "./helpers.js";

// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4, M3): pagina „Server si copii” din Zona tehnica - ce citeste serverul.
// Ruta GET /api/adm/server, doar pentru Admin general: versiunea softului, ora serverului, de cand merge, spatiul
// liber pe disc si, pentru fiecare dintre cele trei locuri de copii, ultima copie reusita (cand, cat de mare; „veche”
// peste 36 de ore) si ultima copie esuata, daca e mai noua decat ultima reusita. Softul doar CITESTE fisiere de
// stare lasate de scripturile serverului, din folderul setarii STARE_DIR (un fisier pe loc: loc1.stare, loc2.stare,
// loc3.stare; un rand pe copie: „cand;reusita|esuata;octeti”). Nu tine chei si nu porneste copii. Fara STARE_DIR
// (calculatorul din birou): „copiile automate nu sunt pornite”. Fara migrare.

const SUFIX = "-s34b@exemplu.local";
const EMAIL = { adminGeneral: `admin-general${SUFIX}`, administrator: `administrator${SUFIX}`, agent: `agent${SUFIX}`, colaborator: `colaborator${SUFIX}`, contabilitate: `contabilitate${SUFIX}`, gestiune: `gestiune${SUFIX}` };
const app = creeazaApp();
const ACUM = new Date("2026-12-24T12:00:00+02:00");
const cuOre = (ore: number) => new Date(ACUM.getTime() - ore * 3_600_000).toISOString();

let folderStare: string;
const stareDinEnv = env.stareDir;

beforeAll(async () => {
  const firma = await prisma.firma.create({ data: { denumire: "Firma S34b SRL", cui: "RO3402", nrRegCom: "J34/2/2026", adresa: "Str. Server 2", telefon: "0700003402", email: `firma${SUFIX}` } });
  await creeazaUtilizatorTest(EMAIL.adminGeneral, "ADMIN_GENERAL");
  const administrator = await creeazaUtilizatorTest(EMAIL.administrator, "ADMINISTRATOR", { firmaId: firma.id, serieOferta: "SVA", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.agent, "AGENT", { firmaId: firma.id, administratorId: administrator.id, serieOferta: "SVG", adaosProcent: 1 });
  await creeazaUtilizatorTest(EMAIL.colaborator, "COLABORATOR", { firmaId: firma.id, administratorId: administrator.id, serieOferta: "SVC", adaosProcent: 5 });
  await creeazaUtilizatorTest(EMAIL.contabilitate, "CONTABILITATE", { accesGeneralFirme: true });
  await creeazaUtilizatorTest(EMAIL.gestiune, "GESTIUNE", { accesGeneralFirme: true });
  folderStare = mkdtempSync(path.join(os.tmpdir(), "ofertare-s34b-stare-"));
});

afterEach(() => {
  env.stareDir = stareDinEnv;
});

afterAll(() => {
  rmSync(folderStare, { recursive: true, force: true });
});

describe("S34 M3 — rândurile de stare ale copiilor (fișierele lăsate de scripturi)", () => {
  it("un rând pe copie: când, reușită sau eșuată, cât de mare", () => {
    expect(randuriDeStare("2026-12-24T03:00:05+02:00;reusita;156123456\n2026-12-23T03:00:04+02:00;esuata;\n")).toEqual([
      { cand: new Date("2026-12-24T03:00:05+02:00"), reusita: true, marimeOcteti: 156123456 },
      { cand: new Date("2026-12-23T03:00:04+02:00"), reusita: false, marimeOcteti: null },
    ]);
  });

  it("rândurile stricate, goale sau de comentariu sunt sărite, fără să strice restul", () => {
    const text = ["# copiile de noapte", "", "   ", "nu e un rand", "2026-12-24T03:00:05+02:00;reusita;100", "ieri;reusita;100", "2026-12-24T04:00:00+02:00;poate;100", "2026-12-24T05:00:00+02:00;reusita;multi", "2026-12-24T05:30:00+02:00;reusita;-5", "2026-12-24T06:00:00+02:00;esuata;0;un text in plus", "2026-12-24T07:00:00+02:00"].join("\r\n");
    expect(randuriDeStare(text)).toEqual([
      { cand: new Date("2026-12-24T03:00:05+02:00"), reusita: true, marimeOcteti: 100 },
      { cand: new Date("2026-12-24T06:00:00+02:00"), reusita: false, marimeOcteti: 0 },
    ]);
  });

  it("ultima copie reușită e cea mai nouă după dată, oricare ar fi ordinea rândurilor din fișier", () => {
    const loc = stareaLocului(1, `${cuOre(2)};reusita;300\n${cuOre(50)};reusita;100\n${cuOre(26)};reusita;200\n`, ACUM);
    expect(loc).toEqual({ loc: 1, ultimaReusita: { cand: cuOre(2), marimeOcteti: 300 }, veche: false, ultimaEsuata: null });
  });

  it(`„veche” înseamnă peste ${ORE_COPIE_VECHE} de ore de la ultima copie reușită`, () => {
    expect(ORE_COPIE_VECHE).toBe(36);
    expect(stareaLocului(1, `${cuOre(35.9)};reusita;100\n`, ACUM).veche).toBe(false);
    expect(stareaLocului(1, `${cuOre(36)};reusita;100\n`, ACUM).veche).toBe(false);
    expect(stareaLocului(1, `${cuOre(36.1)};reusita;100\n`, ACUM).veche).toBe(true);
    expect(stareaLocului(2, `${cuOre(24 * 9)};reusita;100\n`, ACUM).veche).toBe(true);
  });

  it("copia eșuată se arată doar dacă e mai nouă decât ultima reușită", () => {
    const veche = stareaLocului(1, `${cuOre(30)};esuata;\n${cuOre(6)};reusita;100\n`, ACUM);
    expect(veche.ultimaEsuata).toBeNull();
    const noua = stareaLocului(1, `${cuOre(30)};reusita;100\n${cuOre(6)};esuata;\n${cuOre(3)};esuata;\n`, ACUM);
    expect(noua.ultimaReusita).toEqual({ cand: cuOre(30), marimeOcteti: 100 });
    expect(noua.ultimaEsuata).toEqual({ cand: cuOre(3) });
    // o copie esuata nu sterge si nu ascunde copia buna mai veche
    expect(noua.veche).toBe(false);
  });

  it("un loc fără nicio copie: fișier lipsă, gol sau doar cu eșecuri — fără „veche”", () => {
    expect(stareaLocului(3, null, ACUM)).toEqual({ loc: 3, ultimaReusita: null, veche: false, ultimaEsuata: null });
    expect(stareaLocului(3, "", ACUM)).toEqual({ loc: 3, ultimaReusita: null, veche: false, ultimaEsuata: null });
    expect(stareaLocului(2, `${cuOre(5)};esuata;\n`, ACUM)).toEqual({ loc: 2, ultimaReusita: null, veche: false, ultimaEsuata: { cand: cuOre(5) } });
  });
});

describe("S34 M3 — starea serverului, citită din fișiere", () => {
  const pornitLa = new Date(ACUM.getTime() - 3 * 24 * 3_600_000 - 4 * 3_600_000);
  const versiune = { commit: "5c7688a", data: "2026-12-24T17:17:00+02:00" };

  it("fără folder de stare (calculatorul din birou): copiile automate nu sunt pornite", async () => {
    const s = await stareaServerului({ stareDir: null, dateDir: env.dateDir, acum: ACUM, pornitLa, versiune });
    expect(s.copii).toBeNull();
    expect(s.versiune).toEqual(versiune);
    expect(s.oraServer).toBe(ACUM.toISOString());
    expect(s.pornitLa).toBe(pornitLa.toISOString());
    expect(s.fus).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it("spațiul liber e al discului pe care stă folderul de date; un folder care nu există nu strică pagina", async () => {
    const s = await stareaServerului({ stareDir: null, dateDir: os.tmpdir(), acum: ACUM, pornitLa, versiune });
    expect(s.spatiu).not.toBeNull();
    expect(s.spatiu!.totalOcteti).toBeGreaterThan(0);
    expect(s.spatiu!.liberOcteti).toBeGreaterThan(0);
    expect(s.spatiu!.liberOcteti).toBeLessThanOrEqual(s.spatiu!.totalOcteti);
    const fara = await stareaServerului({ stareDir: null, dateDir: path.join(folderStare, "nu", "exista"), acum: ACUM, pornitLa, versiune });
    expect(fara.spatiu).toBeNull();
  });

  it("cu fișiere de stare de probă: ultima copie reușită pe fiecare loc, cu mărimea; locul fără fișier apare gol", async () => {
    const dir = path.join(folderStare, "proba-1");
    mkdirSync(dir);
    writeFileSync(path.join(dir, FISIER_STARE(1)), `${cuOre(33)};reusita;150000000\n${cuOre(9)};reusita;156123456\n`);
    writeFileSync(path.join(dir, FISIER_STARE(2)), `${cuOre(60)};reusita;150000000\n${cuOre(12)};esuata;\n`);
    const s = await stareaServerului({ stareDir: dir, dateDir: env.dateDir, acum: ACUM, pornitLa, versiune });
    expect(s.copii).toEqual({
      locuri: [
        { loc: 1, ultimaReusita: { cand: cuOre(9), marimeOcteti: 156123456 }, veche: false, ultimaEsuata: null },
        { loc: 2, ultimaReusita: { cand: cuOre(60), marimeOcteti: 150000000 }, veche: true, ultimaEsuata: { cand: cuOre(12) } },
        { loc: 3, ultimaReusita: null, veche: false, ultimaEsuata: null },
      ],
    });
  });

  it("folderul de stare dat, dar încă gol sau nefăcut: copiile sunt pornite, fără nicio copie încă", async () => {
    const s = await stareaServerului({ stareDir: path.join(folderStare, "inca-nefacut"), dateDir: env.dateDir, acum: ACUM, pornitLa, versiune });
    expect(s.copii?.locuri.map((l) => l.ultimaReusita)).toEqual([null, null, null]);
  });

  it("numele fișierelor de stare", () => {
    expect([1, 2, 3].map((l) => FISIER_STARE(l as 1 | 2 | 3))).toEqual(["loc1.stare", "loc2.stare", "loc3.stare"]);
  });
});

describe("S34 M3 — GET /api/adm/server", () => {
  it("fără cont: 401", async () => {
    const r = await request(app).get("/api/adm/server");
    expect(r.status).toBe(401);
  });

  it("doar Admin general: Administratorul, Agentul, Colaboratorul, Contabilitatea și Gestiunea primesc 403", async () => {
    for (const email of [EMAIL.administrator, EMAIL.agent, EMAIL.colaborator, EMAIL.contabilitate, EMAIL.gestiune]) {
      const agent = await autentificaAgent(app, email);
      const r = await agent.get("/api/adm/server");
      expect(r.status, email).toBe(403);
      expect(JSON.stringify(r.body), email).not.toContain("versiune");
    }
  });

  it("Admin general, pe o instalare fără STARE_DIR: versiunea, ora, de când merge, spațiul — și „copiile nu sunt pornite”", async () => {
    env.stareDir = null;
    const inainte = Date.now();
    const agent = await autentificaAgent(app, EMAIL.adminGeneral);
    const r = await agent.get("/api/adm/server").expect(200);
    expect(Object.keys(r.body).sort()).toEqual(["copii", "fus", "oraServer", "pornitLa", "spatiu", "versiune"]);
    expect(r.body.copii).toBeNull();
    expect(r.body.versiune).toEqual(citesteVersiunea());
    expect(new Date(r.body.oraServer).getTime()).toBeGreaterThanOrEqual(inainte - 1000);
    expect(new Date(r.body.oraServer).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    // „de cand merge” = pornirea programului: inaintea cererii, nu mai veche decat procesul de test
    expect(new Date(r.body.pornitLa).getTime()).toBeLessThanOrEqual(inainte);
    expect(Date.now() - new Date(r.body.pornitLa).getTime()).toBeLessThan(3 * 3_600_000);
    expect(r.body.spatiu.liberOcteti).toBeGreaterThan(0);
  });

  it("Admin general, cu STARE_DIR: cele trei locuri, cu „veche” socotită la ora cererii", async () => {
    const dir = path.join(folderStare, "proba-ruta");
    mkdirSync(dir);
    const acum = Date.now();
    const cand = (ore: number) => new Date(acum - ore * 3_600_000).toISOString();
    writeFileSync(path.join(dir, FISIER_STARE(1)), `${cand(5)};reusita;156123456\n`);
    writeFileSync(path.join(dir, FISIER_STARE(2)), `${cand(40)};reusita;150000000\n${cand(1)};esuata;\n`);
    env.stareDir = dir;
    const agent = await autentificaAgent(app, EMAIL.adminGeneral);
    const r = await agent.get("/api/adm/server").expect(200);
    expect(r.body.copii.locuri).toEqual([
      { loc: 1, ultimaReusita: { cand: cand(5), marimeOcteti: 156123456 }, veche: false, ultimaEsuata: null },
      { loc: 2, ultimaReusita: { cand: cand(40), marimeOcteti: 150000000 }, veche: true, ultimaEsuata: { cand: cand(1) } },
      { loc: 3, ultimaReusita: null, veche: false, ultimaEsuata: null },
    ]);
  });

  it("răspunsul nu conține căi de pe disc și nicio setare", async () => {
    const dir = path.join(folderStare, "proba-fara-cai");
    mkdirSync(dir);
    writeFileSync(path.join(dir, FISIER_STARE(1)), `${new Date().toISOString()};reusita;1\n`);
    env.stareDir = dir;
    const agent = await autentificaAgent(app, EMAIL.adminGeneral);
    const text = JSON.stringify((await agent.get("/api/adm/server").expect(200)).body);
    const fara = (bucata: string) => expect(text.toLowerCase(), bucata).not.toContain(bucata.toLowerCase());
    for (const cale of [dir, folderStare, os.tmpdir(), path.resolve(env.dateDir), process.cwd()]) {
      fara(cale);
      fara(cale.replace(/\\/g, "/"));
      fara(JSON.stringify(cale).slice(1, -1));
    }
    for (const bucata of [env.databaseUrl, env.sessionSecret, "postgres", "DATABASE_URL", "SESSION_SECRET", "STARE_DIR", "DATE_DIR", ".stare", "data-test"]) fara(bucata);
  });
});
