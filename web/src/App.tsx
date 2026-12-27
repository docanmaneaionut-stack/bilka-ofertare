import { createContext, useContext, useEffect, useState } from "react";
import { createBrowserRouter, Link, Navigate, Route, RouterProvider, Routes } from "react-router-dom";
import { logout, obtineUtilizatorCurent, type Utilizator } from "./api";
import { Login } from "./pages/Login";
import { ZonaTehnica } from "./pages/ZonaTehnica";
import { Compartimente } from "./pages/Compartimente";
import { CompartimentDetaliu } from "./pages/CompartimentDetaliu";
import { Produse } from "./pages/Produse";
import { ProdusFormular } from "./pages/ProdusFormular";
import { TabelReferinta } from "./pages/TabelReferinta";
import { ListePret } from "./pages/ListePret";
import { ListaDetaliu } from "./pages/ListaDetaliu";
import { Import } from "./pages/Import";
import { ImportPropunere } from "./pages/ImportPropunere";
import { Firme } from "./pages/Firme";
import { Utilizatori } from "./pages/Utilizatori";
import { Export } from "./pages/Export";
import { CalculProba } from "./pages/CalculProba";
import { CursBnr } from "./pages/CursBnr";
import { ServerSiCopii } from "./pages/ServerSiCopii";
import { Ofertare } from "./pages/Ofertare";
import { Oferte } from "./pages/Oferte";
import { Comenzi } from "./pages/Comenzi";
import { Paleti } from "./pages/Paleti";
import { FisaSoferului } from "./pages/FisaSoferului";
import { Vanzari } from "./pages/Vanzari";
import { OfertaNoua } from "./pages/OfertaNoua";
import { AflaPret } from "./pages/AflaPret";
import { OfertaDetaliu } from "./pages/OfertaDetaliu";
import { ClientFisa } from "./pages/ClientFisa";
import { ContulMeu, ETICHETA_ROL, SchimbaParolaObligatoriu } from "./pages/ContulMeu";
import { UtilizatorContext, useUtilizator } from "./contextUtilizator";
import { VersiuneNoua } from "./components/VersiuneNoua";
import { VizualizatorDocumente } from "./components/VizualizatorDocumente";

// S30 (BUG-29a): navigarea porneste dintr-un router „cu date”, ca paginile sa poata folosi paza de navigare a
// bibliotecii (useBlocker - prinde si „Înapoi”). Tabelul de pagini e acelasi, neschimbat: o singura ruta-umbrela
// il randeaza pe tot (<Pagini>).
const IesireContext = createContext<() => void>(() => {});
const router = createBrowserRouter([{ path: "*", element: <Pagini /> }]);

// banda „A apărut o versiune nouă” sta in afara paginilor: si la intrarea in cont, si oriunde in soft; la fel,
// vizualizatorul de documente al aplicatiei instalate, care se deschide peste pagina (punctul 62.1)
export default function App() {
  return (
    <>
      <Continut />
      <VersiuneNoua />
      <VizualizatorDocumente />
    </>
  );
}

function Continut() {
  const [utilizator, setUtilizator] = useState<Utilizator | null>(null);
  const [seIncarca, setSeIncarca] = useState(true);

  useEffect(() => {
    obtineUtilizatorCurent()
      .then(({ utilizator }) => setUtilizator(utilizator))
      .catch(() => setUtilizator(null))
      .finally(() => setSeIncarca(false));
  }, []);

  async function iesiDinCont() {
    await logout();
    setUtilizator(null);
  }

  if (seIncarca) {
    return null;
  }

  if (!utilizator) {
    return <Login onLogin={setUtilizator} />;
  }

  // parola pusa de altcineva se schimba la prima conectare, inainte de orice
  if (utilizator.parolaTrebuieSchimbata) {
    return <SchimbaParolaObligatoriu utilizator={utilizator} onGata={() => setUtilizator({ ...utilizator, parolaTrebuieSchimbata: false })} onLogout={iesiDinCont} />;
  }

  return (
    <UtilizatorContext.Provider value={utilizator}>
      <IesireContext.Provider value={iesiDinCont}>
        <RouterProvider router={router} />
      </IesireContext.Provider>
    </UtilizatorContext.Provider>
  );
}

// tabelul de pagini al aplicatiei (dupa rolul contului conectat)
function Pagini() {
  const utilizator = useUtilizator();
  const iesiDinCont = useContext(IesireContext);
  const adminGeneral = utilizator.rol === "ADMIN_GENERAL";
  const administrator = utilizator.rol === "ADMINISTRATOR";
  // conturile care lucreaza in zona de ofertare (FISA-CONTURI §2): Admin general vede tot
  const faceOferte = administrator || utilizator.rol === "AGENT" || utilizator.rol === "COLABORATOR";
  const areOfertare = adminGeneral || faceOferte;
  // S19: Contabilitatea si Gestiunea lucreaza in tabelul de comenzi (FISA-CONTURI §2)
  const lucreazaComenzi = utilizator.rol === "CONTABILITATE" || utilizator.rol === "GESTIUNE";

  return (
      <Routes>
        {(adminGeneral || administrator) && (
          <Route path="/zona-tehnica" element={<ZonaTehnica utilizator={utilizator} onLogout={iesiDinCont} />}>
            <Route index element={<Navigate to={adminGeneral ? "compartimente" : "firme"} replace />} />
            {adminGeneral && (
              <>
                <Route path="compartimente" element={<Compartimente />} />
                <Route path="compartimente/:id" element={<CompartimentDetaliu />} />
                <Route path="produse" element={<Produse />} />
                <Route path="produse/nou" element={<ProdusFormular />} />
                <Route path="produse/:id" element={<ProdusFormular />} />
                <Route path="referinte/:cheie" element={<TabelReferinta />} />
                <Route path="liste" element={<ListePret />} />
                <Route path="liste/:id" element={<ListaDetaliu />} />
                <Route path="import" element={<Import />} />
                <Route path="import/:id" element={<ImportPropunere />} />
                <Route path="export" element={<Export />} />
                <Route path="calcul-proba" element={<CalculProba />} />
                <Route path="curs" element={<CursBnr />} />
                <Route path="server" element={<ServerSiCopii />} />
              </>
            )}
            <Route path="firme" element={<Firme />} />
            <Route path="utilizatori" element={<Utilizatori />} />
          </Route>
        )}
        {areOfertare && (
          <Route path="/oferte" element={<Ofertare utilizator={utilizator} onLogout={iesiDinCont} />}>
            <Route index element={<Oferte />} />
            {faceOferte && <Route path="noua" element={<OfertaNoua />} />}
            <Route path="afla-pret" element={<AflaPret />} />
            <Route path=":id" element={<OfertaDetaliu />} />
          </Route>
        )}
        {areOfertare && (
          <Route path="/clienti" element={<Ofertare utilizator={utilizator} onLogout={iesiDinCont} />}>
            <Route path=":id" element={<ClientFisa />} />
          </Route>
        )}
        <Route path="/comenzi" element={<Ofertare utilizator={utilizator} onLogout={iesiDinCont} />}>
          <Route index element={<Comenzi />} />
          <Route path="paleti" element={<Paleti />} />
          <Route path="fisa-soferului" element={<FisaSoferului />} />
        </Route>
        {(adminGeneral || administrator || utilizator.rol === "AGENT") && (
          <Route path="/vanzari" element={<Ofertare utilizator={utilizator} onLogout={iesiDinCont} />}>
            <Route index element={<Vanzari />} />
          </Route>
        )}
        <Route
          path="/cont"
          element={
            adminGeneral ? (
              <ZonaTehnica utilizator={utilizator} onLogout={iesiDinCont} />
            ) : faceOferte || lucreazaComenzi ? (
              <Ofertare utilizator={utilizator} onLogout={iesiDinCont} />
            ) : (
              <PaginaSimpla utilizator={utilizator} onLogout={iesiDinCont} />
            )
          }
        >
          <Route index element={<ContulMeu />} />
        </Route>
        <Route path="*" element={<Navigate to={adminGeneral ? "/zona-tehnica" : faceOferte ? "/oferte" : lucreazaComenzi ? "/comenzi" : "/cont"} replace />} />
      </Routes>
  );
}

// conturile fara Zona tehnica (Agent, Colaborator, Contabilitate, Gestiune):
// deocamdata doar contul propriu; ecranele lor vin cu ofertele si comenzile
function PaginaSimpla({ utilizator, onLogout }: { utilizator: Utilizator; onLogout: () => void }) {
  return (
    <>
      <header className="bara-sus">
        <div className="titlu">Ofertare</div>
        <nav className="meniu" aria-label="Meniu">
          <Link to="/cont" className="activ">
            Contul meu
          </Link>
        </nav>
        <div className="actiuni">
          <span className="text-secundar mic">
            {utilizator.nume} · {ETICHETA_ROL[utilizator.rol] ?? utilizator.rol}
          </span>
          <button className="buton secundar mic" onClick={onLogout}>
            Ieși din cont
          </button>
        </div>
      </header>
      <main className="pagina">
        <ContulMeu />
      </main>
    </>
  );
}
