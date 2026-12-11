-- Migrarea 26 (S30, a doua oprire; aditiva; MODIFICAREA M13 din docs/MODIFICARI-S30.md, FISA-NOTITE-SCHITA §3):
-- locatia lucrarii se salveaza pe OFERTA, langa adresa lucrarii. Sapte coloane noi, toate nullable: linkul de
-- harta (lipit sau facut de soft din coordonate), coordonatele cand se cunosc (5 zecimale, cam un metru), de
-- unde vine (LINK / COORDONATE / GPS), precizia pozitiei luate cu „Ia locația de aici” (metri), cine si cand a
-- pus-o. La „Comandat” linkul trece pe comanda, in coloana existenta "comanda"."locatieUrl" (S23, migrarea 19).
-- Doar ADD COLUMN; niciun rand existent nu e atins - ofertele de pana acum raman fara locatie.

-- AlterTable
ALTER TABLE "oferta" ADD COLUMN     "locatieUrl" TEXT,
ADD COLUMN     "locatieLat" DECIMAL(8,5),
ADD COLUMN     "locatieLng" DECIMAL(8,5),
ADD COLUMN     "locatieSursa" TEXT,
ADD COLUMN     "locatiePrecizieM" INTEGER,
ADD COLUMN     "locatieDeNume" TEXT,
ADD COLUMN     "locatieLa" TIMESTAMP(3);
