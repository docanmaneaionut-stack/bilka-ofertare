-- S33, oprirea 4 (BUG-36; docs/CERERI-BUG-S25.md, docs/MODIFICARI-S33.md „Decizii la planul S33” pct. 11,
-- hotararea 1) - migrarea 33, aditiva: oferta TINE MINTE preturile de baza ale produselor care au fost in ea
-- ("preturiBazaProduse" - { produsId: pret in EUR }). Un produs golit si completat din nou, scos si pus la loc
-- ori intors odata cu cheia invelitorii revine cu pretul lui din oferta; doar produsele care n-au fost niciodata
-- in ea iau pretul listei active. Ofertele existente raman neatinse: coloana e goala la toate (prima salvare a
-- produselor porneste de la liniile pe care le are oferta).
ALTER TABLE "oferta" ADD COLUMN "preturiBazaProduse" JSONB;
