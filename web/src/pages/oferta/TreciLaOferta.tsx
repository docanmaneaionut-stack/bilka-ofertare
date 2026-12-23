import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { apiCiorne, dataRo, type Client, type ClientDate, type OfertaDetaliu, type TrecereCiorna, type TotaluriTrecere } from "../../api";
import { clientGol, dinClient, FormularClient } from "../../components/FormularClient";
import { Camp, eroareCamp, Mesaj, textEroare } from "../../components/ui";
import { lei, nr } from "../../lib/numere";
import { totaluriLaTrecere } from "./ciornaText";

// S32, oprirea 3 (MODIFICAREA M15; „Decizii la planul S32” pct. 6, 7, 8): fereastra „Treci la ofertă”. Cere
// clientul - aceleasi campuri si aceleasi reguli ca la „+ Ofertă nouă” (numele si adresa lucrarii obligatorii,
// propunerea clientului existent pe telefon si pe nume) -, reaminteste „Pentru cine e” si arata CE PRIMESTE
// OFERTA: numarul urmator pe seria contului, data si cursul zilei, preturile (recalculate daca ciorna era pe
// alt curs). Contul fara serie isi afla mesajul inainte sa completeze ceva. „Înapoi la ciornă” nu trimite nimic.
// S33, pasul scurt de dupa oprirea 4 (pct. 12): pe randul despre preturi, totalul din ciorna si cel de DUPA trecere
// (trecerea nu se poate desface, iar pretul spus clientului e cel din ciorna); cand al doilea lipseste sau e
// acelasi, ramane doar totalul din ciorna, ca pana acum
function TotaluriInFereastra({ ciorna, dupa }: { ciorna: string | null; dupa?: string | null }) {
  if (!ciorna) return null;
  const t = totaluriLaTrecere(ciorna, dupa);
  if (!t) return <> (total în ciornă: {lei(ciorna)})</>;
  return (
    <>
      {" "}
      (totalul: {t.inainte} → <strong>{t.dupa}</strong>, {t.diferenta})
    </>
  );
}

export function TreciLaOferta({ oferta, onInapoi, onTrecuta }: { oferta: OfertaDetaliu; onInapoi: () => void; onTrecuta: (o: OfertaDetaliu, t: TotaluriTrecere) => void }) {
  const [primeste, setPrimeste] = useState<TrecereCiorna | null>(null);
  const [eroarePrimeste, setEroarePrimeste] = useState<string | null>(null);
  const [client, setClient] = useState<ClientDate>(clientGol());
  // clientul ales din sugestii (pe telefon sau pe nume); alt nume scris dupa = nu mai e el (ca la „+ Ofertă nouă”)
  const [ales, setAles] = useState<Client | null>(null);
  const [sursaClient, setSursaClient] = useState("");
  // eroarea cererii, nu doar textul: motivele validarii se arata la campul lor
  const [eroare, setEroare] = useState<unknown>(null);
  const [lucru, setLucru] = useState(false);
  const formular = useRef<HTMLFormElement>(null);

  useEffect(() => {
    apiCiorne
      .cePrimeste(oferta.id)
      .then((r) => setPrimeste(r.trecere))
      .catch((e) => setEroarePrimeste(textEroare(e)));
  }, [oferta.id]);
  useEffect(() => {
    // cursorul porneste in primul camp - telefonul, cel care propune clientul existent (pct. 11)
    formular.current?.querySelector<HTMLInputElement>("input")?.focus();
    const laTasta = (e: KeyboardEvent) => {
      if (e.key === "Escape") onInapoi();
    };
    window.addEventListener("keydown", laTasta);
    return () => window.removeEventListener("keydown", laTasta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function trimite(e: FormEvent) {
    e.preventDefault();
    setEroare(null);
    setLucru(true);
    try {
      const r = await apiCiorne.trece(oferta.id, client, { sursaClient: sursaClient.trim() || null }, ales?.id);
      onTrecuta(r.oferta, r.trecere);
    } catch (err) {
      setEroare(err);
      setLucru(false);
    }
  }

  const pentruCine = primeste?.pentruCine ?? oferta.pentruCine ?? null;
  const sePoate = primeste !== null && !primeste.faraSerie;
  return (
    <div className="fundal-dialog" role="dialog" aria-modal="true" aria-label="Treci la ofertă">
      <form className="dialog dialog-trecere formular" onSubmit={trimite} ref={formular}>
        <h2>Treci la ofertă</h2>
        <p className="mic text-secundar">Aceleași câmpuri și aceleași reguli ca la „+ Ofertă nouă”.</p>
        {pentruCine && (
          <p className="reamintire-ciorna">
            Pentru cine e: <strong>{pentruCine}</strong>
          </p>
        )}
        <FormularClient
          scurt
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
        <Camp eticheta="Sursa clientului" eroare={eroareCamp(eroare, "antet.sursaClient")}>
          <input type="text" value={sursaClient} onChange={(e) => setSursaClient(e.target.value)} placeholder="recomandare montator, client vechi, online…" />
        </Camp>

        {eroarePrimeste && <Mesaj tip="eroare">{eroarePrimeste}</Mesaj>}
        {primeste?.faraSerie && (
          <Mesaj tip="eroare">
            {primeste.faraSerie}. Ciorna rămâne în „Ciornele mele” până primești seria.
          </Mesaj>
        )}
        {primeste && (
          <div className="oferta-primeste">
            <strong>Oferta primește:</strong>
            <ul aria-label="Oferta primește">
              {primeste.numarComplet && (
                <li>
                  numărul <strong>{primeste.numarComplet}</strong> — următorul pe seria ta
                </li>
              )}
              <li>
                data de azi, <strong>{dataRo(primeste.data)}</strong>, și cursul zilei, <strong>{nr(primeste.cursBnr, 4)}</strong>
              </li>
              <li>
                {/* S33 (BUG-36): oferta porneste si pe lista de preturi activa - spus aici cand schimba vreun pret */}
                {primeste.listaSchimbata ? (
                  <>
                    prețurile <strong>recalculate</strong> {primeste.cursSchimbat ? `la cursul și la lista de prețuri de azi — ciorna era pe ${nr(primeste.cursCiorna, 4)}` : "la lista de prețuri de azi — cursul e același"}
                    <TotaluriInFereastra ciorna={primeste.totalCiornaLei} dupa={primeste.totalDupaLei} />
                  </>
                ) : primeste.cursSchimbat ? (
                  <>
                    prețurile <strong>recalculate</strong> la cursul acesta — ciorna era pe {nr(primeste.cursCiorna, 4)}
                    <TotaluriInFereastra ciorna={primeste.totalCiornaLei} dupa={primeste.totalDupaLei} />
                  </>
                ) : (
                  "prețurile rămân cele din ciornă — cursul e același"
                )}
              </li>
            </ul>
            {/* pct. 11: trecerea e singurul pas din ciorna care nu se poate desface - scris la vedere (indiciul butonului nu se vede pe telefon) */}
            {!primeste.faraSerie && <p className="fara-intoarcere">După trecere nu mai e cale de întoarcere: oferta rămâne în listă, cu numărul ei, și nu se mai șterge.</p>}
          </div>
        )}
        {primeste?.avertizareCurs && <Mesaj tip="avertizare">{primeste.avertizareCurs}</Mesaj>}
        {eroare !== null && <Mesaj tip="eroare">{textEroare(eroare)}</Mesaj>}

        <div className="actiuni actiuni-trecere">
          <button className="buton secundar" type="button" onClick={onInapoi} disabled={lucru}>
            Înapoi la ciornă
          </button>
          <button className="buton buton-ciorna" type="submit" disabled={lucru || !sePoate} title={sePoate ? "Ciorna devine ofertă „În lucru”, cu numărul următor pe seria ta — de aici nu se mai șterge" : undefined}>
            {lucru ? "Se trece…" : "Treci la ofertă →"}
          </button>
        </div>
      </form>
    </div>
  );
}

// Dupa trecere (BUG-35): pagina ramane in fila in care erai, dar urca la inceputul ei - mesajul „Ciorna a devenit
// oferta …” si mentiunea totalului stau in capul paginii si trebuie vazute (mentiunea se spune o singura data si
// nu se tine minte nicaieri). Urca o data, la aparitie; „Am văzut” scoate doar mentiunea totalului.
export function DupaTrecere({ total, onVazut }: { total: string | null; onVazut: () => void }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!total) return null;
  return (
    <Mesaj tip="avertizare">
      <span className="total-la-trecere">{total}</span>{" "}
      <button type="button" className="buton secundar mic" onClick={onVazut}>
        Am văzut
      </button>
    </Mesaj>
  );
}
