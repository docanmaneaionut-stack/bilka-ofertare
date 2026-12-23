import { useState, type FormEvent, type ReactNode } from "react";
import { apiComenzi, dataRo, type ComandaDetaliu } from "../../api";
import { Camp } from "../../components/ui";
import { aziRo } from "../../lib/dataAzi";
import { cuVirgula, lei } from "../../lib/numere";
import { AlegeMetoda } from "./AlegeMetoda";
import { ETICHETA_FEL, FELURI_INCASARE, ramaneDupa, sumaPentruServer, textDupaFel, type FelIncasare } from "./plata";

// Caseta Încasări din randul desfasurat al comenzii (S20; FISA-COMENZI cap. 2), mutata aici din Comenzi.tsx la
// S31, oprirea 4, odata cu MODIFICARILE M16 si M17 (docs/MODIFICARI-S31.md):
// - M16: „Metoda de plată” a comenzii (cum plateste clientul ce a ramas de platit) sta deasupra listei si o
//   schimba, cu un clic, agentul comenzii si Administratorul firmei; pe fiecare suma se alege metoda ei - la
//   notare (porneste de la cea a comenzii) si la confirmarea unei incasari propuse (nimic ales de la sine: avansul
//   luat de agent nu e „restul”); in lista, metoda apare langa suma.
// - M17: trei bife rapide - Avans · Plată parțială · Rest de plată -, cel mult una; bifa completeaza textul „Ce
//   reprezintă”, care ramane la vedere; fara bifa, textul se scrie de mana, ca pana acum. „Rest de plată” pe o
//   suma necompletata pune restul de incasat; sub suma se vede cat ramane dupa incasare.
// Cine noteaza, confirma si anuleaza (doar Administratorul firmei) si statusul incasarii raman neschimbate.
export function CasetaIncasari({ c, ocupat, ruleaza, ajustare = null }: { c: ComandaDetaliu; ocupat: boolean; ruleaza: (f: () => Promise<unknown>) => Promise<void>; ajustare?: ReactNode }) {
  const metode = c.metodePlata ?? [];
  // metoda unei sume noi porneste de la cea a comenzii (cat e inca in lista)
  const metodaComenzii = c.metodaPlata && metode.includes(c.metodaPlata) ? c.metodaPlata : null;
  const [suma, setSuma] = useState("");
  // BUG-37: ziua de azi dupa ora Romaniei (dupa ora universala, intre miezul noptii si ora 2 iesea ziua de ieri)
  const [data, setData] = useState(() => aziRo());
  const [ce, setCe] = useState("");
  const [fel, setFel] = useState<FelIncasare | null>(null);
  // cat nu a ales nimeni altceva pe suma in lucru (null), metoda ei urmeaza metoda comenzii
  const [metodaAleasa, setMetodaAleasa] = useState<{ metoda: string | null } | null>(null);
  const metoda = metodaAleasa ? metodaAleasa.metoda : metodaComenzii;
  const [motivId, setMotivId] = useState<string | null>(null);
  const [motiv, setMotiv] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [metodaConfirmare, setMetodaConfirmare] = useState<string | null>(null);
  const [schimbMetoda, setSchimbMetoda] = useState(false);
  const poate = c.drepturi.bani;

  const alegeFel = (f: FelIncasare) => {
    const nou = fel === f ? null : f;
    setCe(textDupaFel(ce, fel, nou));
    // propunerea de la M17: „Rest de plată” pe o suma necompletata pune restul de incasat (se poate schimba)
    if (nou === "REST_DE_PLATA" && !suma.trim() && Number(c.incasare.restLei) > 0) setSuma(cuVirgula(c.incasare.restLei));
    setFel(nou);
  };
  const ramane = ramaneDupa(c.incasare.restLei, suma);

  return (
    <section className="caseta">
      <h4>Încasări</h4>
      <div className="metoda-comenzii">
        <strong>Metoda de plată:</strong> {c.metodaPlata ?? <span className="text-secundar">nealeasă</span>}{" "}
        {c.drepturi.metodaPlata && metode.length > 0 && !schimbMetoda && (
          <button className="buton secundar mic" type="button" disabled={ocupat} onClick={() => setSchimbMetoda(true)}>
            {c.metodaPlata ? "Schimbă" : "Alege"}
          </button>
        )}
        <span className="mic text-secundar"> — cum plătește clientul ce a rămas de plătit</span>
        {schimbMetoda && (
          <div className="schimba-metoda">
            <AlegeMetoda
              metode={metode}
              valoare={c.metodaPlata ?? null}
              eticheta="Metoda de plată a comenzii"
              titlu="Alege metoda (un clic pe cea aleasă o scoate)"
              disabled={ocupat}
              onAlege={(m) => void ruleaza(() => apiComenzi.metodaPlata(c.id, m)).then(() => setSchimbMetoda(false))}
            />
            <button className="buton secundar mic" type="button" onClick={() => setSchimbMetoda(false)}>
              Renunță
            </button>
          </div>
        )}
      </div>
      {c.incasari.length === 0 && <p className="text-secundar mic">nicio încasare notată</p>}
      <table className="tabel-incasari">
        <tbody>
          {c.incasari.map((i) => (
            <tr key={i.id} className={i.stare === "ANULATA" ? "anulata" : i.stare === "PROPUSA" ? "propusa" : undefined}>
              <td className="mic">{dataRo(i.data)}</td>
              <td className="mic">
                {/* textul egal cu numele felului nu se repeta: felul e eticheta de langa suma */}
                {i.ceReprezinta !== i.felEticheta && i.ceReprezinta}
                {i.stare === "PROPUSA" && <span className="eticheta-propusa">propusă — de confirmat</span>}
                {i.stare === "ANULATA" && (
                  <span className="mic text-secundar">
                    {" "}
                    · anulată: {i.motivAnulare} ({i.anulatDe})
                  </span>
                )}
                <div className="text-secundar">
                  notată de {i.notatDe}
                  {i.confirmatDe && i.stare === "CONFIRMATA" && i.confirmatDe !== i.notatDe ? ` · confirmată de ${i.confirmatDe}` : ""}
                </div>
              </td>
              <td className="suma">
                {lei(i.sumaLei)}
                {(i.felEticheta || i.metodaPlata) && (
                  <div className="fel-metoda">
                    {i.felEticheta && <span className="eticheta-fel">{i.felEticheta}</span>}
                    {i.metodaPlata && <span className="metoda-sumei">{i.metodaPlata}</span>}
                  </div>
                )}
              </td>
              {poate && (
                <td className="mic" style={{ whiteSpace: "nowrap" }}>
                  {i.stare === "PROPUSA" && (
                    <button
                      className="buton mic"
                      type="button"
                      disabled={ocupat}
                      onClick={() => {
                        setMetodaConfirmare(null);
                        setConfirmId(confirmId === i.id ? null : i.id);
                      }}
                    >
                      Confirmă
                    </button>
                  )}
                  {i.stare !== "ANULATA" && (
                    <button className="buton secundar mic" type="button" disabled={ocupat} onClick={() => setMotivId(motivId === i.id ? null : i.id)}>
                      Anulează
                    </button>
                  )}
                  {confirmId === i.id && i.stare === "PROPUSA" && (
                    <div className="formular-mic confirmare-incasare" style={{ whiteSpace: "normal" }}>
                      <AlegeMetoda metode={metode} valoare={metodaConfirmare} onAlege={setMetodaConfirmare} eticheta="Metoda sumei confirmate" titlu="Cum s-a plătit (opțional)" disabled={ocupat} />
                      <button className="buton mic" type="button" disabled={ocupat} onClick={() => void ruleaza(() => apiComenzi.confirmaIncasare(c.id, i.id, metodaConfirmare)).then(() => setConfirmId(null))}>
                        Confirmă încasarea
                      </button>
                    </div>
                  )}
                  {motivId === i.id && (
                    <form
                      className="formular-mic"
                      onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        if (!motiv.trim()) return;
                        void ruleaza(() => apiComenzi.anuleazaIncasare(c.id, i.id, motiv.trim())).then(() => {
                          setMotivId(null);
                          setMotiv("");
                        });
                      }}
                    >
                      <input value={motiv} onChange={(e) => setMotiv(e.target.value)} placeholder="motivul anulării" aria-label="Motivul anulării" />
                      <button className="buton mic sterge" disabled={ocupat || !motiv.trim()}>
                        Anulează cu motiv
                      </button>
                    </form>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rest-incasat">
        <strong>Rest de încasat: {lei(c.incasare.restLei)}</strong> <span className={`status-incasare ${c.incasare.status}`}>{c.incasare.eticheta}</span>
        <span className="mic text-secundar">
          {" "}
          · încasat {lei(c.incasare.incasatLei)} din {lei(c.totalLei)}
          {c.pretAjustat && (
            <span className="asterisc" title="preț ajustat după „Comandat” — vezi istoricul de mai jos">
              *
            </span>
          )}
        </span>
      </p>
      {ajustare}
      {poate ? (
        <form
          className="formular-mic formular-incasare"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!suma.trim() || !ce.trim()) return;
            void ruleaza(() => apiComenzi.incasare(c.id, { sumaLei: sumaPentruServer(suma), data, ceReprezinta: ce.trim(), fel, metodaPlata: metoda })).then(() => {
              setSuma("");
              setCe("");
              setFel(null);
              setMetodaAleasa(null);
            });
          }}
        >
          <Camp eticheta="Suma (lei)" obligatoriu>
            <input value={suma} onChange={(e) => setSuma(e.target.value)} inputMode="decimal" style={{ minWidth: 110 }} />
            {ramane && <span className="mic text-secundar ramane-dupa">{ramane}</span>}
          </Camp>
          <Camp eticheta="Data" obligatoriu>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Camp>
          <div className="alege-metoda" role="group" aria-label="Felul încasării">
            <span className="eticheta-bife">Felul încasării</span>
            <div className="bife-rapide">
              {FELURI_INCASARE.map((f) => (
                <button key={f} type="button" className={`buton secundar mic bifa-rapida${fel === f ? " aleasa" : ""}`} aria-pressed={fel === f} disabled={ocupat} onClick={() => alegeFel(f)}>
                  {ETICHETA_FEL[f]}
                </button>
              ))}
            </div>
          </div>
          <AlegeMetoda
            metode={metode}
            valoare={metoda}
            eticheta="Metoda încasării"
            titlu="Metoda"
            disabled={ocupat}
            onAlege={(m) => setMetodaAleasa({ metoda: m })}
          />
          <Camp eticheta="Ce reprezintă" obligatoriu={!fel}>
            <input value={ce} onChange={(e) => setCe(e.target.value)} placeholder="alege felul sau scrie: ex. tranșa 2; 600 € la 5,05" />
          </Camp>
          <button className="buton mic adauga" disabled={ocupat || !suma.trim() || !ce.trim()}>
            + Notează încasare
          </button>
        </form>
      ) : (
        <p className="mic text-secundar">Încasările le notează și le confirmă doar Administratorul firmei.</p>
      )}
    </section>
  );
}
