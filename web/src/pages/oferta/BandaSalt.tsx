import { textSalt, type Salt } from "./saltTotal";

// S33, oprirea 3 (MODIFICAREA M21 d): banda mesajului de salt, in zona fixa de sus a paginii ofertei (se vede
// oricat e derulata pagina). Nu opreste nimic: „Du-mă la rând” duce la casuta schimbata, „E corect” o inchide.
export function BandaSalt({ salt, onDu, onCorect }: { salt: Salt; onDu: () => void; onCorect: () => void }) {
  const t = textSalt(salt);
  return (
    <div className="banda-salt" role="status" data-fel={salt.fel} data-sens={salt.sens}>
      <span className="banda-salt-semn" aria-hidden="true">
        ⚠
      </span>
      <span className="banda-salt-text">
        <strong>{t.titlu}</strong> după ultima schimbare — <strong>{t.rand}</strong> ({t.sume}){t.coada ? `; ${t.coada}` : ""}. Verifică rândul.
      </span>
      <span className="banda-salt-butoane">
        <button type="button" className="buton secundar mic" onClick={onDu}>
          Du-mă la rând →
        </button>
        <button type="button" className="buton secundar mic" onClick={onCorect}>
          E corect
        </button>
      </span>
    </div>
  );
}
