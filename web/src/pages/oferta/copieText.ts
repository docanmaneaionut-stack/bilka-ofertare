// S33, pasul scurt de dupa oprirea 4 (docs/MODIFICARI-S33.md v1.6, „Decizii la planul S33” pct. 12, (3)): cele doua
// texte de la „Copiază oferta”. De la BUG-36 copia porneste pe cursul si pe lista de preturi de azi (o oferta noua
// nu se naste pe preturi vechi), deci totalul ei poate diferi de al ofertei copiate - textele o spun.

// in meniul „⋯”, sub „Copiază oferta”
export const EXPLICATIE_COPIE = "ofertă nouă cu aceleași produse, la cursul și lista de prețuri de azi";

// in panoul „Copiază <numărul>”, deasupra clientului
export const LAMURIRE_COPIE =
  "Ofertă nouă, cu număr nou, aceleași produse și același fel de a face prețul (ținta, discounturile, prețurile fixe), „În lucru”, fără istoric. Pornește pe cursul și pe lista de prețuri de azi, deci totalul poate diferi de al ofertei copiate. Clientul: același sau altul (vecinul cu un acoperiș asemănător).";
