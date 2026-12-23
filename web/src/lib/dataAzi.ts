// „Azi”, ca data (AAAA-LL-ZZ), dupa ora Romaniei - nu dupa ora universala: intre miezul noptii si ora 2 (3 vara)
// cele doua nu sunt aceeasi zi (BUG-37). Asa ia ziua si serverul (la „Avans luat”, la fisa soferului, la avize).
// De folosit oriunde un formular propune „azi”.
const ZIUA_RO = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" });

export function aziRo(acum: Date = new Date()): string {
  return ZIUA_RO.format(acum);
}
