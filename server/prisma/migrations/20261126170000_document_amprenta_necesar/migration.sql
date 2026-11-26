-- Migrarea 25 (S30, aditiva; BUG-28 din docs/CERERI-BUG-S25.md, docs/MODIFICARI-S30.md „Decizii la planul S30” pct. 2 si 7):
-- „amprenta” necesarului ofertei, notata pe fiecare formular Bilka la generare (produsele, culorile, cantitatile,
-- randurile lungime x bucati, panotajul, tronsoanele de sipca). La afisare se compara cu amprenta de acum: daca
-- difera, formularul apare „generat pe necesarul vechi”. Formularele generate inainte de aceasta migrare raman
-- fara amprenta (NULL) si nu se marcheaza. Doar ADD COLUMN, nullable; niciun rand existent nu e atins.

-- AlterTable
ALTER TABLE "oferta_document" ADD COLUMN "amprentaNecesar" TEXT;
