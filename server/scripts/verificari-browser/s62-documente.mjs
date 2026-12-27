// Punctul 62.1 (docs/FISA-SERVER.md v1.18): VIZUALIZATORUL DE DOCUMENTE, in aplicatia instalata (simulata: softul crede ca
// merge de pe ecranul de start al unui iPhone). Pe o instanta de proba, la 430 px (iPhone 14 Pro Max) si la 390 px:
//   - oferta, PDF, inapoi; formularul Bilka, inapoi; atasamentele, inapoi; comanda; fisa soferului (cu telefoanele ei);
//   - ce era scris in pagina si locul din ea raman; „înapoi” al telefonului inchide documentul, nu pagina;
//   - toate paginile PDF-ului, citete, cu marire cu doua degete; nicio cerere in afara serverului nostru;
//   - „Trimite / Salvează” da telefonului fisierul, cu numele lui; fara foaie de partajare, il descarca;
//   - un document care nu se poate aduce spune de ce; exportul trimite la browser;
//   - in browserul obisnuit, totul ca inainte (fila noua / descarcare).
// Ce NU poate spune: cum se poarta iPhone-ul adevarat - ultima proba e a lui Ionut.
// Folosire, din server/: node scripts/verificari-browser/s62-documente.mjs <folderul interfetei construite> <folder-capturi>
import path from "node:path";
import { argumente, asteapta, cuDatele, pauza, porneste, telefon, verificari } from "./s62-pregatire.mjs";

const [webDist, capturi] = argumente("s62-documente.mjs");
const v = verificari();

await cuDatele("telefon62b", webDist, async ({ adresa, cont, parola, contAdmin, parolaAdmin, oferta, inLucru, comanda }) => {
  const browser = await porneste();
  try {
   const cuTelefon = async (contul, parolaLui, lucru) => {
    const T = await telefon(browser, adresa, contul, parolaLui, { latime: 430, inaltime: 932, instalata: true });
    const p = T.page;
    const cereri = [];
    p.on("request", (r) => cereri.push(r.url()));
    const erori = [];
    p.on("pageerror", (e) => erori.push(e.message));
    // foaia de partajare a telefonului, tinuta minte in pagina
    const foaia = () => {
      window.__trimise = [];
      navigator.canShare = () => true;
      navigator.share = async (d) => void window.__trimise.push(...(await Promise.all(d.files.map(async (f) => ({ nume: f.name, tip: f.type, marime: f.size, inceput: new TextDecoder("latin1").decode(await f.slice(0, 5).arrayBuffer()) })))));
    };
    await p.evaluateOnNewDocument(foaia);
    const captura = (nume) => p.screenshot({ path: path.join(capturi, `${nume}.png`) });
    const starea = () => p.evaluate(() => ({ adresa: location.href, sus: Math.round(scrollY), text: document.querySelector("main")?.innerText, vazut: Boolean(document.querySelector(".vizualizator")), istoric: history.length }));
    const vizualizator = () => p.evaluate(() => {
      const e = document.querySelector(".vizualizator");
      if (!e) return null;
      const b = [...e.querySelectorAll(".viz-bara button")].map((x) => ({ text: x.innerText.trim(), gata: !x.disabled, r: x.getBoundingClientRect().toJSON() }));
      return { nume: e.querySelector(".viz-nume").innerText, butoane: b, text: e.querySelector(".viz-continut").innerText.replace(/\s+/g, " ").trim(), foi: e.querySelectorAll(".viz-foaie").length, desene: [...e.querySelectorAll("canvas")].filter((c) => c.width > 0).length, imagine: e.querySelector("img")?.naturalWidth ?? 0 };
    });
    const gata = () => asteapta(async () => (await vizualizator())?.butoane[1].gata, 15000);
    const desenat = () => asteapta(async () => (await vizualizator())?.desene > 0, 15000);
    const inapoi = async (cum) => {
      if (cum === "telefon") await p.evaluate(() => history.back());
      else await p.evaluate(() => document.querySelector(".viz-bara button").click());
      return asteapta(async () => (await vizualizator()) === null, 4000);
    };
    const laVedere = (text, unde = "main") => p.evaluate((t, u) => [...document.querySelectorAll(`${u} a, ${u} button`)].find((x) => x.checkVisibility() && x.textContent.replace(/\s+/g, " ").trim().startsWith(t))?.scrollIntoView({ block: "center" }), text, unde);
    const clic = (text, unde = "main") => p.evaluate((t, u) => { const a = [...document.querySelectorAll(`${u} a, ${u} button`)].find((x) => x.checkVisibility() && x.textContent.replace(/\s+/g, " ").trim().startsWith(t)); a?.scrollIntoView({ block: "center" }); a?.click(); return Boolean(a); }, text, unde);
    const laFel = (a, b) => a.adresa === b.adresa && a.sus === b.sus && a.text === b.text && !b.vazut;

    await lucru({ T, p, cereri, captura, starea, vizualizator, gata, desenat, inapoi, clic, laVedere, laFel });
    v.verifica(`nicio eroare în pagină (${contul === cont ? "Agent" : "Admin general"})`, erori.length === 0, erori.join(" | "));
   };

   const cuAgentul = cuTelefon(cont, parola, async ({ T, p, cereri, captura, starea, vizualizator, gata, desenat, inapoi, clic, laVedere, laFel }) => {
    // ---- oferta: documentele ei
    await T.mergi(`/oferte/${oferta.id}#preturi`);
    await asteapta(() => p.evaluate(() => document.querySelectorAll('#documente a[href*="/documente/"]').length >= 2));
    await p.evaluate(() => [...document.querySelectorAll('#documente a')].find((a) => /Deviz ofertă detaliat/.test(a.textContent)).scrollIntoView({ block: "center" }));
    await pauza(200);
    const inainte = await starea();
    cereri.length = 0;
    await clic("Deviz ofertă detaliat", "#documente");
    v.verifica("PDF-ul ofertei se deschide peste pagină", (await gata()) && (await desenat()), JSON.stringify((await vizualizator())?.butoane.map((b) => b.text)));
    await pauza(600);
    await captura("pdf-430");
    const pdf = await vizualizator();
    v.verifica("sus: „‹ Înapoi”, numele adevărat, „Trimite / Salvează” — în ecran, fără să se calce", pdf.butoane[0].text === "‹ Înapoi" && pdf.butoane[1].text === "Trimite / Salvează" && /\.pdf$/.test(pdf.nume) && pdf.butoane[0].r.left >= 0 && pdf.butoane[1].r.right <= 430 && pdf.butoane[0].r.right <= pdf.butoane[1].r.left, pdf.nume);
    v.verifica("toate paginile PDF-ului", pdf.foi >= 2, `${pdf.foi} pagini`);
    v.verifica("nicio cerere în afara serverului nostru", cereri.every((c) => c.startsWith(adresa) || c.startsWith("blob:")), cereri.filter((c) => !c.startsWith(adresa)).join(" "));
    const capat = await p.evaluate(async () => {
      const c = document.querySelector(".viz-continut");
      c.scrollTop = c.scrollHeight;
      await new Promise((r) => setTimeout(r, 1500));
      const u = [...document.querySelectorAll(".viz-foaie")].at(-1);
      const panza = u.querySelector("canvas");
      const r = u.getBoundingClientRect();
      // pagina e desenata cu adevarat: are si puncte inchise la culoare
      const d = panza?.getContext("2d").getImageData(0, 0, panza.width, Math.min(panza.height, 1500)).data ?? [];
      let inchise = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 100) inchise++;
      return { inEcran: r.bottom <= innerHeight + 2, inchise, puncte: panza ? panza.width / r.width : 0, bara: document.querySelector(".viz-bara").getBoundingClientRect().top };
    });
    v.verifica("ultima pagină se vede până jos, iar bara de sus rămâne la vedere", capat.inEcran && capat.inchise > 200 && capat.bara === 0, JSON.stringify(capat));
    v.verifica("citeț: trei puncte de desen la un punct de ecran (iPhone)", capat.puncte > 2.9);

    // ---- marirea cu doua degete
    await p.evaluate(() => (document.querySelector(".viz-continut").scrollTop = 0));
    const degete = await p.createCDPSession();
    const atinge = (type, puncte) => degete.send("Input.dispatchTouchEvent", { type, touchPoints: puncte.map(([x, y], id) => ({ x, y, id })) });
    const subDegete = () => p.evaluate(() => { const r = document.querySelector(".viz-foaie").getBoundingClientRect(); return { x: (215 - r.left) / r.width, y: (400 - r.top) / r.height, latime: r.width }; });
    const d0 = await subDegete();
    await atinge("touchStart", [[195, 400], [235, 400]]);
    for (let k = 1; k <= 10; k++) await atinge("touchMove", [[195 - k * 4, 400], [235 + k * 4, 400]]);
    const d1 = await subDegete();
    await atinge("touchEnd", []);
    await pauza(1500);
    const d2 = await p.evaluate(() => { const f = document.querySelector(".viz-foaie"); const c = f.querySelector("canvas"); return { puncte: c.width / f.clientWidth, pagina: window.visualViewport.scale, bara: document.querySelector(".viz-bara").getBoundingClientRect().width }; });
    await captura("pdf-marit-430");
    v.verifica("două degete măresc documentul de trei ori, în jurul locului dintre ele; aplicația nu se mărește", Math.abs(d1.latime / d0.latime - 3) < 0.05 && Math.abs(d1.x - d0.x) < 0.02 && Math.abs(d1.y - d0.y) < 0.02 && d2.pagina === 1 && d2.bara === 430, JSON.stringify({ ori: d1.latime / d0.latime, d2 }));
    v.verifica("după mărire textul se desenează din nou, citeț", d2.puncte > 1.5, `${d2.puncte.toFixed(2)} puncte de desen la un punct de ecran`);

    // ---- „Trimite / Salvează”
    await p.evaluate(() => document.querySelectorAll(".viz-bara button")[1].click());
    await asteapta(() => p.evaluate(() => window.__trimise.length > 0), 3000);
    const trimis = (await p.evaluate(() => window.__trimise))[0];
    v.verifica("„Trimite / Salvează” dă telefonului PDF-ul, cu numele lui", trimis?.nume === pdf.nume && trimis.tip === "application/pdf" && trimis.inceput === "%PDF-", JSON.stringify(trimis));
    v.verifica("„‹ Înapoi” închide documentul; oferta e exact cum era", (await inapoi("buton")) && laFel(inainte, await starea()));

    // ---- a doua oara, cu gestul telefonului
    await clic("Deviz ofertă detaliat", "#documente");
    await gata();
    v.verifica("„înapoi” al telefonului închide documentul, nu pagina", (await inapoi("telefon")) && laFel(inainte, await starea()));

    // ---- formularul Bilka
    await laVedere("Formular Bilka", "#documente");
    await pauza(200);
    const inainteDeFormular = await starea();
    await clic("Formular Bilka", "#documente");
    await gata();
    await pauza(300);
    await captura("formular-bilka-430");
    const formular = await vizualizator();
    v.verifica("formularul Bilka: numele, mărimea și butonul", /\.xlsm$/i.test(formular.nume) && /[KM]B/.test(formular.text) && formular.foi === 0, `${formular.nume} · ${formular.text.slice(0, 80)}`);
    await p.evaluate(() => { window.__trimise.length = 0; document.querySelectorAll(".viz-bara button")[1].click(); });
    await asteapta(() => p.evaluate(() => window.__trimise.length > 0), 3000);
    const xlsm = (await p.evaluate(() => window.__trimise))[0];
    v.verifica("formularul ajunge la foaia de partajare, întreg, cu numele lui", xlsm?.nume === formular.nume && xlsm.inceput.startsWith("PK"), JSON.stringify({ ...xlsm, inceput: undefined }));
    v.verifica("înapoi din formular: oferta, cum era", (await inapoi("buton")) && laFel(inainteDeFormular, await starea()));
    await clic("Descarcă", "#documente");
    v.verifica("butonul „Descarcă” deschide același vizualizator", (await gata()) && (await inapoi("buton")));

    // ---- atasamentele ofertei: PDF cu diacritice in nume, imagine
    await T.mergi(`/oferte/${oferta.id}#date-generale`);
    await asteapta(() => p.evaluate(() => document.querySelectorAll('a[href*="/atasamente/"]').length >= 2));
    await clic("Schiță casă");
    await desenat();
    const schita = await vizualizator();
    v.verifica("atașamentul PDF se vede, cu numele lui cu diacritice", schita.nume.normalize("NFC") === "Schiță casă – Ștefan.pdf" && schita.desene > 0, schita.nume);
    await inapoi("telefon");
    await clic("poză acoperiș");
    await asteapta(async () => (await vizualizator())?.imagine > 0, 8000);
    await captura("atasament-imagine-430");
    const poza = await vizualizator();
    v.verifica("atașamentul imagine se vede direct", poza.imagine === 512, poza.nume);
    v.verifica("înapoi din atașament: tot oferta", (await inapoi("telefon")) && new URL(p.url()).pathname === `/oferte/${oferta.id}`);

    // ---- un document care nu se poate aduce
    await p.setRequestInterception(true);
    let cade = "404";
    const prinde = (r) => (!/\/atasamente\//.test(r.url()) || !cade ? r.continue() : cade === "404" ? r.respond({ status: 404, contentType: "application/json", body: JSON.stringify({ eroare: "Atașamentul nu există" }) }) : r.abort());
    p.on("request", prinde);
    await clic("poză acoperiș");
    await asteapta(async () => /nu s-a putut deschide/.test((await vizualizator())?.text ?? ""), 5000);
    const e1 = await vizualizator();
    v.verifica("document lipsă: spune de ce și lasă „Înapoi”", /Atașamentul nu există/.test(e1.text) && !e1.butoane[1].gata && (await inapoi("buton")), e1.text);
    cade = "semnal";
    await clic("poză acoperiș");
    await asteapta(async () => /nu s-a putut deschide/.test((await vizualizator())?.text ?? ""), 5000);
    const e2 = await vizualizator();
    await captura("fara-semnal-430");
    v.verifica("fără semnal: spune de ce și lasă „Înapoi”", /verifică semnalul/.test(e2.text) && (await inapoi("telefon")), e2.text);
    p.off("request", prinde);
    await p.setRequestInterception(false);

    // ---- ce e scris si nesalvat in pagina ramane
    await T.mergi(`/oferte/${inLucru.id}#preturi`);
    await p.evaluate(() => [...document.querySelectorAll(".fila-buton")][0].click());
    await pauza(300);
    const camp = await p.evaluateHandle(() => [...document.querySelectorAll("label")].filter((l) => l.checkVisibility()).find((l) => /Localitate/.test(l.textContent) && l.querySelector("input"))?.querySelector("input"));
    await camp.click();
    await camp.type(" — scris și nesalvat");
    await p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.checkVisibility() && b.textContent.trim() === "⋯").click());
    await pauza(150);
    await p.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((b) => /^Ofertă \(PDF\)/.test(b.textContent)).click());
    // (generarea cere intai salvarea: daca pagina o face, textul ramane oricum in casuta)
    await asteapta(async () => (await vizualizator()) !== null, 20000);
    await desenat();
    v.verifica("„PDF ▾” din „⋯”: documentul generat se deschide peste pagină", (await vizualizator())?.desene > 0);
    await inapoi("telefon");
    v.verifica("ce era scris în pagină a rămas", (await p.evaluate((e) => e.isConnected && e.value, camp).catch(() => null))?.endsWith("— scris și nesalvat"), String(await p.evaluate((e) => e.value, camp).catch(() => null)));

    // ---- lista de oferte: „PDF ▾”
    await T.mergi("/oferte");
    await p.evaluate(() => { const b = [...document.querySelectorAll("tr.selectabil .meniu-actiuni > button")].find((x) => x.textContent.startsWith("PDF")); b.click(); });
    await pauza(150);
    await p.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((b) => /^Rezumat/.test(b.textContent)).click());
    await asteapta(async () => (await vizualizator()) !== null, 20000);
    v.verifica("lista de oferte: PDF-ul se deschide peste listă; înapoi, lista", (await desenat()) && (await inapoi("telefon")) && new URL(p.url()).pathname === "/oferte");

    // ---- comanda
    await T.mergi("/comenzi");
    // S37 (M24): pe telefon documentele stau in caseta lor, strânsa; „Doc. ▾” de pe card o desface
    await p.evaluate(() => [...document.querySelectorAll("tr.selectabil .card-butoane button")].find((b) => b.textContent.startsWith("Doc.")).click());
    await asteapta(() => p.evaluate(() => Boolean(document.querySelector('.casete-comanda a[href*="/documente/"]'))), 5000);
    await clic("Deviz ofertă detaliat", ".lista-documente");
    v.verifica("documentul comenzii se deschide; înapoi, comanda deschisă", (await desenat()) && (await inapoi("telefon")) && (await p.evaluate(() => Boolean(document.querySelector(".casete-comanda")))));

    // ---- pe 390 px, si fara foaie de partajare: se descarca
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await T.mergi(`/oferte/${oferta.id}#preturi`);
    await asteapta(() => p.evaluate(() => document.querySelectorAll('#documente a[href*="/documente/"]').length >= 2));
    await clic("Deviz ofertă detaliat", "#documente");
    await desenat();
    await pauza(500);
    await captura("pdf-390");
    const cdpB = await browser.target().createCDPSession();
    await cdpB.send("Browser.setDownloadBehavior", { behavior: "deny", browserContextId: p.browserContext().id, eventsEnabled: true });
    const pornite = [];
    cdpB.on("Browser.downloadWillBegin", (e) => pornite.push(e.suggestedFilename));
    await p.evaluate(() => { navigator.canShare = () => false; document.querySelectorAll(".viz-bara button")[1].click(); });
    await asteapta(async () => pornite.length > 0, 4000);
    v.verifica("unde partajarea nu există, fișierul se descarcă, cu numele lui", pornite[0] === pdf.nume, pornite.join(", "));

   });

   const cuAdminul = cuTelefon(contAdmin, parolaAdmin, async ({ T, p, captura, vizualizator, gata, desenat, inapoi, clic }) => {
    // ---- fisa soferului
    await T.mergi(`/comenzi/fisa-soferului?c=${comanda.id}`);
    await asteapta(() => p.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Deschide PDF" && !b.disabled)));
    await clic("Deschide PDF");
    await asteapta(async () => (await vizualizator()) !== null, 20000);
    await desenat();
    await asteapta(() => p.evaluate(() => Boolean(document.querySelector(".viz-legatura"))), 4000);
    await captura("fisa-soferului-430");
    const fisa = { ...(await vizualizator()), telefoane: await p.evaluate(() => [...document.querySelectorAll('.viz-legatura[href^="tel:"]')].length) };
    v.verifica("fișa șoferului se vede, cu telefoanele ei de apelat", /^fisa-soferului-.*\.pdf$/.test(fisa.nume) && fisa.desene > 0 && fisa.telefoane > 0, `${fisa.nume}, ${fisa.telefoane} telefoane`);
    v.verifica("înapoi din fișa șoferului: pagina ei", (await inapoi("telefon")) && new URL(p.url()).pathname === "/comenzi/fisa-soferului");
    await clic("Descarcă pentru WhatsApp");
    v.verifica("„Descarcă pentru WhatsApp” duce la același vizualizator, cu „Trimite / Salvează”", (await gata()) && (await inapoi("buton")));

    // ---- exportul
    await T.mergi("/zona-tehnica/export");
    await captura("export-430");
    const ex = await p.evaluate(() => ({ text: document.querySelector("main").innerText, legatura: Boolean(document.querySelector('a[href*="/export"].buton')) }));
    v.verifica("„Descarcă tot” nu se face din aplicația instalată: trimite la browser", /din browser, nu din aplicația instalată/.test(ex.text) && !ex.legatura);
    v.verifica("în aplicația instalată, antetul are loc în plus deasupra", (await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".bara-sus")).paddingTop))) === 12);
   });

   const inBrowser = async () => {

    // ---- in browserul obisnuit: ca inainte
    const B = await telefon(browser, adresa, cont, parola, { latime: 430, inaltime: 932 });
    v.verifica("în browser, antetul e ca înainte", (await B.page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".bara-sus")).paddingTop))) === 4);
    await B.mergi(`/oferte/${oferta.id}#preturi`);
    await asteapta(() => B.page.evaluate(() => document.querySelectorAll('#documente a[href*="/documente/"]').length >= 2));
    let ferestre = 0;
    browser.on("targetcreated", (t) => void (t.type() === "page" && t.opener() === B.page.target() && ferestre++));
    await B.page.evaluate(() => [...document.querySelectorAll("#documente a")].find((a) => /Deviz ofertă detaliat/.test(a.textContent)).click());
    await asteapta(async () => ferestre > 0, 5000);
    v.verifica("în browser, documentul se deschide în filă nouă, ca înainte", ferestre === 1 && !(await B.page.evaluate(() => Boolean(document.querySelector(".vizualizator")))));
    const legaturi = await B.page.evaluate(() => [...document.querySelectorAll("#documente a")].map((a) => `${a.target}|${a.rel}|${/descarca=da/.test(a.href)}`));
    v.verifica("în browser, „Descarcă” descarcă direct, ca înainte", legaturi.includes("||true") && legaturi.includes("_blank|noreferrer|false"), [...new Set(legaturi)].join("  "));
   };
   await Promise.all([cuAgentul, cuAdminul, inBrowser()]);
  } finally {
    await browser.close();
  }
});
process.exit(v.sumar() === 0 ? 0 : 1);
