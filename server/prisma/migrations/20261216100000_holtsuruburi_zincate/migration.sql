-- Migrarea 27 (S31, prima oprire; aditiva; MODIFICAREA M20 din docs/MODIFICARI-S31.md, „Decizii la planul S31” pct. 3):
-- la invelitoarea zincata, holtsuruburile sunt cele zincate. Regula sta in date, in doua coloane noi, nullable:
--   1. "lista_implicita_oferta"."finisaj" - randul cu finisajul completat ia locul randului cu acelasi numar de
--      ordine atunci cand sectiunea are finisajul acela; NULL = la orice finisaj (toate randurile de pana acum);
--   2. "corespondenta_formular_bilka"."doarFinisaj" - produsul are loc pe formular doar cand formularul are
--      finisajul acesta (holtsuruburile zincate: doar pe un formular zincat); NULL = pe orice formular.
-- Doar ADD COLUMN; niciun rand existent nu e atins.

-- AlterTable
ALTER TABLE "lista_implicita_oferta" ADD COLUMN     "finisaj" TEXT;

-- AlterTable
ALTER TABLE "corespondenta_formular_bilka" ADD COLUMN     "doarFinisaj" TEXT;
