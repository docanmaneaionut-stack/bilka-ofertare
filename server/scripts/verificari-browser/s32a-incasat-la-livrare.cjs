// S32, oprirea 1 (docs/MODIFICARI-S32.md v1.3, M22 si V14; „Decizii la planul S32” pct. 5), pe instanta de test,
// pe BAZA DE TEST (datele lasate de tests/com-s32a.test.ts: comenzile „Probă S32a Browser” - numerar (da), transfer
// bancar (nu), CEC (necompletat); oferta „Probă S32a Bara”):
//   M22 - in Zona tehnica -> Referinte, coloana „Se încasează la livrare” (da / nu / necompletat) doar pe randurile
//         „metoda_plata”; redenumirea unei metode folosite e refuzata, cu numarul de comenzi; fisa soferului
//         (ecran si PDF) citeste bifa, nu numele: da -> „De încasat … · metoda”, mare; nu -> „Rest … — nu se
//         încasează la livrare”; necompletat -> „De încasat … · metoda”, mare („Decizii la planul S32” pct. 9: unde
//         softul nu stie, fisa scrie si numele metodei); bifa schimbata ajunge pe fisa.
//   V14 - pe telefon, bara fixa a paginii ofertei nu mai iese din latimea ecranului.
// Desktop si 390 px. Folosire: node s32a-incasat-la-livrare.cjs <adresa> <parola> <folder-capturi>
const fs = require("fs");
const path = require("path");
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s32a@exemplu.local";
const NUMERAR = "numerar";
const CARD = "card";
const TRANSFER = "transfer bancar (OP)";
const COLOANA = "Se încasează la livrare";
const REFERINTE = "/zona-tehnica/referinte/optiuni-liste";

(async () => {
  const browser = await porneste();
  const AG = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, CAPTURI);
  const AD = await conectat(browser, BAZA, `admin1${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu Admin general si cu Administratorul firmei de test", AG.ok && AD.ok);

  const q = (o) => new URLSearchParams(o).toString();
  const latimi = (ses) => ses.page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth }));
  // aceeasi captura pe desktop si pe telefon (390 px, fara reincarcarea paginii)
  const capt = async (ses, nume, pregateste) => {
    if (pregateste) await pregateste();
    await ses.captura(nume);
    await ses.page.setViewport({ width: 390, height: 844 });
    await pauza(500);
    if (pregateste) await pregateste();
    await ses.captura(`${nume}-390`);
    const l = await latimi(ses);
    await ses.page.setViewport({ width: 1366, height: 900 });
    await pauza(400);
    return l;
  };

  // ============================ Referinte: coloana „Se încasează la livrare”
  const deschideReferinte = async () => {
    await AG.page.goto(`${BAZA}${REFERINTE}`, { waitUntil: "networkidle0" });
    await AG.page.waitForSelector("table.tabel.editabil tbody tr", { timeout: 20000 });
    await pauza(800);
  };
  const randuri = () =>
    AG.page.evaluate((col) =>
      [...document.querySelectorAll("table.tabel.editabil tbody tr")]
        .filter((r) => r.querySelector('[aria-label="Valoare"]'))
        .map((r) => {
          const bifa = r.querySelector(`select[aria-label="${col}"]`);
          return { lista: r.querySelector('[aria-label="Lista"]').value, valoare: r.querySelector('[aria-label="Valoare"]').value, bifa: bifa ? bifa.selectedOptions[0].textContent : null, nou: [...r.querySelectorAll("button")].some((b) => b.textContent.trim() === "Adaugă") };
        }),
      COLOANA,
    );
  const randul = async (valoare) =>
    (
      await AG.page.evaluateHandle(
        (val) => [...document.querySelectorAll("table.tabel.editabil tbody tr")].find((r) => r.querySelector('[aria-label="Lista"]')?.value === "metoda_plata" && r.querySelector('[aria-label="Valoare"]')?.value === val) ?? null,
        valoare,
      )
    ).asElement();
  const inCadru = (valoare) => async () => {
    await AG.page.evaluate((val) => [...document.querySelectorAll('table.tabel.editabil tbody tr [aria-label="Valoare"]')].find((i) => i.value === val)?.scrollIntoView({ block: "center" }), valoare);
    await pauza(300);
  };
  const salveaza = async (rand) => {
    await (await rand.$("button")).click();
    await pauza(1500);
  };
  const puneBifa = async (valoare, stare) => {
    const rand = await randul(valoare);
    await (await rand.$(`select[aria-label="${COLOANA}"]`)).select(stare);
    await pauza(300);
    await salveaza(rand);
  };
  const bifaDinBaza = async (valoare) => ((await AG.api("/api/adm/cat/referinte/optiuni-liste")).randuri ?? []).find((r) => r.lista === "metoda_plata" && r.valoare === valoare)?.incasatLaLivrare;

  await deschideReferinte();
  let r = await randuri();
  const cap = await AG.page.evaluate(() => [...document.querySelectorAll("table.tabel.editabil thead th")].map((th) => th.textContent.trim()));
  v.verifica("M22: tabelul listelor de opțiuni are coloana „Se încasează la livrare”", cap.includes(COLOANA), cap.join(" | "));
  const bifa = (valoare) => r.find((x) => x.lista === "metoda_plata" && x.valoare === valoare)?.bifa;
  v.verifica("M22: la pornire — numerar: da · card: nu · transfer bancar (OP): nu", bifa(NUMERAR) === "da" && bifa(CARD) === "nu" && bifa(TRANSFER) === "nu", `${bifa(NUMERAR)} / ${bifa(CARD)} / ${bifa(TRANSFER)}`);
  v.verifica("M22: o metodă adăugată fără bifă e „necompletat”", bifa("CEC") === "necompletat", String(bifa("CEC")));
  const alteListe = r.filter((x) => x.lista !== "metoda_plata" && !x.nou);
  v.verifica("M22: la celelalte liste celula e goală — nimic de completat", alteListe.length > 0 && alteListe.every((x) => x.bifa === null), `${alteListe.length} rânduri din alte liste`);
  const latRef = await capt(AG, "a-01-m22-referinte-coloana-se-incaseaza-la-livrare", inCadru(NUMERAR));
  v.verifica("telefon (390 px): tabelul din Referințe se derulează în caseta lui, pagina nu iese din ecran", latRef.pagina <= latRef.ecran + 1, JSON.stringify(latRef));

  // redenumirea unei metode folosite: refuzata, cu numarul de comenzi
  const randNumerar = await randul(NUMERAR);
  await scrieIn(AG.page, await randNumerar.$('[aria-label="Valoare"]'), "cash");
  await salveaza(randNumerar);
  const refuz = await AG.page.evaluate(() => [...document.querySelectorAll("table.tabel.editabil tbody td")].map((td) => td.innerText.trim()).find((t) => t.includes("Metoda e folosită")) ?? "");
  v.verifica("M22: redenumirea lui „numerar” e refuzată — softul spune pe câte comenzi e folosită și ce e de făcut", /^Metoda e folosită pe (o comandă|\d+ (de )?comenzi): dezactiveaz-o și adaugă alta\.$/.test(refuz), refuz);
  v.verifica("M22: după refuz, metoda se numește tot „numerar”", (await bifaDinBaza(NUMERAR)) === true && (await bifaDinBaza("cash")) === undefined);
  await AG.captura("a-02-m22-redenumirea-unei-metode-folosite-refuzata");
  await deschideReferinte();

  // ============================ fisa soferului: cele trei cazuri, din bifa
  const comenzi = ((await AD.api(`/api/comenzi?${q({ q: "Probă S32a Browser" })}`)).comenzi ?? []).slice().sort((a, b) => a.numarComplet.localeCompare(b.numarComplet));
  if (comenzi.length !== 3) throw new Error(`asteptam 3 comenzi „Probă S32a Browser”, sunt ${comenzi.length} - ruleaza intai tests/com-s32a.test.ts`);
  const dupaMetoda = (m) => comenzi.find((c) => c.metodaPlata === m);
  const ordine = [dupaMetoda(NUMERAR), dupaMetoda(TRANSFER), dupaMetoda("CEC")];
  const fisa = async () => {
    await AD.page.goto(`${BAZA}/comenzi/fisa-soferului?c=${ordine.map((c) => c.id).join(",")}`, { waitUntil: "networkidle0" });
    await AD.page.waitForSelector(".incasare-fisa", { timeout: 20000 });
    await pauza(600);
    return AD.page.evaluate(() => [...document.querySelectorAll(".incasare-fisa")].map((p) => ({ text: p.innerText.replace(/\s+/g, " ").trim(), mare: Boolean(p.querySelector(".numar-mare")) })));
  };
  const jos = async () => {
    await AD.page.evaluate(() => document.querySelector(".incasare-fisa")?.scrollIntoView({ block: "center" }));
    await pauza(300);
  };
  let f = await fisa();
  v.verifica("M22, fișa șoferului — „da” (numerar): „De încasat: 12.400,00 lei · numerar”, mare", f[0]?.text === "De încasat: 12.400,00 lei · numerar" && f[0].mare, JSON.stringify(f[0]));
  v.verifica("M22, fișa șoferului — „nu” (transfer bancar): „Rest: 12.400,00 lei · transfer bancar (OP) — nu se încasează la livrare”, fără evidențiere", f[1]?.text === "Rest: 12.400,00 lei · transfer bancar (OP) — nu se încasează la livrare" && !f[1].mare, JSON.stringify(f[1]));
  v.verifica("M22 (pct. 9), fișa șoferului — necompletat (CEC): „De încasat: 12.400,00 lei · CEC”, mare, cu numele metodei", f[2]?.text === "De încasat: 12.400,00 lei · CEC" && f[2].mare, JSON.stringify(f[2]));
  const latFisa = await capt(AD, "a-03-m22-fisa-soferului-da-nu-necompletat", jos);
  v.verifica("telefon (390 px): fișa șoferului nu iese din ecran", latFisa.pagina <= latFisa.ecran + 1, JSON.stringify(latFisa));
  const pdf = async (nume) => {
    const raspuns = await AD.page.evaluate(async (ids) => {
      const x = await fetch("/api/comenzi/fisa-soferului/pdf", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comenzi: ids }) });
      const b = new Uint8Array(await x.arrayBuffer());
      let s = "";
      for (let i = 0; i < b.length; i += 1) s += String.fromCharCode(b[i]);
      return { status: x.status, tip: x.headers.get("content-type"), date: btoa(s) };
    }, ordine.map((c) => c.id));
    if (raspuns.status === 200 && CAPTURI) fs.writeFileSync(path.join(CAPTURI, `${nume}.pdf`), Buffer.from(raspuns.date, "base64"));
    return raspuns;
  };
  const p1 = await pdf("a-03-m22-fisa-soferului-da-nu-necompletat");
  v.verifica("M22: PDF-ul fișei șoferului se generează (salvat lângă capturi)", p1.status === 200 && /pdf/.test(p1.tip ?? ""));

  // ============================ bifa schimbata din Referinte ajunge pe fisa
  await puneBifa("CEC", "da");
  v.verifica("M22: Admin general pune „da” la CEC — se salvează", (await bifaDinBaza("CEC")) === true);
  r = await randuri();
  v.verifica("M22: după salvare, rândul CEC arată „da”", r.find((x) => x.valoare === "CEC")?.bifa === "da");
  await capt(AG, "a-04-m22-referinte-cec-trecut-pe-da", inCadru("CEC"));
  f = await fisa();
  v.verifica("M22, fișa șoferului — CEC trecut pe „da”: „De încasat: 12.400,00 lei · CEC”, mare", f[2]?.text === "De încasat: 12.400,00 lei · CEC" && f[2].mare, JSON.stringify(f[2]));
  await jos();
  await AD.captura("a-05-m22-fisa-soferului-cec-se-incaseaza-la-livrare");

  // regula nu mai tine de nume: „numerar” trecut pe „nu” apare „nu se încasează la livrare”; apoi inapoi pe „da”
  await puneBifa(NUMERAR, "nu");
  f = await fisa();
  v.verifica("M22: regula nu mai ține de nume — cu „nu” pe rândul „numerar”, fișa scrie „Rest: … · numerar — nu se încasează la livrare”", f[0]?.text === "Rest: 12.400,00 lei · numerar — nu se încasează la livrare" && !f[0].mare, JSON.stringify(f[0]));
  await jos();
  await AD.captura("a-06-m22-fisa-soferului-numerar-trecut-pe-nu");
  const p2 = await pdf("a-06-m22-fisa-soferului-numerar-trecut-pe-nu");
  v.verifica("M22: PDF-ul fișei cu „numerar” pe „nu” se generează (fără căsuța „bani” la „Predat”)", p2.status === 200);
  await puneBifa(NUMERAR, "da");
  await puneBifa("CEC", "necompletat");
  v.verifica("M22: bifele puse înapoi — numerar: da · CEC: necompletat", (await bifaDinBaza(NUMERAR)) === true && (await bifaDinBaza("CEC")) === null);
  f = await fisa();
  v.verifica("M22: fișa e din nou ca la început", f[0]?.text === "De încasat: 12.400,00 lei · numerar" && f[2]?.text === "De încasat: 12.400,00 lei · CEC");

  // ============================ V14: bara fixa a ofertei pe telefon
  const oferta = ((await AD.api(`/api/oferte?${q({ q: "Probă S32a Bara" })}`)).oferte ?? [])[0];
  if (!oferta) throw new Error("oferta „Probă S32a Bara” lipseste - ruleaza intai tests/com-s32a.test.ts");
  const bara = () =>
    AD.page.evaluate(() => {
      const b = document.querySelector(".oferta-fix").getBoundingClientRect();
      return { pagina: document.documentElement.scrollWidth, ecran: document.documentElement.clientWidth, stanga: Math.round(b.left), dreapta: Math.round(b.right) };
    });
  await AD.telefon();
  await AD.page.goto(`${BAZA}/oferte/${oferta.id}`, { waitUntil: "networkidle0" });
  await AD.page.waitForSelector(".oferta-fix", { timeout: 20000 });
  await pauza(1500);
  const peTelefon = await bara();
  v.verifica("V14: pe telefon (390 px), pagina ofertei nu mai iese din ecran", peTelefon.pagina <= peTelefon.ecran, JSON.stringify(peTelefon));
  v.verifica("V14: bara fixă a ofertei ține exact cât ecranul (de la 0 la 390)", peTelefon.stanga === 0 && peTelefon.dreapta === peTelefon.ecran, JSON.stringify(peTelefon));
  await AD.captura("a-07-v14-bara-ofertei-pe-telefon-390");
  for (const fila of ["date-generale", "preturi"]) {
    await AD.page.evaluate((h) => {
      window.location.hash = h;
    }, fila);
    await pauza(1200);
    const l = await bara().catch(() => null);
    v.verifica(`V14: la fel în fila „${fila}”`, Boolean(l) && l.pagina <= l.ecran, JSON.stringify(l));
  }
  await AD.desktop();
  await AD.page.goto(`${BAZA}/oferte/${oferta.id}`, { waitUntil: "networkidle0" });
  await AD.page.waitForSelector(".oferta-fix", { timeout: 20000 });
  await pauza(1200);
  const peDesktop = await bara();
  v.verifica("V14: pe desktop bara a rămas cum era (nimic nu iese din pagină)", peDesktop.pagina <= peDesktop.ecran, JSON.stringify(peDesktop));

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
