import { createContext, useContext, type ReactNode } from "react";
import type { ComandaDetaliu } from "../../api";
import { dataRo } from "../../api";
import { lei } from "../../lib/numere";
import { usePeTelefon } from "../../lib/peTelefon";

// S37, M24 (docs/MODIFICARI-S37.md): casetele comenzii deschise. Pe telefon se strang si se desfac cu o atingere pe
// titlu, iar in dreapta titlului scrie pe scurt ce e inauntru; pe calculator raman desfacute, ca inainte. O caseta
// stransa e doar ascunsa: ce s-a scris in ea ramane.

export type IdCaseta = "date" | "incasari" | "livrare" | "documente" | "statusuri" | "observatii" | "retururi" | "aviz";
export type Casete = Partial<Record<IdCaseta, boolean>>;

export const CaseteStranse = createContext<{ desfacute: Casete; comuta: (id: IdCaseta) => void } | null>(null);

export function Caseta({ id, titlu, sumar, peToataLatimea = false, className = "", children }: { id: IdCaseta; titlu: string; sumar?: string; peToataLatimea?: boolean; className?: string; children: ReactNode }) {
  const telefon = usePeTelefon();
  const casete = useContext(CaseteStranse);
  const seStrange = telefon && casete !== null;
  const desfacuta = !seStrange || Boolean(casete.desfacute[id]);
  return (
    <section className={`caseta ${className}`.trim()} data-caseta={id} style={peToataLatimea ? { gridColumn: "1 / -1" } : undefined}>
      {seStrange ? (
        <h4 className="cap-caseta">
          <button type="button" aria-expanded={desfacuta} onClick={() => casete.comuta(id)}>
            <span className="cap-titlu">{titlu}</span>
            <span className="cap-sumar">{sumar}</span>
            <span aria-hidden="true">{desfacuta ? "▴" : "▾"}</span>
          </button>
        </h4>
      ) : (
        <h4>{titlu}</h4>
      )}
      <div hidden={!desfacuta}>{children}</div>
    </section>
  );
}

// Un rand din caseta: numele, valoarea si actiunea lui. Pe telefon, actiunea sta in dreapta, aliniata (M24, pct. 3);
// pe calculator, ca inainte: langa valoare sau, cu „dedesubt”, sub ea.
export function RandCaseta({ nume, actiune, dedesubt = false, children }: { nume: string; actiune?: ReactNode; dedesubt?: boolean; children: ReactNode }) {
  const telefon = usePeTelefon();
  if (telefon)
    return (
      <div className="rand-caseta">
        <div className="rand-caseta-text">
          <strong>{nume}</strong>
          <div>{children}</div>
        </div>
        {actiune && <div className="rand-caseta-actiune">{actiune}</div>}
      </div>
    );
  return (
    <>
      <p>
        <strong>{nume}:</strong> {children}
        {!dedesubt && actiune}
      </p>
      {dedesubt && actiune}
    </>
  );
}

// M24, pct. 2: la deschidere e desfacuta caseta unde mai e ceva de facut
export function casetaDeLucru(c: Pick<ComandaDetaliu, "incasare" | "statusLogistic">): Casete {
  if (Number(c.incasare.restLei) > 0 || c.incasare.propuse > 0) return { incasari: true };
  if (c.statusLogistic !== "LIVRAT") return { livrare: true };
  return {};
}

const cate = (n: number, una: string, mai: string, niciuna: string) => (n === 0 ? niciuna : n === 1 ? `1 ${una}` : `${n} ${mai}`);

export function textFormulare(f: ComandaDetaliu["formulareBilka"]): string {
  if (f.generate === 0) return "negenerat încă";
  const unul = f.generate === 1;
  const trimise = f.transmise === 0 ? (unul ? "netrimis" : "netrimise") : `${f.transmise} trimis${f.transmise === 1 ? "" : "e"}${f.ultimaTrimitere ? ` ${dataRo(f.ultimaTrimitere)}` : ""}`;
  return `${f.generate} formular${unul ? "" : "e"}, ${trimise}`;
}

// ce scrie pe titlu, in dreapta (M24, pct. 1)
export function sumarCaseta(c: ComandaDetaliu, id: IdCaseta): string {
  switch (id) {
    case "date":
      return c.corectat.length > 0 ? "corectate" : "";
    case "incasari":
      return Number(c.incasare.restLei) > 0 ? `rest ${lei(c.incasare.restLei)}` : c.incasare.propuse > 0 ? "avans de confirmat" : c.incasare.eticheta;
    case "livrare":
      if (c.statusLogistic === "LIVRAT") return `livrat ${dataRo(c.livratLa)}`;
      if (c.livrare.data) return dataRo(c.livrare.data);
      return c.livrare.indicatii ? "programată" : "de programat";
    case "documente":
      return c.formulareBilka.generate > 0 ? textFormulare(c.formulareBilka) : cate(c.documente.length, "document", "documente", "niciunul");
    case "statusuri":
      return c.statusLogisticEticheta;
    case "observatii":
      return cate(c.observatii.length, "observație", "observații", "niciuna");
    case "retururi":
      return cate(c.retururi.filter((r) => r.stare === "ACTIV").length, "retur", "retururi", "niciunul");
    case "aviz":
      return cate(c.avize.length, "aviz", "avize", "niciunul");
  }
}
