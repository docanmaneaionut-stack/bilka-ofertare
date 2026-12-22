// S31, oprirea 4 (MODIFICAREA M16, docs/MODIFICARI-S31.md): alegerea metodei de plata, cu un clic - pe comanda (la
// „Comandat”, in caseta Încasări, la comanda manuala) si pe fiecare suma incasata. Metodele NU sunt scrise aici:
// vin din lista de referinta "metoda_plata".

// Butoanele metodelor (cele active din lista de referinta). Un clic alege; al doilea clic pe cea aleasa o scoate
// (metoda e mereu optionala). Fara metode in lista nu apare nimic.
export function AlegeMetoda({ metode, valoare, onAlege, eticheta, titlu, disabled = false }: { metode: string[]; valoare: string | null; onAlege: (metoda: string | null) => void; eticheta: string; titlu?: string; disabled?: boolean }) {
  if (metode.length === 0) return null;
  return (
    <div className="alege-metoda" role="group" aria-label={eticheta}>
      <span className="eticheta-bife">{titlu ?? eticheta}</span>
      <div className="bife-rapide">
        {metode.map((m) => (
          <button key={m} type="button" className={`buton secundar mic bifa-rapida${valoare === m ? " aleasa" : ""}`} aria-pressed={valoare === m} disabled={disabled} onClick={() => onAlege(valoare === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
