-- Migrarea 28 (S31, oprirea 3; aditiva; M21 (c) din docs/MODIFICARI-S31.md v1.8, sectiunea „M21 (c)”, si „Decizii
-- la planul S31” pct. 14): totalul final scris pe un PDF de oferta la generare (cel de plata, in lei, asa cum
-- apare pe document). In lista de documente, la un PDF „generat pe oferta veche” (BUG-32), se arata langa marcaj:
-- „pe document: 14.200,00 lei · acum: 16.040,00 lei (+1.840,00 lei · +13 %)”. Documentele generate inainte de
-- aceasta migrare si cele fara total raman cu NULL si nu primesc nimic in plus.
-- Doar ADD COLUMN, nullable; niciun rand existent nu e atins.

-- AlterTable
ALTER TABLE "oferta_document" ADD COLUMN "totalLaGenerare" DECIMAL(14,2);
