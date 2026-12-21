import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiCatalogEditor } from "../../api";
import { altaCuloare, intrebareAltaCuloare, textEticheta, type RandCuloare } from "./culori";
import { invelitoriTrimise, type LinieUI, type StareEditor } from "./editor";
import { cheiePotrivire, liniiLegate, type Potrivire, type Potriviri } from "./schimbareCheie";
import { useAcordTransmisa } from "./Transmisa";

// S31, oprirea 2 (BUG-31, MODIFICAREA M18): intrebarile editorului de produse si ce stie ecranul despre cheia
// accesoriilor legate - puse la indemana rubricilor printr-un context, ca fiecare rubrica sa intrebe la fel.
// - "intreabaCuloare": la alegerea unei culori intr-o rubrica independenta; cand e alta decat a invelitorii,
//   intrebarea „… Rămâne așa? — Da, rămâne / Nu, schimb” vine o data, pe loc; la „Nu” nu se schimba nimic.
// - "potriviri": raspunsurile serverului la „acelasi produs pe cheia invelitorii” pentru accesoriile legate.
// In afara editorului (testele unei singure rubrici) contextul lipseste: alegerea se aplica direct.

type CerereCuloare = { id: string; nume: string; culoare: string; inLocDe?: string; aplica: () => void };
type Context = { intreabaCuloare: (c: CerereCuloare) => void; potriviri: Potriviri; stare: StareEditor | null };
const FARA_POTRIVIRI: Potriviri = new Map();
const ContextIntrebari = createContext<Context>({ intreabaCuloare: (c) => c.aplica(), potriviri: FARA_POTRIVIRI, stare: null });
export const useIntrebari = (): Context => useContext(ContextIntrebari);

// raspunsurile serverului, cerute o singura data pe (cheia invelitorii, produs)
export function usePotriviri(stare: StareEditor, activ: boolean): Potriviri {
  const [harta, setHarta] = useState<Map<string, Potrivire>>(new Map());
  const cerute = useRef(new Set<string>());
  const deCerut = useMemo(() => {
    if (!activ) return "";
    return invelitoriTrimise(stare)
      .map((i) => `${i.finisaj}\u0001${i.grosime}\u0001${[...new Set(liniiLegate(stare, i.cheie).map((l) => l.produs.id))].sort().join(",")}`)
      .join("\u0002");
  }, [stare, activ]);
  useEffect(() => {
    if (!deCerut) return;
    for (const grup of deCerut.split("\u0002")) {
      const [finisaj, grosime, ids] = grup.split("\u0001");
      const cheie = { finisaj, grosime };
      const noi = (ids ?? "").split(",").filter((id) => id && !cerute.current.has(cheiePotrivire(cheie, id)));
      if (noi.length === 0) continue;
      for (const id of noi) cerute.current.add(cheiePotrivire(cheie, id));
      Promise.resolve()
        .then(() => apiCatalogEditor.echivalente(cheie, noi))
        .then((r) =>
          setHarta((h) => {
            const n = new Map(h);
            for (const p of r.potriviri) n.set(cheiePotrivire(cheie, p.produsId), { fel: p.fel, produs: p.produs });
            return n;
          }),
        )
        .catch(() => {
          // fara raspuns nimic nu se marcheaza; se cere din nou la urmatoarea schimbare
          for (const id of noi) cerute.current.delete(cheiePotrivire(cheie, id));
        });
    }
  }, [deCerut]);
  return harta;
}

export function Intrebari({ stare, potriviri = FARA_POTRIVIRI, children }: { stare: StareEditor; potriviri?: Potriviri; children: ReactNode }) {
  const [intrebare, setIntrebare] = useState<{ text: string; aplica: () => void } | null>(null);
  // S31, oprirea 3 (M19, pct. 14): pe oferta transmisa, intai intrebarea „variantă sau aici”, apoi aceasta
  const cuAcord = useAcordTransmisa();
  const intreabaCuloare = useCallback(
    (c: CerereCuloare) =>
      cuAcord(() => {
        const text = intrebareAltaCuloare(stare, c);
        if (!text) c.aplica();
        else setIntrebare({ text, aplica: c.aplica });
      }),
    [stare, cuAcord],
  );
  const valoare = useMemo(() => ({ intreabaCuloare, potriviri, stare }), [intreabaCuloare, potriviri, stare]);
  return (
    <ContextIntrebari.Provider value={valoare}>
      {children}
      {intrebare && (
        <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label="Altă culoare decât învelitoarea">
          <div className="dialog dialog-ingust dialog-plecare">
            <h2>Altă culoare</h2>
            <p>{intrebare.text}</p>
            <div className="actiuni">
              <button
                className="buton"
                type="button"
                autoFocus
                onClick={() => {
                  const i = intrebare;
                  setIntrebare(null);
                  i.aplica();
                }}
              >
                Da, rămâne
              </button>
              <button className="buton secundar" type="button" onClick={() => setIntrebare(null)}>
                Nu, schimb
              </button>
            </div>
          </div>
        </div>
      )}
    </ContextIntrebari.Provider>
  );
}

// eticheta mica a rubricii aflate pe alta culoare decat invelitoarea - calculata din date, la fiecare afisare
export function EtichetaAltaCuloare({ id, culoare }: { id: string; culoare: string | null | undefined }) {
  const { stare } = useIntrebari();
  const ref = stare ? altaCuloare(stare, id, culoare) : null;
  if (!ref) return null;
  return (
    <span className="eticheta alta-culoare" title={`${ref.dinInvelitoare ? "Învelitoarea" : "Prima culoare din ofertă"} e ${ref.text}; aici e ${culoare}. E doar o înștiințare: culorile diferite rămân permise.`}>
      {textEticheta(ref)}
    </span>
  );
}

// S31 (BUG-31, pct. 6, 7 si 12): fereastra unica de la schimbarea cheii sau a culorii invelitorii - pana la trei
// randuri: accesoriile completate care trec pe cheia noua; cele care nu exista pe ea si raman pe loc, marcate;
// rubricile independente, fiecare cu bifa „trece și pe RAL …”. „Da, continuă” / „Nu”.
export type PropunereSchimbare = {
  titlu: string;
  // „lucios · 0,50 · RAL 3005”
  cheieNoua: string;
  // true = accesoriile trec pe cheia invelitorii asa cum e (butonul ofertei salvate), nu „si ele”
  faraSchimbare?: boolean;
  trec: LinieUI[];
  raman: LinieUI[];
  culoareNoua: string | null;
  culori: RandCuloare[];
};

const numarate = (n: number, unul: string, multe: string) => (n === 1 ? unul : multe.replace("#", String(n)));
const nume = (linii: LinieUI[]) => {
  const d = linii.map((l) => l.produs.denumire);
  return d.length <= 4 ? d.join("; ") : `${d.slice(0, 4).join("; ")} și încă ${d.length - 4}`;
};

export function DialogSchimbareInvelitoare({ propunere, onDa, onNu }: { propunere: PropunereSchimbare; onDa: (bifate: string[]) => void; onNu: () => void }) {
  const [bifate, setBifate] = useState<string[]>(propunere.culori.filter((c) => c.bifata).map((c) => c.id));
  const comuta = (id: string) => setBifate((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]));
  const { trec, raman, culori, culoareNoua } = propunere;
  return (
    <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label={propunere.titlu}>
      <div className="dialog dialog-schimbare">
        <h2>{propunere.titlu}</h2>
        {trec.length > 0 && (
          <div className="rand-schimbare" data-rand="trec">
            <p>
              {propunere.faraSchimbare
                ? numarate(trec.length, `Accesoriul completat trece pe cheia învelitorii: ${propunere.cheieNoua}.`, `Cele # accesorii completate trec pe cheia învelitorii: ${propunere.cheieNoua}.`)
                : numarate(trec.length, `Accesoriul completat trece și el pe ${propunere.cheieNoua}.`, `Cele # accesorii completate trec și ele pe ${propunere.cheieNoua}.`)}
            </p>
            <p className="mic text-secundar">{nume(trec)} — același produs pe cheia nouă, cu cantitatea lui.</p>
          </div>
        )}
        {raman.length > 0 && (
          <div className="rand-schimbare rand-fara-echivalent" data-rand="raman">
            <p>
              {numarate(raman.length, "1 nu există pe cheia nouă și rămâne pe loc, marcat", "# nu există pe cheia nouă și rămân pe loc, marcate")}: {nume(raman)}.
            </p>
            <p className="mic text-secundar">Cât {raman.length === 1 ? "rămâne" : "rămân"} așa, statusul și documentele sunt oprite — {raman.length === 1 ? "îl scoți sau alegi" : "le scoți sau alegi"} alt produs.</p>
          </div>
        )}
        {culori.length > 0 && culoareNoua && (
          <div className="rand-schimbare" data-rand="culori">
            <p>Rubricile cu culoarea lor:</p>
            {culori.map((c) =>
              c.exista ? (
                <label key={c.id} className="camp-bifa">
                  <input type="checkbox" checked={bifate.includes(c.id)} onChange={() => comuta(c.id)} />
                  <span>
                    {c.nume} ({c.culoare}) — trece și pe {culoareNoua}
                  </span>
                </label>
              ) : (
                <p key={c.id} className="mic rand-fara-culoarea-noua">
                  {c.nume} ({c.culoare}) — nu există pe {culoareNoua}: rămâne pe {c.culoare}.
                </p>
              ),
            )}
            <p className="mic text-secundar">Ce rămâne pe altă culoare poartă eticheta „altă culoare decât învelitoarea”.</p>
          </div>
        )}
        <div className="actiuni">
          <button className="buton" type="button" autoFocus onClick={() => onDa(bifate)}>
            Da, continuă
          </button>
          <button className="buton secundar" type="button" onClick={onNu}>
            Nu
          </button>
        </div>
      </div>
    </div>
  );
}
