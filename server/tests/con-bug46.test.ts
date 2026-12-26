// BUG-46 (docs/CERERI-BUG-S25.md v2.35; docs/FISA-SERVER.md, cap. 10, pct. 59.2): PAROLA UNUI ADMIN GENERAL, resetata de
// Ionut. Contul Admin general nu se modifica din ecran; daca parola se pierde, singura cale e scriptul acesta, pornit
// de pe calculatorul din birou (parola-admin-general.cmd), care lucreaza pe server prin legatura cu cheia.
//   - resetarea insasi, prin aplicatie: parola veche e refuzata, cea noua primita, blocajul ridicat, sesiunile inchise;
//   - refuzurile: alt rol, cont necunoscut, cont inactiv, parola scurta;
//   - drumul intreg, birou -> ssh -> docker -> comanda, cu `ssh` si `docker` inlocuite de martori, pe schema de test:
//     parola nu apare in nicio iesire, in nicio linie de comanda, in niciun fisier si in niciun jurnal.
// Doar pe date de proba: baza e cea de test.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { creeazaApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { LUNGIME_MINIMA_PAROLA, verificaParola } from "../src/modules/accounts/auth.js";
import { reseteazaParolaAdminGeneral } from "../src/modules/accounts/resetareParola.js";
import { PAROLA_TEST, creeazaUtilizatorTest } from "./helpers.js";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEPOZIT = path.resolve(SERVER, "..");
const PE_SERVER = path.join(DEPOZIT, "instalare", "pe-server");
const DE_LA_BIROU = path.join(DEPOZIT, "instalare", "de-la-birou");
const LUCRU = path.join(SERVER, "data-test", "bug46");
const EMAIL = "admin-bug46@exemplu.local";
const AGENT = "agent-bug46@exemplu.local";
// semne care ar fi stricate de o linie de comanda sau de o citire neatenta: spatii la capete, ghilimele, $, \, %
const PAROLA_NOUA = ` Pa\\rola "noua" $HOME %PATH% 'x' `;

const app = creeazaApp();
const intra = (parola: string, email = EMAIL) => request(app).post("/api/auth/login").send({ email, parola });
const text = (f: string) => readFileSync(f, "utf8");

async function stareaContului(email = EMAIL) {
  const u = await prisma.utilizator.findUniqueOrThrow({ where: { email } });
  return { id: u.id, hash: u.parolaHash, trebuie: u.parolaTrebuieSchimbata, incercari: u.incercariEsuate, blocat: u.blocatPanaLa };
}
const jurnalulContului = async (id: string) => prisma.jurnalIntrare.findMany({ where: { entitate: "Utilizator", entitateId: id } });

async function curata() {
  const conturi = await prisma.utilizator.findMany({ where: { email: { in: [EMAIL, AGENT] } }, select: { id: true } });
  const id = { in: conturi.map((c) => c.id) };
  await prisma.jurnalAutentificare.deleteMany({ where: { OR: [{ utilizatorId: id }, { emailIncercat: { in: [EMAIL, AGENT] } }] } });
  await prisma.jurnalIntrare.deleteMany({ where: { entitateId: id } });
  await prisma.utilizator.deleteMany({ where: { id } });
}

beforeEach(async () => {
  await curata();
  await creeazaUtilizatorTest(EMAIL, "ADMIN_GENERAL");
});
afterAll(async () => {
  await curata();
  rmSync(LUCRU, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  await prisma.$disconnect();
});

describe("BUG-46 — resetarea parolei unui Admin general", () => {
  it("parola veche e refuzată, cea nouă primită; nu se cere schimbarea ei la prima intrare", async () => {
    await prisma.utilizator.update({ where: { email: EMAIL }, data: { parolaTrebuieSchimbata: true } });
    await reseteazaParolaAdminGeneral(prisma, `  ${EMAIL.toUpperCase()} `, PAROLA_NOUA);
    await intra(PAROLA_TEST).expect(401);
    const r = await intra(PAROLA_NOUA).expect(200);
    expect(r.body.utilizator).toMatchObject({ email: EMAIL, rol: "ADMIN_GENERAL", parolaTrebuieSchimbata: false });
  });

  it("ridică blocajul de după încercări greșite", async () => {
    for (let i = 0; i < 4; i++) await intra("gresita-gresita").expect(401);
    await intra("gresita-gresita").expect(423);
    await intra(PAROLA_TEST).expect(423);
    await reseteazaParolaAdminGeneral(prisma, EMAIL, PAROLA_NOUA);
    expect(await stareaContului()).toMatchObject({ incercari: 0, blocat: null });
    await intra(PAROLA_NOUA).expect(200);
  });

  it("închide sesiunile deschise ale contului — toate, și doar pe ale lui", async () => {
    await creeazaUtilizatorTest(AGENT, "AGENT");
    const deschide = async (email: string) => {
      const agent = request.agent(app);
      await agent.post("/api/auth/login").send({ email, parola: PAROLA_TEST }).expect(200);
      await agent.get("/api/auth/me").expect(200);
      return agent;
    };
    const [telefon, birou, altul] = [await deschide(EMAIL), await deschide(EMAIL), await deschide(AGENT)];
    expect(await reseteazaParolaAdminGeneral(prisma, EMAIL, PAROLA_NOUA)).toEqual({ sesiuniInchise: 2 });
    await telefon.get("/api/auth/me").expect(401);
    await birou.get("/api/auth/me").expect(401);
    await altul.get("/api/auth/me").expect(200);
  });

  it("lasă un singur rând în jurnal, fără valori", async () => {
    const { id } = await stareaContului();
    await reseteazaParolaAdminGeneral(prisma, EMAIL, PAROLA_NOUA);
    const randuri = await jurnalulContului(id);
    expect(randuri).toHaveLength(1);
    expect(randuri[0]).toMatchObject({ utilizatorId: null, numeUtilizatorLaMoment: "parola-admin-general (scriptul de pe server)", actiune: "resetare_parola", camp: null, valoareInainte: null, valoareDupa: null });
  });

  it("refuză fără să schimbe nimic: alt rol, cont necunoscut, cont inactiv, parolă scurtă", async () => {
    await creeazaUtilizatorTest(AGENT, "AGENT");
    const inainte = [await stareaContului(), await stareaContului(AGENT)];
    await expect(reseteazaParolaAdminGeneral(prisma, AGENT, PAROLA_NOUA)).rejects.toThrow(/nu e Admin general/);
    await expect(reseteazaParolaAdminGeneral(prisma, "nimeni-bug46@exemplu.local", PAROLA_NOUA)).rejects.toThrow(/nu există niciun cont/);
    await expect(reseteazaParolaAdminGeneral(prisma, EMAIL, "x".repeat(LUNGIME_MINIMA_PAROLA - 1))).rejects.toThrow(/cel puțin 10 caractere/);
    expect([await stareaContului(), await stareaContului(AGENT)]).toEqual(inainte);
    await prisma.utilizator.update({ where: { email: EMAIL }, data: { activ: false } });
    await expect(reseteazaParolaAdminGeneral(prisma, EMAIL, PAROLA_NOUA)).rejects.toThrow(/e dezactivat/);
    expect(await stareaContului()).toEqual(inainte[0]);
    for (const s of inainte) expect(await jurnalulContului(s.id)).toEqual([]);
  });

  it("regula din ecran rămâne: un Admin general nu poate reseta de acolo parola altui Admin general", async () => {
    const alt = "admin2-bug46@exemplu.local";
    const tinta = await creeazaUtilizatorTest(alt, "ADMIN_GENERAL");
    try {
      const agent = request.agent(app);
      await agent.post("/api/auth/login").send({ email: EMAIL, parola: PAROLA_TEST }).expect(200);
      await agent.post(`/api/adm/con/utilizatori/${tinta.id}/parola`).send({ parolaNoua: "parola-noua-1234" }).expect(409);
    } finally {
      await prisma.utilizator.delete({ where: { id: tinta.id } });
    }
  });
});

// ------------------------------------------------------------------------------------------------ drumul intreg
function gasesteBash(): string {
  if (process.platform !== "win32") return "bash";
  const exec = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
  const candidati = [path.resolve(exec, "../../../bin/bash.exe"), ...[process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")].filter((x): x is string => Boolean(x)).map((x) => path.join(x, "Git", "bin", "bash.exe"))];
  const gasit = candidati.find((c) => existsSync(c));
  if (!gasit) throw new Error("Nu găsesc bash-ul venit cu Git: testele scripturilor au nevoie de el.");
  return gasit;
}
const IN_DEPOZIT = existsSync(path.join(DEPOZIT, ".git"));
const BASH = IN_DEPOZIT ? gasesteBash() : "";
const px = (cale: string) => (process.platform === "win32" ? cale.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_m, l: string) => `/${l.toLowerCase()}`) : cale);

(IN_DEPOZIT ? describe : describe.skip)("BUG-46 — drumul întreg, de la birou până la bază (cu martori în loc de ssh și docker)", () => {
  const martori = path.join(LUCRU, "martori");
  const urme = path.join(LUCRU, "urme");
  const setari = path.join(LUCRU, "setari-birou");
  const radacina = path.join(LUCRU, "srv");
  const SCRIPT = path.join(DE_LA_BIROU, "parola-admin-general.sh");

  const ruleaza = (comanda: string, stdin: string) => {
    const r = spawnSync(BASH, ["-c", `export PATH="${px(martori)}:$PATH"; ${comanda}`], {
      encoding: "utf8",
      input: stdin,
      env: { ...process.env, ROOFDATA_SETARI_DIR: px(setari), OFERTARE_RADACINA: px(radacina), MARTOR_DIR: px(urme), MARTOR_PE_SERVER: px(PE_SERVER), MARTOR_SERVER: px(SERVER) },
    });
    return { cod: r.status, tot: (r.stdout ?? "") + (r.stderr ?? "") };
  };
  // la tastatura e testul: intrarea vine dintr-o conducta, deci intrebarea „e un om?” primeste raspunsul „da”
  const caIonut = (...randuri: string[]) => ruleaza(`source "${px(SCRIPT)}"; e_om_la_tastatura() { return 0; }; principal`, randuri.map((r) => `${r}\n`).join(""));
  const urma = (nume: string) => (existsSync(path.join(urme, nume)) ? text(path.join(urme, nume)) : "");
  const toate = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? toate(path.join(folder, f.name)) : [path.join(folder, f.name)]));

  beforeAll(() => {
    rmSync(LUCRU, { recursive: true, force: true });
    for (const d of [martori, setari, path.join(radacina, "curenta", "instalare"), path.join(radacina, "curenta", "server", "scripts"), path.join(radacina, "setari")]) mkdirSync(d, { recursive: true });
    writeFileSync(path.join(setari, "config_roofdata_app"), "Host roofdata-app\n  HostName server.exemplu.local\n");
    writeFileSync(path.join(radacina, "curenta", "instalare", "compose.yml"), "services: {}\n");
    writeFileSync(path.join(radacina, "curenta", "server", "scripts", "parola-admin-general.ts"), "");
    writeFileSync(path.join(radacina, "setari", "server.env"), "BAZA_NUME=proba\nBAZA_UTILIZATOR=proba\n");
    writeFileSync(path.join(radacina, "setari", "versiune.env"), "ETICHETA=abc1234\n");
    writeFileSync(path.join(martori, "id"), '#!/usr/bin/env bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n');
    // ssh: tine minte linia de comanda si ruleaza „pe server” scriptul cerut, cu intrarea lui
    writeFileSync(path.join(martori, "ssh"), `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/ssh.log"
if [[ -e "$MARTOR_DIR/ssh-cade" ]]; then exit 255; fi
if [[ -e "$MARTOR_DIR/fara-script" ]]; then exit 127; fi
exec bash "$MARTOR_PE_SERVER/\${4##*/}"
`);
    // docker: aplicatia „merge” daca exista semnul; comanda din container ruleaza cu adevarat, pe schema de test
    writeFileSync(path.join(martori, "docker"), `#!/usr/bin/env bash
toate="$*"
printf '%s\\n' "$toate" >> "$MARTOR_DIR/docker.log"
case "$toate" in
  *" ps "*) cat > /dev/null; if [[ -e "$MARTOR_DIR/aplicatia-merge" ]]; then echo abc123; fi ;;
  *" exec -T aplicatie "*) cd "$MARTOR_SERVER" && exec \${toate##* exec -T aplicatie } ;;
  *) exit 9 ;;
esac
`);
    spawnSync(BASH, ["-c", `chmod +x "${px(martori)}"/*`]);
  });
  beforeEach(() => {
    rmSync(urme, { recursive: true, force: true });
    mkdirSync(urme, { recursive: true });
    rmSync(path.join(radacina, "jurnale"), { recursive: true, force: true });
    writeFileSync(path.join(urme, "aplicatia-merge"), "");
  });

  it("de la un capăt la altul: parola se schimbă, iar ea nu apare în nicio ieșire, linie de comandă, fișier sau jurnal", async () => {
    const r = caIonut(EMAIL, PAROLA_NOUA, PAROLA_NOUA);
    expect(r.cod, r.tot).toBe(0);
    expect(r.tot).toMatch(/Gata: parola e schimbată/);
    await intra(PAROLA_TEST).expect(401);
    await intra(PAROLA_NOUA).expect(200);
    const { id, hash } = await stareaContului();
    expect(await verificaParola(PAROLA_NOUA, hash)).toBe(true);
    expect(await jurnalulContului(id)).toHaveLength(1);
    // iesirile si urmele: nici parola, nici forma ei criptata; adresa contului nu ajunge in linia de comanda
    const bucata = PAROLA_NOUA.trim();
    for (const [unde, continut] of [["ieșire", r.tot], ["ssh", urma("ssh.log")], ["docker", urma("docker.log")]] as const) {
      expect(continut, unde).not.toContain(bucata);
      expect(continut, unde).not.toContain(hash);
    }
    expect(urma("ssh.log").trim().split("\n")).toHaveLength(1);
    expect(urma("ssh.log") + urma("docker.log")).not.toContain(EMAIL);
    for (const f of toate(LUCRU)) expect(text(f), path.relative(LUCRU, f)).not.toContain(bucata);
    // nu merge ca operatie: pe server nu ramane niciun jurnal al ei
    expect(existsSync(path.join(radacina, "jurnale"))).toBe(false);
    // jurnalele softului
    const intrari = JSON.stringify([await prisma.jurnalIntrare.findMany({ where: { entitateId: id } }), await prisma.jurnalAutentificare.findMany({ where: { utilizatorId: id } })]);
    expect(intrari).not.toContain(JSON.stringify(bucata).slice(1, -1));
    expect(intrari).not.toContain(hash);
  });

  it("greșelile de tastare se îndreaptă pe loc, fără să plece nimic: scurtă, cu diacritice, scrisă altfel a doua oară", async () => {
    const inainte = await stareaContului();
    let r = caIonut(EMAIL, "scurta123", "parolă-cu-diacritice", "parola-noua-1", "parola-noua-2");
    expect(r.cod).toBe(1);
    expect(r.tot).toMatch(/cel puțin 10 caractere/);
    expect(r.tot).toMatch(/fără diacritice/);
    expect(r.tot).toMatch(/nu sunt la fel/);
    expect(r.tot).toMatch(/Nu s-a schimbat nimic/);
    for (const p of ["scurta123", "cu-diacritice", "parola-noua"]) expect(r.tot).not.toContain(p);
    expect(urma("ssh.log")).toBe("");
    expect(await stareaContului()).toEqual(inainte);
    // dupa o greseala, a doua incercare merge
    r = caIonut(EMAIL, "scurta123", PAROLA_NOUA, PAROLA_NOUA);
    expect(r.cod, r.tot).toBe(0);
    await intra(PAROLA_NOUA).expect(200);
    // pragul din script e cel al softului
    expect(text(SCRIPT)).toMatch(new RegExp(`^LUNGIME_MINIMA=${LUNGIME_MINIMA_PAROLA}$`, "m"));
  });

  it("refuzurile serverului ajung la om, cu „Nu s-a schimbat nimic”: alt rol, cont necunoscut, aplicația oprită, o operație în lucru, versiune fără script", async () => {
    await creeazaUtilizatorTest(AGENT, "AGENT");
    const inainte = [await stareaContului(), await stareaContului(AGENT)];
    const refuz = (email: string, mesaj: RegExp) => {
      const r = caIonut(email, PAROLA_NOUA, PAROLA_NOUA);
      expect(r.cod, r.tot).not.toBe(0);
      expect(r.tot).toMatch(mesaj);
      expect(r.tot).toMatch(/Nu s-a schimbat nimic/);
      expect(r.tot).not.toContain(PAROLA_NOUA.trim());
    };
    refuz(AGENT, /nu e Admin general/);
    refuz("nimeni-bug46@exemplu.local", /nu există niciun cont/);
    rmSync(path.join(urme, "aplicatia-merge"));
    refuz(EMAIL, /aplicația nu merge/);
    writeFileSync(path.join(urme, "aplicatia-merge"), "");
    writeFileSync(path.join(urme, "fara-script"), "");
    refuz(EMAIL, /nu e încă pe server/);
    rmSync(path.join(urme, "fara-script"));
    const script = path.join(radacina, "curenta", "server", "scripts", "parola-admin-general.ts");
    rmSync(script);
    refuz(EMAIL, /versiunea care merge \(abc1234\) nu are încă/);
    writeFileSync(script, "");
    // o operatie in lucru (o copie, de pilda): un program care merge si isi poarta jurnalul in mediu
    mkdirSync(path.join(radacina, "jurnale"), { recursive: true });
    const jurnal = px(path.join(radacina, "jurnale", "2026-12-26_230000_copie.jurnal"));
    const r = ruleaza(
      `: > "${jurnal}"; OFERTARE_OPERATIE="${jurnal}" sleep 60 < /dev/null > /dev/null 2>&1 & echo $! > "${jurnal}.pid"; trap "kill $!" EXIT; source "${px(SCRIPT)}"; e_om_la_tastatura() { return 0; }; principal`,
      `${EMAIL}\n${PAROLA_NOUA}\n${PAROLA_NOUA}\n`,
    );
    expect(r.cod, r.tot).not.toBe(0);
    expect(r.tot).toMatch(/o altă operație e în lucru \(„copie”/);
    expect(r.tot).toMatch(/Nu s-a schimbat nimic/);
    expect(urma("docker.log")).not.toMatch(/exec -T aplicatie(?! npm run --silent parola-admin-general$)/m);
    expect([await stareaContului(), await stareaContului(AGENT)]).toEqual(inainte);
  });

  it("legătura căzută: nu spune că nu s-a schimbat nimic, ci cum se află", () => {
    writeFileSync(path.join(urme, "ssh-cade"), "");
    const r = caIonut(EMAIL, PAROLA_NOUA, PAROLA_NOUA);
    expect(r.cod).not.toBe(0);
    expect(r.tot).toMatch(/Nu știu sigur dacă parola s-a schimbat/);
    expect(r.tot).not.toMatch(/Nu s-a schimbat nimic/);
  });

  it("îl pornește doar un om, la tastatură: rulat de un program refuză; nu primește nimic în linia de comandă; pe-server.sh nu îl rulează", () => {
    const parola = "parola-in-linie-1";
    let r = ruleaza(`bash "${px(SCRIPT)}"`, `${EMAIL}\n${PAROLA_NOUA}\n${PAROLA_NOUA}\n`);
    expect(r.cod).toBe(1);
    expect(r.tot).toMatch(/îl pornește doar Ionuț/);
    r = ruleaza(`source "${px(SCRIPT)}"; e_om_la_tastatura() { return 0; }; principal ${EMAIL} ${parola}`, "");
    expect(r.cod).toBe(1);
    expect(r.tot).toMatch(/nu primește nimic în linia de comandă/);
    expect(r.tot).not.toContain(parola);
    r = ruleaza(`bash "${px(path.join(DE_LA_BIROU, "pe-server.sh"))}" parola-admin-general`, "");
    expect(r.cod).toBe(1);
    expect(r.tot).toMatch(/îl pornește doar Ionuț/);
    expect(urma("ssh.log")).toBe("");
  });

  it("comanda din container nu primește parola ca argument și nu merge fără adresa bazei dată anume (la birou nu ajunge la baza din .env)", async () => {
    const inainte = await stareaContului();
    const comanda = (args: string[], mediu: NodeJS.ProcessEnv) => {
      const r = spawnSync(process.execPath, ["--import", "tsx", "scripts/parola-admin-general.ts", ...args], { cwd: SERVER, encoding: "utf8", input: `${EMAIL}\n${PAROLA_NOUA}\n`, env: mediu });
      return { cod: r.status, tot: r.stdout + r.stderr };
    };
    let r = comanda([EMAIL, "parola-in-linie-1"], process.env);
    expect(r.cod).toBe(2);
    expect(r.tot).not.toContain("parola-in-linie-1");
    const { DATABASE_URL: _fara, ...faraBaza } = process.env;
    r = comanda([], faraBaza);
    expect(r.cod).toBe(2);
    expect(r.tot).toMatch(/DATABASE_URL/);
    // baza care nu raspunde: felul erorii, fara parola si fara adresa bazei
    r = comanda([], { ...process.env, DATABASE_URL: "postgresql://cineva:secret-bug46@127.0.0.1:1/nimic" });
    expect(r.cod).toBe(3);
    expect(r.tot).not.toMatch(/secret-bug46/);
    expect(r.tot).not.toContain(PAROLA_NOUA.trim());
    expect(await stareaContului()).toEqual(inainte);
  });

  it("fișierul de pornire (.cmd): caută bash-ul venit cu Git, pornește scriptul de lângă el și lasă fereastra deschisă", () => {
    const c = text(path.join(DE_LA_BIROU, "parola-admin-general.cmd"));
    expect(c).toMatch(/%ProgramFiles%\\Git\\bin\\bash\.exe/);
    expect(c).toMatch(/"%~dp0parola-admin-general\.sh"/);
    expect(c.trim().split(/\r?\n/).pop()).toBe("pause");
    expect(/^[\x00-\x7f]*$/.test(c)).toBe(true);
    expect(text(path.join(DEPOZIT, "instalare", "README.md"))).toContain("parola-admin-general.cmd");
  });
});
