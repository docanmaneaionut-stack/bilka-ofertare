import { useState, type KeyboardEvent } from "react";
import { apiOferte, type OfertaDetaliu } from "../../api";
import { BtnSterge } from "../../components/BtnSterge";
import { Camp, Mesaj, textEroare } from "../../components/ui";
import { butonLocatie, etichetaSursa, mesajGeolocatie, preaAproximativa, textLocatie, textPozitie } from "./locatie";

// S30 (MODIFICAREA M13, docs/MODIFICARI-S30.md v1.5; FISA-NOTITE-SCHITA §3): „Locația lucrării”, in caseta
// „Lucrarea” din fila Date generale. Trei feluri de a o pune, cu acelasi rezultat: link de harta lipit,
// coordonate scrise, „Ia locația de aici” (pozitia aparatului, aratata cu precizia ei si abia apoi salvata;
// peste pragul serverului nu se salveaza). Se salveaza pe loc, cu butonul ei - nu asteapta „Salvează” al paginii.
// Dupa „Comandat” locatia e a comenzii: aici doar se arata, iar corectarea se face din comanda.

type Mediu = { sigur: boolean; geolocatie?: Geolocation };
const mediulBrowserului = (): Mediu => ({ sigur: typeof window !== "undefined" && window.isSecureContext === true, geolocatie: typeof navigator !== "undefined" ? navigator.geolocation : undefined });
const dataOra = (iso: string) => new Date(iso).toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" });

export function LocatieLucrare({ oferta, onOferta, mentiuni = "", mediu }: { oferta: OfertaDetaliu; onOferta: (o: OfertaDetaliu) => void; mentiuni?: string; mediu?: Mediu }) {
  const m = mediu ?? mediulBrowserului();
  const [text, setText] = useState("");
  const [schimba, setSchimba] = useState(false);
  const [pozitie, setPozitie] = useState<{ lat: number; lng: number; precizieM: number } | null>(null);
  const [cauta, setCauta] = useState(false);
  const [ocupat, setOcupat] = useState(false);
  const [eroare, setEroare] = useState<string | null>(null);
  const [avertizare, setAvertizare] = useState<string | null>(null);

  const l = oferta.locatie ?? null;
  const dinComanda = oferta.locatieDinComanda === true;
  const poate = oferta.poateModifica && !dinComanda;
  const buton = butonLocatie({ sigur: m.sigur, areGeolocatie: Boolean(m.geolocatie) });
  // pragul vine de la server (un singur loc); fara el, ecranul nu judeca: serverul refuza la salvare
  const prag = oferta.pragLocatieM;
  const slaba = pozitie && prag !== undefined ? preaAproximativa(pozitie.precizieM, prag) : null;

  async function trimite(corp: Parameters<typeof apiOferte.locatie>[1]) {
    setEroare(null);
    setAvertizare(null);
    setOcupat(true);
    try {
      const r = await apiOferte.locatie(oferta.id, { ...corp, mentiuni: mentiuni.trim() || null });
      setAvertizare(r.avertizare);
      setText("");
      setPozitie(null);
      setSchimba(false);
      onOferta(r.oferta);
    } catch (e) {
      setEroare(textEroare(e));
    } finally {
      setOcupat(false);
    }
  }

  function iaLocatia() {
    if (!m.geolocatie) return;
    setEroare(null);
    setAvertizare(null);
    setPozitie(null);
    setCauta(true);
    m.geolocatie.getCurrentPosition(
      (p) => {
        setCauta(false);
        setPozitie({ lat: p.coords.latitude, lng: p.coords.longitude, precizieM: p.coords.accuracy });
      },
      (e) => {
        setCauta(false);
        setEroare(mesajGeolocatie(e.code));
      },
      // pozitia din GPS, citita acum (nu una tinuta minte); prima citire poate dura pana la un minut
      { enableHighAccuracy: true, timeout: 60_000, maximumAge: 0 },
    );
  }

  const camp = poate && (!l || schimba);
  return (
    <div className="locatie-lucrare" id="locatie-lucrare">
      <div className="locatie-titlu">Locația lucrării</div>
      {l ? (
        <div className="locatie-salvata">
          <strong className="locatie-text">{textLocatie(l)}</strong>
          <span className="mic text-secundar">
            {[etichetaSursa(l), l.de, l.la ? dataOra(l.la) : null].filter(Boolean).join(" · ")}
          </span>
          <span className="actiuni locatie-actiuni">
            <a className="buton secundar mic" href={l.url} target="_blank" rel="noreferrer">
              Deschide pe hartă
            </a>
            {poate && !schimba && (
              <button className="buton secundar mic" type="button" onClick={() => setSchimba(true)}>
                Schimbă
              </button>
            )}
            {poate && <BtnSterge eticheta="Șterge locația lucrării" disabled={ocupat} onClick={() => void trimite({ sterge: true })} />}
          </span>
        </div>
      ) : (
        !camp && <p className="mic text-secundar">{dinComanda ? "Comanda nu are locație." : "Fără locație."}</p>
      )}
      {dinComanda && <p className="mic text-secundar">Oferta e comandată: locația e a comenzii și se corectează din comandă (tabelul de comenzi → rândul comenzii → „Livrare și facturare”).</p>}

      {camp && (
        <>
          {/* nu e un <form>: caseta sta in formularul filei; Enter in camp salveaza locatia, nu toata pagina */}
          <div className="locatie-formular">
            <Camp eticheta="Link de hartă sau coordonate">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (text.trim() && !ocupat) void trimite({ text: text.trim() });
                }}
                placeholder="https://maps.app.goo.gl/…  sau  45.69612, 27.18446"
                autoComplete="off"
              />
            </Camp>
            <div className="actiuni">
              <button className="buton mic" type="button" disabled={ocupat || !text.trim()} onClick={() => void trimite({ text: text.trim() })}>
                Salvează locația
              </button>
              <button className="buton secundar mic" type="button" disabled={!buton.activ || cauta || ocupat} onClick={iaLocatia}>
                {cauta ? "Se caută poziția…" : "Ia locația de aici"}
              </button>
              {l && schimba && (
                <button className="buton secundar mic" type="button" onClick={() => setSchimba(false)}>
                  Renunță
                </button>
              )}
            </div>
          </div>
          {buton.explicatie && <p className="mic text-secundar">{buton.explicatie}</p>}
          {pozitie && (
            <div className="locatie-pozitie">
              {slaba ? (
                <Mesaj tip="avertizare">{slaba}</Mesaj>
              ) : (
                <>
                  <strong>{textPozitie(pozitie)}</strong>
                  <span className="actiuni">
                    <button className="buton mic" type="button" disabled={ocupat} onClick={() => void trimite({ gps: pozitie })}>
                      Salvează poziția
                    </button>
                    <button className="buton secundar mic" type="button" onClick={() => setPozitie(null)}>
                      Renunță
                    </button>
                  </span>
                </>
              )}
            </div>
          )}
          <p className="mic text-secundar">Link primit sau copiat (Google Maps, Waze, WhatsApp), coordonatele citite de pe telefon sau poziția aparatului. Nu apare pe documentele pentru client; la „Comandat” trece pe comandă și pe fișa șoferului.</p>
        </>
      )}
      {eroare && <Mesaj tip="eroare">{eroare}</Mesaj>}
      {avertizare && <Mesaj tip="avertizare">{avertizare}</Mesaj>}
    </div>
  );
}
