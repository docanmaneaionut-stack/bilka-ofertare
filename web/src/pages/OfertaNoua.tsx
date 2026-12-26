import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiCurs, apiOfertare, apiOferte, dataRo, type Client, type ClientDate, type CursAzi } from "../api";
import { clientGol, dinClient, FormularClient } from "../components/FormularClient";
import { Ajutor, Camp, eroareCamp, Mesaj, textEroare } from "../components/ui";
import { useUtilizator } from "../contextUtilizator";
import { aziRo } from "../lib/dataAzi";
import { PazaPlecarii } from "../lib/pazaPlecarii";

const MOTIV_NESALVATA = "Oferta nouă nu e salvată: ce ai scris aici se pierde. Pleci din pagină?";

// "+ Oferta noua" (FISA-OFERTARE cap. 1, 2): antetul (firma si agentul contului,
// data, cele doua cursuri) + clientul -> oferta "In lucru" salvata si deschisa.
export function OfertaNoua() {
  const eu = useUtilizator();
  const navigate = useNavigate();
  const [firma, setFirma] = useState<string>("");
  const [curs, setCurs] = useState<{ azi: CursAzi | null; eroare?: string } | null>(null);
  const [client, setClient] = useState<ClientDate>(clientGol());
  // S27 (BUG-15): clientul ales din sugestii (pe telefon sau pe nume); alt nume scris dupa = nu mai e el
  const [ales, setAles] = useState<Client | null>(null);
  // ziua de azi dupa ora Romaniei (BUG-37)
  const [dataPropusa] = useState(() => aziRo());
  const [data, setData] = useState(dataPropusa);
  const [sursaClient, setSursaClient] = useState("");
  // eroarea cererii, nu doar textul: motivele validarii se arata la camp (BUG-4)
  const [eroare, setEroare] = useState<unknown>(null);
  const [seSalveaza, setSeSalveaza] = useState(false);
  // oferta facuta de o salvare reusita: de aici nu mai e nimic de pierdut
  const [facuta, setFacuta] = useState<string | null>(null);

  // punctul 61.1 (FISA-SERVER v1.16): plecarea si reincarcarea intreaba doar daca omul a scris ceva - data propusa,
  // firma si cursurile le pune softul
  const aScris = data !== dataPropusa || sursaClient.trim() !== "" || Object.values(client).some((v) => (v ?? "").trim() !== "");

  // trecerea la oferta facuta vine dupa ce paza a fost scoasa din pagina: nu e oprita de ea
  useEffect(() => {
    if (facuta) navigate(`/oferte/${facuta}`);
  }, [facuta, navigate]);

  useEffect(() => {
    apiOfertare
      .cont()
      .then(({ firma }) => setFirma(firma?.denumire ?? ""))
      .catch(() => setFirma(""));
    apiCurs
      .azi()
      .then((r) => setCurs({ azi: r.azi, ...(r.eroare ? { eroare: r.eroare } : {}) }))
      .catch((e) => setCurs({ azi: null, eroare: textEroare(e) }));
  }, []);

  async function trimite(e: FormEvent) {
    e.preventDefault();
    setEroare(null);
    setSeSalveaza(true);
    try {
      const { oferta } = await apiOferte.creeaza(client, { data, sursaClient: sursaClient || null }, ales?.id);
      setFacuta(oferta.id);
    } catch (err) {
      setEroare(err);
    } finally {
      setSeSalveaza(false);
    }
  }

  return (
    <>
      {aScris && !facuta && <PazaPlecarii motiv={MOTIV_NESALVATA} />}
      <div className="antet-pagina">
        <h1>Ofertă nouă</h1>
      </div>

      <form className="formular" onSubmit={trimite}>
        <section className="panou">
          <h2>Antet</h2>
          <div className="rand-campuri">
            <Camp eticheta="Firma">
              <input type="text" value={firma} readOnly />
            </Camp>
            <Camp eticheta="Agent">
              <input type="text" value={eu.nume} readOnly />
            </Camp>
            <Camp eticheta="Data ofertei" obligatoriu eroare={eroareCamp(eroare, "antet.data")}>
              <input type="date" value={data} onChange={(e) => setData(e.target.value)} required />
            </Camp>
            <Camp eticheta="Curs BNR (documentul)">
              <input type="text" value={curs?.azi ? `${curs.azi.cursBnr} · ${dataRo(curs.azi.dataCurs)}` : "…"} readOnly />
            </Camp>
            <Camp eticheta="Curs de achiziție (BNR × 1,01)">
              <input type="text" value={curs?.azi ? curs.azi.cursAchizitie : "…"} readOnly />
            </Camp>
            <Camp eticheta="Sursa clientului" eroare={eroareCamp(eroare, "antet.sursaClient")}>
              <input type="text" value={sursaClient} onChange={(e) => setSursaClient(e.target.value)} placeholder="recomandare montator, client vechi, online…" />
            </Camp>
          </div>
          {curs?.azi?.avertizareCurs && <Mesaj tip="avertizare">{curs.azi.avertizareCurs}</Mesaj>}
          {curs && !curs.azi && (
            <Mesaj tip="eroare">
              Nu există niciun curs BNR în baza de date, deci oferta nu se poate salva (cursurile se îngheață la creare).{" "}
              {eu.rol === "ADMIN_GENERAL" ? (
                <Link to="/zona-tehnica/curs">Zona tehnică → Curs BNR: „Preia acum” sau cursul manual</Link>
              ) : (
                "Roagă Admin general să preia cursul din Zona tehnică → Curs BNR (sau să-l introducă manual)."
              )}
              {curs.eroare ? ` (${curs.eroare})` : ""}
            </Mesaj>
          )}
        </section>

        <section className="panou">
          <h2>Client</h2>
          <FormularClient
            client={client}
            onSchimba={(c) => {
              setClient(c);
              if (ales && c.nume.trim() !== ales.nume.trim()) setAles(null);
            }}
            onAlegeExistent={(c) => {
              setClient(dinClient(c));
              setAles(c);
            }}
            eroare={eroare}
            prefix="client."
          />
          {ales && (
            <p className="mic text-secundar">
              Oferta se leagă de clientul existent <strong>{ales.nume}</strong>
              {ales.telefon ? ` · ${ales.telefon}` : " (fără telefon)"}; datele scrise aici îi actualizează fișa.
            </p>
          )}
        </section>

        {eroare !== null && <Mesaj tip="eroare">{textEroare(eroare)}</Mesaj>}
        <div className="actiuni">
          <button className="buton" type="submit" disabled={seSalveaza || !curs?.azi}>
            {seSalveaza ? "Se salvează…" : "Salvează oferta (În lucru)"}
          </button>
          {curs && !curs.azi && <span className="explicatie-buton">Butonul e oprit până există un curs BNR (vezi mesajul de sus).</span>}
          <button className="buton secundar" type="button" onClick={() => navigate("/oferte")}>
            Renunță
          </button>
        </div>
      </form>

      <Ajutor>
        <ul>
          <li>Numărul ofertei (SERIE-NUMĂR) se dă automat la salvare, continuu pe seria contului tău.</li>
          <li>Cursurile se îngheață pe ofertă la salvare: cursul BNR al zilei pentru document și BNR × 1,01 pentru achiziție. Până la 13:00 cursul zilei e cel din ziua precedentă.</li>
          <li>Obligatorii sunt numele și adresa lucrării; telefonul se poate completa și mai târziu (e obligatoriu la „Comandat”). O ofertă fără telefon creează un client nou, fără telefon.</li>
          <li>Și numele propune clienții tăi existenți (de la 3 litere, cu telefonul și localitatea alături): alegerea completează datele și leagă oferta de acel client. Fără alegere, un client fără telefon e client nou — cheia de deduplicare rămâne telefonul.</li>
          <li>La un telefon care există deja, softul propune clientul existent; oferta se leagă de el, iar datele scrise aici îi actualizează fișa (baza de clienți e comună).</li>
          <li>Adresa e adresa lucrării (livrare, locația pe WhatsApp). Datele de facturare se cer abia la comandă.</li>
        </ul>
      </Ajutor>
    </>
  );
}
