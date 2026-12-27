// S37 (docs/MODIFICARI-S37.md): datele de proba pentru cardurile de pe telefon, puse peste cele din s62-pregatire.mjs -
// conturile de Administrator si Colaborator ale probei (cu parole facute pe loc, tinute doar in memorie) si comenzile
// cerute la „Verificarea”: nume lung, suma de sase cifre, comanda manuala cu si fara cont, completare, retur, avans
// propus, receptie partiala, incasata integral, fara sume. Toate numele sunt inventate.
import { randomBytes } from "node:crypto";
import { Sesiune, creeazaOfertaLunga } from "../proba/masoara-b.mjs";

const CON = "/api/adm/con";
const azi = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
const NUME_LUNG = "Constantinescu-Brâncoveanu Alexandru-Ștefan și Asociații Construcții";

export async function dateleS37({ adresa, s, contAdmin, parolaAdmin, comanda, oferta }) {
  const admin = new Sesiune(adresa);
  await admin.intra(contAdmin, parolaAdmin);
  const { utilizatori } = (await admin.vrea(200, "GET", `${CON}/utilizatori`)).corp;
  const cont = async (email) => {
    const u = utilizatori.find((x) => x.email === email);
    const [prima, parola] = [randomBytes(18).toString("base64url"), randomBytes(18).toString("base64url")];
    await admin.vrea(200, "POST", `${CON}/utilizatori/${u.id}/parola`, { parolaNoua: prima });
    const sesiune = new Sesiune(adresa);
    await sesiune.intra(email, prima);
    await sesiune.vrea(200, "PUT", "/api/cont/parola", { parolaVeche: prima, parolaNoua: parola });
    return { email, parola, id: u.id, sesiune };
  };
  const administrator = await cont("administrator1@proba.local");
  const colaborator = await cont("colaborator1@proba.local");
  const agentId = utilizatori.find((x) => x.email === "agent1@proba.local").id;
  const A = administrator.sesiune;
  const manuala = async (corp) => (await A.vrea(201, "POST", "/api/comenzi", corp)).corp.comanda;
  const incaseaza = (id, sumaLei, fel, metodaPlata = null, cu = A) => cu.vrea(201, "POST", `/api/comenzi/${id}/incasari`, { sumaLei, data: azi(), ceReprezinta: fel === "AVANS" ? "Avans" : "Plată parțială", fel, metodaPlata });
  const c = {};

  const gata = (await A.vrea(200, "GET", "/api/comenzi?pageSize=100")).corp.comenzi;
  if (gata.some((x) => x.client.nume === NUME_LUNG)) {
    for (const [k, n] of Object.entries({ lunga: NUME_LUNG, faraCont: "Vasile Neidentificat", integral: "Mureșan Ana", faraSume: "Dobre Ilie" })) c[k] = gata.find((x) => x.client.nume === n);
  } else {
    // nume lung, sase cifre, montator, recomandare cu comision, metoda, indicatii lungi, receptie partiala
    c.lunga = await manuala({
      client: { nume: NUME_LUNG, telefon: "0700000101", localitate: "Vârteșcoiu" },
      localitateLucrarii: "Vârteșcoiu",
      adresaLucrarii: "Strada Principală nr. 128, lângă școala veche",
      rezumat: "Iberic Standard 3005 mat 0,50 — 480,25 mp; coamă, pazie, opritori de zăpadă, folie anticondens și toate accesoriile de montaj pentru cele două corpuri",
      totalLei: "284850.75",
      totalCuTvaEur: "56400.15",
      montator: { nume: "Echipa Mihăilescu Gheorghe-Daniel", telefon: "0700000102" },
      recomandare: { nume: "Radu Recomandatul", telefon: "0700000103" },
      contAlocatId: agentId,
      metodaPlata: "transfer bancar (OP)",
      indicatiiLivrare: "marți după ora 14, cu macara; poarta din spate",
      dataLivrarii: azi(),
    });
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/comision`, { comisionLei: "1250.50", mentiuni: null });
    await incaseaza(c.lunga.id, "120000", "AVANS", "transfer bancar (OP)");
    await incaseaza(c.lunga.id, "34850.75", "PLATA_PARTIALA", "numerar");
    const gresita = (await incaseaza(c.lunga.id, "500", "PLATA_PARTIALA", "card")).corp.incasare;
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/incasari/${gresita.id}/anuleaza`, { motiv: "trecută pe altă comandă" });
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/status-logistic`, { status: "RECEPTIONAT_PARTIAL", notaLipsuri: "lipsesc 12 coame și 3 m de pazie", mentiuni: null });
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/nota-palet`, { text: "2 paleți lăsați la client" });
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/sume-vanzare`, { pretVanzareLei: "284850.75", costAchizitieLei: "241300.40", mentiuni: null });
    await A.vrea(200, "PUT", `/api/comenzi/${c.lunga.id}/comision-agent`, { comisionAgentLei: "3500", mentiuni: null });
    // fara cont (neidentificata)
    c.faraCont = await manuala({ client: { nume: "Vasile Neidentificat", telefon: "0700000104", localitate: "Panciu" }, rezumat: "tablă cutată T18, 60 mp, 9010 lucios", totalLei: "4200" });
    // incasata integral si livrata
    c.integral = await manuala({ client: { nume: "Mureșan Ana", telefon: "0700000105", localitate: "Odobești" }, rezumat: "10 coli tablă zincată", totalLei: "1850", totalCuTvaEur: "366.34", contAlocatId: administrator.id });
    await incaseaza(c.integral.id, "1850", "PLATA_PARTIALA", "numerar");
    // fara sume de vanzare, pe contul de Colaborator
    c.faraSume = await manuala({ client: { nume: "Dobre Ilie", telefon: "0700000106", localitate: "Adjud" }, rezumat: "jgheaburi și burlane 7024 mat, 24 ml", totalLei: "3120.40", contAlocatId: colaborator.id });
    // comanda din oferta: incasare confirmata si retur
    await incaseaza(comanda.id, "2000", "PLATA_PARTIALA", "numerar");
    // completare comandata, cu avansul inca de confirmat
    const completare = (await s.vrea(201, "POST", `/api/oferte/${oferta.id}/completare`, { motiv: "clientul mai vrea opritori" })).corp.oferta;
    await s.vrea(200, "PUT", `/api/oferte/${completare.id}/produse`, oferta.corpProduse);
    for (const corp of [{ status: "TRANSMISA" }, { status: "AVANS_LUAT", avansLei: "1500" }, { status: "DE_COMANDAT", livrareBilka: { tip: "SANTIER", localitate: "Focșani", telefon: "0700000068" } }, { status: "COMANDAT" }]) await s.vrea(200, "PUT", `/api/oferte/${completare.id}/status`, corp);
    // o oferta cu avans luat, a Agentului, si una a Colaboratorului
    const cuAvans = await creeazaOfertaLunga(s, undefined, oferta.corpProduse);
    await s.vrea(200, "PUT", `/api/oferte/${cuAvans.id}/status`, { status: "AVANS_LUAT", avansLei: "1000" });
    await creeazaOfertaLunga(colaborator.sesiune);
    const { linii } = (await A.vrea(200, "GET", `/api/comenzi/${comanda.id}/retururi`)).corp;
    await A.vrea(200, "PUT", `/api/comenzi/${comanda.id}/status-logistic`, { status: "RECEPTIONAT", notaLipsuri: null, mentiuni: null });
    await A.vrea(200, "PUT", `/api/comenzi/${comanda.id}/status-logistic`, { status: "LIVRAT", notaLipsuri: null, mentiuni: null });
    const l = linii.find((x) => Number(x.cantitateComandata) - Number(x.cantitateReturnata) >= 1);
    await A.vrea(201, "POST", `/api/comenzi/${comanda.id}/retururi`, { linii: [{ linieId: l.linieId, cantitate: "1" }], observatii: null });
  }
  const conturi = {
    "Admin general": [contAdmin, parolaAdmin],
    Administrator: [administrator.email, administrator.parola],
    Agent: null,
    Colaborator: [colaborator.email, colaborator.parola],
  };
  return { conturi, comenzi: c, A };
}
