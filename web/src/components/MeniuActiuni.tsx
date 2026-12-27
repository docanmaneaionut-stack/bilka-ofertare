import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMeniuInEcran } from "../lib/locInEcran";

// meniul ⋯ (FISA-OFERTARE cap. 15): o lista de actiuni; fiecare actiune
// dezactivata spune de ce (Capitolul 0 - niciun buton gri fara explicatie)
// "clasa" (S29, M12): pentru actiunile care apar in meniu doar pe telefon (pe ecran lat au butonul lor)
export type ActiuneMeniu = { eticheta: string; onClick?: () => void; dezactivat?: string; explicatie?: string; clasa?: string };

export function MeniuActiuni({ actiuni, eticheta = "⋯", copii }: { actiuni: ActiuneMeniu[]; eticheta?: ReactNode; copii?: ReactNode }) {
  const [deschis, setDeschis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  useMeniuInEcran(deschis, ref, lista);
  // „pointerdown”, nu „mousedown”: pe iPhone, atingerea unui loc fara buton nu da mereu si evenimentele mouse-ului
  useEffect(() => {
    if (!deschis) return;
    const inchide = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setDeschis(false);
    };
    document.addEventListener("pointerdown", inchide);
    return () => document.removeEventListener("pointerdown", inchide);
  }, [deschis]);
  return (
    <div className="meniu-actiuni" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button className="buton secundar mic" type="button" aria-haspopup="menu" aria-expanded={deschis} onClick={() => setDeschis(!deschis)}>
        {eticheta}
      </button>
      {deschis && (
        <ul role="menu" ref={lista}>
          {copii}
          {actiuni.map((a) => (
            <li key={a.eticheta} role="none" className={a.clasa}>
              <button
                role="menuitem"
                type="button"
                disabled={Boolean(a.dezactivat)}
                title={a.dezactivat}
                onClick={() => {
                  setDeschis(false);
                  a.onClick?.();
                }}
              >
                {a.eticheta}
                {a.dezactivat && <div className="explicatie-buton">{a.dezactivat}</div>}
                {!a.dezactivat && a.explicatie && <div className="explicatie-buton">{a.explicatie}</div>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
