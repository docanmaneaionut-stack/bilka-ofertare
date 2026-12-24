import { creeazaApp } from "./app.js";
import { env } from "./env.js";
import { pornestePlanificatorCurs } from "./modules/curs/serviciu.js";
import { TERMEN_OPRIRE_MS, pasiiDeOprire, pregatesteOprirea } from "./oprire.js";
import { citesteVersiunea } from "./versiune.js";

const app = creeazaApp();
let planificator: NodeJS.Timeout | null = null;

const server = app.listen(env.port, () => {
  console.log(env.productie ? `Server pornit pe portul ${env.port} (producție, versiunea ${citesteVersiunea().commit})` : `Server pornit pe portul ${env.port}`);
  // cursul BNR: la pornire si zilnic dupa 13:00 (FISA-OFERTARE 11.8)
  planificator = pornestePlanificatorCurs();
});

// S34 (FISA-SERVER P7): oprirea curata. La semnalul de oprire serverul termina cererile in curs (cel mult 20 s),
// apoi inchide planificatorul cursului, Chrome-ul de PDF, sesiunile si baza. Un al doilea semnal nu schimba nimic.
const opreste = pregatesteOprirea(server, pasiiDeOprire({ planificator: () => planificator }));
for (const semnal of ["SIGTERM", "SIGINT"] as const) {
  process.on(semnal, () => {
    // plasa: daca ceva ramane agatat la inchidere, procesul tot se opreste
    setTimeout(() => process.exit(1), TERMEN_OPRIRE_MS + 10_000).unref();
    void opreste(semnal).then(() => process.exit(0));
  });
}
