// Punctul 63 (docs/FISA-SERVER.md v1.19): RANDURILE TRASE CU DEGETUL, PE TELEFON - statusurile si rubricile ofertei,
// filtrele din Oferte si Comenzi. Pe o instanta de proba, la 360, 390 si 430 px:
//   - capul ofertei revine la circa 119 px in fila „Produse”;
//   - la deschidere, pastila activa se vede intreaga (si „Comandat”, ultimul status);
//   - tras cu degetul, randul se misca si ramane unde l-a lasat omul; pagina nu se misca pe verticala;
//   - la schimbarea filtrului, a statusului sau a rubricii, randul se trage singur; pagina nu se misca pe verticala.
// Asezarea pe toate paginile o masoara s62-texte-si-meniuri.mjs.
// Folosire, din server/: node scripts/verificari-browser/s63-randuri-trase.mjs <folderul interfetei construite> <folder-capturi>
import path from "node:path";
import { argumente, asteapta, cuDatele, pauza, porneste, telefon, verificari } from "./s62-pregatire.mjs";

const [webDist, capturi] = argumente("s63-randuri-trase.mjs");
const v = verificari();

await cuDatele("telefon63", webDist, async ({ adresa, cont, parola, contAdmin, parolaAdmin, oferta, inLucru, varianta, ciorna }) => {
  const browser = await porneste();
  // pe fiecare latime se schimba statusul altei oferte
  const deSchimbat = { 360: inLucru, 390: varianta, 430: null };
  try {
    await Promise.all([[360, 740], [390, 844], [430, 932]].map(async ([latime, inaltime]) => {
      const verifica = (nume, bine, amanunt) => v.verifica(`${latime} px · ${nume}`, bine, amanunt);
      const T = await telefon(browser, adresa, cont, parola, { latime, inaltime, instalata: latime === 430 });
      const lucru = async ({ page, mergi }) => {
        const rand = (selector) => page.evaluate((s) => {
          const r = document.querySelector(s);
          const q = r.getBoundingClientRect();
          const a = r.querySelector(".activ, .activa, .status-curent");
          const c = a?.getBoundingClientRect();
          const [st, dr] = [r.scrollLeft > 1, r.scrollLeft < r.scrollWidth - r.clientWidth - 1];
          return { x: Math.round(r.scrollLeft), y: Math.round(scrollY), mijloc: q.top + q.height / 2, activa: a?.innerText.replace(/\s+/g, " ").trim(), vazuta: Boolean(c) && c.left >= q.left + (st ? 24 : -1) && c.right <= q.right - (dr ? 24 : -1), continua: r.dataset.continua ?? "" };
        }, selector);
        const deget = async (y, dx) => {
          const cdp = await page.createCDPSession();
          const x = latime / 2 - dx / 2;
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          for (let k = 1; k <= 8; k++) {
            await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * k) / 8, y }] });
            await pauza(16);
          }
          await pauza(120);
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await cdp.detach();
          await pauza(400);
        };
        const apasa = (selector, text) => page.evaluate((s, t) => [...document.querySelectorAll(`${s} button`)].find((b) => b.innerText.trim().startsWith(t)).click(), selector, text);
        return { page, mergi, rand, deget, apasa };
      };
      const { page, mergi, rand, deget, apasa } = await lucru(T);

      // ---- oferta comandata: statusul ei e ultimul
      await mergi(`/oferte/${oferta.id}#produse`);
      const S = ".bara-statusuri";
      const R = ".bara-rubrici";
      const s1 = await rand(S);
      verifica("oferta „Comandat”: la deschidere, statusul ei se vede întreg", s1.activa === "Comandat" && s1.vazuta && s1.x > 0 && s1.y === 0, JSON.stringify(s1));
      const cap = await page.evaluate(() => Math.round(document.querySelector(".oferta-fix").getBoundingClientRect().height));
      verifica("capul ofertei, în fila „Produse”: circa 119 px", latime === 430 ? cap <= 132 : cap <= 124, `${cap} px${latime === 430 ? " (aplicația instalată: 8 px în plus deasupra)" : ""}`);
      await page.screenshot({ path: path.join(capturi, `oferta-comandata-${latime}.png`) });
      await deget(s1.mijloc, 150);
      const s2 = await rand(S);
      await pauza(500);
      const s3 = await rand(S);
      verifica("statusurile, trase cu degetul: se mișcă și rămân unde le-a lăsat omul", s2.x < s1.x - 40 && s3.x === s2.x && s3.y === s1.y, `${s1.x} → ${s2.x}`);

      // ---- rubricile urmeaza pagina
      const r1 = await rand(R);
      const vazute = [];
      const inaltime2 = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < inaltime2; y += 500) {
        await page.evaluate((h) => window.scrollTo(0, h), y);
        await pauza(90);
        const r = await rand(R);
        if (r.activa) vazute.push(r);
      }
      const nume = new Set(vazute.map((r) => r.activa));
      verifica("derulând pagina, rubrica activă se vede mereu întreagă", nume.size >= 4 && vazute.every((r) => r.vazuta), `${nume.size} rubrici; nevăzute: ${vazute.filter((r) => !r.vazuta).map((r) => r.activa).join(", ") || "niciuna"}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await pauza(200);
      const r2 = await rand(R);
      await deget(r2.mijloc, -160);
      const r3 = await rand(R);
      verifica("rubricile, trase cu degetul: se mișcă, pagina nu", r3.x > r2.x + 40 && r3.y === r2.y && r1.continua !== "", `${r2.x} → ${r3.x}`);
      await apasa(R, "Sistem pluvial");
      await asteapta(async () => /Sistem pluvial/.test((await rand(R)).activa ?? ""), 3000);
      await pauza(200);
      const r4 = await rand(R);
      verifica("atingerea unei rubrici duce la ea, iar pastila ei se vede întreagă", /Sistem pluvial/.test(r4.activa) && r4.vazuta && r4.y > 0, r4.activa);

      // ---- alta fila si inapoi: randul rubricilor, ascuns intre timp
      await page.evaluate(() => document.querySelectorAll(".fila-buton")[0].click());
      await pauza(200);
      await page.evaluate(() => document.querySelectorAll(".fila-buton")[1].click());
      await pauza(300);
      const r5 = await rand(R);
      verifica("înapoi în fila „Produse”: rubrica activă se vede", !r5.activa || r5.vazuta, `${r5.activa}`);

      // ---- statusul schimbat
      if (deSchimbat[latime]) {
        await mergi(`/oferte/${deSchimbat[latime].id}#produse`);
        const a = await rand(S);
        await page.evaluate(() => window.scrollTo(0, 400));
        await deget((await rand(S)).mijloc, -200);
        // (la „Transmisă” apare deasupra casuta mentiunilor: conteaza sa nu se miste ce e pe ecran)
        const peEcran = () => page.evaluate(() => Math.round(document.querySelectorAll(".rubrica h2")[1].getBoundingClientRect().top));
        const y = await peEcran();
        const tras = (await rand(S)).x;
        await apasa(S, "Transmisă");
        await asteapta(async () => (await rand(S)).activa === "Transmisă", 5000);
        // (intrebarea „a fost transmisa clientului?” nu schimba nimic aici)
        await pauza(300);
        const b = await rand(S);
        verifica("statusul schimbat: cel nou se vede întreg, pagina nu se mișcă", a.activa === "În lucru" && a.vazuta && tras > 40 && b.activa === "Transmisă" && b.vazuta && (await peEcran()) === y, JSON.stringify({ tras, dupa: b }));
      }
      if (latime === 430) {
        await mergi(`/oferte/${ciorna.id}`);
        verifica("ciorna, fără statusuri: pagina merge", await page.evaluate(() => Boolean(document.querySelector(".oferta-fix, main h1"))));
      }

      // ---- filtrele
      const filtre = async (t, cale, ultimul, captura) => {
        const F = ".filtre-status";
        await t.mergi(cale);
        const f1 = await t.rand(F);
        await t.deget(f1.mijloc, -170);
        const f2 = await t.rand(F);
        const seTrage = await t.page.evaluate((s) => { const r = document.querySelector(s); return r.scrollWidth - r.clientWidth; }, F);
        verifica(`filtrele din ${cale}: „Toate” la vedere; trase cu degetul, rămân unde le-a lăsat omul`, f1.activa === "Toate" && f1.vazuta && f1.x === 0 && (seTrage <= 1 || (f2.x > Math.min(40, seTrage - 2) && f1.continua === "dreapta")), `${f1.x} → ${f2.x} din ${seTrage}`);
        await t.apasa(F, ultimul);
        await pauza(500);
        const f3 = await t.rand(F);
        await t.page.screenshot({ path: path.join(capturi, `${captura}-${latime}.png`) });
        await t.apasa(F, "Toate");
        await pauza(500);
        const f4 = await t.rand(F);
        verifica(`filtrele din ${cale}: la schimbare, cel ales se vede întreg, pagina nu se mișcă`, f3.activa === ultimul && f3.vazuta && f4.activa === "Toate" && f4.x === 0 && f3.y === f1.y && f4.y === f1.y, JSON.stringify([f3, f4]));
      };
      await filtre({ page, mergi, rand, deget, apasa }, "/oferte", "Comandat", "filtre-oferte");
      const A = await lucru(await telefon(browser, adresa, contAdmin, parolaAdmin, { latime, inaltime }));
      await filtre(A, "/comenzi", "Livrat", "filtre-comenzi");
    }));
  } finally {
    await browser.close();
  }
});
process.exit(v.sumar() === 0 ? 0 : 1);
