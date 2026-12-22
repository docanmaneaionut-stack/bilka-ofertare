-- Migrarea 29 (S31, oprirea 4; aditiva; MODIFICARILE M16 si M17 din docs/MODIFICARI-S31.md, „Decizii la planul S31”
-- pct. 10, 11 si 16): metoda de plata si felul incasarii. Trei coloane noi, nullable:
--   1. "comanda"."metodaPlata" - cum plateste clientul ce a ramas de platit (o valoare din lista de referinta
--      "metoda_plata"); optionala, pusa la „Comandat” sau dupa, cu istoric; NULL = fara metoda (comenzile de pana acum);
--   2. "comanda_incasare"."metodaPlata" - metoda aleasa pe fiecare suma incasata; NULL = incasarile de pana acum;
--   3. "comanda_incasare"."fel" - felul incasarii: AVANS, PLATA_PARTIALA sau REST_DE_PLATA (cele trei sunt fixe);
--      NULL = fara fel, doar cu textul „ce reprezinta” (toate incasarile de pana acum).
-- Doar ADD COLUMN; niciun rand existent nu e atins.

-- AlterTable
ALTER TABLE "comanda" ADD COLUMN     "metodaPlata" TEXT;

-- AlterTable
ALTER TABLE "comanda_incasare" ADD COLUMN     "metodaPlata" TEXT,
ADD COLUMN     "fel" TEXT;
