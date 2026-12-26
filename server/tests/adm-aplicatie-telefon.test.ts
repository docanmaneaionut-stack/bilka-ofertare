// Punctul 60 (docs/FISA-SERVER.md v1.15): SOFTUL, INSTALAT CA APLICATIE PE TELEFON. Aici, partea serverului: da manifestul
// cu tipul lui, iconitele exista, au marimile spuse si sunt cele facute de Claude chat (docs/design/aplicatie/), iar
// pagina de intrare leaga tot. Fara lucrul fara semnal: niciun „service worker”.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";

const DEPOZIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// in depozit: fisierele puse in constructie; in imaginea de teste de pe server ele exista doar construite
const WEB = [path.join(DEPOZIT, "web", "public"), path.join(DEPOZIT, "web", "dist")].find((f) => existsSync(path.join(f, "manifest.webmanifest"))) ?? path.join(DEPOZIT, "web", "public");
const PAGINA = [path.join(DEPOZIT, "web", "index.html"), path.join(DEPOZIT, "web", "dist", "index.html")].find((f) => existsSync(f)) as string;
const DESEN = path.join(DEPOZIT, "docs", "design", "aplicatie");
const app = creeazaApp({ productie: true, webDist: WEB });
afterAll(() => prisma.$disconnect());

// latimea si inaltimea scrise in capul unui PNG
const marimePng = (b: Buffer) => {
  expect(b.subarray(1, 4).toString("latin1")).toBe("PNG");
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
};
const ia = async (cale: string) => request(app).get(cale).buffer(true).parse((r, gata) => {
  const bucati: Buffer[] = [];
  r.on("data", (b: Buffer) => bucati.push(b));
  r.on("end", () => gata(null, Buffer.concat(bucati)));
});

describe("Punctul 60 — softul, instalat ca aplicație pe telefon", () => {
  it("serverul dă manifestul cu tipul lui, cu numele, culorile și iconițele hotărâte", async () => {
    const r = await ia("/manifest.webmanifest");
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toMatch(/^application\/manifest\+json/);
    // o schimbare a manifestului ajunge la telefon: nu e tinut minte fara intrebare
    expect(r.headers["cache-control"]).toBe("no-cache");
    const m = JSON.parse((r.body as Buffer).toString("utf8"));
    expect(m).toEqual({
      name: "Roofdata",
      short_name: "Roofdata",
      lang: "ro",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#f6f7f9",
      theme_color: "#27263A",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    });
    for (const i of m.icons) {
      const icoana = await ia(i.src);
      expect(icoana.status, i.src).toBe(200);
      expect(icoana.headers["content-type"], i.src).toBe("image/png");
      expect(marimePng(icoana.body as Buffer), i.src).toBe(i.sizes);
    }
  });

  it("pagina de intrare: manifestul, culoarea, iconițele; titlul rămâne", async () => {
    const p = readFileSync(PAGINA, "utf8");
    expect(p).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(p).toContain('<meta name="theme-color" content="#27263A" />');
    expect(p).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />');
    expect(p).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(p).toContain('<meta name="apple-mobile-web-app-title" content="Roofdata" />');
    expect(p).toContain("<title>Ofertare Bilka</title>");
    expect(p).toContain('<html lang="ro">');
    const apple = await ia("/apple-touch-icon.png");
    expect(marimePng(apple.body as Buffer)).toBe("180x180");
    expect((await ia("/favicon.svg")).headers["content-type"]).toMatch(/^image\/svg\+xml/);
  });

  it.skipIf(!existsSync(DESEN))("iconițele sunt cele făcute de Claude chat, neschimbate", () => {
    const nume = readdirSync(DESEN).sort();
    expect(nume).toEqual(["apple-touch-icon.png", "favicon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]);
    for (const n of nume) {
      const [a, b] = [readFileSync(path.join(DESEN, n)), readFileSync(path.join(WEB, n))];
      // desenul svg e text: Git ii poate schimba sfarsitul de rand pe Windows
      if (n.endsWith(".svg")) expect(b.toString("utf8").replace(/\r\n/g, "\n"), n).toBe(a.toString("utf8").replace(/\r\n/g, "\n"));
      else expect(b.equals(a), n).toBe(true);
    }
  });

  it.skipIf(!existsSync(path.join(DEPOZIT, "web", "src")))("fără „service worker” și fără nimic ținut în telefon (lucrul fără semnal vine cu specificația lui)", () => {
    const toate = (f: string): string[] => readdirSync(f, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? toate(path.join(f, x.name)) : [path.join(f, x.name)]));
    const surse = [...toate(path.join(DEPOZIT, "web", "src")), PAGINA].filter((f) => /\.(tsx?|html)$/.test(f) && !/\.test\./.test(f));
    expect(surse.length).toBeGreaterThan(50);
    for (const f of surse) expect(/serviceWorker|caches\.open|indexedDB/.test(readFileSync(f, "utf8")), path.relative(DEPOZIT, f)).toBe(false);
  });
});
