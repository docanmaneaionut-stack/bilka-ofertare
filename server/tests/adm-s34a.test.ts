import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import express from "express";
import pg from "pg";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { env } from "../src/env.js";
import { creeazaGestionareaErorilor } from "../src/middleware/erori.js";
import { numeFisierExport } from "../src/modules/adm/routes.js";
import { pasiiDeOprire, pregatesteOprirea } from "../src/oprire.js";
import { SECRET_DIN_EXEMPLU, mesajPornireRefuzata, problemeSetariProductie } from "../src/setariProductie.js";
import { CALE_VERSIUNE, VERSIUNE_DEZVOLTARE, citesteVersiunea, versiuneDinText } from "../src/versiune.js";
import { PAROLA_TEST, creeazaUtilizatorTest } from "./helpers.js";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P2–P9; „Decizii la planul S34” pct. 2, 3, 6, 13, 14):
// MODUL DE PRODUCTIE al aplicatiei. Comutatorul e NODE_ENV=production; aici e pornit prin optiunile lui
// creeazaApp, ca testele sa nu schimbe mediul celorlalte. Ce ramane neschimbat fara el: tests/adm-s34a-azi.test.ts.
//   P2 - serverul da si interfata (web/dist, din setarea WEB_DIST): o adresa a aplicatiei primeste pagina de
//        intrare; fisierele cu amprenta in nume se tin minte un an; pagina de intrare, deloc; /api necunoscut = 404 JSON;
//   P3 - cookie de sesiune Secure / HttpOnly / SameSite=Lax, 12 ore; increderea in exact un proxy; pe HTTP simplu
//        nu pleaca niciun cookie; jurnalul de autentificari vede adresa data de proxy;
//   P4 - fara CORS;
//   P5 - pornirea refuzata, cu mesaj limpede, la setari gresite (pct. 3: si calea interfetei, si fusul masinii);
//   P6 - /api/sanatate: status, versiune (din fisierul VERSIUNE, completat de git archive - pct. 6), baza intrebata;
//        adresa nu trece prin sesiune: raspunde la fel cu sau fara cookie (pct. 19, dupa verificarea opririi 1);
//   P7 - oprirea curata: cererile in curs se termina (cel mult 20 s), apoi planificatorul cursului (pct. 13),
//        Chrome-ul de PDF, sesiunile, baza;
//   P8 - numele exportului poarta ziua din Romania, oricare ar fi fusul masinii;
//   P9 - jurnalul de erori: fara parole, cookie-uri, corpul cererii sau mesajul erorii; cu codul erorii bazei (pct. 14).

const SUFIX = "-s34a@exemplu.local";
const EMAIL = `agent${SUFIX}`;
const AICI = path.dirname(fileURLToPath(import.meta.url));
const RADACINA = path.resolve(AICI, "../..");
// Testele care verifica fisiere ale DEPOZITULUI (nu ale softului) ruleaza doar in depozit. In imaginea de teste de pe
// server ajunge doar ce copiaza instalare/Dockerfile, deci acolo se sar, la vedere (FISA-SERVER, cap. 10, pct. 35).
const inDepozit = existsSync(path.join(RADACINA, ".git")) ? it : it.skip;
const HTTPS = { "X-Forwarded-Proto": "https" };

let webDist: string;
let app: ReturnType<typeof creeazaApp>;

const cookieDeSesiune = (r: request.Response): string | undefined => ([] as string[]).concat(r.headers["set-cookie"] ?? []).find((c) => c.startsWith("connect.sid="));
const ultimaSursa = async () => (await prisma.jurnalAutentificare.findFirstOrThrow({ where: { emailIncercat: EMAIL }, orderBy: { moment: "desc" } })).sursa;
const intra = (antete: Record<string, string>) => request(app).post("/api/auth/login").set(antete).send({ email: EMAIL, parola: PAROLA_TEST });

beforeAll(async () => {
  await creeazaUtilizatorTest(EMAIL, "AGENT");
  // o interfata de proba, ca aceea construita de Vite: pagina de intrare, un fisier cu amprenta in nume, o iconita
  webDist = mkdtempSync(path.join(os.tmpdir(), "ofertare-s34a-web-"));
  mkdirSync(path.join(webDist, "assets"));
  writeFileSync(path.join(webDist, "index.html"), '<!doctype html><html lang="ro"><head><title>Interfata de proba S34a</title></head><body><div id="root"></div></body></html>');
  writeFileSync(path.join(webDist, "assets", "index-Ab12Cd34.js"), "console.log('proba');");
  writeFileSync(path.join(webDist, "favicon.svg"), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  app = creeazaApp({ productie: true, webDist });
});

afterAll(() => {
  rmSync(webDist, { recursive: true, force: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("S34 P2 — în producție serverul dă și interfața", () => {
  it("o adresă a aplicației încărcată direct primește pagina de intrare, care nu se ține minte deloc", async () => {
    for (const cale of ["/", "/oferte/abc", "/zona-tehnica/produse", "/comenzi?stare=noi"]) {
      const r = await request(app).get(cale);
      expect(r.status, cale).toBe(200);
      expect(r.headers["content-type"], cale).toMatch(/text\/html/);
      expect(r.text, cale).toContain("Interfata de proba S34a");
      expect(r.headers["cache-control"], cale).toBe("no-store");
    }
  });

  it("fișierele cu amprentă în nume (assets/) se țin minte un an, neschimbabile", async () => {
    const r = await request(app).get("/assets/index-Ab12Cd34.js").expect(200);
    expect(r.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(r.text).toContain("proba");
  });

  it("celelalte fișiere ale interfeței (iconița) se verifică la fiecare cerere", async () => {
    const r = await request(app).get("/favicon.svg").expect(200);
    expect(r.headers["cache-control"]).toBe("no-cache");
  });

  it("pagina de intrare cerută pe nume (/index.html) nu se ține minte nici ea", async () => {
    const r = await request(app).get("/index.html").expect(200);
    expect(r.headers["cache-control"]).toBe("no-store");
  });

  it("un fișier care lipsește primește 404, nu pagina de intrare (o versiune veche a paginii nu primește HTML în loc de cod)", async () => {
    for (const cale of ["/assets/index-VECHI000.js", "/lipsa.css", "/harta.js.map"]) {
      const r = await request(app).get(cale);
      expect(r.status, cale).toBe(404);
      expect(r.text ?? "", cale).not.toContain("Interfata de proba S34a");
    }
  });

  it("doar cererile de citire primesc pagina: un POST pe o adresă a aplicației răspunde 404", async () => {
    const r = await request(app).post("/oferte/abc").send({});
    expect(r.status).toBe(404);
    expect(r.text ?? "").not.toContain("Interfata de proba S34a");
  });

  it("nimic din afara folderului interfeței nu poate fi cerut", async () => {
    for (const cale of ["/assets/..%2f..%2fpackage.json", "/..%2fpackage.json", "/assets/%2e%2e/%2e%2e/package.json"]) {
      const r = await request(app).get(cale);
      expect(r.text ?? "", cale).not.toContain('"dependencies"');
    }
  });

  it("pct. 2: o adresă /api necunoscută primește 404 JSON, la orice metodă — niciodată pagina", async () => {
    for (const cerere of [request(app).get("/api/nu-exista-asa-ceva"), request(app).post("/api/nu-exista-asa-ceva").send({}), request(app).get("/api"), request(app).get("/api/oferte-gresit/1")]) {
      const r = await cerere;
      expect(r.status).toBe(404);
      expect(r.headers["content-type"]).toMatch(/application\/json/);
      expect(r.body).toEqual({ eroare: "Nu exista" });
    }
  });

  it("rutele adevărate merg ca înainte: fără cont, /api/auth/me răspunde 401 JSON", async () => {
    const r = await request(app).get("/api/auth/me").set(HTTPS);
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ eroare: "Autentificare necesara" });
  });
});

describe("S34 P3 — sesiunea în producție", () => {
  it("„trust proxy” e exact un proxy", () => {
    expect(app.get("trust proxy")).toBe(1);
  });

  it("prin proxy, pe HTTPS: cookie Secure, HttpOnly, SameSite=Lax, 12 ore — și sesiunea ține", async () => {
    const inainte = Date.now();
    const r = await intra(HTTPS).expect(200);
    const cookie = cookieDeSesiune(r);
    expect(cookie, JSON.stringify(r.headers["set-cookie"])).toBeDefined();
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    const ore = (new Date(/;\s*Expires=([^;]+)/i.exec(cookie!)![1]).getTime() - inainte) / 3_600_000;
    expect(ore).toBeGreaterThan(11.9);
    expect(ore).toBeLessThan(12.1);
    const eu = await request(app).get("/api/auth/me").set(HTTPS).set("Cookie", cookie!.split(";")[0]);
    expect(eu.status).toBe(200);
    expect(eu.body.utilizator.email).toBe(EMAIL);
  });

  it("o cerere venită pe HTTP simplu nu primește cookie de sesiune", async () => {
    const r = await intra({});
    expect(cookieDeSesiune(r)).toBeUndefined();
    const explicit = await intra({ "X-Forwarded-Proto": "http" });
    expect(cookieDeSesiune(explicit)).toBeUndefined();
  });

  it("jurnalul de autentificări notează adresa dată de proxy, nu pe a proxy-ului", async () => {
    await intra({ ...HTTPS, "X-Forwarded-For": "203.0.113.7" }).expect(200);
    expect(await ultimaSursa()).toBe("203.0.113.7");
  });

  it("o adresă falsă pusă de client înaintea celei reale nu e crezută", async () => {
    await intra({ ...HTTPS, "X-Forwarded-For": "10.9.8.7, 198.51.100.24, 203.0.113.99" }).expect(200);
    expect(await ultimaSursa()).toBe("203.0.113.99");
  });
});

describe("S34 P4 — fără CORS în producție", () => {
  it("niciun antet CORS, nici pentru adresa interfeței de lucru, nici la cererea de probă a browserului", async () => {
    for (const origine of ["http://localhost:5173", "https://alt-site.exemplu"]) {
      const r = await request(app).get("/api/sanatate").set("Origin", origine);
      expect(Object.keys(r.headers).filter((a) => a.startsWith("access-control-")), origine).toEqual([]);
      const proba = await request(app).options("/api/auth/login").set("Origin", origine).set("Access-Control-Request-Method", "POST");
      expect(Object.keys(proba.headers).filter((a) => a.startsWith("access-control-")), origine).toEqual([]);
      expect(proba.status, origine).not.toBe(204);
    }
  });
});

describe("S34 P5 — pornirea refuzată, cu mesaj limpede", () => {
  const SECRET_BUN = "un-secret-de-proba-lung-de-peste-32-de-caractere";
  const sistem = { fus: "Europe/Bucharest", existaFisier: (cale: string) => cale === path.join(path.resolve("/srv/interfata"), "index.html") };
  const bune = { DATABASE_URL: "postgresql://cineva:parola@baza:5432/ofertare", SESSION_SECRET: SECRET_BUN, DATE_DIR: path.resolve("/srv/date"), WEB_DIST: path.resolve("/srv/interfata") };
  const probleme = (mediu: Record<string, string | undefined>, s = sistem) => problemeSetariProductie(mediu, s);

  it("setări bune: nicio problemă", () => {
    expect(probleme(bune)).toEqual([]);
  });

  // .env.example e un fisier al depozitului: in imaginea de teste de pe server nu ajunge, deci acolo testul se
  // sare, la vedere (FISA-SERVER, cap. 10, pct. 35)
  inDepozit("secretul din .env.example e chiar cel pe care îl refuzăm", () => {
    const exemplu = readFileSync(path.join(RADACINA, "server/.env.example"), "utf8");
    expect(/^SESSION_SECRET="([^"]+)"/m.exec(exemplu)?.[1]).toBe(SECRET_DIN_EXEMPLU);
    expect(SECRET_DIN_EXEMPLU.length).toBeGreaterThanOrEqual(32);
  });

  it("SESSION_SECRET sub 32 de caractere, lipsă sau cel din exemplu", () => {
    expect(probleme({ ...bune, SESSION_SECRET: "x".repeat(31) })).toEqual(["SESSION_SECRET are 31 de caractere: se așteaptă cel puțin 32, aleatoare."]);
    expect(probleme({ ...bune, SESSION_SECRET: "scurt" })).toEqual(["SESSION_SECRET are 5 caractere: se așteaptă cel puțin 32, aleatoare."]);
    expect(probleme({ ...bune, SESSION_SECRET: undefined })).toEqual(["SESSION_SECRET lipsește: se așteaptă un șir aleator de cel puțin 32 de caractere."]);
    expect(probleme({ ...bune, SESSION_SECRET: "x".repeat(32) })).toEqual([]);
    expect(probleme({ ...bune, SESSION_SECRET: SECRET_DIN_EXEMPLU })).toEqual(["SESSION_SECRET e exemplul din .env.example: se așteaptă un șir propriu, aleator, de cel puțin 32 de caractere."]);
  });

  it("DATE_DIR lipsă sau cale relativă", () => {
    expect(probleme({ ...bune, DATE_DIR: undefined })).toEqual(["DATE_DIR lipsește: se așteaptă calea întreagă a folderului de date."]);
    expect(probleme({ ...bune, DATE_DIR: "data" })).toEqual(["DATE_DIR e o cale relativă („data”): se așteaptă calea întreagă a folderului de date."]);
    expect(probleme({ ...bune, DATE_DIR: "./data" })).toHaveLength(1);
  });

  it("DATABASE_URL lipsă", () => {
    expect(probleme({ ...bune, DATABASE_URL: undefined })).toEqual(["DATABASE_URL lipsește: se așteaptă adresa bazei de date (postgresql://…)."]);
    expect(probleme({ ...bune, DATABASE_URL: "  " })).toHaveLength(1);
  });

  it("pct. 3: calea interfeței (WEB_DIST) lipsă sau fără pagina de intrare", () => {
    expect(probleme({ ...bune, WEB_DIST: undefined })).toEqual(["WEB_DIST lipsește: se așteaptă calea folderului cu interfața construită (web/dist)."]);
    const fara = path.resolve("/srv/gol");
    expect(probleme({ ...bune, WEB_DIST: fara })).toEqual([`WEB_DIST („${fara}”) nu are pagina de intrare: se așteaptă fișierul index.html în el.`]);
  });

  it("pct. 3: fusul mașinii altul decât Europe/Bucharest", () => {
    expect(probleme(bune, { ...sistem, fus: "UTC" })).toEqual(["Fusul orar al mașinii e „UTC”: se așteaptă „Europe/Bucharest” (setarea TZ)."]);
  });

  it("mai multe greșeli sunt spuse deodată, iar mesajul nu conține valoarea secretului și nici adresa bazei", () => {
    const secret = "s3cr3t-vizibil";
    const toate = probleme({ SESSION_SECRET: secret, DATE_DIR: "data", DATABASE_URL: undefined, WEB_DIST: undefined }, { ...sistem, fus: "Etc/UTC" });
    expect(toate).toHaveLength(5);
    const mesaj = mesajPornireRefuzata(toate);
    expect(mesaj).toMatch(/^Pornire refuzată \(NODE_ENV=production\): 5 setări greșite\./);
    for (const p of toate) expect(mesaj).toContain(p);
    expect(mesaj).not.toContain(secret);
    expect(mesajPornireRefuzata(probleme({ ...bune, DATE_DIR: "data" }))).toMatch(/^Pornire refuzată \(NODE_ENV=production\): o setare greșită\./);
    expect(mesajPornireRefuzata(probleme({ ...bune, DATE_DIR: "data" }))).not.toContain("parola@baza");
  });

  it("programul chiar nu pornește: cu setări greșite se oprește cu cod de eroare și cu mesajul, fără să asculte pe port", async () => {
    const secret = "s3cr3t-scurt-vizibil";
    const mediu: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "production", SESSION_SECRET: secret, DATE_DIR: "data-test", WEB_DIST: path.join(webDist, "nu-exista"), PORT: "4019", TZ: "Europe/Bucharest" };
    const rezultat = await new Promise<{ cod: number | null; iesire: string }>((gata) => {
      const copil = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: path.join(RADACINA, "server"), env: mediu });
      let iesire = "";
      copil.stdout.on("data", (d: Buffer) => (iesire += d.toString("utf8")));
      copil.stderr.on("data", (d: Buffer) => (iesire += d.toString("utf8")));
      const paza = setTimeout(() => copil.kill(), 25_000);
      copil.on("close", (cod) => {
        clearTimeout(paza);
        gata({ cod, iesire });
      });
    });
    expect(rezultat.cod, rezultat.iesire).toBe(1);
    expect(rezultat.iesire).toContain("Pornire refuzată (NODE_ENV=production): 3 setări greșite.");
    expect(rezultat.iesire).toContain("SESSION_SECRET are 20 de caractere");
    expect(rezultat.iesire).toContain("DATE_DIR e o cale relativă");
    expect(rezultat.iesire).toContain("nu are pagina de intrare");
    expect(rezultat.iesire).not.toContain(secret);
    expect(rezultat.iesire).not.toContain("Server pornit");
    // mesajul e curat: fara urma de eroare a programului
    expect(rezultat.iesire).not.toMatch(/\n\s+at .+\(.+:\d+:\d+\)/);
  }, 40_000);
});

describe("S34 P6 — /api/sanatate: versiunea și baza", () => {
  it("versiunea din textul fișierului: commitul scurt și data lui", () => {
    expect(versiuneDinText("268a898 2026-12-24T09:15:02+02:00\n")).toEqual({ commit: "268a898", data: "2026-12-24T09:15:02+02:00" });
    expect(versiuneDinText("0a1b2c3d4e 2027-01-05T18:00:00+02:00\r\n")).toEqual({ commit: "0a1b2c3d4e", data: "2027-01-05T18:00:00+02:00" });
  });

  it("„dezvoltare” când fișierul lipsește, e necompletat de git sau are altceva în el", () => {
    expect(VERSIUNE_DEZVOLTARE).toEqual({ commit: "dezvoltare", data: null });
    for (const text of [null, "", "$Format:%h$ $Format:%cI$\n", "ceva cu totul altceva", "268a898", "zzzzzzz 2026-12-24T09:15:02+02:00"]) {
      expect(versiuneDinText(text), String(text)).toEqual(VERSIUNE_DEZVOLTARE);
    }
    expect(citesteVersiunea(path.join(webDist, "nu-exista", "VERSIUNE"))).toEqual(VERSIUNE_DEZVOLTARE);
  });

  it("pct. 6: fișierul VERSIUNE e completat de „git archive” (în depozit); într-o versiune despachetată e deja completat", () => {
    expect(existsSync(CALE_VERSIUNE)).toBe(true);
    expect(path.resolve(CALE_VERSIUNE)).toBe(path.join(RADACINA, "VERSIUNE"));
    if (!existsSync(path.join(RADACINA, ".git"))) {
      // o versiune despachetata pe server: fisierul poarta deja commitul
      expect(citesteVersiunea()).not.toEqual(VERSIUNE_DEZVOLTARE);
      return;
    }
    // in depozit: fisierul e necompletat ...
    expect(citesteVersiunea()).toEqual(VERSIUNE_DEZVOLTARE);
    // ... iar „git archive” il completeaza - dovedit pe un depozit de proba, facut in folderul temporar
    const proba = mkdtempSync(path.join(os.tmpdir(), "ofertare-s34a-git-"));
    try {
      const git = (...argumente: string[]) => execFileSync("git", argumente, { cwd: proba, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
      git("init", "-q");
      writeFileSync(path.join(proba, "VERSIUNE"), readFileSync(CALE_VERSIUNE));
      writeFileSync(path.join(proba, ".gitattributes"), readFileSync(path.join(RADACINA, ".gitattributes")));
      git("add", "VERSIUNE", ".gitattributes");
      const arbore = git("write-tree");
      const commit = execFileSync("git", ["commit-tree", arbore, "-m", "proba"], {
        cwd: proba,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, GIT_AUTHOR_NAME: "Proba", GIT_AUTHOR_EMAIL: "proba@exemplu.local", GIT_COMMITTER_NAME: "Proba", GIT_COMMITTER_EMAIL: "proba@exemplu.local" },
      }).trim();
      // (nume relative si cwd: pe Windows, tar citeste „C:” dintr-o cale intreaga ca pe o alta masina)
      git("archive", "--format=tar", "-o", "versiune.tar", commit, "VERSIUNE");
      mkdirSync(path.join(proba, "despachetat"));
      execFileSync("tar", ["-xf", "versiune.tar", "-C", "despachetat"], { cwd: proba, stdio: ["ignore", "pipe", "pipe"] });
      const text = readFileSync(path.join(proba, "despachetat", "VERSIUNE"), "utf8");
      const v = versiuneDinText(text);
      expect(v.commit, text).not.toBe("dezvoltare");
      expect(commit.startsWith(v.commit), `${commit} / ${v.commit}`).toBe(true);
      expect(v.data).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    } finally {
      rmSync(proba, { recursive: true, force: true });
    }
  });

  // S34, oprirea 3 (FISA-SERVER, cap. 10, pct. 6): pe langa regula fisierului VERSIUNE au aparut regulile folderului
  // instalare/ (sfarsit de rand LF; fisierul de pornire .cmd, CRLF). O regula generala ramane interzisa.
  inDepozit(".gitattributes are reguli doar pentru fișierul VERSIUNE și pentru instalare/ — nicio regulă generală de sfârșit de rând", () => {
    const reguli = readFileSync(path.join(RADACINA, ".gitattributes"), "utf8").split(/\r?\n/).map((r) => r.trim()).filter((r) => r && !r.startsWith("#"));
    expect(reguli).toEqual(["VERSIUNE export-subst", "instalare/** text eol=lf", "instalare/**/*.cmd text eol=crlf"]);
    for (const regula of reguli) expect(/^(VERSIUNE|instalare\/)/.test(regula), regula).toBe(true);
  });

  it("cu baza care răspunde: 200, cu status „ok” și versiunea — și nimic altceva", async () => {
    const r = await request(app).get("/api/sanatate").expect(200);
    expect(r.body).toEqual({ status: "ok", versiune: citesteVersiunea() });
    const cuVersiune = creeazaApp({ productie: true, webDist, versiune: { commit: "268a898", data: "2026-12-24T09:15:02+02:00" } });
    expect((await request(cuVersiune).get("/api/sanatate").expect(200)).body).toEqual({ status: "ok", versiune: { commit: "268a898", data: "2026-12-24T09:15:02+02:00" } });
  });

  it("baza chiar e întrebată la fiecare cerere", async () => {
    const intreabaBaza = vi.fn(async () => undefined);
    const cuMartor = creeazaApp({ productie: true, webDist, intreabaBaza });
    await request(cuMartor).get("/api/sanatate").expect(200);
    await request(cuMartor).get("/api/sanatate").expect(200);
    expect(intreabaBaza).toHaveBeenCalledTimes(2);
  });

  it("baza care nu răspunde: 503 cu status „eroare” și nimic altceva — nici motivul, nici versiunea", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const picata = creeazaApp({ productie: true, webDist, intreabaBaza: () => Promise.reject(new Error("Can't reach database server at `baza:5432` (parola=secreta)")) });
    const r = await request(picata).get("/api/sanatate");
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ status: "eroare" });
  });

  it("baza care tace: 503 după termen, fără să țină cererea agățată", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const muta = creeazaApp({ productie: true, webDist, intreabaBaza: () => new Promise(() => undefined), termenBazaMs: 150 });
    const inceput = Date.now();
    const r = await request(muta).get("/api/sanatate");
    expect(r.status).toBe(503);
    expect(r.body).toEqual({ status: "eroare" });
    expect(Date.now() - inceput).toBeLessThan(2_000);
  });

  // „Decizii la planul S34” pct. 19 (dupa verificarea opririi 1): adresa se leaga INAINTEA sesiunii si a incarcarii
  // utilizatorului. Altfel, o cerere venita cu un cookie de sesiune, cand baza nu raspunde, ar pica in citirea
  // sesiunii (500, sau agatata) in loc sa primeasca 503 cu status „eroare”.
  describe("pct. 19 — adresa nu trece prin sesiune", () => {
    const sesiuneValabila = async () => cookieDeSesiune(await intra(HTTPS).expect(200))!.split(";")[0];

    for (const [mod, productie] of [["în producție", true], ["în modul de lucru", false]] as const) {
      const face = (optiuni: Parameters<typeof creeazaApp>[0] = {}) => creeazaApp({ productie, webDist, ...optiuni });

      it(`${mod}: cu un cookie de sesiune valabil, depozitul sesiunilor nu e întrebat`, async () => {
        const cookie = await sesiuneValabila();
        const deIncercat = face();
        const depozit = vi.spyOn(pg.Pool.prototype, "query");
        // martorul: o adresa obisnuita, cu acelasi cookie, chiar citeste sesiunea din depozit
        await request(deIncercat).get("/api/auth/me").set(HTTPS).set("Cookie", cookie).expect(200);
        expect(depozit).toHaveBeenCalled();
        depozit.mockClear();
        const r = await request(deIncercat).get("/api/sanatate").set(HTTPS).set("Cookie", cookie).expect(200);
        expect(r.body).toEqual({ status: "ok", versiune: citesteVersiunea() });
        expect(depozit).not.toHaveBeenCalled();
        expect(r.headers["set-cookie"]).toBeUndefined();
      });

      it(`${mod}: cu un cookie de sesiune valabil și cu baza picată — tot 503 cu status „eroare”, nu 500`, async () => {
        const cookie = await sesiuneValabila();
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        // baza picata: nici depozitul sesiunilor nu mai raspunde
        vi.spyOn(pg.Pool.prototype, "query").mockImplementation((() => Promise.reject(new Error("baza nu răspunde"))) as never);
        const picata = face({ intreabaBaza: () => Promise.reject(new Error("baza nu răspunde")) });
        const r = await request(picata).get("/api/sanatate").set(HTTPS).set("Cookie", cookie);
        expect(r.status).toBe(503);
        expect(r.body).toEqual({ status: "eroare" });
      });
    }

    it("în modul de lucru adresa rămâne după CORS: antetele pentru FRONTEND_ORIGIN sunt tot acolo", async () => {
      const r = await request(creeazaApp()).get("/api/sanatate").set("Origin", env.frontendOrigin).expect(200);
      expect(r.headers["access-control-allow-origin"]).toBe(env.frontendOrigin);
    });
  });

  it("și în modul de lucru: aceeași adresă, cu versiunea și cu baza întrebată", async () => {
    const lucru = creeazaApp();
    expect((await request(lucru).get("/api/sanatate").expect(200)).body).toEqual({ status: "ok", versiune: citesteVersiunea() });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const picata = creeazaApp({ intreabaBaza: () => Promise.reject(new Error("x")) });
    expect((await request(picata).get("/api/sanatate")).status).toBe(503);
  });
});

describe("S34 P7 — oprirea curată", () => {
  const servere: http.Server[] = [];
  const porneste = async (raspunde: (cerere: http.IncomingMessage, raspuns: http.ServerResponse) => void) => {
    const server = http.createServer(raspunde);
    servere.push(server);
    await new Promise<void>((gata) => server.listen(0, "127.0.0.1", gata));
    return { server, adresa: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  };
  const tace = () => vi.spyOn(console, "log").mockImplementation(() => undefined);

  afterEach(() => {
    for (const s of servere.splice(0)) {
      s.closeAllConnections();
      s.close();
    }
  });

  it("o cerere în curs e lăsată să se termine; abia apoi se închid celelalte, în ordine", async () => {
    tace();
    const ordine: string[] = [];
    const { server, adresa } = await porneste((_c, r) => {
      setTimeout(() => {
        ordine.push("raspunsul");
        r.end("gata");
      }, 300);
    });
    const opreste = pregatesteOprirea(server, [
      ["primul", async () => void ordine.push("primul")],
      ["al doilea", async () => void ordine.push("al doilea")],
    ]);
    const cerere = fetch(`${adresa}/lent`).then((r) => r.text());
    await new Promise((gata) => setTimeout(gata, 80));
    const oprire = opreste("SIGTERM");
    expect(await cerere).toBe("gata");
    await oprire;
    expect(ordine).toEqual(["raspunsul", "primul", "al doilea"]);
    expect(server.listening).toBe(false);
    await expect(fetch(`${adresa}/dupa`)).rejects.toThrow();
  });

  it("o cerere agățată e tăiată la termen (aici unul scurt; în program, 20 de secunde)", async () => {
    tace();
    const { server, adresa } = await porneste(() => undefined);
    const pasi = vi.fn(async () => undefined);
    const opreste = pregatesteOprirea(server, [["pasul", pasi]], 250);
    const cerere = fetch(`${adresa}/agatat`).then(
      () => "raspuns",
      () => "taiata",
    );
    await new Promise((gata) => setTimeout(gata, 80));
    const inceput = Date.now();
    await opreste("SIGTERM");
    const durata = Date.now() - inceput;
    expect(durata).toBeGreaterThanOrEqual(200);
    expect(durata).toBeLessThan(2_000);
    expect(await cerere).toBe("taiata");
    expect(pasi).toHaveBeenCalledTimes(1);
  });

  it("fără cereri în curs, oprirea e imediată — repornirile din modul de lucru nu întârzie", async () => {
    tace();
    const { server, adresa } = await porneste((_c, r) => r.end("ok"));
    // o legatura tinuta deschisa de browser, fara cerere in curs, nu tine serverul in loc
    const agent = new http.Agent({ keepAlive: true });
    await new Promise<void>((gata, pica) => http.get(`${adresa}/`, { agent }, (r) => r.resume().on("end", gata)).on("error", pica));
    const inceput = Date.now();
    await pregatesteOprirea(server, [])("SIGINT");
    expect(Date.now() - inceput).toBeLessThan(500);
    agent.destroy();
  });

  it("un pas care pică nu îi oprește pe următorii", async () => {
    tace();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { server } = await porneste((_c, r) => r.end("ok"));
    const ordine: string[] = [];
    await pregatesteOprirea(server, [
      ["pică", async () => Promise.reject(new Error("nu merge"))],
      ["merge", async () => void ordine.push("merge")],
    ])("SIGTERM");
    expect(ordine).toEqual(["merge"]);
  });

  it("un al doilea semnal nu strică nimic: pașii se fac o singură dată", async () => {
    tace();
    const { server } = await porneste((_c, r) => r.end("ok"));
    const pas = vi.fn(async () => undefined);
    const opreste = pregatesteOprirea(server, [["pasul", pas]]);
    await Promise.all([opreste("SIGTERM"), opreste("SIGINT"), opreste("SIGTERM")]);
    expect(pas).toHaveBeenCalledTimes(1);
  });

  it("pct. 13: pașii programului — planificatorul cursului BNR, Chrome-ul de PDF, sesiunile, baza — iar primul chiar oprește planificatorul", async () => {
    vi.useFakeTimers();
    const preluare = vi.fn();
    const planificator = setInterval(preluare, 10 * 60 * 1000);
    const pasi = pasiiDeOprire({ planificator: () => planificator });
    expect(pasi.map(([nume]) => nume)).toEqual(["planificatorul cursului BNR", "Chrome-ul de PDF", "sesiunile", "baza de date"]);
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(preluare).toHaveBeenCalledTimes(1);
    await pasi[0][1]();
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(preluare).toHaveBeenCalledTimes(1);
    // inainte ca serverul sa fi pornit planificatorul, pasul nu are ce opri si nu pica
    await pasiiDeOprire({ planificator: () => null })[0][1]();
  });
});

describe("S34 P8 — numele exportului poartă ziua din România", () => {
  const fusulMasinii = process.env.TZ;
  afterEach(() => {
    if (fusulMasinii === undefined) delete process.env.TZ;
    else process.env.TZ = fusulMasinii;
  });

  it("la 31 decembrie, ora 22:30 UTC, în România e deja 1 ianuarie — pe orice fus ar fi ceasul mașinii", () => {
    const clipa = new Date("2026-12-31T22:30:00Z");
    for (const fus of ["UTC", "America/Los_Angeles", "Pacific/Kiritimati", "Europe/Bucharest"]) {
      process.env.TZ = fus;
      expect(numeFisierExport(clipa, false), fus).toBe("export-2027-01-01.zip");
      expect(numeFisierExport(clipa, true), fus).toBe("export-firma-2027-01-01.zip");
    }
  });

  it("ziua obișnuită, vara și iarna", () => {
    expect(numeFisierExport(new Date("2026-07-15T09:00:00Z"), false)).toBe("export-2026-07-15.zip");
    expect(numeFisierExport(new Date("2026-07-15T21:30:00Z"), false)).toBe("export-2026-07-16.zip");
    expect(numeFisierExport(new Date("2026-12-24T21:59:59Z"), false)).toBe("export-2026-12-24.zip");
  });
});

describe("S34 P9 — jurnalul de erori în producție", () => {
  const PAROLA = "parola-care-nu-trebuie-sa-apara-7391";
  const COOKIE = "connect.sid=s%3Acookie-care-nu-trebuie-sa-apara";
  const miniApp = (eroare: unknown) => {
    const mic = express();
    mic.use(express.json());
    mic.post("/api/auth/login", () => {
      throw eroare;
    });
    mic.get("/api/clienti", () => {
      throw eroare;
    });
    mic.use(creeazaGestionareaErorilor(true));
    return mic;
  };
  const scris = (jurnal: ReturnType<typeof vi.spyOn>) => jurnal.mock.calls.map((argumente: unknown[]) => argumente.map(String).join(" ")).join("\n");

  it("o eroare neașteptată la autentificare: în jurnal nu ajung parola, e-mailul, cookie-ul, corpul cererii sau mesajul erorii", async () => {
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const eroare = new Error(`Invalid \`prisma.utilizator.create()\` invocation: { email: "om@exemplu.local", parola: "${PAROLA}", parolaHash: "$2b$10$hashcarenutrebuiesaapara" }`);
    const r = await request(miniApp(eroare)).post("/api/auth/login?urmatoarea=%2Foferte").set("Cookie", COOKIE).send({ email: "om@exemplu.local", parola: PAROLA });
    expect(r.status).toBe(500);
    expect(r.body).toEqual({ eroare: "Eroare neasteptata" });
    expect(jurnal).toHaveBeenCalledTimes(1);
    expect(jurnal.mock.calls[0]).toHaveLength(1);
    const text = scris(jurnal);
    for (const interzis of [PAROLA, "om@exemplu.local", "cookie-care-nu-trebuie-sa-apara", "hashcarenutrebuiesaapara", "invocation", "urmatoarea"]) expect(text, interzis).not.toContain(interzis);
    // ce ramane: ora, metoda, adresa fara partea de dupa „?”, felul erorii si locul din cod
    expect(text).toMatch(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] EROARE POST \/api\/auth\/login — Error/);
    expect(text).toMatch(/\n\s+at .+adm-s34a\.test\.ts:\d+/);
  });

  it("pct. 14: la o eroare a bazei, codul ei (de felul P2002) apare — mesajul ei, care poate purta valori, nu", async () => {
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const eroare = new Prisma.PrismaClientKnownRequestError(`Raw query failed. Value: "${PAROLA}"`, { code: "P2010", clientVersion: "x" });
    const r = await request(miniApp(eroare)).get("/api/clienti?nume=Popescu%20Ion&telefon=0722000111");
    expect(r.status).toBe(500);
    const text = scris(jurnal);
    expect(text).toMatch(/EROARE GET \/api\/clienti — PrismaClientKnownRequestError P2010/);
    for (const interzis of [PAROLA, "Popescu", "0722000111", "Raw query failed"]) expect(text, interzis).not.toContain(interzis);
  });

  it("ce nu e o eroare (un text aruncat) nu ajunge nici el în jurnal cu conținutul lui", async () => {
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await request(miniApp(`text aruncat cu ${PAROLA}`)).get("/api/clienti");
    const text = scris(jurnal);
    expect(text).toMatch(/EROARE GET \/api\/clienti — \(string\)/);
    expect(text).not.toContain(PAROLA);
  });

  it("răspunsurile cunoscute rămân aceleași și nu scriu nimic în jurnal (validare, „există deja”, „nu există”)", async () => {
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const exista = new Prisma.PrismaClientKnownRequestError("x", { code: "P2002", clientVersion: "x", meta: { target: ["email"] } });
    expect((await request(miniApp(exista)).get("/api/clienti")).status).toBe(409);
    const lipsa = new Prisma.PrismaClientKnownRequestError("x", { code: "P2025", clientVersion: "x" });
    expect((await request(miniApp(lipsa)).get("/api/clienti")).body).toEqual({ eroare: "Nu exista" });
    expect(jurnal).not.toHaveBeenCalled();
  });

  it("aplicația întreagă folosește jurnalul de producție doar în producție", async () => {
    // (modul de lucru - eroarea intreaga, ca pana acum - e fixat in adm-s34a-azi.test.ts)
    const jurnal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const picata = creeazaApp({ productie: true, webDist, intreabaBaza: () => Promise.reject(new Error(`motiv cu ${PAROLA}`)) });
    await request(picata).get("/api/sanatate");
    expect(scris(jurnal)).not.toContain(PAROLA);
  });
});
