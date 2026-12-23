import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiCatalogEditor, type StructuraOferta } from "../../api";
import { CasutaCantitate, numarDinText } from "../../components/CasutaCantitate";
import { ScoateBloc } from "../../components/ScoateBloc";
import { nr } from "../../lib/numere";
import type { Catalog } from "./Produse";
import { culoriPentru, deModel, finisaje, grosimi, invelitoareGoala, invelitoriTrimise, latimeDinCatalog, modele, optiuni, produsAles, ral, tipuri, variantePentru, type InvelitoareUI, type LinieUI, type StareEditor, culoareDupaSchimbare } from "./editor";
import { DialogSchimbareInvelitoare, EtichetaAltaCuloare, useIntrebari, type PropunereSchimbare } from "./Intrebari";
import { aceeasiCuloare, idInvelitoare, randuriCulori, treceRubricaPeCuloare } from "./culori";
import { locAltaCheie, MESAJ_RAND, stareaRandului } from "./probleme";
import { accesoriiPeAltaCheie, aplicaTrecerea, cheiePotrivire, liniiLegate, type Potrivire } from "./schimbareCheie";
import { useAcordTransmisa } from "./Transmisa";
import { useRandInLucru } from "./randInLucru";

type Props = { catalog: Catalog; stare: StareEditor; set: (f: (s: StareEditor) => StareEditor) => void; poate: boolean; structura: StructuraOferta | null };

// Invelitorile (FISA-OFERTARE cap. 3; S25 BUG-7, simularea docs/design/simulari/
// S25-simulare-invelitoare-v2.pdf): o singura componenta de bloc, cate o instanta pentru
// principala si pentru fiecare secundara. Blocul e pe trei coloane: selectia (furnizor,
// tip, model, varianta - rand mereu prezent -, finisaj, grosime, culoare, montaj doar la
// tabla cutata, modul de cantitate) si doua coloane de pozitii lungime x bucati, cate
// pozitii pe coloana cate randuri are selectia (8 -> 16, tabla cutata 9 -> 18), numerotate
// pe coloane; pozitiile peste sub coloana a treia; totalurile sub coloane. Stilul compact
// (variabilele --rand-compact / --casuta-compact / --banda-categorie din index.css).
// ce tine de cascada (alegerea produsului si a culorii) - la „Nu”, invelitoarea revine la acestea
const dinCascada = (i: InvelitoareUI) => ({ produsId: i.produsId, furnizor: i.furnizor, tip: i.tip, model: i.model, variantaProfil: i.variantaProfil, montaj: i.montaj, optiune: i.optiune, finisaj: i.finisaj, grosime: i.grosime, culoare: i.culoare, latimeTotalaM: i.latimeTotalaM });
const textCheieNoua = (i: { finisaj: string; grosime: string; culoare: string }) => [i.finisaj, i.grosime.replace(/\s*mm$/, ""), i.culoare].filter(Boolean).join(" · ");

export function Invelitori({ catalog, stare, set, poate, structura }: Props) {
  const { potriviri, intreabaCuloare } = useIntrebari();
  // S31, oprirea 3 (M19, pct. 14): pe oferta transmisa, fereastra de mai jos vine DUPA intrebarea „variantă sau aici”
  const cuAcord = useAcordTransmisa();
  const aplica = (cheie: string, schimba: (i: InvelitoareUI) => InvelitoareUI) => set((s) => ({ ...s, invelitori: s.invelitori.map((i) => (i.cheie === cheie ? schimba(i) : i)) }));
  // S31 (BUG-31): ultima stare COMPLETA (cu produs) a fiecarei invelitori - fata de ea se vede ca s-au schimbat
  // finisajul, grosimea sau culoarea, si la ea revine invelitoarea la „Nu”. Cat cascada e la mijloc (fara
  // grosime inca) nu se intreaba nimic.
  const baza = useRef(new Map<string, InvelitoareUI>());
  // ultima culoare avuta (finisajul nou poate goli culoarea pana o alegi): fata de ea se intreaba rubricile independente
  const culoareDinainte = useRef(new Map<string, string>());
  const [intrebare, setIntrebare] = useState<{ propunere: PropunereSchimbare; cheie: string; noua: InvelitoareUI | null; raspunsuri: Map<string, Potrivire> } | null>(null);
  useEffect(() => {
    if (intrebare) return;
    for (const i of stare.invelitori) {
      if (i.produsId) baza.current.set(i.cheie, i);
      if (i.produsId && i.culoare) culoareDinainte.current.set(i.cheie, i.culoare);
    }
  }, [stare.invelitori, intrebare]);

  // fereastra: accesoriile legate fata de cheia data (raspunsurile vin de la server) si rubricile independente
  const propune = async (inv: InvelitoareUI, noua: InvelitoareUI | null, culoareVeche: string | null) => {
    const tinta = noua ?? inv;
    const cheie = { finisaj: tinta.finisaj, grosime: tinta.grosime };
    const legate = liniiLegate(stare, inv.cheie);
    const raspunsuri = new Map<string, Potrivire>(potriviri);
    const deCerut = [...new Set(legate.map((l) => l.produs.id))].filter((id) => !raspunsuri.has(cheiePotrivire(cheie, id)));
    if (deCerut.length > 0) {
      try {
        for (const p of (await apiCatalogEditor.echivalente(cheie, deCerut)).potriviri) raspunsuri.set(cheiePotrivire(cheie, p.produsId), { fel: p.fel, produs: p.produs });
      } catch {
        // fara raspuns de la server accesoriile raman pe loc; se marcheaza cand raspunsul vine
      }
    }
    const { trec, faraEchivalent } = accesoriiPeAltaCheie(stare, inv, cheie, raspunsuri, Boolean(noua));
    const culori = culoareVeche !== null && tinta.culoare ? randuriCulori(stare, catalog.ref, culoareVeche, tinta.culoare, catalog.invelitori) : [];
    const propunere: PropunereSchimbare = {
      titlu: noua ? "Învelitoarea se schimbă" : "Accesoriile trec pe cheia învelitorii",
      cheieNoua: textCheieNoua(tinta),
      faraSchimbare: !noua,
      trec,
      raman: faraEchivalent,
      culoareNoua: culori.length > 0 ? tinta.culoare : null,
      culori,
    };
    if (trec.length === 0 && faraEchivalent.length === 0 && culori.length === 0) {
      // nimic de intrebat: schimbarea se aplica; randurile fara cantitate urmeaza si ele cheia noua
      set((s) => aplicaTrecerea({ ...s, invelitori: s.invelitori.map((i) => (i.cheie === inv.cheie ? tinta : i)) }, inv.cheie, cheie, raspunsuri, Boolean(noua)));
      return;
    }
    setIntrebare({ propunere, cheie: inv.cheie, noua, raspunsuri });
  };

  const seteaza = (cheie: string, schimba: (i: InvelitoareUI) => InvelitoareUI) => {
    const veche = stare.invelitori.find((i) => i.cheie === cheie);
    const b = baza.current.get(cheie);
    if (!veche || !b || !poate) return aplica(cheie, schimba);
    const noua = schimba(veche);
    if (!noua.produsId) return aplica(cheie, schimba);
    const cheieSchimbata = noua.finisaj !== b.finisaj || noua.grosime !== b.grosime;
    // culoarea invelitorii principale: rubricile independente apar in fereastra, fiecare cu bifa ei (pct. 12)
    const culoareVeche = culoareDinainte.current.get(cheie) ?? "";
    const culoareSchimbata = stare.invelitori[0]?.cheie === cheie && Boolean(culoareVeche) && Boolean(noua.culoare) && !aceeasiCuloare(culoareVeche, noua.culoare);
    if (!cheieSchimbata && !culoareSchimbata) return aplica(cheie, schimba);
    if (!cheieSchimbata && randuriCulori(stare, catalog.ref, culoareVeche, noua.culoare, catalog.invelitori).length === 0) return aplica(cheie, schimba);
    cuAcord(() => void propune(veche, noua, culoareSchimbata ? culoareVeche : null));
  };
  // culoarea aleasa de om: la invelitoarea secundara, alta decat a principalei -> intrebarea de la M18
  const alegeCuloarea = (inv: InvelitoareUI, idx: number, culoare: string) => {
    if (idx === 0) return seteaza(inv.cheie, (i) => ({ ...i, culoare }));
    intreabaCuloare({ id: idInvelitoare(inv.cheie), nume: `învelitoarea secundară ${idx + 1}`, culoare, aplica: () => seteaza(inv.cheie, (i) => ({ ...i, culoare })) });
  };
  const raspunde = (da: boolean, bifate: string[]) => {
    const q = intrebare;
    if (!q) return;
    setIntrebare(null);
    const b = baza.current.get(q.cheie);
    if (!da) {
      // „Nu”: invelitoarea ramane cum era
      if (q.noua && b) aplica(q.cheie, (i) => ({ ...i, ...dinCascada(b) }));
      return;
    }
    const tinta = q.noua;
    set((s) => {
      let dupa = tinta ? { ...s, invelitori: s.invelitori.map((i) => (i.cheie === q.cheie ? tinta : i)) } : s;
      const inv = dupa.invelitori.find((i) => i.cheie === q.cheie);
      if (inv) dupa = aplicaTrecerea(dupa, q.cheie, { finisaj: inv.finisaj, grosime: inv.grosime }, q.raspunsuri, Boolean(tinta));
      if (q.propunere.culoareNoua) for (const id of bifate) dupa = treceRubricaPeCuloare(dupa, id, q.propunere.culoareNoua);
      return dupa;
    });
  };
  // M1: cantitatile vin pe id-ul din baza, necunoscut pe ecran; ordinea e aceeasi
  // cu a invelitorilor trimise (doua invelitori cu acelasi produs se disting asa)
  const trimise = invelitoriTrimise(stare);
  const calculPentru = (inv: InvelitoareUI) => {
    const k = trimise.indexOf(inv);
    return k >= 0 ? (structura?.cantitati.invelitori[k] ?? null) : null;
  };

  return (
    <section className="panou">
      <h2>Învelitori</h2>
      {stare.invelitori.map((inv, idx) => (
        <BlocInvelitoare
          key={inv.cheie}
          inv={inv}
          idx={idx}
          catalog={catalog}
          poate={poate}
          calcul={calculPentru(inv)}
          onSchimba={(f) => seteaza(inv.cheie, f)}
          onAlegeCuloarea={(v) => alegeCuloarea(inv, idx, v)}
          peAltaCheie={poate && inv.produsId ? accesoriiPeAltaCheie(stare, inv, { finisaj: inv.finisaj, grosime: inv.grosime }, potriviri) : null}
          onTreceAccesoriile={() => cuAcord(() => void propune(inv, null, null))}
          onSterge={idx > 0 ? () => set((s) => ({ ...s, invelitori: s.invelitori.filter((i) => i.cheie !== inv.cheie), linii: s.linii.filter((l) => l.invelitoare !== inv.cheie) })) : undefined}
          produseLegate={stare.linii.filter((l) => l.invelitoare === inv.cheie).length}
        />
      ))}
      {poate && (
        <button className="buton secundar" type="button" tabIndex={-1} onClick={() => set((s) => ({ ...s, invelitori: [...s.invelitori, invelitoareGoala()] }))}>
          + Adaugă învelitoare
        </button>
      )}
      {intrebare && <DialogSchimbareInvelitoare propunere={intrebare.propunere} onDa={(bifate) => raspunde(true, bifate)} onNu={() => raspunde(false, [])} />}
    </section>
  );
}

const POZITIE_GOALA = { lungimeM: "", bucati: "" };
const denumiri = (linii: LinieUI[]) => (linii.length <= 3 ? linii.map((l) => l.produs.denumire).join("; ") : `${linii.slice(0, 3).map((l) => l.produs.denumire).join("; ")} și încă ${linii.length - 3}`);
const ro2 = (n: number) => nr(n, 2);
const ro3 = (s: string) => nr(s, 3);

// o pozitie completa: lungime si bucati valide
const completa = (p: { lungimeM: string; bucati: string }) => p.lungimeM.trim() !== "" && Number(p.bucati) > 0;

function BlocInvelitoare({
  inv,
  idx,
  catalog,
  poate,
  calcul,
  onSchimba,
  onAlegeCuloarea,
  peAltaCheie,
  onTreceAccesoriile,
  onSterge,
  produseLegate = 0,
}: {
  inv: InvelitoareUI;
  idx: number;
  catalog: Catalog;
  poate: boolean;
  calcul: StructuraOferta["cantitati"]["invelitori"][number] | null;
  onSchimba: (f: (i: InvelitoareUI) => InvelitoareUI) => void;
  onAlegeCuloarea: (culoare: string) => void;
  // S31 (BUG-31): accesoriile legate de invelitoare aflate pe alta cheie decat ea (null = nu se marcheaza)
  peAltaCheie: { trec: LinieUI[]; faraEchivalent: LinieUI[] } | null;
  onTreceAccesoriile: () => void;
  onSterge?: () => void;
  produseLegate?: number;
}) {
  // S29b: randul de panotaj in care scrii nu se marcheaza; marcajul apare la iesirea din el
  const inLucru = useRandInLucru();
  // furnizorul = compartimentul din catalog; cu un singur furnizor, ales de la sine
  const furnizori = [...new Set(catalog.invelitori.map((p) => p.compartiment))];
  const furnizor = inv.furnizor || (furnizori.length === 1 ? furnizori[0] : "");
  const produse = catalog.invelitori.filter((p) => !furnizor || p.compartiment === furnizor);
  const listaTipuri = furnizor ? tipuri(produse) : [];
  const listaModele = inv.tip ? modele(produse, inv.tip) : [];
  const aleModelului = inv.tip && inv.model ? deModel(produse, inv.tip, inv.model) : [];
  const variante = inv.model ? variantePentru(catalog.ref, inv.model) : [];
  const listaOptiuni = optiuni(aleModelului);
  const listaFinisaje = finisaje(aleModelului, inv.optiune, catalog.ref.ordineFinisaje);
  const listaGrosimi = inv.finisaj ? grosimi(aleModelului, inv.optiune, inv.finisaj) : [];
  const produs = inv.produsId ? (catalog.invelitori.find((p) => p.id === inv.produsId) ?? null) : null;
  const culori = produs ? culoriPentru(catalog.ref, produs, inv.finisaj, inv.grosime) : [];
  const faraCuloare = Boolean(produs) && !inv.culoare.trim();
  // montajul (acoperis / perete) doar la tabla cutata cu ambele variante in familie
  const cuMontaj = Boolean(produs && /acoperi/i.test(produs.familie ?? "") && /perete/i.test(produs.familie ?? ""));

  // orice schimbare in cascada recalculeaza produsul si reseteaza ce nu mai e valabil
  // (aceeasi regula ca inainte de S25: randul "Varianta" duce la acelasi produs din catalog)
  const alege = (schimbari: Partial<InvelitoareUI>) =>
    onSchimba((i) => {
      const n = { ...i, ...schimbari };
      const dinFurnizor = catalog.invelitori.filter((p) => !n.furnizor || p.compartiment === n.furnizor);
      const ale = n.tip && n.model ? deModel(dinFurnizor, n.tip, n.model) : [];
      if (!optiuni(ale).includes(n.optiune)) n.optiune = optiuni(ale)[0] ?? "";
      if (!finisaje(ale, n.optiune).includes(n.finisaj)) n.finisaj = "";
      if (!grosimi(ale, n.optiune, n.finisaj).includes(n.grosime)) n.grosime = "";
      const p = n.finisaj && n.grosime ? produsAles(ale, n.optiune, n.finisaj, n.grosime) : null;
      n.produsId = p?.id ?? null;
      if (p && p.id !== i.produsId) n.latimeTotalaM = latimeDinCatalog(p);
      if (!p) n.latimeTotalaM = "";
      // S31 (BUG-33 a): culoarea de dinainte ramane daca mai exista; altfel culoarea unica (zincat -> ZINC) se pune singura
      const culoriNoi = p ? culoriPentru(catalog.ref, p, n.finisaj, n.grosime) : [];
      n.culoare = culoareDupaSchimbare(culoriNoi, n.culoare);
      return n;
    });

  // randul "Varianta": variantele de profil din tabelul de referinta (Retro, Britanic, T8),
  // altfel optiunile din catalog (dripstop...), altfel "Standard" inactiv
  const varianta: { fel: "profil" | "optiune" | "standard"; valori: { valoare: string; text: string }[]; valoare: string } =
    variante.length > 0
      ? { fel: "profil", valori: variante.map((v) => ({ valoare: v.variantaProfil, text: `${v.variantaProfil}${v.restrictii ? ` (${v.restrictii})` : ""}` })), valoare: inv.variantaProfil }
      : listaOptiuni.length > 1
        ? { fel: "optiune", valori: listaOptiuni.map((o) => ({ valoare: o, text: o || "Standard" })), valoare: inv.optiune }
        : { fel: "standard", valori: [{ valoare: "", text: "Standard" }], valoare: "" };

  // pozitiile: cate randuri are selectia, pe fiecare dintre cele doua coloane; peste, sub a treia
  const randuriSelectie = 8 + (cuMontaj ? 1 : 0);
  const minim = 2 * randuriSelectie;
  const pozitii = inv.panotaj.length >= minim ? inv.panotaj : [...inv.panotaj, ...Array.from({ length: minim - inv.panotaj.length }, () => ({ ...POZITIE_GOALA }))];
  const setPozitie = (k: number, c: Partial<{ lungimeM: string; bucati: string }>) =>
    onSchimba((i) => {
      const lista = i.panotaj.length > k ? [...i.panotaj] : [...i.panotaj, ...Array.from({ length: k + 1 - i.panotaj.length }, () => ({ ...POZITIE_GOALA }))];
      lista[k] = { ...lista[k], ...c };
      return { ...i, panotaj: lista };
    });
  const adaugaPozitie = () => onSchimba((i) => ({ ...i, panotaj: [...(i.panotaj.length >= minim ? i.panotaj : pozitii), { ...POZITIE_GOALA }] }));
  const sorteaza = () => onSchimba((i) => ({ ...i, panotaj: [...pozitii.filter(completa)].sort((a, b) => numarDinText(b.lungimeM) - numarDinText(a.lungimeM)) }));
  const grup = `panotaj-${inv.cheie}`;
  // S33 (M21 d): numele din mesajul de salt
  const numeInvelitoare = idx === 0 ? "Învelitoare principală" : `Învelitoare secundară ${idx + 1}`;

  // totalurile: coli si suma lungime x bucati de pe ecran; latimea din catalog; mp din motor
  const complete = pozitii.filter(completa);
  const coli = complete.reduce((s, p) => s + Number(p.bucati), 0);
  const sumaLungimi = complete.reduce((s, p) => s + numarDinText(p.lungimeM) * Number(p.bucati), 0);
  const latime = inv.latimeTotalaM ? numarDinText(inv.latimeTotalaM) : Number.NaN;
  const mpLocal = Number.isFinite(latime) ? sumaLungimi * latime : Number.NaN;
  const rezumat = produs ? [produs.grup, inv.model, inv.finisaj, inv.grosime, inv.culoare].filter(Boolean).join(" · ") : null;

  // pozitia e o functie de randare, nu o componenta: o componenta definita aici s-ar remonta la
  // fiecare tasta si casuta ar pierde focalizarea (cauza BUG-8)
  const pozitie = (k: number) => {
    const p = pozitii[k] ?? POZITIE_GOALA;
    const st = inLucru.este(grup, k) ? "bun" : stareaRandului(p);
    return (
      <div key={k} className={`bi-pozitie${completa(p) ? " completa" : ""}${MESAJ_RAND[st] ? " rand-cu-problema" : ""}`} data-pozitie={k + 1} title={MESAJ_RAND[st] ?? undefined}>
        <span className="bi-nr">{k + 1}</span>
        <CasutaCantitate value={p.lungimeM} onChange={(v) => setPozitie(k, { lungimeM: v })} tip="zecimal" eticheta={`Lungime poziția ${k + 1}`} disabled={!poate} grup={grup} rand={k} camp="lungime" className={st === "lungimeGresita" || st === "faraLungime" ? "cu-problema" : undefined} salt={{ nume: `${numeInvelitoare}, poziția ${k + 1}`, um: "m" }} />
        <CasutaCantitate value={p.bucati} onChange={(v) => setPozitie(k, { bucati: v })} tip="intreg" eticheta={`Bucăți poziția ${k + 1}`} disabled={!poate} grup={grup} rand={k} camp="bucati" className={st === "faraBucati" ? "cu-problema" : undefined} salt={{ nume: `${numeInvelitoare}, poziția ${k + 1}`, um: "buc" }} />
      </div>
    );
  };
  const rand = (eticheta: string, continut: ReactNode) => (
    <label className="bi-rand">
      <span>{eticheta}</span>
      {continut}
    </label>
  );
  const select = (valoare: string, onChange: (v: string) => void, dezactivat: boolean, opt: { valoare: string; text: string }[], cuAlege = true) => (
    <select value={valoare} onChange={(e) => onChange(e.target.value)} disabled={!poate || dezactivat}>
      {cuAlege && <option value="">alege…</option>}
      {opt.map((o) => (
        <option key={o.valoare} value={o.valoare}>
          {o.text}
        </option>
      ))}
    </select>
  );
  const ca = (v: string[]) => v.map((x) => ({ valoare: x, text: x }));

  return (
    <div className="bloc-invelitoare compact" data-bloc={idx === 0 ? "principala" : `secundara-${idx + 1}`}>
      <div className="bi-antet">
        <strong>{idx === 0 ? "Învelitoare principală" : `Învelitoare secundară ${idx + 1}`}</strong>
        {rezumat && <span className="text-secundar">{rezumat}</span>}
        {produs?.modulCm && <span className="text-secundar mic">modul {produs.modulCm} cm</span>}
        {onSterge && poate && (
          <span style={{ marginLeft: "auto" }}>
            <ScoateBloc
              eticheta="Scoate învelitoarea"
              intrebare={`Ștergi învelitoarea secundară ${idx + 1}${inv.model ? ` (${inv.model})` : ""}${complete.length > 0 ? `, cu ${complete.length === 1 ? "poziția ei" : `cele ${complete.length} poziții`}` : ""}${produseLegate > 0 ? ` și ${produseLegate === 1 ? "produsul legat" : `cele ${produseLegate} produse legate`} de ea` : ""}?`}
              cuConfirmare={Boolean(inv.produsId) || produseLegate > 0 || inv.mpDirect.trim() !== "" || pozitii.some((p) => p.lungimeM.trim() !== "" || p.bucati.trim() !== "")}
              onScoate={onSterge}
            />
          </span>
        )}
      </div>
      <div className="bi-grila" {...inLucru.pe}>
        <div className="bi-selectie">
          <div className="bi-cap">Selecție</div>
          {rand("Furnizor", select(furnizor, (v) => alege({ furnizor: v, tip: "", model: "" }), false, ca(furnizori), furnizori.length !== 1))}
          {rand("Tip", select(inv.tip, (v) => alege({ tip: v, model: "" }), !furnizor, ca(listaTipuri)))}
          {rand("Model", select(inv.model, (v) => alege({ model: v }), !inv.tip, ca(listaModele)))}
          {rand(
            "Variantă",
            varianta.fel === "profil"
              ? select(varianta.valoare, (v) => onSchimba((i) => ({ ...i, variantaProfil: v })), false, varianta.valori)
              : varianta.fel === "optiune"
                ? select(varianta.valoare, (v) => alege({ optiune: v }), false, varianta.valori, false)
                : select("", () => undefined, true, varianta.valori, false),
          )}
          {rand("Finisaj", select(inv.finisaj, (v) => alege({ finisaj: v }), !inv.model, ca(listaFinisaje)))}
          {rand("Grosime", select(inv.grosime, (v) => alege({ grosime: v }), !inv.finisaj, ca(listaGrosimi)))}
          {rand(
            "Culoare",
            <span className={faraCuloare ? "fara-culoare" : undefined} data-loc={`culoare-inv-${inv.cheie}`}>
              {select(
                inv.culoare,
                onAlegeCuloarea,
                !produs,
                culori.map((c) => ({ valoare: ral(c), text: ral(c) })),
              )}
            </span>,
          )}
          {idx > 0 && <EtichetaAltaCuloare id={idInvelitoare(inv.cheie)} culoare={inv.culoare} />}
          {/* S31 (BUG-33 b, strans la oprirea 2): invelitoarea fara culoare e „incompleta” - opreste statusul si documentele */}
          {faraCuloare && <p className="mesaj-rand mesaj-fara-culoare">Alege culoarea: fără ea statusul și documentele (PDF-urile și formularul Bilka) sunt oprite. Oferta se salvează și poți lucra mai departe în ea.</p>}
          {cuMontaj &&
            rand(
              "Montaj",
              select(inv.montaj || "acoperis", (v) => onSchimba((i) => ({ ...i, montaj: v })), false, [
                { valoare: "acoperis", text: "acoperiș" },
                { valoare: "perete", text: "perete" },
              ], false),
            )}
          <div className="bi-rand">
            <span>Cantitate</span>
            {/* S25b (BUG-12): cele trei moduri din FISA-OFERTARE 3.2 - panotaj, mp direct, combinat (amandoua);
                comutarea nu pierde nimic: pozitiile si mp-ul raman in stare, pleaca spre motor doar ce apartine modului */}
            <div className="comutator" role="group" aria-label="Modul de cantitate">
              <button type="button" className={inv.mod === "panotaj" ? "activ" : undefined} disabled={!poate} onClick={() => onSchimba((i) => ({ ...i, mod: "panotaj" }))}>
                Panotaj
              </button>
              <button type="button" className={inv.mod === "mp" ? "activ" : undefined} disabled={!poate} onClick={() => onSchimba((i) => ({ ...i, mod: "mp" }))}>
                mp direct
              </button>
              <button type="button" className={inv.mod === "combinat" ? "activ" : undefined} disabled={!poate} onClick={() => onSchimba((i) => ({ ...i, mod: "combinat" }))} title="o parte în mp direct și o parte panotată; se adună">
                Combinat
              </button>
            </div>
          </div>
        </div>
        {inv.mod === "mp" ? (
          <div className="bi-pozitii bi-mp">
            <div className="bi-cap">Suprafață (mp)</div>
            <div className="bi-pozitie">
              <span className="bi-nr"></span>
              <CasutaCantitate value={inv.mpDirect} onChange={(v) => onSchimba((i) => ({ ...i, mpDirect: v }))} tip="zecimal" eticheta="Suprafață directă (mp)" disabled={!poate} placeholder="ex. 148,000" latime={120} salt={{ nume: numeInvelitoare, um: "mp", loc: `${grup}:mp` }} />
            </div>
            <p className="mic text-secundar">Suprafața directă nu se poate comanda ca atare (FISA 3.2): pentru comandă, panotajul.</p>
          </div>
        ) : (
          <>
            <div className="bi-pozitii">
              <div className="bi-cap">Lungime (m) · Bucăți</div>
              {Array.from({ length: randuriSelectie }, (_, k) => pozitie(k))}
            </div>
            <div className="bi-pozitii">
              <div className="bi-cap">Lungime (m) · Bucăți</div>
              {Array.from({ length: Math.max(pozitii.length, minim) - randuriSelectie }, (_, j) => pozitie(randuriSelectie + j))}
              {poate && (
                <button type="button" className="buton secundar mic bi-adauga" tabIndex={-1} data-adauga={grup} onClick={adaugaPozitie}>
                  + Adaugă poziție
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {inv.mod !== "mp" &&
        pozitii.map((p, k) => {
          const mesaj = MESAJ_RAND[inLucru.este(grup, k) ? "bun" : stareaRandului(p)];
          return mesaj ? (
            <p key={k} className="mesaj-rand">
              Poziția {k + 1}: {mesaj}
            </p>
          ) : null;
        })}
      {/* S31 (BUG-31): accesoriile legate de invelitoare, dar pe alta cheie decat ea - marcate; cat oferta nu e
          comandata opresc statusul si documentele, iar butonul le trece pe cheia invelitorii (aceeasi fereastra) */}
      {peAltaCheie && peAltaCheie.trec.length + peAltaCheie.faraEchivalent.length > 0 && (
        <div className="mesaj avertizare alta-cheie" data-loc={locAltaCheie(inv.cheie)} tabIndex={-1}>
          {peAltaCheie.trec.length > 0 && (
            <p>
              {peAltaCheie.trec.length === 1 ? "1 accesoriu legat de învelitoare e" : `${peAltaCheie.trec.length} accesorii legate de învelitoare sunt`} pe altă cheie decât ea ({textCheieNoua({ ...inv, culoare: "" })}): {denumiri(peAltaCheie.trec)}.{" "}
              <button className="buton secundar mic" type="button" onClick={onTreceAccesoriile}>
                Trece accesoriile pe cheia învelitorii
              </button>
            </p>
          )}
          {peAltaCheie.faraEchivalent.length > 0 && (
            <p>
              {peAltaCheie.faraEchivalent.length === 1 ? "1 accesoriu legat nu există" : `${peAltaCheie.faraEchivalent.length} accesorii legate nu există`} pe cheia învelitorii ({textCheieNoua({ ...inv, culoare: "" })}): {denumiri(peAltaCheie.faraEchivalent)} — scoate-{peAltaCheie.faraEchivalent.length === 1 ? "l" : "le"} sau alege alt produs.
            </p>
          )}
          <p className="mic">Cât rămân așa, statusul și documentele sunt oprite.</p>
        </div>
      )}
      <div className="bi-totaluri">
        {inv.mod !== "mp" && (
          <>
            <span>
              Coli <strong>{coli}</strong>
            </span>
            <span>
              Σ lungime × bucăți <strong>{ro2(sumaLungimi)} m</strong>
            </span>
          </>
        )}
        <span>
          Lățime totală{" "}
          {inv.latimeTotalaM ? (
            <>
              <strong>{ro2(numarDinText(inv.latimeTotalaM))} m</strong> <span className="mic text-secundar">din catalog</span>
            </>
          ) : produs ? (
            <>
              <CasutaCantitate value={inv.latimeTotalaM} onChange={(v) => onSchimba((i) => ({ ...i, latimeTotalaM: v }))} tip="zecimal" eticheta="Lățime totală (m)" disabled={!poate} latime={80} salt={{ nume: `${numeInvelitoare}, lățimea totală`, um: "m", loc: `${grup}:latime` }} /> <span className="mic text-secundar">lipsește din catalog — scrie-o</span>
            </>
          ) : (
            <span className="text-secundar">—</span>
          )}
        </span>
        <span>
          Suprafață{" "}
          {calcul ? (
            <strong className="numar-mare">{ro3(calcul.mp)} mp</strong>
          ) : Number.isFinite(mpLocal) && mpLocal > 0 ? (
            <strong>{ro2(mpLocal)} mp</strong>
          ) : (
            <span className="text-secundar">—</span>
          )}
          {calcul && !calcul.integralPanotata && <span className="mic text-secundar"> · nu se poate comanda așa (mp direct)</span>}
        </span>
        {inv.mod === "combinat" && (
          <span className="bi-mp-direct">
            Suprafață directă (mp){" "}
            <CasutaCantitate value={inv.mpDirect} onChange={(v) => onSchimba((i) => ({ ...i, mpDirect: v }))} tip="zecimal" eticheta="Suprafață directă (mp)" disabled={!poate} latime={100} placeholder="ex. 148,000" salt={{ nume: `${numeInvelitoare}, suprafața directă`, um: "mp", loc: `${grup}:mp` }} />
            <span className="mic text-secundar"> se adună la panotaj</span>
          </span>
        )}
        {inv.mod !== "mp" && poate && complete.length > 1 && (
          <button type="button" className="buton secundar mic" tabIndex={-1} onClick={sorteaza} title="ordonează pozițiile după lungime, de la cea mai mare">
            Sortează descrescător
          </button>
        )}
      </div>
    </div>
  );
}
