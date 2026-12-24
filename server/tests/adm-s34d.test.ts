import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { optiuniDepozitSesiuni, schemaSesiunilor } from "../src/modules/accounts/session.js";
import { PAROLA_TEST, creeazaUtilizatorTest } from "./helpers.js";

// S34, inceputul opririi 3 (docs/FISA-SERVER.md, cap. 10, pct. 28; docs/CERERI-BUG-S25.md, BUG-40): SESIUNILE SI SCHEMA.
// Tabelul sesiunilor era deschis printr-o legatura la baza care nu tinea seama de schema din adresa bazei (partea
// `?schema=…` o intelege doar Prisma): la birou, unde testele lucreaza in aceeasi baza cu instanta de lucru, pe alta
// schema, sesiunile testelor ajungeau in tabelul de sesiuni al instantei de lucru. Corect: tabelul sesiunilor e cel
// din schema pe care lucreaza restul aplicatiei. Pentru schema `public` (instanta de lucru, serverul) depozitul se
// construieste exact ca pana acum.
// Testul se uita doar dupa sesiunea facuta de el (dupa identificatorul ei); din schema implicita doar citeste.

const EMAIL = "agent-s34d@exemplu.local";
const app = creeazaApp();
const adresa = new URL(process.env.DATABASE_URL!);
const schemaTest = adresa.searchParams.get("schema") ?? "public";
let baza: pg.Client;

// identificatorul sesiunii, din cookie-ul primit la intrare („s:<sid>.<semnatura>”)
function sidDinCookie(antete: string[] | string | undefined): string {
  const cookie = ([] as string[]).concat(antete ?? []).find((c) => c.startsWith("connect.sid="));
  if (!cookie) throw new Error("fără cookie de sesiune");
  return decodeURIComponent(cookie.split(";")[0].slice("connect.sid=".length)).replace(/^s:/, "").split(".")[0];
}

const areSesiunea = async (schema: string, sid: string) => ((await baza.query(`select 1 from "${schema}"."session" where sid = $1`, [sid])).rowCount ?? 0) > 0;

beforeAll(async () => {
  await creeazaUtilizatorTest(EMAIL, "AGENT");
  baza = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await baza.connect();
});

afterAll(async () => {
  await baza?.end();
});

describe("BUG-40 — tabelul sesiunilor e cel din schema aplicației", () => {
  it("schema sesiunilor e cea din adresa bazei; fără ea, `public`", () => {
    expect(schemaSesiunilor("postgresql://u:p@gazda:5432/ofertare_dev?schema=test")).toBe("test");
    expect(schemaSesiunilor("postgresql://u:p@gazda:5432/ofertare_dev?schema=test_proba_referinta_lucru")).toBe("test_proba_referinta_lucru");
    expect(schemaSesiunilor("postgresql://u:p@gazda:5432/ofertare_dev?schema=public")).toBe("public");
    expect(schemaSesiunilor("postgresql://u:p@gazda:5432/ofertare")).toBe("public");
  });

  it("pentru `public` — instanța de lucru și serverul — depozitul se construiește exact ca până acum", () => {
    const caPanaAcum = { tableName: "session", createTableIfMissing: false };
    expect(optiuniDepozitSesiuni("postgresql://u:p@gazda:5432/ofertare_dev?schema=public")).toEqual(caPanaAcum);
    expect(optiuniDepozitSesiuni("postgresql://u:p@gazda:5432/ofertare")).toEqual(caPanaAcum);
    expect(Object.keys(optiuniDepozitSesiuni("postgresql://u:p@gazda:5432/ofertare")).sort()).toEqual(["createTableIfMissing", "tableName"]);
  });

  it("pentru altă schemă, depozitul primește numele ei — tabelul rămâne `session`, nefăcut din mers", () => {
    expect(optiuniDepozitSesiuni("postgresql://u:p@gazda:5432/ofertare_dev?schema=test")).toEqual({ tableName: "session", createTableIfMissing: false, schemaName: "test" });
  });

  it("după o intrare în cont, rândul sesiunii e în tabelul schemei de test — și nu în schema implicită", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: EMAIL, parola: PAROLA_TEST }).expect(200);
    const sid = sidDinCookie(r.headers["set-cookie"]);
    expect(sid.length).toBeGreaterThan(10);
    expect(await areSesiunea(schemaTest, sid), `sesiunea lipsește din ${schemaTest}.session`).toBe(true);
    // la birou, `public` e schema instantei de lucru; unde baza de test lucreaza chiar pe `public`, nu e nimic de comparat
    if (schemaTest !== "public") expect(await areSesiunea("public", sid), "sesiunea testului a ajuns în public.session").toBe(false);
  });

  it("sesiunea din schema de test ține contul: cu cookie-ul ei, „cine sunt” răspunde", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: EMAIL, parola: PAROLA_TEST }).expect(200);
    const eu = await agent.get("/api/auth/me").expect(200);
    expect(JSON.stringify(eu.body)).toContain(EMAIL);
  });

  it("ieșirea din cont șterge rândul din tabelul schemei de test", async () => {
    const agent = request.agent(app);
    const r = await agent.post("/api/auth/login").send({ email: EMAIL, parola: PAROLA_TEST }).expect(200);
    const sid = sidDinCookie(r.headers["set-cookie"]);
    expect(await areSesiunea(schemaTest, sid)).toBe(true);
    await agent.post("/api/auth/logout").expect((x) => expect(x.status).toBeLessThan(400));
    expect(await areSesiunea(schemaTest, sid)).toBe(false);
    await agent.get("/api/auth/me").expect(401);
  });
});
