import { z } from "zod";
import { prisma } from "../../db/prisma.js";
import { comenziCuMetoda, LISTE_OPTIUNI, pragSaltValid } from "../adm/optiuniListe.js";
import { creeazaRuterReferinta } from "./referintaFactory.js";

const textOptional = z.string().trim().min(1).nullish();

export const varianteProfilRouter = creeazaRuterReferinta({
  entitate: "VariantaProfil",
  model: prisma.variantaProfil,
  orderBy: [{ furnizor: "asc" }, { model: "asc" }],
  campuri: ["furnizor", "model", "variantaProfil", "restrictii", "listaSursa", "activ"],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    model: z.string().trim().min(1),
    variantaProfil: z.string().trim().min(1),
    restrictii: textOptional,
    listaSursa: textOptional,
    activ: z.boolean().optional().default(true),
  }),
});

export const culoriFinisajGrosimeRouter = creeazaRuterReferinta({
  entitate: "CuloareFinisajGrosime",
  model: prisma.culoareFinisajGrosime,
  orderBy: [{ furnizor: "asc" }, { finisaj: "asc" }, { grosime: "asc" }, { culoare: "asc" }],
  campuri: ["furnizor", "finisaj", "grosime", "culoare", "activ"],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    finisaj: z.string().trim().min(1),
    grosime: z.string().trim().min(1),
    culoare: z.string().trim().min(1),
    activ: z.boolean().optional().default(true),
  }),
});

export const garantiiFinisajGrosimeRouter = creeazaRuterReferinta({
  entitate: "GarantieFinisajGrosime",
  model: prisma.garantieFinisajGrosime,
  orderBy: [{ furnizor: "asc" }, { finisaj: "asc" }, { grosime: "asc" }],
  campuri: [
    "furnizor",
    "finisaj",
    "grosime",
    "garantieCuloareAni",
    "garantieCoroziuneAni",
    "stratZincGMp",
    "stratVopseaUmExtInt",
    "activ",
  ],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    finisaj: z.string().trim().min(1),
    // pluvialul nu are grosime; lipsa garantiei la culoare = fara garantie, nu zero
    grosime: textOptional,
    garantieCuloareAni: z.number().int().min(0).nullish(),
    garantieCoroziuneAni: z.number().int().min(0),
    stratZincGMp: z.number().nullish(),
    stratVopseaUmExtInt: textOptional,
    activ: z.boolean().optional().default(true),
  }),
});

export const listeImpliciteOfertaRouter = creeazaRuterReferinta({
  entitate: "ListaImplicitaOferta",
  model: prisma.listaImplicitaOferta,
  orderBy: [{ furnizor: "asc" }, { categorieInvelitoare: "asc" }, { ordine: "asc" }],
  campuri: ["furnizor", "rubrica", "categorieInvelitoare", "ordine", "produs", "finisaj", "activ"],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    rubrica: z.string().trim().min(1),
    categorieInvelitoare: z.string().trim().min(1),
    ordine: z.number().int(),
    produs: z.string().trim().min(1),
    // S31 (M20): finisajul pentru care randul ia locul celui cu acelasi numar de ordine; gol = la orice finisaj
    finisaj: textOptional,
    activ: z.boolean().optional().default(true),
  }),
});

export const trepteDesfasurataRouter = creeazaRuterReferinta({
  entitate: "TreaptaDesfasurata",
  model: prisma.treaptaDesfasurata,
  orderBy: [{ furnizor: "asc" }, { deLaMm: "asc" }],
  campuri: ["furnizor", "treapta", "deLaMm", "panaLaMm", "denumireBilka", "activ"],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    treapta: z.string().trim().min(1),
    deLaMm: z.number().int().min(0),
    panaLaMm: z.number().int().min(0),
    denumireBilka: z.string().trim().min(1),
    activ: z.boolean().optional().default(true),
  }),
});

// "pe o comandă" / "pe 14 comenzi" / "pe 20 de comenzi"
function peCateComenzi(n: number): string {
  if (n === 1) return "o comandă";
  const rest = n % 100;
  return rest >= 1 && rest <= 19 ? `${n} comenzi` : `${n} de comenzi`;
}

// listele de optiuni configurabile (S14): motivele completarii, sursa clientului; (S33, M21 d) pragul saltului de total
// S32 (MODIFICAREA M22): bifa „se incaseaza la livrare” (da / nu / necompletat), doar pe randurile "metoda_plata";
// o metoda folosita deja pe o comanda sau pe o incasare nu se redenumeste si nu se muta in alta lista (metoda e
// tinuta pe comanda ca text) - se dezactiveaza si se adauga alta
export const optiuniListeRouter = creeazaRuterReferinta({
  entitate: "OptiuneLista",
  model: prisma.optiuneLista,
  orderBy: [{ lista: "asc" }, { ordine: "asc" }, { valoare: "asc" }],
  campuri: ["lista", "valoare", "ordine", "activ", "incasatLaLivrare"],
  schema: z
    .object({
      lista: z.enum(LISTE_OPTIUNI),
      valoare: z.string().trim().min(1),
      ordine: z.number().int().optional().default(0),
      activ: z.boolean().optional().default(true),
      incasatLaLivrare: z.boolean().nullish(),
    })
    // pe celelalte liste bifa ramane necompletata (si un rand mutat din "metoda_plata" o pierde)
    .transform((d) => (d.lista !== "metoda_plata" && d.incasatLaLivrare === undefined ? { ...d, incasatLaLivrare: null } : d)),
  valideaza: async (date, existent) => {
    if (date.lista !== "metoda_plata" && date.incasatLaLivrare != null) return "„Se încasează la livrare” se completează doar la metodele de plată (lista „metoda_plata”).";
    if (existent && existent.lista === "metoda_plata" && (date.lista !== existent.lista || date.valoare !== existent.valoare)) {
      const n = await comenziCuMetoda(prisma, String(existent.valoare));
      if (n > 0) return `Metoda e folosită pe ${peCateComenzi(n)}: dezactiveaz-o și adaugă alta.`;
    }
    // S33, oprirea 3 (M21 d): pragul saltului de total - un numar intreg intre 1 si 99, pe un singur rand activ
    if (date.lista === "prag_salt_total") {
      if (!pragSaltValid(String(date.valoare))) return "Pragul saltului de total e un număr întreg între 1 și 99 (procente), scris doar cu cifre.";
      if (date.activ !== false) {
        const altul = await prisma.optiuneLista.findFirst({ where: { lista: "prag_salt_total", activ: true, ...(existent ? { id: { not: String(existent.id) } } : {}) }, select: { valoare: true } });
        if (altul) return `Pragul saltului de total are un singur rând activ (acum: ${altul.valoare} %): schimbă valoarea lui sau dezactivează-l întâi.`;
      }
    }
    return null;
  },
});

export const categoriiOfertaRouter = creeazaRuterReferinta({
  entitate: "CategorieOferta",
  model: prisma.categorieOferta,
  orderBy: [{ ordine: "asc" }],
  campuri: ["denumire", "zona", "ordine"],
  schema: z.object({
    denumire: z.string().trim().min(1),
    zona: z.enum(["A", "B"]),
    ordine: z.number().int().optional().default(0),
  }),
});

// tabela de corespondenta produs -> numele de pe formularul de comanda Bilka (S16b)
export const corespondentaFormularBilkaRouter = creeazaRuterReferinta({
  entitate: "CorespondentaFormularBilka",
  model: prisma.corespondentaFormularBilka,
  orderBy: [{ furnizor: "asc" }, { cheie: "asc" }, { cuvant: "asc" }],
  campuri: ["furnizor", "cheie", "cuvant", "numeFormular", "stare", "observatie", "atentie", "doarFinisaj", "activ"],
  schema: z.object({
    furnizor: z.string().trim().min(1),
    cheie: z.string().trim().min(1),
    cuvant: z.string().trim().optional().default(""),
    numeFormular: z.string().trim().min(1),
    stare: z.enum(["automat", "de_verificat"]).optional().default("automat"),
    observatie: textOptional,
    // S17d: avertizare pe produs, aratata la generarea formularului si in panoul Documente
    atentie: textOptional,
    // S31 (M20): produsul are loc doar pe un formular cu finisajul acesta; gol = pe orice formular
    doarFinisaj: textOptional,
    activ: z.boolean().optional().default(true),
  }),
});
