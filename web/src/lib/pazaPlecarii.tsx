import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";

// S30 (BUG-29a, docs/CERERI-BUG-S25.md): paza la plecarea dintr-o pagina cu ceva nesalvat. Un singur loc pentru
// toate drumurile din aplicatie - legaturile, meniul, butoanele paginii, „Înapoi” (butonul browserului, butonul
// sau gestul de pe telefon): navigarea e oprita de biblioteca de rutare, iar pagina intreaba „Rămân” / „Plec”.
// „Rămân” lasa pagina exact cum era (componenta nu se demonteaza). Schimbarea filei (aceeasi cale) nu intreaba.
// Inchiderea / reincarcarea filei de browser si „Înapoi” care scoate din aplicatie cu totul raman la avertizarea
// browserului (beforeunload) - pe telefon aceea nu apare mereu (limita acceptata la planul S30).
//
// `motiv` = textul intrebarii, sau null cand nu e nimic de pazit.
export function PazaPlecarii({ motiv }: { motiv: string | null }) {
  // motivul de acum, citit in momentul plecarii (paza si avertizarea browserului se inregistreaza o singura data)
  const curent = useRef(motiv);
  useEffect(() => {
    curent.current = motiv;
  }, [motiv]);
  // textul de la momentul opririi: ramane pe ecran si daca starea paginii se schimba cat e deschisa intrebarea
  const [text, setText] = useState<string | null>(null);

  const opreste = useCallback(({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) => {
    if (!curent.current || currentLocation.pathname === nextLocation.pathname) return false;
    setText(curent.current);
    return true;
  }, []);
  const paza = useBlocker(opreste);

  useEffect(() => {
    const laInchidere = (e: BeforeUnloadEvent) => {
      if (!curent.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", laInchidere);
    return () => window.removeEventListener("beforeunload", laInchidere);
  }, []);

  if (paza.state !== "blocked") return null;
  return (
    <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label="Modificări nesalvate">
      <div className="dialog dialog-ingust dialog-plecare">
        <h2>Modificări nesalvate</h2>
        <p>{text ?? motiv}</p>
        <div className="actiuni">
          <button className="buton" type="button" autoFocus onClick={() => paza.reset()}>
            Rămân
          </button>
          <button className="buton secundar" type="button" onClick={() => paza.proceed()}>
            Plec
          </button>
        </div>
      </div>
    </div>
  );
}
