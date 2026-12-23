import type { InputHTMLAttributes } from "react";

// Casuta de cantitate (S25, BUG-8): o singura componenta pentru toate cantitatile din
// editor (rubrici, panotaj, zona B, speciale, lungimi, sipca). Textul din casuta nu e
// rescris niciodata cat scrii: ramane exact ce ai tastat (cifre, cel mult o virgula sau
// un punct la zecimale); parsarea la numar se face separat, la trimiterea spre server
// ("1,5" si "1.5" dau acelasi numar). Nu are stare proprie si nu-si schimba identitatea
// la tastare - randul care o contine trebuie sa aiba o cheie stabila (cauza BUG-8).
// Atributele de navigare (data-grup / data-rand / data-camp) le folosesc tastatura.ts.

export type PropsCasutaCantitate = {
  value: string;
  onChange: (text: string) => void;
  // zecimal (cantitati, lungimi, mp) sau intreg (bucati)
  tip?: "zecimal" | "intreg";
  eticheta: string;
  disabled?: boolean;
  placeholder?: string;
  latime?: number | string;
  // navigarea cu Enter / sageti (tastatura.ts): grupul (sectiunea / blocul), randul, campul
  grup?: string;
  rand?: number;
  camp?: string;
  className?: string;
  style?: InputHTMLAttributes<HTMLInputElement>["style"];
  autoFocus?: boolean;
  // S33 (M21 d): casuta e o cantitate care muta totalul - numele randului si unitatea, pentru mesajul de salt
  // („Coamă mică: 14 → 140 buc”); "loc" = locul ei pe ecran, cand nu are grup / rand / camp. Zona B nu il da.
  salt?: { nume: string; um: string; loc?: string };
};

const ZECIMAL = /^\d*([.,]\d*)?$/;
const INTREG = /^\d*$/;

export function textCantitateValid(text: string, tip: "zecimal" | "intreg"): boolean {
  return (tip === "intreg" ? INTREG : ZECIMAL).test(text);
}

// S29b: textul scris si neterminat („5,”, „,5”, „.”) - serverul l-ar refuza; casuta se marcheaza singura, dar
// abia la iesirea din ea (stilul ".neterminata:not(:focus)"), nu la fiecare tasta
const TERMINAT = /^\d+([.,]\d+)?$/;
export function textNeterminat(text: string): boolean {
  return text.trim() !== "" && !TERMINAT.test(text.trim());
}

// numarul din textul casutei (virgula sau punct), pentru calcule locale; NaN daca e gol / invalid
export function numarDinText(text: string): number {
  const t = text.trim().replace(",", ".");
  return t === "" ? Number.NaN : Number(t);
}

export function CasutaCantitate({ value, onChange, tip = "zecimal", eticheta, disabled, placeholder, latime, grup, rand, camp, className, style, autoFocus, salt }: PropsCasutaCantitate) {
  return (
    <input
      type="text"
      inputMode={tip === "intreg" ? "numeric" : "decimal"}
      value={value}
      onChange={(e) => {
        const text = e.target.value;
        if (textCantitateValid(text, tip)) onChange(text);
      }}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={eticheta}
      className={`casuta-cantitate${textNeterminat(value) ? " neterminata" : ""}${className ? ` ${className}` : ""}`}
      style={latime !== undefined ? { width: latime, ...style } : style}
      data-grup={grup}
      data-rand={rand}
      data-camp={camp}
      data-salt-loc={salt ? (salt.loc ?? `${grup ?? ""}:${rand ?? ""}:${camp ?? ""}`) : undefined}
      data-salt-nume={salt?.nume}
      data-salt-um={salt?.um}
      autoFocus={autoFocus}
    />
  );
}
