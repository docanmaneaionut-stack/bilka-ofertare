// Datele de proba (docs/FISA-SERVER.md, cap. 4): doua firme de proba, conturi pe roluri, catalogul Bilka, cinci
// oferte-model si oferta lunga a probei - intr-o baza GOALA, cu migrarile aplicate. Niciun rand din datele reale.
// Folosire, din server/:  npm run date-de-proba
// Setari, din mediul comenzii: DATABASE_URL, DATE_DIR (in afara productiei, amandoua cu „test” in nume);
//   PROBA_PAROLA          - parola contului de masuratoare (agent1@proba.local); nu se afiseaza
//   PROBA_FISIER_PAROLE   - un fisier NOU (cale intreaga) in care se scriu parolele de inceput ale conturilor
//   PROBA_ADMIN_EMAIL     - e-mailul contului de proba al lui Ionut (implicit admin-general@proba.local)
// Ce face si cand refuza: scripts/proba/dateDeProba.ts.
import { EroareDateDeProba, creeazaDateleDeProba, inchideDateleDeProba } from "./proba/dateDeProba.js";

let cod = 0;
try {
  await creeazaDateleDeProba({ parolaMasuratoare: process.env.PROBA_PAROLA || null, fisierParole: process.env.PROBA_FISIER_PAROLE || null, emailAdmin: process.env.PROBA_ADMIN_EMAIL || null });
} catch (e) {
  cod = 1;
  if (e instanceof EroareDateDeProba) console.error(`Refuzat: ${e.message}`);
  else console.error(e);
} finally {
  await inchideDateleDeProba().catch(() => undefined);
}
process.exit(cod);
