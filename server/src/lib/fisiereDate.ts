import fs from "node:fs/promises";
import path from "node:path";

// Fisierele din folderul de date (documentele si atasamentele ofertelor si ale comenzilor).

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
