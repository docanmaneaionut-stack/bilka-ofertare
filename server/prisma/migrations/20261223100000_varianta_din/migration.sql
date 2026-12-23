-- S33, oprirea 2 (MODIFICAREA M21 b; docs/MODIFICARI-S33.md, „Decizii la planul S33” pct. 2 si 3) - migrarea 32,
-- aditiva: oferta tine minte DIN CE VARIANTA a fost facuta ("variantaDinId" - legatura spre oferta de baza, pusa
-- de „Creează variantă” de acum inainte). Pe ea sta comparatia „Față de varianta N”. Ofertele si variantele
-- existente raman neatinse: coloana e goala la toate (variantele vechi se compara cu varianta dinainte, N-1).
ALTER TABLE "oferta" ADD COLUMN "variantaDinId" TEXT;

CREATE INDEX "oferta_variantaDinId_idx" ON "oferta"("variantaDinId");

ALTER TABLE "oferta" ADD CONSTRAINT "oferta_variantaDinId_fkey" FOREIGN KEY ("variantaDinId") REFERENCES "oferta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
