import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

// S31, oprirea 3 (MODIFICAREA M19; „Decizii la planul S31” pct. 14): oferta care a fost transmisa clientului
// (statusul nu mai e „În lucru” sau are un PDF marcat „transmis”). La PRIMA modificare de produse, cantitati
// sau preturi, softul intreaba o data: „Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă
// rămâne neatinsă — sau modifici aici?” — „Creează variantă” / „Modific aici”.
// - „Modific aici”: modificarea inceputa se face, iar intrebarea nu mai vine cat pagina ofertei ramane deschisa.
// - „Creează variantă”: modificarea inceputa NU se aplica - se face pe varianta noua, la care trece pagina.
// E o intrebare, nu o oprire. Poarta e una singura pe pagina (fila Produse si fila Prețuri impart raspunsul).
// Ordinea ferestrelor (pct. 14): ferestrele opririi 2 (schimbarea invelitorii, alta culoare, „Trece accesoriile
// pe cheia învelitorii”) isi cer intai acordul aici - intai intrebarea aceasta, apoi fereastra lor; niciodata
// doua deodata.
// Fereastra nu pune cursorul pe niciun buton: modificarea porneste adesea cu Enter (un pret, o cantitate), iar
// aceeasi apasare n-are voie sa raspunda la intrebare. Cursorul sta pe fereastra; raspunsul se da cu clic sau Tab.
// In afara paginii ofertei (testele unei singure rubrici) poarta lipseste: modificarea se face direct.

type Cerere = { f: () => void; renunta?: () => void; cheie?: string };
// f = modificarea; renunta = ce se face daca omul alege varianta (campul scris revine la valoarea salvata);
// cheie = aceeasi modificare ceruta de doua ori (Enter si apoi iesirea din camp) se tine o singura data
export type Acord = (f: () => void, optiuni?: { renunta?: () => void; cheie?: string }) => void;
const ContextTransmisa = createContext<Acord>((f) => f());
export const useAcordTransmisa = (): Acord => useContext(ContextTransmisa);

export const TEXT_TRANSMISA = "Oferta a fost transmisă clientului. Faci o variantă nouă — cea transmisă rămâne neatinsă — sau modifici aici?";

export function PoartaTransmisa({ ofertaId, transmisa, onVarianta, children }: { ofertaId: string; transmisa: boolean; onVarianta: () => void; children: ReactNode }) {
  // oferta pentru care s-a raspuns „Modific aici” (pagina poate trece la alta oferta fara sa se reincarce)
  const acord = useRef<string | null>(null);
  const coada = useRef<Cerere[]>([]);
  const focus = useRef<HTMLElement | null>(null);
  const [intreabaPentru, setIntreabaPentru] = useState<string | null>(null);
  const cuAcord = useCallback<Acord>(
    (f, optiuni) => {
      if (!transmisa || acord.current === ofertaId) return f();
      if (coada.current.length === 0) focus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const cerere = { f, ...optiuni };
      const k = optiuni?.cheie ? coada.current.findIndex((c) => c.cheie === optiuni.cheie) : -1;
      if (k >= 0) coada.current[k] = cerere;
      else coada.current.push(cerere);
      setIntreabaPentru(ofertaId);
    },
    [transmisa, ofertaId],
  );
  const raspunde = (aici: boolean) => {
    const cereri = coada.current;
    coada.current = [];
    setIntreabaPentru(null);
    if (!aici) {
      for (const c of cereri) c.renunta?.();
      onVarianta();
      return;
    }
    acord.current = ofertaId;
    for (const c of cereri) c.f();
    // cursorul se intoarce in campul din care a pornit modificarea
    const inapoi = focus.current;
    if (inapoi) setTimeout(() => inapoi.isConnected && inapoi.focus(), 0);
  };
  return (
    <ContextTransmisa.Provider value={cuAcord}>
      {children}
      {intreabaPentru === ofertaId && (
        <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label="Oferta a fost transmisă clientului">
          <div className="dialog dialog-ingust dialog-plecare dialog-transmisa" tabIndex={-1} ref={(el) => el?.focus()}>
            <h2>Ofertă transmisă</h2>
            <p>{TEXT_TRANSMISA}</p>
            <div className="actiuni">
              <button className="buton" type="button" onClick={() => raspunde(false)}>
                Creează variantă
              </button>
              <button className="buton secundar" type="button" onClick={() => raspunde(true)}>
                Modific aici
              </button>
            </div>
          </div>
        </div>
      )}
    </ContextTransmisa.Provider>
  );
}
