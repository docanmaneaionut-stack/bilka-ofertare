import type { StructuraOferta } from "../../api";
import { Mesaj } from "../../components/ui";
import { mp, nr } from "../../lib/numere";
import { textOprire } from "./file";

// rezultatul motorului, pe loc (S13: doar cantitati si structura; preturile la S14)
// S31, oprirea 3 (BUG-34 a): cat oferta e oprita, in locul lui „Oferta se poate comanda” sta oprirea, cu clic spre loc
export function Structura({ structura, oprire = null }: { structura: { rezultat: StructuraOferta | null; eroare: string | null } | null; oprire?: { nume: string; onDu: () => void } | null }) {
  if (!structura) return null;
  if (structura.eroare) return <Mesaj tip="eroare">Motorul nu poate calcula oferta: {structura.eroare}</Mesaj>;
  const r = structura.rezultat;
  if (!r) return null;
  return (
    <section className="panou" aria-live="polite">
      <h2>Rezultat</h2>
      {r.avertizari.map((a, i) => (
        <Mesaj key={i} tip="avertizare">
          {a}
        </Mesaj>
      ))}
      {!r.comandabil.da && <Mesaj tip="avertizare">Nu se poate comanda: {r.comandabil.motive.join("; ")}</Mesaj>}
      {oprire && (
        <Mesaj tip="avertizare">
          {textOprire(oprire.nume)}{" "}
          <button type="button" className="buton secundar mic" onClick={oprire.onDu}>
            Du-mă acolo →
          </button>
        </Mesaj>
      )}
      {r.comandabil.da && r.cantitati.invelitori.length > 0 && !oprire && <Mesaj tip="ok">Oferta se poate comanda: fiecare învelitoare e integral în lungimi × bucăți.</Mesaj>}
      <div className="grila-totaluri">
        {r.cantitati.invelitori.map((i, idx) => (
          <div key={i.id}>
            <span className="text-secundar mic">Învelitoarea {idx + 1}</span>
            <span className="numar-mare">{mp(i.mp)}</span>
            <span className="mic text-secundar">{i.coli} coli{i.mpDirect !== "0.000" ? ` · ${nr(i.mpDirect, 3)} mp direct` : ""}</span>
          </div>
        ))}
        {r.cantitati.sipci.map((s, idx) => (
          <div key={s.id}>
            <span className="text-secundar mic">Șipcă {String.fromCharCode(65 + idx)}</span>
            <span className="numar-mare">{s.mlTotal} ml</span>
            <span className="mic text-secundar">{s.bucatiTotal} buc</span>
          </div>
        ))}
      </div>
      <p>{r.textFormulare.replace(/:.*$/, ".")}</p>
      {r.formulareBilka.length > 0 && (
        <ol>
          {r.formulareBilka.map((f) => (
            <li key={f.nr}>{f.continut}</li>
          ))}
        </ol>
      )}
      {r.pachete.length > 0 && (
        <ul>
          {r.pachete.map((p) => (
            <li key={p.id}>
              <strong>{p.nume}</strong> — {p.linii.length} linii
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
