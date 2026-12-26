import type { PrismaClient } from "@prisma/client";
import { hashParola, LUNGIME_MINIMA_PAROLA, parolaEsteValida } from "./auth.js";

// BUG-46 (FISA-SERVER cap. 10, pct. 59.2): contul Admin general si contul de rezerva nu se modifica din ecran, iar
// seed-ul nu schimba un cont existent. Daca parola se pierde, singura cale e aceasta resetare, pornita de Ionut de pe
// calculatorul din birou (instalare/de-la-birou/parola-admin-general.cmd). Nu e legata de nicio cerere HTTP.

// refuz spus omului; nimic nu s-a schimbat
export class ResetareRefuzata extends Error {}

export async function reseteazaParolaAdminGeneral(prisma: PrismaClient, email: string, parolaNoua: string): Promise<{ sesiuniInchise: number }> {
  if (!parolaEsteValida(parolaNoua)) throw new ResetareRefuzata(`parola trebuie să aibă cel puțin ${LUNGIME_MINIMA_PAROLA} caractere.`);
  const cont = await prisma.utilizator.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true, rol: true, activ: true } });
  if (!cont) throw new ResetareRefuzata("nu există niciun cont cu această adresă de e-mail.");
  if (cont.rol !== "ADMIN_GENERAL") throw new ResetareRefuzata("contul nu e Admin general: parola lui se resetează din aplicație, de la Conturi.");
  if (!cont.activ) throw new ResetareRefuzata("contul e dezactivat: parola nu l-ar lăsa să intre.");

  const parolaHash = await hashParola(parolaNoua);
  // totul sau nimic: parola, blocajul, sesiunile deschise si randul din jurnal
  return prisma.$transaction(async (tx) => {
    // parola e aleasa chiar de cel care o va folosi: nu i se mai cere schimbarea la prima intrare
    await tx.utilizator.update({ where: { id: cont.id }, data: { parolaHash, parolaTrebuieSchimbata: false, incercariEsuate: 0, blocatPanaLa: null } });
    const { count } = await tx.sesiuneExpres.deleteMany({ where: { sess: { path: ["utilizatorId"], equals: cont.id } } });
    // fara valori: doar ce s-a facut, cand si pentru ce cont
    await tx.jurnalIntrare.create({
      data: { utilizatorId: null, numeUtilizatorLaMoment: "parola-admin-general (scriptul de pe server)", entitate: "Utilizator", entitateId: cont.id, actiune: "resetare_parola" },
    });
    return { sesiuniInchise: count };
  });
}
