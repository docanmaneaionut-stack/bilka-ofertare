import { useId } from "react";
import { Link } from "react-router-dom";
import type { FataDeVarianta, ParteVarianta, RandFataDe } from "../../api";
import { lei, nr } from "../../lib/numere";
import { bani, cuSemn, MINUS } from "./fataDeText";

// S33, oprirea 2 (MODIFICAREA M21 (b); docs/MODIFICARI-S33.md, simularea S33 - pagina 2): „Față de varianta N”.
// Comparatia vine de pe server odata cu oferta (ofe/fataDeVarianta.ts): randurile listei de la (a) ale celor doua
// variante, imperecheate dupa loc, cu ce s-a schimbat scos in evidenta si cu diferenta in lei. Aici doar se arata:
// nimic nu se calculeaza si nu se schimba in niciuna dintre variante.

// procentul, rotunjit la intreg pe server (ca la M21 c): „+14 %”, „−11 %”, „sub 1 %”
function textProcent(f: FataDeVarianta): string | null {
  if (f.procent === null || bani(f.diferentaLei) === 0) return null;
  if (f.procent === 0) return "sub 1 %";
  return `${f.procent > 0 ? "+" : MINUS}${Math.abs(f.procent)} %`;
}

function Parte({ p, inLoc }: { p: ParteVarianta; inLoc?: string | null }) {
  const peCe = p.peCe.filter((x) => x.text !== "—");
  return (
    <>
      <span className="fd-text">
        {inLoc ? (
          <span className="text-secundar">{inLoc}</span>
        ) : (
          <>
            {peCe.map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                {x.schimbat ? <mark>{x.text}</mark> : x.text}
              </span>
            ))}
            <span className="fd-cat">
              {peCe.length > 0 && " · "}
              {p.cat.schimbat ? <mark>{p.cat.text}</mark> : p.cat.text}
            </span>
          </>
        )}
      </span>
      <span className="fd-lei">{nr(p.lei)}</span>
    </>
  );
}

type Props = {
  fataDe: FataDeVarianta;
  // „Du-mă acolo”, pe randul care opreste oferta
  onOprire: (r: RandFataDe) => void;
  id?: string;
};

export function CasetaFataDe({ fataDe: f, onOprire, id }: Props) {
  const titlu = useId();
  const procent = textProcent(f);
  const la = bani(f.diferentaLei) === 0;
  return (
    <section className="panou fata-de-varianta" id={id} aria-labelledby={titlu}>
      <div className="compunere-cap fd-cap">
        <h2 id={titlu}>Față de varianta {f.baza.versiune}</h2>
        <span className="mic text-secundar fd-cu-ce">{f.mentiune ?? "varianta din care a fost făcută aceasta"}</span>
        <Link className="buton secundar mic" to={`/oferte/${f.baza.id}`}>
          Deschide varianta {f.baza.versiune}
        </Link>
      </div>
      <div className="fd-linie fd-antet" aria-hidden="true">
        <span>Rubrica</span>
        <span>Varianta {f.baza.versiune}</span>
        <span>Varianta {f.versiune} — aceasta</span>
        <span className="la-dreapta">Diferența (lei)</span>
      </div>
      <ul className="fd-randuri">
        {f.randuri.map((r) => {
          const dif = bani(r.diferentaLei);
          // sub randul variantei acesteia: ce fel de schimbare e (la „neschimbat” vorbeste randul insusi)
          const subRand = r.oprire ? null : r.stare === "neschimbat" || r.stare === "scos" ? null : (r.nota ?? r.eticheta);
          return (
            <li key={r.loc} className={`fd-rand ${r.stare}${r.oprire ? " rosu" : ""}`}>
              <div className="fd-linie">
                <span className="fd-nume">{r.nume}</span>
                <span className="fd-var fd-baza">
                  <span className="fd-v">v{f.baza.versiune}</span>
                  {r.baza ? <Parte p={r.baza} /> : <span className="fd-text text-secundar">—</span>}
                </span>
                <span className="fd-var fd-aceasta">
                  <span className="fd-v">v{f.versiune}</span>
                  {r.aceasta ? <Parte p={r.aceasta} inLoc={r.stare === "neschimbat" ? r.eticheta : null} /> : <span className="fd-text text-secundar">{r.eticheta ?? "scos"}</span>}
                  {subRand && <span className="fd-sub">{subRand}</span>}
                </span>
                <span className={`fd-diferenta${dif > 0 ? " plus" : dif < 0 ? " minus" : ""}`}>{dif === 0 ? "—" : cuSemn(r.diferentaLei)}</span>
              </div>
              {r.oprire && (
                <p className="cr-semn cr-oprire">
                  <span className="eticheta stare-salvare eroare">● {r.oprire.nume} — oprește oferta</span> <span className="cr-oprire-text">{r.oprire.text}</span>{" "}
                  <button type="button" className="legatura" onClick={() => onOprire(r)}>
                    Du-mă acolo →
                  </button>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="fd-linie fd-total">
        <strong className="fd-nume">Total cu TVA</strong>
        <strong className="fd-var fd-baza">
          <span className="fd-v">v{f.baza.versiune}</span>
          <span className="fd-lei">{lei(f.totalBazaLei)}</span>
        </strong>
        <strong className="fd-var fd-aceasta">
          <span className="fd-v">v{f.versiune}</span>
          <span className="fd-lei">{lei(f.totalLei)}</span>
        </strong>
        <strong className={`fd-diferenta${la ? "" : bani(f.diferentaLei) > 0 ? " plus" : " minus"}`}>
          {la ? "același total" : `${cuSemn(f.diferentaLei)} lei`}
          {procent && <span className="fd-procent">{procent}</span>}
        </strong>
      </div>
      {f.atentionari.map((a) => (
        <p key={a} className="fd-atentionare">
          ⚠ {a}
        </p>
      ))}
      <p className="mic text-secundar compunere-nota fd-nota">{f.subsol ? `${f.subsol} ` : ""}Doar compară: nu schimbă nimic în niciuna dintre variante.</p>
    </section>
  );
}
