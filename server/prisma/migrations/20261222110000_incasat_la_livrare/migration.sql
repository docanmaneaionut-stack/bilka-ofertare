-- S32, oprirea 1 (MODIFICAREA M22; docs/MODIFICARI-S32.md v1.3, „Decizii la planul S32” pct. 5) - migrarea 30, aditiva:
-- pe lista de optiuni, bifa „se incaseaza la livrare” (doar randurile listei "metoda_plata" o folosesc):
-- true = da, false = nu, NULL = necompletat. Nimic nu se sterge si nimic nu se rescrie; randurile existente
-- raman necompletate pana le completeaza Admin general (sau incarcarea de pornire, pe o baza noua).
ALTER TABLE "optiune_lista" ADD COLUMN "incasatLaLivrare" BOOLEAN;
