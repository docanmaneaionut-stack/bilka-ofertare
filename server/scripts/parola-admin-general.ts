// Comanda tehnica (BUG-46): npm run parola-admin-general
// O cheama instalare/pe-server/parola-admin-general.sh, pornit doar de Ionut, de la birou. Primeste pe intrare doua
// randuri - adresa de e-mail a contului si parola noua -, niciodata in linia de comanda, si nu le arata nicaieri.
// Baza e doar cea din mediul comenzii (DATABASE_URL). Clientul bazei citeste singur fisierul .env cand e incarcat: de
// aceea e incarcat abia dupa ce s-a vazut ca adresa a fost data anume - la birou, .env duce la baza inghetata.
// Coduri: 0 - schimbata; 2 - refuz, nimic schimbat; 3 - eroare neasteptata.

// refuzul de dinaintea oricarei baze
class Refuz extends Error {}

async function citesteIntrarea(): Promise<string> {
  const bucati: Buffer[] = [];
  for await (const b of process.stdin) bucati.push(b as Buffer);
  return Buffer.concat(bucati).toString("utf8");
}

async function principal(): Promise<number> {
  if (process.argv.length > 2) throw new Refuz("comanda nu primește nimic în linia de comandă.");
  if (!process.env.DATABASE_URL) throw new Refuz("lipsește adresa bazei (DATABASE_URL, în mediul comenzii).");
  const randuri = (await citesteIntrarea()).split("\n").map((r) => r.replace(/\r$/, ""));
  if (randuri.at(-1) === "") randuri.pop();
  if (randuri.length !== 2) throw new Refuz("se așteaptă două rânduri: adresa de e-mail și parola nouă.");
  const [email, parola] = randuri as [string, string];
  const { PrismaClient } = await import("@prisma/client");
  const { ResetareRefuzata, reseteazaParolaAdminGeneral } = await import("../src/modules/accounts/resetareParola.js");
  const prisma = new PrismaClient({ log: [] });
  try {
    const { sesiuniInchise } = await reseteazaParolaAdminGeneral(prisma, email, parola);
    console.log(`Parola a fost schimbată; blocajul, dacă era, ridicat; sesiuni deschise închise: ${sesiuniInchise}.`);
    return 0;
  } catch (e) {
    throw e instanceof ResetareRefuzata ? new Refuz(e.message) : e;
  } finally {
    await prisma.$disconnect().catch(() => undefined);
  }
}

principal()
  .then((cod) => process.exit(cod))
  .catch((e: unknown) => {
    if (e instanceof Refuz) {
      console.error(`Refuzat: ${e.message}`);
      process.exit(2);
    }
    // doar felul erorii: textul unei erori a bazei poate purta valorile trimise sau adresa bazei
    const cod = (e as { errorCode?: string; code?: string }).errorCode ?? (e as { code?: string }).code;
    console.error(`Eroare: ${e instanceof Error ? e.name : "necunoscută"}${cod ? ` (${cod})` : ""}.`);
    process.exit(3);
  });
