import { dataRo } from "../../api";
import { lei, textRo } from "../../lib/numere";

// S32 (M15): textele si micile reguli fara ecran ale ciornei (componentele sunt in Ciorna.tsx)

// randul de lamurire care tine locul statusurilor (dupa „Fără client, fără număr;” scris apasat)
export const LAMURIRE_CIORNA =
  "nu e în lista de oferte. Statusurile, PDF-urile și formularele Bilka apar după „Treci la ofertă”.";
export const DUPA_TRECERE = "după „Treci la ofertă”";

// cand a fost inceputa: azi cu ora, altfel data
export function candInceputa(iso: string, acum: Date = new Date()): string {
  const d = new Date(iso);
  const aceeasiZi =
    d.getFullYear() === acum.getFullYear() &&
    d.getMonth() === acum.getMonth() &&
    d.getDate() === acum.getDate();
  return aceeasiZi
    ? `azi, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : dataRo(d);
}

// intrebarea dinaintea stergerii spune ce se sterge: pentru cine e si ce contine
export function intrebareStergere(c: {
  pentruCine: string | null;
  continut: string | null;
}): string {
  // (continutul vine de la server cu punct zecimal: pe ecran, cu virgula - ca in lista de oferte)
  const ce = [c.pentruCine, c.continut ? textRo(c.continut) : null].filter(Boolean).join(" · ");
  return ce ? `Ștergi ciorna (${ce})?` : "Ștergi ciorna?";
}

// „Decizii la planul S32” pct. 8: dupa „Treci la ofertă”, cand totalul pe data si cursul zilei difera de cel din
// ciorna, oferta o spune o data, sus (pretul spus la telefon era cel din ciorna). Acelasi total sau ciorna fara
// total = nimic de spus. S33 (BUG-36, „Decizii la planul S33” pct. 11): la trecere oferta porneste si pe lista
// de preturi activa - mentiunea spune ce s-a schimbat (cursul, lista de preturi sau amandoua).
export function textTrecere(t: { totalCiornaLei: string | null; totalLei: string | null; cursSchimbat?: boolean; listaSchimbata?: boolean }): string | null {
  if (t.totalCiornaLei === null || t.totalLei === null) return null;
  const diferenta = Math.round((Number(t.totalLei) - Number(t.totalCiornaLei)) * 100) / 100;
  if (!Number.isFinite(diferenta) || diferenta === 0) return null;
  const pe = !t.listaSchimbata ? "pe cursul de azi" : t.cursSchimbat ? "pe cursul și lista de prețuri de azi" : "pe lista de prețuri de azi";
  return `Totalul din ciornă era ${lei(t.totalCiornaLei)}; ${pe} e ${lei(t.totalLei)} (${diferenta > 0 ? "+" : "−"}${lei(Math.abs(diferenta))}).`;
}

// S33, pasul scurt de dupa oprirea 4 („Decizii la planul S33” pct. 12, (1)): fereastra „Treci la ofertă” arata si
// totalul de DUPA trecere, inainte de confirmare - „(totalul: 15.266,81 → 16.961,86 lei, +1.695,05 lei)”. null =
// nimic de aratat in plus (un total lipseste sau cele doua sunt egale): randul ramane cu totalul din ciorna.
export function totaluriLaTrecere(totalCiornaLei: string | null, totalDupaLei: string | null | undefined): { inainte: string; dupa: string; diferenta: string } | null {
  if (totalCiornaLei === null || totalDupaLei === null || totalDupaLei === undefined) return null;
  const diferenta = Math.round((Number(totalDupaLei) - Number(totalCiornaLei)) * 100) / 100;
  if (!Number.isFinite(diferenta) || diferenta === 0) return null;
  return { inainte: lei(totalCiornaLei).replace(/ lei$/, ""), dupa: lei(totalDupaLei), diferenta: `${diferenta > 0 ? "+" : "−"}${lei(Math.abs(diferenta))}` };
}
