-- S32 (MODIFICAREA M15; docs/MODIFICARI-S32.md, „Decizii la planul S32” pct. 3 si 7) - migrarea 31, aditiva:
-- ciorna = oferta salvata cu semnul "ciorna" (numar tehnic, client tehnic), in afara listei de oferte pana la
-- „Treci la ofertă”; "ciornaStearsaLa" = „Șterge ciorna” (nimic nu se sterge din baza); "ciornaPentruCine" =
-- „Pentru cine e”, text scurt, optional. Ofertele existente raman neatinse: "ciorna" = false la toate.
ALTER TABLE "oferta" ADD COLUMN "ciorna" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "ciornaStearsaLa" TIMESTAMP(3),
ADD COLUMN "ciornaPentruCine" TEXT;
