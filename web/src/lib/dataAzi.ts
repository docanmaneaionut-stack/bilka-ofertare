// „Azi”, ca data (AAAA-LL-ZZ), dupa ora Romaniei - nu dupa ora universala: intre miezul noptii si ora 2 (3 vara)
// cele doua nu sunt aceeasi zi (BUG-37). Asa ia ziua si serverul (la „Avans luat”, la fisa soferului, la avize).
// De folosit oriunde un formular propune „azi”.
const ZIUA_RO = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" });

export function aziRo(acum: Date = new Date()): string {
  return ZIUA_RO.format(acum);
}

// Capetele perioadelor gata facute din filtre (BUG-38), tot dupa ora Romaniei: „Luna aceasta” = de la 1 ale lunii
// pana azi; „Anul acesta” = de la 1 ianuarie pana azi.
export function perioadaRo(fel: "luna" | "an", acum: Date = new Date()): { deLa: string; panaLa: string } {
  const azi = aziRo(acum);
  return { deLa: fel === "luna" ? `${azi.slice(0, 7)}-01` : `${azi.slice(0, 4)}-01-01`, panaLa: azi };
}
