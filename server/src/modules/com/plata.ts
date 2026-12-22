import { prisma } from "../../db/prisma.js";
import { EroareMetodaPlata, metodaPlataValida } from "../adm/optiuniListe.js";

// S31, oprirea 4 (docs/MODIFICARI-S31.md, M16 si M17; „Decizii la planul S31” pct. 10 si 16).
//
// M17 - felul incasarii: cele trei feluri sunt FIXE (nu sunt lista de referinta). Felul completeaza singur textul
// „ce reprezinta” cu numele lui; fara fel, textul ramane obligatoriu, ca pana la S31. Avansul venit de la
// „Avans luat” (incasarea propusa la „Comandat”) primeste singur felul AVANS.
export const FELURI_INCASARE = ["AVANS", "PLATA_PARTIALA", "REST_DE_PLATA"] as const;
export type FelIncasare = (typeof FELURI_INCASARE)[number];
export const ETICHETA_FEL_INCASARE: Record<FelIncasare, string> = { AVANS: "Avans", PLATA_PARTIALA: "Plată parțială", REST_DE_PLATA: "Rest de plată" };
export const etichetaFel = (fel: string | null | undefined): string | null => (fel && fel in ETICHETA_FEL_INCASARE ? ETICHETA_FEL_INCASARE[fel as FelIncasare] : null);

// M16 - metoda de plata primita de la ecran (pe comanda sau pe o suma): gol = fara metoda; altfel o valoare activa
// a listei de referinta "metoda_plata". `refuz` face eroarea modulului care o cere (400).
export async function metodaDinCerere(metoda: string | null | undefined, refuz: (mesaj: string) => Error): Promise<string | null> {
  try {
    return await metodaPlataValida(prisma, metoda);
  } catch (e) {
    if (e instanceof EroareMetodaPlata) throw refuz(e.message);
    throw e;
  }
}
