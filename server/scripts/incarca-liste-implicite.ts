// Incarca listele implicite ale ofertei din docs/import/Bilka/liste-implicite-oferta.csv in baza din .env, fara
// importul intreg. Idempotent: adauga DOAR randurile care lipsesc (dupa furnizor + rubrica + categoria invelitorii
// + numele produsului); randurile existente - si ce a schimbat sau a dezactivat Admin general din Zona tehnica ->
// Referinte - raman neatinse. Nimic nu se sterge si nimic nu se modifica.
// Folosire, din server/:  npm run liste-implicite
import "dotenv/config";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { prisma } from "../src/db/prisma.js";

const CALE = fileURLToPath(new URL("../../docs/import/Bilka/liste-implicite-oferta.csv", import.meta.url));

async function main() {
  const randuri = fs.readFileSync(CALE, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((r) => r.trim() !== "");
  const antet = randuri[0].split(";").map((c) => c.trim());
  const idx = (nume: string, obligatoriu = true) => {
    const i = antet.indexOf(nume);
    if (i < 0 && obligatoriu) throw new Error(`liste-implicite-oferta.csv: lipsește coloana "${nume}"`);
    return i;
  };
  const [iF, iR, iC, iO, iP, iFin] = [idx("furnizor"), idx("rubrica"), idx("categorie_invelitoare"), idx("ordine"), idx("produs"), idx("finisaj", false)];
  let adaugate = 0;
  let diferite = 0;
  for (const [k, linie] of randuri.slice(1).entries()) {
    const c = linie.split(";").map((x) => x.trim());
    const rand = { furnizor: c[iF] || "Bilka", rubrica: c[iR], categorieInvelitoare: c[iC], ordine: Number(c[iO]), produs: c[iP], finisaj: (iFin >= 0 ? c[iFin] : "") || null };
    if (!rand.rubrica || !rand.categorieInvelitoare || !rand.produs || !Number.isInteger(rand.ordine)) throw new Error(`liste-implicite-oferta.csv: rândul ${k + 2} e incomplet`);
    const existent = await prisma.listaImplicitaOferta.findFirst({ where: { furnizor: rand.furnizor, rubrica: rand.rubrica, categorieInvelitoare: rand.categorieInvelitoare, produs: rand.produs } });
    if (existent) {
      // randul exista: nu se atinge. Daca difera de fisier (dezactivat, alta ordine, alt finisaj), doar se spune -
      // schimbarea lui se face prin Zona tehnica -> Import (propunerea il arata „reapărut” / „modificat”) sau din Referinte
      const difera = [!existent.activ && "e dezactivat", existent.ordine !== rand.ordine && `are ordinea ${existent.ordine}, nu ${rand.ordine}`, (existent.finisaj ?? null) !== rand.finisaj && `are finisajul „${existent.finisaj ?? ""}”, nu „${rand.finisaj ?? ""}”`].filter(Boolean);
      if (difera.length > 0) {
        diferite += 1;
        console.log(`  ! există, dar diferă de fișier — NU l-am schimbat: ${rand.rubrica} · ${rand.produs}: ${difera.join("; ")}`);
      }
      continue;
    }
    await prisma.listaImplicitaOferta.create({ data: rand });
    adaugate += 1;
    console.log(`  + ${rand.rubrica} · ${rand.categorieInvelitoare} · ${rand.ordine} · ${rand.produs}${rand.finisaj ? ` · doar la ${rand.finisaj}` : ""}`);
  }
  console.log(`Liste implicite: ${adaugate} rânduri adăugate (restul existau deja); ${await prisma.listaImplicitaOferta.count()} în total.`);
  if (diferite > 0) console.log(`${diferite} rânduri există, dar diferă de fișier și au rămas neatinse: se aduc la zi din Zona tehnică → Import (fișierul liste-implicite-oferta.csv) sau din Zona tehnică → Referințe.`);
}

main()
  .catch((eroare) => {
    console.error(eroare);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
