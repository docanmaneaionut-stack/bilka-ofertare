import { useEffect, useState } from "react";
import { apiServer, type StareServer } from "../api";
import { Ajutor, Mesaj, textEroare } from "../components/ui";
import { NUME_LOC, TEXT_COPIE_VECHE, TEXT_FARA_COPII, copieEsuataText, copieReusitaText, durataText, marimeText, momentText, versiuneText } from "./serverText";

// Zona tehnică — „Server și copii” (docs/FISA-SERVER.md, cap. 4, M3), doar pentru Admin general: versiunea softului,
// ora serverului, de când merge, spațiul liber pe disc și ultima copie din fiecare dintre cele trei locuri. Pagina
// doar arată ce citește serverul din fișierele de stare lăsate de scripturi; de aici nu se pornește nicio copie.

function Rand({ eticheta, children }: { eticheta: string; children: React.ReactNode }) {
  return (
    <div className="server-rand">
      <dt>{eticheta}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// ce se vede, din starea primită de la server („acum” e ora serverului din răspuns)
export function StareaServerului({ stare }: { stare: StareServer }) {
  const acum = new Date(stare.oraServer);
  return (
    <>
      <section className="panou" aria-label="Server">
        <h2>Server</h2>
        <dl className="server-randuri">
          <Rand eticheta="Versiunea softului">{versiuneText(stare.versiune)}</Rand>
          <Rand eticheta="Ora serverului">
            {momentText(stare.oraServer)} <span className="text-secundar mic">· fusul mașinii: {stare.fus}</span>
          </Rand>
          <Rand eticheta="Merge de">
            {durataText(acum.getTime() - new Date(stare.pornitLa).getTime())} <span className="text-secundar mic">· din {momentText(stare.pornitLa)}</span>
          </Rand>
          <Rand eticheta="Spațiu liber pe disc">{stare.spatiu ? `${marimeText(stare.spatiu.liberOcteti)} din ${marimeText(stare.spatiu.totalOcteti)}` : "necunoscut"}</Rand>
        </dl>
      </section>
      <section className="panou" aria-label="Copii">
        <h2>Copii</h2>
        {stare.copii ? (
          <dl className="server-randuri">
            {stare.copii.locuri.map((loc) => {
              const esuata = copieEsuataText(loc, acum);
              return (
                <Rand key={loc.loc} eticheta={NUME_LOC[loc.loc]}>
                  <span className={loc.ultimaReusita ? undefined : "text-secundar"}>{copieReusitaText(loc, acum)}</span>
                  {loc.veche && <span className="semn-copie-veche">{TEXT_COPIE_VECHE}</span>}
                  {esuata && <span className="copie-esuata">{esuata}</span>}
                </Rand>
              );
            })}
          </dl>
        ) : (
          <p className="text-secundar">{TEXT_FARA_COPII}</p>
        )}
      </section>
    </>
  );
}

export function ServerSiCopii() {
  const [stare, setStare] = useState<StareServer | null>(null);
  const [eroare, setEroare] = useState<string | null>(null);

  async function incarca() {
    try {
      setStare(await apiServer.stare());
      setEroare(null);
    } catch (e) {
      setEroare(textEroare(e));
    }
  }

  // la deschidere: aceeași citire, cu starea pusă abia când vine răspunsul (și doar dacă pagina mai e deschisă)
  useEffect(() => {
    let deschisa = true;
    apiServer.stare().then(
      (s) => {
        if (deschisa) setStare(s);
      },
      (e: unknown) => {
        if (deschisa) setEroare(textEroare(e));
      },
    );
    return () => {
      deschisa = false;
    };
  }, []);

  return (
    <>
      <div className="antet-pagina">
        <h1>Server și copii</h1>
        <div className="actiuni">
          <button className="buton secundar" onClick={() => void incarca()}>
            Reîncarcă
          </button>
        </div>
      </div>
      {eroare && <Mesaj tip="eroare">{eroare}</Mesaj>}
      {stare && <StareaServerului stare={stare} />}
      <Ajutor>
        <ul>
          <li>Pagina doar arată starea: copiile le fac scripturile serverului, în fiecare noapte și înaintea fiecărei actualizări. De aici nu se pornește și nu se șterge nimic.</li>
          <li>Semnul roșu apare când ultima copie reușită dintr-un loc e mai veche de 36 de ore. O copie eșuată se arată doar dacă e mai nouă decât ultima reușită; copiile bune mai vechi rămân.</li>
          <li>Spațiul liber e al discului pe care stă folderul cu fișierele softului (documente, formulare, șabloane).</li>
        </ul>
      </Ajutor>
    </>
  );
}
