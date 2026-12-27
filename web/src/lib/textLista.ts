// S37 (docs/MODIFICARI-S37.md, „Greșeli de afișare”): texte venite gata facute de pe server, curatate doar pe ecran -
// ce e scris in baza de date si in documente nu se schimba.

// pct. 3: „Iberic · mat 0,50 · · 180 mp” (invelitoarea fara culoare) - bucata goala nu lasa punct in urma
export const faraBucatiGoale = (text: string) =>
  text
    .split("·")
    .map((b) => b.trim())
    .filter(Boolean)
    .join(" · ");

// pct. 4: „T8 T8 perete 9010 …” (modelul, apoi varianta care incepe cu el) - „T8 perete 9010 …”. Doar la rezumatul facut
// de soft: cel scris de om, la comenzile manuale, se arata cum e.
export const faraModelDublat = (rezumat: string) => rezumat.replace(/(^| \+ |; )(\S+(?: \S+)?) \2(?= |$)/g, "$1$2");
