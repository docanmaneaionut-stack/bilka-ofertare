import { AnnotationType, getDocument, GlobalWorkerOptions, PasswordException, version, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import adresaLucratorului from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

// pdf.js al Mozilla (punctul 62.1), varianta pentru browsere mai vechi. Se incarca doar cand se deschide un PDF in
// aplicatia instalata (import() din components/PaginiPdf). Tot ce ii trebuie - lucratorul, fonturile standard, tabelele
// de caractere, decodoarele de imagini - vine de la noi (vite.config.ts, „fisierelePdfjs”), nimic din afara.
GlobalWorkerOptions.workerSrc = adresaLucratorului;
const FISIERE = `${window.location.origin}/assets/pdfjs-${version}/`;

export function deschidePdf(octeti: Uint8Array) {
  return getDocument({ data: octeti, cMapUrl: `${FISIERE}cmaps/`, cMapPacked: true, standardFontDataUrl: `${FISIERE}standard_fonts/`, wasmUrl: `${FISIERE}wasm/`, iccUrl: `${FISIERE}iccs/` });
}

export const areParola = (e: unknown) => e instanceof PasswordException;

export type LegaturaPdf = { url: string; stanga: number; sus: number; latime: number; inaltime: number };

// legaturile din pagina (telefoanele si harta din fisa soferului), ca procente din pagina
export async function legaturilePaginii(pdf: PDFDocumentProxy, nr: number): Promise<LegaturaPdf[]> {
  const pagina = await pdf.getPage(nr);
  const v = pagina.getViewport({ scale: 1 });
  const note = (await pagina.getAnnotations()) as { annotationType: number; url?: string; rect: number[] }[];
  return note
    .filter((n) => n.annotationType === AnnotationType.LINK && /^(https?|tel|mailto):/i.test(n.url ?? ""))
    .map((n) => {
      const [x1, y1] = v.convertToViewportPoint(n.rect[0], n.rect[1]);
      const [x2, y2] = v.convertToViewportPoint(n.rect[2], n.rect[3]);
      return { url: n.url as string, stanga: (Math.min(x1, x2) / v.width) * 100, sus: (Math.min(y1, y2) / v.height) * 100, latime: (Math.abs(x2 - x1) / v.width) * 100, inaltime: (Math.abs(y2 - y1) / v.height) * 100 };
    });
}
export type { PDFDocumentProxy };
