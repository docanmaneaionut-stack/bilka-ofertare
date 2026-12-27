import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { aboneaza, documentulDeschis, inchideDocumentul, salveazaFisierul, type DocumentDeschis, type Fisier } from "../lib/documente";
import { PaginiPdf } from "./PaginiPdf";
import { textEroare } from "./ui";

// Vizualizatorul de documente (punctul 62.1, docs/FISA-SERVER.md v1.18), doar in aplicatia instalata: documentul se arata
// PESTE pagina, care ramane exact cum era. Sus, mereu la vedere: „‹ Înapoi”, numele, „Trimite / Salvează” (foaia de
// partajare a telefonului: WhatsApp, e-mail, Fișiere, tipărire). PDF-ul si imaginile se vad, cu marire cu doua degete;
// celelalte (formularul Bilka) - numele, marimea si butonul.
export function VizualizatorDocumente() {
  const document = useSyncExternalStore(aboneaza, documentulDeschis);
  if (!document) return null;
  return createPortal(<Vizualizator key={document.nr} deschis={document} />, window.document.body);
}

const marimeaFisierului = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(n / 1024)} KB`);

function Vizualizator({ deschis }: { deschis: DocumentDeschis }) {
  const [fisier, setFisier] = useState<Fisier | null>(null);
  // documentul nu a putut fi adus
  const [eroare, setEroare] = useState<string | null>(null);
  // a fost adus, dar nu se poate arata aici
  const [faraVedere, setFaraVedere] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [seTrimite, setSeTrimite] = useState(false);
  const cadru = useRef<HTMLDivElement>(null);
  const inapoi = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const oprire = new AbortController();
    deschis
      .aduce(oprire.signal)
      .then((f) => !oprire.signal.aborted && setFisier(f))
      .catch((e) => !oprire.signal.aborted && setEroare(textEroare(e)));
    return () => oprire.abort();
  }, [deschis]);

  // pagina din spate nu raspunde cat e deschis documentul; la inchidere, locul din ea e acelasi
  useEffect(() => {
    const pagina = document.getElementById("root");
    if (pagina) pagina.inert = true;
    inapoi.current?.focus({ preventScroll: true });
    const laTasta = (e: KeyboardEvent) => e.key === "Escape" && inchideDocumentul();
    window.addEventListener("keydown", laTasta);
    return () => {
      if (pagina) pagina.inert = false;
      window.removeEventListener("keydown", laTasta);
    };
  }, []);

  // pagina putea fi deja marita de telefon (iPhone-ul mareste singur la scrierea intr-o casuta): vizualizatorul se
  // aseaza pe partea care se vede, ca „Înapoi” sa nu ramana in afara ecranului
  useEffect(() => {
    const ecran = window.visualViewport;
    if (!ecran) return;
    const aseaza = () => {
      const e = cadru.current;
      if (!e) return;
      if (ecran.scale <= 1.01) return void e.removeAttribute("style");
      Object.assign(e.style, { left: `${ecran.offsetLeft}px`, top: `${ecran.offsetTop}px`, right: "auto", bottom: "auto", width: `${ecran.width}px`, height: `${ecran.height}px` });
    };
    aseaza();
    ecran.addEventListener("resize", aseaza);
    ecran.addEventListener("scroll", aseaza);
    return () => {
      ecran.removeEventListener("resize", aseaza);
      ecran.removeEventListener("scroll", aseaza);
    };
  }, []);

  async function trimite() {
    if (!fisier) return;
    setMesaj(null);
    const f = new File([fisier.blob], fisier.nume, { type: fisier.blob.type });
    if (!navigator.share || !navigator.canShare?.({ files: [f] })) return salveazaFisierul(fisier);
    setSeTrimite(true);
    try {
      await navigator.share({ files: [f] });
    } catch (e) {
      // foaia inchisa de om, fara sa trimita, nu e o eroare
      if ((e as Error)?.name !== "AbortError") setMesaj("Telefonul nu a deschis foaia de trimitere. Mai apasă o dată.");
    } finally {
      setSeTrimite(false);
    }
  }

  const nume = fisier?.nume ?? deschis.nume;
  const tip = fisier?.blob.type ?? "";
  return (
    <div ref={cadru} className="vizualizator" role="dialog" aria-modal="true" aria-label={`Document: ${nume}`}>
      <div className="viz-bara">
        <button ref={inapoi} className="buton secundar" type="button" onClick={inchideDocumentul}>
          ‹ Înapoi
        </button>
        <span className="viz-nume">{nume}</span>
        <button className="buton" type="button" disabled={!fisier || seTrimite} onClick={() => void trimite()}>
          Trimite / Salvează
        </button>
      </div>
      {mesaj && (
        <p className="viz-mesaj" role="alert">
          {mesaj}
        </p>
      )}
      {eroare ? (
        <div className="viz-continut">
          <div className="viz-fisier" role="alert">
            <strong>Documentul nu s-a putut deschide.</strong>
            <span>{eroare}</span>
          </div>
        </div>
      ) : !fisier ? (
        <div className="viz-continut">
          <p className="viz-mesaj" role="status">
            Se aduce documentul…
          </p>
        </div>
      ) : !faraVedere && tip === "application/pdf" ? (
        <Marire>{(marire) => <PaginiPdf blob={fisier.blob} marire={marire} onEroare={setFaraVedere} />}</Marire>
      ) : !faraVedere && tip.startsWith("image/") ? (
        <Marire>{() => <Imagine fisier={fisier} onEroare={() => setFaraVedere("Imaginea nu se poate arăta aici. Fișierul e adus — îl poți trimite sau salva.")} />}</Marire>
      ) : (
        <div className="viz-continut">
          <div className="viz-fisier">
            <strong className="viz-fisier-nume">{fisier.nume}</strong>
            <span>{marimeaFisierului(fisier.blob.size)}</span>
            <span>{faraVedere ?? "Fișierul acesta nu se poate arăta aici. Apasă „Trimite / Salvează” și alege unde merge: WhatsApp, e-mail sau Fișiere."}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Imagine({ fisier, onEroare }: { fisier: Fisier; onEroare: () => void }) {
  const [adresa, setAdresa] = useState<string | null>(null);
  const [latime, setLatime] = useState<number | null>(null);
  useEffect(() => {
    const a = URL.createObjectURL(fisier.blob);
    setAdresa(a);
    return () => URL.revokeObjectURL(a);
  }, [fisier]);
  if (!adresa) return null;
  // nu mai mare decat e, la marirea 1; de acolo creste cu degetele
  return <img className="viz-imagine" src={adresa} alt={fisier.nume} style={latime ? { maxWidth: `calc(${latime}px * var(--marire))` } : undefined} onLoad={(e) => setLatime(e.currentTarget.naturalWidth)} onError={onEroare} />;
}

export const MARIRE_MAXIMA = 5;

// Marirea cu doua degete: continutul creste in jurul locului dintre degete, iar pagina se poate trage in orice parte.
// Cat se misca degetele, se schimba doar marimea de pe ecran; la ridicarea lor, „copiii” primesc marirea noua (PDF-ul se
// deseneaza din nou, citet).
function Marire({ children }: { children: (marire: number) => ReactNode }) {
  const [marire, setMarire] = useState(1);
  const cadru = useRef<HTMLDivElement>(null);
  const foi = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = cadru.current;
    const f = foi.current;
    if (!c || !f) return;
    let acum = 1;
    let gest: { distanta: number; marire: number; x: number; y: number } | null = null;
    const masoara = (t: TouchList) => {
      const r = c.getBoundingClientRect();
      return { distanta: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1, mx: (t[0].clientX + t[1].clientX) / 2 - r.left, my: (t[0].clientY + t[1].clientY) / 2 - r.top };
    };
    const incepe = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const { distanta, mx, my } = masoara(e.touches);
      // punctul din document aflat intre degete, la marirea 1
      gest = { distanta, marire: acum, x: (c.scrollLeft + mx) / acum, y: (c.scrollTop + my) / acum };
    };
    const misca = (e: TouchEvent) => {
      if (!gest || e.touches.length !== 2) return;
      e.preventDefault();
      const { distanta, mx, my } = masoara(e.touches);
      acum = Math.min(MARIRE_MAXIMA, Math.max(1, (gest.marire * distanta) / gest.distanta));
      f.style.setProperty("--marire", String(acum));
      c.scrollLeft = gest.x * acum - mx;
      c.scrollTop = gest.y * acum - my;
    };
    const termina = (e: TouchEvent) => {
      if (!gest || e.touches.length >= 2) return;
      gest = null;
      setMarire(acum);
    };
    // (gestul propriu al iPhone-ului ar mari toata aplicatia, cu tot cu bara de sus)
    const opreste = (e: Event) => e.preventDefault();
    c.addEventListener("touchstart", incepe, { passive: false });
    c.addEventListener("touchmove", misca, { passive: false });
    c.addEventListener("touchend", termina);
    c.addEventListener("touchcancel", termina);
    c.addEventListener("gesturestart", opreste);
    return () => {
      c.removeEventListener("touchstart", incepe);
      c.removeEventListener("touchmove", misca);
      c.removeEventListener("touchend", termina);
      c.removeEventListener("touchcancel", termina);
      c.removeEventListener("gesturestart", opreste);
    };
  }, []);

  return (
    <div ref={cadru} className="viz-continut">
      <div ref={foi} className="viz-foi">
        {children(marire)}
      </div>
    </div>
  );
}
