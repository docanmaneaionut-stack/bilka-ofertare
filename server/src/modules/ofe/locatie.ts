// S30 (MODIFICAREA M13; docs/MODIFICARI-S30.md v1.5, FISA-NOTITE-SCHITA §3): locatia lucrarii, pe oferta.
// Aici e doar citirea a ce scrie omul - fara baza de date: un link de harta (doar http / https) sau coordonate,
// in cele trei scrieri (cu punct, cu virgula zecimala, cu grade-minute-secunde). Din coordonate softul face el
// linkul de harta; dintr-un link lipit NU se ghicesc coordonate (in linkurile de harta ele arata adesea centrul
// ecranului, nu acul). Pragul de precizie al pozitiei luate cu „Ia locația de aici” sta AICI, intr-un singur loc.

// peste atat (in metri), pozitia data de aparat nu se salveaza: e ghicita din retea, nu vine din GPS
export const PRAG_PRECIZIE_M = 100;

export type SursaLocatie = "LINK" | "COORDONATE" | "GPS";
export const ETICHETA_SURSA: Record<SursaLocatie, string> = { LINK: "lipită", COORDONATE: "scrisă", GPS: "GPS" };

const LUNGIME_MAXIMA_LINK = 2000;
// Romania, cu o margine: in afara ei coordonatele se salveaza, dar cu avertizare
const ROMANIA = { latMin: 43.5, latMax: 48.4, lngMin: 20.2, lngMax: 29.8 };
const inRomania = (lat: number, lng: number) => lat >= ROMANIA.latMin && lat <= ROMANIA.latMax && lng >= ROMANIA.lngMin && lng <= ROMANIA.lngMax;

// 5 zecimale = cam un metru; atat tine softul si atat pune in link
const rotund = (n: number) => Math.round(n * 1e5) / 1e5;
const valide = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
const numar = (text: string) => Number(text.replace(",", "."));
const semn = (litera: string | undefined) => (litera && /[SWV]/i.test(litera) ? -1 : 1);
const eLongitudine = (litera: string | undefined) => Boolean(litera && /[EWV]/i.test(litera));

export const textCoordonate = (lat: number | string, lng: number | string): string => `${Number(lat)}, ${Number(lng)}`;
export const linkDinCoordonate = (lat: number, lng: number): string => `https://www.google.com/maps?q=${rotund(lat)},${rotund(lng)}`;

// perechea (latitudine, longitudine) dintr-un text scris de mana, sau null cand textul nu e o pereche valida
export function citesteCoordonate(text: string): { lat: number; lng: number } | null {
  const t = text
    .trim()
    .replace(/[′’‘`´]/g, "'")
    .replace(/[″”“]/g, '"')
    .replace(/º/g, "°");
  if (!t) return null;

  // grade, minute, secunde - cum le arata hartile: 45°41'46.0"N 27°11'04.1"E
  if (t.includes("°") && t.includes("'")) {
    // litera emisferei sta fie inaintea fiecarei valori („N 45°…”), fie dupa ea („45°…N”) - dupa cum incepe textul
    const VALOARE = String.raw`(\d{1,3})\s*°\s*(\d{1,2})\s*'\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|'')?`;
    const inainte = /^[NSEWV]/i.test(t);
    const GMS = new RegExp(inainte ? String.raw`([NSEWV])\s*${VALOARE}` : String.raw`${VALOARE}\s*([NSEWV])?`, "gi");
    const parti = [...t.matchAll(GMS)];
    if (parti.length !== 2) return null;
    if (t.replace(GMS, "").replace(/[\s,;]/g, "") !== "") return null;
    const valori = parti.map((p) => {
      const [litera, g, m, sec] = inainte ? [p[1], p[2], p[3], p[4]] : [p[4], p[1], p[2], p[3]];
      const [grade, minute, secunde] = [Number(g), Number(m), numar(sec)];
      if (minute >= 60 || secunde >= 60) return null;
      return { valoare: semn(litera) * (grade + minute / 60 + secunde / 3600), litera: litera as string | undefined };
    });
    if (!valori[0] || !valori[1]) return null;
    const [a, b] = eLongitudine(valori[0].litera) && !eLongitudine(valori[1].litera) ? [valori[1], valori[0]] : [valori[0], valori[1]];
    const [lat, lng] = [rotund(a.valoare), rotund(b.valoare)];
    return valide(lat, lng) ? { lat, lng } : null;
  }

  // zecimal: „45.69612, 27.18446”, „45,69612 27,18446”, cu sau fara N / E si semnul de grade
  const litere = [...t.matchAll(/(?<![\p{L}\d])[NSEWV](?![\p{L}\d])/giu)].map((m) => m[0]);
  const faraLitere = t.replace(/(?<![\p{L}\d])[NSEWV](?![\p{L}\d])/giu, " ").replace(/°/g, " ");
  const numere = [...faraLitere.matchAll(/-?\d+(?:[.,]\d+)?/g)].map((m) => m[0]);
  if (numere.length !== 2) return null;
  if (faraLitere.replace(/-?\d+(?:[.,]\d+)?/g, "").replace(/[\s,;]/g, "") !== "") return null;
  if (litere.length !== 0 && litere.length !== 2) return null;
  let [lat, lng] = [semn(litere[0]) * numar(numere[0]), semn(litere[1]) * numar(numere[1])];
  if (eLongitudine(litere[0]) && !eLongitudine(litere[1])) [lat, lng] = [lng, lat];
  [lat, lng] = [rotund(lat), rotund(lng)];
  return valide(lat, lng) ? { lat, lng } : null;
}

// avertizarea (nu opreste salvarea) cand perechea pica in afara Romaniei; null cand e in tara
export function avertizareInAfaraRomaniei(lat: number, lng: number): string | null {
  if (inRomania(lat, lng)) return null;
  return `Coordonatele ${textCoordonate(lat, lng)} sunt în afara României — verifică-le.${inRomania(lng, lat) ? " Poate latitudinea și longitudinea sunt inversate (întâi latitudinea, cea cu 43–48)." : ""}`;
}

export const MESAJ_NICI_LINK_NICI_COORDONATE = "Locația: lipește un link de hartă care începe cu http:// sau https://, sau scrie coordonatele (de exemplu 45.69612, 27.18446)";

export type LocatieCitita = { fel: "link"; url: string } | { fel: "coordonate"; lat: number; lng: number; url: string; avertizare: string | null } | { fel: "refuz"; mesaj: string };

// ce a scris omul in campul „link de hartă sau coordonate”
export function interpreteazaLocatia(text: string): LocatieCitita {
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) {
    if (!/^https?:\/\/\S+$/i.test(t)) return { fel: "refuz", mesaj: "Locația: linkul de hartă nu poate conține spații — lipește-l întreg, cum l-ai primit" };
    if (t.length > LUNGIME_MAXIMA_LINK) return { fel: "refuz", mesaj: "Locația: linkul de hartă e prea lung" };
    return { fel: "link", url: t };
  }
  const c = citesteCoordonate(t);
  if (!c) return { fel: "refuz", mesaj: MESAJ_NICI_LINK_NICI_COORDONATE };
  return { fel: "coordonate", lat: c.lat, lng: c.lng, url: linkDinCoordonate(c.lat, c.lng), avertizare: avertizareInAfaraRomaniei(c.lat, c.lng) };
}

const cuMii = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// pozitia data de aparat („Ia locația de aici”): valida si destul de precisa, sau refuzul cu motivul lui
export function verificaPozitia(gps: { lat: number; lng: number; precizieM: number }): { ok: true; lat: number; lng: number; precizieM: number; url: string; avertizare: string | null } | { ok: false; mesaj: string } {
  if (!valide(gps.lat, gps.lng) || !Number.isFinite(gps.precizieM) || gps.precizieM < 0) return { ok: false, mesaj: "Locația: poziția primită de la aparat nu e validă" };
  if (gps.precizieM > PRAG_PRECIZIE_M) return { ok: false, mesaj: `poziție prea aproximativă (± ${cuMii(gps.precizieM)} m) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele` };
  const [lat, lng] = [rotund(gps.lat), rotund(gps.lng)];
  return { ok: true, lat, lng, precizieM: Math.round(gps.precizieM), url: linkDinCoordonate(lat, lng), avertizare: avertizareInAfaraRomaniei(lat, lng) };
}

// cum se scrie o locatie in istoric si pe ecran: „45.69612, 27.18446 · GPS ± 6 m”, „https://… · lipită”
export function descriereLocatie(l: { url: string | null; lat: { toString(): string } | null; lng: { toString(): string } | null; sursa: string | null; precizieM: number | null }): string | null {
  if (!l.url) return null;
  const ce = l.lat !== null && l.lng !== null ? textCoordonate(l.lat.toString(), l.lng.toString()) : l.url;
  const sursa = l.sursa === "GPS" ? `GPS${l.precizieM !== null ? ` ± ${l.precizieM} m` : ""}` : l.sursa === "COORDONATE" ? ETICHETA_SURSA.COORDONATE : l.sursa === "LINK" ? ETICHETA_SURSA.LINK : null;
  return sursa ? `${ce} · ${sursa}` : ce;
}

// campurile locatiei de pe o oferta - cum se duc, neschimbate, in alta oferta a aceleiasi lucrari
// (varianta, completarea, copia care pastreaza clientul): locatia merge cu adresa lucrarii
export interface CampuriLocatie {
  locatieUrl: string | null;
  locatieLat: { toString(): string } | null;
  locatieLng: { toString(): string } | null;
  locatieSursa: string | null;
  locatiePrecizieM: number | null;
  locatieDeNume: string | null;
  locatieLa: Date | null;
}
export function locatiaDe<T extends CampuriLocatie>(o: T): Pick<T, keyof CampuriLocatie> {
  return { locatieUrl: o.locatieUrl, locatieLat: o.locatieLat, locatieLng: o.locatieLng, locatieSursa: o.locatieSursa, locatiePrecizieM: o.locatiePrecizieM, locatieDeNume: o.locatieDeNume, locatieLa: o.locatieLa };
}
export const FARA_LOCATIE = { locatieUrl: null, locatieLat: null, locatieLng: null, locatieSursa: null, locatiePrecizieM: null, locatieDeNume: null, locatieLa: null } as const;

// locatia pe care o ia o COMPLETARE: a ofertei initiale; daca aceea e deja comandata - cea de pe comanda
// (intreaga, cu coordonate, cand comanda o are neschimbata; altfel doar linkul corectat acolo, sau nimic)
export function locatiaPentruCompletare<T extends CampuriLocatie & { status: string }>(initiala: T, comanda: { locatieUrl: string | null } | null, cine: string): Pick<T, keyof CampuriLocatie> | (typeof FARA_LOCATIE) | { locatieUrl: string; locatieLat: null; locatieLng: null; locatieSursa: SursaLocatie; locatiePrecizieM: null; locatieDeNume: string; locatieLa: Date } {
  if (initiala.status !== "COMANDAT" || !comanda) return locatiaDe(initiala);
  if (!comanda.locatieUrl) return FARA_LOCATIE;
  if (comanda.locatieUrl === initiala.locatieUrl) return locatiaDe(initiala);
  return { locatieUrl: comanda.locatieUrl, locatieLat: null, locatieLng: null, locatieSursa: "LINK", locatiePrecizieM: null, locatieDeNume: cine, locatieLa: new Date() };
}
