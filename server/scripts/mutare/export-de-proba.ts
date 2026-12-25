// Mutarea datelor (planul S36, punctul 3 — repetiția) — EXPORTUL DE PROBĂ: același „Descarcă tot” al softului
// (scrieExport, neschimbat), pornit din linia de comandă pe o bază care ține DOAR date de probă. E exportul cu care
// se repetă mutarea pe server, înainte de ziua ei (FISA-SERVER, cap. 10, pct. 49.3: exportul repetiției vine de la
// birou).
//
// Lasă ACELAȘI RÂND DE JURNAL ca butonul din ecran (adm/routes.ts: entitatea „Export”, scris după ce exportul și-a
// citit datele), ca repetiția să treacă prin aceeași regulă ca mutarea: dovada lasă deoparte rândurile de jurnal ale
// exporturilor scrise la sau după clipa exportului (FISA-SERVER, cap. 10, pct. 53.1). Rândul nu poartă niciun cont:
// exportul e pornit din linia de comandă.
//
// Refuză dacă în bază e vreo firmă fără semnul „(firmă de probă)”: datele reale se exportă doar din ecran, de
// Ionuț, cu contul lui.
//
// Refuză și un fișier de ieșire așezat în folderul de date: exportul arhivează tot folderul de date și s-ar citi
// pe sine la nesfârșit (aceeași grijă ca la „Descarcă tot”, care scrie în folderul temporar al sistemului).
//
// Folosire, din server/ (adresa bazei și folderul de date: din mediul comenzii):
//   npx tsx scripts/mutare/export-de-proba.ts <fișierul.zip>
import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { prisma } from "../../src/db/prisma.js";
import { env } from "../../src/env.js";
import { scrieExport } from "../../src/modules/adm/exportDate.js";
import { SEMN_FIRMA_DE_PROBA, esteFirmaDeProba } from "../proba/masoara-b.mjs";

async function principal(): Promise<number> {
  const iesire = process.argv[2];
  if (!iesire || !iesire.endsWith(".zip")) {
    console.error("Folosire: npx tsx scripts/mutare/export-de-proba.ts <fișierul.zip>");
    return 2;
  }
  const cale = path.resolve(iesire);
  const inDate = path.relative(path.resolve(env.dateDir), cale);
  if (inDate === "" || (!inDate.startsWith("..") && !path.isAbsolute(inDate))) {
    console.error("Refuzat: fișierul de ieșire e în folderul de date — exportul s-ar arhiva pe sine. Alege un loc din afara lui.");
    return 2;
  }
  if (existsSync(cale)) {
    console.error("Refuzat: fișierul există deja; nu scriu peste el.");
    return 2;
  }
  const firme = await prisma.firma.findMany({ select: { denumire: true } });
  const faraSemn = firme.filter((f) => !esteFirmaDeProba(f.denumire)).length;
  if (firme.length === 0 || faraSemn > 0) {
    // numele firmelor nu se arată: pot fi ale unor firme adevărate
    console.error(firme.length === 0 ? "Refuzat: baza nu are nicio firmă." : `Refuzat: ${faraSemn} din ${firme.length} firme nu au semnul „${SEMN_FIRMA_DE_PROBA}” — exportul de probă se face doar din date de probă.`);
    return 2;
  }
  const { numaratori, fisiere } = await scrieExport(cale);
  const randuri = Object.values(numaratori).reduce((s, n) => s + n, 0);
  await prisma.jurnalIntrare.create({
    data: {
      numeUtilizatorLaMoment: "export-de-proba (linia de comandă)",
      entitate: "Export",
      entitateId: path.basename(cale),
      actiune: "export_descarca_tot",
      valoareDupa: `${randuri} rânduri, ${fisiere} fișiere`,
    },
  });
  console.log(`Export de probă: ${Object.keys(numaratori).length} tabele, ${randuri} rânduri, ${fisiere} fișiere → ${path.basename(cale)}`);
  return 0;
}

principal()
  .then(async (cod) => {
    await prisma.$disconnect();
    process.exit(cod);
  })
  .catch(async (e) => {
    console.error(e instanceof Error ? e.message : e);
    await prisma.$disconnect();
    process.exit(1);
  });
