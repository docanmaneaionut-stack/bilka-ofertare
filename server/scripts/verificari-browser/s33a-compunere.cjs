// S33, oprirea 1 (docs/MODIFICARI-S33.md v1.1, M21 (a) - „Din ce e compus prețul”; simularea S33, pagina 1), pe
// instanta de test, pe BAZA DE TEST (datele lasate de tests/ofe-s33a.test.ts: contul „agent1” are ofertele-model
// construite din ecran - „Model E11” cu doua invelitori si doua sisteme pluviale, a doua invelitoare si al doilea
// sistem pe alta culoare decat invelitoarea principala; „Model E07” cu Zona B -,
// oferta „Rosu Alta Cheie” cu un accesoriu pe alta cheie decat invelitoarea, „Comandata S33a” si o ciorna):
//   - totalul din capul paginii e buton: clic pe el arata lista sub randurile fixe, peste continut, din FIECARE
//     fila; al doilea clic, clicul in afara ei si Esc o inchid;
//   - randurile listei, adunate, dau exact totalul din capul paginii (citit de pe ecran, la ban);
//   - langa total, semnul galben cu numarul rubricilor pe alta culoare (pe telefon doar semnul, pe total);
//     semnul galben pe randul rubricii;
//   - clicul pe un rand duce la rubrica lui, in fila Produse, si inchide lista;
//   - in fila „Prețuri și documente” aceeasi lista sta deschisa, prima, inaintea blocului „Rezultat”;
//   - randul rosu al rubricii care opreste oferta, cu numele opririi si „Du-mă acolo”;
//   - Zona B sub total, in afara adunarii;
//   - cat produsele nu sunt inca salvate, lista o spune; dupa salvare e la zi, cu totalul nou;
//   - pe ciorna si pe oferta comandata (doar de citit); nu apare in lista de oferte.
// Desktop si 390 px (prima captura e cea de telefon). Folosire: node s33a-compunere.cjs <adresa> <parola> <folder-capturi>
const { pauza, asteapta, verificari, porneste, conectat, scrieIn } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s33a@exemplu.local";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu agentul", A.ok);

  const bani = (t) => Math.round(Number(String(t).replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")) * 100);
  const leiRo = (s) => `${Number(s).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`;
  const gaseste = async (nume) => {
    const r = await A.api(`/api/oferte?q=${encodeURIComponent(nume)}`);
    return (r.oferte ?? [])[0]?.id ?? null;
  };
  const detaliu = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  const stare = () =>
    A.page.evaluate(() => {
      const text = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
      const cutie = (e) => {
        const r = e.getBoundingClientRect();
        return { sus: Math.round(r.top), jos: Math.round(r.bottom), stanga: Math.round(r.left), dreapta: Math.round(r.right), lat: Math.round(r.width) };
      };
      const lista = (radacina) =>
        radacina
          ? {
              titlu: text(radacina.querySelector("h2")),
              randuri: [...radacina.querySelectorAll(".compunere-rand")].map((li) => ({
                nume: text(li.querySelector(".cr-nume")),
                pe: text(li.querySelector(".cr-pe")),
                cat: text(li.querySelector(".cr-cat")),
                lei: text(li.querySelector(".cr-lei")),
                galben: li.classList.contains("galben"),
                rosu: li.classList.contains("rosu"),
                semn: text(li.querySelector(".cr-semn")),
                cutie: cutie(li),
              })),
              total: text(radacina.querySelector(".compunere-total")),
              zonaB: text(radacina.querySelector(".compunere-zona-b")),
              nesalvat: text(radacina.querySelector(".compunere-nesalvat")),
              antet: radacina.querySelector(".compunere-antet")?.offsetParent != null,
            }
          : null;
      const b = document.querySelector("button.total-buton");
      const d = document.querySelector(".compunere-plutitoare");
      const filaPreturi = document.querySelector("#fila-preturi");
      const inFila = filaPreturi?.querySelector(".compunere-pret") ?? null;
      const panouri = filaPreturi ? [...filaPreturi.querySelectorAll(":scope > .panou, :scope > section, :scope > div > .panou")].filter((p) => p.offsetParent !== null) : [];
      return {
        buton: b ? { text: text(b.querySelector("strong")), deschis: b.getAttribute("aria-expanded"), semn: text(b.querySelector(".total-semn")), textSemnLaVedere: b.querySelector(".total-semn .doar-lat")?.offsetParent != null, cutie: cutie(b) } : null,
        totalSimplu: text(document.querySelector("strong.total-oferta")),
        plutitoare: d ? { cutie: cutie(d), ...lista(d) } : null,
        inFila: inFila && inFila.offsetParent !== null ? { cutie: cutie(inFila), prima: panouri[0] === inFila, ...lista(inFila) } : null,
        fila: text(document.querySelector(".fila-buton.activa .nume-lung")) || text(document.querySelector(".fila-buton.activa")),
        fixJos: Math.round(document.querySelector(".oferta-fix")?.getBoundingClientRect().bottom ?? 0),
        ecran: { lat: document.documentElement.clientWidth, inalt: window.innerHeight },
        paginaLat: document.documentElement.scrollWidth,
        // unde se termina randul de sus al ofertei (numarul, totalul, starea, „⋯”, „Salvează”)
        baraDreapta: Math.round(Math.max(0, ...[...document.querySelectorAll(".rand-oferta-dreapta > *")].filter((e) => e.offsetParent !== null).map((e) => e.getBoundingClientRect().right))),
        scroll: Math.round(window.scrollY),
      };
    });
  const clicTotal = async () => {
    await A.page.click("button.total-buton");
    await pauza(250);
  };
  const fila = async (id) => {
    await A.page.click(`#tab-${id}`);
    await pauza(500);
  };
  // lista de pe ecran aduna exact totalul din capul paginii si e cea trimisa de server
  const verificaLista = (ce, l, s, o) => {
    v.verifica(`${ce}: rândurile de pe ecran, adunate, dau exact totalul din capul paginii`, l.randuri.reduce((t, r) => t + bani(r.lei), 0) === bani(s.buton.text) && l.total.includes(s.buton.text), `${l.randuri.map((r) => r.lei).join(" + ")} = ${s.buton.text} · „${l.total}”`);
    v.verifica(`${ce}: rândurile sunt cele ale ofertei salvate (numele, „cât e”, în ordine)`, JSON.stringify(l.randuri.map((r) => [r.nume, r.cat])) === JSON.stringify(o.compunere.randuri.map((r) => [r.nume, r.cat])), l.randuri.map((r) => `${r.nume} (${r.cat})`).join(" · "));
  };

  const E11 = await gaseste("Model E11");
  const E07 = await gaseste("Model E07");
  const ROSU = await gaseste("Rosu Alta Cheie");
  const COMANDATA = await gaseste("Comandata S33a");
  const FIX2 = await gaseste("Fixare Doua Invelitori");
  v.verifica("ofertele lăsate de testul de server există (Model E11, Model E07, Rosu Alta Cheie, Comandata S33a, Fixare Doua Invelitori)", E11 && E07 && ROSU && COMANDATA && FIX2);
  const o1 = await detaliu(E11);
  const total1 = leiRo(o1.compunere.totalLei);

  // ------------------------------------------------------------------ 390 px (prima captura)
  await A.telefon();
  await A.mergi(`/oferte/${E11}`, "button.total-buton");
  // (in fila Produse, la ofertele cu invelitoare secundara, butonul „+ Adaugă accesorii speciale pentru învelitoarea
  // secundară…” e mai lat decat ecranul de telefon - exista dinainte de S33; bara de sus se masoara in fila Date generale)
  await fila("generale");
  let s = await stare();
  v.verifica("390 px: totalul din bara de sus e buton, cu semnul galben pe el (fără text) și cu săgeata", s.buton && s.buton.text === total1 && s.buton.semn.startsWith("⚠") && !s.buton.textSemnLaVedere && s.buton.deschis === "false", JSON.stringify(s.buton));
  v.verifica("390 px: rândul de sus, cu semnul pe total, încape în ecran (pagina nu se poate trage în lateral)", s.paginaLat <= s.ecran.lat && s.baraDreapta <= s.ecran.lat && s.buton.cutie.dreapta <= s.ecran.lat, `pagina ${s.paginaLat} / ecran ${s.ecran.lat}; totalul până la ${s.buton.cutie.dreapta}, rândul până la ${s.baraDreapta}`);
  await clicTotal();
  s = await stare();
  v.verifica("390 px: atingerea totalului deschide lista peste pagină, sub bara fixă, pe toată lățimea, în ecran", s.plutitoare && s.plutitoare.cutie.sus >= s.fixJos - 2 && s.plutitoare.cutie.stanga >= 0 && s.plutitoare.cutie.dreapta <= s.ecran.lat && s.plutitoare.cutie.lat >= s.ecran.lat - 2 && s.plutitoare.cutie.jos <= s.ecran.inalt, JSON.stringify({ lista: s.plutitoare?.cutie, fixJos: s.fixJos, ecran: s.ecran }));
  verificaLista("390 px", s.plutitoare, s, o1);
  v.verifica("390 px: rândurile stau unul sub altul, fără capul de tabel; semnul galben e pe rândurile aflate pe altă culoare", !s.plutitoare.antet && s.plutitoare.randuri.filter((r) => r.galben).map((r) => r.nume).join() === "Învelitoare secundară 2,Sistem pluvial B" && /altă culoare decât învelitoarea/.test(s.plutitoare.randuri.find((r) => r.galben).semn), s.plutitoare.randuri.map((r) => `${r.nume}${r.galben ? " ⚠" : ""}`).join(" · "));
  await A.captura("a-01-telefon-lista-din-total");
  await A.page.keyboard.press("Escape");
  await pauza(200);
  v.verifica("390 px: Esc închide lista", (await stare()).plutitoare === null);
  await fila("preturi");
  s = await stare();
  v.verifica("390 px: în fila „Prețuri și documente” lista stă deschisă, prima", s.inFila && s.inFila.prima && s.inFila.randuri.length === o1.compunere.randuri.length && s.inFila.cutie.dreapta <= s.ecran.lat, JSON.stringify({ prima: s.inFila?.prima, randuri: s.inFila?.randuri.length, cutie: s.inFila?.cutie }));
  await A.captura("a-02-telefon-fila-preturi");

  // V15 (docs/OBSERVATII-ECRAN.md v1.10): in fila Produse, butoanele „+ Adaugă … pentru învelitoarea secundară (…)”
  // nu mai ies din ecranul de telefon (textul lung se rupe pe doua randuri) - pagina nu se mai trage in lateral
  for (const [nume, id] of [["Model E11", E11], ["Fixare Doua Invelitori", FIX2]]) {
    await A.mergi(`/oferte/${id}`, "button.total-buton");
    await fila("produse");
    const m = await A.page.evaluate(() => {
      const lat = document.documentElement.clientWidth;
      const butoane = [...document.querySelectorAll("button.buton")].filter((e) => /pentru învelitoarea secundară/.test(e.textContent) && e.offsetParent !== null);
      butoane[0]?.scrollIntoView({ block: "center" });
      return { lat, pagina: document.documentElement.scrollWidth, butoane: butoane.map((e) => ({ text: e.textContent.trim().slice(0, 70), dreapta: Math.round(e.getBoundingClientRect().right) })) };
    });
    v.verifica(`V15, 390 px, „${nume}”: butoanele „+ Adaugă … pentru învelitoarea secundară” încap în ecran; pagina nu se trage în lateral`, m.butoane.length > 0 && m.pagina <= m.lat && m.butoane.every((b) => b.dreapta <= m.lat), JSON.stringify(m));
    await pauza(300);
    if (id === FIX2) await A.captura("a-09-telefon-buton-invelitoare-secundara");
  }
  await A.desktop();

  // ------------------------------------------------------------------ desktop: din fiecare fila
  await A.mergi(`/oferte/${E11}`, "button.total-buton");
  s = await stare();
  v.verifica("desktop: totalul e buton; lângă el, semnul galben cu numărul rubricilor pe altă culoare", s.buton && s.buton.text === total1 && /^⚠ 2 pe altă culoare$/.test(s.buton.semn) && s.buton.textSemnLaVedere, JSON.stringify(s.buton));
  for (const [id, nume] of [["generale", "Date generale"], ["produse", "Produse"], ["preturi", "Prețuri și documente"]]) {
    await fila(id);
    await clicTotal();
    s = await stare();
    const deschisa = s.plutitoare && s.buton.deschis === "true" && s.plutitoare.cutie.sus >= s.fixJos - 2 && s.plutitoare.cutie.dreapta <= s.ecran.lat && s.plutitoare.cutie.stanga >= 0;
    v.verifica(`fila „${nume}”: clic pe total deschide lista sub rândurile fixe, în ecran`, deschisa && s.plutitoare.randuri.length === o1.compunere.randuri.length, JSON.stringify({ fila: s.fila, lista: s.plutitoare?.cutie, fixJos: s.fixJos }));
    if (id === "produse") {
      verificaLista("desktop", s.plutitoare, s, o1);
      v.verifica("desktop: capul de tabel (Rubrica · Pe ce e · Cât · Cu TVA) e la vedere; „pe ce e” spune modelul, finisajul, grosimea, culoarea", s.plutitoare.antet && s.plutitoare.randuri[0].nume === "Învelitoare principală" && s.plutitoare.randuri[0].pe === o1.compunere.randuri[0].peCe && / mp$/.test(s.plutitoare.randuri[0].cat), `${s.plutitoare.randuri[0].pe} — ${s.plutitoare.randuri[0].cat}`);
      // „Decizii la planul S33”, pct. 7: la doua invelitori, randul fara nicio piesa colorata spune a cui e
      const fixari = s.plutitoare.randuri.filter((x) => x.nume === "Fixare și etanșare").map((x) => x.pe);
      v.verifica("desktop: cele două rânduri „Fixare și etanșare” se deosebesc — cel fără piese colorate spune „pentru învelitoarea secundară 2”, nu liniuță", fixari.length === 2 && fixari[1] === "pentru învelitoarea secundară 2" && !fixari.includes("—"), fixari.join(" | "));
      v.verifica("desktop: semnul galben pe rândurile aflate pe altă culoare (învelitoarea secundară, al doilea sistem pluvial), și doar pe ele", s.plutitoare.randuri.filter((r) => r.galben).map((r) => r.nume).join() === "Învelitoare secundară 2,Sistem pluvial B" && s.plutitoare.randuri.every((r) => !r.rosu), s.plutitoare.randuri.find((r) => r.galben)?.semn);
      await A.captura("a-03-desktop-lista-din-total");
    }
    await clicTotal();
    v.verifica(`fila „${nume}”: al doilea clic o închide`, (await stare()).plutitoare === null);
  }
  await fila("generale");
  await clicTotal();
  await A.page.keyboard.press("Escape");
  await pauza(200);
  v.verifica("Esc închide lista", (await stare()).plutitoare === null);
  await clicTotal();
  await A.page.mouse.click(300, 700);
  await pauza(200);
  v.verifica("clicul în afara listei o închide", (await stare()).plutitoare === null);

  // clicul pe un rand duce la rubrica lui
  await clicTotal();
  await A.page.evaluate(() => [...document.querySelectorAll(".compunere-plutitoare .compunere-rand-buton")].find((b) => /Sistem pluvial B/.test(b.textContent)).click());
  await pauza(900);
  const dupaClic = await A.page.evaluate(() => {
    const r = document.getElementById("rubrica-pluvial")?.getBoundingClientRect();
    return { fila: document.querySelector(".fila-buton.activa")?.id, sus: r ? Math.round(r.top) : null, fixJos: Math.round(document.querySelector(".oferta-fix").getBoundingClientRect().bottom), inalt: window.innerHeight, lista: Boolean(document.querySelector(".compunere-plutitoare")) };
  });
  v.verifica("clic pe rândul „Sistem pluvial B”: fila Produse, rubrica sistemului pluvial în ecran, lista închisă", dupaClic.fila === "tab-produse" && dupaClic.sus !== null && dupaClic.sus >= 0 && dupaClic.sus < dupaClic.inalt - 80 && !dupaClic.lista, JSON.stringify(dupaClic));

  // in fila Preturi: lista sta deschisa, prima
  await fila("preturi");
  await A.page.evaluate(() => window.scrollTo(0, 0));
  await pauza(200);
  s = await stare();
  v.verifica("fila „Prețuri și documente”: lista stă deschisă, prima — înaintea blocului „Rezultat”", s.inFila && s.inFila.prima && s.inFila.titlu === "Din ce e compus prețul", JSON.stringify({ prima: s.inFila?.prima, titlu: s.inFila?.titlu }));
  verificaLista("fila Prețuri", s.inFila, s, o1);
  await A.captura("a-04-desktop-fila-preturi");

  // ------------------------------------------------------------------ cat nu e salvat, lista o spune
  await fila("produse");
  await A.page.evaluate(() => {
    const real = window.fetch;
    window.fetch = (cale, optiuni) => (/\/produse$/.test(String(cale)) && optiuni?.method === "PUT" ? new Promise((r) => setTimeout(r, 2500)).then(() => real(cale, optiuni)) : real(cale, optiuni));
  });
  const casuta = await A.page.$("#rubrica-standard input.casuta-cantitate");
  const inainte = await A.page.evaluate((e) => e.value, casuta);
  await scrieIn(A.page, casuta, String(Number(inainte.replace(",", ".")) + 7));
  await pauza(900);
  await clicTotal();
  s = await stare();
  v.verifica("cât produsele nu sunt salvate, lista o spune pe un rând și arată oferta salvată (cifrele vechi, care se adună)", s.plutitoare && /Lista arată oferta salvată — se aduce la zi după salvare\./.test(s.plutitoare.nesalvat) && s.buton.text === total1 && s.plutitoare.randuri.reduce((t, r) => t + bani(r.lei), 0) === bani(total1), s.plutitoare?.nesalvat);
  await A.captura("a-05-desktop-nesalvat");
  const salvat = await asteapta(async () => (await stare()).buton.text !== total1, 12000);
  await pauza(300);
  s = await stare();
  const o1b = await detaliu(E11);
  v.verifica("după salvare lista e la zi: mențiunea dispare, totalul e cel nou și rândurile se adună la el", salvat && s.plutitoare && s.plutitoare.nesalvat === "" && s.buton.text === leiRo(o1b.compunere.totalLei) && s.buton.text !== total1, `${total1} → ${s.buton.text}`);
  verificaLista("după salvare", s.plutitoare, s, o1b);
  await clicTotal();

  // ------------------------------------------------------------------ randul rosu
  await A.mergi(`/oferte/${ROSU}`, "button.total-buton");
  const oR = await detaliu(ROSU);
  await clicTotal();
  s = await stare();
  const rosii = s.plutitoare.randuri.filter((r) => r.rosu);
  v.verifica("rubrica ce oprește oferta: rândul ei e roșu, cu numele opririi, „oprește oferta” și „Du-mă acolo”", rosii.length === 1 && rosii[0].nume === "Accesorii standard" && /accesorii pe altă cheie — oprește oferta/.test(rosii[0].semn) && /Du-mă acolo/.test(rosii[0].semn), rosii.map((r) => `${r.nume}: ${r.semn}`).join(" | "));
  verificaLista("oferta oprită", s.plutitoare, s, oR);
  await A.captura("a-06-desktop-rand-rosu");
  await A.page.evaluate(() => [...document.querySelectorAll(".compunere-plutitoare .cr-oprire button")][0].click());
  await pauza(900);
  const dupaDu = await A.page.evaluate(() => {
    const r = document.getElementById("rubrica-standard")?.getBoundingClientRect();
    const marcat = document.querySelector("#rubrica-standard .cu-problema, #rubrica-standard .dus-aici, #rubrica-standard .pe-alta-cheie");
    const m = marcat?.getBoundingClientRect();
    return { fila: document.querySelector(".fila-buton.activa")?.id, rubricaSus: r ? Math.round(r.top) : null, marcatSus: m ? Math.round(m.top) : null, inalt: window.innerHeight, lista: Boolean(document.querySelector(".compunere-plutitoare")) };
  });
  v.verifica("„Du-mă acolo”: fila Produse, la rubrica accesoriilor standard, lista închisă", dupaDu.fila === "tab-produse" && !dupaDu.lista && ((dupaDu.marcatSus !== null && dupaDu.marcatSus >= 0 && dupaDu.marcatSus < dupaDu.inalt) || (dupaDu.rubricaSus !== null && dupaDu.rubricaSus >= 0 && dupaDu.rubricaSus < dupaDu.inalt)), JSON.stringify(dupaDu));

  // ------------------------------------------------------------------ Zona B, comandata, ciorna, lista de oferte
  await A.mergi(`/oferte/${E07}`, "button.total-buton");
  const o7 = await detaliu(E07);
  await fila("preturi");
  s = await stare();
  v.verifica("Zona B nu e rând în adunare: stă sub total, „în afara totalului”, cu numărul de linii și suma ei", s.inFila && s.inFila.zonaB === `În afara totalului — Zona B (supliment): ${o7.compunere.zonaB.linii} linii · ${leiRo(o7.compunere.zonaB.lei)}` && s.inFila.randuri.every((r) => !/zona b/i.test(r.nume)), s.inFila?.zonaB);
  verificaLista("oferta cu Zona B", s.inFila, s, o7);
  await A.captura("a-07-desktop-zona-b");

  await A.mergi(`/oferte/${COMANDATA}`, "button.total-buton");
  const oC = await detaliu(COMANDATA);
  await clicTotal();
  s = await stare();
  v.verifica("oferta comandată: lista se deschide (doar de citit), fără rânduri roșii", oC.status === "COMANDAT" && s.plutitoare && s.plutitoare.randuri.length === oC.compunere.randuri.length && s.plutitoare.randuri.every((r) => !r.rosu), `${s.plutitoare?.randuri.length} rânduri`);
  verificaLista("oferta comandată", s.plutitoare, s, oC);

  const ciorne = (await A.api("/api/oferte/ciorne")).ciorne ?? [];
  v.verifica("contul are ciorna lăsată de test", ciorne.length > 0);
  if (ciorne.length > 0) {
    await A.telefon();
    await A.mergi(`/oferte/${ciorne[0].id}`, "button.total-buton");
    const oCi = await detaliu(ciorne[0].id);
    await clicTotal();
    s = await stare();
    v.verifica("ciorna (390 px): totalul se deschide la fel, cu rândurile ei", s.plutitoare && s.plutitoare.randuri.length === oCi.compunere.randuri.length && s.paginaLat <= s.ecran.lat, `${s.plutitoare?.randuri.map((r) => r.nume).join(" · ")}`);
    verificaLista("ciorna", s.plutitoare, s, oCi);
    await A.captura("a-08-telefon-ciorna");
    await A.desktop();
  }
  await A.mergi("/oferte", "table, .tabel, main");
  v.verifica("în lista de oferte nu apare nimic din listă", await A.page.evaluate(() => !document.querySelector(".total-buton, .compunere-pret")));

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error("EROARE", e);
  process.exit(2);
});
