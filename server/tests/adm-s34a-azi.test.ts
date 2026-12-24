import express from "express";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { gestioneazaErori } from "../src/middleware/erori.js";
import { PAROLA_TEST, creeazaUtilizatorTest } from "./helpers.js";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P1; „Decizii la planul S34” pct. 2): ZIUA DE AZI.
// Comutatorul modului de productie e NODE_ENV=production; fara el softul se poarta exact ca pana acum. Testele
// de aici fixeaza purtarea de azi a modului de lucru (cel de la birou) si au fost scrise si vazute verzi INAINTEA
// oricarui rand de cod al opririi 1; trebuie sa ramana verzi si dupa.

const SUFIX = "-s34a-azi@exemplu.local";
const EMAIL = `agent${SUFIX}`;
const app = creeazaApp();

const intra = (antete: Record<string, string> = {}) => request(app).post("/api/auth/login").set(antete).send({ email: EMAIL, parola: PAROLA_TEST });
const cookieDeSesiune = (r: request.Response): string | undefined => ([] as string[]).concat(r.headers["set-cookie"] ?? []).find((c) => c.startsWith("connect.sid="));
const ultimaSursa = async () => (await prisma.jurnalAutentificare.findFirstOrThrow({ where: { emailIncercat: EMAIL }, orderBy: { moment: "desc" } })).sursa;

beforeAll(async () => {
  await creeazaUtilizatorTest(EMAIL, "AGENT");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("S34 P1 — modul de lucru (fără NODE_ENV=production) rămâne ca azi", () => {
  it("comutatorul nu e pornit în teste și nici la birou: NODE_ENV nu e „production”", () => {
    expect(process.env.NODE_ENV).not.toBe("production");
  });

  it("cookie-ul de sesiune: HttpOnly, SameSite=Lax, 12 ore — fără Secure", async () => {
    const inainte = Date.now();
    const r = await intra().expect(200);
    const cookie = cookieDeSesiune(r);
    expect(cookie, JSON.stringify(r.headers["set-cookie"])).toBeDefined();
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).not.toMatch(/;\s*Secure/i);
    const expira = /;\s*Expires=([^;]+)/i.exec(cookie!)?.[1];
    expect(expira).toBeDefined();
    const ore = (new Date(expira!).getTime() - inainte) / 3_600_000;
    expect(ore).toBeGreaterThan(11.9);
    expect(ore).toBeLessThan(12.1);
  });

  it("„trust proxy” e pe loopback: prin proxy-ul Vite de pe aceeași mașină, jurnalul de autentificări vede adresa dispozitivului", async () => {
    expect(app.get("trust proxy")).toBe("loopback");
    await intra({ "X-Forwarded-For": "192.168.1.57" }).expect(200);
    expect(await ultimaSursa()).toBe("192.168.1.57");
  });

  it("CORS e pornit pe FRONTEND_ORIGIN, cu cookie-uri", async () => {
    const r = await request(app).get("/api/sanatate").set("Origin", env.frontendOrigin).expect(200);
    expect(r.headers["access-control-allow-origin"]).toBe(env.frontendOrigin);
    expect(r.headers["access-control-allow-credentials"]).toBe("true");
    const proba = await request(app).options("/api/auth/login").set("Origin", env.frontendOrigin).set("Access-Control-Request-Method", "POST");
    expect(proba.status).toBe(204);
    expect(proba.headers["access-control-allow-origin"]).toBe(env.frontendOrigin);
  });

  it("/api/sanatate răspunde 200 cu status „ok”", async () => {
    const r = await request(app).get("/api/sanatate").expect(200);
    expect(r.body.status).toBe("ok");
  });

  it("o adresă /api necunoscută răspunde 404 (pct. 2: se fixează doar codul)", async () => {
    expect((await request(app).get("/api/nu-exista-asa-ceva")).status).toBe(404);
    expect((await request(app).post("/api/nu-exista-asa-ceva").send({})).status).toBe(404);
  });

  it("serverul nu servește interfața: o adresă a aplicației (/, /oferte/…, /zona-tehnica/…) răspunde 404", async () => {
    for (const cale of ["/", "/oferte/abc", "/zona-tehnica/produse", "/assets/index.js"]) {
      expect((await request(app).get(cale)).status, cale).toBe(404);
    }
  });

  it("o eroare neașteptată: 500 „Eroare neasteptata”, iar în jurnal ajunge eroarea întreagă, ca până acum", async () => {
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const eroare = new Error("ceva neprevăzut");
    const mic = express();
    mic.get("/api/proba", () => {
      throw eroare;
    });
    mic.use(gestioneazaErori);
    const r = await request(mic).get("/api/proba");
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ eroare: "Eroare neasteptata" });
    expect(jurnal).toHaveBeenCalledTimes(1);
    expect(jurnal.mock.calls[0]).toEqual([eroare]);
  });
});
