import { readFile, statfs } from "node:fs/promises";
import path from "node:path";
import type { Versiune } from "../../versiune.js";

// S34, oprirea 2 (docs/FISA-SERVER.md, cap. 4, M3): ce arata pagina „Server si copii” din Zona tehnica.
// Softul doar CITESTE fisiere de stare lasate de scripturile serverului (oprirea 3) in folderul setarii STARE_DIR;
// nu tine chei si nu porneste copii. Un fisier pe fiecare loc de copii - loc1.stare (pe server), loc2.stare
// (calculatorul din birou), loc3.stare (al treilea loc) -, cu un rand pe copie:
//     <cand, cu fus>;<reusita|esuata>;<marimea in octeti>
// de exemplu  2026-12-24T03:00:05+02:00;reusita;156123456 . Randurile care nu arata asa sunt sarite. Fara STARE_DIR
// (calculatorul din birou) copiile automate nu sunt pornite. Raspunsul nu poarta nicio cale de pe disc si nicio setare.

export const ORE_COPIE_VECHE = 36;
export type Loc = 1 | 2 | 3;
export const LOCURI: readonly Loc[] = [1, 2, 3];
export const FISIER_STARE = (loc: Loc): string => `loc${loc}.stare`;

export interface RandDeStare {
  cand: Date;
  reusita: boolean;
  marimeOcteti: number | null;
}

export interface LocCopii {
  loc: Loc;
  ultimaReusita: { cand: string; marimeOcteti: number } | null;
  // ultima copie reusita e mai veche de 36 de ore
  veche: boolean;
  // doar daca e mai noua decat ultima reusita
  ultimaEsuata: { cand: string } | null;
}

export interface StareServer {
  versiune: Versiune;
  oraServer: string;
  fus: string;
  pornitLa: string;
  spatiu: { liberOcteti: number; totalOcteti: number } | null;
  // null = pe aceasta instalare copiile automate nu sunt pornite
  copii: { locuri: LocCopii[] } | null;
}

const CAND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export function randuriDeStare(text: string): RandDeStare[] {
  const randuri: RandDeStare[] = [];
  for (const rand of text.split(/\r?\n/)) {
    const [cand, rezultat, marime] = rand.trim().split(";").map((c) => c.trim());
    if (!cand || !CAND.test(cand) || Number.isNaN(new Date(cand).getTime())) continue;
    if (rezultat !== "reusita" && rezultat !== "esuata") continue;
    const cuMarime = marime !== undefined && /^\d+$/.test(marime);
    // o copie reusita fara marime nu e un rand intreg; la una esuata marimea poate lipsi
    if (rezultat === "reusita" && !cuMarime) continue;
    if (rezultat === "esuata" && marime !== undefined && marime !== "" && !cuMarime) continue;
    randuri.push({ cand: new Date(cand), reusita: rezultat === "reusita", marimeOcteti: cuMarime ? Number(marime) : null });
  }
  return randuri;
}

export function stareaLocului(loc: Loc, text: string | null, acum: Date): LocCopii {
  const randuri = randuriDeStare(text ?? "");
  const ceaMaiNoua = (reusita: boolean) => randuri.filter((r) => r.reusita === reusita).sort((a, b) => b.cand.getTime() - a.cand.getTime())[0] ?? null;
  const buna = ceaMaiNoua(true);
  const esuata = ceaMaiNoua(false);
  return {
    loc,
    ultimaReusita: buna ? { cand: buna.cand.toISOString(), marimeOcteti: buna.marimeOcteti ?? 0 } : null,
    veche: buna ? acum.getTime() - buna.cand.getTime() > ORE_COPIE_VECHE * 3_600_000 : false,
    ultimaEsuata: esuata && (!buna || esuata.cand.getTime() > buna.cand.getTime()) ? { cand: esuata.cand.toISOString() } : null,
  };
}

async function spatiulDiscului(folder: string): Promise<StareServer["spatiu"]> {
  try {
    const s = await statfs(folder);
    return { liberOcteti: s.bavail * s.bsize, totalOcteti: s.blocks * s.bsize };
  } catch {
    return null;
  }
}

const citeste = (cale: string): Promise<string | null> => readFile(cale, "utf8").catch(() => null);

export async function stareaServerului(o: { stareDir: string | null; dateDir: string; pornitLa: Date; versiune: Versiune; acum?: Date }): Promise<StareServer> {
  const acum = o.acum ?? new Date();
  const stareDir = o.stareDir;
  return {
    versiune: o.versiune,
    oraServer: acum.toISOString(),
    fus: Intl.DateTimeFormat().resolvedOptions().timeZone,
    pornitLa: o.pornitLa.toISOString(),
    // discul pe care sta folderul de date
    spatiu: await spatiulDiscului(o.dateDir),
    copii: stareDir ? { locuri: await Promise.all(LOCURI.map(async (loc) => stareaLocului(loc, await citeste(path.join(stareDir, FISIER_STARE(loc))), acum))) } : null,
  };
}
