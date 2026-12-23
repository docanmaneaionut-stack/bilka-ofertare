import type { AtentionarePreturi } from "../../api";
import { Mesaj } from "../../components/ui";
import { textPreturiVechi } from "./preturiVechiText";

// S33, oprirea 4 - BUG-36: atentionarea „⚠ prețuri vechi” din fila „Prețuri și documente” (textele si regula
// lor: preturiVechiText.ts). Butonul „recalculează” doar cat oferta e „În lucru” - pe celelalte, acelasi text.
export function PreturiVechi({ atentionare, cuButon, lucru, onRecalculeaza }: { atentionare: AtentionarePreturi | null; cuButon: boolean; lucru: boolean; onRecalculeaza: () => void }) {
  if (!atentionare) return null;
  const t = textPreturiVechi(atentionare);
  if (!t.cate && !t.faraPret && !t.dezactivate) return null;
  return (
    <Mesaj tip="avertizare">
      {t.cate && (
        <>
          ⚠ prețuri vechi: <strong>{t.cate}</strong> {t.rest}{" "}
          {cuButon && (
            <button className="buton secundar mic" type="button" disabled={lucru} onClick={onRecalculeaza}>
              recalculează
            </button>
          )}
        </>
      )}
      {t.faraPret && <div className="rand-preturi-vechi">{t.faraPret}</div>}
      {t.dezactivate && <div className="rand-preturi-vechi">{t.dezactivate}</div>}
    </Mesaj>
  );
}
