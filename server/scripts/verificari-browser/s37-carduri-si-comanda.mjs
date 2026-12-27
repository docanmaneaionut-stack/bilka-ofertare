// S37 (docs/MODIFICARI-S37.md): CARDURILE DIN OFERTE, COMENZI SI VÂNZĂRI (M23), COMANDA DESCHISA (M24), NOTAREA INCASARII
// (M25). Pe o instanta de proba, cu datele din s37-date.mjs:
//   1. pe 360, 390, 430, 600 si 932 px (pe lat), cu literele de pe Windows si latite cu 15 %, cu cele patru roluri: texte
//      iesite sau taiate, pagini iesite din ecran, valori fara nume, butoane mici sau lipite, texte ajutatoare taiate;
//   2. incasarea, cu cereri numarate: „+ Încasare” si „+ Notează o încasare” nu trimit nimic, doua atingeri pe „Salvează”
//      trimit o data, suma peste rest intreaba, „Renunță” nu noteaza; titlurile casetelor; starea dupa salvare;
//   3. pe calculator si pe telefonul tinut pe lat: aceleasi texte, in aceleasi locuri, ca interfata de dinainte (al
//      treilea argument), in afara casetei Încasări si a greselilor de afisare.
// Folosire, din server/: node scripts/verificari-browser/s37-carduri-si-comanda.mjs <interfata construita> <folder-capturi> [<interfata de dinainte>]
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { dateleS37 } from "./s37-date.mjs";
import { argumente, asteapta, cuDatele, pauza, porneste, pregatesteLiterele, telefon, texte, verificari } from "./s62-pregatire.mjs";

const [webDist, capturi, distVechi] = argumente("s37-carduri-si-comanda.mjs");
const v = verificari();
const ECRANE = [[360, 740], [390, 844], [430, 932], [600, 960], [932, 430]];

// in pagina: ce nu numara texte() - orice text de pe carduri si din comanda deschisa, valorile fara nume, butoanele
const carduri = () => {
  const rele = [];
  const vazut = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const latime = document.documentElement.clientWidth;
  for (const radacina of document.querySelectorAll(".card-lista, .casete-comanda, tr.bloc-comandate, .rand-oferta")) {
    const p = document.createTreeWalker(radacina, NodeFilter.SHOW_TEXT);
    for (let n = p.nextNode(); n; n = p.nextNode()) {
      const e = n.parentElement;
      if (!n.data.trim() || !vazut(e) || e.closest(".ascuns-vizual, .card-rezumat, select, table, .rand-tras, .fundal-dialog")) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const t = [...r.getClientRects()].filter((x) => x.width > 0);
      if (t.length === 0) continue;
      const [st, dr] = [Math.min(...t.map((x) => x.left)), Math.max(...t.map((x) => x.right))];
      let motiv = st < -1 || dr > latime + 1 ? "iese din ecran" : null;
      for (let q = e; q && q !== document.body && !motiv; q = q.parentElement) {
        const c = getComputedStyle(q);
        const b = q.getBoundingClientRect();
        if (c.overflowX !== "visible" && (st < b.left - 1 || dr > b.right + 1)) motiv = "tăiat";
        if (c.overflowY === "hidden" && Math.max(...t.map((x) => x.bottom)) > b.bottom + 3) motiv = "tăiat jos";
      }
      if (motiv) rele.push(`${motiv}: „${n.data.trim().slice(0, 60)}”`);
    }
  }
  const telefonul = document.querySelector(".card-lista, .cap-caseta");
  if (telefonul) {
    for (const c of document.querySelectorAll(".card-lista")) {
      for (const x of c.querySelectorAll(".card-valoare, .card-sume > div")) if (vazut(x) && !x.classList.contains("text-secundar") && !x.querySelector(".card-nume, dt, [class^='status-'], [class*=' status-'], input")) rele.push(`fără nume: „${x.innerText.slice(0, 60)}”`);
      if (/(^|\s)—(\s*$|\s*\n)/.test(c.innerText) || /(^|[^\d.,])0,00 €/.test(c.innerText)) rele.push(`loc gol sau 0,00 €: „${c.innerText.slice(0, 60)}”`);
    }
    const butoane = [...document.querySelectorAll(".card-lista button, .card-lista a.buton, .casete-comanda button, .casete-comanda a.buton, .casete-comanda label.buton")].filter(vazut);
    const cutii = butoane.map((b) => [b, b.getBoundingClientRect()]);
    for (const [b, q] of cutii) if (q.height < 39.5) rele.push(`buton de ${Math.round(q.height)} px: „${b.innerText.trim().slice(0, 40)}”`);
    for (let i = 0; i < cutii.length; i++) for (let j = i + 1; j < Math.min(cutii.length, i + 8); j++) {
      const [[a, x], [b, y]] = [cutii[i], cutii[j]];
      if (a.closest("h4") || b.closest("h4") || a.closest(".meniu-actiuni") !== b.closest(".meniu-actiuni")) continue;
      const dx = Math.max(x.left - y.right, y.left - x.right);
      const dy = Math.max(x.top - y.bottom, y.top - x.bottom);
      if (Math.max(dx, dy) < 7.5) rele.push(`lipite (${Math.round(Math.max(dx, dy))} px): „${a.innerText.trim().slice(0, 30)}” și „${b.innerText.trim().slice(0, 30)}”`);
    }
    // textul ajutator din casute
    const masoara = document.createElement("canvas").getContext("2d");
    for (const i of document.querySelectorAll(".casete-comanda input[placeholder], .card-lista input[placeholder], .casete-comanda textarea[placeholder]")) {
      if (!vazut(i) || !i.placeholder) continue;
      const c = getComputedStyle(i);
      masoara.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
      const loc = i.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
      if (i.tagName === "INPUT" && masoara.measureText(i.placeholder).width > loc + 1) rele.push(`text ajutător tăiat: „${i.placeholder}”`);
    }
  }
  return [...new Set(rele)];
};

const deschideCasetele = () => {
  for (const b of document.querySelectorAll('.cap-caseta button[aria-expanded="false"]')) b.click();
};

await cuDatele("telefon37", webDist, async (i) => {
  const { adresa, cont, parola, comanda, inLucru } = i;
  const { conturi, comenzi, A } = await dateleS37(i);
  conturi.Agent = [cont, parola];
  const browser = await porneste();
  const intra = async (cine, latime = 390, inaltime = 844) => telefon(browser, adresa, ...conturi[cine], { latime, inaltime });
  const deschide = async (page, nume) => {
    await page.evaluate((n) => [...document.querySelectorAll("tr.selectabil")].find((r) => r.innerText.includes(n)).querySelector(".card-client, td.numar-oferta").click(), nume);
    if (!(await asteapta(() => page.evaluate(() => Boolean(document.querySelector(".casete-comanda"))), 6000))) throw new Error(`Comanda nu s-a deschis: ${nume}`);
    await pauza(200);
  };
  const apasa = (page, text, unde = "body") => page.evaluate((t, u) => { const b = [...document.querySelectorAll(`${u} button`)].find((x) => x.checkVisibility() && x.innerText.trim().startsWith(t)); b?.click(); return Boolean(b); }, text, unde);
  try {
    // ---------------------------------------------------------------- 1. asezarea
    const rele = new Map();
    let masurate = 0;
    const lunga = comenzi.lunga.client.nume;
    const unClient = comanda.client.nume;
    const aseaza = async (cine) => {
      const { page, mergi } = await intra(cine);
      const incasari = cine === "Administrator";
      const stari = [
        ["oferte", "/oferte", async () => undefined],
        ["comenzi", "/comenzi", async () => undefined],
        ["comanda lungă, deschisă", "/comenzi", async () => { await deschide(page, lunga); await page.evaluate(deschideCasetele); if (incasari) await apasa(page, "+ Notează o încasare"); }],
        ["comanda din ofertă, deschisă", "/comenzi", async () => { await deschide(page, comanda.numarComplet); await page.evaluate(deschideCasetele); }],
        ["vânzări", "/vanzari", async () => { if (incasari) { await apasa(page, "Trece"); await apasa(page, "Completează sumele"); } }],
        ["ofertă în lucru", `/oferte/${inLucru.id}#produse`, async () => undefined],
      ];
      for (const [nume, cale, fa] of stari) {
        await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        await mergi(cale);
        await page.evaluate(pregatesteLiterele);
        await fa().catch((e) => { if (cine !== "Colaborator") throw e; });
        await pauza(200);
        for (const [latime, inaltime] of ECRANE) {
          await page.setViewport({ width: latime, height: inaltime, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
          for (const late of [false, true]) {
            await page.evaluate((l) => document.documentElement.classList.toggle("litere-late", l), late);
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            await pauza(80);
            masurate++;
            const t = await page.evaluate(texte);
            const gasite = [...(await page.evaluate(carduri)), ...t.probleme.filter((p) => p.fel !== "rând care se trage lateral").map((p) => `${p.fel}: „${p.text}” .${p.clasa}`), ...(t.pagina > 1 ? [`pagina iese cu ${t.pagina} px`] : [])];
            for (const g of gasite) rele.set(`${nume}: ${g}`, [...(rele.get(`${nume}: ${g}`) ?? []), `${cine[0]}${latime}${late ? "+15%" : ""}`]);
          }
        }
      }
      await page.close();
    };
    await Promise.all(["Admin general", "Administrator", "Agent", "Colaborator"].map(aseaza));
    for (const [g, unde] of [...rele].slice(0, 60)) console.log(`  ${g} — ${unde.slice(0, 12).join(", ")}${unde.length > 12 ? " …" : ""}`);
    v.verifica("texte, pagini, nume, butoane, pe 5 lățimi × 2 feluri de litere × 4 roluri", rele.size === 0, `${masurate} de ecrane, ${rele.size} probleme`);

    // ---------------------------------------------------------------- capturile, pe date de proba
    const captureaza = async (latime, inaltime) => {
      const { page, mergi } = await intra("Administrator", latime, inaltime);
      const poza = (n, fullPage = false) => page.screenshot({ path: path.join(capturi, `${n}-${latime}.png`), fullPage });
      const lista = async (p, n, cale) => {
        await p.mergi(cale);
        await p.page.screenshot({ path: path.join(capturi, `${n}-toata-${latime}.png`), fullPage: true });
        await p.page.evaluate(() => document.querySelector("table.cu-carduri").scrollIntoView({ block: "start" }));
        await p.page.screenshot({ path: path.join(capturi, `${n}-${latime}.png`) });
      };
      const agent = await intra("Agent", latime, inaltime);
      await lista(agent, "oferte", "/oferte");
      await agent.page.close();
      await lista({ page, mergi }, "comenzi", "/comenzi");
      await lista({ page, mergi }, "vanzari", "/vanzari");
      await mergi("/comenzi");
      await deschide(page, lunga);
      await page.evaluate(() => document.querySelector("tr.deschisa").scrollIntoView({ block: "start" }));
      await poza("comanda-deschisa");
      await page.evaluate(deschideCasetele);
      await pauza(200);
      await poza("comanda-toate-casetele", true);
      await page.close();
    };
    const peCalculator = async () => {
      const { page, mergi } = await intra("Administrator");
      await page.setViewport({ width: 1366, height: 900 });
      await mergi("/comenzi");
      await deschide(page, lunga);
      await page.evaluate(() => document.querySelector("tr.deschisa").scrollIntoView({ block: "start" }));
      await page.screenshot({ path: path.join(capturi, "comanda-deschisa-1366.png") });
      await page.close();
    };
    await Promise.all([captureaza(360, 740), captureaza(430, 932), peCalculator()]);

    // ---------------------------------------------------------------- 2. incasarea, cu cererile numarate
    const incasarea = async (ecran, latime, inaltime) => {
      const noua = (await A.vrea(201, "POST", "/api/comenzi", { client: { nume: `Client ${ecran}`, telefon: ecran === "telefon" ? "0700000201" : "0700000202", localitate: "Focșani" }, rezumat: "țiglă metalică Iberic, 85 mp", totalLei: "4850", contAlocatId: null })).corp.comanda;
      const pagina = await telefon(browser, adresa, ...conturi.Administrator, { latime, inaltime });
      const { page, mergi } = pagina;
      const verifica = (n, b, d) => v.verifica(`${ecran} · ${n}`, b, d);
      const scrise = [];
      page.on("request", (r) => { if (r.method() !== "GET") scrise.push(`${r.method()} ${new URL(r.url()).pathname}`); });
      if (ecran === "calculator") await page.setViewport({ width: 1366, height: 900 });
      await mergi("/comenzi");
      const lista = async () => (await A.vrea(200, "GET", `/api/comenzi/${noua.id}`)).corp.comanda.incasari;
      const campuri = () => page.evaluate(() => document.querySelectorAll(".formular-incasare").length);
      if (ecran === "telefon") {
        await page.evaluate((n) => [...[...document.querySelectorAll("tr.selectabil")].find((r) => r.innerText.includes(n)).querySelectorAll("button")].find((b) => b.innerText.trim() === "+ Încasare").click(), noua.client.nume);
        await asteapta(async () => (await campuri()) === 1, 5000);
        await pauza(400);
        const sus = await page.evaluate(() => Math.round(document.querySelector('[data-caseta="incasari"]').getBoundingClientRect().top));
        verifica("„+ Încasare” deschide comanda la Încasări, cu formularul desfăcut, fără să trimită ceva", (await campuri()) === 1 && scrise.length === 0 && sus >= -2 && sus < 300, `caseta la ${sus} px de sus; cereri: ${scrise.length}`);
        await page.screenshot({ path: path.join(capturi, `incasare-deschisa-${latime}.png`) });
      } else {
        await deschide(page, noua.client.nume);
        await apasa(page, "+ Notează o încasare");
        verifica("„+ Notează o încasare” doar deschide formularul", (await campuri()) === 1 && scrise.length === 0);
      }
      const suma = async (t) => { await page.evaluate(() => { const c = document.querySelector('.formular-incasare input[inputmode="decimal"]'); c.focus(); c.select(); }); await page.keyboard.type(t); };
      const atinge = async (text, unde, ori = 1) => {
        const loc = await page.evaluate((t, u) => { const b = [...document.querySelectorAll(`${u} button`)].find((x) => x.checkVisibility() && x.innerText.trim().startsWith(t)); if (!b) return null; b.scrollIntoView({ block: "center" }); const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, text: b.innerText.trim(), stins: b.disabled }; }, text, unde);
        if (!loc) throw new Error(`Nu găsesc butonul „${text}”`);
        for (let k = 0; k < ori; k++) await (ecran === "telefon" ? page.touchscreen.tap(loc.x, loc.y) : page.mouse.click(loc.x, loc.y));
        await pauza(250);
        return loc;
      };
      await suma("700");
      await atinge("Renunță", ".formular-incasare");
      verifica("„Renunță” închide și nu notează nimic", (await campuri()) === 0 && scrise.length === 0 && (await lista()).length === 0);
      await atinge("+ Notează o încasare", '[data-caseta="incasari"]');
      await suma("5000");
      await atinge("Avans", ".formular-incasare");
      await atinge("Salvează", ".formular-incasare");
      const intrebare = await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText ?? "");
      verifica("suma peste rest întreabă, cu diferența", intrebare.includes("150,00 lei") && scrise.length === 0);
      await page.screenshot({ path: path.join(capturi, `peste-rest-${latime}.png`) });
      await atinge("Schimb suma", '[role="dialog"]');
      await suma("2000");
      await atinge("numerar", ".formular-incasare");
      await page.evaluate(() => document.querySelector('[data-caseta="incasari"]').scrollIntoView({ block: "start" }));
      await page.screenshot({ path: path.join(capturi, `incasare-completata-${latime}.png`) });
      const buton = await atinge("Salvează", ".formular-incasare", 2);
      await asteapta(async () => (await campuri()) === 0, 5000);
      const notate = await lista();
      verifica("două atingeri pe „Salvează” notează o singură încasare", notate.length === 1 && scrise.length === 1 && buton.text === "Salvează: 2.000,00 lei · numerar", `„${buton.text}”; cereri: ${scrise.length}; încasări: ${notate.length}`);
      const dupa = await page.evaluate(() => ({ rest: document.querySelector(".rest-incasat").innerText, desfacute: [...document.querySelectorAll('.cap-caseta button[aria-expanded="true"] .cap-titlu')].map((x) => x.innerText) }));
      verifica("după salvare: restul scăzut, casetele cum erau", /2\.850,00 lei/.test(dupa.rest) && (ecran === "calculator" || dupa.desfacute.join() === "Încasări"), JSON.stringify(dupa));
      await page.close();
    };
    await Promise.all([incasarea("telefon", 390, 844), incasarea("calculator", 1366, 900)]);

    // ---------------------------------------------------------------- 3. fata de interfata de dinainte
    if (distVechi && existsSync(path.join(distVechi, "index.html"))) {
      const TIP = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
      const clientId = (await i.s.vrea(200, "GET", `/api/oferte/${i.oferta.id}`)).corp.oferta.client.id;
      const ale = (page) => page.evaluate(() => {
        const r = [];
        for (const x of document.querySelectorAll("main *, .antet-pagina *")) {
          if (!x.checkVisibility() || x.closest('[data-caseta="incasari"]')) continue;
          const caseta = x.closest(".caseta");
          if (caseta?.querySelector("h4")?.innerText.trim().toLowerCase() === "încasări") continue;
          const t = [...x.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join("").replace(/\s+/g, " ").trim();
          if (!t) continue;
          const q = x.getBoundingClientRect();
          const o = (caseta ?? document.body).getBoundingClientRect();
          r.push({ t, x: Math.round(q.left - (caseta ? o.left : 0)), y: Math.round(q.top - o.top), l: Math.round(q.width), inCaseta: Boolean(caseta) });
        }
        return r;
      });
      const ia = async (vechi, latime, inaltime, cine) => {
        const p = await intra(cine);
        if (vechi) {
          await p.page.setRequestInterception(true);
          p.page.on("request", (r) => {
            const u = new URL(r.url());
            if (u.origin !== adresa || u.pathname.startsWith("/api")) return void r.continue();
            const f = path.join(distVechi, u.pathname);
            const cale = path.extname(u.pathname) && existsSync(f) ? f : path.join(distVechi, "index.html");
            void r.respond({ status: 200, contentType: TIP[path.extname(cale)] ?? "application/octet-stream", body: readFileSync(cale) });
          });
          await p.page.setCacheEnabled(false);
        }
        await p.page.setViewport({ width: latime, height: inaltime });
        const luate = {};
        for (const [n, cale, client] of [["oferte", "/oferte"], ["comenzi", "/comenzi"], ["vânzări", "/vanzari"], ["comanda din ofertă", "/comenzi", comanda.numarComplet], ["comanda manuală", "/comenzi", lunga], ["fișa clientului", `/clienti/${clientId}`], ["paleți", "/comenzi/paleti"], ["fișa șoferului", `/comenzi/fisa-soferului?c=${comanda.id}`], ["ofertă, prețuri", `/oferte/${inLucru.id}#preturi`]]) {
          await p.mergi(cale);
          if (client) await deschide(p.page, client);
          luate[n] = await ale(p.page);
        }
        await p.page.close();
        return luate;
      };
      for (const [latime, inaltime, cine] of [[1366, 900, "Administrator"], [932, 430, "Agent"]]) {
        const [vechi, nou] = await Promise.all([ia(true, latime, inaltime, cine), ia(false, latime, inaltime, cine)]);
        for (const n of Object.keys(vechi)) {
          const deschisa = n.startsWith("comanda ");
          const spus = (x) => (x ? `${x.t} @${x.x},${x.y} ${x.l}` : "—");
          const altfel = [];
          for (let k = 0; k < Math.max(vechi[n].length, nou[n].length); k++) {
            const [a, b] = [vechi[n][k], nou[n][k]];
            const loc = a && b && Math.abs(a.x - b.x) <= (deschisa ? 6 : 1) && (Math.abs(a.y - b.y) <= 1 || (deschisa && !a.inCaseta));
            if (!a || !b || a.t.replace(/lei lei$/, "lei").replace(/^(\d+)\.(\d+) %$/, "$1,$2 %") !== b.t || !loc) altfel.push(`${spus(a)}  →  ${spus(b)}`);
          }
          v.verifica(`${latime} px · ${n}: ca înainte`, vechi[n].length > 0 && altfel.length === 0, `${vechi[n].length} de texte`);
          for (const x of altfel.slice(0, 8)) console.log(`      ${x}`);
        }
      }
    }
  } finally {
    await browser.close();
  }
});
process.exit(v.sumar() === 0 ? 0 : 1);
