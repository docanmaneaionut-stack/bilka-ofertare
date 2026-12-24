import type { Server } from "node:http";
import { prisma } from "./db/prisma.js";
import { inchideSesiunile } from "./modules/accounts/session.js";
import { inchideBrowserPdf } from "./modules/ofe/documente/pdf.js";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P7; „Decizii la planul S34” pct. 13): OPRIREA CURATA.
// La semnalul de oprire serverul nu mai primeste cereri noi, le lasa pe cele in curs sa se termine (cel mult
// 20 de secunde), apoi inchide, in ordine: planificatorul cursului BNR, Chrome-ul de PDF, sesiunile, baza.
// Fara cereri in curs, oprirea e imediata - repornirile din modul de lucru nu intarzie. (Pe Windows, „tsx watch”
// opreste procesul fara semnal, deci acolo nu se schimba nimic.)

export const TERMEN_OPRIRE_MS = 20_000;

export type PasDeOprire = [nume: string, inchide: () => Promise<void>];

export function pasiiDeOprire(ce: { planificator: () => NodeJS.Timeout | null }): PasDeOprire[] {
  return [
    [
      "planificatorul cursului BNR",
      async () => {
        const t = ce.planificator();
        if (t) clearInterval(t);
      },
    ],
    ["Chrome-ul de PDF", inchideBrowserPdf],
    ["sesiunile", inchideSesiunile],
    ["baza de date", () => prisma.$disconnect()],
  ];
}

// intoarce functia de chemat la semnal; chemata de mai multe ori, face totul o singura data
export function pregatesteOprirea(server: Server, pasi: PasDeOprire[], termenMs: number = TERMEN_OPRIRE_MS): (semnal: string) => Promise<void> {
  let oprire: Promise<void> | null = null;

  const inchideServerul = () =>
    new Promise<void>((gata) => {
      if (!server.listening) {
        gata();
        return;
      }
      // legaturile tinute deschise de browser fara cerere in curs se inchid pe masura ce se elibereaza
      const maturare = setInterval(() => server.closeIdleConnections(), 50);
      const termen = setTimeout(() => {
        console.log(`Oprire: cererile în curs nu s-au terminat în ${Math.round(termenMs / 1000)} s — le închid.`);
        server.closeAllConnections();
      }, termenMs);
      server.close(() => {
        clearInterval(maturare);
        clearTimeout(termen);
        gata();
      });
      server.closeIdleConnections();
    });

  return (semnal: string) => {
    oprire ??= (async () => {
      console.log(`Oprire (${semnal}): termin cererile în curs…`);
      await inchideServerul();
      for (const [nume, inchide] of pasi) {
        try {
          await inchide();
        } catch (e) {
          console.error(`Oprire: ${nume} nu s-a închis curat (${e instanceof Error ? e.name : typeof e}).`);
        }
      }
      console.log("Oprire: gata.");
    })();
    return oprire;
  };
}
