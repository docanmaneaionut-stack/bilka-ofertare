import { useEffect, useRef, useState } from "react";
import type { LegaturaPdf, PDFDocumentProxy } from "../lib/pdfjs";

// Toate paginile unui PDF, una sub alta, pe latimea ecranului (punctul 62.1). Fiecare pagina se deseneaza cand se apropie
// de ecran si isi elibereaza memoria cand s-a departat: un telefon are putina memorie pentru desene, iar un atasament
// poate avea multe pagini. Dupa o marire, paginile de pe ecran se deseneaza din nou, la noua marime - textul ramane citet.

// cel mult atatea puncte intr-un desen (limita iPhone-ului e ~16,7 milioane)
const PUNCTE_MAXIM = 10_000_000;

type Marime = { latime: number; inaltime: number };

export function PaginiPdf({ blob, marire, onEroare }: { blob: Blob; marire: number; onEroare: (text: string) => void }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [marimi, setMarimi] = useState<Marime[]>([]);
  const cadru = useRef<HTMLDivElement>(null);
  const [latimeEcran, setLatimeEcran] = useState(0);
  const eroare = useRef(onEroare);
  useEffect(() => {
    eroare.current = onEroare;
  }, [onEroare]);

  useEffect(() => {
    let oprit = false;
    let inchide: (() => Promise<void>) | null = null;
    void (async () => {
      let unelte: typeof import("../lib/pdfjs");
      try {
        unelte = await import("../lib/pdfjs");
      } catch {
        // (o versiune noua a softului a inlocuit fisierele cu care a fost incarcata pagina)
        if (!oprit) eroare.current("Documentul nu se poate arăta aici: închide aplicația, deschide-o din nou și încearcă iar. Fișierul e adus — îl poți trimite sau salva.");
        return;
      }
      try {
        const octeti = new Uint8Array(await blob.arrayBuffer());
        if (oprit) return;
        const lucrare = unelte.deschidePdf(octeti);
        inchide = () => lucrare.destroy();
        const document = await lucrare.promise;
        const toate: Marime[] = [];
        for (let nr = 1; nr <= document.numPages && !oprit; nr++) {
          const v = (await document.getPage(nr)).getViewport({ scale: 1 });
          toate.push({ latime: v.width, inaltime: v.height });
        }
        if (oprit) return;
        setMarimi(toate);
        setPdf(document);
      } catch (e) {
        if (!oprit) eroare.current(unelte.areParola(e) ? "PDF-ul e închis cu parolă și nu se poate arăta aici. Fișierul e adus — îl poți trimite sau salva." : "PDF-ul nu se poate arăta aici. Fișierul e adus — îl poți trimite sau salva.");
      }
    })();
    return () => {
      oprit = true;
      void inchide?.().catch(() => undefined);
    };
  }, [blob]);

  // telefonul intors pe lat: paginile se deseneaza din nou, la noua latime
  useEffect(() => {
    const ecran = cadru.current?.closest(".viz-continut");
    if (!ecran || typeof ResizeObserver === "undefined") return;
    let ceas: ReturnType<typeof setTimeout>;
    const urmareste = new ResizeObserver(() => {
      clearTimeout(ceas);
      ceas = setTimeout(() => setLatimeEcran(ecran.clientWidth), 150);
    });
    urmareste.observe(ecran);
    return () => {
      clearTimeout(ceas);
      urmareste.disconnect();
    };
  }, []);

  return (
    <div ref={cadru}>
      {!pdf && <p className="viz-mesaj">Se deschide documentul…</p>}
      {pdf && marimi.map((m, i) => <Foaie key={i} pdf={pdf} nr={i + 1} din={marimi.length} marime={m} marire={marire} latimeEcran={latimeEcran} />)}
    </div>
  );
}

function Foaie({ pdf, nr, din, marime, marire, latimeEcran }: { pdf: PDFDocumentProxy; nr: number; din: number; marime: Marime; marire: number; latimeEcran: number }) {
  const foaie = useRef<HTMLDivElement>(null);
  const loc = useRef<HTMLDivElement>(null);
  const [aproape, setAproape] = useState(false);
  const [legaturi, setLegaturi] = useState<LegaturaPdf[]>([]);

  useEffect(() => {
    const e = foaie.current;
    if (!e) return;
    const urmareste = new IntersectionObserver((v) => setAproape(v[v.length - 1].isIntersecting), { root: e.closest(".viz-continut"), rootMargin: "60% 0px" });
    urmareste.observe(e);
    return () => urmareste.disconnect();
  }, []);

  useEffect(() => {
    const unde = loc.current;
    if (!aproape || !unde || !foaie.current) return;
    let oprit = false;
    let desen: { cancel: () => void } | null = null;
    void (async () => {
      const pagina = await pdf.getPage(nr);
      if (oprit || !foaie.current) return;
      let scara = (foaie.current.clientWidth / marime.latime) * Math.min(window.devicePixelRatio || 1, 3);
      scara = Math.min(scara, Math.sqrt(PUNCTE_MAXIM / (marime.latime * marime.inaltime)));
      const v = pagina.getViewport({ scale: scara });
      const panza = document.createElement("canvas");
      panza.width = Math.floor(v.width);
      panza.height = Math.floor(v.height);
      const lucrare = pagina.render({ canvas: panza, viewport: v });
      desen = lucrare;
      await lucrare.promise;
      if (oprit) return void (panza.width = 0);
      // desenul vechi ramane pe ecran pana e gata cel nou
      elibereaza(unde);
      unde.replaceChildren(panza);
    })().catch(() => undefined);
    return () => {
      oprit = true;
      desen?.cancel();
    };
  }, [aproape, marire, latimeEcran, pdf, nr, marime]);

  // departe de ecran: memoria desenului se elibereaza
  useEffect(() => {
    const unde = loc.current;
    if (!unde) return;
    if (!aproape) elibereaza(unde);
    return () => elibereaza(unde);
  }, [aproape]);

  useEffect(() => {
    if (!aproape) return;
    let oprit = false;
    void import("../lib/pdfjs")
      .then((u) => u.legaturilePaginii(pdf, nr))
      .then((l) => !oprit && setLegaturi(l))
      .catch(() => undefined);
    return () => {
      oprit = true;
    };
  }, [aproape, pdf, nr]);

  return (
    <div ref={foaie} className="viz-foaie" role="group" aria-label={`Pagina ${nr} din ${din}`} style={{ aspectRatio: `${marime.latime} / ${marime.inaltime}` }}>
      <div ref={loc} className="viz-desen" />
      {legaturi.map((l, i) => (
        <a key={i} className="viz-legatura" href={l.url} {...(/^http/i.test(l.url) ? { target: "_blank", rel: "noreferrer" } : {})} aria-label={l.url} style={{ left: `${l.stanga}%`, top: `${l.sus}%`, width: `${l.latime}%`, height: `${l.inaltime}%` }} />
      ))}
    </div>
  );
}

function elibereaza(unde: HTMLElement) {
  for (const c of unde.querySelectorAll("canvas")) {
    c.width = 0;
    c.height = 0;
  }
  unde.replaceChildren();
}
