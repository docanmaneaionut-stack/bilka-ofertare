import type { Prisma, RolUtilizator, Utilizator } from "@prisma/client";

// Cine vede ce (FISA-CONTURI §2): Agentul si Colaboratorul doar ofertele lor;
// Administratorul toate ofertele firmei lui; Admin general toate; Contabilitate
// si Gestiune le vad prin comenzi (Etapa 5) - pana atunci nimic.

export const ROLURI_CU_OFERTE: RolUtilizator[] = ["ADMINISTRATOR", "AGENT", "COLABORATOR"];

// S32 (M15): CIORNA e o oferta salvata cu semnul "ciorna", in afara listei de oferte pana la „Treci la ofertă”.
// Numarul ei tehnic sta pe o serie rezervata - seriile conturilor au 2-3 litere (REGEX_SERIE_OFERTA), deci
// aceasta nu poate fi data niciunui cont si nu poate fi cautata ca serie; clientul ei e unul singur, tehnic,
// creat de soft la prima ciorna, care nu apare in nicio lista, sugestie sau fisa de client.
export const SERIE_CIORNE = "CIORNA";
export const ID_CLIENT_TEHNIC = "client-tehnic-ciorne";
export const NUME_CLIENT_TEHNIC = "(ciornă — fără client)";

// ofertele pe care contul le vede in liste, numaratori, cautare, pe fisele clientilor, in „Preia prețuri din
// oferta…”: NICIODATA ciornele (nici ale lui - acelea au lista lor, „Ciornele mele”, in ofe/ciorna.ts)
export function filtruVizibilitateOferte(u: Utilizator): Prisma.OfertaWhereInput | null {
  switch (u.rol) {
    case "ADMIN_GENERAL":
      return { ciorna: false };
    case "ADMINISTRATOR":
      return { firmaId: u.firmaId ?? "", ciorna: false };
    case "AGENT":
    case "COLABORATOR":
      return { utilizatorId: u.id, ciorna: false };
    default:
      return null;
  }
}

// (o ciorna o vede doar autorul ei: poarta ciornei, ofe/ciorna.ts, raspunde inaintea oricarei rute cu :id;
// aici ciorna nu e vizibila nimanui - e raspunsul pentru locurile care aleg ALTA oferta: sursa de preturi,
// oferta initiala a unei completari)
export function poateVedeaOferta(u: Utilizator, oferta: { utilizatorId: string; firmaId: string; ciorna?: boolean }): boolean {
  if (oferta.ciorna) return false;
  switch (u.rol) {
    case "ADMIN_GENERAL":
      return true;
    case "ADMINISTRATOR":
      return oferta.firmaId === u.firmaId;
    case "AGENT":
    case "COLABORATOR":
      return oferta.utilizatorId === u.id;
    default:
      return false;
  }
}

// cine poate modifica (FISA-CONTURI §3): cine a facut oferta si Administratorul
// firmei; Admin general vede tot, dar nu face oferte
export function poateModificaOferta(u: Utilizator, oferta: { utilizatorId: string; firmaId: string }): boolean {
  if (u.rol === "ADMINISTRATOR") return oferta.firmaId === u.firmaId;
  if (u.rol === "AGENT" || u.rol === "COLABORATOR") return oferta.utilizatorId === u.id;
  return false;
}

// adaosul % al contului si pretul de baza nu pleaca niciodata spre Agent / Colaborator
export function vedePreturiDeBaza(u: Utilizator): boolean {
  return u.rol === "ADMIN_GENERAL" || u.rol === "ADMINISTRATOR";
}
