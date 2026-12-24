// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4, M3; „Decizii la planul S34” pct. 12), pe instanta de test, pe BAZA DE
// TEST (conturile lasate de tests/adm-s34b.test.ts): pagina „Server și copii” din Zona tehnica.
//   - doar Admin general: legatura din meniu, pagina, raspunsul serverului; Administratorul firmei nu are legatura,
//     nu ajunge la pagina prin adresa si primeste 403 de la server;
//   - partea „Server”: versiunea, ora serverului, de cand merge, spatiul liber;
//   - partea „Copii”, in doua feluri, dupa cum e pornita instanta de test:
//       fara STARE_DIR (ca la birou)  -> „Pe această instalare copiile automate nu sunt pornite.”;
//       cu STARE_DIR                  -> cele trei locuri: copie proaspata (fara semn), copie mai veche de 36 de ore
//                                        (semnul rosu) cu o esuata mai noua, loc fara nicio copie; „Reîncarcă”
//                                        aduce starea noua. Fisierele de stare de proba le scrie scriptul, in
//                                        folderul dat (acelasi cu STARE_DIR al instantei de test).
//   - nicio cale de pe disc pe pagina; la 390 px pagina nu iese din latimea ecranului.
// Desktop si 390 px. Folosire: node s34b-server-si-copii.cjs <adresa> <parola> <folder-capturi> [folder-stare]
const fs = require("fs");
const path = require("path");
const { pauza, asteapta, verificari, porneste, conectat } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI, STARE] = process.argv.slice(2);
const v = verificari();
const S = "-s34b@exemplu.local";
const PAGINA = "/zona-tehnica/server";
const FARA_COPII = "Pe această instalare copiile automate nu sunt pornite.";
const SEMN = "● mai veche de 36 de ore";
const inUrma = (ore) => new Date(Date.now() - ore * 3_600_000).toISOString();

(async () => {
  if (STARE) {
    // starea de proba: locul 1 proaspat; locul 2 vechi, cu o incercare esuata mai noua; locul 3 fara nicio copie
    fs.mkdirSync(STARE, { recursive: true });
    fs.writeFileSync(path.join(STARE, "loc1.stare"), `${inUrma(27)};reusita;155000000\n${inUrma(3)};reusita;156123456\n`);
    fs.writeFileSync(path.join(STARE, "loc2.stare"), `${inUrma(50)};reusita;155000000\n${inUrma(2)};esuata;0\n`);
    fs.rmSync(path.join(STARE, "loc3.stare"), { force: true });
  }
  const browser = await porneste();
  const AG = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  const AD = await conectat(browser, BAZA, `administrator${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu Admin general si cu Administratorul firmei de test", AG.ok && AD.ok);

  const text = (ses) => ses.page.evaluate(() => document.querySelector("main")?.innerText ?? document.body.innerText);
  const randuri = (ses, parte) =>
    ses.page.evaluate((p) => [...document.querySelectorAll(`section[aria-label="${p}"] .server-rand`)].map((r) => ({ eticheta: r.querySelector("dt").innerText.trim(), valoare: r.querySelector("dd").innerText.replace(/\s+/g, " ").trim() })), parte);
  const latimi = (ses) => ses.page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth }));

  // ---- Admin general: legatura din meniu duce la pagina
  await AG.mergi("/zona-tehnica", "nav");
  const legatura = await AG.page.$(`a[href="${PAGINA}"]`);
  v.verifica("Admin general: legătura „Server și copii” e în meniul Zonei tehnice", !!legatura && (await AG.page.evaluate((a) => a.innerText.trim(), legatura)) === "Server și copii");
  if (legatura) await legatura.click();
  v.verifica("clicul pe legătură deschide pagina", await asteapta(async () => (await AG.page.$('section[aria-label="Server"] .server-rand')) !== null && AG.page.url().endsWith(PAGINA)));
  await pauza(500);

  // ---- partea „Server”
  const server = await randuri(AG, "Server");
  v.verifica("„Server”: versiunea, ora, de când merge, spațiul liber — în această ordine", JSON.stringify(server.map((r) => r.eticheta)) === JSON.stringify(["Versiunea softului", "Ora serverului", "Merge de", "Spațiu liber pe disc"]), server.map((r) => `${r.eticheta}: ${r.valoare}`).join(" | "));
  const dupa = (e) => server.find((r) => r.eticheta === e)?.valoare ?? "";
  v.verifica("ora serverului e scrisă ca dată și oră românești", /^\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(dupa("Ora serverului")), dupa("Ora serverului"));
  v.verifica("„Merge de”: o durată în cuvinte și clipa pornirii", /(minut|oră|ore|zi|zile|secund)/.test(dupa("Merge de")) && /din \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/.test(dupa("Merge de")), dupa("Merge de"));
  v.verifica("spațiul liber: „X din Y”, în GB sau MB", /^[\d.,]+ (GB|MB|TB) din [\d.,]+ (GB|MB|TB)$/.test(dupa("Spațiu liber pe disc")), dupa("Spațiu liber pe disc"));
  v.verifica("versiunea e scrisă (commitul sau „dezvoltare”)", dupa("Versiunea softului").length > 3, dupa("Versiunea softului"));

  // ---- partea „Copii”
  const totText = await text(AG);
  if (!STARE) {
    v.verifica("fără fișiere de stare (ca la birou): „Pe această instalare copiile automate nu sunt pornite.”", totText.includes(FARA_COPII) && (await randuri(AG, "Copii")).length === 0);
    v.verifica("niciun semn roșu pe pagină", !totText.includes(SEMN));
  } else {
    const copii = await randuri(AG, "Copii");
    v.verifica("cu fișiere de stare: cele trei locuri, în ordine", JSON.stringify(copii.map((r) => r.eticheta)) === JSON.stringify(["Locul 1 — pe server", "Locul 2 — calculatorul din birou", "Locul 3 — al treilea loc"]), copii.map((r) => `${r.eticheta}: ${r.valoare}`).join(" | "));
    v.verifica("locul 1, copie de acum 3 ore: mărimea ei, fără semn roșu", /148,9 MB/.test(copii[0]?.valoare ?? "") && !(copii[0]?.valoare ?? "").includes(SEMN), copii[0]?.valoare);
    v.verifica("locul 2, ultima reușită de acum 50 de ore: semnul roșu „mai veche de 36 de ore”", (copii[1]?.valoare ?? "").includes(SEMN), copii[1]?.valoare);
    v.verifica("locul 2: încercarea eșuată, mai nouă decât ultima reușită, e arătată", /eșuat/i.test(copii[1]?.valoare ?? ""), copii[1]?.valoare);
    v.verifica("locul 3, fără nicio copie: „Nicio copie până acum.”, fără semn", (copii[2]?.valoare ?? "") === "Nicio copie până acum.", copii[2]?.valoare);
    const culoare = await AG.page.evaluate(() => {
      const [r, g, b] = (getComputedStyle(document.querySelector(".semn-copie-veche")).color.match(/\d+/g) ?? []).map(Number);
      return { r, g, b };
    });
    v.verifica("semnul e roșu", culoare.r > 150 && culoare.g < 100 && culoare.b < 100, JSON.stringify(culoare));
    v.verifica("textul „nu sunt pornite” nu apare când copiile sunt pornite", !totText.includes(FARA_COPII));
  }
  v.verifica("nicio cale de pe disc și nicio setare pe pagină", !/[A-Z]:\\|\/srv\/|\/home\/|data-test|DATABASE_URL|postgresql:/i.test(totText));

  // ---- capturile: ecran lat si 390 px
  const nume = STARE ? "s34b-server-cu-copii" : "s34b-server-fara-copii";
  await AG.captura(nume, true);
  await AG.telefon();
  await pauza(600);
  await AG.captura(`${nume}-390`, true);
  const l = await latimi(AG);
  v.verifica("la 390 px pagina nu iese din lățimea ecranului", l.pagina <= l.ecran + 1, `${l.pagina} / ${l.ecran}`);
  const peColoana = await AG.page.evaluate(() => {
    const r = document.querySelector(".server-rand");
    return r.querySelector("dd").getBoundingClientRect().top >= r.querySelector("dt").getBoundingClientRect().bottom - 1;
  });
  v.verifica("la 390 px valoarea stă sub etichetă (o coloană)", peColoana);
  await AG.desktop();
  await pauza(400);

  // ---- „Reîncarcă” aduce starea noua, fara reincarcarea paginii
  if (STARE) {
    fs.writeFileSync(path.join(STARE, "loc3.stare"), `${inUrma(1)};reusita;156123456\n`);
    for (const b of await AG.page.$$("button")) if ((await AG.page.evaluate((x) => x.innerText.trim(), b)) === "Reîncarcă") await b.click();
    const adus = await asteapta(async () => ((await randuri(AG, "Copii"))[2]?.valoare ?? "").includes("148,9 MB"), 5000);
    v.verifica("„Reîncarcă”: locul 3 arată copia apărută între timp", adus, (await randuri(AG, "Copii"))[2]?.valoare);
    fs.rmSync(path.join(STARE, "loc3.stare"), { force: true });
  }

  // ---- Administratorul firmei: nici legatura, nici pagina, nici raspunsul serverului
  await AD.mergi("/zona-tehnica", "nav");
  v.verifica("Administratorul firmei: legătura „Server și copii” nu e în meniu", (await AD.page.$(`a[href="${PAGINA}"]`)) === null);
  await AD.mergi(PAGINA, "nav");
  const textAd = await text(AD);
  v.verifica("Administratorul firmei, prin adresă: pagina nu i se arată", !textAd.includes("Versiunea softului") && !textAd.includes("Spațiu liber"));
  const raspuns = await AD.api("/api/adm/server");
  v.verifica("Administratorul firmei: serverul refuză (403)", raspuns.status === 403 && raspuns.versiune === undefined, `status ${raspuns.status}`);
  const raspunsAg = await AG.api("/api/adm/server");
  v.verifica("Admin general: serverul răspunde (200), fără căi de pe disc", raspunsAg.status === 200 && !/[A-Z]:\\\\|data-test|\/srv\//i.test(JSON.stringify(raspunsAg)), `status ${raspunsAg.status}`);

  await browser.close();
  process.exit(v.sumar() ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
