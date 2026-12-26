// gol = acelasi origin: in dezvoltare Vite face proxy /api -> serverul Express
// (vite.config.ts), ca aplicatia sa mearga si de pe tableta / telefon din retea
const BAZA_API = import.meta.env.VITE_API_URL ?? "";

export type Utilizator = {
  id: string;
  nume: string;
  email: string;
  telefon?: string | null;
  rol: string;
  firmaId: string | null;
  parolaTrebuieSchimbata?: boolean;
};

// S17b BUG-4: un raspuns 400 de validare poarta campurile invalide (camp, eticheta,
// motiv), ca formularele sa le arate la camp; mesajul general ramane "Câmp: motiv"
export type CampInvalid = { camp: string; eticheta: string; mesaj: string };
export class EroareCerere extends Error {
  readonly status: number;
  readonly campuri: CampInvalid[];
  // S26a (M6): la telefonul unui client existent, raspunsul poarta clientul propus pentru legare
  readonly propunereLegare: Client | null;
  // S26b (M5): restul raspunsului de eroare (suma minima / cea mai apropiata suma la ajustarea pretului)
  readonly corp: Record<string, unknown>;
  constructor(message: string, status: number, campuri: CampInvalid[] = [], propunereLegare: Client | null = null, corp: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.campuri = campuri;
    this.propunereLegare = propunereLegare;
    this.corp = corp;
  }
}

export function eroareDinRaspuns(status: number, corp: { eroare?: string; campuri?: CampInvalid[]; propunereLegare?: Client | null }): EroareCerere {
  return new EroareCerere(corp.eroare ?? `Cerere esuata (${status})`, status, Array.isArray(corp.campuri) ? corp.campuri : [], corp.propunereLegare ?? null, corp as Record<string, unknown>);
}

async function cerere<T>(cale: string, optiuni?: RequestInit): Promise<T> {
  const raspuns = await fetch(`${BAZA_API}${cale}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...optiuni,
  });
  if (!raspuns.ok) {
    const corp = await raspuns.json().catch(() => ({}));
    throw eroareDinRaspuns(raspuns.status, corp);
  }
  if (raspuns.status === 204) {
    return undefined as T;
  }
  return raspuns.json() as Promise<T>;
}

// punctul 60.4: versiunea softului de pe server, sau null cand nu se poate afla (fara semnal, server oprit, baza care
// nu raspunde). Nu trece prin „cerere”: o intrebare fara raspuns nu e o eroare de aratat omului.
export async function versiuneaServerului(): Promise<string | null> {
  try {
    const raspuns = await fetch(`${BAZA_API}/api/sanatate`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!raspuns.ok) return null;
    const corp = (await raspuns.json()) as { versiune?: { commit?: unknown } };
    return typeof corp.versiune?.commit === "string" && corp.versiune.commit !== "" ? corp.versiune.commit : null;
  } catch {
    return null;
  }
}

export function obtineUtilizatorCurent() {
  return cerere<{ utilizator: Utilizator }>("/api/auth/me");
}

export function login(email: string, parola: string) {
  return cerere<{ utilizator: Utilizator }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, parola }),
  });
}

export function logout() {
  return cerere<void>("/api/auth/logout", { method: "POST" });
}

// --- Catalog (Zona tehnica) ---

// serverul primeste null pentru campurile optionale lasate goale
export function curata<T extends Record<string, unknown>>(obiect: T): T {
  const rezultat: Record<string, unknown> = {};
  for (const [cheie, valoare] of Object.entries(obiect)) {
    rezultat[cheie] = valoare === "" ? null : valoare;
  }
  return rezultat as T;
}

export type Compartiment = {
  id: string;
  denumire: string;
  codScurt: string;
  tip: "FURNIZOR" | "STOC_PROPRIU";
  moneda: string;
  modPret: "LISTA_ACHIZITIE" | "CATALOG_DISCOUNT";
  formatImport: string | null;
  contactFurnizorNume: string | null;
  contactFurnizorTelefon: string | null;
  contactFurnizorEmail: string | null;
  contactDirectorZonal: string | null;
  activ: boolean;
  _count?: { grupuri: number; produse: number };
};

export type Familie = { id: string; grupId: string; denumire: string; ordine: number };
export type Grup = { id: string; compartimentId: string; denumire: string; ordine: number; familii: Familie[] };
export type CompartimentDetaliu = Compartiment & { grupuri: Grup[] };

export type CategorieOferta = { id: string; denumire: string; zona: "A" | "B"; ordine: number };

export type Produs = {
  id: string;
  compartimentId: string;
  grupId: string;
  familieId: string | null;
  codIntern: string;
  codFurnizor: string | null;
  varianta: string | null;
  finisaj: string | null;
  grosime: string | null;
  optiune: string | null;
  denumire: string;
  um: string;
  moneda: string;
  categorieOfertaId: string | null;
  categorieBilka: string | null;
  latimeTotalaM: string | number | null;
  latimeTotalaMm: string | number | null;
  modulCm: string | number | null;
  sistem: string | null;
  treapta: string | null;
  desfasurata: string | null;
  culoriDisponibile: string | null;
  sursa: string | null;
  observatii: string | null;
  activ: boolean;
  ordine: number | null;
  compartiment?: { id: string; denumire: string };
  grup?: { id: string; denumire: string };
  familie?: { id: string; denumire: string } | null;
  categorieOferta?: { id: string; denumire: string } | null;
};

const BAZA_CAT = "/api/adm/cat";

export const apiCompartimente = {
  lista: () => cerere<{ compartimente: Compartiment[] }>(`${BAZA_CAT}/compartimente`),
  detaliu: (id: string) => cerere<{ compartiment: CompartimentDetaliu }>(`${BAZA_CAT}/compartimente/${id}`),
  creeaza: (date: Record<string, unknown>) =>
    cerere<{ compartiment: Compartiment }>(`${BAZA_CAT}/compartimente`, {
      method: "POST",
      body: JSON.stringify(curata(date)),
    }),
  actualizeaza: (id: string, date: Record<string, unknown>) =>
    cerere<{ compartiment: Compartiment }>(`${BAZA_CAT}/compartimente/${id}`, {
      method: "PUT",
      body: JSON.stringify(curata(date)),
    }),
  adaugaGrup: (compartimentId: string, date: { denumire: string; ordine: number }) =>
    cerere<{ grup: Grup }>(`${BAZA_CAT}/compartimente/${compartimentId}/grupuri`, {
      method: "POST",
      body: JSON.stringify(date),
    }),
  actualizeazaGrup: (id: string, date: { denumire: string; ordine: number }) =>
    cerere<{ grup: Grup }>(`${BAZA_CAT}/grupuri/${id}`, { method: "PUT", body: JSON.stringify(date) }),
  adaugaFamilie: (grupId: string, date: { denumire: string; ordine: number }) =>
    cerere<{ familie: Familie }>(`${BAZA_CAT}/grupuri/${grupId}/familii`, {
      method: "POST",
      body: JSON.stringify(date),
    }),
  actualizeazaFamilie: (id: string, date: { denumire: string; ordine: number }) =>
    cerere<{ familie: Familie }>(`${BAZA_CAT}/familii/${id}`, { method: "PUT", body: JSON.stringify(date) }),
};

export type FiltreProduse = {
  q?: string;
  compartimentId?: string;
  grupId?: string;
  familieId?: string;
  finisaj?: string;
  grosime?: string;
  page?: number;
  pageSize?: number;
};

export const apiProduse = {
  lista: (filtre: FiltreProduse) => {
    const params = new URLSearchParams();
    for (const [cheie, valoare] of Object.entries(filtre)) {
      if (valoare !== undefined && valoare !== "" && valoare !== null) params.set(cheie, String(valoare));
    }
    return cerere<{ produse: Produs[]; total: number; page: number; pageSize: number }>(
      `${BAZA_CAT}/produse?${params.toString()}`,
    );
  },
  detaliu: (id: string) => cerere<{ produs: Produs }>(`${BAZA_CAT}/produse/${id}`),
  creeaza: (date: Record<string, unknown>) =>
    cerere<{ produs: Produs }>(`${BAZA_CAT}/produse`, { method: "POST", body: JSON.stringify(curata(date)) }),
  actualizeaza: (id: string, date: Record<string, unknown>) =>
    cerere<{ produs: Produs }>(`${BAZA_CAT}/produse/${id}`, { method: "PUT", body: JSON.stringify(curata(date)) }),
  culoriVerificare: (params: { compartimentId: string; finisaj: string; grosime: string; exceptii?: string }) => {
    const sp = new URLSearchParams({ compartimentId: params.compartimentId, finisaj: params.finisaj, grosime: params.grosime });
    if (params.exceptii) sp.set("exceptii", params.exceptii);
    return cerere<{ sursa: "exceptie" | "tabel_general"; culori: string[] }>(
      `${BAZA_CAT}/produse/culori-verificare?${sp.toString()}`,
    );
  },
};

export type RandReferinta = Record<string, unknown> & { id: string };

export const apiReferinte = {
  lista: (cale: string) => cerere<{ randuri: RandReferinta[] }>(`${BAZA_CAT}/referinte/${cale}`),
  creeaza: (cale: string, date: Record<string, unknown>) =>
    cerere<{ rand: RandReferinta }>(`${BAZA_CAT}/referinte/${cale}`, {
      method: "POST",
      body: JSON.stringify(curata(date)),
    }),
  actualizeaza: (cale: string, id: string, date: Record<string, unknown>) =>
    cerere<{ rand: RandReferinta }>(`${BAZA_CAT}/referinte/${cale}/${id}`, {
      method: "PUT",
      body: JSON.stringify(curata(date)),
    }),
};

// --- Liste de pret si import ---

export type StatusLista = "SCHITA" | "ACTIVA" | "ARHIVATA" | "ANULATA";

export type FisierStocat = { nume: string; tip: string; randuri: number; coduriDistincte: number | null; faraCod: number | null };

export type RaportImport = {
  fisiere: { nume: string; tip: string; randuri: number; coduriDistincte: number | null; faraCod: number | null; anterior: { randuri: number; coduriDistincte: number | null; faraCod: number | null } | null; avertizari: string[] }[];
  totaluri: Record<string, number>;
  primulImport: boolean;
};

export type ListaPret = {
  id: string;
  compartimentId: string;
  denumire: string;
  valabilaDeLa: string;
  sursa: string | null;
  status: StatusLista;
  createdAt: string;
  activataLa: string | null;
  arhivataLa: string | null;
  anulataLa: string | null;
  fisiere: FisierStocat[] | null;
  raport: RaportImport | null;
  creataDe?: { nume: string } | null;
  compartiment?: { id: string; denumire: string };
  propuneri?: { id: string }[];
  _count?: { preturi: number };
};

export type Problema = { nivel: "eroare" | "avertizare"; fisier?: string; rand?: number; mesaj: string };
export type SchimbareCamp = { camp: string; inainte: string | null; dupa: string | null };

export type Diferente = {
  produse: {
    noi: { codIntern: string; codFurnizor: string | null; denumire: string; categorieOferta: string; um: string; pret: number; fisier: string }[];
    modificate: { produsId: string; codIntern: string; denumire: string; campuri: SchimbareCamp[] }[];
    preturiModificate: { produsId: string; codIntern: string; denumire: string; vechi: number; nou: number; diferenta: number; procent: number }[];
    preturiNoi: number;
    disparute: { produsId: string; codIntern: string; codFurnizor: string | null; denumire: string }[];
    redenumiri: { produsId: string; codFurnizor: string | null; codInternVechi: string; codInternNou: string; denumireVeche: string; denumireNoua: string; campuri: SchimbareCamp[] }[];
    reaparute: { produsId: string; codIntern: string; denumire: string }[];
    neschimbate: number;
  };
  grupuriNoi: string[];
  familiiNoi: { grup: string; familie: string }[];
  referinte: Record<
    string,
    {
      aparute: { cheie: string; valori: Record<string, string | number | null> }[];
      disparute: { id: string; cheie: string }[];
      modificate: { id: string; cheie: string; campuri: SchimbareCamp[] }[];
      reaparute: { id: string; cheie: string }[];
      neschimbate: number;
    }
  >;
};

export type ImportPropunere = {
  id: string;
  compartimentId: string;
  status: "PROPUSA" | "CONFIRMATA" | "ANULATA";
  areProduse: boolean;
  areReferinte: boolean;
  fisiere: FisierStocat[];
  diferente: Diferente;
  raport: RaportImport;
  erori: Problema[];
  avertizari: Problema[];
  listaPretId: string | null;
  confirmataLa: string | null;
  createdAt: string;
  compartiment?: { id: string; denumire: string };
  creatDe?: { nume: string } | null;
  listaPret?: { id: string; denumire: string; status: StatusLista } | null;
};

export type IstoricPret = { listaPretId: string; lista: string; status: StatusLista; valabilaDeLa: string; pret: number; observatie: string | null };

const BAZA_LP = "/api/adm/lp";
const BAZA_IMP = "/api/adm/imp";

export const apiListe = {
  peCompartiment: (compartimentId: string) => cerere<{ liste: ListaPret[] }>(`${BAZA_LP}/compartimente/${compartimentId}/liste`),
  detaliu: (id: string) => cerere<{ lista: ListaPret }>(`${BAZA_LP}/liste/${id}`),
  activeaza: (id: string) => cerere<{ noua: ListaPret; arhivata: ListaPret | null }>(`${BAZA_LP}/liste/${id}/activeaza`, { method: "POST" }),
  anuleaza: (id: string) => cerere<{ lista: ListaPret }>(`${BAZA_LP}/liste/${id}/anuleaza`, { method: "POST" }),
  istoricPreturi: (produsId: string) => cerere<{ istoric: IstoricPret[] }>(`${BAZA_LP}/produse/${produsId}/preturi`),
  pretManual: (produsId: string, pret: number) =>
    cerere<{ lista: ListaPret }>(`${BAZA_LP}/produse/${produsId}/pret-manual`, { method: "PUT", body: JSON.stringify({ pret }) }),
};

async function cerereFormular<T>(cale: string, formular: FormData): Promise<T> {
  const raspuns = await fetch(`${BAZA_API}${cale}`, { method: "POST", credentials: "include", body: formular });
  if (!raspuns.ok) {
    const corp = await raspuns.json().catch(() => ({}));
    throw eroareDinRaspuns(raspuns.status, corp);
  }
  return raspuns.json() as Promise<T>;
}

export const apiImport = {
  analiza: (compartimentId: string, fisiere: File[]) => {
    const formular = new FormData();
    formular.set("compartimentId", compartimentId);
    for (const f of fisiere) formular.append("fisiere", f, f.name);
    return cerereFormular<{ propunere: ImportPropunere }>(`${BAZA_IMP}/analiza`, formular);
  },
  propuneri: (compartimentId?: string) =>
    cerere<{ propuneri: ImportPropunere[] }>(`${BAZA_IMP}/propuneri${compartimentId ? `?compartimentId=${compartimentId}` : ""}`),
  detaliu: (id: string) => cerere<{ propunere: ImportPropunere }>(`${BAZA_IMP}/propuneri/${id}`),
  confirma: (id: string, date: { denumire?: string; valabilaDeLa?: string }) =>
    cerere<{ propunere: ImportPropunere }>(`${BAZA_IMP}/propuneri/${id}/confirma`, { method: "POST", body: JSON.stringify(date) }),
  anuleaza: (id: string) => cerere<{ propunere: ImportPropunere }>(`${BAZA_IMP}/propuneri/${id}/anuleaza`, { method: "POST" }),
};

// --- Conturi (CON): contul propriu, firme, utilizatori, export ---

export type Conectare = { moment: string; rezultat: "SUCCES" | "ESEC" | "BLOCAT"; dispozitiv: string | null; sursa: string | null };

export const apiCont = {
  detaliu: () => cerere<{ utilizator: Utilizator; firma: { id: string; denumire: string } | null; conectari: Conectare[] }>("/api/cont"),
  schimbaParola: (parolaVeche: string, parolaNoua: string) =>
    cerere<{ ok: true }>("/api/cont/parola", { method: "PUT", body: JSON.stringify({ parolaVeche, parolaNoua }) }),
};

export type Firma = {
  id: string;
  denumire: string;
  cui: string;
  platitorTva: boolean;
  nrRegCom: string;
  adresa: string;
  localitate: string | null;
  judet: string | null;
  telefon: string;
  email: string;
  contBancar: string | null;
  banca: string | null;
  logo: string | null;
  // S16b: sablonul formularului de comanda Bilka al firmei
  sablonBilka: string | null;
  sablonBilkaVersiune: string | null;
  sablonBilkaIncarcatLa: string | null;
  sablonBilkaIncarcatDe: string | null;
  observatii: string | null;
  activ: boolean;
  _count?: { utilizatori: number };
};

const BAZA_CON = "/api/adm/con";

export const apiFirme = {
  lista: () => cerere<{ firme: Firma[] }>(`${BAZA_CON}/firme`),
  detaliu: (id: string) => cerere<{ firma: Firma }>(`${BAZA_CON}/firme/${id}`),
  creeaza: (date: Record<string, unknown>) => cerere<{ firma: Firma }>(`${BAZA_CON}/firme`, { method: "POST", body: JSON.stringify(curata(date)) }),
  actualizeaza: (id: string, date: Record<string, unknown>) =>
    cerere<{ firma: Firma }>(`${BAZA_CON}/firme/${id}`, { method: "PUT", body: JSON.stringify(curata(date)) }),
  incarcaSigla: (id: string, fisier: File) => {
    const formular = new FormData();
    formular.append("sigla", fisier, fisier.name);
    return cerereFormular<{ firma: Firma }>(`${BAZA_CON}/firme/${id}/sigla`, formular);
  },
  urlSigla: (id: string) => `${BAZA_API}${BAZA_CON}/firme/${id}/sigla`,
  // S16b: sablonul formularului Bilka (.xlsm), incarcat de Admin general
  incarcaSablonBilka: (id: string, fisier: File) => {
    const formular = new FormData();
    formular.append("sablon", fisier, fisier.name);
    return cerereFormular<{ firma: Firma }>(`${BAZA_CON}/firme/${id}/sablon-bilka`, formular);
  },
  urlSablonBilka: (id: string) => `${BAZA_API}${BAZA_CON}/firme/${id}/sablon-bilka`,
};

export type RolCont = "ADMIN_GENERAL" | "ADMINISTRATOR" | "AGENT" | "COLABORATOR" | "CONTABILITATE" | "GESTIUNE";

export type UtilizatorAdmin = {
  id: string;
  nume: string;
  telefon: string | null;
  email: string;
  rol: RolCont;
  firmaId: string | null;
  firma: string | null;
  administratorId: string | null;
  serieOferta: string | null;
  adaosProcent: number | null;
  accesGeneralFirme: boolean;
  firmeAcces: string[];
  activ: boolean;
  parolaTrebuieSchimbata: boolean;
  blocatPanaLa: string | null;
  esteRezerva: boolean;
  createdAt: string;
};

export const apiUtilizatori = {
  lista: () => cerere<{ utilizatori: UtilizatorAdmin[] }>(`${BAZA_CON}/utilizatori`),
  creeaza: (date: Record<string, unknown>) =>
    cerere<{ utilizator: UtilizatorAdmin }>(`${BAZA_CON}/utilizatori`, { method: "POST", body: JSON.stringify(curata(date)) }),
  actualizeaza: (id: string, date: Record<string, unknown>) =>
    cerere<{ utilizator: UtilizatorAdmin }>(`${BAZA_CON}/utilizatori/${id}`, { method: "PUT", body: JSON.stringify(curata(date)) }),
  reseteazaParola: (id: string, parolaNoua: string) =>
    cerere<{ ok: true }>(`${BAZA_CON}/utilizatori/${id}/parola`, { method: "POST", body: JSON.stringify({ parolaNoua }) }),
};

export const URL_EXPORT = `${BAZA_API}/api/adm/export`;

// S34 (FISA-SERVER M3): pagina „Server și copii” — doar Admin general; serverul doar citește fișierele de stare
export type LocCopii = { loc: 1 | 2 | 3; ultimaReusita: { cand: string; marimeOcteti: number } | null; veche: boolean; ultimaEsuata: { cand: string } | null };
export type StareServer = {
  versiune: { commit: string; data: string | null };
  oraServer: string;
  fus: string;
  pornitLa: string;
  spatiu: { liberOcteti: number; totalOcteti: number } | null;
  // null = pe această instalare copiile automate nu sunt pornite
  copii: { locuri: LocCopii[] } | null;
};
export const apiServer = {
  stare: () => cerere<StareServer>("/api/adm/server"),
};

// --- Calcul de proba (MOT, Zona tehnica, doar Admin general) ---

const BAZA_MOT = "/api/mot";

export type ProdusProba = {
  produsId: string;
  codIntern: string;
  cod: string;
  denumire: string;
  um: string;
  pretEur: string;
  rubrica: string | null;
  moneda: string;
  compartiment: string;
  grup?: string;
  familie?: string;
  finisaj?: string;
  grosime?: string;
  varianta?: string;
  optiune?: string;
  latimeTotalaM?: string;
  latimeTotalaMm?: string;
  tablaPlana?: "mp" | "coala";
};

export type PozitieLungime = { lungimeM: string; bucati: number };
export type CheieCuloare = { ral: string; finisaj: string; grosime?: string };
export type PretFix = { tip: "eur_fara_tva" | "achizitie_plus_pct"; valoare: string };

export type ProdusOferta = {
  cod: string;
  denumire: string;
  um: string;
  pretBazaEur: string;
  finisaj?: string;
  grosime?: string;
  grup?: string;
  familie?: string;
  optiune?: string;
};

export type InvelitoareIntrare = {
  id: string;
  produs: ProdusOferta;
  rol: "principala" | "secundara";
  culoare?: string;
  latimeTotalaM: string;
  panotaj: PozitieLungime[];
  mpDirect?: string;
  variantaProfil?: string;
};

export type LinieIntrare = {
  id: string;
  rubrica: string;
  produs: ProdusOferta;
  cantitate: string;
  pozitii?: PozitieLungime[];
  invelitoare?: string;
  culoare?: CheieCuloare;
  pretFix?: PretFix;
  discountPct?: string;
};

export type IntrareProba = {
  cursBnr: string;
  tvaPct: number;
  cont: { tip: string; adaosPct: string };
  grupaPct: string;
  tinta: { tip: "total_cu_tva_lei" | "adaos_pct" | "adaos_pct_pastrat"; valoare: string };
  modPrezentare: "simplu" | "lista_discount_general" | "discount_per_linie";
  discountGeneralPct?: string;
  discountImplicitPct?: string;
  completare: boolean;
  invelitori: InvelitoareIntrare[];
  sipci?: unknown[];
  linii: LinieIntrare[];
  zonaB: unknown[];
};

export type LinieRezultat = {
  id: string;
  cod: string;
  rubrica: string;
  um: string;
  cantitate: string;
  bazaEur: string;
  achizitieContEur: string;
  achizitieRealaEur: string;
  achizitieContLeiCuTva: string;
  pretDocumentEur: string;
  valoareEur: string;
  pretListaEur?: string;
  discountPct?: string;
  pretNetEur?: string;
  pretFix: boolean;
  achizitieRealaDocEur: string;
  subAchizitie: boolean;
  invelitoare?: string;
  pachet?: string;
};

export type RezultatProba = {
  cursBnr: string;
  cursAchizitie: string;
  cantitati: { invelitori: { id: string; mp: string; coli: number; integralPanotata: boolean }[]; accesoriiMl: { linieId: string; ml: string }[]; sipci: { id: string; bucatiTotal: number; mlTotal: string }[] };
  comandabil: { da: boolean; motive: string[] };
  linii: LinieRezultat[];
  totaluri: Record<string, string | undefined>;
  vanzari: { pretVanzareLei: string; costAchizitieLei: string; adaosNetLei: string; adaosBrutLei: string };
  abatereEur: string;
  garda: { respectata: boolean; liniiSubAchizitie: string[]; aplicata: boolean };
  pachete: { id: string; nume: string; tip: string; linii: string[]; achizitieEur: string }[];
  // M3 (S17a): pe langa text, continutul structurat (id-uri) - folosit de generatorul formularului
  formulareBilka: { nr: number; pachete: string[]; continut: string; invelitoarePrincipala?: string; invelitoriSecundare: string[]; linii: string[]; pluvial: { finisaj: string; sistem: string; ral: string; linii: string[] }[]; sipca?: { id: string; linii: string[] }; lungimi: string[] }[];
  textFormulare: string;
  avertizari: string[];
};

export const apiMot = {
  produse: (q: string) => cerere<{ produse: ProdusProba[] }>(`${BAZA_MOT}/produse?q=${encodeURIComponent(q)}`),
  etaloane: () => cerere<{ etaloane: { id: string; titlu: string; status: string }[] }>(`${BAZA_MOT}/etaloane`),
  etalon: (id: string) => cerere<{ etalon: { id: string; titlu: string }; intrare: IntrareProba; asteptat: Record<string, unknown> }>(`${BAZA_MOT}/etaloane/${id}`),
  proba: (intrare: IntrareProba) => cerere<{ rezultat: RezultatProba }>(`${BAZA_MOT}/proba`, { method: "POST", body: JSON.stringify(intrare) }),
};

// --- Ofertare (OFE): oferte, clienti, cursul BNR ---

export type StatusOferta = "IN_LUCRU" | "TRANSMISA" | "DE_REVIZIONAT" | "ACCEPTATA" | "NEACCEPTATA" | "AVANS_LUAT" | "DE_COMANDAT" | "COMANDAT";

export const ETICHETA_STATUS: Record<StatusOferta, string> = {
  IN_LUCRU: "În lucru",
  TRANSMISA: "Transmisă",
  DE_REVIZIONAT: "De revizionat",
  ACCEPTATA: "Acceptată",
  NEACCEPTATA: "Neacceptată",
  AVANS_LUAT: "Avans luat",
  DE_COMANDAT: "De comandat",
  COMANDAT: "Comandat",
};
export const STATUSURI_OFERTA = Object.keys(ETICHETA_STATUS) as StatusOferta[];

export type ClientDate = {
  nume: string;
  telefon: string;
  adresa: string;
  localitate?: string | null;
  email?: string | null;
  observatii?: string | null;
};
// S26a (M6): telefonul clientului e optional (null = fara telefon); in formular e text, gol cand lipseste
export type Client = Omit<ClientDate, "telefon"> & { id: string; telefon: string | null };
// S26a (M7): livrarea de la Bilka - la depozit / direct in santier; "text" doar la santier
export type AlegereLivrareBilka = { tip: "DEPOZIT" | "SANTIER"; localitate?: string | null; telefon?: string | null };
export type LivrareBilka = { tip: "DEPOZIT" | "SANTIER"; localitate: string | null; telefon: string | null; text: string | null; la: string | null };

export type RandOferta = {
  id: string;
  numarComplet: string;
  serie: string;
  numar: number;
  versiune: number;
  data: string;
  status: StatusOferta;
  statusLa: string;
  comandatLa: string | null;
  avertizareCurs: string | null;
  avansLei: string | null;
  client: { id: string; nume: string; localitate: string | null; telefon: string | null };
  clientMultiplu: boolean;
  faraTelefon?: boolean;
  telefonDublat?: boolean;
  agent: { id: string; nume: string };
  firma: { id: string; denumire: string };
  invelitoare: string | null;
  totalCuTvaEur: string | null;
  totalLei: string | null;
  completareLa: { numarComplet: string; motiv: string | null } | null;
  modificatLa: string;
  completari?: RandOferta[];
};

export type FiltreOferte = {
  q?: string;
  status?: StatusOferta | "";
  deLa?: string;
  panaLa?: string;
  agent?: string;
  firmaId?: string;
  clientMultiplu?: boolean;
  page?: number;
  pageSize?: number;
};

export type ListaOferte = {
  oferte: RandOferta[];
  total: number;
  page: number;
  pageSize: number;
  numaratori: { total: number; inLucru: number; deComandat: number; comandate: number };
  perioada: { deLa: string; panaLa: string };
};

// S33 (M21 a): un rand al listei „Din ce e compus prețul” - o invelitoare sau o rubrica / grupa a ofertei salvate
export type RandCompunere = {
  // locul randului in oferta („inv:1”, „standard:inv:1”, „pluvial:2”) - acelasi dupa orice salvare
  loc: string;
  // rubrica din fila Produse spre care duce clicul (null: rubrica fara loc in editor)
  rubrica: "invelitori" | "standard" | "speciale" | "fixare" | "pluvial" | "sipca" | "lungimi" | null;
  nume: string;
  peCe: string;
  caInvelitoarea: string | null;
  // „150,00 mp”, „6 produse”
  cat: string;
  // partea randului din total: lei, cu TVA; adunate, randurile dau exact „totalLei”
  lei: string;
  linii: string[];
  // „altă culoare decât învelitoarea” (M18)
  altaCuloare: string | null;
  // rubrica opreste oferta: numele opririi si ce e de corectat
  oprire: { nume: string; text: string } | null;
};
export type Compunere = {
  totalLei: string;
  randuri: RandCompunere[];
  nrAltaCuloare: number;
  // Zona B nu intra in totalul ofertei: sta sub total, pe un rand aparte
  zonaB: { linii: number; lei: string } | null;
};

// S33 (M21 b): comparatia unei variante cu cea din care a fost facuta - randurile listei de la (a) ale celor doua
// variante, imperecheate dupa loc (server: ofe/fataDeVarianta.ts)
export type ParteTextVarianta = { text: string; schimbat: boolean };
export type ParteVarianta = { peCe: ParteTextVarianta[]; cat: ParteTextVarianta; lei: string };
export type RandFataDe = {
  loc: string;
  rubrica: RandCompunere["rubrica"];
  nume: string;
  // null: rubrica nu era in varianta de baza / a fost scoasa din aceasta
  baza: ParteVarianta | null;
  aceasta: ParteVarianta | null;
  stare: "neschimbat" | "alt-pret" | "alte-cantitati" | "alte-produse" | "schimbat" | "adaugat" | "scos";
  eticheta: string | null;
  // „au urmat învelitoarea”
  nota: string | null;
  // aceasta - baza, cu semn
  diferentaLei: string;
  oprire: { nume: string; text: string } | null;
};
export type FataDeVarianta = {
  baza: { id: string; versiune: number };
  versiune: number;
  // false: varianta facuta inainte de S33 - se compara cu varianta dinainte, iar „mentiune” o spune
  dinCeAFostFacuta: boolean;
  mentiune: string | null;
  randuri: RandFataDe[];
  totalBazaLei: string;
  totalLei: string;
  diferentaLei: string;
  // rotunjit la intreg, cu semn; null cand varianta de baza nu are total
  procent: number | null;
  // randurile galbene: curs, pret de baza, adaos
  atentionari: string[];
  subsol: string | null;
};

export type OfertaDetaliu = {
  id: string;
  // S32 (M15): ciorna - calcul fara client si fara numar ("numarComplet" e „Ciornă”, clientul e cel tehnic);
  // "pentruCine" = „Pentru cine e”; "ciornaGoala" = fara niciun produs si fara „Pentru cine e”
  ciorna?: boolean;
  pentruCine?: string | null;
  ciornaGoala?: boolean;
  numarComplet: string;
  serie: string;
  numar: number;
  versiune: number;
  data: string;
  status: StatusOferta;
  statusLa: string;
  firma: { id: string; denumire: string; cui: string; adresa: string; telefon: string; email: string; localitate: string | null };
  cont: { id: string; nume: string; telefon: string | null; email: string; serieOferta: string | null };
  client: Client;
  sursaClient: string | null;
  curs: { cursBnr: string; cursAchizitie: string; dataCurs: string; sursaCurs: string; avertizareCurs: string | null };
  listaPret: { id: string; denumire: string; status: string } | null;
  tvaPct: string;
  modPrezentare: string;
  tinta: { tip: string; valoare: string };
  grupaPct: string;
  completareLa: { id: string; numarComplet: string } | null;
  motivCompletare: string | null;
  completari: { id: string; numarComplet: string; motiv: string | null; status: StatusOferta }[];
  note: string | null;
  adresaLucrarii: string | null;
  localitate: string | null;
  precizariZonaB: string | null;
  livrareBilka?: LivrareBilka | null;
  invelitori: unknown[];
  linii: unknown[];
  sipci: unknown[];
  zonaB: unknown[];
  // S29 (BUG-20)
  randuriGoale?: RandGolSalvat[];
  // S29b: produsele din catalog ale liniilor si ale randurilor goale (treapta, sistemul, culorile lor)
  produseCatalog?: ProdusEditor[];
  structura?: { rezultat: StructuraOferta | null; eroare: string | null } | null;
  // S14: preturile (filtrate pe rol pe server), versiunile, "preturi vechi", preluarea
  preturi?: { rezultat: RezultatPreturi | null; eroare: string | null } | null;
  // S33 (M21 a): lista „Din ce e compus prețul” - partea fiecarei rubrici din totalul in lei (null: fara rezultat)
  compunere?: Compunere | null;
  // S33 (M21 b): pe o varianta, comparatia cu varianta din care a fost facuta (null: varianta 1, ciorna, fara rezultat)
  fataDeVarianta?: FataDeVarianta | null;
  // S33 (M21 d): pragul saltului de total, in procente (lista de optiuni "prag_salt_total"); null = fara rand activ
  pragSaltTotal?: number | null;
  versiuni?: VersiuneOferta[];
  preturiVechi?: boolean;
  // S33 (BUG-36): ce spune atentionarea „⚠ prețuri vechi” - cate produse, pe ce lista, si produsele care nu mai
  // sunt in lista activa, pe nume (null = nimic de spus)
  atentionarePreturi?: AtentionarePreturi | null;
  preluataDin?: { id: string; numarComplet: string } | null;
  discountGeneralPct?: string | null;
  discountImplicitPct?: string | null;
  // S15: avansul, montatorul / recomandarea, comanda minima, rezultatul salvat, istoricul
  avansLei?: string | null;
  montator?: Montator | null;
  // S26b (M8): "montator" de mai sus = RECOMANDAREA (cu comisionul); montatorul de executie separat
  montatorExecutie?: Persoana | null;
  comisionRecomandareLei?: string | null;
  comisionAchitat?: boolean;
  comanda?: ComandaMinima | null;
  rezultatSalvatLa?: string | null;
  areIstoric?: boolean;
  // S31, oprirea 3 (M19): oferta a fost transmisa clientului (statusul nu mai e „În lucru” sau are un PDF marcat
  // „transmis”) - la prima modificare de produse sau preturi, pagina intreaba: varianta noua sau modifici aici
  aFostTransmisa?: boolean;
  sumeModificate?: string[];
  // S31 (BUG-33 b): invelitorile salvate fara culoare (id-urile lor) - se pot oferta, dar opresc „Comandat” si formularul Bilka
  invelitoriFaraCuloare?: string[];
  // S30 (M13): locatia lucrarii - a ofertei pana la „Comandat”, apoi cea de pe comanda ("locatieDinComanda");
  // pragul de precizie al pozitiei luate cu „Ia locația de aici” vine de la server (un singur loc)
  locatie?: { url: string; lat: string | null; lng: string | null; sursa: "LINK" | "COORDONATE" | "GPS" | "COMANDA" | null; precizieM: number | null; de: string | null; la: string | null } | null;
  locatieDinComanda?: boolean;
  pragLocatieM?: number;
  numaratori?: { notite: number; atasamente: number; istoric: number; documente: number };
  poateModificaSume?: boolean;
  poateModifica: boolean;
  createdAt: string;
  updatedAt: string;
};

// S14: rezultatul motorului cu preturi, asa cum pleaca spre ecran (Agentul nu
// primeste pretul de baza; Administratorul il primeste)
export type LiniePret = {
  id: string;
  cod: string;
  denumire: string;
  rubrica: string;
  um: string;
  cantitate: string;
  bazaEur?: string;
  achizitieContEur: string;
  achizitieRealaEur: string;
  achizitieContLeiCuTva: string;
  pretDocumentEur: string;
  valoareEur: string;
  pretListaEur?: string;
  discountPct?: string;
  pretNetEur?: string;
  pretFix: boolean;
  pretFixPreluat: boolean;
  achizitieRealaDocEur: string;
  subAchizitie: boolean;
  pachet?: string;
};

// blocul de vanzari al rezultatului motorului (nu randul tabelului de vanzari, mai jos)
export type RandVanzariMotor = { pretVanzareLei: string; costAchizitieLei: string; adaosNetLei: string; adaosBrutLei: string; tabel: "propriu" | "administrator"; nota?: string };

export type RezultatPreturi = {
  cursBnr: string;
  cursAchizitie: string;
  linii: LiniePret[];
  // S29 (BUG-21): id-urile liniilor in ordinea de afisare (ecranul ofertei, de sus in jos)
  ordineAfisare?: string[];
  totaluri: {
    achizitieContEurFaraTva: string;
    achizitieContLeiFaraTva: string;
    achizitieContLeiCuTva: string;
    achizitieRealaLeiCuTva: string;
    tintaLeiCuTva: string;
    adaosRealPct: string;
    adaosRealPctExact: string;
    marjaLei: string;
    documentFaraTvaEur: string;
    tvaEur: string;
    documentCuTvaEur: string;
    documentTotalLei: string;
    totalListaFaraTvaEur?: string;
    discountGeneralEur?: string;
  };
  vanzari: RandVanzariMotor | null;
  lucrare: RandVanzariMotor | null;
  abatereEur: string;
  garda: { respectata: boolean; liniiSubAchizitie: string[]; aplicata: boolean };
  zonaB?: { suplimentTotalLei: string; tabelFacturare: { faraTvaEur: string; tvaEur: string; cuTvaEur: string; totalLei: string } };
  avertizari: string[];
  comandabil: { da: boolean; motive: string[] };
};

export type VersiuneOferta = { id: string; versiune: number; curenta: boolean; status: StatusOferta; tintaTip: string; tintaValoare: string; updatedAt: string };

export type TipPretFixIntrare = "eur_fara_tva" | "eur_cu_tva" | "lei_fara_tva" | "lei_cu_tva" | "achizitie_plus_pct";

export type DatePreturi = {
  mentiuni?: string | null;
  tinta?: { tip: "ADAOS_PCT" | "TOTAL_CU_TVA_LEI"; valoare: string };
  modPrezentare?: "SIMPLU" | "LISTA_DISCOUNT_GENERAL" | "DISCOUNT_PER_LINIE";
  discountGeneralPct?: string | null;
  discountImplicitPct?: string | null;
  linii?: { id: string; pretFix?: { tip: TipPretFixIntrare; valoare: string } | null; discountPct?: string | null }[];
};

export type SursaPreluare = { id: string; numarComplet: string; versiune: number; data: string; status: StatusOferta; client: { nume: string; localitate: string | null } };

// eroarea gardei: serverul refuza cu 409 si intoarce liniile vinovate
export class EroareGarda extends Error {
  linii: { id: string; cod: string; denumire: string }[];
  constructor(message: string, linii: { id: string; cod: string; denumire: string }[]) {
    super(message);
    this.linii = linii;
  }
}

async function cererePreturi<T>(cale: string, optiuni?: RequestInit): Promise<T> {
  const raspuns = await fetch(`${BAZA_API}${cale}`, { credentials: "include", headers: { "Content-Type": "application/json" }, ...optiuni });
  if (!raspuns.ok) {
    const corp = await raspuns.json().catch(() => ({}));
    if (raspuns.status === 409 && Array.isArray(corp.liniiSubAchizitie)) throw new EroareGarda(corp.eroare ?? "Sub achiziție", corp.liniiSubAchizitie);
    throw eroareDinRaspuns(raspuns.status, corp);
  }
  return raspuns.json() as Promise<T>;
}

export const apiPreturi = {
  salveaza: (id: string, date: DatePreturi) => cererePreturi<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/preturi`, { method: "PUT", body: JSON.stringify(date) }),
  varianta: (id: string) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/varianta`, { method: "POST" }),
  faCurenta: (id: string) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/curenta`, { method: "PUT" }),
  surse: (id: string, q: string) => cerere<{ oferte: SursaPreluare[] }>(`/api/oferte/${id}/surse-preluare?q=${encodeURIComponent(q)}`),
  preia: (id: string, sursaId: string) => cererePreturi<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/preia-preturi`, { method: "POST", body: JSON.stringify({ sursaId }) }),
  renunta: (id: string, tinta: { tip: "ADAOS_PCT" | "TOTAL_CU_TVA_LEI"; valoare: string }) => cererePreturi<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/renunta-preluare`, { method: "POST", body: JSON.stringify({ tinta }) }),
  completare: (id: string, motiv: string, text: string | null) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/completare`, { method: "POST", body: JSON.stringify({ motiv, text }) }),
  curs: (id: string) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/curs`, { method: "POST" }),
  recalculeaza: (id: string) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/recalculeaza-preturi`, { method: "POST" }),
};

export const apiOptiuni = {
  lista: (lista: "motiv_completare" | "sursa_client" | "ordine_finisaj" | "metoda_plata") => cerere<{ lista: string; optiuni: { valoare: string; ordine: number }[] }>(`/api/oferte/optiuni/${lista}`),
};

export type PretRapid = {
  produs: ProdusEditor;
  pret: { achizitieContEur: string; achizitieContLeiCuTva: string; um: string; cursAchizitie: string; dataCurs: string; avertizareCurs: string | null; pretBazaEur?: string };
};

export const apiPretRapid = {
  cauta: (q: string) => cerere<{ produse: ProdusEditor[] }>(`/api/pret-rapid?q=${encodeURIComponent(q)}`),
  pret: (produsId: string) => cerere<PretRapid>(`/api/pret-rapid/${produsId}`),
};

// S26b (M8): lista de persoane a agentului - montatori, constructori, colaboratori
export type TipPersoana = "MONTATOR" | "CONSTRUCTOR" | "COLABORATOR";
export const ETICHETA_TIP_PERSOANA: Record<TipPersoana, string> = { MONTATOR: "montator", CONSTRUCTOR: "constructor", COLABORATOR: "colaborator" };
// "adaugatDeNume" (S27, BUG-16): cine a adaugat persoana in lista, cand nu e chiar agentul listei
export type Montator = { id: string; nume: string; telefon: string; localitate: string | null; tip: TipPersoana; activ?: boolean; utilizator?: { id: string; nume: string }; adaugatDeNume?: string | null };
// S26b (M8): montatorul de executie (nume + telefon, ca text); recomandarea de pe comanda
export type Persoana = { nume: string; telefon: string | null };
// S26b (M5): pretul de vanzare ajustat pe comanda dupa "Comandat"
export type PretAjustat = { versiune: number; totalInitialLei: string; totalVechiLei: string; motiv: string; de: string; la: string };
export type AjustarePret = { versiune: number; totalVechiLei: string; totalNouLei: string; totalVechiCuTvaEur: string; totalNouCuTvaEur: string; motiv: string; de: string; moment: string };
export type ComandaMinima = { id: string; rezumat: string; totalCuTvaEur: string; totalLei: string; avansLei: string; restLei: string; statusLogistic: string; data: string; responsabil: string; livrareBilka?: LivrareBilka | null; montator?: Persoana | null; pretAjustat?: PretAjustat | null };
export type IntrareIstoric = { id: string; moment: string; numeUtilizatorLaMoment: string; tip: string; camp: string | null; valoareInainte: string | null; valoareDupa: string | null; mentiuni: string | null };
export type Notita = { id: string; text: string; numeUtilizatorLaMoment: string; moment: string };
export type Atasament = { id: string; nume: string; tipMime: string | null; marime: number | null; moment: string; incarcatDe: string | null };

export const apiStatus = {
  // S31, oprirea 4 (M16): la „Comandat” pleaca si metoda de plata a comenzii, cand e aleasa (optionala)
  schimba: (id: string, status: StatusOferta, extra: { avansLei?: string | null; mentiuni?: string | null; livrareBilka?: AlegereLivrareBilka; metodaPlata?: string | null } = {}) =>
    cererePreturi<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/status`, { method: "PUT", body: JSON.stringify({ status, ...extra }) }),
  // S26a (M7): alegerea livrarii de la Bilka, cat oferta nu e "Comandat"
  livrareBilka: (id: string, alegere: AlegereLivrareBilka, mentiuni: string | null) =>
    cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/livrare-bilka`, { method: "PUT", body: JSON.stringify({ ...alegere, mentiuni }) }),
  istoric: (id: string) => cerere<{ areIstoric: boolean; intrari: IntrareIstoric[]; sumeModificate: string[] }>(`/api/oferte/${id}/istoric`),
  montator: (id: string, date: { montatorId?: string | null; montatorNou?: { nume: string; telefon: string; localitate?: string | null; tip: TipPersoana }; comisionRecomandareLei?: string | null; montatorExecutie?: { nume: string; telefon: string } | null; mentiuni?: string | null }) =>
    cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/montator`, { method: "PUT", body: JSON.stringify(date) }),
  leaga: (id: string, ofertaId: string, motiv: string, text: string | null, mentiuni: string | null) =>
    cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/completare-la`, { method: "PUT", body: JSON.stringify({ ofertaId, motiv, text, mentiuni }) }),
  copie: (id: string, client?: ClientDate) => cerere<{ oferta: OfertaDetaliu }>(`/api/oferte/${id}/copie`, { method: "POST", body: JSON.stringify(client ? { client } : {}) }),
};

export type TipDocument = "OFERTA" | "REZUMAT" | "DETALIATA" | "TABEL_FACTURARE";
// S16b: formularul de comanda Bilka apare in lista documentelor, dar nu se genereaza din "PDF ▾"
export type TipDocumentOrice = TipDocument | "FORMULAR_BILKA";
export type DocumentOferta = { id: string; tip: TipDocumentOrice; eticheta: string; versiune: number; nume: string; marime: number; pagini: number | null; generatLa: string; generatDe: string | null; transmisLa: string | null; canal: string | null; formularNr: number | null; avertizari: string | null; inainteDeSchimbareaLivrarii?: boolean; /* S30 (BUG-28): produsele ofertei s-au schimbat dupa generare */ peNecesarulVechi?: boolean; /* S31, oprirea 3 (BUG-32): PDF de oferta generat inainte de o modificare; (M21 c) totalul de pe el si cel de acum, doar la cel marcat */ peOfertaVeche?: boolean; totalPeDocument?: string | null; totalAcum?: string | null };

export const apiDocumente = {
  lista: (id: string) => cerere<{ documente: DocumentOferta[]; tipuriPermise: TipDocument[] }>(`/api/oferte/${id}/documente`),
  genereaza: (id: string, tip: TipDocument) => cerere<{ document: DocumentOferta }>(`/api/oferte/${id}/documente`, { method: "POST", body: JSON.stringify({ tip }) }),
  transmis: (id: string, did: string, canal: "WHATSAPP" | "EMAIL" | "PRINT", mentiuni: string | null) => cerere<{ document: DocumentOferta }>(`/api/oferte/${id}/documente/${did}/transmis`, { method: "PUT", body: JSON.stringify({ canal, mentiuni }) }),
  cale: (id: string, did: string) => `${BAZA_API}/api/oferte/${id}/documente/${did}`,
};

// S16b: formularele de comanda Bilka (un .xlsm per formular R10), de la "De comandat" si la "Comandat"
export const apiFormulareBilka = {
  genereaza: (id: string) => cerere<{ documente: DocumentOferta[]; avertizari: string[] }>(`/api/oferte/${id}/formulare-bilka`, { method: "POST", body: "{}" }),
};

export const apiMontatori = {
  lista: (q: string) => cerere<{ montatori: Montator[] }>(`/api/montatori?q=${encodeURIComponent(q)}`),
  creeaza: (m: { nume: string; telefon: string; localitate?: string | null; tip: TipPersoana }) => cerere<{ montator: Montator }>("/api/montatori", { method: "POST", body: JSON.stringify(m) }),
};

export const apiNotite = {
  lista: (id: string) => cerere<{ notite: Notita[] }>(`/api/oferte/${id}/notite`),
  adauga: (id: string, text: string) => cerere<{ notita: Notita }>(`/api/oferte/${id}/notite`, { method: "POST", body: JSON.stringify({ text }) }),
  atasamente: (id: string) => cerere<{ atasamente: Atasament[] }>(`/api/oferte/${id}/atasamente`),
  incarca: async (id: string, fisier: File) => {
    const f = new FormData();
    f.append("fisier", fisier);
    return cerereFormular<{ atasament: Atasament }>(`/api/oferte/${id}/atasamente`, f);
  },
  caleDescarcare: (id: string, aid: string) => `${BAZA_API}/api/oferte/${id}/atasamente/${aid}`,
};

export type AntetOferta = { data?: string; sursaClient?: string | null; note?: string | null; adresaLucrarii?: string | null; localitate?: string | null; mentiuni?: string | null };

export type CursAzi = { cursBnr: string; cursAchizitie: string; dataCurs: string; sursaCurs: string; avertizareCurs: string | null };
export type CursZi = { data: string; curs: string; sursa: string };
export type IncercareCurs = { la: string; sursa: string; reusit: boolean; salvate: number; mesaj: string };

const BAZA_OFE = "/api/oferte";

export const apiOferte = {
  lista: (f: FiltreOferte) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) {
      if (v === undefined || v === "" || v === false) continue;
      p.set(k, v === true ? "da" : String(v));
    }
    return cerere<ListaOferte>(`${BAZA_OFE}?${p.toString()}`);
  },
  // "clientExistentId" (S27, BUG-15) = clientul ales din sugestii
  creeaza: (client: ClientDate, antet?: AntetOferta, clientExistentId?: string | null) => cerere<{ oferta: OfertaDetaliu }>(BAZA_OFE, { method: "POST", body: JSON.stringify({ client, antet, ...(clientExistentId ? { clientExistentId } : {}) }) }),
  detaliu: (id: string) => cerere<{ oferta: OfertaDetaliu }>(`${BAZA_OFE}/${id}`),
  antet: (id: string, antet: AntetOferta) => cerere<{ oferta: OfertaDetaliu }>(`${BAZA_OFE}/${id}/antet`, { method: "PUT", body: JSON.stringify(antet) }),
  // S30 (M13): locatia lucrarii - text (link de harta sau coordonate), pozitia aparatului sau stergerea; "avertizare" = in afara Romaniei
  locatie: (id: string, corp: { text?: string; gps?: { lat: number; lng: number; precizieM: number }; sterge?: true; mentiuni?: string | null }) =>
    cerere<{ oferta: OfertaDetaliu; avertizare: string | null }>(`${BAZA_OFE}/${id}/locatie`, { method: "PUT", body: JSON.stringify(corp) }),
  // "legare" = raspunsul la propunerea de legare (S26a, M6): acelasi client / client nou cu telefonul dublat
  client: (id: string, client: ClientDate & { mentiuni?: string | null; legare?: "leaga" | "pastreaza"; clientExistentId?: string | null }) => cerere<{ oferta: OfertaDetaliu }>(`${BAZA_OFE}/${id}/client`, { method: "PUT", body: JSON.stringify(client) }),
  contor: (serie: string) => cerere<{ serie: string; ultimulNumar: number }>(`${BAZA_OFE}/contor/${serie}`),
  seteazaContor: (serie: string, ultimulNumar: number) => cerere<{ serie: string; ultimulNumar: number }>(`${BAZA_OFE}/contor/${serie}`, { method: "PUT", body: JSON.stringify({ ultimulNumar }) }),
};

// S32 (M15): ciorna. "deschide" = butonul „Ciornă” (creeaza una sau o redeschide pe cea goala a contului);
// "lista" = „Ciornele mele”; "cePrimeste" = ce arata fereastra „Treci la ofertă” inainte de trecere (numarul
// urmator, data si cursul zilei - doar citire); "trece" = „Treci la ofertă”
// S33 (BUG-36): "listaSchimbata" = vreun pret de baza din ciorna difera de cel din lista activa (la trecere,
// oferta porneste pe lista activa); "totalDupaLei" (pct. 12) = totalul pe care il are oferta imediat dupa trecere
export type TrecereCiorna = { numarComplet: string | null; faraSerie: string | null; data: string; cursBnr: string; dataCurs: string; avertizareCurs: string | null; cursCiorna: string; cursSchimbat: boolean; listaSchimbata?: boolean; pentruCine: string | null; totalCiornaLei: string | null; totalDupaLei?: string | null };
// totalul din ciorna langa cel de dupa trecere („Decizii la planul S32” pct. 8) si ce s-a schimbat la trecere
export type TotaluriTrecere = { totalCiornaLei: string | null; totalLei: string | null; cursSchimbat?: boolean; listaSchimbata?: boolean };
// S33 (BUG-36): atentionarea despre preturile de baza ale ofertei, fara cifre de pret (o vede si Agentul)
// ("produseAltPret": dintre cele vechi, cele care au pret in lista activa, dar altul - forma a doua a textului)
export type AtentionarePreturi = { produseVechi: number; produseAltPret: number; produseTotal: number; listaOfertei: string | null; listaActiva: string | null; aceeasiLista: boolean; faraPretActiv: string[]; dezactivate: string[] };
export type Ciorna = { id: string; inceputaLa: string; pentruCine: string | null; continut: string | null; totalLei: string | null };
export const apiCiorne = {
  deschide: () => cerere<{ oferta: OfertaDetaliu; noua: boolean }>(`${BAZA_OFE}/ciorna`, { method: "POST", body: "{}" }),
  lista: () => cerere<{ ciorne: Ciorna[]; numar: number }>(`${BAZA_OFE}/ciorne`),
  pentruCine: (id: string, pentruCine: string | null) => cerere<{ oferta: OfertaDetaliu }>(`${BAZA_OFE}/${id}/pentru-cine`, { method: "PUT", body: JSON.stringify({ pentruCine }) }),
  sterge: (id: string) => cerere<{ stearsa: true }>(`${BAZA_OFE}/${id}/ciorna`, { method: "DELETE" }),
  cePrimeste: (id: string) => cerere<{ trecere: TrecereCiorna }>(`${BAZA_OFE}/${id}/treci-la-oferta`),
  trece: (id: string, client: ClientDate, antet?: AntetOferta, clientExistentId?: string | null) =>
    cerere<{ oferta: OfertaDetaliu; trecere: TotaluriTrecere }>(`${BAZA_OFE}/${id}/treci-la-oferta`, { method: "POST", body: JSON.stringify({ client, antet, ...(clientExistentId ? { clientExistentId } : {}) }) }),
};

export const apiClienti = {
  // "nume" (S27, BUG-15): sugestiile pe numele clientului, in vizibilitatea contului
  cauta: (f: { telefon?: string; q?: string; nume?: string }) => {
    const p = new URLSearchParams();
    if (f.telefon) p.set("telefon", f.telefon);
    if (f.q) p.set("q", f.q);
    if (f.nume) p.set("nume", f.nume);
    return cerere<{ clienti: Client[] }>(`/api/clienti?${p.toString()}`);
  },
  fisa: (id: string) =>
    cerere<{
      client: Client;
      // S28 (BUG-19): contul are cosul de stergere pe aceasta fisa
      poateSterge: boolean;
      oferte: { id: string; numarComplet: string; data: string; status: StatusOferta; statusLa: string; updatedAt: string; utilizator: { id: string; nume: string }; completareLa: { serie: string; numar: number } | null; motivCompletare: string | null }[];
    }>(`/api/clienti/${id}`),
  // S28 (BUG-19): stergerea explicita a unui camp din fisa (e-mail, observatii, adresa), cu jurnal
  stergeCamp: (id: string, camp: "email" | "observatii" | "adresa") => cerere<{ client: Client }>(`/api/clienti/${id}/campuri/${camp}`, { method: "DELETE" }),
};

export const apiCurs = {
  azi: () => cerere<{ azi: CursAzi | null; ultimele: CursZi[]; ultimaIncercare: IncercareCurs | null; eroare?: string }>("/api/curs"),
  preia: (istoric: boolean) => cerere<{ salvate: number; sursa: string; mesaj: string; ultimaIncercare: IncercareCurs | null }>("/api/curs/preia", { method: "POST", body: JSON.stringify({ istoric }) }),
  manual: (data: string, curs: string) => cerere<{ ok: true }>("/api/curs/manual", { method: "POST", body: JSON.stringify({ data, curs }) }),
};

export const apiOfertare = {
  cont: () => cerere<{ utilizator: Utilizator; firma: { id: string; denumire: string } | null }>("/api/cont"),
};

// data in format romanesc (zz.ll.aaaa)
export function dataRo(iso: string | Date | null | undefined): string {
  if (!iso) return "–";
  const d = typeof iso === "string" ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso) : iso;
  return d.toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// "azi, 17:40" / "ieri, 09:12" / "16.09, 18:05"
export function momentRelativ(iso: string): string {
  const d = new Date(iso);
  const azi = new Date();
  const ora = d.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  const aceeasiZi = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (aceeasiZi(d, azi)) return `azi, ${ora}`;
  const ieri = new Date(azi.getTime() - 24 * 3600 * 1000);
  if (aceeasiZi(d, ieri)) return `ieri, ${ora}`;
  return `${d.toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit" })}, ${ora}`;
}

// --- Editorul ofertei: catalogul pentru editor si zona produselor (S13) ---

export type ProdusEditor = {
  id: string;
  cod: string;
  denumire: string;
  um: string;
  categorie: string | null;
  compartiment: string;
  grup: string;
  familie: string | null;
  varianta: string | null;
  optiune: string | null;
  finisaj: string | null;
  grosime: string | null;
  sistem: string | null;
  treapta: string | null;
  desfasurata: string | null;
  latimeTotalaM: string | null;
  latimeTotalaMm: string | null;
  modulCm: string | null;
  culoriDisponibile: string | null;
  tablaPlana: "mp" | "coala" | null;
};

export type ReferinteEditor = {
  culori: { furnizor: string; finisaj: string; grosime: string; culoare: string }[];
  trepte: { treapta: string; deLaMm: number; panaLaMm: number }[];
  variante: { model: string; variantaProfil: string; restrictii: string | null }[];
  categorii: { denumire: string; zona: string; ordine: number }[];
  categoriiListe: { rubrica: string; categorieInvelitoare: string }[];
  // S29b (M14): ordinea finisajelor in listele de selectie - lista de referinta "ordine_finisaj"
  ordineFinisaje?: string[];
};

export type CheieEditor = { finisaj?: string; grosime?: string; sistem?: string };

export type PozitieEditor = { lungimeM: string; bucati: number };

export type InvelitoareEditor = {
  cheie: string;
  produsId: string;
  culoare?: string | null;
  latimeTotalaM?: string;
  mpDirect?: string | null;
  panotaj: PozitieEditor[];
  variantaProfil?: string | null;
  // S16b: montajul tablei cutate (acoperis / perete), doar pentru formularul Bilka
  montaj?: "acoperis" | "perete" | null;
};

export type LinieEditor = {
  cheie: string;
  rubrica: string;
  produsId: string;
  cantitate: string;
  invelitoare?: string | null;
  culoare?: { ral: string; finisaj?: string | null; grosime?: string | null } | null;
  pozitii?: PozitieEditor[];
};

export type SipcaEditor = {
  linie: string;
  model: string;
  culoare?: string | null;
  varianta: "comanda" | "calcul";
  tronsoane?: { lungimeSipcaM: string; lungimeTronsonM: string; distantaMm: string }[];
};

export type ZonaBEditor = { denumire: string; um: string; cantitate: string; sumaLei: string; contineTva: boolean; preiaInFactura: boolean };

export type StareProduse = {
  mentiuni?: string | null;
  grupaPct?: string;
  precizariZonaB?: string | null;
  invelitori: InvelitoareEditor[];
  linii: LinieEditor[];
  // rubricile de sipca, oricate (M1)
  sipci: SipcaEditor[];
  zonaB: ZonaBEditor[];
  // S29 (BUG-20): randurile adaugate cu "+" si lasate fara cantitate; "dupaLinii" = cate linii cu cantitate
  // stau inaintea randului in ordinea editorului (locul lui pe ecran)
  randuriGoale: RandGolEditor[];
};
export type RandGolEditor = { rubrica: string; produsId: string; invelitoare: string | null; culoare: { ral: string; finisaj: string | null; grosime: string | null } | null; dupaLinii: number };
// randul fara cantitate, asa cum vine din oferta salvata (datele produsului copiate, ca la linii)
export type RandGolSalvat = {
  id: string;
  ordine: number;
  dupaLinii: number;
  rubrica: string;
  produsId: string | null;
  cod: string;
  denumire: string;
  um: string;
  finisaj: string | null;
  grosime: string | null;
  grup: string | null;
  familie: string | null;
  optiune: string | null;
  sistem: string | null;
  invelitoareId: string | null;
  culoareRal: string | null;
  culoareFinisaj: string | null;
  culoareGrosime: string | null;
};

export type StructuraOferta = {
  cantitati: {
    invelitori: { id: string; mp: string; mpPanotaj: string; mpDirect: string; coli: number; integralPanotata: boolean }[];
    accesoriiMl: { linieId: string; ml: string }[];
    sipci: { id: string; tronsoane: { bucati: number; ml: string }[]; bucatiTotal: number; mlTotal: string }[];
  };
  comandabil: { da: boolean; motive: string[] };
  linii: { id: string; cod: string; um: string; cantitate: string; pachet?: string }[];
  pachete: { id: string; nume: string; tip: string; linii: string[] }[];
  // M3 (S17a): pe langa text, continutul structurat (id-uri) - folosit de generatorul formularului
  formulareBilka: { nr: number; pachete: string[]; continut: string; invelitoarePrincipala?: string; invelitoriSecundare: string[]; linii: string[]; pluvial: { finisaj: string; sistem: string; ral: string; linii: string[] }[]; sipca?: { id: string; linii: string[] }; lungimi: string[] }[];
  textFormulare: string;
  avertizari: string[];
};

// liniile si invelitorile salvate, asa cum vin in detaliul ofertei (snapshot, fara pret)
export type InvelitoareSalvata = {
  id: string;
  ordine: number;
  rol: string;
  produsId: string | null;
  cod: string;
  denumire: string;
  um: string;
  finisaj: string | null;
  grosime: string | null;
  grup: string | null;
  familie: string | null;
  optiune: string | null;
  culoare: string | null;
  latimeTotalaM: string;
  mpDirect: string | null;
  variantaProfil: string | null;
  montaj: string | null;
  panotaj: { id: string; ordine: number; lungimeM: string; bucati: number }[];
};

export type LinieSalvata = {
  id: string;
  ordine: number;
  rubrica: string;
  produsId: string | null;
  cod: string;
  denumire: string;
  um: string;
  finisaj: string | null;
  grosime: string | null;
  grup: string | null;
  familie: string | null;
  optiune: string | null;
  cantitate: string;
  invelitoareId: string | null;
  culoareRal: string | null;
  culoareFinisaj: string | null;
  culoareGrosime: string | null;
  // sistemul pluvial salvat pe linie (M2)
  sistem?: string | null;
  pozitii: { id: string; ordine: number; lungimeM: string; bucati: number }[];
};

export type SipcaSalvata = {
  id: string;
  ordine: number;
  linieId: string;
  model: string;
  culoare: string | null;
  latimeSipcaMm: string;
  varianta: "COMANDA" | "CALCUL";
  tronsoane: { ordine: number; lungimeSipcaM: string; lungimeTronsonM: string; distantaMm: string }[];
};

export type ZonaBSalvata = { id: string; ordine: number; denumire: string; um: string; cantitate: string; sumaLei: string; contineTva: boolean; preiaInFactura: boolean };

const BAZA_CATALOG_EDITOR = "/api/oferte/catalog";

function cuParametri(cale: string, p: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `${cale}?${s}` : cale;
}

export const apiCatalogEditor = {
  invelitori: () => cerere<{ produse: ProdusEditor[] }>(`${BAZA_CATALOG_EDITOR}/invelitori`),
  referinte: () => cerere<ReferinteEditor>(`${BAZA_CATALOG_EDITOR}/referinte`),
  listaImplicita: (rubrica: string, categorieInvelitoare: string | undefined, cheie: CheieEditor) =>
    cerere<{ produse: (ProdusEditor & { ordine: number; numeLista: string })[]; nerezolvate: { ordine: number; nume: string; candidati: number }[] }>(
      cuParametri(`${BAZA_CATALOG_EDITOR}/liste-implicite`, { rubrica, categorieInvelitoare, ...cheie }),
    ),
  cauta: (q: string, categorie: string | undefined, cheie: CheieEditor) => cerere<{ produse: ProdusEditor[]; total: number }>(cuParametri(`${BAZA_CATALOG_EDITOR}/cauta`, { q, categorie, ...cheie })),
  speciale: (categorie: string, cheie: CheieEditor) => cerere<{ produse: ProdusEditor[] }>(cuParametri(`${BAZA_CATALOG_EDITOR}/speciale`, { categorie, ...cheie })),
  pluvial: (finisaj: string, sistem: string) => cerere<{ implicite: (ProdusEditor & { ordine: number; numeLista: string })[]; nerezolvate: { nume: string }[]; restul: ProdusEditor[] }>(cuParametri(`${BAZA_CATALOG_EDITOR}/pluvial`, { finisaj, sistem })),
  sipca: () => cerere<{ produse: ProdusEditor[] }>(`${BAZA_CATALOG_EDITOR}/sipca`),
  // S31 (BUG-31): produsele date, fiecare fata de cheia unei invelitori - „acelasi produs pe cheia ei”
  echivalente: (cheie: { finisaj: string; grosime: string }, produse: string[]) =>
    cerere<{ potriviri: { produsId: string; fel: "acelasi" | "echivalent" | "auxiliar" | "fara-echivalent"; produs: ProdusEditor | null }[] }>(`${BAZA_CATALOG_EDITOR}/echivalente`, { method: "POST", body: JSON.stringify({ ...cheie, produse }) }),
};

export const apiProduseOferta = {
  salveaza: (id: string, stare: StareProduse) => cerere<{ oferta: OfertaDetaliu }>(`${BAZA_OFE}/${id}/produse`, { method: "PUT", body: JSON.stringify(stare) }),
};

// ---------------------------------------------------------------- S19: comenzile (FISA-COMENZI cap. 1, 3, 4b, 6)

export type StatusLogistic = "COMANDAT" | "RECEPTIONAT" | "RECEPTIONAT_PARTIAL" | "LIVRAT";
export const STATUSURI_LOGISTICE: StatusLogistic[] = ["COMANDAT", "RECEPTIONAT", "RECEPTIONAT_PARTIAL", "LIVRAT"];
export const ETICHETA_STATUS_LOGISTIC: Record<StatusLogistic, string> = { COMANDAT: "Comandat", RECEPTIONAT: "Recepționat", RECEPTIONAT_PARTIAL: "Recepționat parțial", LIVRAT: "Livrat" };

export type ContScurt = { id: string; nume: string; rol: string };
export type RandComanda = {
  id: string;
  numarComplet: string;
  tip: "DIN_OFERTA" | "MANUALA";
  manuala: boolean;
  data: string;
  intratLa: string;
  firma: { id: string; denumire: string };
  responsabil: ContScurt;
  contAlocat: ContScurt | null;
  neidentificata: boolean;
  ofertaId: string | null;
  completareLa: { numarComplet: string; motiv: string | null } | null;
  // "adresa" (S27, M10) = adresa lucrarii
  client: { nume: string; telefon: string; localitate: string | null; adresa?: string | null };
  rezumat: string;
  // S26b (M8): coloana Montator = montatorul de executie; recomandarea (persoana cu comisionul) separat
  montator: Persoana | null;
  recomandare: Persoana | null;
  // S26b (M5): pretul ajustat dupa "Comandat" (null = pretul de la "Comandat")
  pretAjustat: PretAjustat | null;
  totalLei: string;
  totalCuTvaEur: string;
  avansLei: string;
  restLei: string;
  statusLogistic: StatusLogistic;
  statusLogisticEticheta: string;
  statusLogisticLa: string | null;
  notaLipsuri: string | null;
  livratLa: string | null;
  livrare: { indicatii: string | null; nume: string | null; la: string | null; data: string | null };
  facturare: { firma: string | null; cui: string | null; adresa: string | null } | null;
  // S20
  incasare: { status: StatusIncasare; eticheta: string; incasatLei: string; restLei: string; propuseLei: string; propuse: number; confirmate: number };
  // S31, oprirea 4 (M16): cum plateste clientul ce a ramas de platit; null = fara metoda
  metodaPlata?: string | null;
  comision: { lei: string; achitat: boolean; achitatLa: string | null; achitatDe: string | null } | null;
  inchisa: boolean;
  // S22: nota si statusul paletului; retururile active pe scurt
  palet: PaletComanda | null;
  retururi: { id: string; numar: number; sumaCuTvaLei: string; deRegularizat: boolean }[];
  // S23: linkul la locatia lucrarii
  locatieUrl: string | null;
  // S30 (BUG-23): campurile comenzii manuale corectate dupa creare (asterisc rosu; istoricul e in detaliu)
  corectat: string[];
  // S26a (M7): livrarea de la Bilka (textul doar la "direct in santier")
  livrareBilka: LivrareBilka | null;
};
// S23: avizul de insotire a marfii (unul per livrare) si fisa soferului
export type LinieAviz = { id: string; linieId: string | null; pozitieId: string | null; cod: string | null; denumire: string; um: string; cantitate: string; lungimeM: string | null; bucati: number | null };
export type AvizComanda = { id: string; numar: number; dataLivrarii: string; partial: boolean; coli: number; piese: string; generatDe: string; moment: string; documentId: string | null; linii: LinieAviz[] };
export type PozitieAviz = { pozitieId: string; lungimeM: string; bucati: number; livrate: number; propuse: number };
export type LinieDeAvizat = { linieId: string; cod: string; denumire: string; um: string; banda: string; cantitateComandata: string; livrata: string; propusa: string | null; latimeTotalaM: string | null; panotaj: PozitieAviz[] | null };
export type StructuraAviz = { avize: AvizComanda[]; linii: LinieDeAvizat[]; dataPropusa: string; manuala: boolean; poateGenera: boolean };
export type BlocFisa = {
  comandaId: string;
  numarComplet: string;
  completareLa: string | null;
  manuala: boolean;
  client: { nume: string; telefon: string };
  adresa: string | null;
  locatieUrl: string | null;
  rezumat: string;
  coli: string | null;
  categorii: string[];
  livrare: { indicatii: string | null; data: string | null };
  livrareBilka: string | null;
  montator: { nume: string; telefon: string | null } | null;
  restLei: string;
  // S31, oprirea 4 (M16): metoda comenzii si ce inseamna pentru sofer (true = se incaseaza la livrare, false = nu,
  // null = ca pana la S31: fara metoda sau fara nimic de incasat)
  metodaPlata?: string | null;
  seIncaseazaLaLivrare?: boolean | null;
  statusLogistic: StatusLogistic;
  avize: { id: string; numar: number; dataLivrarii: string; partial: boolean; documentId: string | null }[];
};
export type FisaSoferului = { data: string; dataText: string; masina: string | null; gestiune: { nume: string; telefon: string | null }; firma: { denumire: string; adresa: string; logo: string | null }; livrari: number; blocuri: BlocFisa[]; avertizari: string[] };
export type PaletComanda = { nota: string; notatDe: string | null; notatLa: string | null; recuperat: boolean; recuperatLa: string | null; recuperatDe: string | null };
export type LinieRetur = { id: string; linieId: string; cod: string; denumire: string; um: string; cantitate: string; pretDocumentEur: string; valoareEur: string; achizitieLei: string };
export type ReturComanda = {
  id: string;
  numar: number;
  data: string;
  stare: "ACTIV" | "ANULAT";
  sumaFaraTvaEur: string;
  tvaEur: string;
  sumaCuTvaEur: string;
  sumaCuTvaLei: string;
  achizitieLei: string;
  cursBnr: string;
  observatii: string | null;
  notatDe: string;
  moment: string;
  anulatLa: string | null;
  anulatDe: string | null;
  motivAnulare: string | null;
  deRegularizat: boolean;
  regularizatLa: string | null;
  regularizatDe: string | null;
  documentId: string | null;
  linii: LinieRetur[];
};
export type LinieReturnabila = { linieId: string; cod: string; denumire: string; um: string; cantitateComandata: string; cantitateReturnata: string; pretDocumentEur: string; achizitieRealaEur: string };
export type StatusIncasare = "NEINCASAT" | "PARTIAL" | "INCASAT";
export type IncasareComanda = { id: string; sumaLei: string; data: string; ceReprezinta: string; stare: "PROPUSA" | "CONFIRMATA" | "ANULATA"; notatDe: string; moment: string; confirmatLa: string | null; confirmatDe: string | null; anulatLa: string | null; anulatDe: string | null; motivAnulare: string | null; /* S31, oprirea 4: metoda sumei (M16) si felul ei (M17); null la incasarile de pana atunci */ metodaPlata?: string | null; fel?: "AVANS" | "PLATA_PARTIALA" | "REST_DE_PLATA" | null; felEticheta?: string | null };
export type IntrareIstoricComanda = { id: string; moment: string; numeUtilizatorLaMoment: string; tip: string; camp: string | null; valoareInainte: string | null; valoareDupa: string | null; mentiuni: string | null };
export type ObservatieComanda = { id: string; moment: string; numeUtilizatorLaMoment: string; text: string };
export type AtasamentComanda = { id: string; nume: string; tipMime: string | null; marime: number | null; moment: string; incarcatDe: string | null };
export type DocumentComanda = { id: string; tip: string; eticheta: string; versiune: number; nume: string; marime: number; generatLa: string; generatDe: string | null; transmisLa: string | null; canal: string | null; formularNr: number | null; inainteDeSchimbareaLivrarii?: boolean; peNecesarulVechi?: boolean; /* S31, oprirea 3 (BUG-32): PDF de oferta generat inainte de o modificare; (M21 c) totalul de pe el si cel de acum, doar la cel marcat */ peOfertaVeche?: boolean; totalPeDocument?: string | null; totalAcum?: string | null };
export type ComandaDetaliu = Omit<RandComanda, "retururi"> & {
  drepturi: { logistic: boolean; detalii: boolean; livrare: boolean; alocare: boolean; bani: boolean; comision: boolean; retur: boolean; anuleazaRetur: boolean; notaPalet: boolean; statusPalet: boolean; aviz: boolean; documente: boolean; fisaSoferului: boolean; locatie: boolean; livrareBilka: boolean; ajustarePret: boolean; montator: boolean; recomandare: boolean; /* S30 (BUG-23) */ corectie: boolean; /* S31, oprirea 4 (M16) */ metodaPlata?: boolean };
  // S31, oprirea 4 (M16): metodele de plata din care se alege (valorile active ale listei de referinta)
  metodePlata?: string[];
  ajustariPret: AjustarePret[];
  incasari: IncasareComanda[];
  retururi: ReturComanda[];
  avize: AvizComanda[];
  istoric: IntrareIstoricComanda[];
  observatii: ObservatieComanda[];
  atasamente: AtasamentComanda[];
  documente: DocumentComanda[];
  formulareBilka: { generate: number; transmise: number; ultimaTrimitere: string | null };
  notiteOferta: ObservatieComanda[];
  atasamenteOferta: AtasamentComanda[];
};
export type FiltreComenzi = { q?: string; status?: StatusLogistic | ""; incasare?: "" | "neincasat" | "partial" | "incasat"; deLa?: string; panaLa?: string; agent?: string; firmaId?: string; aleMele?: boolean; inchise?: boolean; page?: number; pageSize?: number };
export type ListaComenzi = {
  comenzi: RandComanda[];
  total: number;
  page: number;
  pageSize: number;
  numaratori: { active: number; deReceptionat: number; livrate: number; neincasate: number; comisioaneNeachitate: number; neidentificate: number; paletiNerecuperati: number };
  perioada: { deLa: string; panaLa: string };
};
export type ComandaManualaNoua = {
  firmaId?: string;
  client: { nume: string; telefon: string; localitate?: string | null };
  // S28 (BUG-18): localitatea si adresa lucrarii, tinute pe comanda (optionale)
  localitateLucrarii?: string | null;
  adresaLucrarii?: string | null;
  rezumat: string;
  totalLei: string;
  totalCuTvaEur?: string;
  avansLei?: string;
  // S31, oprirea 4 (M16): metoda de plata a comenzii, optionala
  metodaPlata?: string | null;
  montator?: { nume: string; telefon: string } | null;
  recomandare?: { nume: string; telefon?: string | null } | null;
  contAlocatId?: string | null;
  indicatiiLivrare?: string | null;
  dataLivrarii?: string | null;
  observatie?: string | null;
};

const BAZA_COM = "/api/comenzi";
export const apiComenzi = {
  lista: (f: FiltreComenzi) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) {
      if (v === undefined || v === "" || v === false) continue;
      p.set(k, v === true ? "da" : String(v));
    }
    return cerere<ListaComenzi>(`${BAZA_COM}?${p.toString()}`);
  },
  firme: () => cerere<{ firme: { id: string; denumire: string }[] }>(`${BAZA_COM}/firme`),
  conturi: () => cerere<{ conturi: (ContScurt & { firmaId: string | null })[] }>(`${BAZA_COM}/conturi`),
  detaliu: (id: string) => cerere<{ comanda: ComandaDetaliu }>(`${BAZA_COM}/${id}`),
  creeazaManuala: (date: ComandaManualaNoua) => cerere<{ comanda: RandComanda }>(BAZA_COM, { method: "POST", body: JSON.stringify(date) }),
  statusLogistic: (id: string, status: StatusLogistic, notaLipsuri: string | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/status-logistic`, { method: "PUT", body: JSON.stringify({ status, notaLipsuri, mentiuni }) }),
  livrare: (id: string, indicatii: string | null, dataLivrarii: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/livrare`, { method: "PUT", body: JSON.stringify({ indicatii, dataLivrarii }) }),
  livrareBilka: (id: string, alegere: AlegereLivrareBilka, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/livrare-bilka`, { method: "PUT", body: JSON.stringify({ ...alegere, mentiuni }) }),
  facturare: (id: string, f: { firma: string | null; cui: string | null; adresa: string | null }) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/facturare`, { method: "PUT", body: JSON.stringify(f) }),
  contacte: (id: string, c: { clientTelefon?: string }) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/contacte`, { method: "PUT", body: JSON.stringify(c) }),
  // S26b (M8): montatorul de executie si recomandarea, fiecare cu ruta ei
  montator: (id: string, montator: { nume: string; telefon: string } | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/montator`, { method: "PUT", body: JSON.stringify({ montator, mentiuni }) }),
  recomandare: (id: string, recomandare: { nume: string; telefon?: string | null } | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/recomandare`, { method: "PUT", body: JSON.stringify({ recomandare, mentiuni }) }),
  // S26b (M5): ajustarea pretului de vanzare (doar Administratorul firmei comenzii)
  ajustarePret: (id: string, totalLei: string, motiv: string) => cerere<{ comanda: RandComanda; ajustare: AjustarePret }>(`${BAZA_COM}/${id}/ajustare-pret`, { method: "POST", body: JSON.stringify({ totalLei, motiv }) }),
  alocare: (id: string, contAlocatId: string | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/alocare`, { method: "PUT", body: JSON.stringify({ contAlocatId, mentiuni }) }),
  observatie: (id: string, text: string) => cerere<{ observatie: ObservatieComanda }>(`${BAZA_COM}/${id}/observatii`, { method: "POST", body: JSON.stringify({ text }) }),
  atasament: (id: string, fisier: File) => {
    const f = new FormData();
    f.append("fisier", fisier);
    return cerereFormular<{ atasament: AtasamentComanda }>(`${BAZA_COM}/${id}/atasamente`, f);
  },
  caleAtasament: (id: string, aid: string) => `${BAZA_API}${BAZA_COM}/${id}/atasamente/${aid}`,
  caleAtasamentOferta: (id: string, aid: string) => `${BAZA_API}${BAZA_COM}/${id}/atasamente-oferta/${aid}`,
  caleDocument: (id: string, did: string) => `${BAZA_API}${BAZA_COM}/${id}/documente/${did}`,
  // S22: retururile si paletii
  retururi: (id: string) => cerere<{ retururi: ReturComanda[]; linii: LinieReturnabila[]; manuala: boolean; poateAnula: boolean }>(`${BAZA_COM}/${id}/retururi`),
  retur: (id: string, linii: { linieId: string; cantitate: string }[], observatii: string | null) => cerere<{ retur: ReturComanda; comanda: RandComanda }>(`${BAZA_COM}/${id}/retururi`, { method: "POST", body: JSON.stringify({ linii, observatii }) }),
  anuleazaRetur: (id: string, rid: string, motiv: string) => cerere<{ retur: ReturComanda }>(`${BAZA_COM}/${id}/retururi/${rid}/anuleaza`, { method: "PUT", body: JSON.stringify({ motiv }) }),
  regularizat: (id: string, rid: string) => cerere<{ retur: ReturComanda }>(`${BAZA_COM}/${id}/retururi/${rid}/regularizat`, { method: "PUT", body: "{}" }),
  notaPalet: (id: string, text: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/nota-palet`, { method: "PUT", body: JSON.stringify({ text }) }),
  paletRecuperat: (id: string, recuperat: boolean) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/palet-recuperat`, { method: "PUT", body: JSON.stringify({ recuperat }) }),
  paleti: (f: { recuperati?: "nu" | "da" | "toti"; q?: string }) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v));
    return cerere<{ paleti: RandComanda[]; nerecuperati: number; poateSchimbaStatus: boolean }>(`${BAZA_COM}/paleti?${p.toString()}`);
  },
  // S23: avizul (unul per livrare), documentele generate din comanda, linkul la locatie, fisa soferului
  aviz: (id: string) => cerere<StructuraAviz>(`${BAZA_COM}/${id}/aviz`),
  genereazaAviz: (id: string, corp: { dataLivrarii: string; linii?: { linieId: string; cantitate: string }[]; pozitii?: { pozitieId: string; bucati: number }[] }) => cerere<{ aviz: AvizComanda }>(`${BAZA_COM}/${id}/aviz`, { method: "POST", body: JSON.stringify(corp) }),
  genereazaDocument: (id: string, tip: "DETALIATA" | "TABEL_FACTURARE") => cerere<{ document: DocumentComanda }>(`${BAZA_COM}/${id}/documente`, { method: "POST", body: JSON.stringify({ tip }) }),
  // S30 (BUG-23): corectarea comenzii manuale dupa creare; "avertizare" = pretul de vanzare scris a ramas neschimbat
  corectie: (id: string, corp: { rezumat?: string; totalLei?: string; totalCuTvaEur?: string; localitateLucrarii?: string | null; adresaLucrarii?: string | null; mentiuni?: string }) =>
    cerere<{ comanda: RandComanda; avertizare: string | null }>(`${BAZA_COM}/${id}/corectie`, { method: "PUT", body: JSON.stringify(corp) }),
  locatie: (id: string, url: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/locatie`, { method: "PUT", body: JSON.stringify({ url }) }),
  fisaSoferului: (corp: { comenzi: string[]; masina?: string | null; data?: string }) => cerere<{ fisa: FisaSoferului }>(`${BAZA_COM}/fisa-soferului`, { method: "POST", body: JSON.stringify(corp) }),
  // PDF-ul fisei (nereținut de soft): deschis in browser sau descarcat ("Descarca pentru WhatsApp")
  fisaSoferuluiPdf: async (corp: { comenzi: string[]; masina?: string | null; data?: string }, descarca: boolean): Promise<Blob> => {
    const raspuns = await fetch(`${BAZA_API}${BAZA_COM}/fisa-soferului/pdf${descarca ? "?descarca=da" : ""}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corp) });
    if (!raspuns.ok) {
      const c = await raspuns.json().catch(() => ({}));
      throw eroareDinRaspuns(raspuns.status, c);
    }
    return raspuns.blob();
  },
  // S20
  incasare: (id: string, i: { sumaLei: string; data: string; ceReprezinta: string; fel?: "AVANS" | "PLATA_PARTIALA" | "REST_DE_PLATA" | null; metodaPlata?: string | null }) => cerere<{ incasare: IncasareComanda; comanda: RandComanda }>(`${BAZA_COM}/${id}/incasari`, { method: "POST", body: JSON.stringify(i) }),
  // S31, oprirea 4 (M16): la confirmare se alege si metoda sumei (null = fara metoda)
  confirmaIncasare: (id: string, iid: string, metodaPlata?: string | null) => cerere<{ incasare: IncasareComanda; comanda: RandComanda }>(`${BAZA_COM}/${id}/incasari/${iid}/confirma`, { method: "PUT", body: JSON.stringify(metodaPlata === undefined ? {} : { metodaPlata }) }),
  // S31, oprirea 4 (M16): metoda de plata a comenzii (cum plateste clientul ce a ramas); null = o scoate
  metodaPlata: (id: string, metodaPlata: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/metoda-plata`, { method: "PUT", body: JSON.stringify({ metodaPlata }) }),
  anuleazaIncasare: (id: string, iid: string, motiv: string) => cerere<{ incasare: IncasareComanda; comanda: RandComanda }>(`${BAZA_COM}/${id}/incasari/${iid}/anuleaza`, { method: "PUT", body: JSON.stringify({ motiv }) }),
  comision: (id: string, comisionLei: string | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/comision`, { method: "PUT", body: JSON.stringify({ comisionLei, mentiuni }) }),
  comisionAchitat: (id: string, achitat: boolean) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/comision/achitat`, { method: "PUT", body: JSON.stringify({ achitat }) }),
};

// ---------------------------------------------------------------- S21: tabelul de vanzari (FISA-OFERTARE cap. 19)

export type RandVanzari = {
  comandaId: string;
  numarComplet: string;
  manuala: boolean;
  data: string;
  firma: { id: string; denumire: string };
  client: { nume: string; localitate: string | null };
  agent: ContScurt | null;
  tabelulLui: string | null;
  tabel: "propriu" | "administrator";
  faraSume: boolean;
  costAchizitieLei: string | null;
  pretVanzareLei: string | null;
  adaosNetLei: string | null;
  adaosBrutLei: string | null;
  sursaRecomandarii: string | null;
  comisionRecomandare: { lei: string; achitat: boolean } | null;
  comisionAgent: { lei: string; achitat: boolean; achitatLa: string | null; achitatDe: string | null } | null;
  comisionAgentModificat: boolean;
  // S26b (M5): pretul de vanzare ajustat pe comanda
  pretAjustat: PretAjustat | null;
  incasare: { status: StatusIncasare; eticheta: string; incasatLei: string; restLei: string };
  completareLa: { numarComplet: string; motiv: string | null } | null;
  lucrare: { pretVanzareLei: string; costAchizitieLei: string; adaosNetLei: string; adaosBrutLei: string; comenzi: number } | null;
  copii: RandVanzari[];
  // S22: randul de retur (sub comanda, cu minus)
  retur: { id: string; numar: number; data: string; sumaCuTvaLei: string; achizitieLei: string; deRegularizat: boolean; regularizatLa: string | null; regularizatDe: string | null } | null;
};
export type StatisticiVanzari = { comenzi: number; faraSume: number; costAchizitieLei: string; pretVanzareLei: string; adaosNetLei: string; adaosBrutLei: string; comisioaneLei: string; procentAdaos: string | null };
export type FiltreVanzari = { deLa?: string; panaLa?: string; incasare?: "" | "incasat" | "neincasat"; agent?: string; firmaId?: string };

export const apiVanzari = {
  lista: (f: FiltreVanzari) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v));
    return cerere<{ randuri: RandVanzari[]; statistici: StatisticiVanzari | null; perioada: { deLa: string; panaLa: string } | null; poateScrie: boolean }>(`/api/vanzari?${p.toString()}`);
  },
  comisionAgent: (id: string, comisionAgentLei: string | null, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/comision-agent`, { method: "PUT", body: JSON.stringify({ comisionAgentLei, mentiuni }) }),
  comisionAgentAchitat: (id: string, achitat: boolean) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/comision-agent/achitat`, { method: "PUT", body: JSON.stringify({ achitat }) }),
  sumeVanzare: (id: string, pretVanzareLei: string, costAchizitieLei: string, mentiuni: string | null) => cerere<{ comanda: RandComanda }>(`${BAZA_COM}/${id}/sume-vanzare`, { method: "PUT", body: JSON.stringify({ pretVanzareLei, costAchizitieLei, mentiuni }) }),
};
