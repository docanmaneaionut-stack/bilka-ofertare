import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { beforeAll, describe, expect, it } from "vitest";
import { INTEROGARI, NUME_CU_PROBLEME, comparaListe, scrieListele } from "../scripts/proba/liste-ordonate.mjs";
import { DOCUMENTE, comparaPerechea, numeleFisierului } from "../scripts/proba/pdf-perechi.mjs";

// S34, A DOUA COMPLETARE (docs/FISA-SERVER.md, cap. 10, pct. 44), tot „pe uscat” - fara server si fara Docker:
//   (a) operatiile care schimba starea serverului nu depind de legatura prin care au fost pornite;
//   (b) versiunea care n-a pornit nu ramane pe disc;
//   (c) copia de noapte dinaintea primei instalari nu lasa rand „esuata”;
//   (d) proba B noteaza si varful tinut de sistem pentru containerul aplicatiei (memory.peak);
//   cele cinci unelte din „oprirea 0” a planului S35: versiunile imaginilor in stare.sh, capturile, PDF-urile pe
//   perechi, listele ordonate, sarcina zilnica de la birou (scrisa si testata; se ruleaza abia la S35).
// Scripturile ruleaza cu bash-ul venit cu Git, cu docker, flock, id si schtasks inlocuite de martori.

const AICI = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.resolve(AICI, "..");
const DEPOZIT = path.resolve(SERVER, "..");
const INSTALARE = path.join(DEPOZIT, "instalare");
const PE_SERVER = path.join(INSTALARE, "pe-server");
const DE_LA_BIROU = path.join(INSTALARE, "de-la-birou");
const LUCRU = path.join(SERVER, "data-test", "s34f");

function gasesteBash(): string {
  if (process.platform !== "win32") {
    for (const c of ["/bin/bash", "/usr/bin/bash"]) if (existsSync(c)) return c;
    throw new Error("bash lipsește de pe această mașină: testele scripturilor serverului nu pot rula");
  }
  const candidati: string[] = [];
  try {
    candidati.push(path.resolve(execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(), "../../../bin/bash.exe"));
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

// Testele scripturilor verifica fisierele depozitului: in imaginea de teste de pe server se sar (ca adm-s34e).
const IN_DEPOZIT = existsSync(path.join(DEPOZIT, ".git"));
const descrie = IN_DEPOZIT ? describe : describe.skip;
const BASH = IN_DEPOZIT ? gasesteBash() : "";
const px = (cale: string) => (process.platform === "win32" ? cale.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_m, l: string) => `/${l.toLowerCase()}`) : cale);

interface Iesire {
  cod: number | null;
  out: string;
  err: string;
}

// MSYS=winsymlinks:lnk: in bash-ul venit cu Git, „ln -s” face altfel o copie; asa, legatura „curenta” e legatura
function bash(script: string, mediu: Record<string, string> = {}, stdin?: string | Buffer): Iesire {
  const r = spawnSync(BASH, ["-c", script], { encoding: "utf8", input: stdin, env: { ...process.env, MSYS: "winsymlinks:lnk", ...mediu }, maxBuffer: 64 * 1024 * 1024 });
  return { cod: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
}

const text = (f: string) => readFileSync(f, "utf8");
const pauza = (ms: number) => new Promise((gata) => setTimeout(gata, ms));
const ROOT = '#!/usr/bin/env bash\nif [[ "${1:-}" == "-u" ]]; then echo 0; else /usr/bin/id "$@"; fi\n';

beforeAll(() => {
  if (!IN_DEPOZIT) return;
  rmSync(LUCRU, { recursive: true, force: true });
  mkdirSync(LUCRU, { recursive: true });
});

// ------------------------------------------------------------------------------------------------ (a)
descrie("S34, a doua completare — (a) operațiile de pe server nu depind de legătură", () => {
  const srv = path.join(LUCRU, "operatii-srv");
  const martori = path.join(LUCRU, "operatii-martori");
  const incet = path.join(LUCRU, "incet.sh");
  const dinAlta = path.join(LUCRU, "din-alta.sh");
  const jurnale = () => (existsSync(path.join(srv, "jurnale")) ? readdirSync(path.join(srv, "jurnale")).filter((f) => f.endsWith(".jurnal")).sort() : []);
  const jurnal = (nume: string) => text(path.join(srv, "jurnale", nume));
  const ruleaza = (comanda: string, mediu: Record<string, string> = {}) => bash(`PATH="${px(martori)}:$PATH"; ${comanda}`, { OFERTARE_RADACINA: px(srv), ...mediu });
  const goleste = () => rmSync(path.join(srv, "jurnale"), { recursive: true, force: true });
  async function asteaptaSfarsitul(nume: () => string | undefined, ms = 20000): Promise<string> {
    const inceput = Date.now();
    while (Date.now() - inceput < ms) {
      const n = nume();
      if (n && /^=== incheiat: /m.test(jurnal(n))) return jurnal(n);
      await pauza(250);
    }
    throw new Error(`operația nu și-a scris sfârșitul în ${ms} ms`);
  }

  beforeAll(() => {
    for (const d of [srv, martori]) mkdirSync(d, { recursive: true });
    writeFileSync(path.join(martori, "id"), ROOT);
    // o operatie de proba: cinci pasi, cu pauza intre ei; cu „pica” se opreste la sfarsit cu eroare
    writeFileSync(
      incet,
      `#!/usr/bin/env bash
set -euo pipefail
source "${px(path.join(PE_SERVER, "comun.sh"))}"
principal() {
  ca_operatie proba "$@"
  local i
  for i in 1 2 3 4 5; do
    spune "pasul $i"
    sleep 0.4
  done
  if [[ "\${1:-}" == "pica" ]]; then opreste "am picat la sfârșit"; fi
  spune "operația de probă e gata"
}
principal "$@"
`,
    );
    // o operatie care cheama alta operatie (ca instalarea, care cheama copia)
    writeFileSync(
      dinAlta,
      `#!/usr/bin/env bash
set -euo pipefail
source "${px(path.join(PE_SERVER, "comun.sh"))}"
principal() {
  ca_operatie mare "$@"
  spune "înainte"
  bash "${px(incet)}"
  spune "după"
}
principal "$@"
`,
    );
    bash(`chmod +x "${px(martori)}"/* "${px(incet)}" "${px(dinAlta)}"`);
  });

  it("cu legătura întreagă: se vede tot ce spune operația, iar codul ei ajunge la cel care a pornit-o", () => {
    goleste();
    const r = ruleaza(`bash "${px(incet)}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    for (const i of [1, 2, 3, 4, 5]) expect(r.out).toContain(`pasul ${i}`);
    expect(r.out).toContain("operația de probă e gata");
    expect(jurnale()).toHaveLength(1);
    expect(jurnale()[0]).toMatch(/^\d{4}-\d{2}-\d{2}_\d{6}_proba\.jurnal$/);
    const j = jurnal(jurnale()[0]);
    expect(j).toMatch(/^=== operatia proba · inceputa la \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}\n/);
    expect(j).toMatch(/pasul 5\noperația de probă e gata\n=== incheiat: \d{4}-\d{2}-\d{2}T[^ ]+ · cod 0\n$/);
  });

  it("o operație care se oprește cu eroare: codul și mesajul ei ajung și la cel care a pornit-o, și în jurnal", () => {
    goleste();
    const r = ruleaza(`bash "${px(incet)}" pica`);
    expect(r.cod).toBe(1);
    expect(r.out + r.err).toContain("Oprit: am picat la sfârșit");
    const j = jurnal(jurnale()[0]);
    expect(j).toContain("Oprit: am picat la sfârșit");
    expect(j).toMatch(/=== incheiat: [^ ]+ · cod 1\n$/);
    expect(j).not.toContain("operația de probă e gata");
  });

  it("cu ieșirea închisă la mijloc (legătura căzută): operația merge până la capăt, iar jurnalul e întreg", async () => {
    goleste();
    // „head -n 2” inchide iesirea dupa primele doua randuri: cel care urmarea moare, operatia nu
    const r = ruleaza(`bash "${px(incet)}" | head -n 2`);
    expect(r.out.split("\n").filter(Boolean)).toHaveLength(2);
    const j = await asteaptaSfarsitul(() => jurnale()[0]);
    for (const i of [1, 2, 3, 4, 5]) expect(j).toContain(`pasul ${i}`);
    expect(j).toMatch(/operația de probă e gata\n=== incheiat: [^ ]+ · cod 0\n$/);
  });

  it("o operație pornită dintr-o altă operație nu își face jurnal aparte: scrie în al celei care a chemat-o", () => {
    goleste();
    const r = ruleaza(`bash "${px(dinAlta)}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(jurnale()).toHaveLength(1);
    expect(jurnale()[0]).toMatch(/_mare\.jurnal$/);
    const j = jurnal(jurnale()[0]);
    expect(j).toMatch(/înainte\npasul 1\n[\s\S]*operația de probă e gata\ndupă\n=== incheiat: [^ ]+ · cod 0\n$/);
  });

  it("o comandă arată ultimul jurnal și cum s-a încheiat; alta le înșiră pe cele din urmă", () => {
    goleste();
    ruleaza(`bash "${px(incet)}"`);
    ruleaza(`bash "${px(incet)}" pica`);
    const ultima = ruleaza(`bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" ultima-operatie`);
    expect(ultima.out).toContain("pasul 5");
    expect(ultima.out + ultima.err).toContain("Oprit: am picat la sfârșit");
    expect(ultima.out).toMatch(/=== incheiat: [^ ]+ · cod 1/);
    // codul comenzii e codul operatiei aratate
    expect(ultima.cod).toBe(1);
    const lista = ruleaza(`bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" operatii`);
    expect(lista.cod, lista.err).toBe(0);
    const randuri = lista.out.split("\n").filter((l) => /proba/.test(l));
    expect(randuri).toHaveLength(2);
    expect(randuri[0]).toMatch(/proba .*încheiată cu bine/);
    expect(randuri[1]).toMatch(/proba .*oprită cu eroare \(cod 1\)/);
    // fara nicio operatie: o spune, nu pica
    goleste();
    const fara = ruleaza(`bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" ultima-operatie`);
    expect(fara.cod, fara.err).toBe(0);
    expect(fara.out).toMatch(/Nicio operație/);
  });

  it("un jurnal fără sfârșit, al unei operații care nu mai merge: se spune că a fost întreruptă, nu se așteaptă la nesfârșit", () => {
    goleste();
    mkdirSync(path.join(srv, "jurnale"), { recursive: true });
    writeFileSync(path.join(srv, "jurnale", "2026-12-25_010203_proba.jurnal"), "=== operatia proba · inceputa la 2026-12-25T01:02:03+02:00\npasul 1\n");
    writeFileSync(path.join(srv, "jurnale", "2026-12-25_010203_proba.jurnal.pid"), "999999\n");
    const r = ruleaza(`bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" ultima-operatie`);
    expect(r.out).toContain("pasul 1");
    expect(r.out + r.err).toMatch(/întreruptă/);
    expect(r.cod).not.toBe(0);
    expect(ruleaza(`bash "${px(path.join(PE_SERVER, "intretinere.sh"))}" operatii`).out).toMatch(/proba .*întreruptă/);
  });

  it("se păstrează doar ultimele jurnale", () => {
    goleste();
    mkdirSync(path.join(srv, "jurnale"), { recursive: true });
    for (let i = 10; i < 60; i++) writeFileSync(path.join(srv, "jurnale", `2026-11-${String(i - 9).padStart(2, "0").slice(-2)}_0300${i}_copie.jurnal`), "=== operatia copie · inceputa la x\n=== incheiat: y · cod 0\n");
    expect(jurnale()).toHaveLength(50);
    const r = ruleaza(`bash "${px(incet)}"`);
    expect(r.cod, r.err).toBe(0);
    const pastrate = Number(/^JURNALE_PASTRATE=(\d+)$/m.exec(text(path.join(PE_SERVER, "comun.sh")))?.[1]);
    expect(pastrate).toBeGreaterThanOrEqual(20);
    expect(jurnale()).toHaveLength(pastrate);
    expect(jurnale().at(-1)).toMatch(/_proba\.jurnal$/);
  });

  it("fiecare script care schimbă starea serverului pornește ca operație — înainte de orice altceva", () => {
    const operatii: Record<string, string> = {
      "pregateste-sistemul.sh": "pregateste-sistemul",
      "instaleaza-versiunea.sh": "instaleaza-versiunea",
      "copie.sh": "copie",
      "restaureaza.sh": "restaureaza",
      "date-de-proba.sh": "date-de-proba",
      "teste.sh": "teste",
      "proba-b.sh": "proba-b",
      "proba-c.sh": "proba-c",
    };
    for (const [script, nume] of Object.entries(operatii)) {
      const t = text(path.join(PE_SERVER, script));
      expect(t, script).toMatch(new RegExp(`ca_operatie ${nume}[a-z-]* "\\$@"|ca_operatie ${nume}[a-z-]* [a-z-]+`));
    }
    // legatura doar urmareste jurnalul: operatia e desprinsa de ea, cu iesirea in jurnal
    const comun = text(path.join(PE_SERVER, "comun.sh"));
    expect(comun).toMatch(/nohup/);
    expect(comun).toMatch(/setsid/);
    expect(comun).toMatch(/< \/dev\/null/);
    expect(comun).toMatch(/chmod 700 "\$JURNALE"/);
    // instalarea si restaurarea: ca_operatie vine inaintea zavorului si a oricarei capcane de iesire
    for (const script of ["instaleaza-versiunea.sh", "copie.sh", "restaureaza.sh"]) {
      const t = text(path.join(PE_SERVER, script));
      const principal = t.slice(t.indexOf("\nprincipal() {"));
      const laOperatie = t.indexOf("ca_operatie ");
      expect(laOperatie, script).toBeGreaterThan(-1);
      expect(principal.indexOf("ca_operatie "), script).toBeGreaterThan(-1);
      for (const tarziu of ["flock -n", "trap "]) {
        const unde = principal.indexOf(tarziu);
        if (unde > -1) expect(principal.indexOf("ca_operatie "), `${script}: ${tarziu}`).toBeLessThan(unde);
      }
    }
  });

  it("parolele nu ajung în jurnal: cea de măsurătoare se dă înaintea operației, cea de început se arată în afara ei", () => {
    const b = text(path.join(PE_SERVER, "proba-b.sh"));
    const principalB = b.slice(b.indexOf("\nprincipal() {"));
    expect(principalB.indexOf('== "parola"')).toBeGreaterThan(-1);
    expect(principalB.indexOf('== "parola"')).toBeLessThan(principalB.indexOf("ca_operatie proba-b"));
    const d = text(path.join(PE_SERVER, "date-de-proba.sh"));
    // generarea e operatia; aratarea parolei e in afara ei, o singura data, cu fisierul sters dupa
    expect(d).toMatch(/genereaza\)/);
    expect(d).toMatch(/parola\)/);
    const genereaza = d.slice(d.indexOf("\ngenereaza() {"), d.indexOf("\n}\n", d.indexOf("\ngenereaza() {")));
    expect(genereaza).toMatch(/ca_operatie date-de-proba/);
    expect(genereaza).not.toMatch(/arata_parola/);
    expect(d).toMatch(/shred -u/);
  });
});

// ------------------------------------------------------------------------------------------------ (b), (c)
descrie("S34, a doua completare — (b) versiunea care n-a pornit și (c) copia dinaintea primei instalări", () => {
  const martori = path.join(LUCRU, "instalare-martori");
  const server = (nume: string) => ({ radacina: path.join(LUCRU, `srv-${nume}`), urme: path.join(LUCRU, `urme-${nume}`) });
  type Srv = ReturnType<typeof server>;
  const ruleaza = (s: Srv, script: string, args: string, mediu: Record<string, string> = {}) =>
    bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(PE_SERVER, script))}" ${args}`, { OFERTARE_RADACINA: px(s.radacina), MARTOR_DIR: px(s.urme), OFERTARE_TERMEN_SANATATE: "2", ...mediu });
  const setare = (s: Srv, fisier: string, nume: string) => new RegExp(`^${nume}=(.*)$`, "m").exec(text(path.join(s.radacina, "setari", fisier)))?.[1];
  const are = (s: Srv, ...parti: string[]) => existsSync(path.join(s.radacina, ...parti));
  const imagine = (s: Srv, eticheta: string) => existsSync(path.join(s.urme, "imagini", `ofertare-aplicatie_${eticheta}`));
  const randuri = (s: Srv, fisier: string) => (are(s, "setari", fisier) ? text(path.join(s.radacina, "setari", fisier)).split("\n").filter(Boolean) : []);

  // arhiva unei versiuni de proba: fisierul VERSIUNE si compunerea adevarata
  function arhiva(s: Srv, eticheta: string): string {
    const sursa = path.join(LUCRU, `sursa-${eticheta}`);
    rmSync(sursa, { recursive: true, force: true });
    mkdirSync(path.join(sursa, "instalare"), { recursive: true });
    writeFileSync(path.join(sursa, "VERSIUNE"), `${eticheta} 2026-12-25T01:00:00+02:00\n`);
    writeFileSync(path.join(sursa, "instalare", "compose.yml"), text(path.join(INSTALARE, "compose.yml")));
    writeFileSync(path.join(sursa, "instalare", "Dockerfile"), "FROM scratch\n");
    mkdirSync(path.join(s.radacina, "arhive"), { recursive: true });
    const cale = path.join(s.radacina, "arhive", `ofertare-${eticheta}.tar.gz`);
    const r = bash(`tar -czf "${px(cale)}" -C "${px(sursa)}" VERSIUNE instalare`);
    expect(r.cod, r.err).toBe(0);
    return px(cale);
  }

  function pregateste(nume: string): Srv {
    const s = server(nume);
    for (const d of [s.radacina, s.urme]) {
      rmSync(d, { recursive: true, force: true });
      mkdirSync(d, { recursive: true });
    }
    mkdirSync(path.join(s.radacina, "setari"), { recursive: true });
    writeFileSync(path.join(s.radacina, "setari", "server.env"), "ADRESA_APLICATIEI=proba.exemplu.test\nBAZA_NUME=ofertare_proba\nBAZA_UTILIZATOR=ofertare\n");
    writeFileSync(path.join(s.urme, "sanatoase"), "");
    return s;
  }
  const faraCopii = (s: Srv) => rmSync(path.join(s.radacina, "copii"), { recursive: true, force: true });
  const sanatoasa = (s: Srv, ...etichete: string[]) => writeFileSync(path.join(s.urme, "sanatoase"), etichete.join("\n") + "\n");

  beforeAll(() => {
    rmSync(martori, { recursive: true, force: true });
    mkdirSync(martori, { recursive: true });
    writeFileSync(path.join(martori, "id"), ROOT);
    writeFileSync(path.join(martori, "flock"), "#!/usr/bin/env bash\nexit 0\n");
    // docker, inlocuit de un martor: imaginile sunt fisiere; aplicatia raspunde sanatos doar pentru versiunile din
    // fisierul „sanatoase”; copia primeste o baza si un folder de date de proba
    writeFileSync(
      path.join(martori, "docker"),
      `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$MARTOR_DIR/docker.log"
toate="$*"
mkdir -p "$MARTOR_DIR/imagini"
fisier_imagine() { printf '%s/imagini/%s' "$MARTOR_DIR" "\${1//:/_}"; }
case "$1" in
  image)
    case "$2" in
      inspect) [[ -e "$(fisier_imagine "$3")" ]] ;;
      rm)
        shift 2
        for i in "$@"; do rm -f "$(fisier_imagine "$i")"; done ;;
    esac ;;
  build)
    if [[ -e "$MARTOR_DIR/construirea-pica" ]]; then
      echo "#12 4.512 npm error rândul de probă al construirii"
      echo "ERROR: failed to build" >&2
      exit 1
    fi
    eticheta="\${toate##*--tag }"
    touch "$(fisier_imagine "\${eticheta%% *}")" ;;
  run)
    if [[ "$toate" == *"tar -C /date"* ]]; then tar -cf - --files-from /dev/null; fi ;;
  compose)
    if [[ "$toate" == *"/api/sanatate"* ]]; then
      versiune="$(sed -n 's/^ETICHETA=//p' "$OFERTARE_RADACINA/setari/versiune.env")"
      if grep -q -x "$versiune" "$MARTOR_DIR/sanatoase"; then
        printf '{"status":"ok","versiune":{"commit":"%s","data":null}}\\n' "$versiune"
      else
        exit 1
      fi
    elif [[ "$toate" == *" pg_dump "* ]]; then echo "continutul bazei de proba"
    elif [[ "$toate" == *" pg_restore "* ]]; then cat > /dev/null
    elif [[ "$toate" == *"query_to_xml"* ]]; then printf 'Client;12\\nOferta;340\\n'
    fi ;;
esac
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
  });

  it("(c) copia de noapte pe un server fără nicio versiune instalată: spune că nu are încă ce copia și iese curat — fără rând „esuata”", () => {
    const s = pregateste("gol");
    const r = ruleaza(s, "copie.sh", "noapte");
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Nicio versiune instalată încă: nu am ce copia\./);
    expect(are(s, "stare", "loc1.stare")).toBe(false);
    expect(are(s, "copii")).toBe(false);
    // docker nu a fost chemat deloc
    expect(existsSync(path.join(s.urme, "docker.log"))).toBe(false);
  });

  it("o imagine care nu se construiește: instalarea se oprește înainte de a atinge ceva și arată ce a spus docker, nu doar că a picat (S35, oprirea 2)", () => {
    const s = pregateste("construire");
    writeFileSync(path.join(s.urme, "construirea-pica"), "");
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "ccc0000")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/Construirea imaginii a picat/);
    expect(r.out).toMatch(/npm error rândul de probă al construirii/);
    expect(r.out).toMatch(/ERROR: failed to build/);
    // nimic comutat: nu există versiune curentă și nici imagine; versiunea neconstruită e ținută minte ca
    // „nepornită” (FISA-SERVER, cap. 10, pct. 57.4), ca folderul ei să nu rămână pe disc la nesfârșit
    expect(are(s, "setari", "versiune.env")).toBe(false);
    expect(imagine(s, "ccc0000")).toBe(false);
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual(["ccc0000"]);
    expect(r.out).toMatch(/se șterge la următoarea instalare reușită/);
    // construirea e cerută cu ieșirea întreagă, rând cu rând — nu „pe tăcute”
    const cereri = readFileSync(path.join(s.urme, "docker.log"), "utf8");
    expect(cereri).toMatch(/^build --progress=plain /m);
    expect(cereri).not.toMatch(/--quiet/);
    // a doua încercare, cu construirea reparată, merge până la capăt și nu mai spune nimic din jurnalul construirii
    rmSync(path.join(s.urme, "construirea-pica"));
    sanatoasa(s, "ccc0000");
    const r2 = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "ccc0000")}"`);
    expect(r2.cod, r2.err + r2.out).toBe(0);
    expect(r2.out).toMatch(/Gata: merge versiunea ccc0000\./);
    expect(r2.out).not.toMatch(/Construirea imaginii a picat/);
    // aceeași versiune, construită a doua oară cu bine: nu mai e „nepornită” și nu e ștearsă
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual([]);
    expect(are(s, "versiuni", "ccc0000")).toBe(true);
    expect(imagine(s, "ccc0000")).toBe(true);
  });

  it("57.4 — o versiune a cărei imagine nu se construiește, peste una care merge: e ținută minte ca „nepornită” și curățată la următoarea instalare reușită — ca și folderele neconstruite rămase dinaintea regulii", () => {
    const s = pregateste("neconstruita");
    sanatoasa(s, "eee1111");
    expect(ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "eee1111")}"`).cod).toBe(0);
    // un folder de versiune rămas dinaintea regulii: despachetat, neconstruit, neținut minte nicăieri
    mkdirSync(path.join(s.radacina, "versiuni", "fff2222", "instalare"), { recursive: true });
    writeFileSync(path.join(s.radacina, "arhive", "ofertare-fff2222.tar.gz"), "arhiva veche");
    // construirea versiunii noi pică: cea veche merge mai departe, neatinsă
    writeFileSync(path.join(s.urme, "construirea-pica"), "");
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "abc3333")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/Construirea imaginii a picat/);
    expect(r.out + r.err).toMatch(/imaginea versiunii abc3333 nu s-a construit: versiunea care mergea \(eee1111\) merge în continuare, neatinsă/);
    expect(setare(s, "versiune.env", "ETICHETA")).toBe("eee1111");
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual(["abc3333"]);
    // rămâne pe disc până la următoarea instalare reușită (de cercetat)
    expect(are(s, "versiuni", "abc3333")).toBe(true);
    expect(are(s, "versiuni", "fff2222")).toBe(true);
    // nicio copie și nicio migrare: instalarea s-a oprit înainte de a atinge ceva
    const cereri = readFileSync(path.join(s.urme, "docker.log"), "utf8").split("\n");
    const deLaConstruire = cereri.slice(cereri.map((x) => x.startsWith("build ")).lastIndexOf(true));
    expect(deLaConstruire.some((x) => x.includes("prisma migrate deploy") || x.includes("pg_dump"))).toBe(false);
    // următoarea instalare reușită le curăță pe amândouă: cea ținută minte și cea rămasă dinaintea regulii
    rmSync(path.join(s.urme, "construirea-pica"));
    sanatoasa(s, "eee1111", "ddd5555");
    const r2 = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "ddd5555")}"`);
    expect(r2.cod, r2.err + r2.out).toBe(0);
    expect(r2.out).toMatch(/am șters versiunea abc3333, care n-a pornit/);
    expect(r2.out).toMatch(/am șters versiunea fff2222, care n-a pornit/);
    for (const v of ["abc3333", "fff2222"]) {
      expect(are(s, "versiuni", v), v).toBe(false);
      expect(are(s, "arhive", `ofertare-${v}.tar.gz`), v).toBe(false);
    }
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual([]);
    // versiunile instalate cu bine nu sunt atinse
    expect(are(s, "versiuni", "eee1111")).toBe(true);
    expect(are(s, "versiuni", "ddd5555")).toBe(true);
    expect(randuri(s, "versiuni-instalate.txt")).toEqual(["eee1111", "ddd5555"]);
  });

  it("(b) prima instalare care nu pornește: aplicația rămâne pornită, ca să i se citească jurnalul, iar versiunea e ținută minte ca nepornită", () => {
    const s = pregateste("prima");
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "aaa1111")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/NU a răspuns sănătos/);
    expect(r.out).toMatch(/E prima instalare/);
    expect(setare(s, "versiune.env", "ETICHETA")).toBe("aaa1111");
    expect(are(s, "versiuni", "aaa1111")).toBe(true);
    expect(randuri(s, "versiuni-instalate.txt")).toEqual([]);
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual(["aaa1111"]);
  });

  it("(b) următoarea instalare reușită șterge ce a rămas de la versiunea care n-a pornit: folderul, imaginea și arhiva ei", () => {
    const s = server("prima");
    sanatoasa(s, "bbb2222");
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "bbb2222")}"`);
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Gata: merge versiunea bbb2222\./);
    expect(r.out).toMatch(/am șters versiunea aaa1111, care n-a pornit/);
    expect(are(s, "versiuni", "aaa1111")).toBe(false);
    expect(imagine(s, "aaa1111")).toBe(false);
    expect(are(s, "arhive", "ofertare-aaa1111.tar.gz")).toBe(false);
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual([]);
    expect(randuri(s, "versiuni-instalate.txt")).toEqual(["bbb2222"]);
    expect(are(s, "versiuni", "bbb2222")).toBe(true);
    expect(imagine(s, "bbb2222")).toBe(true);
  });

  it("(b) o versiune nouă care nu pornește peste una care merge: revine singură și nu lasă nimic din cea nouă pe disc", () => {
    const s = server("prima");
    faraCopii(s);
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "ccc3333")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/Revin la versiunea dinainte \(bbb2222\)/);
    expect(r.out).toMatch(/Versiunea dinainte merge din nou/);
    expect(r.out).toMatch(/am șters versiunea ccc3333, care n-a pornit/);
    expect(setare(s, "versiune.env", "ETICHETA")).toBe("bbb2222");
    expect(are(s, "versiuni", "ccc3333")).toBe(false);
    expect(imagine(s, "ccc3333")).toBe(false);
    expect(are(s, "arhive", "ofertare-ccc3333.tar.gz")).toBe(false);
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual([]);
    expect(randuri(s, "versiuni-instalate.txt")).toEqual(["bbb2222"]);
    // versiunea care merge e neatinsa, iar copia dinaintea actualizarii a ramas
    expect(are(s, "versiuni", "bbb2222")).toBe(true);
    expect(imagine(s, "bbb2222")).toBe(true);
    expect(readdirSync(path.join(s.radacina, "copii", "actualizare")).filter((n) => /_actualizare_bbb2222$/.test(n))).toHaveLength(1);
    // instalarea a mers ca operatie: tot ce a spus e in jurnalul ei, cu felul in care s-a incheiat
    const jurnale = readdirSync(path.join(s.radacina, "jurnale")).filter((f) => f.endsWith("_instaleaza-versiunea.jurnal"));
    expect(jurnale.length).toBeGreaterThanOrEqual(3);
    const ultimul = text(path.join(s.radacina, "jurnale", jurnale.sort().at(-1)!));
    expect(ultimul).toMatch(/Revin la versiunea dinainte/);
    expect(ultimul).toMatch(/=== incheiat: [^ ]+ · cod 1\n$/);
  });

  it("(b) dacă nici versiunea dinainte nu mai răspunde, nu se șterge nimic: cea nouă rămâne pe disc, de cercetat, ținută minte ca nepornită", () => {
    const s = server("prima");
    faraCopii(s);
    sanatoasa(s);
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "ddd4444")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/ATENȚIE: nici versiunea dinainte nu răspunde/);
    expect(are(s, "versiuni", "ddd4444")).toBe(true);
    expect(are(s, "versiuni", "bbb2222")).toBe(true);
    expect(randuri(s, "versiuni-nepornite.txt")).toEqual(["ddd4444"]);
    sanatoasa(s, "bbb2222");
  });

  it("(b) o versiune care a mers cândva și acum nu mai pornește nu e ștearsă de revenire: rămâne a regulii „ultimele 3”", () => {
    const s = server("prima");
    faraCopii(s);
    sanatoasa(s, "bbb2222", "eee5555");
    expect(ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "eee5555")}"`).cod).toBe(0);
    // cea ramasa de la testul dinainte a fost curatata acum
    expect(are(s, "versiuni", "ddd4444")).toBe(false);
    expect(randuri(s, "versiuni-instalate.txt")).toEqual(["bbb2222", "eee5555"]);
    // bbb2222, instalata candva, trimisa din nou: acum nu mai porneste
    faraCopii(s);
    sanatoasa(s, "eee5555");
    const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, "bbb2222")}"`);
    expect(r.cod).toBe(1);
    expect(r.out).toMatch(/Versiunea dinainte merge din nou/);
    expect(r.out).not.toMatch(/am șters versiunea bbb2222/);
    expect(are(s, "versiuni", "bbb2222")).toBe(true);
    expect(imagine(s, "bbb2222")).toBe(true);
    expect(setare(s, "versiune.env", "ETICHETA")).toBe("eee5555");
  });

  it("58.8 — ștergerea versiunilor vechi: se spune doar despre cele care mai erau pe disc, nu și despre cele șterse demult", () => {
    const s = pregateste("vechi");
    const etichete = ["aaa0001", "aaa0002", "aaa0003", "aaa0004", "aaa0005"];
    sanatoasa(s, ...etichete);
    const iesiri = etichete.map((e) => {
      faraCopii(s);
      const r = ruleaza(s, "instaleaza-versiunea.sh", `"${arhiva(s, e)}"`);
      expect(r.cod, r.err + r.out).toBe(0);
      return [...r.out.matchAll(/am șters versiunea veche ([a-z0-9]+)\./g)].map((m) => m[1]);
    });
    // a patra o sterge pe prima; a cincea, doar pe a doua - prima e stearsa demult si nu mai e pomenita
    expect(iesiri).toEqual([[], [], [], ["aaa0001"], ["aaa0002"]]);
    for (const e of etichete) for (const [ce, este] of [["folderul", are(s, "versiuni", e)], ["imaginea", imagine(s, e)], ["arhiva", are(s, "arhive", `ofertare-${e}.tar.gz`)]] as const) expect(este, `${ce} ${e}`).toBe(etichete.indexOf(e) >= 2);
    // cinci instalari la rand: pe calculatorul din birou, incarcat, trec de cele 30 de secunde obisnuite
  }, 120_000);

  it("58.8 — o a doua copie în același minut: refuzată, cu ce e de făcut", () => {
    const s = server("vechi");
    // numele copiei poarta minutul: se pun dinainte cel de acum si urmatoarele doua, ca testul sa nu depinda de ceas
    const nume = bash("for i in 0 1 2; do date -d \"+$i minutes\" +%Y-%m-%d_%H%M; done").out.trim().split("\n").map((m) => `${m}_noapte_aaa0005`);
    for (const n of nume) mkdirSync(path.join(s.radacina, "copii", "noapte", n), { recursive: true });
    const r = ruleaza(s, "copie.sh", "noapte");
    expect(r.cod).not.toBe(0);
    expect(r.out + r.err).toMatch(/copia \S+_noapte_aaa0005 există deja: mai încearcă peste un minut\./);
    expect(readdirSync(path.join(s.radacina, "copii", "noapte")).sort()).toEqual([...nume].sort());
  });
});

// ------------------------------------------------------------------------------------------------ (d) + stare.sh
descrie("S34, a doua completare — (d) memory.peak la proba B; versiunile imaginilor în stare.sh", () => {
  const lucru = path.join(LUCRU, "proba");
  const peServer = (script: string, comanda: string, mediu: Record<string, string> = {}) => bash(`source "${px(path.join(PE_SERVER, script))}"; ${comanda}`, { OFERTARE_RADACINA: px(path.join(lucru, "srv")), ...mediu });

  beforeAll(() => {
    mkdirSync(path.join(lucru, "srv"), { recursive: true });
  });

  it("(d) vârful ținut de sistem pentru containerul aplicației se citește din memory.peak, dacă există", () => {
    const cgroup = path.join(lucru, "cgroup");
    mkdirSync(cgroup, { recursive: true });
    writeFileSync(path.join(cgroup, "memory.peak"), "2147483648\n");
    expect(peServer("proba-b.sh", `varf_tinut_de_sistem "${px(cgroup)}"`).out.trim()).toBe("2147483648");
    // a doua masuratoare nu scrie peste prima: valorile brute dinainte raman, cu clipa lor in nume
    const proba = path.join(lucru, "proba-pastrata");
    mkdirSync(proba, { recursive: true });
    const nume = ["server.json", "server-memorie.csv", "server-memorie.txt"];
    for (const n of nume) writeFileSync(path.join(proba, n), `prima ${n}`);
    expect(peServer("proba-b.sh", `PROBA="${px(proba)}"; pastreaza_masuratoarea_dinainte`).cod).toBe(0);
    const ramase = readdirSync(proba).sort();
    expect(ramase.length).toBe(3);
    for (const r of ramase) expect(r).toMatch(/^server-\d{4}-\d{2}-\d{2}_\d{6}(-memorie\.csv|-memorie\.txt|\.json)$/);
    expect(ramase.map((r) => text(path.join(proba, r))).sort()).toEqual(nume.map((n) => `prima ${n}`).sort());
    expect(peServer("proba-b.sh", `PROBA="${px(proba)}"; pastreaza_masuratoarea_dinainte`).cod).toBe(0);
    expect(readdirSync(proba).length).toBe(3);
    expect(text(path.join(PE_SERVER, "proba-b.sh"))).toMatch(/mkdir -p "\$PROBA"\n  pastreaza_masuratoarea_dinainte\n/);
    // pe un sistem fara acest fisier: nimic, fara eroare
    const fara = peServer("proba-b.sh", `varf_tinut_de_sistem "${px(path.join(lucru, "nu-exista"))}"`);
    expect(fara.cod, fara.err).toBe(0);
    expect(fara.out.trim()).toBe("");
  });

  it("(d) rezumatul memoriei spune și vârful ținut de sistem, lângă cel prins de citirile din două în două secunde", () => {
    const csv = path.join(lucru, "memorie.csv");
    writeFileSync(csv, ["a;8000000;5000000;1000000000;3221225472", "b;8000000;3000000;1610612736;3221225472"].join("\n") + "\n");
    const cu = peServer("proba-b.sh", `rezumat_memorie "${px(csv)}" 2147483648`);
    expect(cu.cod, cu.err).toBe(0);
    expect(cu.out).toMatch(/vârful containerului aplicației: 1536 MB din limita de 3072 MB \(50\.0 %\)\n/);
    expect(cu.out).toMatch(/vârful ținut de sistem \(memory\.peak, de la pornirea containerului\): 2048 MB din limita de 3072 MB \(66\.7 %\)\n/);
    const fara = peServer("proba-b.sh", `rezumat_memorie "${px(csv)}" ""`);
    expect(fara.out).toMatch(/vârful ținut de sistem \(memory\.peak\): nu există pe acest sistem\n/);
    const t = text(path.join(PE_SERVER, "proba-b.sh"));
    expect(t).toMatch(/memory\.peak/);
    expect(t).toMatch(/rezumat_memorie "\$memorie" "\$varf"/);
  });

  it("stare.sh arată versiunile exacte ale imaginilor care merg: baza, proxy-ul și Node-ul aplicației", () => {
    const martori = path.join(lucru, "martori-stare");
    const srv = path.join(lucru, "srv-stare");
    mkdirSync(martori, { recursive: true });
    mkdirSync(path.join(srv, "curenta", "instalare"), { recursive: true });
    mkdirSync(path.join(srv, "setari"), { recursive: true });
    writeFileSync(path.join(srv, "curenta", "instalare", "compose.yml"), text(path.join(INSTALARE, "compose.yml")));
    writeFileSync(path.join(srv, "setari", "server.env"), "ADRESA_APLICATIEI=proba.exemplu.test\nBAZA_NUME=ofertare_proba\nBAZA_UTILIZATOR=ofertare\n");
    writeFileSync(path.join(srv, "setari", "versiune.env"), "ETICHETA=abc1234\nDATA=2026-12-25T01:00:00+02:00\n");
    writeFileSync(path.join(martori, "id"), ROOT);
    writeFileSync(path.join(martori, "uptime"), "#!/usr/bin/env bash\necho '2026-12-24 18:13:00'\n");
    writeFileSync(path.join(martori, "free"), "#!/usr/bin/env bash\necho 'Mem: 7900 900 6000'\n");
    writeFileSync(path.join(martori, "systemctl"), "#!/usr/bin/env bash\nexit 0\n");
    writeFileSync(
      path.join(martori, "docker"),
      `#!/usr/bin/env bash
toate="$*"
if [[ "$toate" == *"exec -T baza postgres --version"* ]]; then echo "postgres (PostgreSQL) 17.11 (Debian 17.11-1.pgdg13+1)"
elif [[ "$toate" == *"exec -T proxy caddy version"* ]]; then echo "v2.10.2 h1:abcdefg="
elif [[ "$toate" == *"exec -T aplicatie node --version"* ]]; then echo "v24.19.0"
elif [[ "$toate" == *"/api/sanatate"* ]]; then echo '{"status":"ok"}'
fi
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
    const r = bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(PE_SERVER, "stare.sh"))}"`, { OFERTARE_RADACINA: px(srv), OFERTARE_SEMN_REPORNIRE: px(path.join(lucru, "fara-semn")) });
    expect(r.cod, r.err + r.out).toBe(0);
    expect(r.out).toMatch(/Versiunile imaginilor care merg:/);
    expect(r.out).toMatch(/baza: +postgres \(PostgreSQL\) 17\.11/);
    expect(r.out).toMatch(/proxy: +v2\.10\.2/);
    expect(r.out).toMatch(/aplicația \(Node\): +v24\.19\.0/);
    // si ultima operatie, ca sa se vada de la birou cum s-a incheiat una ramasa fara legatura
    expect(r.out).toMatch(/Ultima operație:/);
  });
});

// ------------------------------------------------------------------------------------------------ listele ordonate
describe("S34, a doua completare — listele ordonate, aceleași la birou și pe server", () => {
  it("interogările: produsele, clienții și firmele, după nume — plus o listă fixă de nume „cu probleme”, ordonată de bază", () => {
    expect(INTEROGARI.map((i) => i.titlu)).toEqual(["produse", "clienti", "firme", "nume-cu-probleme"]);
    for (const i of INTEROGARI) expect(i.sql).toMatch(/ORDER BY/);
    // doar citire: nicio comanda care scrie
    for (const i of INTEROGARI) expect(i.sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE)\b/i);
    // lista fixa are ce trebuie incercat: diacritice, cratima, apostrof, cifre, litere mari si mici
    const toate = NUME_CU_PROBLEME.join("\n");
    for (const semn of ["Ț", "ț", "ș", "ă", "â", "î", "-", "'", " "]) expect(toate).toContain(semn);
    expect(toate).toMatch(/\d/);
    expect(new Set(NUME_CU_PROBLEME).size).toBe(NUME_CU_PROBLEME.length);
    expect(NUME_CU_PROBLEME.length).toBeGreaterThanOrEqual(30);
  });

  it("rulate pe baza de test: fiecare listă își are capul ei, iar rândurile de lămurire încep cu „#”", async () => {
    const adresa = new URL(process.env.DATABASE_URL_TEST!);
    const schema = adresa.searchParams.get("schema") ?? "public";
    adresa.searchParams.delete("schema");
    const client = new pg.Client({ connectionString: adresa.toString() });
    await client.connect();
    try {
      await client.query(`SET search_path TO "${schema}"`);
      const scris = await scrieListele(client);
      expect(scris).toMatch(/^# ordonarea bazei: /m);
      for (const titlu of ["produse", "clienti", "firme", "nume-cu-probleme"]) expect(scris).toMatch(new RegExp(`^== ${titlu} \\(\\d+\\)$`, "m"));
      const probleme = scris.slice(scris.indexOf("== nume-cu-probleme")).split("\n").slice(1).filter(Boolean);
      expect(probleme).toHaveLength(NUME_CU_PROBLEME.length);
      expect([...probleme].sort()).toEqual([...NUME_CU_PROBLEME].sort());
      // ordinea e a bazei, nu a scriptului: fiecare nume e, dupa baza, cel mult egal cu urmatorul (oricare ar fi
      // ordonarea ei - a Windows-ului la birou, ICU pe server)
      const inOrdine = await client.query("SELECT bool_and(a <= b) AS ok FROM unnest($1::text[], $2::text[]) AS t(a, b)", [probleme.slice(0, -1), probleme.slice(1)]);
      expect(inOrdine.rows[0].ok).toBe(true);
    } finally {
      await client.end();
    }
  });

  it("compararea: rândurile de lămurire nu se compară; orice altă diferență se arată, cu locul și cu amândouă rândurile", () => {
    const birou = "# ordonarea bazei: Romanian_Romania.1250\n== firme (3)\nTabla\nȚiglă\nZid\n== clienti (2)\nA-B\nAb\n";
    const server = "# ordonarea bazei: und-x-icu\n== firme (3)\nTabla\nȚiglă\nZid\n== clienti (2)\nA-B\nAb\n";
    expect(comparaListe(birou, server)).toEqual({ lafel: true, diferente: [] });
    const altfel = server.replace("A-B\nAb\n", "Ab\nA-B\n");
    const r = comparaListe(birou, altfel);
    expect(r.lafel).toBe(false);
    expect(r.diferente).toEqual([
      { lista: "clienti", pozitia: 1, birou: "A-B", server: "Ab" },
      { lista: "clienti", pozitia: 2, birou: "Ab", server: "A-B" },
    ]);
    // o lista mai scurta sau lipsa nu trece drept „la fel”
    const lipsa = comparaListe(birou, "== firme (3)\nTabla\nȚiglă\nZid\n");
    expect(lipsa.lafel).toBe(false);
    expect(lipsa.diferente[0]).toMatchObject({ lista: "clienti", pozitia: 1, birou: "A-B", server: "(lipsește)" });
  });
});

// ------------------------------------------------------------------------------------------------ PDF-urile pe perechi
describe("S34, a doua completare — PDF-urile pe perechi", () => {
  it("cele trei documente hotărâte: oferta, oferta detaliată, tabelul de facturare — salvate pe perechi, birou și server", () => {
    expect(DOCUMENTE.map((d) => d.tip)).toEqual(["OFERTA", "DETALIATA", "TABEL_FACTURARE"]);
    expect(numeleFisierului(DOCUMENTE[0], "birou")).toBe("oferta-birou.pdf");
    expect(numeleFisierului(DOCUMENTE[1], "server")).toBe("oferta-detaliata-server.pdf");
    expect(numeleFisierului(DOCUMENTE[2], "server")).toBe("tabel-facturare-server.pdf");
    expect(() => numeleFisierului(DOCUMENTE[0], "altundeva")).toThrow(/birou.*server/);
  });

  it("compararea unei perechi: numărul de pagini și textul, pagină cu pagină; fiecare rând diferit e arătat, nu ascuns", () => {
    const birou = ["DEVIZ OFERTĂ\nȚiglă metalică 10 buc\nTotal 1.234,56 lei", "Pagina 2\nGenerat la 24.12.2026 10:00"];
    const lafel = comparaPerechea(birou, [...birou]);
    expect(lafel).toEqual({ pagini: { birou: 2, server: 2 }, lafel: true, diferente: [] });
    const altaOra = comparaPerechea(birou, [birou[0], "Pagina 2\nGenerat la 25.12.2026 14:30"]);
    expect(altaOra.lafel).toBe(false);
    expect(altaOra.diferente).toEqual([{ pagina: 2, randul: 2, birou: "Generat la 24.12.2026 10:00", server: "Generat la 25.12.2026 14:30" }]);
    // alt numar de pagini: se spune, si nu trece drept „la fel”
    const maiScurt = comparaPerechea(birou, [birou[0]]);
    expect(maiScurt.pagini).toEqual({ birou: 2, server: 1 });
    expect(maiScurt.lafel).toBe(false);
    // spatiile de la capete si randurile goale nu sunt diferente; restul da
    expect(comparaPerechea(["a  \n\nb"], ["a\nb"]).lafel).toBe(true);
    expect(comparaPerechea(["Țiglă"], ["Tigla"]).lafel).toBe(false);
  });

  it("parola nu se dă în linia de comandă — vine doar din mediul comenzii, ca la măsurătoare", () => {
    for (const script of ["scripts/proba/pdf-perechi.mjs", "scripts/verificari-browser/s35-adresa-publica.cjs"]) {
      const r = spawnSync(process.execPath, [path.join(SERVER, script), "descarca", "--adresa", "http://localhost:1", "--parola", "ceva"], { encoding: "utf8", env: { ...process.env, PROBA_PAROLA: "" } });
      expect(r.status, script).not.toBe(0);
      expect(r.stderr + r.stdout, script).toMatch(/[Pp]arola nu se dă în linia de comandă/);
      const sursa = text(path.join(SERVER, script));
      expect(sursa, script).toMatch(/process\.env\.PROBA_PAROLA/);
      expect(sursa, script).not.toMatch(/console\.(log|error)\([^)]*parola\b[^)]*\)/i);
    }
  });
});

// ------------------------------------------------------------------------------------------------ uneltele de la birou
descrie("S34, a doua completare — uneltele de la birou pentru S35", () => {
  const lucru = path.join(LUCRU, "birou");
  const martori = path.join(lucru, "martori");
  const setari = path.join(lucru, "ssh");
  const urme = path.join(lucru, "urme");
  const copii = path.join(lucru, "folderul de copii");
  const ruleaza = (script: string, args: string, mediu: Record<string, string> = {}) =>
    bash(`PATH="${px(martori)}:$PATH" bash "${px(path.join(DE_LA_BIROU, script))}" ${args}`, { ROOFDATA_SETARI_DIR: px(setari), MARTOR_DIR: px(urme), ...mediu });

  beforeAll(() => {
    for (const d of [martori, setari, urme, copii]) mkdirSync(d, { recursive: true });
    // schtasks, inlocuit de un martor: tine minte ce i s-a cerut si pastreaza fisierul sarcinii
    writeFileSync(
      path.join(martori, "schtasks"),
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$MARTOR_DIR/schtasks.log"
case "$1" in
  /Create)
    while (($#)); do
      if [[ "$1" == "/XML" ]]; then cp "$(cygpath -u "$2" 2> /dev/null || printf '%s' "$2")" "$MARTOR_DIR/sarcina.xml"; fi
      shift
    done
    touch "$MARTOR_DIR/sarcina-exista" ;;
  /Delete) rm -f "$MARTOR_DIR/sarcina-exista" ;;
  /Query) [[ -e "$MARTOR_DIR/sarcina-exista" ]] && echo "TaskName: sarcina de proba" ;;
esac
`,
    );
    bash(`chmod +x "${px(martori)}"/*`);
  });

  it("programeaza-tragerea: fără folderul de copii hotărât, refuză — sarcina nu se pune înaintea cheilor copiilor", () => {
    const r = ruleaza("programeaza-tragerea.sh", "pune");
    expect(r.cod).not.toBe(0);
    expect(r.err).toMatch(/cheia-copiilor\.sh/);
    expect(existsSync(path.join(urme, "schtasks.log"))).toBe(false);
  });

  it("programeaza-tragerea pune: o sarcină zilnică la 07:30, sub contul intrat, fără nicio parolă, care pornește la prima ocazie dacă ora a fost pierdută", () => {
    writeFileSync(path.join(setari, "folder_copii_roofdata_app"), `${px(copii)}\n`);
    const r = ruleaza("programeaza-tragerea.sh", "pune");
    expect(r.cod, r.err + r.out).toBe(0);
    const cerut = text(path.join(urme, "schtasks.log"));
    expect(cerut).toMatch(/^\/Create /m);
    expect(cerut).toMatch(/\/TN "?Roofdata - trage copia"?/);
    expect(cerut).toMatch(/\/XML /);
    // nicio parola si niciun cont dat in linia de comanda
    expect(cerut).not.toMatch(/\/RP|\/RU|\/P /);
    // fisierul sarcinii, in scrierea ceruta de Windows (UTF-16, cu semn de inceput)
    const octeti = readFileSync(path.join(urme, "sarcina.xml"));
    expect([octeti[0], octeti[1]]).toEqual([0xff, 0xfe]);
    const xml = octeti.toString("utf16le");
    expect(xml).toMatch(/<StartBoundary>\d{4}-\d{2}-\d{2}T07:30:00<\/StartBoundary>/);
    expect(xml).toMatch(/<ScheduleByDay>\s*<DaysInterval>1<\/DaysInterval>/);
    expect(xml).toMatch(/<StartWhenAvailable>true<\/StartWhenAvailable>/);
    expect(xml).toMatch(/<LogonType>InteractiveToken<\/LogonType>/);
    expect(xml).toMatch(/<RunLevel>LeastPrivilege<\/RunLevel>/);
    expect(xml).toMatch(/<MultipleInstancesPolicy>IgnoreNew<\/MultipleInstancesPolicy>/);
    expect(xml).toMatch(/<ExecutionTimeLimit>PT2H<\/ExecutionTimeLimit>/);
    expect(xml).not.toMatch(/<Password>/);
    // ruleaza trage-copia.sh, cu bash-ul venit cu Git, si isi tine jurnalul in folderul de copii
    expect(xml).toMatch(/<Command>[^<]*bash\.exe<\/Command>/);
    expect(xml).toMatch(/trage-copia\.sh/);
    expect(xml).toMatch(/trageri\.log/);
    expect(r.out).toMatch(/doar cât e cineva intrat în contul Windows/);
    // fisierul trecator al sarcinii nu ramane in urma
    expect(r.out).not.toMatch(/\.xml/);
  });

  it("programeaza-tragerea stare și scoate: spune dacă sarcina există și o scoate fără să atingă copiile", () => {
    const stare = ruleaza("programeaza-tragerea.sh", "stare");
    expect(stare.cod, stare.err).toBe(0);
    expect(stare.out).toMatch(/Sarcina zilnică există/);
    writeFileSync(path.join(copii, "2026-12-24_0300_noapte_abc1234.tar.gpg"), "copie\n");
    const scoate = ruleaza("programeaza-tragerea.sh", "scoate");
    expect(scoate.cod, scoate.err).toBe(0);
    expect(text(path.join(urme, "schtasks.log"))).toMatch(/^\/Delete .*\/F/m);
    expect(existsSync(path.join(copii, "2026-12-24_0300_noapte_abc1234.tar.gpg"))).toBe(true);
    expect(ruleaza("programeaza-tragerea.sh", "stare").out).toMatch(/Sarcina zilnică nu e pusă/);
    // altceva decat cele trei comenzi: refuz
    expect(ruleaza("programeaza-tragerea.sh", "sterge-tot").cod).not.toBe(0);
  });

  it("programeaza-tragerea: argumentele care încep cu „/” ajung neschimbate la Windows, iar calea fișierului e scrisă ca pentru Windows", () => {
    const t = text(path.join(DE_LA_BIROU, "programeaza-tragerea.sh"));
    expect(t).toMatch(/MSYS_NO_PATHCONV=1/);
    expect(t).toMatch(/MSYS2_ARG_CONV_EXCL=/);
    expect(t).toMatch(/cygpath -w/);
    expect(t).toMatch(/iconv -f UTF-8 -t UTF-16LE/);
    // nicio cale de pe calculatorul din birou scrisa in script: totul se afla la rulare
    expect(t).not.toMatch(/[A-Za-z]:\\\\|Program Files|ROOFDATA-COPII/);
  });

  it("capturile de pe adresa publică: cu contul de măsurătoare, cu parola citită de pe server direct în mediul comenzii", () => {
    const t = text(path.join(DE_LA_BIROU, "capturi.sh"));
    expect(t).toMatch(/proba-b\.sh parola/);
    expect(t).toMatch(/export PROBA_PAROLA/);
    expect(t).toMatch(/unset PROBA_PAROLA/);
    expect(t).toMatch(/s35-adresa-publica\.cjs/);
    expect(t).toMatch(/https:\/\/\$adresa/);
    // parola nu ajunge in linia de comanda a niciunui program si nu se afiseaza
    expect(t).not.toMatch(/node [^\n]*\$PROBA_PAROLA/);
    expect(t).not.toMatch(/spune [^\n]*PROBA_PAROLA/);
    const fara = ruleaza("capturi.sh", "");
    expect(fara.cod).not.toBe(0);
    expect(fara.err).toMatch(/folosire: capturi\.sh/);
    const script = text(path.join(SERVER, "scripts/verificari-browser/s35-adresa-publica.cjs"));
    // pagina de intrare si o oferta, la lat si la 390 px; pagina „Server și copii” nu e a acestui cont
    expect(script).toMatch(/390/);
    expect(script).toMatch(/intrare/);
    expect(script).toMatch(/oferta/);
    expect(script).not.toMatch(/zona-tehnica\/server/);
  });

  it("perechile: PDF-urile și listele se fac la birou pe instanța de test și pe server prin adresa lui, apoi se compară", () => {
    const t = text(path.join(DE_LA_BIROU, "perechi.sh"));
    expect(t).toMatch(/perechea-de-la-birou\.mjs/);
    expect(t).toMatch(/pdf-perechi\.mjs" descarca/);
    expect(t).toMatch(/pdf-perechi\.mjs" compara/);
    expect(t).toMatch(/liste-ordonate\.sh/);
    expect(t).toMatch(/liste-ordonate\.mjs" compara/);
    expect(t).toMatch(/proba-b\.sh parola/);
    expect(t).not.toMatch(/node [^\n]*\$PROBA_PAROLA/);
    const fara = ruleaza("perechi.sh", "");
    expect(fara.cod).not.toBe(0);
    expect(fara.err).toMatch(/folosire: perechi\.sh/);
    // pe server, listele se scot din containerul aplicatiei, cu acelasi script ca la birou - doar citire
    const peServer = text(path.join(PE_SERVER, "liste-ordonate.sh"));
    expect(peServer).toMatch(/compunere exec -T aplicatie node scripts\/proba\/liste-ordonate\.mjs/);
    expect(peServer).not.toMatch(/ca_operatie/);
    // la birou: pe o schema cu „test” in nume, facuta pentru rulare si stearsa la sfarsit - niciodata baza de lucru
    const birou = text(path.join(SERVER, "scripts/proba/perechea-de-la-birou.mjs"));
    expect(birou).toMatch(/cuInstantaDeProba/);
    const instanta = text(path.join(SERVER, "scripts/proba/instanta-de-proba.mjs"));
    expect(instanta).toMatch(/Refuz: baza nu are „test” în nume/);
    expect(instanta).toMatch(/DROP SCHEMA IF EXISTS/);
  });

  it("pe-server.sh primește scripturile noi; README-ul le trece în ordinea de rulare", () => {
    const readme = text(path.join(INSTALARE, "README.md"));
    for (const nume of ["liste-ordonate.sh", "capturi.sh", "perechi.sh", "programeaza-tragerea.sh", "ultima-operatie", "versiuni-nepornite", "memory.peak"]) expect(readme, nume).toContain(nume);
    expect(readme).toMatch(/nu depind de legătur/);
  });
});
