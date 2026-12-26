import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { randuriDeStare, stareaLocului } from "../src/modules/adm/stareServer.js";
import { copieriDinDockerfile, mediulServiciului } from "../scripts/proba/suita-din-arhiva.mjs";

// S34, oprirea 3 (docs/FISA-SERVER.md, cap. 4 „Oprirea 3 — fișierele serverului”, cap. 6 si cap. 10, pct. 5, 6, 7,
// 10, 11, 15, 21, 22, 25, 26): FISIERELE SERVERULUI, verificate „pe uscat” - fara server si fara Docker.
//   - sintaxa fiecarui script; oprirea la prima eroare; nicio afisare a comenzilor rulate;
//   - in `instalare/`: nicio adresa IP, nicio cale de pe calculatorul din birou, nimic care arata a parola sau cheie;
//     sfarsit de rand LF (fisierul de pornire .cmd, CRLF);
//   - `trimite-versiunea` pe un depozit de proba, cu `ssh` si `scp` inlocuite de martori;
//   - regulile de pastrare a copiilor si a versiunilor; fisierele de stare; `da-copia`; refuzul restaurarii; criptarea;
//   - imaginea, compunerea si proxy-ul, citite ca text.
// Scripturile sunt rulate cu `bash`-ul venit cu Git (pe Windows, `bash` din cale poate fi lansatorul WSL, care nu e
// instalat): daca lipseste, testele pica si spun de ce - nu trec in tacere.

const AICI = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(AICI, "..");
const DEPOZIT = path.resolve(SERVER, "..");
const INSTALARE = path.join(DEPOZIT, "instalare");
const PE_SERVER = path.join(INSTALARE, "pe-server");
const DE_LA_BIROU = path.join(INSTALARE, "de-la-birou");
const LUCRU = path.join(SERVER, "data-test", "s34e");

function gasesteBash(): string {
  if (process.platform !== "win32") {
    for (const c of ["/bin/bash", "/usr/bin/bash"]) if (existsSync(c)) return c;
    throw new Error("bash lipsește de pe această mașină: testele scripturilor serverului nu pot rula");
  }
  const candidati: string[] = [];
  try {
    // …/Git/mingw64/libexec/git-core -> …/Git/bin/bash.exe
    const exec = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
    candidati.push(path.resolve(exec, "../../../bin/bash.exe"));
  } catch {
    // fara git in cale: raman locurile obisnuite
  }
  for (const radacina of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
    if (radacina) candidati.push(path.join(radacina, "Git", "bin", "bash.exe"));
  }
  const gasit = candidati.find((c) => existsSync(c));
  if (!gasit) throw new Error(`bash-ul venit cu Git lipsește (căutat în: ${candidati.join("; ")}): testele scripturilor serverului nu pot rula`);
  return gasit;
}

// Testele acestea verifica fisierele depozitului. In imaginea de teste de pe server depozitul nu exista (acolo ajung
// doar server/, web/dist si o parte din docs/), deci acolo se sar; la birou ruleaza mereu.
const IN_DEPOZIT = existsSync(path.join(DEPOZIT, ".git"));
const descrie = IN_DEPOZIT ? describe : describe.skip;
const BASH = IN_DEPOZIT ? gasesteBash() : "";
// calea in scrierea inteleasa de bash si de programele lui (D:\x -> /d/x)
const px = (cale: string) => (process.platform === "win32" ? cale.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_m, l: string) => `/${l.toLowerCase()}`) : cale);

interface Iesire {
  cod: number | null;
  out: string;
  err: string;
}

function bash(script: string, mediu: Record<string, string> = {}, stdin?: string | Buffer): Iesire {
  const r = spawnSync(BASH, ["-c", script], { encoding: "utf8", input: stdin, env: { ...process.env, ...mediu }, maxBuffer: 64 * 1024 * 1024 });
  return { cod: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
}

function toateFisierele(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? toateFisierele(path.join(folder, f.name)) : [path.join(folder, f.name)]));
}

const relativ = (f: string) => path.relative(DEPOZIT, f).replace(/\\/g, "/");
const fisiere = () => toateFisierele(INSTALARE);
const scripturi = () => fisiere().filter((f) => f.endsWith(".sh"));
const text = (f: string) => readFileSync(f, "utf8");

const ASTEPTATE = [
  "README.md",
  "Dockerfile",
  "Dockerfile.dockerignore",
  "compose.yml",
  "Caddyfile",
  "server.env.exemplu",
  "pe-server/comun.sh",
  "pe-server/pregateste-sistemul.sh",
  "pe-server/instaleaza-versiunea.sh",
  "pe-server/copie.sh",
  "pe-server/da-copia.sh",
  "pe-server/locul-2.sh",
  "pe-server/restaureaza.sh",
  "pe-server/muta-datele.sh",
  "pe-server/stare.sh",
  "pe-server/intretinere.sh",
  "pe-server/date-de-proba.sh",
  "pe-server/liste-ordonate.sh",
  "pe-server/teste.sh",
  "pe-server/export-de-proba.sh",
  "pe-server/dovada.sh",
  "pe-server/parola-admin-general.sh",
  "pe-server/proba-a.sh",
  "pe-server/proba-b.sh",
  "pe-server/proba-c.sh",
  "de-la-birou/comun.sh",
  "de-la-birou/leaga-serverul.sh",
  "de-la-birou/pune-cheia.sh",
  "de-la-birou/pune-cheia.cmd",
  "de-la-birou/parola-admin-general.sh",
  "de-la-birou/parola-admin-general.cmd",
  "de-la-birou/trimite-versiunea.sh",
  "de-la-birou/trimite-exportul.sh",
  "de-la-birou/adu-intoarcerea.sh",
  "de-la-birou/intoarcerea.sh",
  "de-la-birou/ingheata.sh",
  "de-la-birou/repetitia.sh",
  "de-la-birou/pe-server.sh",
  "de-la-birou/cheia-copiilor.sh",
  "de-la-birou/trage-copia.sh",
  "de-la-birou/urmareste-48h.sh",
  "de-la-birou/proba-a4.sh",
  "de-la-birou/masoara-b.sh",
  "de-la-birou/perechi.sh",
  "de-la-birou/capturi.sh",
  "de-la-birou/programeaza-tragerea.sh",
];

beforeAll(() => {
  rmSync(LUCRU, { recursive: true, force: true });
  mkdirSync(LUCRU, { recursive: true });
});

descrie("S34, oprirea 3 — fișierele din instalare/", () => {
  it("folderul are fișierele hotărâte — și doar pe ele", () => {
    expect(fisiere().map((f) => path.relative(INSTALARE, f).replace(/\\/g, "/")).sort()).toEqual([...ASTEPTATE].sort());
  });

  it("fiecare script trece verificarea de sintaxă a lui bash", () => {
    expect(scripturi().length).toBe(38);
    for (const s of scripturi()) {
      const r = bash(`bash -n "${px(s)}"`);
      expect(r.cod, `${relativ(s)}: ${r.err}`).toBe(0);
    }
  });

  it("fiecare script pornește cu oprirea la prima eroare și nu afișează comenzile rulate", () => {
    for (const s of scripturi()) {
      const t = text(s);
      expect(t.startsWith("#!/usr/bin/env bash\n"), relativ(s)).toBe(true);
      const primaComanda = t.split("\n").find((r) => r.trim() !== "" && !r.startsWith("#"));
      expect(primaComanda, relativ(s)).toBe("set -euo pipefail");
      // afisarea comenzilor ar scoate secretele in iesire
      expect(/(^|\s)set\s+-[a-wyz]*x|set\s+-o\s+xtrace|bash\s+-[a-wyz]*x\b/m.test(t), `${relativ(s)}: afișează comenzile rulate`).toBe(false);
    }
  });

  it("sfârșit de rând LF peste tot — în afară de fișierul de pornire .cmd, care e CRLF", () => {
    for (const f of fisiere()) {
      const continut = readFileSync(f);
      const areCR = continut.includes(13);
      if (f.endsWith(".cmd")) {
        const t = continut.toString("utf8");
        expect(t.includes("\r\n") && !/[^\r]\n/.test(t), `${relativ(f)}: trebuie CRLF pe fiecare rând`).toBe(true);
      } else {
        expect(areCR, `${relativ(f)}: are sfârșit de rând de Windows`).toBe(false);
      }
    }
    const reguli = text(path.join(DEPOZIT, ".gitattributes"));
    expect(reguli).toMatch(/^VERSIUNE export-subst$/m);
    expect(reguli).toMatch(/^instalare\/\*\* text eol=lf$/m);
    expect(reguli).toMatch(/^instalare\/\*\*\/\*\.cmd text eol=crlf$/m);
    // nicio regula generala de sfarsit de rand, care ar rescrie restul depozitului
    expect(reguli.split(/\r?\n/).filter((r) => r.trim() && !r.startsWith("#"))).toHaveLength(3);
  });

  it("nicio adresă IP, nicio cale de pe calculatorul din birou, nimic care arată a parolă sau cheie", () => {
    for (const f of fisiere()) {
      const t = text(f);
      const ipuri = (t.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) ?? []).filter((ip) => !["127.0.0.1", "0.0.0.0"].includes(ip));
      expect(ipuri, `${relativ(f)}: adresă IP`).toEqual([]);
      expect(/\b[A-Za-z]:[\\/](?!\/)[A-Za-z]|\/[a-z]\/SOFT\b|Users[\\/]+Ionut|D:\\\\SOFT/i.test(t), `${relativ(f)}: cale de pe calculatorul din birou`).toBe(false);
      expect(/BEGIN [A-Z ]*PRIVATE KEY|ssh-(ed25519|rsa) AAAA|AKIA[0-9A-Z]{16}/.test(t), `${relativ(f)}: cheie`).toBe(false);
      // o setare cu nume de secret nu primeste o valoare scrisa in fisier (doar una calculata sau citita)
      const scrise = (t.match(/^\s*(export\s+)?[A-Z_]*(PAROLA|PASSWORD|SECRET|TOKEN)[A-Z_]*=["']?[A-Za-z0-9+/]{6,}["']?\s*$/gm) ?? []).filter((r) => !/=\$|=["']?\$\(/.test(r));
      expect(scrise, `${relativ(f)}: secret scris în fișier`).toEqual([]);
      // singurele adrese de e-mail ingaduite sunt cele ale conturilor de proba
      const adrese = (t.match(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g) ?? []).filter((a) => !a.endsWith("@proba.local"));
      expect(adrese, `${relativ(f)}: adresă de e-mail`).toEqual([]);
    }
  });

  it("fișierul de setări al serverului: doar numele, fără valori; cel adevărat și copiile nu intră în git", () => {
    const exemplu = text(path.join(INSTALARE, "server.env.exemplu"));
    const setari = exemplu.split("\n").filter((r) => /^[A-Z_]+=/.test(r));
    expect(setari.map((r) => r.split("=")[0])).toEqual(["ADRESA_APLICATIEI", "BAZA_NUME", "BAZA_UTILIZATOR", "BAZA_PAROLA", "BAZA_ORDONARE", "SESSION_SECRET", "PROBA_PAROLA", "ADMIN_REZERVA_EMAIL", "PROBA_ADMIN_EMAIL"]);
    for (const r of setari) expect(r.endsWith("="), r).toBe(true);
    const ignorate = bash(`cd "${px(DEPOZIT)}" && git check-ignore instalare/server.env copii/x.tar.gpg x.dump instalare/server.env.exemplu`);
    expect(ignorate.out.trim().split(/\r?\n/).sort()).toEqual(["copii/x.tar.gpg", "instalare/server.env", "x.dump"]);
  });
});

descrie("S34, oprirea 3 — imaginea, compunerea, proxy-ul (citite ca text)", () => {
  const docker = () => text(path.join(INSTALARE, "Dockerfile"));
  const compunere = () => text(path.join(INSTALARE, "compose.yml"));
  const serviciu = (nume: string) => {
    const m = new RegExp(`^  ${nume}:\\n((?:    .*\\n|\\n)+)`, "m").exec(compunere());
    if (!m) throw new Error(`serviciul ${nume} lipsește din compunere`);
    return m[1];
  };

  it("imaginea: Node 24.19.0, Chrome-ul adus de puppeteer cu bibliotecile din README, fonturile, fără drepturi de root", () => {
    const d = docker();
    expect(d).toMatch(/^ARG NODE=24\.19\.0$/m);
    expect(d).toMatch(/^FROM node:\$\{NODE\}-bookworm-slim AS temelie$/m);
    // lista din README.md („Serverul Linux — ce ii trebuie pentru PDF”)
    const readme = text(path.join(DEPOZIT, "README.md"));
    const biblioteci = /bibliotecile de sistem[^`]*`([^`]+)`/.exec(readme)![1].split(/\s+/);
    expect(biblioteci.length).toBeGreaterThanOrEqual(15);
    for (const b of biblioteci) expect(d.includes(` ${b}`), `lipsește ${b}`).toBe(true);
    // puppeteer despachetează arhiva Chrome-ului cu „unzip” al sistemului; imaginea „slim” nu îl are, iar fără el
    // Chrome rămâne adus pe jumătate și construirea pică (văzut pe server, S35, oprirea 2)
    expect(d, "lipsește unzip").toMatch(/^ +unzip \\$/m);
    expect(readme).toMatch(/`unzip`/);
    expect(d).toContain("npx puppeteer browsers install chrome");
    expect(d).toContain("COPY server/fonturi ./server/fonturi");
    expect(d).toMatch(/^USER node$/m);
    // aplicatia e ultima care isi schimba utilizatorul in tinta ei
    const aplicatie = d.slice(d.indexOf(" AS aplicatie"), d.indexOf(" AS teste"));
    expect(aplicatie.trim().split("\n").filter((r) => r.startsWith("USER ")).pop()).toBe("USER node");
    expect(aplicatie).toContain('CMD ["node", "dist/index.js"]');
  });

  it("imaginea: aceeași așezare a folderelor ca în depozit — cu ce cer seed-ul, importul și calculul de probă", () => {
    const d = docker();
    for (const rand of ["COPY docs/import ./docs/import", "COPY docs/etalon ./docs/etalon", "COPY docs/design/sigle ./docs/design/sigle", "COPY docs/Liste ./docs/Liste", "COPY VERSIUNE ./VERSIUNE", "COPY server/prisma ./server/prisma", "COPY --from=interfata /aplicatie/web/dist ./web/dist"]) expect(d, rand).toContain(rand);
    expect(d).toContain("WORKDIR /aplicatie/server");
  });

  it("imaginea de producție nu cuprinde tests/; ținta de teste e separată și clădită peste ea", () => {
    const d = docker();
    const aplicatie = d.slice(d.indexOf(" AS aplicatie"), d.indexOf(" AS teste"));
    expect(aplicatie.length).toBeGreaterThan(200);
    expect(aplicatie).not.toMatch(/tests/);
    const teste = d.slice(d.indexOf(" AS teste"));
    expect(d).toMatch(/^FROM aplicatie AS teste$/m);
    expect(teste).toContain("COPY server/tests ./tests");
    // Uneltele de test își fac singure foldere de lucru: vitest își scrie o copie trecătoare a fișierului de setări
    // LÂNGĂ el (în folderul serverului) și își ține ce a pregătit în node_modules/.vitest-cache, .vite, .vite-temp;
    // prisma și jiti, în node_modules/.cache. În ținta de teste, cele două foldere — doar ele, nu și ce e în ele —
    // sunt ale utilizatorului fără drepturi; altfel suita nu pornește (văzut pe server, de două ori, S35, oprirea 2).
    // Imaginea de producție rămâne cu amândouă ale lui root.
    expect(teste).toMatch(/^ && chown node:node \. node_modules$/m);
    expect(aplicatie).not.toMatch(/chown node:node \./);
    // folderele de lucru cunoscute azi sunt făcute dinainte, cu numele pe care le folosesc uneltele la birou
    for (const folder of ["node_modules/.vitest-cache", "node_modules/.vite", "node_modules/.vite-temp", "node_modules/.cache"]) expect(teste, folder).toContain(` ${folder}`);
    expect(teste.trim().split("\n").filter((r) => r.startsWith("USER ")).pop()).toBe("USER node");
  });

  it("compunerea, baza: PostgreSQL 17.11, volum propriu, niciun port publicat, verificare de sănătate, fusul României, ordonarea din setarea serverului", () => {
    const b = serviciu("baza");
    expect(b).toMatch(/image: postgres:17\.11/);
    expect(b).not.toMatch(/ports:/);
    expect(b).toContain("baza:/var/lib/postgresql/data");
    expect(b).toMatch(/healthcheck:[\s\S]*pg_isready/);
    expect(b).toContain("timezone=Europe/Bucharest");
    expect(b).toMatch(/restart: unless-stopped/);
    // S36 (FISA-SERVER, cap. 10, pct. 50 c): ordonarea e o setare a serverului (BAZA_ORDONARE), data bazei la nastere -
    // o singura data in fisier; in lipsa setarii, cea generala ICU („und”), fara regulile unei limbi
    expect(compunere().match(/--icu-locale=/g)).toHaveLength(1);
    expect(b).toContain("--icu-locale=${BAZA_ORDONARE:-und}");
    expect(b).toContain("--locale-provider=icu");
    expect(b).toContain("--encoding=UTF8");
  });

  it("compunerea, aplicația: pornește după bază, sănătate pe /api/sanatate, repornește singură, limită de memorie, volum de date separat", () => {
    const a = serviciu("aplicatie");
    expect(a).toMatch(/depends_on:\n\s+baza:\n\s+condition: service_healthy/);
    expect(a).toMatch(/healthcheck:[\s\S]*\/api\/sanatate/);
    expect(a).toMatch(/restart: unless-stopped/);
    expect(a).toMatch(/mem_limit: \d+g/);
    expect(a).toMatch(/shm_size: /);
    expect(a).toContain("date:/date");
    expect(a).toMatch(/:\/stare:ro/);
    expect(a).not.toMatch(/ports:/);
    for (const s of ["NODE_ENV: production", "TZ: Europe/Bucharest", "DATE_DIR: /date", "WEB_DIST: /aplicatie/web/dist", "STARE_DIR: /stare"]) expect(a, s).toContain(s);
    // oprirea curata are 20 de secunde: compunerea ii lasa mai mult
    expect(a).toMatch(/stop_grace_period: 30s/);
    expect(compunere()).toMatch(/^volumes:\n  baza:\n  date:\n/m);
  });

  it("compunerea, proxy-ul: singurul cu porturi publicate (80 și 443); jurnale cu mărime limitată la toate", () => {
    const p = serviciu("proxy");
    expect(p).toMatch(/image: caddy:2/);
    // S35, oprirea 2, pasul 9: versiunea e fixata la cea vazuta mergand pe server, ca proxy-ul sa nu se schimbe singur la o construire viitoare
    expect(p, "versiunea de Caddy nu e fixată").toMatch(/^\s+image: caddy:2\.\d+\.\d+$/m);
    expect(p).toMatch(/ports:\n\s+- "80:80"\n\s+- "443:443"\n/);
    expect(compunere().match(/ports:/g)).toHaveLength(1);
    for (const s of ["baza", "aplicatie", "proxy", "teste", "date-de-proba"]) expect(serviciu(s), s).toMatch(/logging: \*jurnale/);
    expect(compunere()).toMatch(/max-size: "\d+m"/);
    // testele si datele de proba nu pornesc odata cu restul si nu raman pornite
    for (const s of ["teste", "date-de-proba"]) {
      expect(serviciu(s), s).toMatch(/profiles:\n\s+- teste/);
      expect(serviciu(s), s).toMatch(/restart: "no"/);
    }
    // parola bazei si secretul de sesiune vin doar din fisierul de setari al serverului
    expect(compunere()).not.toMatch(/(PASSWORD|SECRET|PAROLA)[A-Z_]*: (?!\$\{)[^\s]/);
  });

  it("proxy-ul: adresa din setări, certificat automat, antete de siguranță, noindex, comprimare, jurnal fără partea de după „?”", () => {
    const c = text(path.join(INSTALARE, "Caddyfile"));
    expect(c).toMatch(/^\{\$ADRESA_APLICATIEI\} \{$/m);
    expect(c).toMatch(/reverse_proxy aplicatie:4000/);
    expect(c).toMatch(/encode /);
    for (const antet of ["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", 'X-Robots-Tag "noindex, nofollow"']) expect(c, antet).toContain(antet);
    expect(c).toMatch(/request>uri regexp/);
    expect(c).not.toMatch(/tls internal|auto_https off/);
  });
});

descrie("S34, oprirea 3 — fișierele de stare ale copiilor (scrise de scripturi, citite de pagina „Server și copii”)", () => {
  const radacina = () => path.join(LUCRU, "stare-srv");
  const scrie = (comenzi: string) => bash(`set -euo pipefail; source "${px(path.join(PE_SERVER, "comun.sh"))}"; ${comenzi}`, { OFERTARE_RADACINA: px(radacina()) });

  it("un rând pe copie, în formatul citit de pagină; fișierul e înlocuit dintr-o mișcare", () => {
    rmSync(radacina(), { recursive: true, force: true });
    const r = scrie(`scrie_stare 1 reusita 156123456 2026-12-25T03:00:07+02:00; scrie_stare 1 esuata 0 2026-12-26T03:00:09+02:00; scrie_stare 2 reusita 155000000 2026-12-25T09:14:00+02:00; ls "$STARE"`);
    expect(r.cod, r.err).toBe(0);
    // niciun fisier alaturat ramas in urma
    expect(r.out.trim().split(/\s+/).sort()).toEqual(["loc1.stare", "loc2.stare"]);
    const loc1 = readFileSync(path.join(radacina(), "stare", "loc1.stare"), "utf8");
    expect(loc1).toBe("2026-12-25T03:00:07+02:00;reusita;156123456\n2026-12-26T03:00:09+02:00;esuata;0\n");
    expect(randuriDeStare(loc1)).toHaveLength(2);
    const stare = stareaLocului(1, loc1, new Date("2026-12-26T09:00:00+02:00"));
    expect(stare.ultimaReusita).toEqual({ cand: new Date("2026-12-25T03:00:07+02:00").toISOString(), marimeOcteti: 156123456 });
    expect(stare.ultimaEsuata?.cand).toBe(new Date("2026-12-26T03:00:09+02:00").toISOString());
    expect(stare.veche).toBe(false);
  });

  it("fără clipa dată, rândul poartă ora de acum, cu fus — citită de pagină ca dată", () => {
    rmSync(radacina(), { recursive: true, force: true });
    expect(scrie("scrie_stare 3 reusita 10").cod).toBe(0);
    const [rand] = randuriDeStare(readFileSync(path.join(radacina(), "stare", "loc3.stare"), "utf8"));
    expect(Math.abs(new Date(rand.cand).getTime() - Date.now())).toBeLessThan(120_000);
    expect(rand).toMatchObject({ reusita: true, marimeOcteti: 10 });
  });

  it("se păstrează doar ultimele câteva sute de rânduri", () => {
    rmSync(radacina(), { recursive: true, force: true });
    const r = scrie(`mkdir -p "$STARE"; for i in $(seq 1 429); do printf '%s\\n' "2026-12-25T03:00:00+02:00;reusita;$i"; done > "$STARE/loc1.stare"; scrie_stare 1 reusita 430 2026-12-25T03:00:00+02:00; wc -l < "$STARE/loc1.stare"; head -n 1 "$STARE/loc1.stare"; tail -n 1 "$STARE/loc1.stare"; echo "$RANDURI_DE_STARE"`);
    expect(r.cod, r.err).toBe(0);
    const [randuri, primul, ultimul, limita] = r.out.trim().split(/\r?\n/).map((x) => x.trim());
    expect(Number(limita)).toBe(400);
    expect(Number(randuri)).toBe(400);
    expect(primul).toBe("2026-12-25T03:00:00+02:00;reusita;31");
    expect(ultimul).toBe("2026-12-25T03:00:00+02:00;reusita;430");
  });

  it("un loc sau un fel necunoscut e refuzat, fără să scrie nimic", () => {
    rmSync(radacina(), { recursive: true, force: true });
    expect(scrie("scrie_stare 4 reusita 1").cod).not.toBe(0);
    expect(scrie("scrie_stare 1 poate 1").cod).not.toBe(0);
    expect(scrie("scrie_stare 1 reusita mult").cod).not.toBe(0);
    expect(existsSync(path.join(radacina(), "stare", "loc1.stare"))).toBe(false);
  });
});

descrie("S34, oprirea 3 — regulile de păstrare", () => {
  const cuServerul = (comenzi: string, stdin: string, mediu: Record<string, string> = {}) => bash(`set -euo pipefail; source "${px(path.join(PE_SERVER, "comun.sh"))}"; ${comenzi}`, mediu, stdin);
  const zile = (n: number, fel: string) => Array.from({ length: n }, (_, k) => `2026-12-${String(k + 1).padStart(2, "0")}_0300_${fel}_abc1234`);

  it("pe server: ultimele 7 copii de noapte și cele dinaintea ultimelor 3 actualizări", () => {
    const noapte = cuServerul(`de_sters_peste "$COPII_DE_NOAPTE"`, `${zile(10, "noapte").reverse().join("\n")}\n`);
    expect(noapte.cod, noapte.err).toBe(0);
    expect(noapte.out.trim().split(/\r?\n/)).toEqual(zile(3, "noapte"));
    const actualizare = cuServerul(`de_sters_peste "$COPII_DE_ACTUALIZARE"`, `${zile(5, "actualizare").join("\n")}\n`);
    expect(actualizare.out.trim().split(/\r?\n/)).toEqual(zile(2, "actualizare"));
    // mai putine decat limita: nimic de sters
    expect(cuServerul(`de_sters_peste "$COPII_DE_NOAPTE"`, `${zile(7, "noapte").join("\n")}\n`).out.trim()).toBe("");
    expect(cuServerul(`de_sters_peste "$COPII_DE_NOAPTE"`, "").out.trim()).toBe("");
  });

  it("pe server, pe foldere de probă: curățarea șterge doar copiile întregi, mai vechi decât cele păstrate; una începută și neterminată nu e numărată", () => {
    const radacina = path.join(LUCRU, "pastrare-srv");
    rmSync(radacina, { recursive: true, force: true });
    for (const n of zile(9, "noapte")) mkdirSync(path.join(radacina, "copii", "noapte", n), { recursive: true });
    for (const n of zile(4, "actualizare")) mkdirSync(path.join(radacina, "copii", "actualizare", n), { recursive: true });
    mkdirSync(path.join(radacina, "copii", "noapte", "2026-12-10_0300_noapte_abc1234.in-lucru"), { recursive: true });
    const r = bash(`set -euo pipefail; source "${px(path.join(PE_SERVER, "copie.sh"))}"; curata_copiile`, { OFERTARE_RADACINA: px(radacina) });
    expect(r.cod, r.err).toBe(0);
    expect(readdirSync(path.join(radacina, "copii", "noapte")).sort()).toEqual([...zile(9, "noapte").slice(2), "2026-12-10_0300_noapte_abc1234.in-lucru"].sort());
    expect(readdirSync(path.join(radacina, "copii", "actualizare")).sort()).toEqual(zile(4, "actualizare").slice(1));
  });

  it("o copie eșuată nu șterge nimic: întâi verificarea, apoi numele, rândul „reusita” și abia apoi curățarea", () => {
    const t = text(path.join(PE_SERVER, "copie.sh"));
    const corp = t.slice(t.indexOf("fa_copia() {"));
    const ordinea = ["sha256sum --quiet -c sume.sha256", "mv \"$lucru\" \"$tinta\"", "scrie_stare 1 reusita", "curata_copiile", "fa_geamana"].map((x) => corp.indexOf(x));
    expect(ordinea.every((p) => p > 0), "pașii lipsesc din fa_copia").toBe(true);
    expect([...ordinea].sort((a, b) => a - b)).toEqual(ordinea);
    // la orice oprire neasteptata: randul „esuata”, fara stergeri in afara copiei incepute
    expect(t).toMatch(/trap la_iesire EXIT/);
    const laIesire = t.slice(t.indexOf("la_iesire() {"), t.indexOf("fa_copia() {"));
    expect(laIesire).toContain("scrie_stare 1 esuata 0");
    expect(laIesire).not.toContain("curata_copiile");
  });

  it("la birou: 30 de zile și prima copie din fiecare lună, 12 luni", () => {
    const nume: string[] = [];
    // cate o copie pe zi, din 01.10.2025 pana in 24.12.2026
    for (let d = new Date("2025-10-01T00:00:00Z"); d <= new Date("2026-12-24T00:00:00Z"); d = new Date(d.getTime() + 86_400_000)) nume.push(`${d.toISOString().slice(0, 10)}_0300_noapte_abc1234.tar.gpg`);
    const r = bash(`set -euo pipefail; source "${px(path.join(DE_LA_BIROU, "comun.sh"))}"; de_sters_la_birou 2026-12-24`, {}, `${[...nume].reverse().join("\n")}\n`);
    expect(r.cod, r.err).toBe(0);
    const sterse = new Set(r.out.trim().split(/\r?\n/));
    const pastrate = nume.filter((n) => !sterse.has(n)).map((n) => n.slice(0, 10));
    // ultimele 30 de zile, intregi (24.11 – 24.12)
    const recente = pastrate.filter((z) => z >= "2026-11-24");
    expect(recente).toHaveLength(31);
    // inainte de ele: doar prima copie a lunii, pentru lunile din ultimele 12 (dec. 2025 – nov. 2026)
    expect(pastrate.filter((z) => z < "2026-11-24")).toEqual(["2025-12-01", "2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01", "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01"]);
    // lunile mai vechi de 12 luni: nimic pastrat
    expect(pastrate.some((z) => z < "2025-12-01")).toBe(false);
  });

  it("la birou: prima copie a lunii e cea mai veche din lună, chiar dacă nu e din ziua 1; lista goală nu strică nimic", () => {
    const nume = ["2026-06-03_0300_noapte_a.tar.gpg", "2026-06-17_0300_noapte_a.tar.gpg", "2026-07-09_0300_noapte_a.tar.gpg", "2026-12-20_0300_noapte_a.tar.gpg"];
    const r = bash(`set -euo pipefail; source "${px(path.join(DE_LA_BIROU, "comun.sh"))}"; de_sters_la_birou 2026-12-24`, {}, `${nume.join("\n")}\n`);
    expect(r.out.trim().split(/\r?\n/)).toEqual(["2026-06-17_0300_noapte_a.tar.gpg"]);
    expect(bash(`set -euo pipefail; source "${px(path.join(DE_LA_BIROU, "comun.sh"))}"; de_sters_la_birou 2026-12-24`, {}, "").out.trim()).toBe("");
  });

  it("versiunile de pe server: se păstrează ultimele 3 instalate", () => {
    const r = cuServerul("versiuni_de_sters", "aaa1111\nbbb2222\nccc3333\nbbb2222\nddd4444\neee5555\n");
    expect(r.cod, r.err).toBe(0);
    // ultimele trei, diferite: bbb2222, ddd4444, eee5555
    expect(r.out.trim().split(/\r?\n/).sort()).toEqual(["aaa1111", "ccc3333"]);
    expect(cuServerul("versiuni_de_sters", "aaa1111\nbbb2222\n").out.trim()).toBe("");
  });
});

descrie("S34, oprirea 3 — da-copia: singura comandă îngăduită cheii care trage copiile", () => {
  const radacina = path.join(LUCRU, "da-copia-srv");
  const NUME = "2026-12-25_0300_noapte_abc1234.tar.gpg";
  const cere = (cerere: string) => bash(`bash "${px(path.join(PE_SERVER, "da-copia.sh"))}"`, { OFERTARE_RADACINA: px(radacina), SSH_ORIGINAL_COMMAND: cerere });
  const stare = () => (existsSync(path.join(radacina, "stare", "loc2.stare")) ? readFileSync(path.join(radacina, "stare", "loc2.stare"), "utf8") : "");
  let suma: string;

  beforeAll(() => {
    rmSync(radacina, { recursive: true, force: true });
    mkdirSync(path.join(radacina, "copii", "de-trimis"), { recursive: true });
    writeFileSync(path.join(radacina, "copii", "de-trimis", NUME), "copie criptata de proba\n");
    suma = bash(`sha256sum < "${px(path.join(radacina, "copii", "de-trimis", NUME))}" | cut -d' ' -f1`).out.trim();
    writeFileSync(path.join(radacina, "copii", "de-trimis", `${NUME}.sha256`), `${suma}\n`);
  });

  it("„care”: numele, mărimea și suma copiei celei noi; „da”: conținutul ei", () => {
    const care = cere("care");
    expect(care.cod, care.err).toBe(0);
    expect(care.out.trim()).toBe(`${NUME};24;${suma}`);
    const da = cere(`da ${NUME}`);
    expect(da.cod, da.err).toBe(0);
    expect(da.out).toBe("copie criptata de proba\n");
    // doar citit: niciun semn lasat
    expect(stare()).toBe("");
  });

  it("orice altă cerere e refuzată: altă comandă, un nume cu cale, argumente în plus, cererea goală", () => {
    for (const cerere of ["", "ls -la /", "cat /etc/shadow", `da ../../setari/server.env`, `da ${NUME} altceva`, `da /etc/passwd`, "care; id", `confirma ${NUME}`, `confirma ${NUME} ${"z".repeat(64)}`, "bash", `da ${NUME}; rm -rf /`]) {
      const r = cere(cerere);
      expect(r.cod, `„${cerere}” a fost primită`).not.toBe(0);
      expect(r.out, cerere).toBe("");
    }
    expect(stare()).toBe("");
  });

  it("confirmarea cu altă sumă de control: rândul „esuata”, nu „reusita”", () => {
    const r = cere(`confirma ${NUME} ${"0".repeat(64)}`);
    expect(r.cod).not.toBe(0);
    expect(stare()).toMatch(/^[^;]+;esuata;0\n$/);
  });

  it("semnul „trasă la …” apare doar după confirmarea cu suma bună", () => {
    const r = cere(`confirma ${NUME} ${suma}`);
    expect(r.cod, r.err).toBe(0);
    const randuri = randuriDeStare(stare());
    expect(randuri).toHaveLength(2);
    expect(randuri[1]).toMatchObject({ reusita: true, marimeOcteti: 24 });
    expect(stareaLocului(2, stare(), new Date()).ultimaEsuata).toBeNull();
  });
});

descrie("S34, oprirea 3 — restaurarea refuză pe o bază sau pe un folder de date care nu sunt goale", () => {
  const motive = (tabele: number, fisiere: number) => bash(`set -euo pipefail; source "${px(path.join(PE_SERVER, "restaureaza.sh"))}"; motive_de_refuz_restaurare ${tabele} ${fisiere}`);

  it("bază goală și folder gol: nimic de obiectat", () => {
    const r = motive(0, 0);
    expect(r.cod).toBe(0);
    expect(r.out.trim()).toBe("");
  });

  it("bază cu tabele, folder cu fișiere sau amândouă: refuz, cu motivul", () => {
    const b = motive(47, 0);
    expect(b.cod).not.toBe(0);
    expect(b.out).toMatch(/baza are deja 47 de tabele/);
    const f = motive(0, 3);
    expect(f.cod).not.toBe(0);
    expect(f.out).toMatch(/folderul de date are deja 3 fișiere/);
    expect(motive(1, 1).out.trim().split(/\r?\n/)).toHaveLength(2);
  });

  it("restaurarea adevărată verifică întâi sumele copiei și, la sfârșit, rândurile pe tabel și sumele fișierelor", () => {
    const t = text(path.join(PE_SERVER, "restaureaza.sh"));
    const pasi = ["sha256sum --quiet -c sume.sha256", "motive_de_refuz_restaurare", "pg_restore", "diff", "date-fisiere.sha256"].map((x) => t.indexOf(x, t.indexOf("restaureaza() {")));
    expect(pasi.every((p) => p > 0)).toBe(true);
    expect(pasi.slice(0, 3)).toEqual([...pasi.slice(0, 3)].sort((a, b) => a - b));
  });
});

descrie("S34, oprirea 3 — criptarea copiilor (gpg, cu cheie publică, inel de chei separat)", () => {
  it("un fișier criptat cu cheia publică de probă se decriptează doar cu perechea ei — fără nicio întrebare", () => {
    const inel = path.join(LUCRU, "gpg-inel");
    const alt = path.join(LUCRU, "gpg-alt-inel");
    for (const d of [inel, alt]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    const clar = path.join(LUCRU, "copie.tar");
    writeFileSync(clar, Buffer.concat([Buffer.from("copie de proba\n"), Buffer.alloc(200_000, 7)]));
    const r = bash(
      `set -euo pipefail
source "${px(path.join(PE_SERVER, "comun.sh"))}"
export GNUPGHOME="${px(inel)}"
chmod 700 "$GNUPGHOME"
gpg --batch --quiet --pinentry-mode loopback --passphrase '' --quick-generate-key "Copii de proba <copii@exemplu.local>" default default never
gpg --batch --quiet --armor --export "copii@exemplu.local" > "${px(LUCRU)}/cheie-copii.pub"
unset GNUPGHOME
cripteaza "${px(LUCRU)}/cheie-copii.pub" "${px(LUCRU)}/copie.tar.gpg" < "${px(clar)}"
gpg --homedir "${px(inel)}" --batch --quiet --pinentry-mode loopback --passphrase '' --decrypt --output "${px(LUCRU)}/copie-inapoi.tar" "${px(LUCRU)}/copie.tar.gpg"
cmp "${px(clar)}" "${px(LUCRU)}/copie-inapoi.tar" && echo LA-FEL
if gpg --homedir "${px(alt)}" --batch --quiet --decrypt "${px(LUCRU)}/copie.tar.gpg" > /dev/null 2>&1; then echo DECRIPTAT-FARA-CHEIE; else echo REFUZAT-FARA-CHEIE; fi
gpgconf --homedir "${px(inel)}" --kill gpg-agent || true
gpgconf --homedir "${px(alt)}" --kill gpg-agent || true`,
    );
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toContain("LA-FEL");
    expect(r.out).toContain("REFUZAT-FARA-CHEIE");
    // fisierul criptat nu poarta continutul in clar
    expect(readFileSync(path.join(LUCRU, "copie.tar.gpg")).includes(Buffer.from("copie de proba"))).toBe(false);
    // criptarea de pe server nu foloseste inelul contului: unul trecator, sters dupa
    const comun = text(path.join(PE_SERVER, "comun.sh"));
    expect(comun.slice(comun.indexOf("cripteaza() {"))).toMatch(/--homedir "\$inel"[\s\S]*--recipient-file/);
  }, 120_000);

  it("copia care pleacă de pe server e doar geamăna criptată a celei mai noi; fără cheia publică, nu pleacă nimic", () => {
    const t = text(path.join(PE_SERVER, "copie.sh"));
    expect(t).toContain("de-trimis");
    expect(t).toMatch(/cheie-copii\.pub/);
    const da = text(path.join(PE_SERVER, "da-copia.sh"));
    expect(da).not.toMatch(/copii\/noapte|copii\/actualizare|\$COPII\/noapte|baza\.dump/);
  });
});

descrie("S34, oprirea 3 — trimite-versiunea, pe un depozit de probă, cu ssh și scp înlocuite de martori", () => {
  const depozit = path.join(LUCRU, "depozit");
  const martori = path.join(LUCRU, "martori");
  const urme = path.join(LUCRU, "urme");
  const setari = path.join(LUCRU, "setari-birou");
  const git = (...args: string[]) => execFileSync("git", ["-C", depozit, "-c", "user.name=Test", "-c", "user.email=test@exemplu.local", "-c", "core.autocrlf=false", ...args], { encoding: "utf8" }).trim();
  const trimite = (...args: string[]) =>
    bash(`cd "${px(depozit)}" && PATH="${px(martori)}:$PATH" bash "${px(path.join(DE_LA_BIROU, "trimite-versiunea.sh"))}" ${args.join(" ")}`, { ROOFDATA_SETARI_DIR: px(setari), MARTOR_DIR: px(urme) });
  const scrieIn = (cale: string, continut: string) => {
    mkdirSync(path.dirname(path.join(depozit, cale)), { recursive: true });
    writeFileSync(path.join(depozit, cale), continut);
  };
  const SABLON = "docs/Liste/Bilka/2026-09/Formular comanda v10    03.06.2026.XLSM";
  let commit: string;

  beforeAll(() => {
    for (const d of [depozit, martori, urme, setari]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    // martorii: tin minte cu ce au fost chemati; `scp` pastreaza arhiva „trimisa”
    // (S36: inaintea trimiterii, scriptul intreaba serverul ce fel de date poarta; aici — de proba)
    writeFileSync(path.join(martori, "ssh"), '#!/usr/bin/env bash\nprintf \'%s\\n\' "$*" >> "$MARTOR_DIR/ssh.log"\ncase "$*" in *"stare.sh\' date"*) echo de-proba ;; esac\ncat > /dev/null || true\n');
    writeFileSync(path.join(martori, "scp"), '#!/usr/bin/env bash\nprintf \'%s\\n\' "$*" >> "$MARTOR_DIR/scp.log"\nfor a in "$@"; do case "$a" in *.tar.gz) cp "$a" "$MARTOR_DIR/primita.tar.gz" ;; esac; done\n');
    bash(`chmod +x "${px(martori)}/ssh" "${px(martori)}/scp"`);
    writeFileSync(path.join(setari, "config_roofdata_app"), "Host roofdata-app\n  HostName server.exemplu.local\n  User root\n");
    // un depozit mic, cu aceeasi asezare ca al nostru - si cu lucruri care NU au voie in arhiva
    execFileSync("git", ["init", "-q", "-b", "main", depozit]);
    scrieIn(".gitattributes", "VERSIUNE export-subst\n");
    scrieIn(".gitignore", "server/data/\n.env\n*.env\nnode_modules/\ndist/\n");
    scrieIn("VERSIUNE", "$Format:%h$ $Format:%cI$\n");
    scrieIn("server/src/index.ts", "export {};\n");
    scrieIn("server/tests/unul.test.ts", "export {};\n");
    scrieIn("server/package.json", "{}\n");
    scrieIn("web/src/main.tsx", "export {};\n");
    scrieIn("instalare/README.md", "# instalare\n");
    scrieIn("instalare/pe-server/instaleaza-versiunea.sh", "#!/usr/bin/env bash\n");
    scrieIn("docs/import/Bilka/01-rezidential.csv", "cod;denumire\n");
    scrieIn("docs/etalon/E01.json", "{}\n");
    scrieIn("docs/design/sigle/bilka.svg", "<svg/>\n");
    scrieIn(SABLON, "sablon\n");
    // nu au voie in arhiva
    scrieIn("docs/FISA-SERVER.md", "# specificatie\n");
    scrieIn("docs/Liste/Bilka/2026-09/lista-de-preturi.pdf", "pdf\n");
    scrieIn("docs/verificari/captura.png", "png\n");
    scrieIn("README.md", "# depozit\n");
    git("add", "-A");
    git("commit", "-q", "-m", "prima versiune");
    commit = git("rev-parse", "--short", "HEAD");
    // pe disc, necomise si ignorate de git: date si setari locale
    scrieIn("server/data/oferte/x.pdf", "date reale\n");
    scrieIn("server/.env", "SECRET=x\n");
  });

  it("cu modificări necomise: refuză și nu trimite nimic", () => {
    scrieIn("server/src/index.ts", "export const schimbat = 1;\n");
    const r = trimite(commit);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/modificări necomise/);
    expect(existsSync(path.join(urme, "scp.log"))).toBe(false);
    expect(existsSync(path.join(urme, "ssh.log"))).toBe(false);
    git("checkout", "--", "server/src/index.ts");
    // si un fisier nou, neadaugat, opreste trimiterea
    scrieIn("server/src/nou.ts", "export {};\n");
    expect(trimite(commit).cod).not.toBe(0);
    rmSync(path.join(depozit, "server/src/nou.ts"));
    expect(existsSync(path.join(urme, "scp.log"))).toBe(false);
  });

  it("altceva decât un commit: refuză — fără argument, un nume care nu există, un fișier", () => {
    for (const ce of ["", "nu-exista-asa-ceva", "server/package.json", "HEAD:server"]) {
      const r = trimite(ce);
      expect(r.cod, `„${ce}” a fost primit`).not.toBe(0);
    }
    expect(existsSync(path.join(urme, "scp.log"))).toBe(false);
  });

  it("fără fișierul de legătură al serverului: refuză și spune ce lipsește", () => {
    const r = bash(`cd "${px(depozit)}" && PATH="${px(martori)}:$PATH" bash "${px(path.join(DE_LA_BIROU, "trimite-versiunea.sh"))}" ${commit}`, { ROOFDATA_SETARI_DIR: px(path.join(LUCRU, "nu-exista")), MARTOR_DIR: px(urme) });
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/leaga-serverul/);
    expect(existsSync(path.join(urme, "scp.log"))).toBe(false);
  });

  it("un commit curat: arhiva conține doar folderele hotărâte și poartă versiunea commitului", () => {
    const r = trimite(commit);
    expect(r.cod, r.err + r.out).toBe(0);
    const arhiva = path.join(urme, "primita.tar.gz");
    expect(existsSync(arhiva)).toBe(true);
    expect(statSync(arhiva).size).toBeGreaterThan(200);
    const continut = bash(`tar -tzf "${px(arhiva)}"`).out.trim().split(/\r?\n/).filter((x) => !x.endsWith("/")).sort();
    expect(continut).toEqual(
      ["VERSIUNE", "docs/design/sigle/bilka.svg", "docs/etalon/E01.json", "docs/import/Bilka/01-rezidential.csv", SABLON, "instalare/README.md", "instalare/pe-server/instaleaza-versiunea.sh", "server/package.json", "server/src/index.ts", "server/tests/unul.test.ts", "web/src/main.tsx"].sort(),
    );
    // nimic din date, din setarile locale sau din restul docs/
    expect(continut.some((x) => /server\/data|\.env$|FISA-SERVER|verificari|\.pdf$|^README\.md$/.test(x))).toBe(false);
    // versiunea din arhiva e commitul trimis (fisierul VERSIUNE, completat de „git archive”)
    const versiune = bash(`tar -xzOf "${px(arhiva)}" VERSIUNE`).out.trim();
    expect(versiune.split(" ")[0]).toBe(commit);
    expect(versiune.split(" ")[1]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
  });

  it("arhiva pleacă doar spre serverul din fișierul de legătură, iar instalarea e pornită cu numele ei", () => {
    const scp = readFileSync(path.join(urme, "scp.log"), "utf8");
    expect(scp).toMatch(new RegExp(`ofertare-${commit}\\.tar\\.gz roofdata-app:/srv/ofertare/arhive/`));
    expect(scp).toContain("config_roofdata_app");
    const ssh = readFileSync(path.join(urme, "ssh.log"), "utf8");
    expect(ssh).toMatch(new RegExp(`/srv/ofertare/unelte/pe-server/instaleaza-versiunea\\.sh /srv/ofertare/arhive/ofertare-${commit}\\.tar\\.gz`));
    // toate legaturile folosesc fisierul proiectului (cheia, amprenta verificata strict), nu setarile contului
    for (const rand of ssh.trim().split(/\r?\n/)) expect(rand).toContain("config_roofdata_app");
  });

  it("în depozitul adevărat: tot ce intră în arhivă există — iar restul docs/, datele și setările locale nu sunt pe listă", () => {
    const r = bash(`set -euo pipefail; source "${px(path.join(DE_LA_BIROU, "comun.sh"))}"; printf '%s\\n' "\${CE_INTRA_IN_ARHIVA[@]}"`);
    expect(r.cod, r.err).toBe(0);
    const lista = r.out.trim().split(/\r?\n/);
    expect(lista).toEqual(["server", "web", "instalare", "VERSIUNE", "docs/import", "docs/etalon", "docs/design/sigle", SABLON]);
    for (const intrare of lista) expect(existsSync(path.join(DEPOZIT, intrare)), intrare).toBe(true);
  });
});

descrie("S34, oprirea 3 — pune-cheia: prima intrare pe un server nou, rulată de Ionuț", () => {
  const sh = () => text(path.join(DE_LA_BIROU, "pune-cheia.sh"));

  it("parola o cere doar ssh, la tastatură: în script nu apare nicio parolă și nicio unealtă de dat parola", () => {
    const t = sh();
    expect(/sshpass|expect\b|plink|putty|SSH_ASKPASS|DISPLAY=|--password|-pw\b|read\s+-s|PAROLA=|PASSWORD=/i.test(t)).toBe(false);
    // intrarea cu parola e ceruta doar aici, o singura data; restul legaturilor sunt fara parola
    expect(t).toMatch(/PreferredAuthentications=password,keyboard-interactive/);
    expect(t).toMatch(/BatchMode=yes/);
  });

  it("pune doar partea publică a cheii, o singură dată, cu drepturile cerute de ssh; nu schimbă nimic altceva pe server", () => {
    const t = sh();
    expect(t).toContain(".pub");
    expect(t).toMatch(/grep -qxF/);
    expect(t).toMatch(/chmod 700 ~\/\.ssh/);
    expect(t).toMatch(/chmod 600 ~\/\.ssh\/authorized_keys/);
    expect(/sshd_config|PasswordAuthentication no|systemctl|apt-get|passwd\b/.test(t)).toBe(false);
  });

  it("amprenta serverului se scrie în fișierul proiectului din .ssh și se arată; la sfârșit, „Cheia e pusă” sau ce n-a mers", () => {
    const t = sh();
    expect(t).toMatch(/known_hosts_roofdata_app/);
    expect(t).not.toMatch(/\.ssh\/known_hosts["'\s]/);
    expect(t).toMatch(/ssh-keygen -l/);
    expect(t).toContain("Cheia e pusă");
  });

  it("fișierul de pornire (.cmd): caută bash-ul venit cu Git, pornește scriptul de lângă el și lasă fereastra deschisă", () => {
    const c = text(path.join(DE_LA_BIROU, "pune-cheia.cmd"));
    expect(c).toMatch(/%ProgramFiles%\\Git\\bin\\bash\.exe/);
    expect(c).toMatch(/"%~dp0pune-cheia\.sh"/);
    expect(c.trim().split(/\r?\n/).pop()).toBe("pause");
    expect(/goto|:[a-z]/i.test(c.replace(/%~dp0|https?:/g, ""))).toBe(false);
  });
});

descrie("S34, oprirea 3 — scripturile de pe server, citite", () => {
  it("pregateste-sistemul: nu presupune nimic instalat, pune fusul României, închide intrarea cu parolă abia după ce vede o cheie", () => {
    const t = text(path.join(PE_SERVER, "pregateste-sistemul.sh"));
    for (const pachet of ["ca-certificates", "curl", "gnupg", "ufw", "unattended-upgrades", "docker-ce", "docker-compose-plugin", "fio", "sysbench"]) expect(t, pachet).toContain(pachet);
    expect(t).toContain("timedatectl set-timezone Europe/Bucharest");
    for (const port of ["22/tcp", "80/tcp", "443/tcp"]) expect(t).toContain(`ufw allow ${port}`);
    expect(t).toMatch(/PasswordAuthentication no/);
    // intai verifica: exista o cheie, setarile sunt bune; apoi reincarca
    const pasi = ["authorized_keys", "sshd -t", "systemctl reload ssh"].map((x) => t.indexOf(x, t.indexOf("inchide_intrarea_cu_parola() {")));
    expect(pasi.every((p) => p > 0)).toBe(true);
    expect([...pasi].sort((a, b) => a - b)).toEqual(pasi);
    // parola de root: aleatoare, neafisata, nepastrata
    expect(t).toMatch(/chpasswd/);
    expect(t).not.toMatch(/echo "?\$parola|spune "?.*\$parola/);
    expect(t).toMatch(/swap/);
  });

  it("secretele serverului se nasc pe server, într-un fișier citibil doar de root, și nu se afișează", () => {
    const t = text(path.join(PE_SERVER, "pregateste-sistemul.sh"));
    for (const s of ["BAZA_PAROLA", "SESSION_SECRET", "PROBA_PAROLA"]) expect(t).toMatch(new RegExp(`pune_setare_daca_lipseste ${s} "\\$\\(openssl rand -hex \\d+\\)"`));
    const comun = text(path.join(PE_SERVER, "comun.sh"));
    expect(comun.slice(comun.indexOf("pune_setare_daca_lipseste() {"))).toMatch(/umask 077/);
    // fisierul de setari nu e niciodata incarcat ca script si nu e afisat
    for (const s of scripturi()) expect(/(source|\.)\s+"?\$FISIER_SETARI|cat "?\$FISIER_SETARI/.test(text(s)), relativ(s)).toBe(false);
  });

  it("instaleaza-versiunea: construiește cât merge cea veche, face o copie, aplică migrările, comută, așteaptă sănătatea 90 de secunde, revine singură", () => {
    const t = text(path.join(PE_SERVER, "instaleaza-versiunea.sh"));
    const corp = t.slice(t.indexOf("principal() {"));
    const pasi = ["construieste_imaginea", "copie.sh\" actualizare", "prisma migrate deploy", "comuta_la", "asteapta_sanatatea"].map((x) => corp.indexOf(x));
    expect(pasi.every((p) => p > 0), JSON.stringify(pasi)).toBe(true);
    expect([...pasi].sort((a, b) => a - b)).toEqual(pasi);
    expect(t).toMatch(/TERMEN_SANATATE="\$\{OFERTARE_TERMEN_SANATATE:-90\}"/);
    expect(t).toMatch(/revin la versiunea dinainte/i);
    expect(t).toContain("versiuni_de_sters");
  });

  it("copie: baza, folderul de date și un fișier cu versiunea, data, rândurile pe tabel și sumele; rândul „reusita” abia la sfârșit", () => {
    const t = text(path.join(PE_SERVER, "copie.sh"));
    for (const x of ["pg_dump", "date.tar", "randuri.txt", "date-fisiere.sha256", "continut.txt", "sume.sha256", "pg_restore --list"]) expect(t, x).toContain(x);
    expect(t).toMatch(/umask 077/);
    expect(t).toMatch(/OnCalendar=/);
  });

  it("date-de-proba pe server rulează din containerul de teste, care nu rămâne în urmă; parola de început se arată o singură dată", () => {
    const t = text(path.join(PE_SERVER, "date-de-proba.sh"));
    expect(t).toMatch(/--profile teste/);
    expect(t).toMatch(/docker rm -f/);
    expect(t).toMatch(/shred -u/);
    expect(t).toContain("PROBA_FISIER_PAROLE");
    // valorile secrete ajung in container prin mediul comenzii, nu prin linia de comanda
    expect(t).not.toMatch(/-e [A-Z_]*(PAROLA|SECRET|DATABASE_URL)[A-Z_]*=/);
    const teste = text(path.join(PE_SERVER, "teste.sh"));
    expect(teste).toMatch(/run --rm/);
    expect(teste).toMatch(/_test/);
  });
});

descrie("S34, oprirea 3 — tragerea copiei la birou, cu ssh înlocuit de un martor care rulează da-copia", () => {
  const radacina = path.join(LUCRU, "tragere-srv");
  const martori = path.join(LUCRU, "tragere-martori");
  const setari = path.join(LUCRU, "tragere-setari");
  const copii = path.join(LUCRU, "tragere-copii");
  const NUME = "2026-12-24_0300_noapte_abc1234.tar.gpg";
  const trage = (mediu: Record<string, string> = {}) =>
    bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(DE_LA_BIROU, "trage-copia.sh"))}"`, { ROOFDATA_SETARI_DIR: px(setari), OFERTARE_RADACINA: px(radacina), DA_COPIA: px(path.join(PE_SERVER, "da-copia.sh")), ...mediu });
  const stare = () => (existsSync(path.join(radacina, "stare", "loc2.stare")) ? readFileSync(path.join(radacina, "stare", "loc2.stare"), "utf8") : "");
  const azi = new Date().toISOString().slice(0, 10);

  beforeAll(() => {
    for (const d of [radacina, martori, setari, copii]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    mkdirSync(path.join(radacina, "copii", "de-trimis"), { recursive: true });
    writeFileSync(path.join(radacina, "copii", "de-trimis", NUME), Buffer.alloc(50_000, 9));
    const suma = bash(`sha256sum < "${px(path.join(radacina, "copii", "de-trimis", NUME))}" | cut -d' ' -f1`).out.trim();
    writeFileSync(path.join(radacina, "copii", "de-trimis", `${NUME}.sha256`), `${suma}\n`);
    // martorul: ce ar face serverul cu cheia de tragere - ruleaza da-copia cu cererea primita; la cerere, strica
    // continutul copiei pe drum (STRICA=1) sau rupe legatura la jumatate (RUPE=1)
    writeFileSync(
      path.join(martori, "ssh"),
      `#!/usr/bin/env bash
cerere="\${@: -1}"
if [[ "\${RUPE:-}" == "1" && "$cerere" == da\\ * ]]; then SSH_ORIGINAL_COMMAND="$cerere" bash "$DA_COPIA" | head -c 1000; exit 255; fi
if [[ "\${STRICA:-}" == "1" && "$cerere" == da\\ * ]]; then SSH_ORIGINAL_COMMAND="$cerere" bash "$DA_COPIA" | tr '\\011' '\\012'; exit 0; fi
SSH_ORIGINAL_COMMAND="$cerere" exec bash "$DA_COPIA"
`,
    );
    bash(`chmod +x "${px(martori)}/ssh"`);
    writeFileSync(path.join(setari, "config_roofdata_app"), "Host roofdata-app roofdata-copii\n  HostName server.exemplu.local\n  User root\n");
    writeFileSync(path.join(setari, "folder_copii_roofdata_app"), `${px(copii)}\n`);
    // copii mai vechi, deja la birou: una de acum doua luni (prima din luna ei) si una din aceeasi luna, mai tarzie
    for (const n of ["2026-10-03_0300_noapte_abc1234.tar.gpg", "2026-10-19_0300_noapte_abc1234.tar.gpg"]) writeFileSync(path.join(copii, n), "veche\n");
  });

  it("o legătură ruptă la jumătate: nu rămâne nimic din copie, nicio copie veche nu e ștearsă, serverul nu o socotește trasă", () => {
    const r = trage({ RUPE: "1" });
    expect(r.cod).not.toBe(0);
    expect(readdirSync(copii).sort()).toEqual(["2026-10-03_0300_noapte_abc1234.tar.gpg", "2026-10-19_0300_noapte_abc1234.tar.gpg"]);
    expect(stare()).toBe("");
  });

  it("o copie stricată pe drum: nu e păstrată, iar serverul scrie rândul „esuata”", () => {
    const r = trage({ STRICA: "1" });
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/suma de control/);
    expect(readdirSync(copii).sort()).toEqual(["2026-10-03_0300_noapte_abc1234.tar.gpg", "2026-10-19_0300_noapte_abc1234.tar.gpg"]);
    expect(stare()).toMatch(/^[^;]+;esuata;0\n$/);
  });

  it("o copie întreagă: verificată, păstrată criptată, confirmată serverului — și abia apoi se curăță cele vechi", () => {
    const r = trage();
    expect(r.cod, r.err + r.out).toBe(0);
    expect(readFileSync(path.join(copii, NUME)).equals(Buffer.alloc(50_000, 9))).toBe(true);
    expect(readFileSync(path.join(copii, `${NUME}.confirmata`), "utf8")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const randuri = randuriDeStare(stare());
    expect(randuri[randuri.length - 1]).toMatchObject({ reusita: true, marimeOcteti: 50_000 });
    // semnul lasat pe server, langa copie
    expect(existsSync(path.join(radacina, "copii", "de-trimis", `${NUME}.trasa`))).toBe(true);
    // pastrarea: prima copie a lunii ramane, a doua din aceeasi luna (mai veche de 30 de zile) pleaca
    const ramase = readdirSync(copii).filter((f) => f.endsWith(".tar.gpg")).sort();
    expect(ramase).toContain("2026-10-03_0300_noapte_abc1234.tar.gpg");
    expect(ramase).toContain(NUME);
    if (azi >= "2026-11-19" && azi <= "2027-10-31") expect(ramase).not.toContain("2026-10-19_0300_noapte_abc1234.tar.gpg");
  });

  it("a doua oară, aceeași copie: nu se mai trage nimic și nu se mai scrie niciun rând", () => {
    const inainte = stare();
    const r = trage();
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/deja trasă și confirmată/);
    expect(stare()).toBe(inainte);
  });
});

descrie("S34, oprirea 3 — legătura cu serverul și rularea scripturilor lui de la birou", () => {
  const setari = path.join(LUCRU, "legatura-setari");
  const martori = path.join(LUCRU, "legatura-martori");
  const urme = path.join(LUCRU, "legatura-urme");
  const ruleaza = (...args: string[]) => bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(DE_LA_BIROU, "pe-server.sh"))}" ${args.join(" ")}`, { ROOFDATA_SETARI_DIR: px(setari), MARTOR_DIR: px(urme) });

  beforeAll(() => {
    for (const d of [setari, martori, urme]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(path.join(martori, "ssh"), '#!/usr/bin/env bash\nprintf \'%s\\n\' "$*" >> "$MARTOR_DIR/ssh.log"\n');
    bash(`chmod +x "${px(martori)}/ssh"`);
  });

  it("leaga-serverul scrie fișierul de legătură: doar cu cheia, fără parolă, cu amprenta din fișierul proiectului, verificată strict", () => {
    const r = bash(`bash "${px(path.join(DE_LA_BIROU, "leaga-serverul.sh"))}" server.exemplu.local`, { ROOFDATA_SETARI_DIR: px(setari) });
    expect(r.cod, r.err).toBe(0);
    const c = readFileSync(path.join(setari, "config_roofdata_app"), "utf8");
    expect(c).toMatch(/^Host roofdata-app roofdata-copii$/m);
    expect(c).toMatch(/^ {2}HostName server\.exemplu\.local$/m);
    for (const rand of ["IdentitiesOnly yes", "StrictHostKeyChecking yes", "PasswordAuthentication no", "KbdInteractiveAuthentication no", "BatchMode yes"]) expect(c, rand).toContain(`  ${rand}\n`);
    expect(c).toMatch(/UserKnownHostsFile ".*known_hosts_roofdata_app"/);
    expect(c).toMatch(/Host roofdata-app\n {2}IdentityFile ".*id_ed25519_roofdata_app"/);
    expect(c).toMatch(/Host roofdata-copii\n {2}IdentityFile ".*id_ed25519_roofdata_copii"/);
    // o adresa care nu arata a adresa e refuzata si nu strica fisierul
    expect(bash(`bash "${px(path.join(DE_LA_BIROU, "leaga-serverul.sh"))}" "server; rm -rf x"`, { ROOFDATA_SETARI_DIR: px(setari) }).cod).not.toBe(0);
    expect(readFileSync(path.join(setari, "config_roofdata_app"), "utf8")).toBe(c);
  });

  it("pe-server rulează doar scripturile din instalare/pe-server, cu argumente fără semne neașteptate", () => {
    expect(ruleaza("stare").cod).toBe(0);
    expect(ruleaza("pregateste-sistemul", "aplicatie.exemplu.local").cod).toBe(0);
    const jurnal = readFileSync(path.join(urme, "ssh.log"), "utf8").trim().split(/\r?\n/);
    expect(jurnal[0]).toMatch(/config_roofdata_app roofdata-app \/srv\/ofertare\/unelte\/pe-server\/stare\.sh$/);
    expect(jurnal[1]).toMatch(/\/srv\/ofertare\/unelte\/pe-server\/pregateste-sistemul\.sh aplicatie\.exemplu\.local$/);
    for (const refuzat of [["nu-exista"], ["../de-la-birou/comun"], ["comun"], ["da-copia", "care"], ["stare", "'; id'"], ["stare", "'$(id)'"], ["proba-b", "parola"], ["parola-admin-general"], []]) {
      expect(ruleaza(...refuzat).cod, refuzat.join(" ")).not.toBe(0);
    }
    expect(readFileSync(path.join(urme, "ssh.log"), "utf8").trim().split(/\r?\n/)).toHaveLength(2);
  });
});

descrie("S34, oprirea 3 — ce se poate vedea de la birou despre construirea pe Linux", () => {
  it("fișierele package-lock.json cuprind pachetele de platformă pentru Linux, deși au fost făcute pe Windows", () => {
    const server = readFileSync(path.join(SERVER, "package-lock.json"), "utf8");
    const web = readFileSync(path.join(DEPOZIT, "web", "package-lock.json"), "utf8");
    expect(server).toContain('"node_modules/@esbuild/linux-x64"');
    for (const pachet of ['@rolldown/binding-linux-x64-gnu"', '"node_modules/lightningcss-linux-x64-gnu"']) {
      expect(server, pachet).toContain(pachet);
      expect(web, pachet).toContain(pachet);
    }
    // versiunile fixate, aceleasi ca la birou
    expect(JSON.parse(readFileSync(path.join(SERVER, "package.json"), "utf8")).dependencies.puppeteer).toBe("25.16.0");
    expect(process.versions.node.split(".")[0]).toBe("24");
    expect(text(path.join(INSTALARE, "Dockerfile"))).toContain(`ARG NODE=${process.versions.node}\n`);
  });

  it("imaginea copiază doar foldere care există în depozit și care intră în arhiva unei versiuni", () => {
    const arhiva = bash(`set -euo pipefail; source "${px(path.join(DE_LA_BIROU, "comun.sh"))}"; printf '%s\\n' "\${CE_INTRA_IN_ARHIVA[@]}"`).out.trim().split(/\r?\n/);
    const copiate = [...text(path.join(INSTALARE, "Dockerfile")).matchAll(/^COPY (?!--from)(.+) \S+$/gm)].flatMap((m) => m[1].split(/\s+/));
    expect(copiate.length).toBeGreaterThanOrEqual(15);
    for (const sursa of copiate) {
      expect(existsSync(path.join(DEPOZIT, sursa)), `${sursa} nu există`).toBe(true);
      expect(arhiva.some((a) => sursa === a || sursa.startsWith(`${a}/`) || a.startsWith(`${sursa}/`)), `${sursa} nu intră în arhivă`).toBe(true);
    }
  });
});

// Copia si restaurarea, rulate de la un capat la altul cu `docker` inlocuit de un martor: baza e un fisier de proba,
// volumele sunt foldere. Se verifica pasii scripturilor (ordinea, refuzurile, ce ramane in urma), nu PostgreSQL.
descrie("S34, oprirea 3 — copia și restaurarea, de la un capăt la altul, cu docker înlocuit de un martor", () => {
  const radacina = path.join(LUCRU, "copie-srv");
  const martori = path.join(LUCRU, "copie-martori");
  const urme = path.join(LUCRU, "copie-urme");
  // A doua completare (pct. 44 a): scripturile care schimba starea serverului merg ca „operatii”, desprinse de
  // legatura, cu iesirea intr-un jurnal (dovedit in adm-s34f). Aici se incearca pasii scripturilor insisi, deci
  // ruleaza ca dintr-o operatie deja pornita (OFERTARE_OPERATIE): direct, cu iesirea si erorile lor aparte.
  const ruleaza = (script: string, args: string, mediu: Record<string, string> = {}) =>
    bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(PE_SERVER, script))}" ${args}`, { OFERTARE_RADACINA: px(radacina), MARTOR_DIR: px(urme), OFERTARE_OPERATIE: "in-test", ...mediu });
  const copiiDeNoapte = () => (existsSync(path.join(radacina, "copii", "noapte")) ? readdirSync(path.join(radacina, "copii", "noapte")).sort() : []);
  const stare = () => (existsSync(path.join(radacina, "stare", "loc1.stare")) ? readFileSync(path.join(radacina, "stare", "loc1.stare"), "utf8") : "");
  const VECHE = "2026-12-01_0300_noapte_abc1234";

  beforeAll(() => {
    for (const d of [radacina, martori, urme]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    writeFileSync(
      path.join(martori, "docker"),
      `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$MARTOR_DIR/docker.log"
toate="$*"
volum_dir() { printf '%s/volume/%s' "$MARTOR_DIR" "$1"; }
baza_fisier() { printf '%s/baze/%s' "$MARTOR_DIR" "$1"; }
# textul dintre doua repere ale comenzii primite
dupa() {
  local rest="\${toate#*$1}"
  printf '%s' "\${rest%%$2*}"
}
case "$1" in
  volume)
    case "$2" in
      inspect) [[ -d "$(volum_dir "$3")" ]] ;;
      create) mkdir -p "$(volum_dir "$3")" ;;
      rm) rm -rf "$(volum_dir "$3")" ;;
      ls) ls "$MARTOR_DIR/volume" | grep -F -- "\${toate##*name=}" || true ;;
    esac ;;
  run)
    perechi=()
    cmd=()
    shift
    while (($#)); do
      case "$1" in
        --rm | -i) shift ;;
        --network) shift 2 ;;
        -v) perechi+=("$2"); shift 2 ;;
        *) shift; cmd=("$@"); break ;;
      esac
    done
    # fiecare loc din container (/date, /din-date, …) devine folderul volumului sau
    inlocuit=()
    for a in "\${cmd[@]}"; do
      for p in "\${perechi[@]}"; do
        rest="\${p#*:}"
        loc="\${rest%%:*}"
        dir="$(volum_dir "\${p%%:*}")"
        a="\${a//$loc/$dir}"
      done
      inlocuit+=("$a")
    done
    if [[ "$toate" == *"cp -a"* && "\${MARTOR_PICA:-}" == "copiere" ]]; then
      echo jumatate > "$(volum_dir "\${perechi[1]%%:*}")/ramas-la-jumatate.txt"
      exit 1
    fi
    if [[ "$toate" == *"-delete"* && "\${MARTOR_PICA:-}" == "golire" ]]; then
      rm -f "$(volum_dir "\${perechi[0]%%:*}")/sablon.xlsm"
      exit 1
    fi
    "\${inlocuit[@]}"
    if [[ "$toate" == *"cp -a"* && "\${MARTOR_PICA:-}" == "copiere-stirba" ]]; then rm -f "$(volum_dir "\${perechi[1]%%:*}")/sablon.xlsm"; fi ;;
  compose)
    if [[ "$toate" == *" pg_dump "* ]]; then
      [[ "\${MARTOR_PICA:-}" != "pg_dump" ]] || exit 1
      cat "$MARTOR_DIR/baza.txt"
    elif [[ "$toate" == *" pg_restore "*"--list"* ]]; then cat > /dev/null
    elif [[ "$toate" == *" pg_restore "* ]]; then cat > "$MARTOR_DIR/restaurat.txt"
    elif [[ "$toate" == *"query_to_xml"* ]]; then cat "$MARTOR_DIR/randuri.txt"
    elif [[ "$toate" == *"FROM pg_tables"* ]]; then cat "$MARTOR_DIR/nr-tabele.txt"
    elif [[ "$toate" == *"datname LIKE"* ]]; then
      for f in "$MARTOR_DIR"/baze/*_deoparte_*; do
        if [[ -e "$f" ]]; then printf '%s;8 MB\\n' "$(basename "$f")"; fi
      done
    elif [[ "$toate" == *"FROM pg_database WHERE datname = "* ]]; then
      if [[ -e "$(baza_fisier "$(dupa "datname = '" "'")")" ]]; then echo 1; else echo 0; fi
    elif [[ "$toate" == *"ALTER DATABASE"* ]]; then
      [[ "\${MARTOR_PICA:-}" != "redenumire" ]] || exit 1
      mkdir -p "$MARTOR_DIR/baze"
      rm -f "$(baza_fisier "$(dupa 'ALTER DATABASE "' '"')")"
      touch "$(baza_fisier "$(dupa 'RENAME TO "' '"')")"
    elif [[ "$toate" == *"CREATE DATABASE"* ]]; then
      [[ "\${MARTOR_PICA:-}" != "creare" ]] || exit 1
      mkdir -p "$MARTOR_DIR/baze"
      touch "$(baza_fisier "$(dupa 'CREATE DATABASE "' '"')")"
    elif [[ "$toate" == *"DROP DATABASE"* ]]; then rm -f "$(baza_fisier "$(dupa 'DROP DATABASE "' '"')")"
    elif [[ "$toate" == *" stop aplicatie"* ]]; then rm -f "$MARTOR_DIR/aplicatia-merge"
    elif [[ "$toate" == *" start aplicatie"* ]]; then touch "$MARTOR_DIR/aplicatia-merge"
    elif [[ "$toate" == *" ps "* ]]; then
      if [[ -e "$MARTOR_DIR/aplicatia-merge" ]]; then echo abc123; fi
    fi ;;
esac
`,
    );
    // scripturile cer root si un zavor: aici, martori
    writeFileSync(path.join(martori, "id"), '#!/usr/bin/env bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n');
    writeFileSync(path.join(martori, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    bash(`chmod +x "${px(martori)}"/*`);
    // „serverul”: o versiune care merge, setarile (fara secrete), datele de proba
    mkdirSync(path.join(radacina, "curenta", "instalare"), { recursive: true });
    writeFileSync(path.join(radacina, "curenta", "instalare", "compose.yml"), text(path.join(INSTALARE, "compose.yml")));
    mkdirSync(path.join(radacina, "setari"), { recursive: true });
    writeFileSync(path.join(radacina, "setari", "server.env"), "BAZA_NUME=ofertare_proba\nBAZA_UTILIZATOR=ofertare\n");
    writeFileSync(path.join(radacina, "setari", "versiune.env"), "ETICHETA=abc1234\nDATA=2026-12-24T10:00:00+02:00\n");
    writeFileSync(path.join(urme, "baza.txt"), "continutul bazei de proba\n".repeat(200));
    writeFileSync(path.join(urme, "randuri.txt"), "Client;12\nOferta;340\nsession;3\n");
    writeFileSync(path.join(urme, "nr-tabele.txt"), "0\n");
    mkdirSync(path.join(urme, "volume", "ofertare_date", "oferte", "2026"), { recursive: true });
    writeFileSync(path.join(urme, "volume", "ofertare_date", "oferte", "2026", "Ofertă țiglă 01.pdf"), "pdf de proba\n");
    writeFileSync(path.join(urme, "volume", "ofertare_date", "sablon.xlsm"), Buffer.alloc(3000, 5));
    // o copie mai veche, buna, care nu are voie sa dispara la un esec
    mkdirSync(path.join(radacina, "copii", "noapte", VECHE), { recursive: true });
    writeFileSync(path.join(radacina, "copii", "noapte", VECHE, "baza.dump"), "veche\n");
  });

  it("o copie care eșuează: rândul „esuata”, nimic început nu rămâne, copia veche e neatinsă", () => {
    const r = ruleaza("copie.sh", "noapte", { MARTOR_PICA: "pg_dump" });
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/Copia NU s-a făcut/);
    expect(copiiDeNoapte()).toEqual([VECHE]);
    expect(stare()).toMatch(/^[^;]+;esuata;0\n$/);
    expect(existsSync(path.join(radacina, "copii", "de-trimis"))).toBe(false);
  });

  it("o copie reușită: baza, folderul de date, rândurile pe tabel, sumele, versiunea — verificată, apoi rândul „reusita”", () => {
    const r = ruleaza("copie.sh", "noapte");
    expect(r.cod, r.err + r.out).toBe(0);
    const copii = copiiDeNoapte();
    expect(copii).toHaveLength(2);
    const noua = copii[1];
    expect(noua).toMatch(/^\d{4}-\d{2}-\d{2}_\d{4}_noapte_abc1234$/);
    const folder = path.join(radacina, "copii", "noapte", noua);
    expect(readdirSync(folder).sort()).toEqual(["baza.dump", "continut.txt", "date-fisiere.sha256", "date.tar", "randuri.txt", "sume.sha256"]);
    expect(readFileSync(path.join(folder, "baza.dump"), "utf8")).toBe(readFileSync(path.join(urme, "baza.txt"), "utf8"));
    expect(readFileSync(path.join(folder, "randuri.txt"), "utf8")).toBe("Client;12\nOferta;340\nsession;3\n");
    const sume = readFileSync(path.join(folder, "date-fisiere.sha256"), "utf8").trim().split("\n");
    expect(sume.map((s) => s.slice(66)).sort()).toEqual(["./oferte/2026/Ofertă țiglă 01.pdf", "./sablon.xlsm"]);
    const continut = readFileSync(path.join(folder, "continut.txt"), "utf8");
    for (const rand of [`copie=${noua}`, "fel=noapte", "versiunea_softului=abc1234", "versiunea_softului_din=2026-12-24T10:00:00+02:00", "imaginea_bazei=postgres:17.11", "tabele=3", "fisiere_de_date=2"]) expect(continut, rand).toContain(`${rand}\n`);
    expect(bash(`cd "${px(folder)}" && sha256sum --quiet -c sume.sha256`).cod).toBe(0);
    // randul de stare: dupa cel esuat, unul reusit, cu marimea copiei
    const randuri = randuriDeStare(stare());
    expect(randuri).toHaveLength(2);
    expect(randuri[1].reusita).toBe(true);
    expect(randuri[1].marimeOcteti).toBeGreaterThan(8000);
    // fara cheia publica a copiilor nu pleaca nimic
    expect(r.out).toMatch(/Fără cheia publică a copiilor/);
    expect(existsSync(path.join(radacina, "copii", "de-trimis"))).toBe(false);
    // setarile nu apar in ce spune scriptul
    expect(r.out + r.err).not.toMatch(/ofertare_proba|BAZA_/);
  });

  it("cu cheia publică pusă: geamăna criptată a copiei celei noi e singura din de-trimis, iar da-copia o dă", () => {
    const cheie = path.join(LUCRU, "cheie-copii.pub");
    expect(existsSync(cheie), "cheia de probă e făcută de testul criptării, mai sus").toBe(true);
    writeFileSync(path.join(radacina, "setari", "cheie-copii.pub"), readFileSync(cheie));
    const r = ruleaza("copie.sh", "actualizare");
    expect(r.cod, r.err + r.out).toBe(0);
    const [nume] = readdirSync(path.join(radacina, "copii", "actualizare"));
    expect(readdirSync(path.join(radacina, "copii", "de-trimis")).sort()).toEqual([`${nume}.tar.gpg`, `${nume}.tar.gpg.sha256`]);
    const care = bash(`bash "${px(path.join(PE_SERVER, "da-copia.sh"))}"`, { OFERTARE_RADACINA: px(radacina), SSH_ORIGINAL_COMMAND: "care" });
    expect(care.out.split(";")[0]).toBe(`${nume}.tar.gpg`);
    // decriptata cu perechea privata (care sta doar la birou), geamana e chiar copia
    const inapoi = bash(`gpg --homedir "${px(path.join(LUCRU, "gpg-inel"))}" --batch --quiet --pinentry-mode loopback --passphrase '' --decrypt "${px(path.join(radacina, "copii", "de-trimis", `${nume}.tar.gpg`))}" | tar -xOf - "${nume}/baza.dump"; gpgconf --homedir "${px(path.join(LUCRU, "gpg-inel"))}" --kill gpg-agent || true`);
    expect(inapoi.out).toBe(readFileSync(path.join(urme, "baza.txt"), "utf8"));
  }, 120_000);

  it("restaurarea de probă a copiei: într-o bază și un volum de probă, verificate și șterse la sfârșit", () => {
    const copie = path.join(radacina, "copii", "noapte", copiiDeNoapte()[1]);
    rmSync(path.join(urme, "docker.log"), { force: true });
    const r = ruleaza("restaureaza.sh", `--de-proba "${px(copie)}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Restaurat și verificat: 3 tabele, 2 fișiere\./);
    expect(r.out).toMatch(/Restaurarea de probă a reușit/);
    const jurnal = readFileSync(path.join(urme, "docker.log"), "utf8");
    expect(jurnal).toMatch(/CREATE DATABASE "ofertare_proba_restaurare_test"/);
    expect(jurnal).toMatch(/DROP DATABASE "ofertare_proba_restaurare_test"/);
    expect(jurnal).toMatch(/pg_restore -U ofertare -d ofertare_proba_restaurare_test /);
    expect(readFileSync(path.join(urme, "restaurat.txt"), "utf8")).toBe(readFileSync(path.join(urme, "baza.txt"), "utf8"));
    // volumul de proba a fost sters; cel al aplicatiei e neatins
    expect(readdirSync(path.join(urme, "volume"))).toEqual(["ofertare_date"]);
    expect(jurnal).not.toMatch(/-d ofertare_proba (?!\S)|DROP DATABASE "ofertare_proba"/);
  });

  it("restaurarea de probă a unei copii stricate: refuzată la sume, fără nicio bază făcută", () => {
    const stricata = path.join(LUCRU, "copie-stricata", "2026-12-02_0300_noapte_abc1234");
    rmSync(path.dirname(stricata), { recursive: true, force: true });
    mkdirSync(stricata, { recursive: true });
    const buna = path.join(radacina, "copii", "noapte", copiiDeNoapte()[1]);
    for (const f of readdirSync(buna)) writeFileSync(path.join(stricata, f), readFileSync(path.join(buna, f)));
    writeFileSync(path.join(stricata, "baza.dump"), "alt continut\n");
    rmSync(path.join(urme, "docker.log"), { force: true });
    const r = ruleaza("restaureaza.sh", `--de-proba "${px(stricata)}"`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/copia e stricată/);
    expect(readFileSync(path.join(urme, "docker.log"), "utf8")).not.toMatch(/pg_restore/);
    expect(readdirSync(path.join(urme, "volume"))).toEqual(["ofertare_date"]);
  });

  it("restaurarea adevărată pe o bază cu tabele: refuzată, fără să atingă nimic", () => {
    const copie = path.join(radacina, "copii", "noapte", copiiDeNoapte()[1]);
    writeFileSync(path.join(urme, "nr-tabele.txt"), "47\n");
    rmSync(path.join(urme, "docker.log"), { force: true });
    rmSync(path.join(urme, "restaurat.txt"), { force: true });
    const r = ruleaza("restaureaza.sh", `"${px(copie)}"`);
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/baza are deja 47 de tabele/);
    expect(r.err).toMatch(/folderul de date are deja \d+ (de )?fișiere/);
    expect(readFileSync(path.join(urme, "docker.log"), "utf8")).not.toMatch(/pg_restore|tar -C/);
    expect(existsSync(path.join(urme, "restaurat.txt"))).toBe(false);
    expect(readdirSync(path.join(urme, "volume", "ofertare_date")).sort()).toEqual(["oferte", "sablon.xlsm"]);
  });

  // ---- restaureaza.sh --pune-deoparte (FISA-SERVER, cap. 10, pct. 34): ordinea, „totul sau nimic”, refuzul daca
  // numele ales exista deja. Tot cu martorul de Docker: volumele sunt foldere, bazele sunt fisiere.
  const DATE = ["oferte/2026/Ofertă țiglă 01.pdf", "sablon.xlsm"];
  const volume = () => readdirSync(path.join(urme, "volume")).sort();
  const baze = () => (existsSync(path.join(urme, "baze")) ? readdirSync(path.join(urme, "baze")).sort() : []);
  const fisiereDeDate = (volum = "ofertare_date") => {
    const folder = path.join(urme, "volume", volum);
    return toateFisierele(folder).map((f) => path.relative(folder, f).replace(/\\/g, "/")).sort();
  };
  const jurnalDocker = () => (existsSync(path.join(urme, "docker.log")) ? readFileSync(path.join(urme, "docker.log"), "utf8") : "");
  const aplicatiaMerge = () => existsSync(path.join(urme, "aplicatia-merge"));
  const copiiDeActualizare = () => readdirSync(path.join(radacina, "copii", "actualizare")).sort();
  // serverul „merge”: baza aplicatiei exista si are tabele, aplicatia e pornita; fara cheia copiilor (copii rapide)
  // Numele unei copii poarta minutul, iar o a doua copie in acelasi minut e refuzata („există deja”): testele
  // ruleaza in acelasi minut, deci fiecare porneste fara copiile dinaintea actualizarilor facute de testul dinainte.
  const pregatesteDeoparte = () => {
    rmSync(path.join(radacina, "copii", "actualizare"), { recursive: true, force: true });
    mkdirSync(path.join(radacina, "copii", "actualizare"), { recursive: true });
    rmSync(path.join(radacina, "setari", "cheie-copii.pub"), { force: true });
    mkdirSync(path.join(urme, "baze"), { recursive: true });
    writeFileSync(path.join(urme, "baze", "ofertare_proba"), "");
    writeFileSync(path.join(urme, "aplicatia-merge"), "");
    writeFileSync(path.join(urme, "nr-tabele.txt"), "47\n");
    rmSync(path.join(urme, "docker.log"), { force: true });
  };
  const nimicSchimbat = (r: Iesire) => {
    expect(r.cod, r.out).not.toBe(0);
    expect(r.err).toMatch(/serverul e cum era/i);
    expect(volume()).toEqual(["ofertare_date"]);
    expect(fisiereDeDate()).toEqual(DATE);
    expect(baze()).toEqual(["ofertare_proba"]);
    expect(aplicatiaMerge()).toBe(true);
    expect(jurnalDocker()).not.toMatch(/-delete/);
  };

  it("pune-deoparte: dacă baza sau volumul „deoparte” cu numele ales există deja, refuză înainte de orice", () => {
    pregatesteDeoparte();
    const inainte = copiiDeActualizare();
    // numele poarta minutul: sunt ocupate si minutul de acum, si cel care urmeaza
    const stampile = bash("date +%Y%m%d_%H%M; date -d '+1 minute' +%Y%m%d_%H%M").out.trim().split("\n");
    expect(stampile).toHaveLength(2);
    for (const s of stampile) writeFileSync(path.join(urme, "baze", `ofertare_proba_deoparte_${s}`), "");
    const cuBaza = ruleaza("restaureaza.sh", "--pune-deoparte");
    expect(cuBaza.cod).not.toBe(0);
    expect(cuBaza.err).toMatch(/baza ofertare_proba_deoparte_\d{8}_\d{4} există deja: nu o ating/);
    for (const s of stampile) rmSync(path.join(urme, "baze", `ofertare_proba_deoparte_${s}`));
    for (const s of stampile) mkdirSync(path.join(urme, "volume", `ofertare_date_deoparte_${s}`));
    const cuVolum = ruleaza("restaureaza.sh", "--pune-deoparte");
    expect(cuVolum.cod).not.toBe(0);
    expect(cuVolum.err).toMatch(/volumul ofertare_date_deoparte_\d{8}_\d{4} există deja: nu îl ating/);
    for (const s of stampile) rmSync(path.join(urme, "volume", `ofertare_date_deoparte_${s}`), { recursive: true });
    // nimic inceput: nicio copie facuta, aplicatia neoprita, nimic mutat
    expect(copiiDeActualizare()).toEqual(inainte);
    expect(jurnalDocker()).not.toMatch(/ pg_dump | stop aplicatie|cp -a|ALTER DATABASE|-delete/);
    expect(aplicatiaMerge()).toBe(true);
    expect(fisiereDeDate()).toEqual(DATE);
  }, 90_000);

  it("pune-deoparte, copierea fișierelor pică la mijloc: nimic schimbat — volumul început e șters, aplicația repornită", () => {
    pregatesteDeoparte();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte", { MARTOR_PICA: "copiere" });
    nimicSchimbat(r);
    expect(r.err).toMatch(/Pasul a picat la: copierea fișierelor/);
    expect(jurnalDocker()).not.toMatch(/ALTER DATABASE|CREATE DATABASE/);
    expect(jurnalDocker()).toMatch(/ start aplicatie/);
  }, 90_000);

  it("pune-deoparte, copia fișierelor iese știrbă: verificarea o prinde înainte de a atinge baza — nimic schimbat", () => {
    pregatesteDeoparte();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte", { MARTOR_PICA: "copiere-stirba" });
    nimicSchimbat(r);
    expect(r.err).toMatch(/Pasul a picat la: verificarea fișierelor copiate/);
    expect(jurnalDocker()).not.toMatch(/ALTER DATABASE|CREATE DATABASE/);
  }, 90_000);

  it("pune-deoparte, redenumirea bazei pică: nimic schimbat", () => {
    pregatesteDeoparte();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte", { MARTOR_PICA: "redenumire" });
    nimicSchimbat(r);
    expect(r.err).toMatch(/Pasul a picat la: redenumirea bazei/);
    expect(jurnalDocker()).not.toMatch(/CREATE DATABASE/);
    expect(jurnalDocker()).toMatch(/ start aplicatie/);
  }, 90_000);

  it("pune-deoparte, baza goală nu se poate face: baza își ia numele înapoi — nimic schimbat", () => {
    pregatesteDeoparte();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte", { MARTOR_PICA: "creare" });
    nimicSchimbat(r);
    expect(r.err).toMatch(/Pasul a picat la: facerea bazei goale/);
    expect(jurnalDocker()).toMatch(/ALTER DATABASE "ofertare_proba_deoparte_\d{8}_\d{4}" RENAME TO "ofertare_proba"/);
  }, 90_000);

  it("pune-deoparte, drumul bun: copia → oprirea aplicației → fișierele copiate și verificate → baza redenumită și cea goală → abia la sfârșit, golirea", () => {
    pregatesteDeoparte();
    const inainte = copiiDeActualizare();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte");
    expect(r.cod, r.err + r.out).toBe(0);
    const randuri = jurnalDocker().split("\n");
    const pas = (tipar: RegExp) => randuri.findIndex((l) => tipar.test(l));
    const ordine = [pas(/ pg_dump /), pas(/ stop aplicatie/), pas(/cp -a/), pas(/ofertare_date_deoparte_\S+:\/date:ro .*sha256sum/), pas(/ALTER DATABASE/), pas(/CREATE DATABASE "ofertare_proba"/), pas(/-delete/)];
    expect(ordine.every((n) => n >= 0), ordine.join(", ")).toBe(true);
    expect([...ordine].sort((a, b) => a - b)).toEqual(ordine);
    expect(randuri.filter((l) => /-delete/.test(l))).toHaveLength(1);
    // fisierele sunt intregi in volumul alaturat, folderul de date e gol; baza veche si-a schimbat numele, cea noua e goala
    const [volumDeoparte] = volume().filter((v) => v !== "ofertare_date");
    expect(volumDeoparte).toMatch(/^ofertare_date_deoparte_\d{8}_\d{4}$/);
    expect(fisiereDeDate(volumDeoparte)).toEqual(DATE);
    expect(fisiereDeDate()).toEqual([]);
    const [bazaNoua, bazaDeoparte] = baze();
    expect(bazaNoua).toBe("ofertare_proba");
    expect(bazaDeoparte).toMatch(/^ofertare_proba_deoparte_\d{8}_\d{4}$/);
    expect(baze()).toHaveLength(2);
    // aplicatia ramane oprita pana la restaurare; scriptul spune ce a pus deoparte si ce copie a facut la inceput
    expect(aplicatiaMerge()).toBe(false);
    const noi = copiiDeActualizare().filter((c) => !inainte.includes(c));
    expect(noi).toHaveLength(1);
    for (const nume of [noi[0], volumDeoparte, bazaDeoparte]) expect(r.out, nume).toContain(nume);
    // ce e pus deoparte se vede (stare.sh il arata), ca sa nu ramana uitat pe disc
    const puse = bash(`PATH="${px(martori)}:$PATH"; source "${px(path.join(PE_SERVER, "comun.sh"))}"; puse_deoparte`, { OFERTARE_RADACINA: px(radacina), MARTOR_DIR: px(urme) });
    expect(puse.cod, puse.err).toBe(0);
    expect(puse.out.trim().split("\n")).toEqual([`baza ${bazaDeoparte} (8 MB)`, `volumul ${volumDeoparte}`]);
  }, 90_000);

  it("după pune-deoparte, restaurarea copiei făcute la începutul pasului merge: baza și folderul de date sunt goale", () => {
    writeFileSync(path.join(urme, "nr-tabele.txt"), "0\n");
    const copie = path.join(radacina, "copii", "actualizare", copiiDeActualizare().at(-1) ?? "");
    const r = ruleaza("restaureaza.sh", `"${px(copie)}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Restaurat și verificat: 3 tabele, 2 fișiere\./);
    expect(fisiereDeDate()).toEqual(DATE);
  }, 90_000);

  it("pune-deoparte, golirea pică la mijloc: nu mai întoarce nimic — spune unde sunt fișierele întregi, baza și copia", () => {
    // ce a pus deoparte testul drumului bun primeste alt nume, ca rularea de acum sa nu dea peste el
    const VECHI = "20000101_0000";
    for (const v of volume().filter((x) => x !== "ofertare_date")) bash(`mv "${px(path.join(urme, "volume", v))}" "${px(path.join(urme, "volume", `ofertare_date_deoparte_${VECHI}`))}"`);
    for (const b of baze().filter((x) => x !== "ofertare_proba")) bash(`mv "${px(path.join(urme, "baze", b))}" "${px(path.join(urme, "baze", `ofertare_proba_deoparte_${VECHI}`))}"`);
    pregatesteDeoparte();
    const r = ruleaza("restaureaza.sh", "--pune-deoparte", { MARTOR_PICA: "golire" });
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/golirea folderului de date a picat/i);
    expect(r.err).not.toMatch(/serverul e cum era/i);
    const nou = volume().find((v) => v !== "ofertare_date" && !v.endsWith(VECHI)) ?? "";
    expect(nou).toMatch(/^ofertare_date_deoparte_\d{8}_\d{4}$/);
    expect(fisiereDeDate(nou)).toEqual(DATE);
    expect(r.err).toContain(nou);
    expect(r.err).toMatch(/ofertare_proba_deoparte_\d{8}_\d{4}/);
    // nimic intors: volumul facut ramane, baza ramane redenumita, aplicatia ramane oprita
    expect(jurnalDocker()).not.toMatch(/ start aplicatie|volume rm/);
    expect(randuriDeJurnal(jurnalDocker(), /ALTER DATABASE/)).toHaveLength(1);
    expect(aplicatiaMerge()).toBe(false);
  }, 90_000);
});

const randuriDeJurnal = (jurnal: string, tipar: RegExp) => jurnal.split("\n").filter((l) => tipar.test(l));

// Completarile probei si ale starii (FISA-SERVER, cap. 10, pct. 36): functiile scripturilor, incarcate cu „source”
// si rulate pe fisiere de proba - fara server.
descrie("S34, completarea opririi 3 — proba și starea serverului", () => {
  const lucru = path.join(LUCRU, "proba");
  const srv = path.join(lucru, "srv");
  const martori = path.join(lucru, "martori");
  const peServer = (script: string, comanda: string, mediu: Record<string, string> = {}) => bash(`source "${px(path.join(PE_SERVER, script))}"; ${comanda}`, { OFERTARE_RADACINA: px(srv), ...mediu });

  beforeAll(() => {
    rmSync(lucru, { recursive: true, force: true });
    for (const d of [srv, martori, path.join(lucru, "ssh")]) mkdirSync(d, { recursive: true });
    // curl, inlocuit de un martor: raspunsul aplicatiei si al adresei de control se dau prin fisiere
    writeFileSync(
      path.join(martori, "curl"),
      `#!/usr/bin/env bash
adresa="\${@: -1}"
printf '%s\\n' "$adresa" >> "$MARTOR_DIR/curl.log"
if [[ "$adresa" == *"/api/sanatate" ]]; then cod="$(cat "$MARTOR_DIR/server.cod")"; else cod="$(cat "$MARTOR_DIR/internet.cod")"; fi
tipar=""
while (($#)); do
  if [[ "$1" == "-w" ]]; then tipar="$2"; fi
  shift
done
tipar="\${tipar//%\\{http_code\\}/$cod}"
printf '%s' "\${tipar//%\\{time_total\\}/0.123}"
[[ "$cod" != "000" ]]
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
  });

  it("proba B: un rând de memorie — a serverului (total, disponibil) și a containerului aplicației (cât ocupă, limita lui)", () => {
    const meminfo = path.join(lucru, "meminfo");
    const cgroup = path.join(lucru, "cgroup");
    mkdirSync(cgroup, { recursive: true });
    writeFileSync(meminfo, "MemTotal:        8000000 kB\nMemFree:          100000 kB\nMemAvailable:    3000000 kB\nBuffers:           50000 kB\n");
    writeFileSync(path.join(cgroup, "memory.current"), "1500000000\n");
    writeFileSync(path.join(cgroup, "memory.max"), "3221225472\n");
    const r = peServer("proba-b.sh", `rand_de_memorie "${px(meminfo)}" "${px(cgroup)}"`);
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2};8000000;3000000;1500000000;3221225472\n$/);
    // fara folderul containerului (aplicatia oprita): memoria serverului se noteaza oricum
    const fara = peServer("proba-b.sh", `rand_de_memorie "${px(meminfo)}" "${px(path.join(lucru, "nu-exista"))}"`);
    expect(fara.cod, fara.err).toBe(0);
    expect(fara.out).toMatch(/;8000000;3000000;;\n$/);
  });

  it("proba B: rezumatul memoriei — cel mai mic „disponibil”, cât la sută a fost ocupată, vârful containerului față de limita lui", () => {
    const csv = path.join(lucru, "memorie.csv");
    writeFileSync(csv, ["a;8000000;5000000;1000000000;3221225472", "b;8000000;3000000;1610612736;3221225472", "c;8000000;4000000;1200000000;3221225472"].join("\n") + "\n");
    const r = peServer("proba-b.sh", `rezumat_memorie "${px(csv)}"`);
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/citiri: 3\n/);
    expect(r.out).toMatch(/memoria serverului: 7812 MB\n/);
    expect(r.out).toMatch(/cel mai mic „disponibil”: 2929 MB — memoria ocupată a ajuns la 62\.5 %\n/);
    expect(r.out).toMatch(/vârful containerului aplicației: 1536 MB din limita de 3072 MB \(50\.0 %\)\n/);
    // fara citiri ale containerului: se spune, nu se inventeaza
    writeFileSync(csv, "a;8000000;5000000;;\n");
    expect(peServer("proba-b.sh", `rezumat_memorie "${px(csv)}"`).out).toMatch(/memoria containerului aplicației: necitită/);
  });

  it("proba B: memoria se notează cât ține măsurătoarea, iar valorile rămân lângă cele brute", () => {
    const t = text(path.join(PE_SERVER, "proba-b.sh"));
    expect(t).toMatch(/urmareste_memoria "[^"]+" "[^"]+" "[^"]+" &/);
    expect(t).toMatch(/\/proc\/meminfo/);
    expect(t).toMatch(/memory\.current/);
    expect(t).toMatch(/memory\.max/);
    expect(t).toMatch(/\$PROBA\/\$ETICHETA_MASURATORII-memorie\.csv/);
    expect(t).toMatch(/rezumat_memorie/);
    // masuratoarea insasi ramane cea dinainte: parola doar prin mediul comenzii
    expect(t).toMatch(/compunere exec -T -e PROBA_PAROLA aplicatie node scripts\/proba\/masoara-b\.mjs/);
  });

  it("cele 48 de ore: la un răspuns rău, rândul spune dacă biroul avea internet — întrebând o adresă publică, cu nume", () => {
    const urme = path.join(lucru, "curl-urme");
    mkdirSync(urme, { recursive: true });
    const intreaba = (server: string, internet: string) => {
      writeFileSync(path.join(urme, "server.cod"), server);
      writeFileSync(path.join(urme, "internet.cod"), internet);
      rmSync(path.join(urme, "curl.log"), { force: true });
      const r = bash(`PATH="${px(martori)}:$PATH"; source "${px(path.join(DE_LA_BIROU, "urmareste-48h.sh"))}"; rand_de_urmarire app.exemplu.test`, { MARTOR_DIR: px(urme), ROOFDATA_SETARI_DIR: px(path.join(lucru, "ssh")) });
      return { ...r, intrebate: readFileSync(path.join(urme, "curl.log"), "utf8").trim().split("\n") };
    };
    const bun = intreaba("200", "204");
    expect(bun.out).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:]+[+-]\d{2}:\d{2};200;0\.123\n$/);
    expect(bun.intrebate).toEqual(["https://app.exemplu.test/api/sanatate"]);
    const cazut = intreaba("000", "204");
    expect(cazut.out).toMatch(/;000;0\.123;birou-cu-internet\n$/);
    expect(cazut.intrebate).toHaveLength(2);
    // adresa de control e un nume, nu un IP
    expect(cazut.intrebate[1]).toMatch(/^https:\/\/[a-z][a-z0-9.-]*\.[a-z]{2,}\//);
    expect(intreaba("502", "204").out).toMatch(/;502;0\.123;birou-cu-internet\n$/);
    expect(intreaba("000", "000").out).toMatch(/;000;0\.123;birou-fara-internet\n$/);
  });

  it("cele 48 de ore: rezumatul desparte căderile serverului de cele în care biroul n-avea internet", () => {
    const fisier = path.join(lucru, "urmarire.csv");
    writeFileSync(fisier, ["a;200;0.1", "b;000;20.0;birou-cu-internet", "c;000;20.0;birou-fara-internet", "d;000;20.0;birou-fara-internet", "e;200;0.2", "f;502;0.3;birou-cu-internet"].join("\n") + "\n");
    const r = bash(`source "${px(path.join(DE_LA_BIROU, "urmareste-48h.sh"))}"; rezumat_urmarire "${px(fisier)}"`, { ROOFDATA_SETARI_DIR: px(path.join(lucru, "ssh")) });
    expect(r.cod, r.err).toBe(0);
    expect(r.out).toMatch(/întrebări: 6/);
    expect(r.out).toMatch(/fără răspuns bun, cu internet la birou: 2/);
    expect(r.out).toMatch(/fără răspuns bun, fără internet la birou: 2/);
  });

  it("proba C: pornirea nu amestecă două rulări — valorile dinainte sunt puse deoparte sub alt nume; o măsurare care merge e refuzată", () => {
    const proba = path.join(srv, "proba");
    mkdirSync(proba, { recursive: true });
    writeFileSync(path.join(proba, "steal.csv"), "2026-12-20T10:00:00+02:00;0.100\n");
    writeFileSync(path.join(proba, "proba-c.inceput"), "1797000000\n");
    const r = peServer("proba-c.sh", "pune_deoparte_rularea_dinainte");
    expect(r.cod, r.err).toBe(0);
    const ramase = readdirSync(proba).sort();
    expect(ramase).toHaveLength(2);
    expect(ramase[0]).toMatch(/^proba-c-pana-la-\d{8}_\d{6}\.inceput$/);
    expect(ramase[1]).toMatch(/^steal-pana-la-\d{8}_\d{6}\.csv$/);
    expect(readFileSync(path.join(proba, ramase[1]), "utf8")).toBe("2026-12-20T10:00:00+02:00;0.100\n");
    expect(r.out).toContain(ramase[1]);
    // fara valori dinainte nu face si nu spune nimic
    const iar = peServer("proba-c.sh", "pune_deoparte_rularea_dinainte");
    expect(iar.cod).toBe(0);
    expect(iar.out).toBe("");
    expect(readdirSync(proba).sort()).toEqual(ramase);
    // pornirea: refuza cat merge o masurare, apoi pune deoparte valorile dinainte si abia apoi porneste
    const t = text(path.join(PE_SERVER, "proba-c.sh"));
    const porneste = t.slice(t.indexOf("\nporneste() {"), t.indexOf("\nopreste_masurarea() {"));
    expect(porneste).toMatch(/systemctl is-active --quiet "\$SERVICIU"[^\n]*opreste "/);
    expect(porneste.indexOf("pune_deoparte_rularea_dinainte")).toBeGreaterThan(porneste.indexOf("systemctl is-active"));
    expect(porneste.indexOf("systemctl enable --now")).toBeGreaterThan(porneste.indexOf("pune_deoparte_rularea_dinainte"));
    expect(porneste).not.toMatch(/rm -f "\$FISIER_INCEPUT"/);
  });

  it("repornirea cerută de sistem: pregateste-sistemul o spune la sfârșit, stare.sh o arată, iar repornirea are comanda ei", () => {
    const semn = path.join(lucru, "reboot-required");
    const cere = () => peServer("comun.sh", "if sistemul_cere_repornire; then echo da; else echo nu; fi", { OFERTARE_SEMN_REPORNIRE: px(semn) }).out.trim();
    expect(cere()).toBe("nu");
    writeFileSync(semn, "*** System restart required ***\n");
    expect(cere()).toBe("da");
    expect(text(path.join(PE_SERVER, "comun.sh"))).toMatch(/\/var\/run\/reboot-required/);
    const pregateste = text(path.join(PE_SERVER, "pregateste-sistemul.sh"));
    expect(pregateste.slice(pregateste.indexOf("\nce_am_pus() {"))).toMatch(/sistemul_cere_repornire/);
    expect(text(path.join(PE_SERVER, "stare.sh"))).toMatch(/sistemul_cere_repornire/);
    expect(text(path.join(PE_SERVER, "intretinere.sh"))).toMatch(/reporneste-serverul\)/);
  });

  it("stare.sh merge și pe un server gol, fără nicio versiune instalată — spune asta și arată restul (la S35 se rulează înaintea instalării)", () => {
    // uneltele de sistem care lipsesc din Git Bash, inlocuite de martori; docker nu are voie sa fie chemat
    const unelte = path.join(lucru, "unelte-de-sistem");
    mkdirSync(unelte, { recursive: true });
    writeFileSync(path.join(unelte, "id"), '#!/usr/bin/env bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n');
    writeFileSync(path.join(unelte, "uptime"), "#!/usr/bin/env bash\necho '2026-12-24 18:13:00'\n");
    writeFileSync(path.join(unelte, "free"), "#!/usr/bin/env bash\necho 'Mem: 7900 900 6000'\n");
    writeFileSync(path.join(unelte, "systemctl"), "#!/usr/bin/env bash\nexit 0\n");
    writeFileSync(path.join(unelte, "docker"), `#!/usr/bin/env bash\necho chemat >> "${px(path.join(lucru, "docker-chemat.txt"))}"\nexit 1\n`);
    bash(`chmod +x "${px(unelte)}"/*`);
    const gol = path.join(lucru, "srv-gol");
    mkdirSync(gol, { recursive: true });
    const semn = path.join(lucru, "reboot-required-stare");
    writeFileSync(semn, "*** System restart required ***\n");
    const r = bash(`PATH="${px(unelte)}:$PATH" bash "${px(path.join(PE_SERVER, "stare.sh"))}"`, { OFERTARE_RADACINA: px(gol), OFERTARE_SEMN_REPORNIRE: px(semn) });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Nicio versiune instalată încă/);
    expect(r.out).toMatch(/ATENȚIE: sistemul cere o repornire/);
    expect(r.out).toMatch(/Discul:/);
    expect(r.out).toMatch(/locul 1 \(server\): +nicio copie încă/);
    expect(existsSync(path.join(lucru, "docker-chemat.txt"))).toBe(false);
  });

  it("stare.sh arată ce e pus deoparte (baze și volume); ștergerea lor nu are script", () => {
    expect(text(path.join(PE_SERVER, "stare.sh"))).toMatch(/puse_deoparte/);
    for (const f of scripturi()) expect(text(f), relativ(f)).not.toMatch(/DROP DATABASE "[^"]*deoparte|volume rm "?\$[A-Za-z_]*deoparte[A-Za-z_]*"? *$/m);
  });

  it("README: restaurarea pe același server spune ce se întâmplă de fapt; proba se încheie cu „proba-c opreste”", () => {
    const r = text(path.join(INSTALARE, "README.md"));
    const restaurare = r.slice(r.indexOf("### …trebuie restaurată o copie pe același server"), r.indexOf("### …versiunea nouă e greșită"));
    expect(restaurare).not.toMatch(/Nu șterge nimic/);
    expect(restaurare.replace(/\s+/g, " ")).toMatch(/se golește abia după ce copia lui din volumul alăturat a fost verificată/);
    expect(restaurare.replace(/\s+/g, " ")).toMatch(/cea mai nouă din `copii\/actualizare`/);
    expect(restaurare.replace(/\s+/g, " ")).toMatch(/a rămas la jumătate[^.]*întâi încă o dată `pe-server\.sh restaureaza --pune-deoparte`/);
    const proba = r.slice(r.indexOf("9. **Proba**"), r.indexOf("O actualizare obișnuită"));
    expect(proba.indexOf("proba-c opreste")).toBeGreaterThan(proba.indexOf("proba-c rezumat"));
    expect(proba.replace(/\s+/g, " ")).toMatch(/nimic programat în afara copiei de noapte/);
  });
});

// Testele softului isi gasesc fisierele in imaginea de teste (FISA-SERVER, cap. 10, pct. 35). Dovada intreaga e
// rularea suitei dintr-un folder cu asezarea imaginii (scripts/proba/suita-din-arhiva.mjs); aici, lista copierilor.
descrie("S34, completarea opririi 3 — ce ajunge în imaginea de teste", () => {
  it("lista copierilor se scoate din Dockerfile: etapele până la țintă, în ordine, cu destinația scrisă întreagă", () => {
    const proba = ["FROM node AS temelie", "FROM temelie AS pachete", "WORKDIR /a/server", "COPY server/package.json ./", "FROM temelie AS aplicatie", "WORKDIR /a", "COPY --from=pachete /a/server/node_modules ./server/node_modules", "COPY server/src \\", "     ./server/src", "COPY VERSIUNE ./VERSIUNE", "WORKDIR /a/server", "FROM aplicatie AS teste", "COPY server/tests ./tests", "COPY x.ts y.ts ./", "COPY web/z.json ../web/"].join("\n");
    expect(copieriDinDockerfile(proba, "teste")).toEqual([
      { etapa: "aplicatie", din: "pachete", surse: ["/a/server/node_modules"], dest: "/a/server/node_modules", inFolder: false },
      { etapa: "aplicatie", din: null, surse: ["server/src"], dest: "/a/server/src", inFolder: false },
      { etapa: "aplicatie", din: null, surse: ["VERSIUNE"], dest: "/a/VERSIUNE", inFolder: false },
      { etapa: "teste", din: null, surse: ["server/tests"], dest: "/a/server/tests", inFolder: false },
      { etapa: "teste", din: null, surse: ["x.ts", "y.ts"], dest: "/a/server", inFolder: true },
      { etapa: "teste", din: null, surse: ["web/z.json"], dest: "/a/web", inFolder: true },
    ]);
    expect(() => copieriDinDockerfile(proba, "lipsa")).toThrow(/nu are ținta/);
  });

  it("ținta de teste primește cazurile împărțite cu testul de ecran; imaginea de producție rămâne fără teste și fără sursele interfeței", () => {
    const dockerfile = text(path.join(INSTALARE, "Dockerfile"));
    const cazuri = "web/src/pages/oferta/s33-alta-culoare.cazuri.json";
    expect(existsSync(path.join(DEPOZIT, cazuri))).toBe(true);
    const laTeste = copieriDinDockerfile(dockerfile, "teste");
    expect(laTeste.some((c) => c.etapa === "teste" && c.surse.includes(cazuri) && c.dest === "/aplicatie/web/src/pages/oferta" && c.inFolder)).toBe(true);
    const laProductie = copieriDinDockerfile(dockerfile, "aplicatie").filter((c) => c.din === null);
    expect(laProductie.flatMap((c) => c.surse).filter((s) => s.startsWith("web/") || s.startsWith("server/tests"))).toEqual([]);
  });

  it("mediul testelor de pe server e cel dat de compunere: fusul, baza de test și un secret trecător — nimic din .env", () => {
    expect(Object.keys(mediulServiciului(text(path.join(INSTALARE, "compose.yml")), "teste")).sort()).toEqual(["DATABASE_URL_TEST", "SESSION_SECRET", "TZ"]);
  });
});

// Pe calculatorul din birou nu exista Docker si nici un cititor de YAML: compunerea e citita aici cu un cititor mic,
// facut pentru felul in care e scris fisierul (chei, liste simple, valori pe un rand) - prinde o cheie pusa la alt
// nivel sau un rand stricat. Ca fisierul e primit de Docker se dovedeste pe server.
descrie("S34, oprirea 3 — compunerea, citită ca structură", () => {
  type Nod = string | Nod[] | { [cheie: string]: Nod };
  const citeste = (sursa: string): Record<string, Nod> => {
    const randuri = sursa.split("\n").filter((r) => r.trim() !== "" && !r.trim().startsWith("#"));
    const radacina: Record<string, Nod> = {};
    const stiva: { adancime: number; nod: Record<string, Nod> | Nod[] }[] = [{ adancime: -1, nod: radacina }];
    randuri.forEach((rand, k) => {
      if (rand.includes("\t")) throw new Error(`tab în rândul: ${rand}`);
      const adancime = rand.length - rand.trimStart().length;
      if (adancime % 2 !== 0) throw new Error(`aliniere impară în rândul: ${rand}`);
      const continut = rand.trim();
      while (stiva[stiva.length - 1].adancime >= adancime) stiva.pop();
      const parinte = stiva[stiva.length - 1].nod;
      if (continut.startsWith("- ")) {
        if (!Array.isArray(parinte)) throw new Error(`element de listă în afara unei liste: ${rand}`);
        parinte.push(continut.slice(2));
        return;
      }
      const m = /^([A-Za-z0-9_.-]+):(?: (.*))?$/.exec(continut);
      if (!m || Array.isArray(parinte)) throw new Error(`rând neînțeles: ${rand}`);
      if (m[1] in parinte) throw new Error(`cheie repetată: ${m[1]}`);
      const valoare = (m[2] ?? "").replace(/^&\S+\s*/, "");
      if (valoare !== "") {
        parinte[m[1]] = valoare;
        return;
      }
      const urmator = randuri[k + 1] ?? "";
      const copil: Record<string, Nod> | Nod[] = urmator.trim().startsWith("- ") && urmator.length - urmator.trimStart().length > adancime ? [] : {};
      parinte[m[1]] = copil;
      stiva.push({ adancime, nod: copil });
    });
    return radacina;
  };
  const CHEI_DE_SERVICIU = ["image", "build", "init", "restart", "command", "depends_on", "environment", "volumes", "ports", "healthcheck", "shm_size", "mem_limit", "stop_grace_period", "logging", "profiles"];

  it("serviciile, volumele și cheile lor stau la nivelul la care le așteaptă Docker", () => {
    const c = citeste(text(path.join(INSTALARE, "compose.yml")));
    expect(Object.keys(c)).toEqual(["name", "x-jurnale", "services", "volumes"]);
    expect(c.name).toBe("ofertare");
    expect(c["x-jurnale"]).toEqual({ driver: "json-file", options: { "max-size": '"10m"', "max-file": '"5"' } });
    const servicii = c.services as Record<string, Record<string, Nod>>;
    expect(Object.keys(servicii)).toEqual(["baza", "aplicatie", "proxy", "teste", "date-de-proba"]);
    for (const [nume, s] of Object.entries(servicii)) {
      for (const cheie of Object.keys(s)) expect(CHEI_DE_SERVICIU, `${nume}.${cheie}`).toContain(cheie);
      expect(s.logging, nume).toBe("*jurnale");
      expect(typeof s.image, nume).toBe("string");
    }
    expect(Object.keys(c.volumes as object)).toEqual(["baza", "date", "certificate", "proxy-setari"]);
    // fiecare volum cu nume folosit de un serviciu e declarat jos
    for (const s of Object.values(servicii)) {
      for (const v of (s.volumes as string[] | undefined) ?? []) {
        const sursa = v.split(":")[0];
        if (/^[a-z][a-z-]*$/.test(sursa)) expect(Object.keys(c.volumes as object), v).toContain(sursa);
      }
    }
    expect(servicii.aplicatie.depends_on).toEqual({ baza: { condition: "service_healthy" } });
    expect(servicii.proxy.depends_on).toEqual(["aplicatie"]);
    expect(servicii.proxy.ports).toEqual(['"80:80"', '"443:443"']);
    expect(Object.keys(servicii.aplicatie.healthcheck as object)).toEqual(["test", "interval", "timeout", "retries", "start_period"]);
    expect(Object.keys(servicii.aplicatie.build as object)).toEqual(["context", "dockerfile", "target"]);
    // fiecare ${NUME} din compunere e fie in fisierul de setari, fie pus de scripturi
    const cerute = new Set([...text(path.join(INSTALARE, "compose.yml")).matchAll(/(?<!\$)\$\{([A-Z_]+)/g)].map((m) => m[1]));
    const dinSetari = text(path.join(INSTALARE, "server.env.exemplu")).split("\n").filter((r) => /^[A-Z_]+=/.test(r)).map((r) => r.split("=")[0]);
    expect([...cerute].filter((n) => !dinSetari.includes(n)).sort()).toEqual(["ETICHETA", "RADACINA_SERVER", "SECRET_DE_TEST"]);
  });
});
