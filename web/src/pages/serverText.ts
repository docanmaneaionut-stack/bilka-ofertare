import type { LocCopii, StareServer } from "../api";

// S34 (docs/FISA-SERVER.md, cap. 4, M3): textele paginii „Server și copii” — mărimi, durate și momente scrise
// românește; fără calcule de business (ce e „veche” hotărăște serverul).

export const TEXT_FARA_COPII = "Pe această instalare copiile automate nu sunt pornite.";
export const TEXT_COPIE_VECHE = "● mai veche de 36 de ore";

export const NUME_LOC: Record<LocCopii["loc"], string> = {
  1: "Locul 1 — pe server",
  2: "Locul 2 — calculatorul din birou",
  3: "Locul 3 — al treilea loc",
};

const virgula = (n: number, zecimale: number) => n.toFixed(zecimale).replace(".", ",");

export function marimeText(octeti: number): string {
  const KB = 1024;
  const MB = KB * 1024;
  const GB = MB * 1024;
  if (octeti >= GB) return `${virgula(octeti / GB, 1)} GB`;
  if (octeti >= MB) return `${virgula(octeti / MB, 1)} MB`;
  return `${Math.ceil(octeti / KB)} KB`;
}

// „1 zi”, „3 zile”, „20 de zile”
function cate(n: number, unu: string, multe: string): string {
  if (n === 1) return `1 ${unu}`;
  const rest = n % 100;
  return rest >= 1 && rest <= 19 ? `${n} ${multe}` : `${n} de ${multe}`;
}

// cele două unități mari: zile și ore, ore și minute, sau doar minute
export function durataText(ms: number): string {
  const minute = Math.floor(ms / 60_000);
  if (minute < 1) return "sub un minut";
  const zile = Math.floor(minute / 1440);
  const ore = Math.floor((minute % 1440) / 60);
  const min = minute % 60;
  const parti = zile > 0 ? [cate(zile, "zi", "zile"), ore > 0 ? cate(ore, "oră", "ore") : ""] : ore > 0 ? [cate(ore, "oră", "ore"), min > 0 ? cate(min, "minut", "minute") : ""] : [cate(min, "minut", "minute")];
  return parti.filter(Boolean).join(" și ");
}

// ziua și ora din România, oricare ar fi fusul aparatului: „24.12.2026, 03:00”
export function momentText(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
}

export function catTimpText(iso: string, acum: Date): string {
  return `acum ${durataText(Math.max(0, acum.getTime() - new Date(iso).getTime()))}`;
}

export function versiuneText(v: StareServer["versiune"]): string {
  return v.data ? `${v.commit} · ${momentText(v.data)}` : `${v.commit} (instalare de lucru, fără versiune împachetată)`;
}

export function copieReusitaText(loc: LocCopii, acum: Date): string {
  const c = loc.ultimaReusita;
  return c ? `${momentText(c.cand)} · ${marimeText(c.marimeOcteti)} · ${catTimpText(c.cand, acum)}` : "Nicio copie până acum.";
}

export function copieEsuataText(loc: LocCopii, acum: Date): string | null {
  return loc.ultimaEsuata ? `Ultima copie a eșuat: ${momentText(loc.ultimaEsuata.cand)} (${catTimpText(loc.ultimaEsuata.cand, acum)}).` : null;
}
