import express from "express";
import cors from "cors";
import { creeazaSesiune, sessionMiddleware } from "./modules/accounts/session.js";
import { incarcaUtilizator } from "./modules/accounts/middleware.js";
import { accountsRouter } from "./modules/accounts/routes.js";
import { contRouter } from "./modules/accounts/cont.js";
import { admRouter } from "./modules/adm/routes.js";
import { motRouter } from "./modules/mot/routes.js";
import { cursRouter } from "./modules/curs/routes.js";
import { clientiRouter } from "./modules/ofe/clienti.js";
import { oferteRouter } from "./modules/ofe/oferte.js";
import { comenziRouter } from "./modules/com/comenzi.js";
import { vanzariRouter } from "./modules/com/vanzari.js";
import { pretRapidRouter } from "./modules/ofe/pretRapid.js";
import { montatoriRouter } from "./modules/ofe/montatori.js";
import { creeazaGestionareaErorilor } from "./middleware/erori.js";
import { prisma } from "./db/prisma.js";
import { env } from "./env.js";
import { serveInterfata } from "./interfata.js";
import { citesteVersiunea, type Versiune } from "./versiune.js";

// S34 (docs/FISA-SERVER.md, cap. 4, oprirea 1): MODUL DE PRODUCTIE. Comutatorul e NODE_ENV=production (env.productie);
// fara el aplicatia se poarta exact ca pana acum - modul de lucru de la birou. Optiunile exista ca testele sa
// poata porni modul de productie fara sa schimbe mediul: in program, creeazaApp() se cheama fara ele.
export interface OptiuniApp {
  productie: boolean;
  // folderul interfetei construite (web/dist); folosit doar in productie
  webDist: string | null;
  versiune: Versiune;
  // intrebarea pusa bazei de /api/sanatate si cat se asteapta raspunsul
  intreabaBaza: () => Promise<unknown>;
  termenBazaMs: number;
}

const TERMEN_BAZA_MS = 3_000;

function cuTermen(lucru: Promise<unknown>, ms: number): Promise<unknown> {
  return new Promise((gata, pica) => {
    const t = setTimeout(() => pica(new Error("termen depasit")), ms);
    lucru.then(
      (v) => {
        clearTimeout(t);
        gata(v);
      },
      (e) => {
        clearTimeout(t);
        pica(e);
      },
    );
  });
}

export function creeazaApp(optiuni: Partial<OptiuniApp> = {}) {
  const o: OptiuniApp = {
    productie: env.productie,
    webDist: env.webDist,
    versiune: citesteVersiunea(),
    intreabaBaza: () => prisma.$queryRaw`SELECT 1`,
    termenBazaMs: TERMEN_BAZA_MS,
    ...optiuni,
  };
  const app = express();

  // in dezvoltare cererile vin prin proxy-ul Vite de pe aceeasi masina;
  // cu trust proxy pe loopback, req.ip e adresa reala a dispozitivului
  // (tableta din retea), nu 127.0.0.1 - conteaza pentru jurnalul de autentificari
  // S34 (P3): in productie serverul se increde in exact un proxy din fata (cel HTTPS) - de la el afla adresa
  // dispozitivului si faptul ca cererea a venit pe HTTPS
  app.set("trust proxy", o.productie ? 1 : "loopback");

  // S34 (P2): in productie serverul da si interfata - inaintea sesiunii, ca fisierele ei sa nu atinga baza
  if (o.productie && o.webDist) serveInterfata(app, o.webDist);

  // S34 (P4): in productie interfata si /api au aceeasi adresa, deci fara CORS
  if (!o.productie) app.use(cors({ origin: env.frontendOrigin, credentials: true }));

  // S34 (P6): pe langa status, versiunea softului (commitul scurt si data lui; „dezvoltare” la birou) si o
  // intrebare pusa bazei. Baza care nu raspunde = 503 cu status „eroare”. Nimic altceva nu iese pe aceasta adresa.
  // „Decizii la planul S34” pct. 19: adresa e legata INAINTEA sesiunii si a incarcarii utilizatorului - raspunde la
  // fel cu sau fara cookie, si cand baza (deci si depozitul sesiunilor) nu raspunde. In modul de lucru ramane dupa CORS.
  app.get("/api/sanatate", async (_req, res) => {
    try {
      await cuTermen(o.intreabaBaza(), o.termenBazaMs);
      res.json({ status: "ok", versiune: o.versiune });
    } catch (e) {
      console.error(`[${new Date().toISOString()}] SANATATE: baza de date nu răspunde (${e instanceof Error ? e.constructor.name : typeof e})`);
      res.status(503).json({ status: "eroare" });
    }
  });

  app.use(express.json());
  app.use(o.productie ? creeazaSesiune(true) : sessionMiddleware);
  app.use(incarcaUtilizator);

  app.use("/api/auth", accountsRouter);
  app.use("/api/cont", contRouter);
  app.use("/api/adm", admRouter);
  app.use("/api/mot", motRouter);
  app.use("/api/curs", cursRouter);
  app.use("/api/clienti", clientiRouter);
  app.use("/api/oferte", oferteRouter);
  app.use("/api/comenzi", comenziRouter);
  app.use("/api/vanzari", vanzariRouter);
  app.use("/api/pret-rapid", pretRapidRouter);
  app.use("/api/montatori", montatoriRouter);

  // S34 (P2; „Decizii la planul S34” pct. 2): in productie o adresa /api necunoscuta primeste 404 JSON; in modul
  // de lucru ramane pagina standard a serverului, cu 404
  if (o.productie) {
    app.use("/api", (_req, res) => {
      res.status(404).json({ eroare: "Nu exista" });
    });
  }

  app.use(creeazaGestionareaErorilor(o.productie));

  return app;
}
