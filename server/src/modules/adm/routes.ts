import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Router } from "express";
import { cereRol } from "../accounts/middleware.js";
import { firmeRouter } from "../accounts/firme.js";
import { utilizatoriRouter } from "../accounts/utilizatori.js";
import { catRouter } from "../cat/index.js";
import { lpRouter } from "../lp/routes.js";
import { impRouter } from "../imp/routes.js";
import { env } from "../../env.js";
import { prisma } from "../../db/prisma.js";
import { citesteVersiunea } from "../../versiune.js";
import { scrieExport } from "./exportDate.js";
import { stareaServerului } from "./stareServer.js";

export const admRouter = Router();

// Zona tehnica: Admin general integral; Administratorul doar firma lui si
// utilizatorii lui (verificat rută cu rută in modulele respective)
admRouter.get("/", cereRol("ADMIN_GENERAL", "ADMINISTRATOR"), (_req, res) => {
  res.json({ status: "ok", mesaj: "Zona tehnica" });
});

admRouter.use("/cat", catRouter);
admRouter.use("/lp", lpRouter);
admRouter.use("/imp", impRouter);
admRouter.use("/con/firme", firmeRouter);
admRouter.use("/con/utilizatori", utilizatoriRouter);

// S34 (FISA-SERVER M3): pagina „Server si copii” - doar Admin general. Softul doar citeste fisierele de stare
// lasate de scripturile serverului (STARE_DIR); nu tine chei si nu porneste copii.
const PORNIT_LA = new Date(Date.now() - Math.round(process.uptime() * 1000));
admRouter.get("/server", cereRol("ADMIN_GENERAL"), async (_req, res) => {
  res.json(await stareaServerului({ stareDir: env.stareDir, dateDir: env.dateDir, pornitLa: PORNIT_LA, versiune: citesteVersiunea() }));
});

// export "descarca tot" (fisa CONTURI §8.4): Admin general - tot; Administratorul
// (S17a) - exportul de firma: doar datele firmei lui, fara parole
// S34 (FISA-SERVER P8): numele fisierului de export poarta ziua din Romania, oricare ar fi fusul masinii
export function numeFisierExport(acum: Date, deFirma: boolean): string {
  const zi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(acum);
  return deFirma ? `export-firma-${zi}.zip` : `export-${zi}.zip`;
}

admRouter.get("/export", cereRol("ADMIN_GENERAL", "ADMINISTRATOR"), async (req, res) => {
  const deFirma = req.utilizator!.rol === "ADMINISTRATOR";
  if (deFirma && !req.utilizator!.firmaId) {
    res.status(400).json({ eroare: "Contul nu are firmă; exportul de firmă nu are ce să cuprindă" });
    return;
  }
  const numeZip = numeFisierExport(new Date(), deFirma);
  // ZIP-ul se scrie in folderul temporar al sistemului, NU in folderul de date:
  // exportul arhiveaza tot folderul de date si s-ar citi pe sine la nesfarsit
  const folderTemp = await mkdtemp(path.join(os.tmpdir(), "ofertare-export-"));
  const caleZip = path.join(folderTemp, numeZip);
  try {
    const { numaratori, fisiere } = await scrieExport(caleZip, deFirma ? { firmaId: req.utilizator!.firmaId! } : {});
    await prisma.jurnalIntrare.create({
      data: {
        utilizatorId: req.utilizator!.id,
        numeUtilizatorLaMoment: req.utilizator!.nume,
        entitate: "Export",
        entitateId: numeZip,
        actiune: deFirma ? "export_firma" : "export_descarca_tot",
        valoareDupa: `${Object.values(numaratori).reduce((s, n) => s + n, 0)} rânduri, ${fisiere} fișiere`,
      },
    });
    await new Promise<void>((resolve, reject) => res.download(caleZip, numeZip, (e) => (e ? reject(e) : resolve())));
  } finally {
    await rm(folderTemp, { recursive: true, force: true });
  }
});
