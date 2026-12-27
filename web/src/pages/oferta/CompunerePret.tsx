import { useEffect, useId, useRef, useState } from "react";
import type { Compunere, FataDeVarianta, RandCompunere } from "../../api";
import { useInaltimeInEcran } from "../../lib/locInEcran";
import { lei, nr } from "../../lib/numere";
import { textFataDe, textFataDeScurt } from "./fataDeText";

// S33, oprirea 1 (MODIFICAREA M21 (a); docs/MODIFICARI-S33.md, simularea S33 - pagina 1): „Din ce e compus prețul”.
// Lista vine de pe server odata cu oferta (ofe/compunere.ts): cate un rand pe fiecare invelitoare si pe fiecare
// rubrica / grupa, cu partea lui din totalul in lei cu TVA - adunate, randurile dau exact totalul din capul paginii.
// Aici doar se arata: nimic nu se calculeaza, nu se schimba si nu se opreste.
//  - <CompunerePret>: lista (in fila „Prețuri și documente” sta deschisa, prima);
//  - <TotalOferta>: totalul din capul paginii, care o deschide din orice fila (al doilea clic, clicul in afara ei
//    sau Esc o inchid) si poarta semnul galben cu numarul rubricilor pe alta culoare.

const TITLU = "Din ce e compus prețul";

type PropsLista = {
  compunere: Compunere;
  // ceva din fila Produse nu e inca salvat (sau a fost refuzat): lista arata oferta salvata si o spune
  nesalvat?: boolean;
  // clic pe un rand: du-ma la rubrica lui, in fila Produse
  onRand: (r: RandCompunere) => void;
  // „Du-mă acolo”, pe randul care opreste oferta
  onOprire: (r: RandCompunere) => void;
  id?: string;
};

export function CompunerePret({ compunere, nesalvat = false, onRand, onOprire, id }: PropsLista) {
  const titlu = useId();
  const zb = compunere.zonaB;
  return (
    <section className="panou compunere-pret" id={id} aria-labelledby={titlu}>
      <div className="compunere-cap">
        <h2 id={titlu}>{TITLU}</h2>
        <span className="mic text-secundar">cu TVA, în lei — ca totalul de sus</span>
      </div>
      {nesalvat && <p className="compunere-nesalvat">Lista arată oferta salvată — se aduce la zi după salvare.</p>}
      <div className="compunere-antet" aria-hidden="true">
        <span>Rubrica</span>
        <span>Pe ce e</span>
        <span className="la-dreapta">Cât</span>
        <span className="la-dreapta">Cu TVA (lei)</span>
      </div>
      <ul className="compunere-randuri">
        {compunere.randuri.map((r) => (
          <li key={r.loc} className={`compunere-rand${r.oprire ? " rosu" : r.altaCuloare ? " galben" : ""}`}>
            <button type="button" className="compunere-rand-buton" onClick={() => onRand(r)} title="Du-mă la rubrică, în fila Produse">
              <span className="cr-nume">{r.nume}</span>
              <span className="cr-pe">
                {r.peCe}
                {r.caInvelitoarea && <span className="text-secundar"> · {r.caInvelitoarea}</span>}
              </span>
              <span className="cr-cat">{r.cat}</span>
              <span className="cr-lei">{nr(r.lei)}</span>
            </button>
            {r.altaCuloare && !r.oprire && (
              <p className="cr-semn">
                <span className="eticheta cr-alta-culoare">⚠ {r.altaCuloare}</span>
              </p>
            )}
            {r.oprire && (
              <p className="cr-semn cr-oprire">
                <span className="eticheta stare-salvare eroare">● {r.oprire.nume} — oprește oferta</span> <span className="cr-oprire-text">{r.oprire.text}</span>{" "}
                <button type="button" className="legatura" onClick={() => onOprire(r)}>
                  Du-mă acolo →
                </button>
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="compunere-total">
        <strong>Total</strong>
        <strong>{lei(compunere.totalLei)}</strong>
      </p>
      {zb && (
        <p className="compunere-zona-b">
          În afara totalului — Zona B (supliment): {zb.linii} {zb.linii === 1 ? "linie" : "linii"} · {lei(zb.lei)}
        </p>
      )}
      <p className="mic text-secundar compunere-nota">Doar arată: nu schimbă niciun preț și nu oprește nimic. Clic pe un rând te duce la rubrica lui, în fila Produse.</p>
    </section>
  );
}

type PropsTotal = Omit<PropsLista, "compunere" | "id"> & {
  // totalul, gata scris („16.581,10 lei”)
  total: string;
  compunere: Compunere | null | undefined;
  // S33 (M21 b): pe o varianta, diferenta fata de varianta din care a fost facuta; clicul duce la caseta ei
  fataDe?: FataDeVarianta | null;
  onFataDe?: () => void;
  // V16: numele opririi ofertei („accesorii pe altă cheie”) - pe telefon, in randul de sus ramane doar semnul rosu, aici
  oprire?: string | null;
};

export function TotalOferta({ total, compunere, nesalvat, onRand, onOprire, fataDe, onFataDe, oprire }: PropsTotal) {
  const [deschisa, setDeschisa] = useState(false);
  const buton = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useInaltimeInEcran(deschisa, lista);

  useEffect(() => {
    if (!deschisa) return;
    const laTasta = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDeschisa(false);
      buton.current?.focus();
    };
    const laClic = (e: PointerEvent) => {
      const unde = e.target as Node;
      if (!lista.current?.contains(unde) && !buton.current?.contains(unde)) setDeschisa(false);
    };
    window.addEventListener("keydown", laTasta);
    document.addEventListener("pointerdown", laClic);
    return () => {
      window.removeEventListener("keydown", laTasta);
      document.removeEventListener("pointerdown", laClic);
    };
  }, [deschisa]);

  if (!compunere)
    return (
      <strong className="total-oferta" title="totalul documentului, în lei">
        {total}
      </strong>
    );
  const n = compunere.nrAltaCuloare;
  const inchide = <T,>(f: (r: T) => void) => (r: T) => {
    setDeschisa(false);
    f(r);
  };
  // (cadrul tine butonul si lista la un loc in randul de sus; lista se aseaza fata de zona fixa a paginii)
  return (
    <span className="total-cadru">
      <button ref={buton} type="button" className={`total-buton${deschisa ? " deschis" : ""}`} aria-expanded={deschisa} aria-haspopup="dialog" onClick={() => setDeschisa((v) => !v)} title={`totalul documentului, în lei — clic: ${TITLU.toLowerCase()}`}>
        <strong className="total-oferta">{total}</strong>
        {oprire && (
          <span className="total-oprire" title={`oferta e oprită: ${oprire}`}>
            ●
          </span>
        )}
        {n > 0 && (
          <span className="total-semn" title={`${n} ${n === 1 ? "rubrică e" : "rubrici sunt"} pe altă culoare decât învelitoarea`}>
            ⚠<span className="doar-lat"> {n} pe altă culoare</span>
          </span>
        )}
        <span className="total-sageata" aria-hidden="true">
          ▾
        </span>
        {/* pe telefon: al doilea rand al butonului */}
        {fataDe && <span className="total-fata-de">{textFataDeScurt(fataDe)}</span>}
      </button>
      {fataDe && onFataDe && (
        <button type="button" className="fata-de-buton doar-lat" onClick={onFataDe} title={`cât diferă totalul de varianta ${fataDe.baza.versiune} — clic: vezi diferențele, rubrică cu rubrică`}>
          {textFataDe(fataDe)}
        </button>
      )}
      {deschisa && (
        <div ref={lista} className="compunere-plutitoare" role="dialog" aria-label={TITLU}>
          {fataDe && onFataDe && (
            <button type="button" className="fata-de-legatura" onClick={() => inchide(onFataDe)(undefined)}>
              Față de varianta {fataDe.baza.versiune} — vezi diferențele →
            </button>
          )}
          <CompunerePret compunere={compunere} nesalvat={nesalvat} onRand={inchide(onRand)} onOprire={inchide(onOprire)} />
        </div>
      )}
    </span>
  );
}
