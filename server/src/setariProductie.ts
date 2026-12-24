import { existsSync } from "node:fs";
import path from "node:path";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P5; „Decizii la planul S34” pct. 3): in productie
// (NODE_ENV=production) serverul REFUZA sa porneasca daca setarile nu sunt bune - mai bine oprit decat pornit cu
// un secret de exemplu, cu datele intr-un folder de langa program sau pe alt fus orar. Fiecare problema spune ce
// setare e gresita si ce valoare se asteapta; valoarea secretului si adresa bazei nu apar niciodata in mesaj.
// Functie simpla (primeste mediul si ce stie despre masina), ca sa poata fi incercata in teste.

// secretul din server/.env.example (un test verifica faptul ca e chiar acela)
export const SECRET_DIN_EXEMPLU = "schimba-acest-sir-cu-unul-lung-si-aleator";
export const FUS_ASTEPTAT = "Europe/Bucharest";
const LUNGIME_SECRET = 32;

export interface DespreMasina {
  fus: string;
  existaFisier: (cale: string) => boolean;
}

const masina = (): DespreMasina => ({ fus: Intl.DateTimeFormat().resolvedOptions().timeZone, existaFisier: existsSync });
const setare = (mediu: Record<string, string | undefined>, nume: string): string => (mediu[nume] ?? "").trim();
// „5 caractere”, „20 de caractere”, „31 de caractere”
const caractere = (n: number): string => (n === 1 ? "1 caracter" : n % 100 >= 1 && n % 100 <= 19 ? `${n} caractere` : `${n} de caractere`);

export function problemeSetariProductie(mediu: Record<string, string | undefined>, despre: DespreMasina = masina()): string[] {
  const probleme: string[] = [];

  if (!setare(mediu, "DATABASE_URL")) probleme.push("DATABASE_URL lipsește: se așteaptă adresa bazei de date (postgresql://…).");

  const secret = mediu.SESSION_SECRET ?? "";
  if (!secret.trim()) probleme.push(`SESSION_SECRET lipsește: se așteaptă un șir aleator de cel puțin ${LUNGIME_SECRET} de caractere.`);
  else if (secret === SECRET_DIN_EXEMPLU) probleme.push(`SESSION_SECRET e exemplul din .env.example: se așteaptă un șir propriu, aleator, de cel puțin ${LUNGIME_SECRET} de caractere.`);
  else if (secret.length < LUNGIME_SECRET) probleme.push(`SESSION_SECRET are ${caractere(secret.length)}: se așteaptă cel puțin ${LUNGIME_SECRET}, aleatoare.`);

  const dateDir = setare(mediu, "DATE_DIR");
  if (!dateDir) probleme.push("DATE_DIR lipsește: se așteaptă calea întreagă a folderului de date.");
  else if (!path.isAbsolute(dateDir)) probleme.push(`DATE_DIR e o cale relativă („${dateDir}”): se așteaptă calea întreagă a folderului de date.`);

  // „Decizii…” pct. 3: fara interfata, serverul de productie n-are ce arata
  const webDist = setare(mediu, "WEB_DIST");
  if (!webDist) probleme.push("WEB_DIST lipsește: se așteaptă calea folderului cu interfața construită (web/dist).");
  else if (!despre.existaFisier(path.join(path.resolve(webDist), "index.html"))) probleme.push(`WEB_DIST („${webDist}”) nu are pagina de intrare: se așteaptă fișierul index.html în el.`);

  // „Decizii…” pct. 3: cateva locuri din cod (FISA-SERVER P8) se bazeaza pe ora masinii
  if (despre.fus !== FUS_ASTEPTAT) probleme.push(`Fusul orar al mașinii e „${despre.fus}”: se așteaptă „${FUS_ASTEPTAT}” (setarea TZ).`);

  return probleme;
}

export function mesajPornireRefuzata(probleme: string[]): string {
  const cate = probleme.length === 1 ? "o setare greșită" : `${probleme.length} setări greșite`;
  return [`Pornire refuzată (NODE_ENV=production): ${cate}.`, ...probleme.map((p) => `  - ${p}`)].join("\n");
}
