import type { OfertaDetaliu } from "../../api";
import { cuVirgula, nr } from "../../lib/numere";
import type { Problema } from "./probleme";
import type { IdRubrica } from "./rubrici";

// S33, oprirea 3 (MODIFICAREA M21 d): mesajul de salt al totalului. La iesirea dintr-o casuta de cantitate care
// avea o valoare la intrare, daca totalul difera cu PESTE prag de cat era la intrarea in casuta - in sus sau in
// jos -, pagina o spune sus, cu randul, valorile si totalurile. Nu opreste nimic si nu se tine minte nicaieri.
// Aici e doar regula (fara ecran): pe ce se judeca saltul, cand apare, cand se aduce la zi si cand dispare.
// Pragul vine din date (lista de optiuni "prag_salt_total", odata cu oferta); fara prag, mesajul nu apare.

// pe ce se judeca saltul: totalul ofertei (cel din capul paginii) sau, la ofertele cu tinta „total cu TVA în lei”
// - unde o cantitate schimbata nu muta totalul -, costul de achizitie al contului (cel din fila Preturi); in bani
export type MasuraSalt = { fel: "total" | "cost"; bani: number };

export function masuraSalt(oferta: Pick<OfertaDetaliu, "tinta" | "preturi">): MasuraSalt | null {
  const totaluri = oferta.preturi?.rezultat?.totaluri;
  if (!totaluri) return null;
  const fel = oferta.tinta.tip === "TOTAL_CU_TVA_LEI" ? "cost" : "total";
  const text = fel === "cost" ? totaluri.achizitieContLeiCuTva : totaluri.documentTotalLei;
  const bani = text === undefined ? Number.NaN : Math.round(Number(text) * 100);
  // oferta fara total: nu are pe ce se judeca
  return Number.isFinite(bani) && bani > 0 ? { fel, bani } : null;
}

// casuta schimbata: locul ei pe ecran (dupa el o gaseste „Du-mă la rând”), numele randului, unitatea, valorile
export type SchimbareCantitate = { loc: string; rubrica: IdRubrica | null; nume: string; um: string; inainte: string; dupa: string };

export type Salt = SchimbareCantitate & { fel: "total" | "cost"; sens: "crescut" | "scazut"; procent: number; baniInainte: number; baniDupa: number };

// strict „peste”: exact pragul nu da mesaj; la ban, pe valoarea nerotunjita (fara impartiri cu virgula mobila)
const peste = (prag: number, inainte: number, dupa: number) => Math.abs(dupa - inainte) * 100 > prag * inainte;

const numar = (text: string) => Number(text.trim().replace(",", "."));
// casuta goala, pe 0 sau cu ceva ce nu e numar: randul nu mai e in oferta
const gol = (text: string) => text.trim() === "" || !(numar(text) > 0);

function salt(fel: MasuraSalt["fel"], inainte: number, dupa: number, c: SchimbareCantitate): Salt {
  // procentul din mesaj e rotunjit la intreg
  return { ...c, fel, sens: dupa > inainte ? "crescut" : "scazut", procent: Math.round((Math.abs(dupa - inainte) / inainte) * 100), baniInainte: inainte, baniDupa: dupa };
}

// Mesajul de dupa o cantitate schimbata: „curent” = cel de pe ecran acum (sau null); „inainte” / „dupa” = pe ce
// se judeca saltul, la intrarea in casuta si dupa salvarea schimbarii. Intoarce mesajul care ramane pe ecran.
export function urmatorulSalt(a: { prag: number | null; curent: Salt | null; schimbare: SchimbareCantitate; inainte: MasuraSalt | null; dupa: MasuraSalt | null }): Salt | null {
  const { prag, curent, schimbare: c, inainte, dupa } = a;
  // fara rand activ in lista pragului, mesajul nu apare
  if (prag === null) return null;
  // rand nou (de la gol la o valoare): altfel mesajul ar aparea la fiecare rand cat se construieste oferta
  if (c.inainte.trim() === "") return curent;
  const acelasiRand = curent !== null && curent.loc === c.loc;
  // randul golit (stergere) sau salvarea fara total: nimic nou; mesajul randului acestuia nu mai are ce spune
  if (gol(c.dupa) || !dupa) return acelasiRand ? null : curent;
  if (acelasiRand) {
    // randul cu mesaj, schimbat din nou: se judeca fata de totalul DINAINTEA saltului - corectarea il inchide,
    // iar daca saltul ramane, mesajul se aduce la zi (valoarea si totalul de la inceput, cele de acum)
    if (curent.fel !== dupa.fel || !peste(prag, curent.baniInainte, dupa.bani)) return null;
    return salt(dupa.fel, curent.baniInainte, dupa.bani, { ...c, inainte: curent.inainte });
  }
  // alt rand: un salt nou il inlocuieste pe cel vechi; o schimbare fara salt il lasa cum e
  if (!inainte || inainte.fel !== dupa.fel || !peste(prag, inainte.bani, dupa.bani)) return curent;
  return salt(dupa.fel, inainte.bani, dupa.bani, c);
}

// textul mesajului, pe bucati (ecranul scoate in evidenta titlul si randul)
// valorile randului, scrise la fel pe amandoua partile sagetii (in casuta, suprafata incarcata din oferta are trei
// zecimale, iar cea scrisa de mana niciuna): ce se masoara (m, mp, ml, kg) cu cel putin doua zecimale - a treia doar
// cand exista -, restul intregi cat sunt amandoua intregi. E doar scriere: nu se calculeaza nimic cu ele.
const MASURATE = new Set(["m", "mp", "ml", "kg"]);
function valoriRand(s: Pick<Salt, "inainte" | "dupa" | "um">): [string, string] {
  const n = [s.inainte, s.dupa].map((t) => (t.trim() === "" ? NaN : Number(t.trim().replace(",", "."))));
  if (n.some((x) => !Number.isFinite(x))) return [s.inainte, s.dupa];
  const intregi = !MASURATE.has(s.um) && n.every((x) => Number.isInteger(x));
  const scrie = (x: number) => x.toLocaleString("ro-RO", { minimumFractionDigits: intregi ? 0 : 2, maximumFractionDigits: intregi ? 0 : 3 });
  return [scrie(n[0]), scrie(n[1])];
}

export function textSalt(s: Salt): { titlu: string; rand: string; sume: string; coada: string | null } {
  const [inainte, dupa] = valoriRand(s);
  return {
    titlu: `${s.fel === "cost" ? "Costul de achiziție" : "Totalul"} a ${s.sens === "crescut" ? "crescut" : "scăzut"} cu ${cuVirgula(String(s.procent))} %`,
    rand: `${s.nume}: ${inainte} → ${dupa} ${s.um}`,
    sume: `${nr(s.baniInainte / 100)} → ${nr(s.baniDupa / 100)} lei`,
    coada: s.fel === "cost" ? "totalul rămâne cel discutat" : null,
  };
}

// „Du-mă la rând”: casuta se gaseste dupa locul ei pe ecran (id-ul liniei se schimba la fiecare salvare); merge pe
// drumul randului cu problema - rubrica se deschide daca era stransa, cursorul ajunge in casuta
export function problemaSalt(s: Salt): Problema {
  return { fel: "incomplet", text: "", rubrica: s.rubrica, selector: `[data-salt-loc="${s.loc.replace(/["\\]/g, "\\$&")}"]` };
}
