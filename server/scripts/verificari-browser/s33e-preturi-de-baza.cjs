// S33, oprirea 4 - BUG-36 „prețurile de bază la salvarea produselor” (docs/CERERI-BUG-S25.md; docs/MODIFICARI-S33.md
// v1.5, „Decizii la planul S33” pct. 11). Verifica in browser, pe instanta de test, cu DOUA liste de pret (ofertele
// de proba sunt facute pe cea veche; cea activa are alte preturi si un produs lipsa):
//   - atentionarea din fila „Prețuri și documente”: cate PRODUSE sunt pe preturi vechi si pe ce lista (forma cu cele
//     doua liste; forma „au alt preț decât cel de acum”), randul cu produsele care nu mai sunt in lista activa si
//     cel cu produsele dezactivate, pe nume; butonul „recalculează” doar cat oferta e „În lucru”;
//   - o cantitate schimbata din editor pe o oferta veche: niciun pret de baza nu se misca (BUG-36);
//   - (i) oferta veche cu un produs scos din lista activa (accesoriu) si unul dezactivat in catalog (invelitoarea),
//     redeschisa, cu o cantitate schimbata pe alt rand si salvata: amandoua raman, aceleasi produse, cu pretul lor,
//     si pagina le arata; „recalculează” ramane refuzat, cu mesajul de pana acum;
//   - (ii) randul golit si completat din nou, cu salvarea plecata intre ele: pretul din oferta;
//   - (iii) copia si „Treci la ofertă” cu lista schimbata intre timp: preturile listei active, „Lista de preț” cea
//     activa, fereastra („recalculate la lista de prețuri de azi”) si mentiunea de dupa trecere („pe lista de
//     prețuri de azi”); cu lista neschimbata: nimic nou in fereastra;
//   - Agentul nu primeste preturile de baza si nici ce tine minte oferta; desktop si 390 px.
// Pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12; capturile f-…):
//   - (1) fereastra „Treci la ofertă” arata si totalul de dupa trecere - „(totalul: A → B lei, +D lei)” -, iar B e
//     chiar totalul pe care il are oferta dupa trecere;
//   - (2) dupa o copie cu un produs scos din lista (oferta e pe lista activa, niciun pret de recalculat): fara
//     „prețuri vechi” si fara buton, doar randul cu numele;
//   - (3) „Copiază oferta”: textul din meniul „⋯” si cel din panou.
// Datele: tests/ofe-s33e.test.ts (ofertele „Preturi S33e …” si ciorna „Preturi S33e Ciornă”). Fara parole aici.
// Folosire: node s33e-preturi-de-baza.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");

const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
if (!BAZA || !PAROLA) {
  console.error("Folosire: node s33e-preturi-de-baza.cjs <adresa> <parola> <folder-capturi>");
  process.exit(2);
}
const S = "-s33e@exemplu.local";
const LISTA_VECHE = "Bilka probă S33e — septembrie 2026";
const LISTA_NOUA = "Bilka probă S33e — ianuarie 2027";
const NUME_SCOASA = "Probă S33e — piesă scoasă din listă";
const NUME_TIGLA = "Probă S33e — țiglă dezactivată";
const NUME_CORECTATA = "Probă S33e — piesă cu preț corectat";

(async () => {
  const v = verificari();
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  // Administratorul firmei vede preturile de baza ale ofertelor agentului (doar pentru verificare, prin API)
  const AD = await conectat(browser, BAZA, `admin1${S}`, PAROLA, null);
  v.verifica("conectat (agentul și Administratorul firmei)", A.ok && AD.ok);
  const page = A.page;

  const oferta = async (id, ses = A) => (await ses.api(`/api/oferte/${id}`)).oferta;
  const gaseste = async (nume) => {
    const o = ((await A.api(`/api/oferte?q=${encodeURIComponent(nume)}`)).oferte ?? []).filter((x) => x.client?.nume === nume);
    return o[0]?.id ?? null;
  };
  // preturile de baza, pe produs (denumire -> pret), citite cu Administratorul firmei
  const baze = async (id) => {
    const o = await oferta(id, AD);
    return Object.fromEntries([...o.invelitori, ...o.linii].map((x) => [x.denumire, Number(x.pretBazaEur).toFixed(4)]));
  };
  const lei = (s) => Number(s).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " lei";
  const total = async (id) => (await oferta(id)).preturi.rezultat.totaluri.documentTotalLei;

  const salvari = [];
  page.on("response", (r) => {
    if (r.request().method() === "PUT" && /\/api\/oferte\/[^/]+\/produse$/.test(new URL(r.url()).pathname)) salvari.push(r.status());
  });
  const asteaptaSalvarea = async (cate) => {
    const ok = await asteapta(async () => salvari.length >= cate, 12000);
    await pauza(900);
    return ok;
  };
  // (aceeasi oferta pe alta fila e doar o schimbare de ancora: pagina se reincarca, ca editorul sa porneasca curat)
  const deschide = async (id, fila = "produse") => {
    const aceeasi = new URL(page.url()).pathname === `/oferte/${id}`;
    await A.mergi(`/oferte/${id}#${fila}`, ".rand-oferta h1");
    if (aceeasi) {
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector(".rand-oferta h1", { timeout: 20000 });
    }
    await pauza(1500);
  };
  const stare = () =>
    page.evaluate(() => {
      const text = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
      const atentionare = [...document.querySelectorAll(".mesaj.avertizare")].find((m) => m.querySelector(".rand-preturi-vechi") || /prețuri vechi/.test(m.textContent ?? ""));
      const q = atentionare?.getBoundingClientRect();
      const principala = document.querySelector('.bloc-invelitoare[data-bloc="principala"]');
      return {
        atentionare: atentionare
          ? {
              text: text(atentionare),
              apasat: [...atentionare.querySelectorAll("strong")].map(text),
              randuri: [...atentionare.querySelectorAll(".rand-preturi-vechi")].map(text),
              buton: [...atentionare.querySelectorAll("button")].map(text),
              st: Math.round(q.left),
              dr: Math.round(q.right),
            }
          : null,
        mesaje: [...document.querySelectorAll(".mesaj")].filter((m) => !m.closest(".fundal-dialog")).map((m) => `${m.className.replace("mesaj", "").trim()}: ${text(m)}`),
        cantitati: Object.fromEntries([...document.querySelectorAll("input.casuta-cantitate")].map((i) => [i.getAttribute("aria-label"), i.value])),
        principala: principala ? { text: text(principala), alese: [...principala.querySelectorAll("select")].map((s) => text(s.selectedOptions[0])) } : null,
        paginaText: text(document.querySelector("main") ?? document.body),
        listaPret: [...document.querySelectorAll("label.camp")].find((l) => text(l.querySelector("span")) === "Lista de preț")?.querySelector("input")?.value ?? null,
        total: text(document.querySelector(".total-oferta")),
        ecran: document.documentElement.clientWidth,
        paginaLat: document.documentElement.scrollWidth,
      };
    });
  // schimbarea latimii (desktop <-> telefon) reincarca pagina: se asteapta pagina ofertei inainte de orice altceva
  const latime = async (fel) => {
    await (fel === "telefon" ? A.telefon() : A.desktop());
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector(".rand-oferta h1", { timeout: 20000 });
    await pauza(1500);
  };
  // atentionarea, cand e pe fila deschisa, e adusa in ecran inaintea capturii (pe telefon e sub prima pagina)
  const laAtentionare = async () => {
    await page.evaluate(() => {
      const m = [...document.querySelectorAll(".mesaj.avertizare")].find((x) => x.offsetParent !== null && (x.querySelector(".rand-preturi-vechi") || /prețuri vechi/.test(x.textContent ?? "")));
      if (m) m.scrollIntoView({ block: "center" });
    });
    await pauza(400);
  };
  const capt = async (nume) => {
    await latime("telefon");
    const t = await stare();
    await laAtentionare();
    await A.captura(`${nume}-390`);
    await latime("desktop");
    await laAtentionare();
    await A.captura(nume);
    return t;
  };
  const casuta = (eticheta) => page.evaluateHandle((e) => [...document.querySelectorAll("input.casuta-cantitate")].find((i) => i.getAttribute("aria-label") === e) ?? null, eticheta);
  const scrieCantitate = async (eticheta, valoare) => {
    const c = (await casuta(eticheta)).asElement();
    if (!c) return false;
    await c.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await scrieIn(page, c, valoare);
    await page.keyboard.press("Tab");
    return true;
  };
  const clicPe = (selector, eticheta) =>
    page.evaluate(
      (s, e) => {
        const b = [...document.querySelectorAll(s)].find((x) => (x.getAttribute("aria-label") ?? x.textContent ?? "").trim() === e);
        if (b) b.click();
        return Boolean(b);
      },
      selector,
      eticheta,
    );

  const id = {};
  for (const nume of ["Veche", "Golit", "Copie", "Scoase", "Corectat"]) id[nume] = await gaseste(`Preturi S33e ${nume}`);
  id.PiesaScoasa = await gaseste("Preturi S33e Piesa Scoasa");
  const ciorne = (await A.api("/api/oferte/ciorne")).ciorne ?? [];
  id.Ciorna = ciorne.find((c) => c.pentruCine === "Preturi S33e Ciornă")?.id ?? null;
  v.verifica("ofertele de probă și ciorna, făcute pe lista veche", Object.values(id).every(Boolean), JSON.stringify(id));
  if (!Object.values(id).every(Boolean)) {
    await browser.close();
    process.exit(v.sumar() > 0 ? 1 : 0);
  }

  // ------------------------------------------------------------------ atentionarea, forma cu cele doua liste
  const vecheInainte = await baze(id.Veche);
  const produseVechi = Object.keys(vecheInainte);
  const coama = produseVechi.find((n) => /^Coam/.test(n));
  await deschide(id.Veche, "preturi");
  let s = await stare();
  const TEXT_A = `⚠ prețuri vechi: 4 din 4 produse sunt pe prețurile listei „${LISTA_VECHE}”; lista de acum e „${LISTA_NOUA}”.`;
  v.verifica("oferta făcută pe lista veche: „⚠ prețuri vechi: 4 din 4 produse sunt pe prețurile listei …; lista de acum e …”", s.atentionare?.text === `${TEXT_A} recalculează`, s.atentionare?.text);
  v.verifica("numărul de produse e scris apăsat; butonul „recalculează” e acolo (oferta e „În lucru”)", s.atentionare?.apasat.join("|") === "4 din 4 produse" && s.atentionare.buton.join("|") === "recalculează");
  let t = await capt("e-01-bug36-atentionarea-cate-produse-si-pe-ce-lista");
  v.verifica("390 px: atenționarea încape în ecran", Boolean(t?.atentionare) && t.atentionare.st >= 0 && t.atentionare.dr <= t.ecran && t.paginaLat <= t.ecran, JSON.stringify(t && [t.atentionare?.st, t.atentionare?.dr, t.ecran, t.paginaLat]));
  const agentVede = JSON.stringify(await oferta(id.Veche));
  v.verifica("Agentul nu primește prețurile de bază și nici ce ține minte oferta", !/pretBazaEur|bazaEur|preturiBazaProduse/.test(agentVede));

  // ------------------------------------------------------------------ BUG-36: o cantitate schimbata din editor
  const totalVeche = await total(id.Veche);
  await deschide(id.Veche);
  let cate = salvari.length;
  v.verifica("editorul: căsuța de cantitate a coamei", await scrieCantitate(`Cantitate ${coama}`, "16"));
  v.verifica("salvarea pleacă și e primită", (await asteaptaSalvarea(cate + 1)) && salvari.at(-1) === 200, salvari.slice(cate).join(",") + " / " + JSON.stringify((await stare()).cantitati[`Cantitate ${coama}`]));
  const vecheDupa = await baze(id.Veche);
  v.verifica("BUG-36: după o cantitate schimbată, toate prețurile de bază ale ofertei sunt cele dinainte", JSON.stringify(vecheDupa) === JSON.stringify(vecheInainte), JSON.stringify(vecheDupa));
  const dupaCantitate = await oferta(id.Veche);
  v.verifica("oferta rămâne pe lista ei, cu atenționarea „4 din 4 produse”", dupaCantitate.listaPret?.denumire === LISTA_VECHE && dupaCantitate.atentionarePreturi?.produseVechi === 4 && dupaCantitate.atentionarePreturi.produseTotal === 4);
  v.verifica("totalul s-a mișcat doar cât fac cele 2 coame în plus (sub 5 % din total, nu saltul listei noi)", Number(dupaCantitate.preturi.rezultat.totaluri.documentTotalLei) > Number(totalVeche) && Number(dupaCantitate.preturi.rezultat.totaluri.documentTotalLei) < Number(totalVeche) * 1.05, `${totalVeche} → ${dupaCantitate.preturi.rezultat.totaluri.documentTotalLei}`);

  // ------------------------------------------------------------------ (ii) randul golit si completat din nou
  const golitInainte = await baze(id.Golit);
  await deschide(id.Golit);
  cate = salvari.length;
  await scrieCantitate(`Cantitate ${coama}`, "");
  v.verifica("(ii) rândul golit: salvarea pleacă fără el", (await asteaptaSalvarea(cate + 1)) && salvari.at(-1) === 200, salvari.slice(cate).join(","));
  const faraRand = await oferta(id.Golit, AD);
  v.verifica("(ii) în ofertă nu mai e linia coamei", !faraRand.linii.some((l) => l.denumire === coama));
  cate = salvari.length;
  await scrieCantitate(`Cantitate ${coama}`, "16");
  v.verifica("(ii) rândul completat din nou: salvarea pleacă", (await asteaptaSalvarea(cate + 1)) && salvari.at(-1) === 200, salvari.slice(cate).join(","));
  const golitDupa = await baze(id.Golit);
  v.verifica("(ii) rândul golit și completat din nou revine cu prețul din ofertă, nu cu al listei active", golitDupa[coama] === golitInainte[coama] && JSON.stringify(golitDupa) === JSON.stringify(golitInainte), `${golitInainte[coama]} → ${golitDupa[coama]}`);
  await capt("e-02-bug36-randul-golit-si-completat-din-nou");

  // ------------------------------------------------------------------ (i) produsul scos din lista si cel dezactivat
  const scoaseInainte = await oferta(id.Scoase, AD);
  const bazeScoase = await baze(id.Scoase);
  await deschide(id.Scoase);
  s = await stare();
  v.verifica("(i) pagina arată învelitoarea dezactivată: blocul ei are produsul ales (nu „alege…”), cu culoarea", Boolean(s.principala) && s.principala.alese.some((x) => /Probă S33e țiglă/.test(x)) && /RAL 7016|7016/.test(s.principala.text), JSON.stringify(s.principala?.alese));
  v.verifica("(i) pagina arată rândul produsului scos din lista activă, cu cantitatea lui", s.cantitati[`Cantitate ${NUME_SCOASA}`] === "6", JSON.stringify(s.cantitati[`Cantitate ${NUME_SCOASA}`]));
  v.verifica("(i) rubricile de accesorii sunt deschise (nu „Alege întâi învelitoarea principală”)", !/Alege întâi învelitoarea principală/.test(s.paginaText) && Boolean(s.cantitati[`Cantitate ${coama}`]));
  cate = salvari.length;
  await scrieCantitate(`Cantitate ${coama}`, "16");
  v.verifica("(i) o cantitate schimbată pe alt rând: salvarea merge (nu e refuzată)", (await asteaptaSalvarea(cate + 1)) && salvari.at(-1) === 200, salvari.slice(cate).join(","));
  const scoaseDupa = await oferta(id.Scoase, AD);
  const bazeScoaseDupa = await baze(id.Scoase);
  v.verifica("(i) amândouă rămân în ofertă — aceleași produse", JSON.stringify(scoaseDupa.invelitori.map((i) => [i.produsId, i.denumire])) === JSON.stringify(scoaseInainte.invelitori.map((i) => [i.produsId, i.denumire])) && scoaseDupa.linii.some((l) => l.denumire === NUME_SCOASA && l.cantitate === "6") && scoaseDupa.linii.length === scoaseInainte.linii.length);
  v.verifica("(i) … cu prețul lor (și toate celelalte, neschimbate)", bazeScoaseDupa[NUME_TIGLA] === "5.0000" && bazeScoaseDupa[NUME_SCOASA] === "3.0000" && JSON.stringify(bazeScoaseDupa) === JSON.stringify(bazeScoase), JSON.stringify(bazeScoaseDupa));
  await page.reload({ waitUntil: "networkidle0" });
  await pauza(1500);
  s = await stare();
  v.verifica("(i) redeschisă după salvare, pagina le arată la fel", Boolean(s.principala) && s.principala.alese.some((x) => /Probă S33e țiglă/.test(x)) && s.cantitati[`Cantitate ${NUME_SCOASA}`] === "6" && s.cantitati[`Cantitate ${coama}`] === "16", JSON.stringify(s.cantitati));
  await capt("e-03-bug36-produs-scos-din-lista-si-invelitoare-dezactivata-in-editor");

  await deschide(id.Scoase, "preturi");
  s = await stare();
  v.verifica("(i) atenționarea: „5 din 5 produse sunt pe prețurile listei …”", s.atentionare?.text.startsWith(`⚠ prețuri vechi: 5 din 5 produse sunt pe prețurile listei „${LISTA_VECHE}”; lista de acum e „${LISTA_NOUA}”.`), s.atentionare?.text);
  v.verifica("(i) rândul următor îl spune pe nume pe cel scos din lista activă, cu „recalculează merge doar după ce e scos sau înlocuit”", s.atentionare?.randuri[0] === `Nu mai e în lista activă: ${NUME_SCOASA} — „recalculează” merge doar după ce e scos sau înlocuit.`, s.atentionare?.randuri[0]);
  v.verifica("(i) … și pe cel dezactivat în catalog, pe rândul lui", s.atentionare?.randuri[1] === `Dezactivat în catalog: ${NUME_TIGLA} — rămâne în ofertă, dar nu mai poate fi adăugat.`, s.atentionare?.randuri[1]);
  t = await capt("e-04-bug36-atentionarea-produsele-care-nu-mai-sunt-in-lista-activa");
  v.verifica("390 px: atenționarea cu rândurile ei încape în ecran", Boolean(t?.atentionare) && t.atentionare.dr <= t.ecran && t.paginaLat <= t.ecran);
  v.verifica("(i) nu e oprire: oferta nu are niciun rând roșu în „Din ce e compus prețul”", (scoaseDupa.compunere?.randuri ?? []).every((r) => r.oprire === null));
  await clicPe(".mesaj.avertizare button", "recalculează");
  await asteapta(async () => (await stare()).mesaje.some((m) => /^eroare: Fără preț în lista activă/.test(m)), 8000);
  s = await stare();
  v.verifica("(i) „recalculează” rămâne refuzat, cu mesajul de până acum", s.mesaje.includes(`eroare: Fără preț în lista activă: ${NUME_SCOASA}`), s.mesaje.filter((m) => /^eroare/.test(m)).join(" | "));
  v.verifica("(i) … și nu schimbă nimic", JSON.stringify(await baze(id.Scoase)) === JSON.stringify(bazeScoase));

  // ------------------------------------------------------------------ forma „au alt preț decât cel de acum”
  await deschide(id.Corectat, "preturi");
  s = await stare();
  v.verifica("un preț corectat în lista activă: „⚠ prețuri vechi: 1 din 5 produse are alt preț decât cel de acum din lista activă.”", s.atentionare?.text === "⚠ prețuri vechi: 1 din 5 produse are alt preț decât cel de acum din lista activă. recalculează", s.atentionare?.text);
  await capt("e-05-bug36-atentionarea-pret-corectat-in-lista-activa");
  const corectatInainte = await baze(id.Corectat);
  await clicPe(".mesaj.avertizare button", "recalculează");
  await asteapta(async () => (await stare()).atentionare === null, 8000);
  s = await stare();
  const corectatDupa = await baze(id.Corectat);
  v.verifica("„recalculează” trece oferta pe prețul corectat și atenționarea dispare", s.atentionare === null && corectatInainte[NUME_CORECTATA] === "2.0000" && corectatDupa[NUME_CORECTATA] === "2.4000", `${corectatInainte[NUME_CORECTATA]} → ${corectatDupa[NUME_CORECTATA]}`);

  // ------------------------------------------------------------------ (iii) copia, cu lista schimbata intre timp
  // „⋯ → Copiază oferta”: deschide panoul (cu textul din meniu si cel din panou citite pe drum)
  const deschidePanoulCopiei = async (sursaId) => {
    await deschide(sursaId, "preturi");
    await clicPe(".meniu-actiuni > button", "⋯");
    await pauza(400);
    const explicatie = await page.evaluate(() => {
      const b = [...document.querySelectorAll(".meniu-actiuni [role=menuitem]")].find((x) => /^Copiază oferta/.test((x.textContent ?? "").trim()));
      const text = (b?.querySelector(".explicatie-buton")?.textContent ?? "").trim();
      if (b) b.click();
      return b ? text : null;
    });
    await pauza(600);
    const panou = await page.evaluate(() => {
      const p = [...document.querySelectorAll("section.panou")].find((x) => /^Copiază /.test((x.querySelector("h2")?.textContent ?? "").trim()));
      const q = p?.getBoundingClientRect();
      return p ? { text: (p.querySelector("p")?.textContent ?? "").replace(/\s+/g, " ").trim(), st: Math.round(q.left), dr: Math.round(q.right), ecran: document.documentElement.clientWidth, paginaLat: document.documentElement.scrollWidth } : null;
    });
    return { explicatie, panou };
  };
  const creeazaCopia = async (sursaId, nume) => {
    const inainte = new Set(((await A.api("/api/oferte?q=" + encodeURIComponent(nume))).oferte ?? []).map((o) => o.id));
    const creata = await clicPe("section.panou button", "Creează copia");
    await asteapta(async () => !page.url().includes(sursaId), 12000);
    await pauza(1800);
    const noua = ((await A.api("/api/oferte?q=" + encodeURIComponent(nume))).oferte ?? []).map((o) => o.id).filter((x) => !inainte.has(x))[0] ?? null;
    return creata ? noua : null;
  };
  const copieSursa = await baze(id.Copie);
  const lamuriri = await deschidePanoulCopiei(id.Copie);
  const EXPLICATIE_COPIE = "ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi";
  const LAMURIRE_COPIE = "Ofertă nouă, cu număr nou, aceleași produse și același fel de a face prețul (ținta, discounturile, prețurile fixe), „În lucru”, fără istoric. Pornește pe cursul și pe lista de prețuri de azi, deci totalul poate diferi de al ofertei copiate. Clientul: același sau altul (vecinul cu un acoperiș asemănător).";
  v.verifica("pct. 12 (3): în meniul „⋯”, sub „Copiază oferta”: „ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi”", lamuriri.explicatie === EXPLICATIE_COPIE, String(lamuriri.explicatie));
  v.verifica("pct. 12 (3): panoul „Copiază …” spune că pornește pe cursul și pe lista de azi, deci totalul poate diferi", lamuriri.panou?.text === LAMURIRE_COPIE, lamuriri.panou?.text);
  // (panoul se inchide la reincarcare: pe 390 px doar latimea ecranului e schimbata)
  await page.evaluate(() => [...document.querySelectorAll("section.panou")].find((x) => /^Copiază /.test((x.querySelector("h2")?.textContent ?? "").trim()))?.scrollIntoView({ block: "center" }));
  await pauza(300);
  await A.captura("f-03-pct12-panoul-copiaza-oferta");
  await page.setViewport({ width: 390, height: 844 });
  await pauza(900);
  const panouIngust = await page.evaluate(() => {
    const p = [...document.querySelectorAll("section.panou")].find((x) => /^Copiază /.test((x.querySelector("h2")?.textContent ?? "").trim()));
    if (!p) return null;
    p.scrollIntoView({ block: "center" });
    const q = p.getBoundingClientRect();
    return { st: Math.round(q.left), dr: Math.round(q.right), ecran: document.documentElement.clientWidth, paginaLat: document.documentElement.scrollWidth };
  });
  await pauza(300);
  v.verifica("390 px: panoul „Copiază …” încape în ecran", Boolean(panouIngust) && panouIngust.st >= 0 && panouIngust.dr <= panouIngust.ecran && panouIngust.paginaLat <= panouIngust.ecran, JSON.stringify(panouIngust));
  await A.captura("f-03-pct12-panoul-copiaza-oferta-390");
  await page.setViewport({ width: 1366, height: 900 });
  await pauza(500);
  const copieId = await creeazaCopia(id.Copie, "Preturi S33e Copie");
  v.verifica("(iii) „⋯ → Copiază oferta → Creează copia”: copia e o ofertă nouă, deschisă în pagină", Boolean(copieId) && page.url().includes(copieId ?? "###"), page.url());
  if (copieId) {
    const copie = await oferta(copieId);
    const bazeCopie = await baze(copieId);
    v.verifica("(iii) copia e pe lista activă: „Lista de preț” e cea de acum", copie.listaPret?.denumire === LISTA_NOUA, copie.listaPret?.denumire);
    v.verifica("(iii) prețurile de bază ale copiei sunt ale listei active (altele decât ale ofertei copiate)", Object.keys(copieSursa).every((n) => bazeCopie[n] !== undefined && bazeCopie[n] !== copieSursa[n]), JSON.stringify([copieSursa, bazeCopie]));
    v.verifica("(iii) copia nu are atenționarea „prețuri vechi”", copie.atentionarePreturi === null && copie.preturiVechi === false);
    v.verifica("(iii) oferta copiată rămâne pe prețurile și pe lista ei", JSON.stringify(await baze(id.Copie)) === JSON.stringify(copieSursa) && (await oferta(id.Copie)).listaPret?.denumire === LISTA_VECHE);
    await deschide(copieId, "preturi");
    s = await stare();
    v.verifica("(iii) pe ecran: copia fără atenționare", s.atentionare === null);
    await deschide(copieId, "generale");
    s = await stare();
    v.verifica("(iii) pe ecran, în „Date generale”: „Lista de preț” e cea activă", s.listaPret === LISTA_NOUA, s.listaPret);
    await capt("e-06-bug36-copia-porneste-pe-lista-activa");
  }

  // ------------------------------------------------------------------ pct. 12 (2): copia unei oferte cu un produs scos din lista
  await deschidePanoulCopiei(id.PiesaScoasa);
  const copieScoasaId = await creeazaCopia(id.PiesaScoasa, "Preturi S33e Piesa Scoasa");
  v.verifica("pct. 12 (2): copia ofertei cu o piesă scoasă din listă", Boolean(copieScoasaId));
  if (copieScoasaId) {
    const c = await oferta(copieScoasaId);
    v.verifica("pct. 12 (2): copia e pe lista activă; un singur produs „vechi” — piesa fără preț în lista activă — și niciunul de recalculat", c.listaPret?.denumire === LISTA_NOUA && c.atentionarePreturi?.produseVechi === 1 && c.atentionarePreturi.produseAltPret === 0 && c.atentionarePreturi.faraPretActiv.join("|") === NUME_SCOASA, JSON.stringify(c.atentionarePreturi));
    await deschide(copieScoasaId, "preturi");
    s = await stare();
    v.verifica("pct. 12 (2): pe ecran — fără „prețuri vechi” și fără „recalculează”; rămâne rândul cu numele", s.atentionare?.text === `Nu mai e în lista activă: ${NUME_SCOASA} — „recalculează” merge doar după ce e scos sau înlocuit.` && s.atentionare.buton.length === 0 && s.atentionare.apasat.length === 0, s.atentionare?.text);
    t = await capt("f-02-pct12-atentionarea-dupa-copie-cu-produs-scos-din-lista");
    v.verifica("390 px: rândul cu numele încape în ecran", Boolean(t?.atentionare) && t.atentionare.dr <= t.ecran && t.paginaLat <= t.ecran);
  }

  // ------------------------------------------------------------------ (iii) „Treci la ofertă”, cu lista schimbata
  const fereastra = () =>
    page.evaluate(() => {
      const f = document.querySelector('.fundal-dialog[aria-label="Treci la ofertă"]');
      if (!f) return null;
      const r = f.querySelector(".dialog").getBoundingClientRect();
      return { primeste: [...f.querySelectorAll(".oferta-primeste li")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim()), apasate: [...f.querySelectorAll(".oferta-primeste li strong")].map((x) => (x.textContent ?? "").trim()), st: Math.round(r.left), dr: Math.round(r.right), ecran: document.documentElement.clientWidth };
    });
  const apasaTrecerea = async () => {
    await page.evaluate(() => [...document.querySelectorAll(".rand-oferta-dreapta button, .rand-oferta-dreapta a")].find((b) => /^Treci la ofertă/.test((b.textContent ?? "").trim()))?.click());
    return asteapta(async () => ((await fereastra())?.primeste.length ?? 0) >= 3, 10000);
  };
  const camp = (eticheta) => page.evaluateHandle((e) => [...document.querySelectorAll(".fundal-dialog label.camp")].find((l) => (l.querySelector("span")?.textContent ?? "").trim().startsWith(e))?.querySelector("input"), eticheta);
  const totalCiorna = await total(id.Ciorna);
  const ciornaInainte = (await A.api(`/api/oferte/${id.Ciorna}`)).oferta;
  await deschide(id.Ciorna);
  v.verifica("(iii) „Treci la ofertă” deschide fereastra", await apasaTrecerea());
  let f = await fereastra();
  // pct. 12 (1): randul arata si totalul de DUPA trecere (citit de la server, verificat mai jos cu oferta trecuta)
  const totalDupaAratat = (await A.api(`/api/oferte/${id.Ciorna}/treci-la-oferta`)).trecere?.totalDupaLei;
  const diferentaAratata = Math.round((Number(totalDupaAratat) - Number(totalCiorna)) * 100) / 100;
  const RAND_PRETURI = `prețurile recalculate la lista de prețuri de azi — cursul e același (totalul: ${lei(totalCiorna).replace(/ lei$/, "")} → ${lei(totalDupaAratat)}, +${lei(diferentaAratata)})`;
  v.verifica("(iii) fereastra o spune înainte de trecere: „prețurile recalculate la lista de prețuri de azi — cursul e același (totalul: … → … lei, +… lei)”", diferentaAratata > 0 && f?.primeste[2] === RAND_PRETURI, `${f?.primeste[2]} // așteptat: ${RAND_PRETURI}`);
  v.verifica("pct. 12 (1): totalul de după trecere e scris apăsat", f?.apasate.includes(lei(totalDupaAratat)), JSON.stringify(f?.apasate));
  await A.captura("f-01-pct12-fereastra-treci-la-oferta-cu-totalul-de-dupa-trecere");
  await latime("telefon");
  await apasaTrecerea();
  const ft = await fereastra();
  v.verifica("390 px: fereastra spune același lucru și încape în ecran", Boolean(ft) && ft.primeste[2] === f.primeste[2] && ft.st >= 0 && ft.dr <= ft.ecran, JSON.stringify(ft && [ft.st, ft.dr, ft.ecran]));
  await A.captura("f-01-pct12-fereastra-treci-la-oferta-cu-totalul-de-dupa-trecere-390");
  await latime("desktop");
  v.verifica("fereastra deschisă din nou (desktop)", await apasaTrecerea());
  const neatinsa = (await A.api(`/api/oferte/${id.Ciorna}`)).oferta;
  v.verifica("(iii) fereastra doar citește: ciorna e neatinsă (lista ei, totalul ei)", neatinsa.ciorna === true && neatinsa.listaPret?.denumire === LISTA_VECHE && neatinsa.preturi.rezultat.totaluri.documentTotalLei === totalCiorna && ciornaInainte.listaPret?.denumire === LISTA_VECHE);
  await (await camp("Nume")).type("Preturi S33e Trecere");
  await (await camp("Adresa")).type("Str. Listei 33");
  await clicPe(".actiuni-trecere button", "Treci la ofertă →");
  await asteapta(async () => (await A.api(`/api/oferte/${id.Ciorna}`)).oferta?.ciorna === false, 12000);
  await pauza(1500);
  const trecuta = await oferta(id.Ciorna);
  const totalDupa = trecuta.preturi.rezultat.totaluri.documentTotalLei;
  const diferenta = Math.round((Number(totalDupa) - Number(totalCiorna)) * 100) / 100;
  v.verifica("pct. 12 (1): totalul arătat în fereastră înainte e cel pe care îl are oferta după trecere", totalDupa === totalDupaAratat, `${totalDupaAratat} / ${totalDupa}`);
  v.verifica("(iii) după trecere: oferta e pe lista activă, fără atenționare", trecuta.ciorna === false && trecuta.listaPret?.denumire === LISTA_NOUA && trecuta.atentionarePreturi === null, trecuta.listaPret?.denumire);
  const bazeTrecuta = await baze(id.Ciorna);
  v.verifica("(iii) prețurile de bază au trecut pe lista activă (altele decât ale ofertei vechi, aceleași produse)", produseVechi.every((n) => bazeTrecuta[n] !== undefined && bazeTrecuta[n] !== vecheInainte[n]), JSON.stringify(bazeTrecuta));
  s = await stare();
  const MENTIUNE = `Totalul din ciornă era ${lei(totalCiorna)}; pe lista de prețuri de azi e ${lei(totalDupa)} (${diferenta > 0 ? "+" : "−"}${lei(Math.abs(diferenta))}).`;
  v.verifica("(iii) mențiunea de după trecere spune ce s-a schimbat: „…; pe lista de prețuri de azi e … (+…)”", diferenta > 0 && s.mesaje.some((m) => m.includes(MENTIUNE)), `${MENTIUNE} ≠ ${s.mesaje.join(" | ")}`);
  // mentiunea se spune o singura data (dispare la reincarcare): capturile se fac fara reincarcarea paginii -
  // pe 390 px doar latimea ecranului e schimbata
  await A.captura("e-08-bug36-mentiunea-de-dupa-trecere-lista-de-preturi");
  await page.setViewport({ width: 390, height: 844 });
  await pauza(900);
  const ingust = await page.evaluate((m) => {
    const e = [...document.querySelectorAll(".mesaj")].find((x) => (x.textContent ?? "").includes(m));
    const q = e?.getBoundingClientRect();
    return q ? { st: Math.round(q.left), dr: Math.round(q.right), sus: Math.round(q.top), jos: Math.round(q.bottom), ecran: document.documentElement.clientWidth, inalt: window.innerHeight, paginaLat: document.documentElement.scrollWidth } : null;
  }, MENTIUNE);
  v.verifica("390 px: mențiunea de după trecere e pe ecran, întreagă, fără să lățească pagina", Boolean(ingust) && ingust.st >= 0 && ingust.dr <= ingust.ecran && ingust.sus >= 0 && ingust.jos <= ingust.inalt && ingust.paginaLat <= ingust.ecran, JSON.stringify(ingust));
  await A.captura("e-08-bug36-mentiunea-de-dupa-trecere-lista-de-preturi-390");
  await page.setViewport({ width: 1366, height: 900 });
  await pauza(500);

  // cu lista neschimbata: o ciorna facuta acum, pe lista activa
  const produseDeAcum = (await oferta(id.Veche)).linii.filter((l) => l.rubrica !== "Învelitori");
  const tiglaDeAcum = (await oferta(id.Veche)).invelitori[0];
  const nouaCiorna = (await A.api("/api/oferte/ciorna", { method: "POST", body: {} })).oferta;
  const salvata = await A.api(`/api/oferte/${nouaCiorna.id}/produse`, {
    method: "PUT",
    body: { grupaPct: "0", invelitori: [{ cheie: "I1", produsId: tiglaDeAcum.produsId, culoare: "RAL 7016", panotaj: [{ lungimeM: "2", bucati: 10 }], montaj: "acoperis" }], linii: produseDeAcum.map((l, k) => ({ cheie: `L${k}`, rubrica: l.rubrica, produsId: l.produsId, cantitate: l.cantitate, invelitoare: "I1" })), sipci: [], zonaB: [] },
  });
  v.verifica("o ciornă făcută acum, pe lista activă", salvata.status === 200, JSON.stringify(salvata).slice(0, 200));
  await deschide(nouaCiorna.id);
  await apasaTrecerea();
  f = await fereastra();
  v.verifica("(iii) cu lista neschimbată: nimic nou în fereastră — „prețurile rămân cele din ciornă — cursul e același”", f?.primeste[2] === "prețurile rămân cele din ciornă — cursul e același", f?.primeste[2]);
  await clicPe(".actiuni-trecere button", "Înapoi la ciornă");
  await pauza(500);

  // ------------------------------------------------------------------ pe oferta care nu mai e „În lucru”: fara buton
  const transmisa = await A.api(`/api/oferte/${id.Veche}/status`, { method: "PUT", body: { status: "TRANSMISA" } });
  await deschide(id.Veche, "preturi");
  s = await stare();
  v.verifica("pe oferta transmisă: același text, fără butonul „recalculează”", transmisa.status === 200 && s.atentionare?.text === TEXT_A && s.atentionare.buton.length === 0, s.atentionare?.text);
  await capt("e-09-bug36-atentionarea-pe-oferta-transmisa-fara-buton");

  const picate = v.sumar();
  await browser.close();
  process.exit(picate > 0 ? 1 : 0);
})().catch((e) => {
  console.error("EROARE", e);
  process.exit(1);
});
