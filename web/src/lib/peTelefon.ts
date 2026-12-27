import { useSyncExternalStore } from "react";

// S37 (docs/MODIFICARI-S37.md): ecranul de telefon, sub 720 px - aceeasi margine ca in index.css. La intoarcerea
// telefonului pe lat, ecranele care il folosesc isi schimba asezarea, fara sa piarda ce s-a scris in ele.
const PE_TELEFON = "(max-width: 720px)";

const intreaba = () => (typeof window.matchMedia === "function" ? window.matchMedia(PE_TELEFON) : null);
const urmareste = (schimbat: () => void) => {
  const m = intreaba();
  m?.addEventListener?.("change", schimbat);
  return () => m?.removeEventListener?.("change", schimbat);
};

export const usePeTelefon = () => useSyncExternalStore(urmareste, () => intreaba()?.matches ?? false);
