// Suita de teste si etaloanele, rulate la birou dintr-un folder cu ASEZAREA IMAGINII DE TESTE (docs/FISA-SERVER.md,
// cap. 10, pct. 35). E dovada, inainte de server, ca testele isi gasesc fisierele in imagine: pe server ajunge doar
// ce copiaza `instalare/Dockerfile`, nu tot depozitul.
//
//   node scripts/proba/suita-din-arhiva.mjs [commit] [--rezumat <fisier.json>] [--doar-asezarea] [--pastreaza]
//
// Ce face:
//   1. arhiva commitului, facuta ca in `instalare/de-la-birou/trimite-versiunea.sh` (aceeasi lista, acelasi sfarsit
//      de rand), despachetata in folderul de lucru `server/din-arhiva/` (neurmarit de git);
//   2. din ea ramane doar ce copiaza Dockerfile in tinta `teste` - lista se scoate din Dockerfile, nu e scrisa aici;
//   3. ce in imagine e produsul unei construiri: `dist` (compilat aici, in folderul de lucru), `web/dist` (construit
//      din folderul `web/` al depozitului, dupa ce s-a verificat ca e cel din commit), pachetele si Chrome (cele de
//      la birou - pachetele sunt gasite din folderul parinte, fara nicio instalare);
//   4. mediul: doar variabilele pe care le da compunerea serviciului `teste` (fisierul `.env` nu exista in imagine),
//      iar `git` e scos din cale (in imagine nu exista);
//   5. suita si etaloanele, pe baza de test, cu folderul de date al rularii in folderul de lucru;
//   6. rezumatul: cate au rulat, cate s-au sarit (cu numele lor), ce a picat; folderul de lucru e sters la sfarsit.
// Nu instaleaza nimic si nu scrie in afara folderului de lucru (in afara de fisierul de rezumat cerut).
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DEPOZIT = path.resolve(SERVER, "..");
// Folderul de lucru: in server/ (pachetele instalate la birou se gasesc din folderul parinte), neurmarit de git, si
// fara „test” in cale - un test cere ca un folder de date oarecare sa nu aiba „test” in nume.
const LUCRU = path.join(SERVER, "din-arhiva");
const TINTA = "teste";

// ---------------------------------------------------------------------------------------------- Dockerfile
// Copierile (COPY) pe care le face Dockerfile pana la tinta data, in ordine, cu destinatia scrisa intreaga.
// `din` e etapa din care se copiaza (--from) sau null cand sursa e folderul versiunii.
export function copieriDinDockerfile(text, tinta) {
  const randuri = text
    .replace(/\\\r?\n/g, " ")
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r && !r.startsWith("#"));
  const etape = [];
  for (const rand of randuri) {
    const de = /^FROM\s+(\S+)(?:\s+AS\s+(\S+))?/i.exec(rand);
    if (de) {
      etape.push({ nume: de[2] ?? String(etape.length), baza: de[1], instructiuni: [] });
      continue;
    }
    if (etape.length > 0) etape[etape.length - 1].instructiuni.push(rand);
  }
  const lant = [];
  for (let e = etape.find((x) => x.nume === tinta); e; e = etape.find((x) => x.nume === e.baza)) lant.unshift(e);
  if (lant.length === 0) throw new Error(`Dockerfile nu are ținta „${tinta}”`);
  const copieri = [];
  let folder = "/";
  for (const etapa of lant) {
    for (const rand of etapa.instructiuni) {
      const [cuvant, ...rest] = rand.split(/\s+/);
      if (cuvant.toUpperCase() === "WORKDIR") folder = path.posix.resolve(folder, rest[0]);
      if (cuvant.toUpperCase() !== "COPY") continue;
      const optiuni = rest.filter((a) => a.startsWith("--"));
      const argumente = rest.filter((a) => !a.startsWith("--"));
      const dest = argumente[argumente.length - 1];
      const surse = argumente.slice(0, -1);
      const din = optiuni.find((o) => o.startsWith("--from="))?.slice("--from=".length) ?? null;
      copieri.push({ etapa: etapa.nume, din, surse, dest: path.posix.resolve(folder, dest), inFolder: surse.length > 1 || /(^|\/)\.?$/.test(dest) });
    }
  }
  return copieri;
}

// numele variabilelor de mediu pe care compunerea le da unui serviciu (cu valoarea scrisa acolo)
export function mediulServiciului(compunere, serviciu) {
  const randuri = compunere.split(/\r?\n/);
  const start = randuri.findIndex((r) => r === `  ${serviciu}:`);
  if (start < 0) throw new Error(`compunerea nu are serviciul „${serviciu}”`);
  const mediu = {};
  let inMediu = false;
  for (const rand of randuri.slice(start + 1)) {
    if (/^ {0,2}\S/.test(rand)) break;
    if (/^ {4}\S/.test(rand)) inMediu = rand.trim() === "environment:";
    else if (inMediu) {
      const m = /^ {6}([A-Z_]+):\s*(.*)$/.exec(rand);
      if (m) mediu[m[1]] = m[2];
    }
  }
  return mediu;
}

// ---------------------------------------------------------------------------------------------- uneltele
function gasesteBash() {
  if (process.platform !== "win32") return "/bin/bash";
  const candidati = [];
  try {
    candidati.push(path.resolve(execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(), "../../../bin/bash.exe"));
  } catch {
    // fara git in cale: raman locurile obisnuite
  }
  for (const radacina of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]) if (radacina) candidati.push(path.join(radacina, "Git", "bin", "bash.exe"));
  const gasit = candidati.find((c) => fs.existsSync(c));
  if (!gasit) throw new Error("bash-ul venit cu Git lipsește: arhiva nu poate fi făcută ca în trimite-versiunea");
  return gasit;
}
const px = (cale) => (process.platform === "win32" ? cale.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_m, l) => `/${l.toLowerCase()}`) : cale);
const git = (...argumente) => execFileSync("git", argumente, { cwd: DEPOZIT, encoding: "utf8" }).trim();
const spune = (text) => console.log(text);

function opreste(text) {
  console.error(`Oprit: ${text}`);
  process.exit(1);
}

// tiparele din .dockerignore de felul „**/nume”: ce nu intra in imagine oriunde ar fi
function tipareIgnorate(text) {
  return text
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.startsWith("**/"))
    .map((r) => new RegExp(`^${r.slice(3).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`));
}

function copiaza(sursa, dest, ignorate) {
  if (ignorate.some((t) => t.test(path.basename(sursa)))) return;
  const s = fs.statSync(sursa);
  if (s.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const nume of fs.readdirSync(sursa)) copiaza(path.join(sursa, nume), path.join(dest, nume), ignorate);
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(sursa, dest);
  }
}

function stergeFolderulDeLucru() {
  if (path.relative(SERVER, LUCRU) !== "din-arhiva") throw new Error("folderul de lucru nu e cel așteptat: nu șterg nimic");
  fs.rmSync(LUCRU, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}

// ---------------------------------------------------------------------------------------------- rezultatele
function citesteRezultatul(fisier, radacina) {
  if (!fs.existsSync(fisier)) return null;
  const r = JSON.parse(fs.readFileSync(fisier, "utf8"));
  const teste = [];
  const fisiereCazute = [];
  for (const f of r.testResults ?? []) {
    const nume = path.relative(radacina, f.name).replace(/\\/g, "/");
    if (f.status === "failed" && (f.assertionResults ?? []).length === 0) fisiereCazute.push({ fisier: nume, mesaj: String(f.message ?? "").split("\n").slice(0, 6).join("\n") });
    for (const t of f.assertionResults ?? []) teste.push({ fisier: nume, nume: t.fullName, stare: t.status, mesaj: (t.failureMessages ?? []).join("\n").split("\n").slice(0, 8).join("\n") });
  }
  const cate = (stare) => teste.filter((t) => t.stare === stare).length;
  return {
    fisiere: (r.testResults ?? []).length,
    teste: teste.length,
    trecute: cate("passed"),
    cazute: cate("failed"),
    sarite: teste.length - cate("passed") - cate("failed"),
    testeCazute: teste.filter((t) => t.stare === "failed"),
    testeSarite: teste.filter((t) => t.stare !== "passed" && t.stare !== "failed").map(({ fisier, nume }) => ({ fisier, nume })),
    fisiereCazute,
  };
}

// ---------------------------------------------------------------------------------------------- rularea
function principal(argumente) {
  const optiuni = { commit: "HEAD", rezumat: null, doarAsezarea: false, pastreaza: false };
  for (let i = 0; i < argumente.length; i++) {
    if (argumente[i] === "--rezumat") optiuni.rezumat = path.resolve(argumente[++i]);
    else if (argumente[i] === "--doar-asezarea") optiuni.doarAsezarea = true;
    else if (argumente[i] === "--pastreaza") optiuni.pastreaza = true;
    else optiuni.commit = argumente[i];
  }
  const commit = git("rev-parse", "--verify", `${optiuni.commit}^{commit}`);
  const scurt = git("rev-parse", "--short", commit);
  const fataDeLucru = optiuni.rezumat ? path.relative(LUCRU, optiuni.rezumat) : "";
  if (optiuni.rezumat && !fataDeLucru.startsWith("..") && !path.isAbsolute(fataDeLucru)) opreste("fișierul de rezumat nu poate sta în folderul de lucru, care se șterge.");

  // ce in imagine vine dintr-o construire se ia de la birou: trebuie sa fie chiar cel din commit
  const diferite = git("status", "--porcelain", "--", "web", "server/prisma", "server/package.json", "server/package-lock.json");
  const fataDeCommit = git("diff", "--name-only", commit, "--", "web", "server/prisma", "server/package.json", "server/package-lock.json");
  if (diferite || fataDeCommit) opreste(`folderul web/, schema bazei sau pachetele de la birou nu sunt cele din commitul ${scurt}: interfața construită și pachetele n-ar fi ale lui.`);

  const bash = gasesteBash();
  stergeFolderulDeLucru();
  const arhiva = path.join(LUCRU, "arhiva");
  const imagine = path.join(LUCRU, "imagine");
  fs.mkdirSync(arhiva, { recursive: true });

  spune(`1. Arhiva commitului ${scurt}, ca în trimite-versiunea`);
  execFileSync(bash, ["-c", 'set -euo pipefail; source "$1/instalare/de-la-birou/comun.sh"; cd "$1"; git -c core.autocrlf=false archive --format=tar "$2" -- "${CE_INTRA_IN_ARHIVA[@]}" | tar -x -C "$3"', "_", px(DEPOZIT), commit, px(arhiva)], { stdio: ["ignore", "inherit", "inherit"] });

  spune(`2. Așezarea imaginii, din Dockerfile (ținta „${TINTA}”)`);
  const copieri = copieriDinDockerfile(fs.readFileSync(path.join(arhiva, "instalare", "Dockerfile"), "utf8"), TINTA);
  const ignorate = tipareIgnorate(fs.readFileSync(path.join(arhiva, "instalare", "Dockerfile.dockerignore"), "utf8"));
  const inImagine = (cale) => path.join(imagine, ...cale.split("/").filter(Boolean));
  const construite = [];
  for (const c of copieri) {
    if (c.din) {
      construite.push(`${c.din}: ${c.surse.join(" ")} → ${c.dest}`);
      continue;
    }
    for (const sursa of c.surse) {
      const dinArhiva = path.join(arhiva, ...sursa.split("/"));
      if (!fs.existsSync(dinArhiva)) opreste(`Dockerfile copiază „${sursa}”, care nu e în arhiva commitului.`);
      const eFolder = fs.statSync(dinArhiva).isDirectory();
      copiaza(dinArhiva, eFolder || !c.inFolder ? inImagine(c.dest) : path.join(inImagine(c.dest), path.posix.basename(sursa)), ignorate);
    }
  }
  const serverDinImagine = inImagine("/aplicatie/server");

  spune("3. Ce în imagine e produsul unei construiri");
  for (const c of copieri.filter((x) => x.din)) {
    const sursa = c.surse.join(" ");
    if (sursa.endsWith("/node_modules")) spune("   pachetele: cele instalate la birou, găsite din folderul părinte (nimic instalat)");
    else if (sursa.endsWith("/chrome")) spune("   Chrome: cel adus de puppeteer la birou");
    else if (sursa.endsWith("/web/dist")) {
      spune("   interfața: construită din web/ (același cu cel din commit)");
      const r = spawnSync(process.execPath, [path.join(DEPOZIT, "web", "node_modules", "vite", "bin", "vite.js"), "build", "--outDir", inImagine(c.dest), "--emptyOutDir", "--logLevel", "error"], { cwd: path.join(DEPOZIT, "web"), stdio: "inherit" });
      if (r.status !== 0) opreste("interfața nu s-a construit.");
    } else opreste(`Dockerfile copiază din etapa „${c.din}” ceva ce scriptul nu știe să pună la birou: ${sursa}`);
  }
  spune("   dist: compilat în folderul de lucru (npm run build din imagine)");
  const tsc = spawnSync(process.execPath, [path.join(SERVER, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.build.json"], { cwd: serverDinImagine, stdio: "inherit" });
  if (tsc.status !== 0) opreste("serverul nu s-a compilat în folderul de lucru.");

  const rezumat = {
    commit,
    commitScurt: scurt,
    tinta: TINTA,
    copieri: copieri.map((c) => `${c.din ? `[din ${c.din}] ` : ""}${c.surse.join(" ")} → ${c.dest}`),
    construite,
    fisiereInImagine: fs.readdirSync(imagine, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length,
  };

  if (!optiuni.doarAsezarea) {
    // mediul: doar ce da compunerea serviciului de teste; valorile sunt cele de la birou (baza de test) sau trecatoare
    const numeDinCompunere = Object.keys(mediulServiciului(fs.readFileSync(path.join(arhiva, "instalare", "compose.yml"), "utf8"), TINTA));
    const envBirou = Object.fromEntries(
      fs
        .readFileSync(path.join(SERVER, ".env"), "utf8")
        .split(/\r?\n/)
        .map((r) => /^([A-Z_]+)=(.*)$/.exec(r.trim()))
        .filter(Boolean)
        .map((m) => [m[1], m[2].replace(/^"(.*)"$/, "$1")]),
    );
    const mediu = { ...process.env };
    for (const nume of Object.keys(envBirou)) delete mediu[nume];
    const valori = { TZ: "Europe/Bucharest", DATABASE_URL_TEST: envBirou.DATABASE_URL_TEST, SESSION_SECRET: randomBytes(32).toString("hex") };
    for (const nume of numeDinCompunere) {
      if (!(nume in valori) || !valori[nume]) opreste(`compunerea dă testelor variabila ${nume}, pe care scriptul nu știe de unde s-o ia.`);
      mediu[nume] = valori[nume];
    }
    // in imagine nu exista git
    const cheieCale = Object.keys(mediu).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
    mediu[cheieCale] = mediu[cheieCale]
      .split(path.delimiter)
      .filter((d) => d && !fs.existsSync(path.join(d, process.platform === "win32" ? "git.exe" : "git")))
      .join(path.delimiter);
    rezumat.mediu = numeDinCompunere;

    const vitest = path.join(SERVER, "node_modules", "vitest", "vitest.mjs");
    const ruleaza = (nume, argumente) => {
      const iesire = path.join(LUCRU, `rezultat-${nume}.json`);
      const r = spawnSync(process.execPath, [vitest, "run", ...argumente, "--reporter=default", "--reporter=json", `--outputFile.json=${iesire}`], { cwd: serverDinImagine, env: mediu, stdio: "inherit" });
      return { cod: r.status, ...(citesteRezultatul(iesire, serverDinImagine) ?? { faraRezultat: true }) };
    };
    spune("4. Suita de teste, din folderul cu așezarea imaginii");
    rezumat.suita = ruleaza("suita", []);
    spune("5. Etaloanele");
    rezumat.etalon = ruleaza("etalon", ["--config", "vitest.etalon.config.ts"]);
  }

  if (optiuni.rezumat) fs.writeFileSync(optiuni.rezumat, `${JSON.stringify(rezumat, null, 2)}\n`);
  if (!optiuni.pastreaza) stergeFolderulDeLucru();

  spune("");
  spune(`Commitul ${scurt}; ${rezumat.fisiereInImagine} fișiere în așezarea imaginii.`);
  for (const [nume, r] of [["suita", rezumat.suita], ["etaloanele", rezumat.etalon]]) {
    if (!r) continue;
    if (r.faraRezultat) spune(`${nume}: fără rezultat (rularea n-a ajuns la teste)`);
    else spune(`${nume}: ${r.fisiere} fișiere, ${r.teste} teste — ${r.trecute} trecute, ${r.cazute} căzute, ${r.sarite} sărite${r.fisiereCazute.length ? `; ${r.fisiereCazute.length} fișiere care nu s-au încărcat` : ""}`);
  }
  const rosu = [rezumat.suita, rezumat.etalon].some((r) => r && (r.faraRezultat || r.cazute > 0 || r.fisiereCazute.length > 0 || r.cod !== 0));
  process.exitCode = rosu ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal(process.argv.slice(2));
