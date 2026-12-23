import { BtnSterge } from "../../components/BtnSterge";
import { CasutaCantitate } from "../../components/CasutaCantitate";
import { Camp, Mesaj } from "../../components/ui";
import { useIntrebari } from "./Intrebari";
import type { Catalog } from "./Produse";
import { aceeasiCuloare, idSectiune, numeSectiune } from "./culori";
import { culoriPentru, ral, type StareEditor } from "./editor";
import { locOrfane } from "./probleme";
import { cereCuloare, daCuloareOrfanelor, liniiOrfane, mutaOrfaneleLaInvelitoare } from "./schimbareCheie";

// S31, oprirea 2 (BUG-33 b strans, „Decizii la planul S31” pct. 13): accesoriile ramase fara cheie de culoare -
// in oferta, dar nelegate de nicio invelitoare si fara culoarea lor (asa raman accesoriile legate cand
// invelitoarea e scoasa). Pana acum nu se vedeau pe ecran. Apar marcate; cele cu finisaj opresc statusul si
// documentele pana li se alege culoarea (devin o sectiune de sine statatoare) sau sunt mutate la invelitoare.
export function SectiuneFaraCuloare({ rubrica, catalog, stare, set, poate }: { rubrica: string; catalog: Catalog; stare: StareEditor; set: (f: (s: StareEditor) => StareEditor) => void; poate: boolean }) {
  const { intreabaCuloare } = useIntrebari();
  const linii = liniiOrfane(stare, rubrica);
  if (linii.length === 0) return null;
  const principala = stare.invelitori[0];
  const poateMuta = Boolean(principala?.produsId && principala.culoare);
  const cuFinisaj = linii.filter(cereCuloare);
  const grupuri = [...new Map(cuFinisaj.map((l) => [`${l.produs.finisaj}|${l.produs.grosime ?? ""}`, { finisaj: l.produs.finisaj ?? "", grosime: l.produs.grosime ?? null }])).values()];
  const schimba = (cheie: string, cantitate: string) => set((s) => ({ ...s, linii: s.linii.map((l) => (l.cheie === cheie ? { ...l, cantitate } : l)) }));
  const scoate = (cheie: string) => set((s) => ({ ...s, linii: s.linii.filter((l) => l.cheie !== cheie) }));
  const grup = `fara-culoare-${rubrica}`;

  return (
    <div className="sectiune-fara-culoare" data-loc={locOrfane(rubrica)} tabIndex={-1} style={{ marginBottom: 20 }}>
      <div className="banda banda-problema">fără culoare · au rămas fără învelitoare</div>
      <Mesaj tip="avertizare">
        {cuFinisaj.length > 0
          ? "Produsele de mai jos sunt în ofertă, dar nu au culoare: alege culoarea lor sau mută-le la învelitoare. Până atunci statusul și documentele sunt oprite."
          : "Produsele de mai jos sunt în ofertă, dar nu țin de nicio învelitoare: mută-le la învelitoare sau scoate-le."}
      </Mesaj>
      <div className="tabel-invelis">
        <table className="tabel editabil">
          <thead>
            <tr>
              <th>Produs</th>
              <th>UM</th>
              <th style={{ width: 120 }}>Cantitate</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {linii.map((l, idx) => (
              <tr key={l.cheie} className={cereCuloare(l) ? "rand-alta-cheie" : undefined}>
                <td className="produs">
                  <span className="celula-produs">
                    {l.produs.denumire} <span className="mic text-secundar">· {l.produs.cod}</span>
                  </span>
                </td>
                <td>{l.produs.um.toLowerCase()}</td>
                <td>
                  <CasutaCantitate value={l.cantitate} onChange={(v) => schimba(l.cheie, v)} eticheta={`Cantitate ${l.produs.denumire}`} disabled={!poate} grup={grup} rand={idx} camp="cantitate" salt={{ nume: l.produs.denumire, um: l.produs.um.toLowerCase() }} />
                </td>
                <td>{poate && <BtnSterge onClick={() => scoate(l.cheie)} eticheta={`Scoate ${l.produs.denumire}`} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {poate && (
        <div className="rand-campuri" style={{ marginTop: 8 }}>
          {grupuri.map((g) => {
            const culori = culoriPentru(catalog.ref, null, g.finisaj, g.grosime ?? "");
            return (
              <Camp key={`${g.finisaj}|${g.grosime}`} eticheta={`Culoare pentru ${[g.finisaj, g.grosime].filter(Boolean).join(" · ")}`}>
                <select
                  value=""
                  className="cu-problema"
                  onChange={(e) => {
                    const culoare = e.target.value;
                    if (!culoare) return;
                    // chiar cheia invelitorii principale: produsele trec la invelitoare (o sectiune de sine statatoare
                    // cu cheia ei ar pleca pe formular Bilka separat - BUG-33 c)
                    if (poateMuta && principala.finisaj === g.finisaj && principala.grosime === (g.grosime ?? "") && aceeasiCuloare(principala.culoare, culoare)) return set((s) => mutaOrfaneleLaInvelitoare(s, rubrica, g));
                    intreabaCuloare({ id: idSectiune(rubrica, { ...g, ral: culoare }), nume: numeSectiune(rubrica), culoare, aplica: () => set((s) => daCuloareOrfanelor(s, rubrica, g, culoare)) });
                  }}
                >
                  <option value="">alege…</option>
                  {culori.map((c) => (
                    <option key={c} value={ral(c)}>
                      {ral(c)}
                    </option>
                  ))}
                </select>
              </Camp>
            );
          })}
          {poateMuta && (
            <div className="actiuni" style={{ alignSelf: "end" }}>
              <button className="buton secundar" type="button" onClick={() => set((s) => mutaOrfaneleLaInvelitoare(s, rubrica))}>
                Mută la învelitoarea principală
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
