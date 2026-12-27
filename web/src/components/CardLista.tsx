import type { ReactNode } from "react";

// S37, M23 (docs/MODIFICARI-S37.md): cardul din Oferte, Comenzi si Vânzări, pe telefon - aceeasi asezare in toate trei:
//   numarul · data ........ statusul
//   clientul .............. totalul in lei
//   localitatea · telefonul  totalul in euro
//   rezumatul, cel mult doua randuri
//   restul, fiecare valoare cu numele langa ea; jos, butoanele.
// Ce e gol nu apare. Cardul sta intr-o singura celula de tabel, ca randul (si ce s-a scris in el) sa ramana acelasi
// cand telefonul e intors pe lat si lista redevine tabel.

const gol = (v: ReactNode) => v === null || v === undefined || v === false || v === "" || v === "—";

export type ParteCard = {
  bifa?: ReactNode;
  numar: ReactNode;
  data: string;
  marcaje?: ReactNode;
  status?: ReactNode;
  legatura?: ReactNode;
  client?: ReactNode;
  marcajeClient?: ReactNode;
  totalLei?: ReactNode;
  totalEur?: ReactNode;
  loc?: ReactNode;
  rezumat?: ReactNode;
  children?: ReactNode;
  butoane?: ReactNode;
};

export function CardLista({ bifa, numar, data, marcaje, status, legatura, client, marcajeClient, totalLei, totalEur, loc, rezumat, children, butoane }: ParteCard) {
  return (
    <div className="card-lista">
      <div className="card-rand card-cap">
        {bifa}
        <div className="card-stanga">
          <strong className="card-numar">{numar}</strong> <span className="card-data">· {data}</span> {marcaje}
        </div>
        {!gol(status) && <div className="card-dreapta">{status}</div>}
      </div>
      {!gol(legatura) && <div className="card-legatura">{legatura}</div>}
      {(!gol(client) || !gol(totalLei)) && (
        <div className="card-rand card-principal">
          <div className="card-stanga">
            <strong className="card-client">{client}</strong> {marcajeClient}
          </div>
          {!gol(totalLei) && <strong className="card-dreapta card-total">{totalLei}</strong>}
        </div>
      )}
      {(!gol(loc) || !gol(totalEur)) && (
        <div className="card-rand card-secundar">
          <div className="card-stanga">{loc}</div>
          {!gol(totalEur) && <div className="card-dreapta">{totalEur}</div>}
        </div>
      )}
      {!gol(rezumat) && <div className="card-rezumat">{rezumat}</div>}
      {children}
      {!gol(butoane) && (
        <div className="card-butoane" onClick={(e) => e.stopPropagation()}>
          {butoane}
        </div>
      )}
    </div>
  );
}

// o valoare cu numele ei: „Montator: Ion Popa”; goala, nu apare
export function Valoare({ nume, children }: { nume: string; children: ReactNode }) {
  if (gol(children)) return null;
  return (
    <div className="card-valoare">
      <span className="card-nume">{nume}</span> {children}
    </div>
  );
}

// sumele, doua cate doua, cu numele deasupra
export function SumeCard({ sume }: { sume: { nume: string; suma: ReactNode }[] }) {
  const pline = sume.filter((s) => !gol(s.suma));
  if (pline.length === 0) return null;
  return (
    <dl className="card-sume">
      {pline.map((s) => (
        <div key={s.nume}>
          <dt className="card-nume">{s.nume}</dt>
          <dd>{s.suma}</dd>
        </div>
      ))}
    </dl>
  );
}
