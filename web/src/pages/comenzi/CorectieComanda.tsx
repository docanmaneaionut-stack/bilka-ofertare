import { useState, type FormEvent } from "react";
import { apiComenzi, type ComandaDetaliu } from "../../api";
import { Camp, eroareCamp, Mesaj, textEroare } from "../../components/ui";
import { Caseta, sumarCaseta } from "./Caseta";
import { corpCorectie, formularCorectie, istoricCorectii, textCorectat } from "./corectie";

// S30 (BUG-23, docs/CERERI-BUG-S25.md): comanda manuala se poate corecta dupa creare - rezumatul, totalul (lei si
// euro), localitatea si adresa lucrarii - de catre cei care introduc comenzi manuale, cat comanda nu e livrata si
// incasata integral. Ce s-a corectat poarta asterisc rosu; „Vezi istoric” arata valoarea initiala si fiecare
// schimbare, cu cine si cand. Numele si localitatea clientului tin de fisa clientului si nu se corecteaza de aici.

const dataOra = (iso: string) => new Date(iso).toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" });

export function CorectieComanda({ c, dupa }: { c: ComandaDetaliu; dupa: () => Promise<void> }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(() => formularCorectie(c));
  const [eroare, setEroare] = useState<unknown>(null);
  const [avertizare, setAvertizare] = useState<string | null>(null);
  const [ocupat, setOcupat] = useState(false);
  const istoric = istoricCorectii(c.istoric);
  if (!c.manuala || (!c.drepturi.corectie && istoric.length === 0 && !avertizare)) return null;
  const corp = corpCorectie(c, f);

  const trimite = async (e: FormEvent) => {
    e.preventDefault();
    if (!corp) return;
    setEroare(null);
    setOcupat(true);
    try {
      const r = await apiComenzi.corectie(c.id, corp);
      // pretul de vanzare din tabelul de vanzari nu se schimba odata cu totalul: ecranul o spune pe loc
      setAvertizare(r.avertizare);
      setEdit(false);
      await dupa();
    } catch (err) {
      setEroare(err);
    } finally {
      setOcupat(false);
    }
  };

  return (
    <Caseta id="date" titlu="Datele comenzii manuale" sumar={sumarCaseta(c, "date")} peToataLatimea className="corectie-comanda">
      {c.corectat.length > 0 && (
        <p className="mic">
          <span className="asterisc">*</span> corectat după creare: {textCorectat(c.corectat)}.
        </p>
      )}
      {istoric.length > 0 && (
        <details>
          <summary className="mic">Vezi istoric ({istoric.reduce((n, x) => n + x.schimbari.length, 0)})</summary>
          <ul className="lista-istoric mic">
            {istoric.map((x) => (
              <li key={x.camp}>
                <strong>{x.eticheta}</strong> — la început: {x.initial ?? "—"}
                <ul>
                  {x.schimbari.map((s, k) => (
                    <li key={k}>
                      → {s.dupa ?? "—"}
                      {s.mentiuni ? ` — ${s.mentiuni}` : ""}{" "}
                      <span className="text-secundar">
                        ({dataOra(s.la)}, {s.de})
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      )}
      {avertizare && <Mesaj tip="avertizare">{avertizare}</Mesaj>}
      {c.drepturi.corectie && !edit && (
        <p>
          <button
            className="buton secundar mic"
            type="button"
            onClick={() => {
              setF(formularCorectie(c));
              setEroare(null);
              setEdit(true);
            }}
          >
            Corectează comanda
          </button>
          <span className="explicatie-buton"> rezumatul, totalul, localitatea și adresa lucrării — cu istoric. Numele și localitatea clientului se schimbă din fișa clientului.</span>
        </p>
      )}
      {!c.drepturi.corectie && c.inchisa && <p className="mic text-secundar">Comanda e livrată și încasată integral — nu se mai corectează.</p>}
      {edit && (
        <form className="formular-mic formular-corectie" onSubmit={(e) => void trimite(e)}>
          <Camp eticheta="Rezumatul comenzii" obligatoriu eroare={eroareCamp(eroare, "rezumat")}>
            <textarea value={f.rezumat} onChange={(e) => setF({ ...f, rezumat: e.target.value })} rows={2} style={{ minWidth: 280 }} required />
          </Camp>
          <Camp eticheta={`Total cu TVA, lei (încasat ${c.incasare.incasatLei.replace(".", ",")})`} obligatoriu eroare={eroareCamp(eroare, "totalLei")}>
            <input value={f.totalLei} onChange={(e) => setF({ ...f, totalLei: e.target.value })} inputMode="decimal" style={{ minWidth: 120 }} required />
          </Camp>
          <Camp eticheta="Total cu TVA, euro" eroare={eroareCamp(eroare, "totalCuTvaEur")}>
            <input value={f.totalCuTvaEur} onChange={(e) => setF({ ...f, totalCuTvaEur: e.target.value })} inputMode="decimal" style={{ minWidth: 110 }} />
          </Camp>
          <Camp eticheta="Localitatea lucrării" eroare={eroareCamp(eroare, "localitateLucrarii")}>
            <input value={f.localitateLucrarii} onChange={(e) => setF({ ...f, localitateLucrarii: e.target.value })} />
          </Camp>
          <Camp eticheta="Adresa lucrării" eroare={eroareCamp(eroare, "adresaLucrarii")}>
            <input value={f.adresaLucrarii} onChange={(e) => setF({ ...f, adresaLucrarii: e.target.value })} style={{ minWidth: 220 }} />
          </Camp>
          <Camp eticheta="De ce (rămâne în istoric)">
            <input value={f.mentiuni} onChange={(e) => setF({ ...f, mentiuni: e.target.value })} placeholder="ex. greșeală de scriere" style={{ minWidth: 220 }} />
          </Camp>
          <div className="actiuni">
            <button className="buton mic" disabled={ocupat || !corp}>
              {ocupat ? "Se salvează…" : "Salvează corectarea"}
            </button>
            {!corp && <span className="explicatie-buton">nimic schimbat</span>}
            <button
              type="button"
              className="buton secundar mic"
              onClick={() => {
                setEdit(false);
                setEroare(null);
              }}
            >
              Renunță
            </button>
          </div>
          {eroare !== null && (
            <div style={{ flexBasis: "100%" }}>
              <Mesaj tip="eroare">{textEroare(eroare)}</Mesaj>
            </div>
          )}
        </form>
      )}
    </Caseta>
  );
}
