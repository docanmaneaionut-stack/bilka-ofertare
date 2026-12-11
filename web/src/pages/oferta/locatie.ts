// S30 (MODIFICAREA M13): locatia lucrarii pe oferta - logica fara ecran. Citirea a ce scrie omul (link sau
// coordonate) si pragul de precizie sunt pe server (ofe/locatie.ts); aici e doar ce se arata.

// "COMANDA" = dupa „Comandat”, locatia corectata pe comanda (de acolo vine doar linkul)
export type LocatieOferta = { url: string; lat: string | null; lng: string | null; sursa: "LINK" | "COORDONATE" | "GPS" | "COMANDA" | null; precizieM: number | null; de: string | null; la: string | null };

const cuMii = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// ce se vede dupa salvare: coordonatele, cand se cunosc, altfel linkul
export const textLocatie = (l: LocatieOferta): string => (l.lat !== null && l.lng !== null ? `${Number(l.lat)}, ${Number(l.lng)}` : l.url);

// de unde vine: „lipită”, „scrisă”, „GPS ± 6 m”
export function etichetaSursa(l: LocatieOferta): string {
  if (l.sursa === "GPS") return `GPS${l.precizieM !== null ? ` ± ${l.precizieM} m` : ""}`;
  if (l.sursa === "COORDONATE") return "scrisă";
  if (l.sursa === "LINK") return "lipită";
  if (l.sursa === "COMANDA") return "de pe comandă";
  return "";
}

// pozitia aparatului, cu precizia ei, cum apare inainte de salvare: „45.69612, 27.18446 · ± 6 m”
export const textPozitie = (p: { lat: number; lng: number; precizieM: number }): string => `${Math.round(p.lat * 1e5) / 1e5}, ${Math.round(p.lng * 1e5) / 1e5} · ± ${cuMii(p.precizieM)} m`;

// peste pragul primit de la server pozitia nu se salveaza (e ghicita din retea, nu vine din GPS): mesajul, sau null
export function preaAproximativa(precizieM: number, pragM: number): string | null {
  if (precizieM <= pragM) return null;
  return `poziție prea aproximativă (± ${cuMii(precizieM)} m) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele`;
}

// browserul da pozitia doar pe adresa securizata (https; localhost conteaza ca securizat)
export function butonLocatie(mediu: { sigur: boolean; areGeolocatie: boolean }): { activ: boolean; explicatie: string | null } {
  if (!mediu.sigur) return { activ: false, explicatie: "„Ia locația de aici” lucrează doar pe adresă securizată (https) — de când softul e pe roofdata.ro. Până atunci lipește linkul de hartă sau scrie coordonatele citite de pe telefon." };
  if (!mediu.areGeolocatie) return { activ: false, explicatie: "Browserul acesta nu poate da poziția aparatului. Lipește linkul de hartă sau scrie coordonatele citite de pe telefon." };
  return { activ: true, explicatie: null };
}

// de ce n-a venit pozitia (codurile browserului: 1 = permisiune refuzata, 2 = pozitie indisponibila, 3 = timp depasit)
export function mesajGeolocatie(cod: number): string {
  if (cod === 1) return "Browserul nu a dat poziția: permisiunea pentru locație e refuzată. Permite locația pentru această pagină (din setările browserului) sau scrie coordonatele citite de pe telefon.";
  if (cod === 3) return "Poziția n-a venit într-un minut. Mai încearcă afară, sub cer liber (prima citire a GPS-ului durează), sau scrie coordonatele.";
  return "Aparatul nu a putut afla poziția (fără GPS și fără internet nu are de unde). Scrie coordonatele citite de pe telefon sau lipește linkul de hartă.";
}
