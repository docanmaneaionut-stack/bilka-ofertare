// S33, oprirea 2 (docs/MODIFICARI-S33.md v1.2, M21 (b) - „ce diferă față de varianta de bază”; simularea S33,
// pagina 2), pe instanta de test, pe BAZA DE TEST (datele lasate de tests/ofe-s33b.test.ts: contul „agent1” are
// oferta „Variante S33b” cu trei variante - a 2-a facuta din prima, cu invelitoarea si accesoriile trecute de pe
// mat pe lucios; a 3-a facuta din a 2-a, cu accesoriile ramase pe mat (randul rosu) si cu sistemul pluvial scos -
// si oferta „Varianta Veche S33b”, cu o varianta fara baza notata, a carei varianta 1 e pe alt curs):
//   - pe pagina variantei, langa total: „+… lei față de varianta 1” (pe telefon, pe al doilea rand al butonului de
//     total: „+… · față de v1”); clicul duce la caseta, in fila „Prețuri și documente”;
//   - caseta „Față de varianta N” sta prima in fila, inaintea listei „Din ce e compus prețul”: rubrica · varianta
//     de baza · aceasta · diferenta; ce s-a schimbat e scos in evidenta; „au urmat învelitoarea”; „neschimbat”;
//   - diferentele de pe randuri, adunate, dau diferenta de total - iar aceasta e diferenta dintre totalurile din
//     capul celor doua pagini (citite de pe ecran, la ban);
//   - „Deschide varianta 1” duce la ea; pe varianta 1 nu apare nimic;
//   - varianta 3 facuta din a 2-a se compara cu a 2-a; randul rosu cu „Du-mă acolo”; rubrica scoasa;
//   - varianta facuta inainte de S33: mentiunea „softul nu știe din ce variantă a fost făcută…”; randul galben
//     la curs diferit;
//   - compararea nu modifica niciuna dintre variante;
//   - V16 (docs/OBSERVATII-ECRAN.md v1.11): pe telefon, la oferta oprita, randul de sus tine cat ecranul - in el
//     ramane doar semnul rosu, pe butonul de total; varianta se scrie scurt langa numar („· v3”); pe desktop
//     mentiunea rosie si „varianta 3” raman ca inainte;
//   - BUG-38 (docs/CERERI-BUG-S25.md v2.25): „Luna aceasta” si „Anul acesta” din Oferte, Comenzi si Vânzări cer
//     serverului perioada de la 1 ale lunii / 1 ianuarie pana azi, dupa ora Romaniei.
// Desktop si 390 px (prima captura e cea de telefon). Folosire: node s33b-fata-de-varianta.cjs <adresa> <parola> <folder-capturi>
const { pauza, verificari, porneste, conectat } = require("./comun.cjs");
const [BAZA, PAROLA, CAPTURI] = process.argv.slice(2);
const v = verificari();
const S = "-s33b@exemplu.local";

(async () => {
  const browser = await porneste();
  const A = await conectat(browser, BAZA, `agent1${S}`, PAROLA, CAPTURI);
  v.verifica("conectare cu agentul", A.ok);

  const bani = (t) => {
    const s = String(t).replace(/−/g, "-").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
    return s === "" || s === "-" ? 0 : Math.round(Number(s) * 100);
  };
  // sumele trimise de server („-62.20”), in bani
  const baniS = (s) => Math.round(Number(s) * 100);
  const nrRo = (s) => Math.abs(Number(s)).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cuSemn = (s) => `${Number(s) > 0 ? "+" : Number(s) < 0 ? "−" : ""}${nrRo(s)}`;
  const gaseste = async (nume) => {
    const r = await A.api(`/api/oferte?q=${encodeURIComponent(nume)}`);
    return (r.oferte ?? [])[0]?.id ?? null;
  };
  const detaliu = async (id) => (await A.api(`/api/oferte/${id}`)).oferta;
  // variantele unei oferte: { 1: detaliu, 2: detaliu, … }
  const variantele = async (nume) => {
    const id = await gaseste(nume);
    if (!id) return {};
    const o = await detaliu(id);
    const toate = {};
    for (const x of o.versiuni ?? []) toate[x.versiune] = await detaliu(x.id);
    return toate;
  };
  const stare = () =>
    A.page.evaluate(() => {
      const text = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
      const laVedere = (e) => Boolean(e) && e.offsetParent !== null;
      const cutie = (e) => {
        const r = e.getBoundingClientRect();
        return { sus: Math.round(r.top), jos: Math.round(r.bottom), stanga: Math.round(r.left), dreapta: Math.round(r.right), lat: Math.round(r.width) };
      };
      const b = document.querySelector("button.total-buton");
      const langa = document.querySelector("button.fata-de-buton");
      const scurt = document.querySelector(".total-fata-de");
      const d = document.querySelector(".compunere-plutitoare");
      const fila = document.querySelector("#fila-preturi");
      const c = document.querySelector("#fata-de-varianta");
      const panouri = fila ? [...fila.querySelectorAll(":scope > .panou, :scope > section")].filter(laVedere) : [];
      const partea = (e) => (e ? { text: text(e.querySelector(".fd-text")), lei: text(e.querySelector(".fd-lei")), evidentiat: [...e.querySelectorAll("mark")].map(text), sub: text(e.querySelector(".fd-sub")) } : null);
      return {
        total: text(document.querySelector("strong.total-oferta")),
        buton: b ? { cutie: cutie(b) } : null,
        langaTotal: laVedere(langa) ? { text: text(langa), cutie: cutie(langa) } : null,
        subTotal: laVedere(scurt) ? { text: text(scurt), cutie: cutie(scurt) } : null,
        plutitoare: d ? { cutie: cutie(d), legatura: text(d.querySelector("button.fata-de-legatura")) } : null,
        caseta: laVedere(c)
          ? {
              cutie: cutie(c),
              prima: panouri[0] === c,
              urmatoarea: text(panouri[1]?.querySelector("h2")),
              titlu: text(c.querySelector("h2")),
              cuCe: text(c.querySelector(".fd-cu-ce")),
              deschide: text(c.querySelector(".fd-cap a")),
              antet: laVedere(c.querySelector(".fd-antet")) ? text(c.querySelector(".fd-antet")) : null,
              randuri: [...c.querySelectorAll(".fd-rand")].map((li) => ({
                nume: text(li.querySelector(".fd-nume")),
                baza: partea(li.querySelector(".fd-baza")),
                aceasta: partea(li.querySelector(".fd-aceasta")),
                diferenta: text(li.querySelector(".fd-diferenta")),
                rosu: li.classList.contains("rosu"),
                clase: li.className,
                oprire: text(li.querySelector(".cr-oprire")),
                cutie: cutie(li),
              })),
              total: { baza: text(c.querySelector(".fd-total .fd-baza .fd-lei")), aceasta: text(c.querySelector(".fd-total .fd-aceasta .fd-lei")), diferenta: text(c.querySelector(".fd-total .fd-diferenta")) },
              galbene: [...c.querySelectorAll(".fd-atentionare")].map(text),
              nota: text(c.querySelector(".fd-nota")),
              celMaiLat: Math.max(0, ...[...c.querySelectorAll("*")].filter(laVedere).map((e) => Math.round(e.getBoundingClientRect().right))),
            }
          : null,
        fila: text(document.querySelector(".fila-buton.activa .nume-lung")) || text(document.querySelector(".fila-buton.activa")),
        fixJos: Math.round(document.querySelector(".oferta-fix")?.getBoundingClientRect().bottom ?? 0),
        ecran: { lat: document.documentElement.clientWidth, inalt: window.innerHeight },
        paginaLat: document.documentElement.scrollWidth,
        baraDreapta: Math.round(Math.max(0, ...[...document.querySelectorAll(".rand-oferta-dreapta > *")].filter(laVedere).map((e) => e.getBoundingClientRect().right))),
        // V16: ce e in randul de sus
        sus: (() => {
          const h = document.querySelector(".rand-oferta-stanga h1");
          const mentiune = document.querySelector(".rand-oferta-dreapta .mentiune-oprire");
          const semn = document.querySelector("button.total-buton .total-oprire");
          const salveaza = [...document.querySelectorAll(".rand-oferta-dreapta button")].find((x) => text(x) === "Salvează");
          const stanga = document.querySelector(".rand-oferta-stanga");
          return {
            titlu: text(h),
            scurt: h?.querySelector(".varianta") ? getComputedStyle(h.querySelector(".varianta"), "::after").content.replace(/^"|"$/g, "") : "",
            lungLaVedere: laVedere(h?.querySelector(".varianta-lung")),
            titluIntreg: h && stanga ? h.getBoundingClientRect().right <= stanga.getBoundingClientRect().right + 1 && h.scrollWidth <= h.clientWidth + 1 : false,
            mentiune: laVedere(mentiune) ? text(mentiune) : null,
            semn: laVedere(semn) ? { text: text(semn), titlu: semn.getAttribute("title"), culoare: getComputedStyle(semn).color } : null,
            salveazaDreapta: salveaza ? Math.round(salveaza.getBoundingClientRect().right) : null,
            punctFila: laVedere(document.querySelector("#tab-produse .fila-rezumat.lipsa")),
          };
        })(),
        url: location.pathname,
      };
    });
  const fila = async (id) => {
    await A.page.click(`#tab-${id}`);
    await pauza(500);
  };
  const deschide = async (o) => {
    await A.mergi(`/oferte/${o.id}`, "button.total-buton");
    await pauza(300);
  };
  // caseta de pe ecran e comparatia trimisa de server, iar cifrele ei se leaga intre ele si cu totalurile paginilor
  const verificaCaseta = (ce, c, o, totalBaza) => {
    const f = o.fataDeVarianta;
    v.verifica(`${ce}: rândurile casetei sunt cele ale comparației (numele și diferențele, în ordine)`, JSON.stringify(c.randuri.map((r) => [r.nume, bani(r.diferenta)])) === JSON.stringify(f.randuri.map((r) => [r.nume, baniS(r.diferentaLei)])), c.randuri.map((r) => `${r.nume}: ${r.diferenta}`).join(" | "));
    const suma = c.randuri.reduce((t, r) => t + bani(r.diferenta), 0);
    v.verifica(`${ce}: diferențele de pe rânduri, adunate, dau diferența de total — la ban`, suma === bani(c.total.diferenta.split("lei")[0]) && suma === bani(c.total.aceasta) - bani(c.total.baza), `${c.randuri.map((r) => r.diferenta).join(" ")} = ${suma / 100}; total ${c.total.diferenta}`);
    v.verifica(`${ce}: totalurile casetei sunt totalurile din capul celor două pagini`, bani(c.total.aceasta) === baniS(o.preturi.rezultat.totaluri.documentTotalLei) && bani(c.total.baza) === baniS(totalBaza), `${c.total.baza} → ${c.total.aceasta}; paginile: ${totalBaza} → ${o.preturi.rezultat.totaluri.documentTotalLei}`);
  };

  const V = await variantele("Variante S33b");
  const VECHE = await variantele("Varianta Veche S33b");
  v.verifica("ofertele lăsate de testul de server există (Variante S33b cu trei variante, Varianta Veche S33b cu două)", Boolean(V[1] && V[2] && V[3] && VECHE[1] && VECHE[2]), `${Object.keys(V).join()} / ${Object.keys(VECHE).join()}`);
  const f2 = V[2].fataDeVarianta;
  const inainte = JSON.stringify([V[1], V[2], V[3]].map((o) => [o.updatedAt, o.preturi.rezultat.totaluri.documentTotalLei]));
  v.verifica("datele de probă: varianta 2 diferă de varianta 1 (finisajul), cu diferență de total", f2 && f2.baza.versiune === 1 && baniS(f2.diferentaLei) !== 0, f2 ? `${f2.diferentaLei} lei` : "fără comparație");

  // ------------------------------------------------------------------ 390 px (prima captura)
  await A.telefon();
  await deschide(V[2]);
  await fila("generale");
  let s = await stare();
  v.verifica("390 px: sub total, în același buton, al doilea rând mic cu diferența („… · față de v1”)", s.subTotal && s.subTotal.text === `${cuSemn(f2.diferentaLei)} · față de v1` && s.subTotal.cutie.sus >= s.buton.cutie.sus && s.subTotal.cutie.jos <= s.buton.cutie.jos + 1 && !s.langaTotal, JSON.stringify({ sub: s.subTotal, lunga: s.langaTotal }));
  v.verifica("390 px: rândul de sus, cu al doilea rând pe total, încape în ecran (pagina nu se poate trage în lateral)", s.paginaLat <= s.ecran.lat && s.baraDreapta <= s.ecran.lat, `pagina ${s.paginaLat} / ecran ${s.ecran.lat}; bara până la ${s.baraDreapta}`);
  await A.page.click("button.total-buton");
  await pauza(300);
  s = await stare();
  v.verifica("390 px: atingerea totalului deschide lista de la (a), care are deasupra legătura „Față de varianta 1 — vezi diferențele”", s.plutitoare && s.plutitoare.legatura.startsWith("Față de varianta 1 — vezi diferențele") && s.plutitoare.cutie.dreapta <= s.ecran.lat, JSON.stringify(s.plutitoare));
  await A.captura("b-01-telefon-total-si-legatura");
  await A.page.click("button.fata-de-legatura");
  await pauza(700);
  s = await stare();
  v.verifica("390 px: legătura închide lista și duce la casetă, în fila „Prețuri și documente”", !s.plutitoare && s.caseta && /Prețuri/.test(s.fila) && s.caseta.cutie.sus >= s.fixJos - 4 && s.caseta.cutie.sus < s.ecran.inalt, JSON.stringify({ fila: s.fila, sus: s.caseta?.cutie.sus, fix: s.fixJos }));
  v.verifica("390 px: caseta stă prima în filă, înaintea listei „Din ce e compus prețul”", s.caseta?.prima && s.caseta.urmatoarea === "Din ce e compus prețul", `prima: ${s.caseta?.prima}; după ea: „${s.caseta?.urmatoarea}”`);
  v.verifica("390 px: caseta încape în ecran, fără capul de tabel (cele două variante stau una sub alta, cu „v1” / „v2”)", s.caseta && s.caseta.antet === null && s.caseta.celMaiLat <= s.ecran.lat && s.paginaLat <= s.ecran.lat, `cel mai lat element până la ${s.caseta?.celMaiLat} / ecran ${s.ecran.lat}; pagina ${s.paginaLat}`);
  if (s.caseta) verificaCaseta("390 px", s.caseta, V[2], V[1].preturi.rezultat.totaluri.documentTotalLei);
  await A.captura("b-02-telefon-caseta");
  // varianta 3 pe telefon: randul rosu
  await deschide(V[3]);
  await fila("preturi");
  s = await stare();
  v.verifica("390 px: pe varianta 3, rândul roșu încape în ecran, cu „Du-mă acolo”", s.caseta && s.caseta.randuri.filter((r) => r.rosu).length === 1 && /Du-mă acolo/.test(s.caseta.randuri.find((r) => r.rosu).oprire) && s.caseta.celMaiLat <= s.ecran.lat, `${s.caseta?.randuri.filter((r) => r.rosu).length} roșii; până la ${s.caseta?.celMaiLat}`);
  await A.captura("b-03-telefon-rand-rosu");
  // V16: randul de sus al ofertei oprite, pe telefon - in fiecare fila
  for (const f of ["generale", "produse", "preturi"]) {
    await fila(f);
    s = await stare();
    v.verifica(`V16, 390 px, fila ${f}: rândul de sus al ofertei oprite ține cât ecranul („Salvează” întreg, pagina nu se trage în lateral)`, s.paginaLat <= s.ecran.lat && s.baraDreapta <= s.ecran.lat && s.sus.salveazaDreapta !== null && s.sus.salveazaDreapta <= s.ecran.lat, `pagina ${s.paginaLat} / ecran ${s.ecran.lat}; bara până la ${s.baraDreapta}; „Salvează” până la ${s.sus.salveazaDreapta}`);
    v.verifica(`V16, 390 px, fila ${f}: în rândul de sus rămâne doar semnul roșu, pe butonul de total — fără mențiunea cu numele opririi`, s.sus.mentiune === null && s.sus.semn && s.sus.semn.text === "●" && s.sus.semn.titlu === "oferta e oprită: accesorii pe altă cheie", JSON.stringify({ mentiune: s.sus.mentiune, semn: s.sus.semn }));
    v.verifica(`V16, 390 px, fila ${f}: numărul și varianta se văd întregi, cu varianta scrisă scurt („· v3”)`, s.sus.scurt === " · v3" && !s.sus.lungLaVedere && s.sus.titluIntreg, JSON.stringify({ scurt: s.sus.scurt, lung: s.sus.lungLaVedere, intreg: s.sus.titluIntreg, titlu: s.sus.titlu }));
  }
  v.verifica("V16, 390 px: numele opririi rămâne de citit — punctul roșu pe fila „Produse” și rândul roșu din lista deschisă din total", s.sus.punctFila && (await (async () => {
    await A.page.click("button.total-buton");
    await pauza(300);
    const r = await A.page.evaluate(() => [...document.querySelectorAll(".compunere-plutitoare .compunere-rand.rosu")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ")));
    await A.page.keyboard.press("Escape");
    await pauza(200);
    return r.length === 1 && /accesorii pe altă cheie — oprește oferta/.test(r[0]);
  })()));
  await fila("generale");
  await A.captura("b-09-telefon-oferta-oprita-randul-de-sus");
  await A.desktop();

  // ------------------------------------------------------------------ desktop: varianta 2 fata de varianta 1
  await deschide(V[2]);
  s = await stare();
  const total2 = s.total;
  v.verifica("desktop: lângă total, „… lei față de varianta 1”", s.langaTotal && s.langaTotal.text === `${cuSemn(f2.diferentaLei)} lei față de varianta 1` && !s.subTotal, JSON.stringify({ lunga: s.langaTotal, sub: s.subTotal }));
  v.verifica("desktop: rândul de sus, cu diferența lângă total, încape în ecran", s.paginaLat <= s.ecran.lat && s.baraDreapta <= s.ecran.lat, `pagina ${s.paginaLat} / ecran ${s.ecran.lat}; bara până la ${s.baraDreapta}`);
  await A.captura("b-04-desktop-langa-total");
  await A.page.click("button.fata-de-buton");
  await pauza(700);
  s = await stare();
  v.verifica("desktop: clicul pe diferență duce la casetă, în fila „Prețuri și documente” (fără să deschidă lista de la (a))", !s.plutitoare && s.caseta && /Prețuri/.test(s.fila) && s.caseta.cutie.sus >= s.fixJos - 4 && s.caseta.cutie.sus < s.ecran.inalt, JSON.stringify({ fila: s.fila, sus: s.caseta?.cutie.sus, fix: s.fixJos }));
  v.verifica("desktop: caseta stă prima în filă, înaintea listei „Din ce e compus prețul”", s.caseta?.prima && s.caseta.urmatoarea === "Din ce e compus prețul", `prima: ${s.caseta?.prima}; după ea: „${s.caseta?.urmatoarea}”`);
  v.verifica("desktop: capul casetei — „Față de varianta 1”, „varianta din care a fost făcută aceasta”, „Deschide varianta 1”, coloanele celor două variante", s.caseta && s.caseta.titlu === "Față de varianta 1" && s.caseta.cuCe === "varianta din care a fost făcută aceasta" && s.caseta.deschide === "Deschide varianta 1" && /Rubrica.*Varianta 1.*Varianta 2 — aceasta.*Diferența \(lei\)/.test(s.caseta.antet ?? ""), JSON.stringify({ titlu: s.caseta?.titlu, cuCe: s.caseta?.cuCe, antet: s.caseta?.antet }));
  if (s.caseta) {
    verificaCaseta("desktop", s.caseta, V[2], V[1].preturi.rezultat.totaluri.documentTotalLei);
    const [inv, acc, fix] = s.caseta.randuri;
    v.verifica("desktop: la învelitoare e scos în evidență doar ce s-a schimbat — „mat” în varianta 1, „lucios” în varianta 2", inv.nume === "Învelitoare principală" && inv.baza.evidentiat.join() === "mat" && inv.aceasta.evidentiat.join() === "lucios" && inv.baza.text.includes("RAL 7016") && inv.aceasta.text.includes("RAL 7016"), JSON.stringify({ baza: inv.baza, aceasta: inv.aceasta }));
    v.verifica("desktop: accesoriile legate de învelitoare — „au urmat învelitoarea”, cu finisajul scos în evidență", acc.nume === "Accesorii standard" && acc.aceasta.sub === "au urmat învelitoarea" && acc.aceasta.evidentiat.join() === "lucios", JSON.stringify(acc.aceasta));
    v.verifica("desktop: rândul la fel la ban spune „neschimbat” și are liniuță la diferență, cu suma în amândouă coloanele", /neschimbat/.test(fix.clase) ? fix.aceasta.text === "neschimbat" && fix.diferenta === "—" && fix.baza.lei === fix.aceasta.lei : true, JSON.stringify(fix));
    v.verifica("desktop: rândul de total — diferența în lei și în procente, ca lângă totalul din capul paginii", s.caseta.total.diferenta.startsWith(`${cuSemn(f2.diferentaLei)} lei`) && (f2.procent === 0 ? /sub 1 %/ : new RegExp(`${f2.procent > 0 ? "\\+" : "−"}${Math.abs(f2.procent)} %`)).test(s.caseta.total.diferenta) && bani(s.caseta.total.aceasta) === bani(total2), `${s.caseta.total.diferenta}; total sus ${total2}`);
    v.verifica("desktop: fără rând galben când cursul și prețurile de bază sunt aceleași; subsolul o spune și „doar compară”", s.caseta.galbene.length === f2.atentionari.length && /Doar compară: nu schimbă nimic în niciuna dintre variante\./.test(s.caseta.nota) && (f2.atentionari.length > 0 || /Curs și prețuri de bază: aceleași în amândouă variantele/.test(s.caseta.nota)), `${s.caseta.galbene.length} galbene; „${s.caseta.nota}”`);
  }
  await A.captura("b-05-desktop-caseta");
  // din lista de la (a), deschisa din total: legatura de deasupra duce tot la caseta
  await fila("produse");
  await A.page.click("button.total-buton");
  await pauza(300);
  s = await stare();
  v.verifica("desktop: lista de la (a), deschisă din total, are deasupra legătura spre casetă", s.plutitoare && s.plutitoare.legatura.startsWith("Față de varianta 1 — vezi diferențele"), JSON.stringify(s.plutitoare));
  await A.page.click("button.fata-de-legatura");
  await pauza(700);
  s = await stare();
  v.verifica("desktop: legătura din listă duce la casetă", !s.plutitoare && s.caseta && /Prețuri/.test(s.fila) && s.caseta.cutie.sus < s.ecran.inalt, JSON.stringify({ fila: s.fila, sus: s.caseta?.cutie.sus }));

  // „Deschide varianta 1”: duce la ea; pe varianta 1 nu apare nimic
  await A.page.click("#fata-de-varianta .fd-cap a");
  await pauza(1200);
  s = await stare();
  v.verifica("desktop: „Deschide varianta 1” duce la varianta 1", s.url === `/oferte/${V[1].id}`, s.url);
  v.verifica("desktop: pe varianta 1 nu apare nimic — nici lângă total, nici casetă", !s.langaTotal && !s.subTotal && !s.caseta && bani(s.total) === baniS(V[1].preturi.rezultat.totaluri.documentTotalLei), JSON.stringify({ lunga: s.langaTotal, caseta: Boolean(s.caseta), total: s.total }));
  await fila("preturi");
  s = await stare();
  v.verifica("desktop: în fila „Prețuri și documente” a variantei 1 nu e nicio casetă de comparație (prima e lista de la (a))", !s.caseta && (await A.page.evaluate(() => !document.querySelector(".fata-de-varianta"))));
  v.verifica("diferența de lângă total e diferența dintre totalurile din capul celor două pagini (citite de pe ecran)", bani(total2) - bani(s.total) === baniS(f2.diferentaLei), `${total2} − ${s.total} = ${(bani(total2) - bani(s.total)) / 100}; lângă total: ${f2.diferentaLei}`);

  // ------------------------------------------------------------------ varianta 3, facuta din a 2-a
  const f3 = V[3].fataDeVarianta;
  await deschide(V[3]);
  s = await stare();
  v.verifica("V16, desktop: nimic schimbat — mențiunea roșie cu numele opririi stă în rândul de sus, fără semnul de pe total; „varianta 3” scris întreg", s.sus.mentiune === "accesorii pe altă cheie" && s.sus.semn === null && s.sus.lungLaVedere && (s.sus.scurt === "none" || s.sus.scurt === "") && s.sus.titlu.endsWith("· varianta 3") && s.paginaLat <= s.ecran.lat, JSON.stringify(s.sus));
  v.verifica("desktop: varianta 3, făcută din a 2-a, se compară cu a 2-a (lângă total: „… față de varianta 2”)", s.langaTotal && s.langaTotal.text === `${cuSemn(f3.diferentaLei)} lei față de varianta 2`, JSON.stringify(s.langaTotal));
  await A.page.click("button.fata-de-buton");
  await pauza(700);
  s = await stare();
  v.verifica("desktop: caseta variantei 3 — „Față de varianta 2”, „Deschide varianta 2”, coloana „Varianta 3 — aceasta”", s.caseta && s.caseta.titlu === "Față de varianta 2" && s.caseta.deschide === "Deschide varianta 2" && /Varianta 2.*Varianta 3 — aceasta/.test(s.caseta.antet ?? ""), JSON.stringify({ titlu: s.caseta?.titlu, antet: s.caseta?.antet }));
  if (s.caseta) {
    verificaCaseta("varianta 3", s.caseta, V[3], V[2].preturi.rezultat.totaluri.documentTotalLei);
    const rosii = s.caseta.randuri.filter((r) => r.rosu);
    v.verifica("desktop: rubrica rămasă pe finisajul vechi e rând roșu, cu numele opririi și „Du-mă acolo”", rosii.length === 1 && rosii[0].nume === "Accesorii standard" && /accesorii pe altă cheie — oprește oferta/.test(rosii[0].oprire) && /Du-mă acolo/.test(rosii[0].oprire), JSON.stringify(rosii.map((r) => [r.nume, r.oprire])));
    const scos = s.caseta.randuri.find((r) => /\bscos\b/.test(r.clase));
    v.verifica("desktop: rubrica scoasă apare cu „scos” și cu diferența în minus", scos && scos.aceasta.text === "scos" && bani(scos.diferenta) < 0 && scos.diferenta.startsWith("−") && bani(scos.baza.lei) === -bani(scos.diferenta), JSON.stringify(scos));
  }
  await A.captura("b-06-desktop-varianta-3-rand-rosu-si-scos");
  await A.page.evaluate(() => [...document.querySelectorAll("#fata-de-varianta .cr-oprire button")].find((b) => /Du-mă acolo/.test(b.textContent))?.click());
  await pauza(900);
  s = await stare();
  v.verifica("desktop: „Du-mă acolo” de pe rândul roșu duce în fila Produse", /Produse/.test(s.fila), s.fila);

  // ------------------------------------------------------------------ varianta facuta inainte de S33, pe alt curs
  const fv = VECHE[2].fataDeVarianta;
  await deschide(VECHE[2]);
  await A.page.click("button.fata-de-buton");
  await pauza(700);
  s = await stare();
  v.verifica("variantă veche: caseta spune că softul nu știe din ce variantă a fost făcută și că o compară cu varianta 1 (fără dată în text)", s.caseta && s.caseta.cuCe === "softul nu știe din ce variantă a fost făcută; compar cu varianta 1" && !/\d{2}\.\d{2}\.\d{4}/.test(s.caseta.cuCe) && fv.dinCeAFostFacuta === false, s.caseta?.cuCe);
  v.verifica("variante pe cursuri diferite: rândul galben cu cele două cursuri și datele lor", s.caseta && s.caseta.galbene.length === 1 && /^⚠ Varianta 1 e pe cursul 5,0921 \(12\.12\.2026\), varianta 2 pe 5,3485 \(\d{2}\.\d{2}\.\d{4}\): o parte din diferență vine din curs, nu din produse\.$/.test(s.caseta.galbene[0]) && !/Curs/.test(s.caseta.nota), JSON.stringify({ galbene: s.caseta?.galbene, nota: s.caseta?.nota }));
  if (s.caseta) verificaCaseta("variantă veche", s.caseta, VECHE[2], VECHE[1].preturi.rezultat.totaluri.documentTotalLei);
  await A.captura("b-07-desktop-varianta-veche-curs-diferit");
  await A.telefon();
  await deschide(VECHE[2]);
  await fila("preturi");
  s = await stare();
  v.verifica("390 px: mențiunea variantei vechi și rândul galben încap în ecran", s.caseta && s.caseta.galbene.length === 1 && s.caseta.celMaiLat <= s.ecran.lat && s.paginaLat <= s.ecran.lat, `până la ${s.caseta?.celMaiLat} / ecran ${s.ecran.lat}`);
  await A.captura("b-08-telefon-varianta-veche-curs-diferit");
  await A.desktop();

  // ------------------------------------------------------------------ doar compara
  const dupa = JSON.stringify((await Promise.all([V[1], V[2], V[3]].map((o) => detaliu(o.id)))).map((o) => [o.updatedAt, o.preturi.rezultat.totaluri.documentTotalLei]));
  v.verifica("compararea nu a modificat nimic în niciuna dintre variante (aceeași ultimă modificare, aceleași totaluri)", dupa === inainte, `${inainte} → ${dupa}`);
  // ------------------------------------------------------------------ BUG-38: capetele filtrelor de perioada
  const aziRo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const cereri = [];
  A.page.on("request", (r) => {
    const u = new URL(r.url());
    if (/^\/api\/(oferte|comenzi|comenzi\/vanzari|vanzari)\/?$/.test(u.pathname)) cereri.push({ cale: u.pathname, deLa: u.searchParams.get("deLa"), panaLa: u.searchParams.get("panaLa") });
  });
  const alegePerioada = async (cale, valoare) => {
    cereri.length = 0;
    await A.page.evaluate((val) => {
      const sel = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.textContent === "Luna aceasta"));
      const pune = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
      pune.call(sel, val);
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }, valoare);
    await pauza(900);
    return cereri[cereri.length - 1] ?? null;
  };
  for (const [nume, cale] of [["Oferte", "/oferte"], ["Comenzi", "/comenzi"]]) {
    await A.mergi(cale, "select");
    await pauza(600);
    const luna = await alegePerioada(cale, "luna");
    v.verifica(`BUG-38, ${nume}: „Luna aceasta” cere de la 1 ale lunii până azi (ora României)`, luna && luna.deLa === `${aziRo.slice(0, 7)}-01` && luna.panaLa === aziRo, JSON.stringify(luna));
    const an = await alegePerioada(cale, "an");
    v.verifica(`BUG-38, ${nume}: „Anul acesta” cere de la 1 ianuarie până azi (ora României)`, an && an.deLa === `${aziRo.slice(0, 4)}-01-01` && an.panaLa === aziRo, JSON.stringify(an));
  }
  await A.mergi("/vanzari", "select");
  await pauza(600);
  const anV = await alegePerioada("/vanzari", "an");
  v.verifica("BUG-38, Vânzări: „Anul acesta” cere de la 1 ianuarie până azi (ora României)", anV && anV.deLa === `${aziRo.slice(0, 4)}-01-01` && anV.panaLa === aziRo, JSON.stringify(anV));
  const lunaV = await alegePerioada("/vanzari", "luna");
  v.verifica("BUG-38, Vânzări: „Luna aceasta” nu trimite capete — luna o hotărăște serverul, după ora României", lunaV && lunaV.deLa === null && lunaV.panaLa === null, JSON.stringify(lunaV));

  await A.mergi("/oferte", "table, .tabel, main");
  v.verifica("în lista de oferte nu apare nimic din comparație", await A.page.evaluate(() => !document.querySelector(".fata-de-buton, .fata-de-varianta, .total-fata-de")));

  await browser.close();
  process.exit(v.sumar() > 0 ? 1 : 0);
})().catch((e) => {
  console.error("EROARE", e);
  process.exit(2);
});
