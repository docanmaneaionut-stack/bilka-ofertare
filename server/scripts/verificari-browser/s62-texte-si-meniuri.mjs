// Punctul 62.2 (docs/FISA-SERVER.md v1.18): TEXTELE TAIATE SI MENIURILE, PE TELEFON. Pe o instanta de proba, trece prin
// toate paginile, cu Admin general si cu Agent, pe 360, 390 si 430 px, cu literele de pe Windows si cu ele latite cu 15 %
// (litera iPhone-ului e mai lata), si numara:
//   - textele de pe butoane, file si pastile care ies din ele, din ecran sau sunt taiate (tabelele cu derulare proprie nu
//     intra aici; randurile care se trag anume lateral se numara separat);
//   - meniurile „⋯” / „PDF ▾” si lista totalului care nu se vad intregi (8 px pana la margini), cu butonul in stanga, in
//     dreapta si pe ultimul rand; daca se inchid la atingerea unui loc din afara;
//   - paginile care ies din ecran in lateral;
//   - punctul 63 (v1.19): cele patru randuri trase cu degetul (statusurile, rubricile, filtrele din Oferte si Comenzi) -
//     pastilele lor nu se numara ca taiate, dar fiecare trebuie sa poata fi adusa intreaga pe ecran, iar cea activa sa se
//     vada; cum se poarta la deget si la schimbari spune s63-randuri-trase.mjs.
// Folosire, din server/: node scripts/verificari-browser/s62-texte-si-meniuri.mjs <folderul interfetei construite> <folder-capturi> [doar-numara]
import { writeFileSync } from "node:fs";
import path from "node:path";
import { argumente, asteapta, cuDatele, pauza, porneste, telefon, verificari } from "./s62-pregatire.mjs";

const [webDist, capturi, mod] = argumente("s62-texte-si-meniuri.mjs");
const doarNumara = mod === "doar-numara";
const v = verificari();
const LATIMI = [360, 390, 430];
const LITERE = ["Windows", "+15 %"];

// in pagina: literele latite - aceleasi fonturi, marite cu 15 %, cu inaltimea randului neschimbata
const pregatesteLiterele = () => {
  if (document.getElementById("litere-late")) return;
  const s = document.createElement("style");
  s.id = "litere-late";
  s.textContent = [["Segoe UI", 400], ["Segoe UI Semibold", 600], ["Segoe UI Bold", 700]].map(([f, g]) => `@font-face{font-family:"Litere late";src:local("${f}");font-weight:${g};size-adjust:115%}`).join("") + `html.litere-late{font-family:"Litere late",system-ui!important}`;
  document.head.append(s);
};

// in pagina: textele de pe butoane, file si pastile
const texte = () => {
  const ALESE = 'button, a.buton, label.buton, [role="tab"], [role="menuitem"], .meniu a, .pastila, .eticheta, [class^="status-"], [class*=" status-"], [class^="eticheta-"], [class*=" eticheta-"], .stare-salvare, .numar-ciorne, .total-semn, .salt-rubrica, .bifa-rapida, .metoda-sumei, summary';
  const probleme = [];
  const latime = document.documentElement.clientWidth;
  let cate = 0;
  for (const e of document.querySelectorAll(ALESE)) {
    if (!e.checkVisibility({ visibilityProperty: true }) || e.closest(".ascuns-vizual")) continue;
    const cutie = e.getBoundingClientRect();
    if (cutie.width === 0 || cutie.height === 0) continue;
    const text = e.innerText.replace(/\s+/g, " ").trim();
    if (!text) continue;
    cate++;
    const fel = new Set();
    const plimba = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = plimba.nextNode(); n; n = plimba.nextNode()) {
      if (!n.data.trim() || !n.parentElement.checkVisibility({ visibilityProperty: true }) || n.parentElement.closest(".ascuns-vizual") || parseFloat(getComputedStyle(n.parentElement).fontSize) === 0) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const t = [...r.getClientRects()].filter((x) => x.width > 0);
      if (t.length === 0) continue;
      const [st, dr, su, jo] = [Math.min(...t.map((x) => x.left)), Math.max(...t.map((x) => x.right)), Math.min(...t.map((x) => x.top)), Math.max(...t.map((x) => x.bottom))];
      if (getComputedStyle(e).display !== "inline" && (st < cutie.left - 1 || dr > cutie.right + 1 || su < cutie.top - 3 || jo > cutie.bottom + 3)) fel.add("iese din el");
      // tabelul cu derulare proprie nu intra aici; un rand care se trage lateral, separat
      let scutit = false;
      for (let p = n.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const c = getComputedStyle(p);
        if (c.overflowX === "visible" && c.overflowY === "visible") continue;
        const q = p.getBoundingClientRect();
        const lateral = st < q.left - 1 || dr > q.right + 1;
        const pesteSus = c.overflowY === "hidden" && (su < q.top - 3 || jo > q.bottom + 3);
        if (!lateral && !pesteSus) continue;
        const seTrage = (c.overflowX === "auto" || c.overflowX === "scroll") && p.scrollWidth > p.clientWidth;
        if (seTrage) {
          if (!p.querySelector("table") && !p.matches(".rand-tras")) fel.add("rând care se trage lateral");
          scutit = true;
        } else fel.add("tăiat");
        break;
      }
      if (!scutit && (st < -1 || dr > latime + 1)) fel.add("iese din ecran");
    }
    if (fel.size) probleme.push({ text: text.slice(0, 90), clasa: String(e.className).slice(0, 60), fel: [...fel].join(" + ") });
  }
  return { cate, probleme, pagina: document.documentElement.scrollWidth - latime };
};

// in pagina: randurile trase cu degetul (punctul 63)
const randurile = () => {
  const rele = [];
  let cate = 0;
  for (const r of document.querySelectorAll(".rand-tras")) {
    if (!r.checkVisibility() || r.clientWidth === 0) continue;
    cate++;
    const nume = r.getAttribute("aria-label") ?? "Statusul ofertei";
    const q = r.getBoundingClientRect();
    const pastile = [...r.children];
    if (new Set(pastile.map((b) => Math.round(b.getBoundingClientRect().top))).size !== 1) rele.push(`${nume}: nu e pe un singur rând`);
    const capat = r.scrollWidth - r.clientWidth;
    const [st, dr] = [r.scrollLeft > 1, r.scrollLeft < capat - 1];
    if ((r.dataset.continua ?? "") !== [st && "stanga", dr && "dreapta"].filter(Boolean).join(" ")) rele.push(`${nume}: marginea nu spune că rândul continuă`);
    if ((st || dr) && getComputedStyle(r).maskImage === "none") rele.push(`${nume}: marginea nu e estompată`);
    const activa = r.querySelector(".activ, .activa, .status-curent");
    if (activa) {
      const a = activa.getBoundingClientRect();
      if (a.left < q.left + (st ? 24 : -1) || a.right > q.right - (dr ? 24 : -1)) rele.push(`${nume}: „${activa.innerText.trim()}”, activă, nu se vede întreagă`);
    } else if (!r.matches(".bara-rubrici")) rele.push(`${nume}: nicio pastilă activă`);
    // fiecare, adusa pe ecran: intreaga, cu textul in ea, pe o linie
    const loc = r.scrollLeft;
    for (const b of pastile) {
      r.scrollLeft = b.offsetLeft - pastile[0].offsetLeft - (r.clientWidth - b.offsetWidth) / 2;
      const c = b.getBoundingClientRect();
      const t = document.createRange();
      t.selectNodeContents(b);
      const l = [...t.getClientRects()];
      const cap = [r.scrollLeft > 1 ? 24 : -1, r.scrollLeft < capat - 1 ? 24 : -1];
      if (c.left < q.left + cap[0] || c.right > q.right - cap[1] || Math.min(...l.map((x) => x.left)) < c.left - 1 || Math.max(...l.map((x) => x.right)) > c.right + 1 || b.offsetHeight > 34) rele.push(`${nume}: „${b.innerText.trim()}” nu se poate aduce întreagă`);
    }
    r.scrollLeft = loc;
  }
  return { cate, rele };
};

// in pagina: tot ce e strans se deschide (rubricile ofertei, „details”, filtrele)
const deschideTot = () => {
  for (const d of document.querySelectorAll("main details:not(.ajutor-pagina)")) d.open = true;
  for (const h of document.querySelectorAll(".rubrica.stransa > section.panou > h2")) h.click();
};

// in pagina: meniul deschis acum se vede intreg?
const vedeMeniul = (selector) => {
  const m = [...document.querySelectorAll(selector)].find((x) => x.checkVisibility());
  if (!m) return { lipsa: true };
  const r = m.getBoundingClientRect();
  const taiate = [];
  const verificate = [...m.querySelectorAll("li button, .compunere-rand-buton")].filter((x) => x.checkVisibility());
  for (const b of verificate) {
    b.scrollIntoView({ block: "nearest" });
    const q = b.getBoundingClientRect();
    const [x1, x2, y] = [q.left + 3, q.right - 3, (q.top + q.bottom) / 2];
    for (const x of [x1, x2]) if (!b.contains(document.elementFromPoint(x, y))) taiate.push(b.innerText.split("\n")[0]);
  }
  m.scrollTop = 0;
  const [st, dr, su, jo] = [r.left, innerWidth - r.right, r.top, innerHeight - r.bottom].map(Math.round);
  return { st, dr, su, jo, latime: Math.round(r.width), randuri: verificate.length, taiate: [...new Set(taiate)], bun: Math.min(st, dr, su, jo) >= 8 && taiate.length === 0 };
};

await cuDatele("telefon62a", webDist, async ({ adresa, cont, parola, contAdmin, parolaAdmin, oferta, inLucru, varianta, ciorna, deComandat, comanda }) => {
  const browser = await porneste();
  const gasite = new Map();
  const total = { texte: 0, iesite: 0 };
  const meniuri = { cate: 0, bune: 0, rele: [] };
  const trase = { cate: 0, rele: [] };
  const noteaza = (cine, unde, latime, litere, r) => {
    total.texte += r.cate;
    for (const p of r.probleme) {
      const cheie = `${p.clasa}|${p.text}|${p.fel}|${unde}`;
      const g = gasite.get(cheie) ?? { ...p, unde, cine: new Set(), pe: new Set() };
      g.cine.add(cine);
      g.pe.add(`${latime}${litere === "+15 %" ? "+15%" : ""}`);
      gasite.set(cheie, g);
    }
    if (r.pagina > 1) {
      total.iesite++;
      const cheie = `pagina|${unde}`;
      const g = gasite.get(cheie) ?? { text: "(pagina întreagă)", clasa: "", fel: "pagina se trage lateral", unde, cine: new Set(), pe: new Set() };
      g.cine.add(cine);
      g.pe.add(`${latime}${litere === "+15 %" ? "+15%" : ""}: ${r.pagina} px`);
      gasite.set(cheie, g);
    }
  };
  const cap = (p) => p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  try {
    const conturi = { "Admin general": [contAdmin, parolaAdmin], Agent: [cont, parola] };
    // paginile intregi, cu starile lor
    const fila = (id, f) => [`ofertă · ${f}`, `/oferte/${id}#${f}`];
    const comune = [["listă oferte", "/oferte"], ["află preț", "/oferte/afla-pret"], ["comenzi", "/comenzi", "comanda"], ["paleți", "/comenzi/paleti"], ["fișa șoferului", `/comenzi/fisa-soferului?c=${comanda.id}`], ["vânzări", "/vanzari"], ["contul meu", "/cont"]];
    const deOferta = [["comandată", oferta], ["în lucru", inLucru], ["variantă", varianta], ["ciornă", ciorna]].flatMap(([n, o]) => ["date-generale", "produse", "preturi"].map((f) => { const [u, c] = fila(o.id, f); return [`${u} (${n})`, c, "rubrici"]; }));
    const A0 = await telefon(browser, adresa, ...conturi["Admin general"]);
    await A0.mergi("/zona-tehnica");
    const dinMeniu = await A0.page.evaluate(() => [...new Set([...document.querySelectorAll("nav.meniu a")].map((a) => a.getAttribute("href")))]);
    const amanunte = [];
    for (const l of ["compartimente", "liste", "produse"]) {
      await A0.mergi(`/zona-tehnica/${l}`);
      const h = await A0.page.evaluate((i) => [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")).find((x) => x?.startsWith(i) && !x.endsWith("/nou")) ?? null, `/zona-tehnica/${l}/`);
      if (h) amanunte.push([`zona tehnică · ${l} · amănunt`, h]);
    }
    await A0.page.close();
    const alTehnicii = [...dinMeniu.filter((h) => h.startsWith("/zona-tehnica")).map((h) => [h.replace("/zona-tehnica/", "zona tehnică · "), h]), ...amanunte, ["zona tehnică · produs nou", "/zona-tehnica/produse/nou"]];
    const client = (await (async () => { const t = await telefon(browser, adresa, cont, parola); const id = await t.page.evaluate(async (o) => (await (await fetch(`/api/oferte/${o}`)).json()).oferta.client.id, oferta.id); await t.page.close(); return id; })());
    const lucruri = [
      ...[...alTehnicii, ...comune, ...deOferta, ["fișa clientului", `/clienti/${client}`]].map((x) => ["Admin general", ...x]),
      ...[...comune, ["ofertă nouă", "/oferte/noua"], ...deOferta, ["fișa clientului", `/clienti/${client}`]].map((x) => ["Agent", ...x]),
      ["Intrarea", "intrarea în cont", "/"],
    ];

    const meniulBun = async (page, unde, latime, selector, inchide = true) => {
      await pauza(120);
      const m = await page.evaluate(vedeMeniul, selector);
      meniuri.cate++;
      if (m.bun) meniuri.bune++;
      else meniuri.rele.push(`${unde}, ${latime} px: ${m.lipsa ? "nu s-a deschis" : `margini ${m.st}/${m.dr}/${m.su}/${m.jo}${m.taiate?.length ? `; tăiate: ${m.taiate.slice(0, 3).join(", ")}` : ""}`}`);
      if (!inchide) return m;
      // o atingere intr-un loc fara buton, din afara meniului
      meniuri.inchideri ??= 0;
      const afara = await page.evaluate((s) => {
        const u = [...document.querySelectorAll(s)].find((x) => x.checkVisibility())?.getBoundingClientRect();
        for (let y = innerHeight - 30; y > 8; y -= 8) for (const x of [4, innerWidth - 4, innerWidth / 2]) {
          // (si o atingere pe fasia ingusta de langa meniu e data meniului: locul e la peste un deget de el)
          if (u && x >= u.left - 24 && x <= u.right + 24 && y >= u.top - 24 && y <= u.bottom + 24) continue;
          // (o atingere langa un buton e data butonului: in jurul locului ales nu e niciunul)
          const liber = [-24, 0, 24].every((dx) => [-24, 0, 24].every((dy) => {
            const e = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, x + dx)), y + dy);
            return !e?.closest("button, a, input, select, textarea, label, summary, tr.selectabil, h2, .meniu-actiuni");
          }));
          if (liber) return { x, y };
        }
        return null;
      }, selector);
      if (!afara) {
        meniuri.faraLoc = (meniuri.faraLoc ?? 0) + 1;
        return m;
      }
      await page.touchscreen.tap(afara.x, afara.y);
      const inca = !(await asteapta(() => page.evaluate((s) => ![...document.querySelectorAll(s)].some((x) => x.checkVisibility()), selector), 2000));
      meniuri.inchideri++;
      if (inca) meniuri.rele.push(`${unde}, ${latime} px: nu se închide la atingerea din afară`);
      return m;
    };

    // meniurile dintr-o pagina: butonul din stanga, din dreapta, de pe primul si de pe ultimul rand
    const meniurile = async (page, unde, latime) => {
      const cate = await page.evaluate(() => [...document.querySelectorAll(".meniu-actiuni > button")].filter((b) => b.checkVisibility()).length);
      const alese = [...new Set([0, 1, cate - 2, cate - 1])].filter((i) => i >= 0 && i < cate);
      for (const i of alese) {
        for (const asezare of i >= cate - 2 && cate > 2 ? ["end", "start"] : ["nearest"]) {
          await page.evaluate((k, a) => {
            const b = [...document.querySelectorAll(".meniu-actiuni > button")].filter((x) => x.checkVisibility())[k];
            if (!b) return;
            if (!b.closest(".oferta-fix")) b.scrollIntoView({ block: a });
            if (a === "end") window.scrollTo(0, document.documentElement.scrollHeight);
          }, i, asezare);
          await pauza(60);
          const loc = await page.evaluate((k) => {
            const b = [...document.querySelectorAll(".meniu-actiuni > button")].filter((x) => x.checkVisibility())[k];
            if (!b) return null;
            const r = b.getBoundingClientRect();
            b.click();
            return { eticheta: b.textContent.trim(), parte: (r.left + r.right) / 2 < innerWidth / 2 ? "stânga" : "dreapta" };
          }, i);
          if (!loc) {
            meniuri.rele.push(`${unde}, ${latime} px: pagina s-a schimbat (${await page.evaluate(() => location.pathname)})`);
            return;
          }
          await meniulBun(page, `${unde}, „${loc.eticheta}” ${i + 1} din ${cate}, în ${loc.parte}${asezare === "end" ? ", ultimul rând jos" : ""}`, latime, ".meniu-actiuni ul");
          await page.evaluate(() => document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })) && document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
          await pauza(40);
        }
      }
      if (await page.evaluate(() => { const b = document.querySelector("button.total-buton"); b?.click(); return Boolean(b); })) {
        await meniulBun(page, `${unde}, lista totalului`, latime, ".compunere-plutitoare");
        await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
      }
    };

    const lucreaza = async (parte) => {
      const pagini = {};
      for (const [cine, unde, cale, stare] of parte) {
        if (cine === "Intrarea") {
          const page = await (await browser.createBrowserContext()).newPage();
          await cap(page);
          await page.goto(`${adresa}/`, { waitUntil: "networkidle0" });
          pagini[cine] = { page, mergi: async () => undefined };
        }
        const { page, mergi } = (pagini[cine] ??= await telefon(browser, adresa, ...conturi[cine]));
        await cap(page);
        await mergi(cale);
        if (stare === "comanda") {
          await page.evaluate(() => document.querySelector("tr.selectabil td.numar-oferta")?.click());
          await asteapta(() => page.evaluate(() => Boolean(document.querySelector(".casete-comanda"))), 4000);
        }
        await page.evaluate(pregatesteLiterele);
        await page.evaluate(deschideTot);
        await pauza(250);
        for (const latime of LATIMI) {
          await page.setViewport({ width: latime, height: latime === 430 ? 932 : latime === 390 ? 844 : 740, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
          for (const litere of LITERE) {
            await page.evaluate((l) => document.documentElement.classList.toggle("litere-late", l), litere === "+15 %");
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            await pauza(60);
            noteaza(cine, unde, latime, litere, await page.evaluate(texte));
            const t = await page.evaluate(randurile);
            trase.cate += t.cate;
            trase.rele.push(...t.rele.map((x) => `${cine} · ${unde}, ${latime} px, ${litere}: ${x}`));
          }
          await meniurile(page, `${cine} · ${unde}`, latime);
        }
        if (/listă oferte|ofertă · (preturi|produse) \((comandată|în lucru)\)|^comenzi|fișa șoferului/.test(unde)) {
          await page.evaluate(() => { document.documentElement.classList.remove("litere-late"); window.scrollTo(0, 0); });
          await pauza(100);
          await page.screenshot({ path: path.join(capturi, `${cine === "Agent" ? "agent" : "admin"}-${unde.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/-+$/, "")}-430.png`), fullPage: true });
        }
      }
    };
    // ---- ferestrele si listele de sugestii: intregi, cu cele 8 px, fara texte taiate
    const ferestre = [];
    // (comanda manuala o face Admin general; restul, Agentul)
    const ferestrele = async (contul, parolaLui, care) => {
    const F = await telefon(browser, adresa, contul, parolaLui);
    // (paza paginii „Ofertă nouă” întreabă și la încărcarea altei adrese)
    F.page.on("dialog", (d) => void d.accept());
    const apasa = (text) => F.page.evaluate((t) => { const b = [...document.querySelectorAll("button, a")].filter((x) => x.checkVisibility() && !x.disabled && x.textContent.trim().startsWith(t)).at(-1); b?.click(); return Boolean(b); }, text);
    const scrie = async (selector, text) => { await F.page.focus(selector); await F.page.keyboard.type(text); };
    const FERESTRE = [
      ["„Treci la ofertă”", `/oferte/${ciorna.id}`, () => apasa("Treci la ofertă"), ".dialog"],
      ["livrarea de la Bilka", `/oferte/${inLucru.id}`, () => apasa("De comandat"), ".dialog"],
      ["„Comandat”", `/oferte/${deComandat.id}`, () => apasa("Comandat"), ".dialog"],
      ["comandă manuală", "/comenzi", () => apasa("+ Comandă manuală"), ".dialog"],
      ["paza plecării", "/oferte/noua", async () => { await scrie("input[type=tel]", "0799"); await F.page.evaluate(() => [...document.querySelectorAll("nav.meniu a")].find((a) => /Comenzi/.test(a.textContent)).click()); }, ".dialog"],
      ["sugestiile de clienți", "/oferte/noua", () => scrie("input[type=tel]", "0700000"), ".lista-sugestii"],
      ["sugestiile de produse", `/oferte/${inLucru.id}#produse`, () => scrie('.rubrica input[type="search"]', "coama"), ".lista-sugestii"],
      ["copiază oferta", `/oferte/${inLucru.id}?actiune=copie`, async () => undefined, "section.panou:has(h2)"],
    ];
    for (const [nume, cale, deschide, selector] of FERESTRE.filter((_, i) => care.includes(i))) {
      await cap(F.page);
      await F.mergi(cale);
      await F.page.evaluate(pregatesteLiterele);
      await deschide();
      const aparut = await asteapta(() => F.page.evaluate((s) => [...document.querySelectorAll(s)].some((x) => x.checkVisibility()), selector), 4000);
      if (!aparut) {
        ferestre.push(`${nume}: nu s-a deschis`);
        continue;
      }
      for (const latime of LATIMI) for (const litere of LITERE) {
        await F.page.setViewport({ width: latime, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        await F.page.evaluate((l) => document.documentElement.classList.toggle("litere-late", l), litere === "+15 %");
        await pauza(100);
        const r = await F.page.evaluate((s) => {
          const m = [...document.querySelectorAll(s)].find((x) => x.checkVisibility());
          const p = m.parentElement.closest(".fundal-dialog");
          const q = m.getBoundingClientRect();
          return { st: q.left, dr: innerWidth - q.right, jos: p ? p.scrollHeight - (p.scrollTop + m.offsetTop + m.offsetHeight) : 8 };
        }, selector);
        const t = await F.page.evaluate(texte);
        if (Math.min(r.st, r.dr, r.jos) < 8 || t.probleme.length || t.pagina > 1) ferestre.push(`${nume}, ${latime} px, ${litere}: ${JSON.stringify(r)} ${t.probleme.map((x) => `${x.fel}: ${x.text}`).join("; ")}`);
      }
      await F.page.screenshot({ path: path.join(capturi, `fereastra-${FERESTRE.findIndex((x) => x[0] === nume) + 1}-430.png`) });
    }
    await F.page.close();
    };
    const PARTI = 6;
    await Promise.all([ferestrele(contAdmin, parolaAdmin, [3]), ferestrele(cont, parola, [0, 1, 2, 4]), ferestrele(cont, parola, [5, 6, 7]), ...Array.from({ length: PARTI }, (_, k) => lucreaza(lucruri.filter((_, i) => i % PARTI === k)))]);
    console.log(`Ferestre și liste de sugestii: 8, pe cele trei lățimi, cu amândouă felurile de litere. Probleme: ${ferestre.length}.`);
    for (const f of ferestre) console.log(`  ${f}`);

    // ---- capturile lui Ionut: meniul „⋯” din lista de oferte, pe 430 px
    const I = await telefon(browser, adresa, cont, parola, { latime: 430, inaltime: 932 });
    await I.mergi("/oferte");
    // (cu literele late, ca pe iPhone, butonul „⋯” ajunge in stanga)
    await I.page.evaluate(pregatesteLiterele);
    await I.page.evaluate(() => document.documentElement.classList.add("litere-late"));
    await pauza(200);
    await I.page.evaluate(() => { const b = [...document.querySelectorAll("tr.selectabil .meniu-actiuni > button")].find((x) => x.textContent.trim() === "⋯"); b.scrollIntoView({ block: "center" }); b.click(); });
    const ionut = await meniulBun(I.page, "captura lui Ionuț: „⋯” din lista de oferte", 430, ".meniu-actiuni ul", false);
    await I.page.screenshot({ path: path.join(capturi, "meniul-din-lista-430.png") });
    await I.page.evaluate(() => { const b = [...document.querySelectorAll("tr.selectabil .meniu-actiuni > button")].filter((x) => x.textContent.trim() === "⋯").at(-1); document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); window.scrollTo(0, 1e6); b.click(); });
    await meniulBun(I.page, "„⋯” de pe ultimul rând al listei", 430, ".meniu-actiuni ul", false);
    await I.page.screenshot({ path: path.join(capturi, "meniul-de-pe-ultimul-rand-430.png") });

    const lista = [...gasite.values()].map((g) => ({ ...g, cine: [...g.cine], pe: [...g.pe] }));
    const seTrag = lista.filter((g) => g.fel === "rând care se trage lateral");
    const rele = lista.filter((g) => !seTrag.includes(g) && g.fel !== "pagina se trage lateral");
    const pagini = lista.filter((g) => g.fel === "pagina se trage lateral");
    writeFileSync(path.join(capturi, "gasite.json"), JSON.stringify({ texteVerificate: total.texte, rele, seTrag, pagini, meniuri }, null, 1));
    const locuri = (l) => new Set(l.map((g) => `${g.clasa}|${g.text}`)).size;
    console.log(`\nVerificate: ${total.texte} de texte pe ${lucruri.length} pagini × ${LATIMI.length} lățimi × ${LITERE.length} feluri de litere.`);
    console.log(`Texte ieșite sau tăiate: ${rele.length} (pe pagini), ${locuri(rele)} diferite. Rânduri care se trag anume lateral: ${seTrag.length} pastile. Pagini care ies din ecran: ${pagini.length}.`);
    for (const g of rele.slice(0, 80)) console.log(`  [${g.fel}] „${g.text}” .${g.clasa} — ${g.unde} (${g.cine.join(", ")}): ${g.pe.join(", ")}`);
    for (const g of pagini) console.log(`  [pagina] ${g.unde} (${g.cine.join(", ")}): ${g.pe.join(", ")}`);
    console.log(`Meniuri: ${meniuri.bune} din ${meniuri.cate} întregi; atingeri în afară încercate: ${meniuri.inchideri} (la ${meniuri.faraLoc ?? 0} meniul umple ecranul și n-a rămas un loc fără butoane).`);
    for (const m of meniuri.rele.slice(0, 40)) console.log(`  ${m}`);
    console.log(`Rânduri trase cu degetul (punctul 63): ${trase.cate} verificate, ${trase.rele.length} probleme.`);
    for (const t of trase.rele.slice(0, 40)) console.log(`  ${t}`);
    if (!doarNumara) {
      v.verifica("niciun text de pe un buton, o filă sau o pastilă nu iese din el, din ecran și nu e tăiat", rele.length === 0, `${rele.length}`);
      v.verifica("statusurile, rubricile și filtrele: un singur rând, cu pastila activă la vedere și cu fiecare pastilă de adus întreagă", trase.cate > 0 && trase.rele.length === 0, `${trase.cate} rânduri`);
      v.verifica("niciun alt rând nu se trage lateral", seTrag.length === 0, `${seTrag.length}`);
      v.verifica("nicio pagină nu iese din ecran în lateral", pagini.length === 0, `${pagini.length}`);
      v.verifica("toate meniurile se văd întregi și se închid la atingerea din afară", meniuri.rele.length === 0, `${meniuri.bune} din ${meniuri.cate}`);
      v.verifica("ferestrele și listele de sugestii se văd întregi, fără texte tăiate", ferestre.length === 0, String(ferestre.length));
      v.verifica("captura lui Ionuț: „⋯” din lista de oferte, pe 430 px, întreg", ionut.bun, JSON.stringify(ionut));
    }
  } finally {
    await browser.close();
  }
});
process.exit(doarNumara || v.sumar() === 0 ? 0 : 1);
