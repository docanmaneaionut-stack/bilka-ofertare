import type { ReactNode } from "react";
import { deschideDocument, esteInstalata } from "../lib/documente";

// Legatura spre un document sau un atasament (punctul 62.1): in browser, legatura obisnuita, ca inainte (fila noua; cu
// „peLoc”, adresa care se descarca singura); in aplicatia instalata, documentul se deschide peste pagina.
export function LegaturaDocument({ cale, nume, peLoc = false, className, title, children }: { cale: string; nume?: string; peLoc?: boolean; className?: string; title?: string; children: ReactNode }) {
  return (
    <a
      href={cale}
      {...(peLoc ? {} : { target: "_blank", rel: "noreferrer" })}
      className={className}
      title={title}
      onClick={(e) => {
        if (!esteInstalata()) return;
        e.preventDefault();
        deschideDocument(cale, nume);
      }}
    >
      {children}
    </a>
  );
}
