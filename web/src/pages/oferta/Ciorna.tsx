import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiCiorne, dataRo, type Ciorna, type OfertaDetaliu } from "../../api";
import { BtnSterge } from "../../components/BtnSterge";
import { Camp, Mesaj, textEroare } from "../../components/ui";
import { nr, textRo } from "../../lib/numere";
import { DUPA_TRECERE, candInceputa, intrebareStergere } from "./ciornaText";

// S32 (MODIFICAREA M15, docs/MODIFICARI-S32.md; „Decizii la planul S32” pct. 3, 4, 7): CIORNA - calcul fara
// client si fara numar, in afara listei de oferte. Aici sunt bucatile de ecran ale ciornei: butonul „Ciornă”
// si „Ciornele mele” din lista de oferte; in pagina ciornei - fila Date generale (lamurirea si „Pentru cine e”)
// si „Șterge ciorna”. Fereastra „Treci la ofertă” e in TreciLaOferta.tsx.

// „Ciornă”, langa „+ Ofertă nouă”: creeaza ciorna pe loc (sau o redeschide pe cea goala) si intra in pagina ei
export function ButonCiorna() {
  const navigate = useNavigate();
  const [lucru, setLucru] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  async function deschide() {
    setEroare(null);
    setLucru(true);
    try {
      const { oferta } = await apiCiorne.deschide();
      navigate(`/oferte/${oferta.id}`);
    } catch (e) {
      setEroare(textEroare(e));
      setLucru(false);
    }
  }
  return (
    <>
      <button
        className="buton buton-ciorna"
        type="button"
        disabled={lucru}
        onClick={() => void deschide()}
        title="Calcul rapid: direct la produse și prețuri, fără client și fără număr. Nu apare în lista de oferte; devine ofertă cu „Treci la ofertă”."
      >
        Ciornă
      </button>
      {eroare && (
        <span className="eroare-buton-ciorna" role="alert">
          {eroare}
        </span>
      )}
    </>
  );
}

// „Da, șterge / Nu” - intrebarea de dinaintea stergerii unei ciorne care are ceva in ea
function Intrebare({
  text,
  lucru,
  onDa,
  onNu,
}: {
  text: string;
  lucru: boolean;
  onDa: () => void;
  onNu: () => void;
}) {
  return (
    <span
      className="intrebare-ciorna"
      role="group"
      aria-label="Confirmarea ștergerii"
    >
      <span className="intrebare-ciorna-text">{text}</span>
      <button
        className="buton sterge mic"
        type="button"
        disabled={lucru}
        onClick={onDa}
      >
        Da, șterge
      </button>
      <button
        className="buton secundar mic"
        type="button"
        disabled={lucru}
        onClick={onNu}
        autoFocus
      >
        Nu
      </button>
    </span>
  );
}

// „Ciornele mele (n)”, sub randul butoanelor din lista de oferte: doar ale contului, doar cele cu ceva in ele
export function CiorneleMele() {
  const [ciorne, setCiorne] = useState<Ciorna[]>([]);
  const [deSters, setDeSters] = useState<string | null>(null);
  const [lucru, setLucru] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  const citeste = () =>
    apiCiorne
      .lista()
      .then((r) => setCiorne(r.ciorne))
      .catch(() => setCiorne([]));
  useEffect(() => {
    void citeste();
  }, []);
  async function sterge(id: string) {
    setEroare(null);
    setLucru(true);
    try {
      await apiCiorne.sterge(id);
      setDeSters(null);
      await citeste();
    } catch (e) {
      setEroare(textEroare(e));
    } finally {
      setLucru(false);
    }
  }
  if (ciorne.length === 0) return null;
  return (
    <section
      className="ciornele-mele"
      role="region"
      aria-label={`Ciornele mele (${ciorne.length})`}
    >
      <div className="ciornele-mele-antet">
        <h2>Ciornele mele</h2>
        <span className="numar-ciorne">{ciorne.length}</span>
        <span className="ciornele-mele-lamurire">
          doar ale tale · nu sunt oferte · rămân până le ștergi sau le treci la
          ofertă
        </span>
      </div>
      {eroare && <Mesaj tip="eroare">{eroare}</Mesaj>}
      <ul>
        {ciorne.map((c) => (
          <li key={c.id}>
            {c.pentruCine && (
              <strong className="ciorna-pentru-cine">{c.pentruCine}</strong>
            )}
            <span className="ciorna-cand">{candInceputa(c.inceputaLa)}</span>
            <span className="ciorna-continut">
              {c.continut ? textRo(c.continut) : "fără produse încă"}
            </span>
            <strong className="ciorna-total">
              {c.totalLei ? `${nr(c.totalLei, 2)} lei` : ""}
            </strong>
            {deSters === c.id ? (
              <Intrebare
                text={intrebareStergere(c)}
                lucru={lucru}
                onDa={() => void sterge(c.id)}
                onNu={() => setDeSters(null)}
              />
            ) : (
              <span className="ciorna-actiuni">
                <Link className="buton secundar mic" to={`/oferte/${c.id}`}>
                  Deschide
                </Link>
                <BtnSterge eticheta="Șterge ciorna" onClick={() => setDeSters(c.id)} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// „Șterge ciorna” din pagina ciornei: cea goala se sterge fara intrebare; cea cu ceva in ea intreaba, spunand ce contine
// ("semnal" = cererea venita din alt loc al paginii - pe telefon butonul sta in „⋯”: fiecare crestere o porneste)
export function StergeCiorna({
  oferta,
  onStearsa,
  clasa,
  semnal = 0,
}: {
  oferta: OfertaDetaliu;
  onStearsa: () => void;
  clasa?: string;
  semnal?: number;
}) {
  const [intrebare, setIntrebare] = useState<string | null>(null);
  const [lucru, setLucru] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  async function sterge() {
    setEroare(null);
    setLucru(true);
    try {
      await apiCiorne.sterge(oferta.id);
      setIntrebare(null);
      onStearsa();
    } catch (e) {
      setEroare(textEroare(e));
    } finally {
      setLucru(false);
    }
  }
  async function cere() {
    if (oferta.ciornaGoala) {
      await sterge();
      return;
    }
    // ce contine ciorna, cu aceleasi cuvinte ca in „Ciornele mele”
    const continut = await apiCiorne
      .lista()
      .then((r) => r.ciorne.find((c) => c.id === oferta.id)?.continut ?? null)
      .catch(() => null);
    setIntrebare(
      intrebareStergere({ pentruCine: oferta.pentruCine ?? null, continut }),
    );
  }
  useEffect(() => {
    if (semnal > 0) void cere();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semnal]);
  return (
    <>
      <button
        className={`buton secundar sterge-ciorna${clasa ? ` ${clasa}` : ""}`}
        type="button"
        disabled={lucru || intrebare !== null}
        onClick={() => void cere()}
        title="Ciorna dispare din „Ciornele mele”. Ofertele nu se șterg — doar ciornele."
      >
        Șterge ciorna
      </button>
      {intrebare && (
        <div
          className="fundal-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Șterge ciorna"
        >
          <div className="dialog dialog-ingust dialog-ciorna">
            <Intrebare
              text={intrebare}
              lucru={lucru}
              onDa={() => void sterge()}
              onNu={() => setIntrebare(null)}
            />
          </div>
        </div>
      )}
      {eroare && (
        <span className="eroare-buton-ciorna" role="alert">
          {eroare}
        </span>
      )}
    </>
  );
}

// fila Date generale cat e ciorna: clientul se completeaza la trecere; „Pentru cine e” (pct. 7) - o notita scurta,
// doar pentru cel care a facut ciorna; nu creeaza client si nu intra in sugestii
export function DateGeneraleCiorna({
  oferta,
  onOferta,
}: {
  oferta: OfertaDetaliu;
  onOferta: (o: OfertaDetaliu) => void;
}) {
  const [pentruCine, setPentruCine] = useState(oferta.pentruCine ?? "");
  const [stare, setStare] = useState<"salvat" | "se-salveaza" | null>(null);
  const [eroare, setEroare] = useState<string | null>(null);
  // campul urmeaza ce vine de la server (alta ciorna, alta valoare salvata), fara efect
  const deLaServer = `${oferta.id}|${oferta.pentruCine ?? ""}`;
  const [vazut, setVazut] = useState(deLaServer);
  if (vazut !== deLaServer) {
    setVazut(deLaServer);
    setPentruCine(oferta.pentruCine ?? "");
  }
  async function salveaza() {
    const text = pentruCine.trim();
    if (text === (oferta.pentruCine ?? "")) return;
    setEroare(null);
    setStare("se-salveaza");
    try {
      const { oferta: dupa } = await apiCiorne.pentruCine(oferta.id, text);
      onOferta(dupa);
      setStare("salvat");
    } catch (e) {
      setEroare(textEroare(e));
      setStare(null);
    }
  }
  const c = oferta.curs;
  return (
    <section className="panou panou-ciorna" id="ciorna-date-generale">
      <h2>Ciornă — fără client, fără număr</h2>
      <p>
        <strong>Clientul se completează la „Treci la ofertă”</strong>: atunci
        ciorna primește clientul, seria și numărul următor, data și cursul zilei
        și intră în lista de oferte, „În lucru”, cu tot ce ai lucrat aici.
      </p>
      <p className="text-secundar">
        Montatorul, recomandarea, locația lucrării, notele, notițele și
        atașamentele vin după trecere.
      </p>
      <div className="rand-campuri">
        <Camp eticheta="Pentru cine e (opțional)" eroare={eroare ?? undefined}>
          <input
            type="text"
            maxLength={200}
            value={pentruCine}
            placeholder="dl. Popescu, Mărășești — sună joi"
            onChange={(e) => {
              setPentruCine(e.target.value);
              setStare(null);
            }}
            onBlur={() => void salveaza()}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
          />
        </Camp>
      </div>
      <p className="mic text-secundar">
        O notiță scurtă doar pentru tine, ca să știi a cui e ciorna: apare prima
        pe rândul din „Ciornele mele”. Nu creează client și nu apare în
        sugestii.{" "}
        {stare === "se-salveaza"
          ? "Se salvează…"
          : stare === "salvat"
            ? "Salvat."
            : "Se salvează când ieși din câmp."}
      </p>
      <p className="mic text-secundar">
        Începută pe {dataRo(oferta.data)} · curs BNR {nr(c.cursBnr, 4)} din{" "}
        {dataRo(c.dataCurs)} · lista de preț:{" "}
        {oferta.listaPret?.denumire ?? "—"}. Cursul se reia din fila Prețuri; la
        trecere se pun data și cursul zilei.
      </p>
    </section>
  );
}

// locul unui lucru care nu exista inca in ciorna: spune de ce lipseste
export function DoarDupaTrecere({ ce }: { ce: string }) {
  return (
    <section className="panou panou-dupa-trecere">
      <p className="text-secundar">
        {ce}: {DUPA_TRECERE}.
      </p>
    </section>
  );
}
