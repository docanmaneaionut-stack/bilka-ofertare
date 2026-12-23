// S33, oprirea 3 - MODIFICAREA M21 (d) „salt mare de total după o cantitate schimbată” (docs/MODIFICARI-S33.md v1.3;
// „Decizii la planul S33” pct. 4, 5 si 8). Verifica in browser, pe instanta de test:
//   - cu pagina DERULATA in clipa schimbarii: o cantitate care era completata, schimbata peste prag, aduce mesajul
//     in zona fixa de sus a paginii - se masoara pozitia lui (e in ecran, intreg, cu butoanele), nu doar prezenta;
//   - textul: „Totalul a crescut cu N % după ultima schimbare — <rândul>: 14 → 140 buc (T0 → T1 lei). Verifică
//     rândul.”, cu T0 si T1 = totalurile din capul paginii (si din server), N = procentul rotunjit;
//   - salvarea pleaca pe loc la iesirea din casuta (nu dupa 0,6 s); la randul nou ramane cea automata;
//   - „Du-mă la rând” duce la casuta (in ecran, sub randurile fixe, cu cursorul in ea); corectarea inchide mesajul;
//     „E corect” il inchide; al doilea salt il inlocuieste pe primul; scaderea („Totalul a scăzut cu …”);
//   - sub prag, rand nou si stergere: nimic;
//   - pragul e citit din date: schimbat de Admin general in Referinte se aplica; randul dezactivat opreste mesajul;
//   - oferta cu tinta „total cu TVA în lei”: mesajul despre costul de achizitie, cu totalul neschimbat;
//   - la fel in ciorna; la plecarea din pagina mesajul dispare (nu se tine minte);
//   - desktop si 390 px (prima captura e cea de telefon).
// Datele: tests/ofe-s33d.test.ts („Salt S33d”, „Salt Total Fix S33d”). Fara parole aici.
// Folosire: node s33d-salt-total.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");

const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
if (!BAZA || !PAROLA) {
  console.error("Folosire: node s33d-salt-total.cjs <adresa> <parola> <folder-capturi>");
  process.exit(2);
}
const S = "-s33d@exemplu.local";
const REF = "/api/adm/cat/referinte/optiuni-liste";

(async () => {
  const v = verificari();
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  const G = await conectat(browser, BAZA, `admin-general${S}`, PAROLA, null);
  v.verifica("conectat (agentul și Admin general)", A.ok && G.ok);
  const page = A.page;

  const baniS = (s) => Math.round(Number(s) * 100);
  const ro = (bani) => {
    const [i, z] = (Math.abs(bani) / 100).toFixed(2).split(".");
    return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${z}`;
  };
  const procent = (inainte, dupa) => Math.round((Math.abs(dupa - inainte) / inainte) * 100);
  const oferta = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  // ofertele de proba, dupa tinta (cautarea dupa nume le gaseste pe amandoua)
  const deProba = async () => {
    const gasite = (await A.api("/api/oferte?q=S33d")).oferte ?? [];
    return Promise.all(gasite.map(async (o) => ({ id: o.id, d: await oferta(o.id) })));
  };
  const sume = async (id) => {
    const t = (await oferta(id)).preturi.rezultat.totaluri;
    return { total: baniS(t.documentTotalLei), cost: baniS(t.achizitieContLeiCuTva) };
  };

  // salvarile produselor, cu clipa plecarii
  const salvari = [];
  page.on("request", (r) => {
    if (r.method() === "PUT" && /\/api\/oferte\/[^/]+\/produse$/.test(new URL(r.url()).pathname)) salvari.push(Date.now());
  });

  const stare = () =>
    page.evaluate(() => {
      const text = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
      const cutie = (e) => {
        const q = e.getBoundingClientRect();
        return { sus: Math.round(q.top), jos: Math.round(q.bottom), st: Math.round(q.left), dr: Math.round(q.right) };
      };
      const b = document.querySelector(".banda-salt");
      const fix = document.querySelector(".oferta-fix");
      const a = document.activeElement;
      return {
        banda: b ? { text: text(b.querySelector(".banda-salt-text")), tari: [...b.querySelectorAll("strong")].map(text), ...cutie(b), inFix: Boolean(fix && fix.contains(b)), butoane: [...b.querySelectorAll("button")].map((x) => ({ text: text(x), ...cutie(x) })), fundal: getComputedStyle(b).backgroundColor } : null,
        nrBenzi: document.querySelectorAll(".banda-salt").length,
        scroll: Math.round(window.scrollY),
        fixJos: Math.round(fix?.getBoundingClientRect().bottom ?? 0),
        ecran: { lat: document.documentElement.clientWidth, inalt: window.innerHeight },
        paginaLat: document.documentElement.scrollWidth,
        total: text(document.querySelector("button.total-buton strong.total-oferta")),
        salvare: text(document.querySelector(".rand-oferta-dreapta .stare-salvare")),
        activ: a && a.dataset && a.dataset.saltLoc !== undefined ? { loc: a.dataset.saltLoc, valoare: a.value, ...cutie(a) } : null,
      };
    });
  const totalDinCap = (s) => baniS(s.total.replace(/[^\d,]/g, "").replace(",", "."));
  // mesajul e in ecran: intreg, in zona fixa de sus, cu butoanele la vedere, fara sa lateasca pagina
  const inEcran = (s) => Boolean(s.banda) && s.banda.inFix && s.banda.sus >= 0 && s.banda.jos <= s.ecran.inalt && s.banda.st >= 0 && s.banda.dr <= s.ecran.lat && s.paginaLat <= s.ecran.lat && s.banda.butoane.length === 2 && s.banda.butoane.every((b) => b.sus >= s.banda.sus && b.jos <= s.banda.jos + 1 && b.st >= 0 && b.dr <= s.ecran.lat);
  const unde = (s) => JSON.stringify({ scroll: s.scroll, banda: s.banda ? [s.banda.sus, s.banda.jos, s.banda.st, s.banda.dr] : null, fixJos: s.fixJos, ecran: s.ecran, paginaLat: s.paginaLat, butoane: s.banda?.butoane.map((b) => `${b.text}:${b.st}-${b.dr}`) });

  // casuta de cantitate dintr-o rubrica, dupa valoarea ei de acum
  const casuta = async (rubrica, valoare, extra = "") => {
    const h = await page.evaluateHandle((r, val, x) => [...document.querySelectorAll(`[data-rubrica="${r}"] input[data-salt-loc]${x}`)].find((c) => c.value === val) ?? null, rubrica, valoare, extra);
    return h.asElement();
  };
  const date = (h) => h.evaluate((e) => ({ loc: e.dataset.saltLoc, nume: e.dataset.saltNume, um: e.dataset.saltUm, valoare: e.value }));
  // scrie in casuta (adusa in mijlocul ecranului) si iese din ea cu Tab; intoarce clipa iesirii
  const schimba = async (h, valoare) => {
    await h.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await pauza(150);
    await scrieIn(page, h, valoare);
    const t = Date.now();
    await page.keyboard.press("Tab");
    return t;
  };
  const bandaApare = () => asteapta(async () => (await stare()).banda !== null, 6000);
  const bandaDispare = () => asteapta(async () => (await stare()).banda === null, 6000);
  const salvat = () => asteapta(async () => (await stare()).salvare === "salvat", 8000);
  const butonBanda = async (nume) => {
    const h = await page.evaluateHandle((n) => [...document.querySelectorAll(".banda-salt button")].find((b) => b.textContent.trim().startsWith(n)) ?? null, nume);
    await h.asElement().click();
    await pauza(500);
  };
  const deschide = async (id) => {
    await A.mergi(`/oferte/${id}#produse`, ".rand-oferta h1");
    await page.waitForSelector('[data-rubrica="standard"] input[data-salt-loc]', { timeout: 20000 });
    await pauza(900);
  };

  // ------------------------------------------------------------------ datele
  const proba = await deProba();
  const A1 = proba.find((x) => x.d.tinta.tip !== "TOTAL_CU_TVA_LEI" && x.d.status !== "CIORNA");
  const B1 = proba.find((x) => x.d.tinta.tip === "TOTAL_CU_TVA_LEI");
  v.verifica("datele de probă: „Salt S33d” (ținta pe adaos) și „Salt Total Fix S33d” (ținta „total cu TVA în lei”), cu pragul 20 din bază", Boolean(A1 && B1) && A1.d.pragSaltTotal === 20 && A1.d.tinta.tip !== "TOTAL_CU_TVA_LEI" && B1.d.tinta.tip === "TOTAL_CU_TVA_LEI", JSON.stringify({ gasite: proba.length, a: A1?.d.tinta, b: B1?.d.tinta, prag: A1?.d.pragSaltTotal }));
  if (!A1 || !B1) {
    await browser.close();
    process.exit(v.sumar() > 0 ? 1 : 2);
  }
  const ID = A1.id;
  const ID_FIX = B1.id;

  // ================================================================== 390 px (prima captura)
  await A.telefon();
  await deschide(ID);
  let T0 = (await sume(ID)).total;
  let s = await stare();
  v.verifica("390 px: la deschidere nu e niciun mesaj; totalul din capul paginii e cel al ofertei", s.banda === null && totalDinCap(s) === T0, `${s.total} / ${ro(T0)}`);
  let c = await casuta("standard", "14");
  let d = await date(c);
  salvari.length = 0;
  let t = await schimba(c, "140");
  v.verifica("390 px: mesajul apare după ieșirea din căsuță", await bandaApare());
  await salvat();
  s = await stare();
  let T1 = (await sume(ID)).total;
  v.verifica("390 px: pagina era derulată în clipa schimbării și a rămas derulată", s.scroll > 300, `derulată ${s.scroll} px`);
  v.verifica("390 px: mesajul e în ecran — întreg, în zona fixă de sus, cu amândouă butoanele, fără să lățească pagina", inEcran(s), unde(s));
  v.verifica("390 px: textul mesajului — rândul, valorile, totalurile și procentul sunt cele adevărate", s.banda?.text === `Totalul a crescut cu ${procent(T0, T1)} % după ultima schimbare — ${d.nume}: 14 → 140 buc (${ro(T0)} → ${ro(T1)} lei). Verifică rândul.` && totalDinCap(s) === T1 && T1 * 100 > T0 * 120, s.banda?.text);
  v.verifica("390 px: salvarea a plecat pe loc la ieșirea din căsuță (nu după 0,6 s)", salvari.length >= 1 && salvari[0] - t < 400, `${salvari.length} salvări; prima la ${salvari[0] - t} ms după ieșire`);
  await A.captura("d-01-telefon-mesaj-pagina-derulata");
  // „Du-mă la rând”, cu pagina derulata in alta parte
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await pauza(400);
  s = await stare();
  v.verifica("390 px: derulată până jos, mesajul rămâne în ecran", inEcran(s) && s.scroll > 600, unde(s));
  await butonBanda("Du-mă la rând");
  await pauza(500);
  s = await stare();
  v.verifica("390 px: „Du-mă la rând” duce la căsuță — e în ecran, sub rândurile fixe, cu cursorul în ea", s.activ && s.activ.loc === d.loc && s.activ.valoare === "140" && s.activ.sus >= s.fixJos && s.activ.jos <= s.ecran.inalt, JSON.stringify({ activ: s.activ, fixJos: s.fixJos, inalt: s.ecran.inalt }));
  v.verifica("390 px: mesajul rămâne până la corectare", s.banda !== null && inEcran(s), unde(s));
  await A.captura("d-02-telefon-du-ma-la-rand");
  c = await casuta("standard", "140");
  await schimba(c, "14");
  v.verifica("390 px: corectarea (140 → 14) închide mesajul; totalul e din nou cel de la început", (await bandaDispare()) && (await salvat()) && (await sume(ID)).total === T0, `${ro((await sume(ID)).total)} / ${ro(T0)}`);

  // ================================================================== desktop
  await A.desktop();
  await deschide(ID);
  T0 = (await sume(ID)).total;
  c = await casuta("standard", "14");
  d = await date(c);
  salvari.length = 0;
  t = await schimba(c, "140");
  v.verifica("desktop: mesajul apare după ieșirea din căsuță", await bandaApare());
  await salvat();
  s = await stare();
  T1 = (await sume(ID)).total;
  v.verifica("desktop: pagina era derulată în clipa schimbării; mesajul e în ecran — întreg, în zona fixă de sus, cu butoanele", s.scroll > 150 && inEcran(s), unde(s));
  v.verifica("desktop: textul mesajului, cu ce e scos în evidență (titlul și rândul)", s.banda?.text === `Totalul a crescut cu ${procent(T0, T1)} % după ultima schimbare — ${d.nume}: 14 → 140 buc (${ro(T0)} → ${ro(T1)} lei). Verifică rândul.` && JSON.stringify(s.banda.tari) === JSON.stringify([`Totalul a crescut cu ${procent(T0, T1)} %`, `${d.nume}: 14 → 140 buc`]), `${s.banda?.text} | ${JSON.stringify(s.banda?.tari)}`);
  v.verifica("desktop: butoanele „Du-mă la rând” și „E corect”; banda e galbenă (atenționare, nu oprire)", s.banda && /^Du-mă la rând/.test(s.banda.butoane[0].text) && s.banda.butoane[1].text === "E corect" && s.banda.fundal === "rgb(255, 251, 235)", JSON.stringify({ butoane: s.banda?.butoane.map((b) => b.text), fundal: s.banda?.fundal }));
  v.verifica("desktop: salvarea a plecat pe loc; oferta e salvată cu valoarea nouă (mesajul nu oprește nimic)", salvari.length >= 1 && salvari[0] - t < 400 && s.salvare === "salvat" && totalDinCap(s) === T1, `prima salvare la ${salvari[0] - t} ms; ${s.salvare}; ${s.total}`);
  await A.captura("d-03-desktop-mesaj-pagina-derulata");

  // al doilea salt, pe alt rand (in jos), il inlocuieste pe primul
  let p = await casuta("invelitori", "40", '[data-camp="bucati"]');
  const dp = await date(p);
  await schimba(p, "4");
  v.verifica("desktop: al doilea salt (bucățile din panotaj, 40 → 4) îl înlocuiește pe primul — un singur mesaj, „Totalul a scăzut cu …”", await asteapta(async () => /Totalul a scăzut cu/.test((await stare()).banda?.text ?? ""), 6000));
  await salvat();
  s = await stare();
  let T2 = (await sume(ID)).total;
  v.verifica("desktop: mesajul de scădere — rândul învelitorii, valorile, totalurile (cel de la intrarea în căsuță → cel de acum)", s.nrBenzi === 1 && s.banda?.text === `Totalul a scăzut cu ${procent(T1, T2)} % după ultima schimbare — ${dp.nume}: 40 → 4 buc (${ro(T1)} → ${ro(T2)} lei). Verifică rândul.` && dp.nume === "Învelitoare principală, poziția 1" && inEcran(s), s.banda?.text);
  await A.captura("d-04-desktop-scadere");
  // „E corect” il inchide; valoarea ramane
  await butonBanda("E corect");
  s = await stare();
  v.verifica("desktop: „E corect” închide mesajul; valoarea rămâne cea scrisă, oferta rămâne salvată", s.banda === null && (await casuta("invelitori", "4", '[data-camp="bucati"]')) !== null && s.salvare === "salvat" && (await sume(ID)).total === T2);
  // „Du-mă la rând” de pe desktop: bordura e inca 140 - o schimbare noua pe ea, in jos, e un salt nou (fata de intrare)
  p = await casuta("invelitori", "4", '[data-camp="bucati"]');
  await schimba(p, "40");
  v.verifica("desktop: după „E corect”, o nouă schimbare peste prag pe același rând (4 → 40) e judecată din nou — „Totalul a crescut cu …”", (await asteapta(async () => /Totalul a crescut cu/.test((await stare()).banda?.text ?? ""), 6000)) && (await salvat()));
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await pauza(400);
  await butonBanda("Du-mă la rând");
  await pauza(500);
  s = await stare();
  v.verifica("desktop: „Du-mă la rând” duce la căsuța din panotaj — în ecran, sub rândurile fixe, cu cursorul în ea", s.activ && s.activ.loc === dp.loc && s.activ.valoare === "40" && s.activ.sus >= s.fixJos && s.activ.jos <= s.ecran.inalt, JSON.stringify({ activ: s.activ, fixJos: s.fixJos, inalt: s.ecran.inalt }));
  await A.captura("d-05-desktop-du-ma-la-rand");
  await butonBanda("E corect");
  // bordura pusa la loc: nu mai e niciun mesaj pe ecran, iar 140 → 14 e o scadere de peste prag fata de intrare -> mesaj; corectat cu „E corect”
  c = await casuta("standard", "140");
  await schimba(c, "14");
  await salvat();
  await pauza(600);
  s = await stare();
  // (T1 → T0 e peste prag doar daca scaderea trece de 20 % din T1 - se judeca dupa aceeasi regula)
  const scaderePestePrag = (T1 - T0) * 100 > 20 * T1;
  v.verifica("desktop: fără mesaj pe ecran, 140 → 14 se judecă față de totalul de la intrarea în căsuță — o scădere peste prag e spusă („Totalul a scăzut cu …”)", (scaderePestePrag ? /Totalul a scăzut cu/.test(s.banda?.text ?? "") : s.banda === null) && (await sume(ID)).total === T0, `${ro(T1)} → ${ro(T0)}: ${s.banda?.text ?? "fără mesaj"}`);
  if (s.banda) await butonBanda("E corect");

  // lungimea din panotaj: valorile se scriu la fel pe amandoua partile sagetii, cu doua zecimale (ca in specificatie)
  const lungimea = async () => (await page.evaluateHandle(() => document.querySelector('[data-rubrica="invelitori"] input[data-salt-um="m"]'))).asElement();
  let hl = await lungimea();
  const dl = await date(hl);
  const cuZecimale = (t) => Number(String(t).replace(",", ".")).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const TL0 = (await sume(ID)).total;
  await schimba(hl, "20");
  await bandaApare();
  await salvat();
  s = await stare();
  const TL1 = (await sume(ID)).total;
  v.verifica("desktop: lungimea din panotaj mărită (… → 20 m) — valorile sunt scrise la fel pe amândouă părțile, cu două zecimale", s.banda?.text === `Totalul a crescut cu ${procent(TL0, TL1)} % după ultima schimbare — ${dl.nume}: ${cuZecimale(dl.valoare)} → 20,00 m (${ro(TL0)} → ${ro(TL1)} lei). Verifică rândul.` && inEcran(s), `${s.banda?.text ?? "fără mesaj"} (în căsuță era „${dl.valoare}”)`);
  hl = await lungimea();
  await schimba(hl, dl.valoare);
  v.verifica("desktop: lungimea pusă la loc închide mesajul", (await bandaDispare()) && (await salvat()) && (await sume(ID)).total === TL0);

  // sub prag: salvarea pleaca pe loc, fara mesaj
  c = await casuta("fixare", "3");
  salvari.length = 0;
  t = await schimba(c, "4");
  await pauza(1200);
  await salvat();
  s = await stare();
  const T3 = (await sume(ID)).total;
  v.verifica("desktop: sub prag (3 → 4 la o piesă de fixare) — salvarea pleacă pe loc, dar nu apare nimic", s.banda === null && salvari.length === 1 && salvari[0] - t < 400 && T3 !== T0 && Math.abs(T3 - T0) * 100 <= T0 * 20, `prima salvare la ${salvari[0] - t} ms; ${ro(T0)} → ${ro(T3)}; ${s.banda?.text ?? "fără mesaj"}`);
  c = await casuta("fixare", "4");
  await schimba(c, "3");
  await pauza(900);
  await salvat();

  // rand nou: o casuta goala din lista rubricii primeste o cantitate mare - salvarea ramane cea automata, fara mesaj
  const goala = await casuta("standard", "");
  if (goala) {
    const dg = await date(goala);
    salvari.length = 0;
    await goala.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await pauza(150);
    await goala.focus();
    await page.keyboard.type("900");
    const tTasta = Date.now();
    await page.keyboard.press("Tab");
    await pauza(1500);
    await salvat();
    s = await stare();
    const T4 = (await sume(ID)).total;
    v.verifica("desktop: rând nou (căsuță goală → 900) — salvarea rămâne cea automată, la 0,6 s, și nu apare nimic, deși totalul sare peste prag", s.banda === null && salvari.length === 1 && salvari[0] - tTasta >= 450 && T4 * 100 > T0 * 120, `${dg.nume}: salvarea la ${salvari[0] - tTasta} ms după ultima tastă; ${ro(T0)} → ${ro(T4)}; ${s.banda?.text ?? "fără mesaj"}`);
    // stergerea: casuta golita - nimic, desi totalul scade peste prag
    const plina = await casuta("standard", "900");
    await schimba(plina, "");
    await pauza(1200);
    await salvat();
    s = await stare();
    v.verifica("desktop: ștergerea (căsuța golită) — nimic, deși totalul scade cu peste prag; oferta e din nou cea de la început", s.banda === null && (await sume(ID)).total === T0, `${ro((await sume(ID)).total)} / ${ro(T0)}; ${s.banda?.text ?? "fără mesaj"}`);
  } else {
    v.verifica("desktop: rând nou — există o căsuță goală în lista rubricii „Accesorii standard”", false);
  }

  // plecarea din pagina: mesajul nu se tine minte
  c = await casuta("standard", "14");
  await schimba(c, "140");
  await bandaApare();
  await salvat();
  await A.mergi("/oferte", "main");
  await deschide(ID);
  s = await stare();
  v.verifica("desktop: după plecarea din pagină și întoarcere, mesajul nu mai e (nu se ține minte), iar valoarea schimbată a rămas", s.banda === null && (await casuta("standard", "140")) !== null);
  const istoric = await A.api(`/api/oferte/${ID}/istoric`);
  v.verifica("desktop: saltul nu lasă nimic în istoricul ofertei", !/salt|a crescut cu|a scăzut cu/i.test(JSON.stringify(istoric)));
  c = await casuta("standard", "140");
  await schimba(c, "14");
  await salvat();
  await pauza(500);
  if ((await stare()).banda) await butonBanda("E corect");

  // ------------------------------------------------------------------ pragul e citit din date
  const randPrag = async () => ((await G.api(REF)).randuri ?? []).find((r) => r.lista === "prag_salt_total" && r.activ) ?? ((await G.api(REF)).randuri ?? []).find((r) => r.lista === "prag_salt_total");
  const rp = await randPrag();
  const punePrag = async (valoare, activ) => G.api(`${REF}/${rp.id}`, { method: "PUT", body: { lista: "prag_salt_total", valoare, ordine: rp.ordine, activ } });
  const incearca = async (cuMesaj, ce) => {
    await deschide(ID);
    const k = await casuta("standard", "14");
    await schimba(k, "140");
    await pauza(1500);
    await salvat();
    const st = await stare();
    v.verifica(ce, cuMesaj ? st.banda !== null : st.banda === null, st.banda?.text ?? "fără mesaj");
    const inapoi = await casuta("standard", "140");
    await schimba(inapoi, "14");
    await pauza(900);
    await salvat();
    if ((await stare()).banda) await butonBanda("E corect");
  };
  let r = await punePrag("90", true);
  v.verifica("pragul schimbat de Admin general în Referințe (20 → 90)", r.status === 200, JSON.stringify(r).slice(0, 200));
  await incearca(false, "cu pragul 90, aceeași schimbare (14 → 140) nu mai dă mesaj");
  r = await punePrag("20", false);
  v.verifica("rândul pragului, dezactivat", r.status === 200, JSON.stringify(r).slice(0, 200));
  await incearca(false, "cu rândul dezactivat (fără prag), mesajul nu apare");
  r = await punePrag("abc", true);
  v.verifica("o valoare care nu e număr e refuzată la salvare", r.status === 400, JSON.stringify(r).slice(0, 200));
  r = await punePrag("20", true);
  v.verifica("pragul pus la loc (20, activ)", r.status === 200 && (await oferta(ID)).pragSaltTotal === 20, JSON.stringify(r).slice(0, 200));
  await incearca(true, "cu pragul 20 din nou, mesajul apare");

  // ------------------------------------------------------------------ tinta „total cu TVA în lei”: costul de achizitie
  await deschide(ID_FIX);
  const F0 = await sume(ID_FIX);
  c = await casuta("standard", "14");
  d = await date(c);
  await schimba(c, "140");
  v.verifica("ținta „total cu TVA în lei”: mesajul apare", await bandaApare());
  await salvat();
  s = await stare();
  const F1 = await sume(ID_FIX);
  v.verifica("ținta „total cu TVA în lei”: mesajul e despre costul de achiziție, cu sumele adevărate — „totalul rămâne cel discutat”", s.banda?.text === `Costul de achiziție a crescut cu ${procent(F0.cost, F1.cost)} % după ultima schimbare — ${d.nume}: 14 → 140 buc (${ro(F0.cost)} → ${ro(F1.cost)} lei); totalul rămâne cel discutat. Verifică rândul.` && inEcran(s), s.banda?.text);
  v.verifica("ținta „total cu TVA în lei”: totalul din capul paginii a rămas suma discutată (la câțiva bani, din rotunjire)", Math.abs(F1.total - F0.total) < 200 && Math.abs(totalDinCap(s) - 900000) < 200, `${ro(F0.total)} → ${ro(F1.total)}; pe ecran ${s.total}`);
  await A.captura("d-06-desktop-total-fix-cost-de-achizitie");
  await page.click("#tab-preturi");
  await pauza(700);
  const achizitie = await page.evaluate(() => {
    const text = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
    const celula = [...document.querySelectorAll(".grila-totaluri > div")].find((x) => /Total achiziție/.test(text(x)));
    return text(celula?.querySelector(".numar-mare"));
  });
  s = await stare();
  v.verifica("costul din mesaj e „Total achiziție (lei cu TVA)” din fila „Prețuri și documente”; mesajul se vede și din fila aceasta", baniS(achizitie.replace(/[^\d,]/g, "").replace(",", ".")) === F1.cost && inEcran(s), `${achizitie} / ${ro(F1.cost)}; ${unde(s)}`);
  await butonBanda("Du-mă la rând");
  await pauza(600);
  s = await stare();
  v.verifica("„Du-mă la rând” din altă filă trece în fila „Produse” și pune cursorul în căsuță", s.activ && s.activ.loc === d.loc && s.activ.valoare === "140" && (await page.evaluate(() => !document.querySelector("#fila-produse")?.hidden)), JSON.stringify(s.activ));
  c = await casuta("standard", "140");
  await schimba(c, "14");
  v.verifica("ținta „total cu TVA în lei”: corectarea închide mesajul; costul e din nou cel de la început", (await bandaDispare()) && (await salvat()) && (await sume(ID_FIX)).cost === F0.cost);

  // ------------------------------------------------------------------ ciorna
  const baza = await oferta(ID);
  const cio = await A.api("/api/oferte/ciorna", { method: "POST", body: {} });
  const idCiorna = cio.oferta?.id;
  const inv = baza.invelitori[0];
  const pus = await A.api(`/api/oferte/${idCiorna}/produse`, {
    method: "PUT",
    body: {
      grupaPct: "0",
      invelitori: [{ cheie: "I1", produsId: inv.produsId, culoare: inv.culoare, panotaj: [{ lungimeM: "2", bucati: 40 }], montaj: "acoperis" }],
      linii: baza.linii.filter((l) => l.rubrica !== "Învelitori").map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produsId, cantitate: l.cantitate, invelitoare: "I1" })),
      sipci: [],
      zonaB: [],
    },
  });
  v.verifica("ciorna de probă, cu aceleași produse", (cio.status === 201 || cio.status === 200) && pus.status === 200 && pus.oferta?.pragSaltTotal === 20, `${cio.status} / ${pus.status} ${JSON.stringify(pus.eroare ?? "")}`);
  if (pus.status === 200) {
    await deschide(idCiorna);
    const C0 = (await sume(idCiorna)).total;
    c = await casuta("standard", "14");
    d = await date(c);
    await schimba(c, "140");
    const apare = await bandaApare();
    await pauza(600);
    s = await stare();
    const C1 = (await sume(idCiorna)).total;
    v.verifica("în ciornă lucrează la fel: mesajul, cu totalurile ciornei, în ecran", apare && s.banda?.text === `Totalul a crescut cu ${procent(C0, C1)} % după ultima schimbare — ${d.nume}: 14 → 140 buc (${ro(C0)} → ${ro(C1)} lei). Verifică rândul.` && inEcran(s), s.banda?.text ?? "fără mesaj");
    await A.captura("d-07-desktop-ciorna");
    await butonBanda("E corect");
    v.verifica("în ciornă: „E corect” închide mesajul", (await stare()).banda === null);
  }

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error("EROARE", e);
  process.exit(2);
});
