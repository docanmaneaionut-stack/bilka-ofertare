import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";

// S37 (M23, pct. 8): tabelele care devin carduri pe telefon, fara asezare proprie. Capul de tabel e ascuns acolo, deci
// fiecare valoare poarta numele coloanei ei, luat chiar din capul tabelului (index.css il scrie in fata valorii). O
// celula cu „—” e goala si nu apare pe card. Pe calculator nu se vede nimic din toate acestea.
export function numesteCelulele(tabel: HTMLTableElement) {
  const nume: string[] = [];
  for (const th of tabel.tHead?.rows[0]?.cells ?? []) for (let k = 0; k < th.colSpan; k++) nume.push(th.textContent?.trim() ?? "");
  for (const corp of tabel.tBodies)
    for (const rand of corp.rows) {
      let k = 0;
      for (const td of rand.cells) {
        const n = td.colSpan === 1 ? nume[k] : "";
        if (n) td.dataset.nume = n;
        else delete td.dataset.nume;
        if (/^[—–]$/.test(td.textContent?.trim() ?? "")) td.dataset.gol = "";
        else delete td.dataset.gol;
        k += td.colSpan;
      }
    }
}

export function TabelLista({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    numesteCelulele(t);
    const urmareste = new MutationObserver(() => numesteCelulele(t));
    urmareste.observe(t, { childList: true, characterData: true, subtree: true });
    return () => urmareste.disconnect();
  }, []);
  return (
    <table ref={ref} className={`tabel ${className}`.trim()} style={style}>
      {children}
    </table>
  );
}
