// Incarca tabela de corespondenta a formularului Bilka din docs/import/configurare/corespondenta-formular-bilka.csv
// in baza din .env, fara restul seed-ului. Idempotent: adauga DOAR randurile care lipsesc (dupa furnizor + cheie +
// cuvant); la cele existente completeaza doar „atentie” si „doar pe finisajul” cand in baza sunt goale. Ce a
// schimbat Admin general din Zona tehnica -> Referinte ramane neatins. Nimic nu se sterge.
// Folosire, din server/:  npm run corespondenta-formular
import "dotenv/config";
import { prisma } from "../src/db/prisma.js";
import { incarcaCorespondentaFormularBilka } from "../src/modules/adm/corespondentaFormular.js";

async function main() {
  const adaugate = await incarcaCorespondentaFormularBilka(prisma);
  const total = await prisma.corespondentaFormularBilka.count();
  const peFinisaj = await prisma.corespondentaFormularBilka.findMany({ where: { doarFinisaj: { not: null } }, orderBy: { cheie: "asc" }, select: { cheie: true, numeFormular: true, doarFinisaj: true } });
  console.log(`Corespondența formularului Bilka: ${adaugate} rânduri adăugate (restul existau deja); ${total} în total.`);
  for (const r of peFinisaj) console.log(`  ${r.cheie} → ${r.numeFormular} · doar pe formular ${r.doarFinisaj}`);
}

main()
  .catch((eroare) => {
    console.error(eroare);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
