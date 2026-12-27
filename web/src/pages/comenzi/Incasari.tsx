import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { apiComenzi, dataRo, type ComandaDetaliu, type IncasareComanda } from "../../api";
import { Camp, Mesaj, textEroare } from "../../components/ui";
import { aziRo } from "../../lib/dataAzi";
import { cuVirgula, lei } from "../../lib/numere";
import { usePeTelefon } from "../../lib/peTelefon";
import { AlegeMetoda } from "./AlegeMetoda";
import { Caseta, RandCaseta, sumarCaseta } from "./Caseta";
import { ETICHETA_FEL, FELURI_INCASARE, lipsesteLaIncasare, ramaneDupa, sumaNumar, sumaPentruServer, textDupaFel, type FelIncasare } from "./plata";

// Caseta Încasări din randul desfasurat al comenzii (S20; FISA-COMENZI cap. 2), mutata aici din Comenzi.tsx la
// S31, oprirea 4, odata cu MODIFICARILE M16 si M17 (docs/MODIFICARI-S31.md):
// - M16: „Metoda de plată” a comenzii (cum plateste clientul ce a ramas de platit) sta sub lista si o
//   schimba, cu un clic, agentul comenzii si Administratorul firmei; pe fiecare suma se alege metoda ei - la
//   notare (porneste de la cea a comenzii) si la confirmarea unei incasari propuse (nimic ales de la sine: avansul
//   luat de agent nu e „restul”); in lista, metoda apare langa suma.
// - M17: trei bife rapide - Avans · Plată parțială · Rest de plată -, cel mult una; bifa completeaza textul „Ce
//   reprezintă”, care ramane la vedere; fara bifa, textul se scrie de mana, ca pana acum. „Rest de plată” pe o
//   suma necompletata pune restul de incasat; sub suma se vede cat ramane dupa incasare.
// Cine noteaza, confirma si anuleaza (doar Administratorul firmei) si statusul incasarii raman neschimbate.
// S37, M25 (docs/MODIFICARI-S37.md): sus, restul de incasat; „+ Notează o încasare” DOAR deschide formularul; butonul de
//   salvare spune exact ce se noteaza; o suma peste rest intreaba o data; doua apasari rapide noteaza o singura data.
export function CasetaIncasari({ c, ocupat, ruleaza, ajustare = null, cerereFormular = 0 }: { c: ComandaDetaliu; ocupat: boolean; ruleaza: (f: () => Promise<unknown>) => Promise<void>; ajustare?: ReactNode; /* „+ Încasare” de pe card: creste la fiecare atingere */ cerereFormular?: number }) {
  const telefon = usePeTelefon();
  const metode = c.metodePlata ?? [];
  // metoda unei sume noi porneste de la cea a comenzii (cat e inca in lista)
  const metodaComenzii = c.metodaPlata && metode.includes(c.metodaPlata) ? c.metodaPlata : null;
  const poate = c.drepturi.bani;
  const cuRest = Number(c.incasare.restLei) > 0;
  const [formular, setFormular] = useState(false);
  const [suma, setSuma] = useState("");
  // BUG-37: ziua de azi dupa ora Romaniei (dupa ora universala, intre miezul noptii si ora 2 iesea ziua de ieri)
  const [data, setData] = useState(() => aziRo());
  const [ce, setCe] = useState("");
  const [fel, setFel] = useState<FelIncasare | null>(null);
  // cat nu a ales nimeni altceva pe suma in lucru (null), metoda ei urmeaza metoda comenzii
  const [metodaAleasa, setMetodaAleasa] = useState<{ metoda: string | null } | null>(null);
  const metoda = metodaAleasa ? metodaAleasa.metoda : metodaComenzii;
  const [intrebare, setIntrebare] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  // tinut in afara randarii: a doua apasare, oricat de repede vine, gaseste prima inca in lucru
  const seNoteaza = useRef(false);
  const [seSalveaza, setSeSalveaza] = useState(false);
  const [motivId, setMotivId] = useState<string | null>(null);
  const [motiv, setMotiv] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [metodaConfirmare, setMetodaConfirmare] = useState<string | null>(null);
  const [schimbMetoda, setSchimbMetoda] = useState(false);

  const alegeFel = (f: FelIncasare) => {
    const nou = fel === f ? null : f;
    setCe(textDupaFel(ce, fel, nou));
    // propunerea de la M17: „Rest de plată” pe o suma necompletata pune restul de incasat (se poate schimba)
    if (nou === "REST_DE_PLATA" && !suma.trim() && cuRest) setSuma(cuVirgula(c.incasare.restLei));
    setFel(nou);
  };
  const ramane = ramaneDupa(c.incasare.restLei, suma);
  const sumaNoua = sumaNumar(suma);
  const pesteRest = sumaNoua === null ? 0 : Math.round((sumaNoua - Number(c.incasare.restLei)) * 100) / 100;
  const lipseste = lipsesteLaIncasare({ suma, ce, data });

  const deschide = () => {
    if (!formular) setData(aziRo());
    setFormular(true);
  };

  useEffect(() => {
    if (cerereFormular > 0 && poate && cuRest) deschide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cerereFormular]);
  const inchide = () => {
    setFormular(false);
    setIntrebare(false);
    setEroare(null);
    setSuma("");
    setCe("");
    setFel(null);
    setMetodaAleasa(null);
  };
  const noteaza = async () => {
    if (seNoteaza.current) return;
    seNoteaza.current = true;
    setSeSalveaza(true);
    setIntrebare(false);
    setEroare(null);
    let notata = false;
    await ruleaza(async () => {
      try {
        await apiComenzi.incasare(c.id, { sumaLei: sumaPentruServer(suma), data, ceReprezinta: ce.trim(), fel, metodaPlata: metoda });
        notata = true;
      } catch (e) {
        // refuzul serverului se vede langa buton, iar ce s-a scris ramane
        setEroare(textEroare(e));
      }
    }).catch((e) => setEroare(textEroare(e)));
    if (notata) inchide();
    setSeSalveaza(false);
    seNoteaza.current = false;
  };

  const confirmarea = (i: IncasareComanda) =>
    confirmId === i.id &&
    i.stare === "PROPUSA" && (
      <div className="formular-mic confirmare-incasare" style={{ whiteSpace: "normal" }}>
        <AlegeMetoda metode={metode} valoare={metodaConfirmare} onAlege={setMetodaConfirmare} eticheta="Metoda sumei confirmate" titlu="Cum s-a plătit (opțional)" disabled={ocupat} />
        <button className="buton mic" type="button" disabled={ocupat} onClick={() => void ruleaza(() => apiComenzi.confirmaIncasare(c.id, i.id, metodaConfirmare)).then(() => setConfirmId(null))}>
          Confirmă încasarea
        </button>
      </div>
    );
  const anularea = (i: IncasareComanda) =>
    motivId === i.id && (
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
    );
  const comutaConfirmarea = (i: IncasareComanda) => {
    setMetodaConfirmare(null);
    setConfirmId(confirmId === i.id ? null : i.id);
  };
  const comutaAnularea = (i: IncasareComanda) => setMotivId(motivId === i.id ? null : i.id);

  const butonMetoda = c.drepturi.metodaPlata && metode.length > 0 && !schimbMetoda && (
    <button className="buton secundar mic" type="button" disabled={ocupat} onClick={() => setSchimbMetoda(true)}>
      {c.metodaPlata ? "Schimbă" : "Alege"}
    </button>
  );

  return (
    <Caseta id="incasari" titlu="Încasări" sumar={sumarCaseta(c, "incasari")}>
      <div className="rest-incasat">
        <span className="rest-eticheta">Rest de încasat</span>
        <strong className="rest-suma">{lei(c.incasare.restLei)}</strong> <span className={`status-incasare ${c.incasare.status}`}>{c.incasare.eticheta}</span>
        <div className="mic text-secundar">
          încasat {lei(c.incasare.incasatLei)} din {lei(c.totalLei)}
          {c.pretAjustat && (
            <span className="asterisc" title="preț ajustat după „Comandat” — vezi istoricul de mai jos">
              *
            </span>
          )}
        </div>
      </div>

      {poate && cuRest && !formular && (
        <button className="buton buton-incasare" type="button" onClick={deschide}>
          + Notează o încasare
        </button>
      )}
      {poate && formular && (
        // fara „submit”: tasta Enter (sau „Gata” de pe telefon) nu noteaza nimic; se noteaza doar din buton
        <form className="formular-incasare" onSubmit={(e: FormEvent) => e.preventDefault()}>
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
          <Camp eticheta="Suma (lei)" obligatoriu>
            <input value={suma} onChange={(e) => setSuma(e.target.value)} inputMode="decimal" />
            {ramane && <span className="mic text-secundar ramane-dupa">{ramane}</span>}
          </Camp>
          <AlegeMetoda metode={metode} valoare={metoda} eticheta="Metoda încasării" titlu="Metoda" disabled={ocupat} onAlege={(m) => setMetodaAleasa({ metoda: m })} />
          <Camp eticheta="Data" obligatoriu>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Camp>
          <Camp eticheta="Ce reprezintă" obligatoriu={!fel}>
            <input value={ce} onChange={(e) => setCe(e.target.value)} placeholder="ex. tranșa 2; 600 € la 5,05" />
          </Camp>
          {eroare && <Mesaj tip="eroare">{eroare}</Mesaj>}
          <div className="incasare-butoane">
            <button type="button" className="buton buton-salveaza" disabled={ocupat || seSalveaza || lipseste !== null} onClick={() => (pesteRest > 0 ? setIntrebare(true) : void noteaza())}>
              {seSalveaza ? "Se salvează…" : lipseste ? "Salvează" : `Salvează: ${lei(sumaNoua)}${metoda ? ` · ${metoda}` : ""}`}
            </button>
            {lipseste && <p className="mic text-secundar incasare-lipseste">{lipseste}</p>}
            <button type="button" className="buton secundar" disabled={seSalveaza} onClick={inchide}>
              Renunță
            </button>
          </div>
        </form>
      )}
      {intrebare && (
        <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label="Suma depășește restul">
          <div className="dialog">
            <h2>Suma depășește restul</h2>
            <p>
              Încasarea de <strong>{lei(sumaNoua)}</strong> depășește cu <strong>{lei(pesteRest)}</strong> restul de încasat ({lei(c.incasare.restLei)}). O notezi așa?
            </p>
            <div className="actiuni incasare-butoane">
              <button type="button" className="buton" onClick={() => void noteaza()}>
                Da, notează {lei(sumaNoua)}
              </button>
              <button type="button" className="buton secundar" onClick={() => setIntrebare(false)}>
                Schimb suma
              </button>
            </div>
          </div>
        </div>
      )}

      {c.incasari.length === 0 && <p className="text-secundar mic">nicio încasare notată</p>}
      {telefon ? (
        <ul className="incasari-telefon">
          {c.incasari.map((i) => (
            <li key={i.id} className={i.stare === "ANULATA" ? "anulata" : i.stare === "PROPUSA" ? "propusa" : undefined}>
              <div className="incasare-cap">
                <span>{[dataRo(i.data), i.felEticheta, i.metodaPlata].filter(Boolean).join(" · ")}</span>
                <strong>{lei(i.sumaLei)}</strong>
              </div>
              <div className="mic text-secundar">
                {i.ceReprezinta !== i.felEticheta && <span className="incasare-text">{i.ceReprezinta} · </span>}
                notată de {i.notatDe}
                {i.confirmatDe && i.stare === "CONFIRMATA" && i.confirmatDe !== i.notatDe ? ` · confirmată de ${i.confirmatDe}` : ""}
              </div>
              {i.stare === "PROPUSA" && <span className="eticheta-propusa">propusă — de confirmat</span>}
              {i.stare === "ANULATA" && (
                <div className="mic text-secundar incasare-anulata">
                  anulată: {i.motivAnulare} ({i.anulatDe})
                </div>
              )}
              {poate && i.stare !== "ANULATA" && (
                <div className="incasare-actiuni">
                  {i.stare === "PROPUSA" && (
                    <button className="buton" type="button" disabled={ocupat} onClick={() => comutaConfirmarea(i)}>
                      Confirmă
                    </button>
                  )}
                  <button className="buton-discret" type="button" disabled={ocupat} onClick={() => comutaAnularea(i)}>
                    Anulează
                  </button>
                </div>
              )}
              {poate && confirmarea(i)}
              {poate && anularea(i)}
            </li>
          ))}
        </ul>
      ) : (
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
                        onClick={() => comutaConfirmarea(i)}
                      >
                        Confirmă
                      </button>
                    )}
                    {i.stare !== "ANULATA" && (
                      <button className="buton secundar mic" type="button" disabled={ocupat} onClick={() => comutaAnularea(i)}>
                        Anulează
                      </button>
                    )}
                    {confirmarea(i)}
                    {anularea(i)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {poate && !cuRest && !formular && (
        <button className="buton-discret" type="button" onClick={deschide}>
          + Altă încasare
        </button>
      )}

      <div className="metoda-comenzii">
        {telefon ? (
          <RandCaseta nume="Metoda de plată" actiune={butonMetoda}>
            {c.metodaPlata ?? "nealeasă"} <span className="mic text-secundar">— cum plătește clientul ce a rămas de plătit</span>
          </RandCaseta>
        ) : (
          <>
            <strong>Metoda de plată:</strong> {c.metodaPlata ?? <span className="text-secundar">nealeasă</span>} {butonMetoda}
            <span className="mic text-secundar"> — cum plătește clientul ce a rămas de plătit</span>
          </>
        )}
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
      {ajustare}
      {!poate && <p className="mic text-secundar">Încasările le notează și le confirmă doar Administratorul firmei.</p>}
    </Caseta>
  );
}
