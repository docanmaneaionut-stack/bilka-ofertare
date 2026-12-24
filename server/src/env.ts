import "dotenv/config";
import path from "node:path";
import { mesajPornireRefuzata, problemeSetariProductie } from "./setariProductie.js";

// S34 (FISA-SERVER P1): comutatorul modului de productie e NODE_ENV=production. Fara el (la birou, in teste)
// softul se poarta exact ca pana acum.
const productie = process.env.NODE_ENV === "production";

// S34 (FISA-SERVER P5): in productie, cu setari gresite, programul nu porneste - spune ce setare e gresita si ce
// se asteapta, apoi se opreste (fara secretul sau adresa bazei in mesaj)
if (productie) {
  const probleme = problemeSetariProductie(process.env);
  if (probleme.length > 0) {
    console.error(mesajPornireRefuzata(probleme));
    process.exit(1);
  }
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Lipseste variabila de mediu ${name} (vezi .env.example)`);
  }
  return value;
}

export const env = {
  productie,
  // S34 (FISA-SERVER P2): folderul interfetei construite (web/dist), servit de server doar in productie
  webDist: process.env.WEB_DIST?.trim() ? path.resolve(process.env.WEB_DIST.trim()) : null,
  // S34 (FISA-SERVER M3): folderul cu fisierele de stare ale copiilor, lasate de scripturile serverului si citite de
  // pagina „Server si copii”; fara el (calculatorul din birou), pagina spune ca nu sunt pornite copii automate
  stareDir: process.env.STARE_DIR?.trim() ? path.resolve(process.env.STARE_DIR.trim()) : (null as string | null),
  databaseUrl: required("DATABASE_URL"),
  sessionSecret: required("SESSION_SECRET"),
  port: Number(process.env.PORT ?? 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:5173",
  // folderul de date al serverului (fisierele brute ale importurilor); nu e in git
  dateDir: process.env.DATE_DIR ?? path.resolve(process.cwd(), "data"),
  // contul de rezerva al Admin general (fisa CONTURI §8.1): apare marcat in
  // lista si nu se modifica din ecran
  adminRezervaEmail: process.env.ADMIN_REZERVA_EMAIL?.trim().toLowerCase() ?? null,
  // setari generale ale ofertarii (FISA-OFERTARE 11.2, 11.8): cota TVA aplicata la
  // totaluri si adaosul tinta implicit propus (decis 23.10.2026: 20 %)
  tvaPct: Number(process.env.TVA_PCT ?? 21),
  adaosTintaImplicitPct: process.env.ADAOS_TINTA_IMPLICIT_PCT ?? "20",
};
