import { useEffect, useRef, useState } from "react";
import { versiuneaServerului } from "../api";

// Punctul 60.4 (docs/FISA-SERVER.md v1.15): softul instalat pe telefon poate sta deschis zile intregi, pe versiunea cu
// care a fost incarcat. Cand omul revine in el, se intreaba serverul ce versiune are; daca nu mai e cea de la
// incarcare, apare banda. Nu se reincarca niciodata singur (s-ar pierde ce e nesalvat): apasa omul, iar pagina ofertei,
// cu ceva nesalvat, intreaba intai, ca la orice reincarcare (pazaPlecarii). O intrebare fara raspuns nu arata nimic.
export function VersiuneNoua({ reincarca = () => window.location.reload() }: { reincarca?: () => void }) {
  const [noua, setNoua] = useState(false);
  // versiunea de la incarcare: primul raspuns primit
  const deLaIncarcare = useRef<string | null>(null);

  useEffect(() => {
    if (noua) return;
    let seIntreaba = false;
    let oprit = false;
    const intreaba = async () => {
      if (seIntreaba || document.visibilityState !== "visible") return;
      seIntreaba = true;
      const acum = await versiuneaServerului();
      seIntreaba = false;
      if (oprit || acum === null) return;
      if (deLaIncarcare.current === null) deLaIncarcare.current = acum;
      else if (deLaIncarcare.current !== acum) setNoua(true);
    };
    const laRevenire = () => void intreaba();
    void intreaba();
    document.addEventListener("visibilitychange", laRevenire);
    // pe calculator, fereastra acoperita de alta ramane „vizibila”: revenirea se vede doar din focus
    window.addEventListener("focus", laRevenire);
    return () => {
      oprit = true;
      document.removeEventListener("visibilitychange", laRevenire);
      window.removeEventListener("focus", laRevenire);
    };
  }, [noua]);

  if (!noua) return null;
  return (
    <>
      {/* loc gol cat banda, la sfarsitul paginii: banda nu acopera ultimele randuri */}
      <div className="banda-versiune-loc" aria-hidden="true" />
      <div className="banda-versiune" role="status" aria-label="Versiune nouă">
        <span>A apărut o versiune nouă</span>
        <button className="buton secundar" type="button" onClick={reincarca}>
          Reîncarcă
        </button>
      </div>
    </>
  );
}
