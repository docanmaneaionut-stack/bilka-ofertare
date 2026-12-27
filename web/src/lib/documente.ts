import { eroareDinRaspuns } from "../api";

// Punctul 62.1 (docs/FISA-SERVER.md v1.18): UN SINGUR LOC prin care softul deschide un document sau un atasament.
// In browser (calculator, telefon) totul e ca inainte: fila noua / descarcare. In aplicatia INSTALATA pe telefon,
// iPhone-ul nu da fereastra noua unei adrese a noastre - documentul ar lua locul softului, fara cale de intoarcere -,
// deci acolo se deschide in vizualizatorul nostru, peste pagina (components/VizualizatorDocumente).
// O cautare in tot codul (documente.test.tsx) tine locul acesta singur.

// softul merge ca aplicatie instalata? (al doilea semn e al iPhone-urilor)
export function esteInstalata(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.("(display-mode: standalone)").matches) || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export type Fisier = { blob: Blob; nume: string };
export type DocumentDeschis = { nr: number; nume: string; aduce: (semnal: AbortSignal) => Promise<Fisier> };

// ------------------------------------------------------------------ fisierul: tipul si numele lui adevarat

const TIPURI: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function tipulFisierului(tip: string | null, nume: string): string {
  const curat = (tip ?? "").split(";")[0].trim().toLowerCase();
  if (curat && curat !== "application/octet-stream") return curat;
  return TIPURI[/\.([a-z0-9]+)$/i.exec(nume)?.[1].toLowerCase() ?? ""] ?? "application/octet-stream";
}

// numele dat de server fisierului (Content-Disposition); cel cu diacritice (filename*) e cel adevarat
export function numeleDinRaspuns(antet: string | null): string | null {
  if (!antet) return null;
  const cuDiacritice = /filename\*=UTF-8''([^;]+)/i.exec(antet)?.[1];
  if (cuDiacritice) {
    try {
      return decodeURIComponent(cuDiacritice.trim());
    } catch {
      // nume scris gresit: ramane cel simplu
    }
  }
  return /filename="((?:[^"\\]|\\.)*)"/i.exec(antet)?.[1].replace(/\\(.)/g, "$1") ?? /filename=([^;"]+)/i.exec(antet)?.[1].trim() ?? null;
}

async function aduceDeLa(cale: string, nume: string, semnal: AbortSignal): Promise<Fisier> {
  let raspuns: Response;
  try {
    raspuns = await fetch(cale, { credentials: "include", signal: semnal });
  } catch (e) {
    if (semnal.aborted) throw e;
    throw new Error("Serverul nu răspunde — verifică semnalul telefonului și încearcă din nou.", { cause: e });
  }
  if (!raspuns.ok) throw eroareDinRaspuns(raspuns.status, await raspuns.json().catch(() => ({})));
  const numeAdevarat = numeleDinRaspuns(raspuns.headers.get("content-disposition")) ?? nume;
  let continut: Blob;
  try {
    continut = await raspuns.blob();
  } catch (e) {
    if (semnal.aborted) throw e;
    throw new Error("Documentul nu a ajuns întreg — verifică semnalul telefonului și încearcă din nou.", { cause: e });
  }
  return { blob: new Blob([continut], { type: tipulFisierului(raspuns.headers.get("content-type"), numeAdevarat) }), nume: numeAdevarat };
}

// ------------------------------------------------------------------ documentul deschis peste pagina

let deschis: DocumentDeschis | null = null;
let numarator = 0;
const abonati = new Set<() => void>();
const anunta = () => abonati.forEach((f) => f());

export const documentulDeschis = () => deschis;
export function aboneaza(f: () => void) {
  abonati.add(f);
  return () => void abonati.delete(f);
}

// „Înapoi” (butonul sau gestul telefonului) inchide documentul, nu pagina: la deschidere se adauga un pas in istoricul
// browserului, cu aceeasi adresa. Intoarcerea lui o prindem noi, inaintea rutarii (faza „capture”) - pagina din spate nu
// afla nimic, deci ramane exact cum era.
function laInapoi(e: PopStateEvent) {
  e.stopImmediatePropagation();
  window.removeEventListener("popstate", laInapoi, true);
  deschis = null;
  anunta();
}

function arata(nume: string, aduce: DocumentDeschis["aduce"]) {
  const eraDeschis = deschis !== null;
  deschis = { nr: ++numarator, nume, aduce };
  if (!eraDeschis) {
    window.history.pushState({ ...window.history.state, documentDeschis: true }, "");
    window.addEventListener("popstate", laInapoi, true);
  }
  anunta();
}

export function inchideDocumentul() {
  if (deschis) window.history.back();
}

// ------------------------------------------------------------------ ce cheama paginile

const fila = (adresa: string) => void window.open(adresa, "_blank", "noopener");

export function salveazaFisierul({ blob, nume }: Fisier) {
  const adresa = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = adresa;
  a.download = nume;
  a.click();
  setTimeout(() => URL.revokeObjectURL(adresa), 60_000);
}

// un document al serverului, dupa adresa lui
export function deschideDocument(cale: string, nume = "Document") {
  if (esteInstalata()) arata(nume, (semnal) => aduceDeLa(cale, nume, semnal));
  else fila(cale);
}

// un fisier adus deja de pagina (fisa soferului, pe care softul nu o retine)
export function deschideFisier(blob: Blob, nume: string, descarca = false) {
  if (esteInstalata()) {
    arata(nume, () => Promise.resolve({ blob: new Blob([blob], { type: tipulFisierului(blob.type, nume) }), nume }));
  } else if (descarca) {
    salveazaFisierul({ blob, nume });
  } else {
    const adresa = URL.createObjectURL(blob);
    fila(adresa);
    setTimeout(() => URL.revokeObjectURL(adresa), 60_000);
  }
}
