import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../env.js";

// Fisierele din folderul de date (documentele si atasamentele ofertelor si ale comenzilor).

// BUG-41 (S36, oprirea 0): locul unui fisier e tinut in baza asa cum l-a scris sistemul pe care
// rula softul - la birou (Windows) cu "\\", pe server (Linux) cu "/". Pe Linux "\\" nu desparte
// folderele, deci un loc scris la birou n-ar mai fi gasit dupa mutarea datelor. Aici locul e
// desfacut dupa amandoua semnele si lipit la loc cu regulile sistemului de acum; datele din baza
// nu se rescriu. Un loc care ar iesi din folderul de date (cu "..", cale absoluta, litera de
// disc) sau un loc gol e refuzat: raspunsul e "Fișierul nu există" (404), nu o cautare pe disc.
export class EroareLocFisier extends Error {
  status = 404;
  constructor() {
    super("Fișierul nu există");
  }
}

export function caleInDate(loc: string, dateDir: string = env.dateDir, cai: Pick<typeof path, "resolve" | "sep"> = path): string {
  const bucati = loc.split(/[\\/]+/);
  // "" la inceput = locul incepe cu "/" sau "\\" (cale absoluta, cale de retea); "C:" = litera de disc
  if (bucati.length === 0 || bucati[0] === "" || /^[a-zA-Z]:/.test(loc)) throw new EroareLocFisier();
  if (bucati.at(-1) === "") bucati.pop();
  if (bucati.length === 0 || bucati.some((b) => b === "" || b === "." || b === "..")) throw new EroareLocFisier();
  const radacina = cai.resolve(dateDir);
  const cale = cai.resolve(radacina, ...bucati);
  if (!cale.startsWith(radacina.endsWith(cai.sep) ? radacina : radacina + cai.sep)) throw new EroareLocFisier();
  return cale;
}

// BUG-39 (S36, oprirea 0): un fisier scris nu mai e rescris niciodata. Fisierul se scrie doar
// daca nu exista (o singura operatie a sistemului, deci doua scrieri pornite deodata nu se pot
// calca); daca numele e luat, se incearca acelasi nume cu un adaos la sfarsit, inaintea
// extensiei: "-2", "-3", ... Intoarce numele sub care a scris. In cazul obisnuit numele ramane
// exact cel cerut.
const INCERCARI = 1000;

export async function scrieFisierNou(folder: string, nume: string, continut: string | NodeJS.ArrayBufferView): Promise<string> {
  const extensie = path.extname(nume);
  const baza = extensie ? nume.slice(0, -extensie.length) : nume;
  for (let n = 1; n <= INCERCARI; n++) {
    const incercat = n === 1 ? nume : `${baza}-${n}${extensie}`;
    try {
      await fs.writeFile(path.join(folder, incercat), continut, { flag: "wx" });
      return incercat;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
  }
  throw new Error(`Nu am găsit un nume liber pentru „${nume}” după ${INCERCARI} de încercări`);
}
