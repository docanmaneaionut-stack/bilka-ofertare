import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EroareCerere, type OfertaDetaliu } from "../api";
import { DupaTrecere, TreciLaOferta } from "./oferta/TreciLaOferta";
import { textTrecere } from "./oferta/ciornaText";

// S32, oprirea 3 (docs/MODIFICARI-S32.md v1.5, M15 - ciorna, partea 2; „Decizii la planul S32” pct. 6, 7, 8):
// - fereastra „Treci la ofertă”: clientul (numele si adresa lucrarii obligatorii, telefonul, localitatea, sursa -
//   cu propunerea clientului existent), reamintirea „Pentru cine e”, ce primeste oferta (numarul urmator, data si
//   cursul zilei, preturile), „Înapoi la ciornă” si „Treci la ofertă”;
// - contul fara serie isi afla mesajul inainte sa completeze ceva;
// - dupa trecere, cand totalul difera de cel din ciorna, oferta o spune o data, sus (pct. 8).
// Pasul scurt de dupa inchiderea S32 (MODIFICARI-S32.md v1.6, pct. 11; CERERI-BUG-S25.md, BUG-35):
// - in caseta „Oferta primește”, sub lista, scris la vedere: „După trecere nu mai e cale de întoarcere…” (nu si
//   contului fara serie); cursorul ferestrei porneste in primul camp (telefonul);
// - BUG-35: dupa trecere pagina urca la inceputul filei, ca mesajul trecerii si mentiunea totalului sa fie la vedere.
// Pasul scurt de dupa oprirea 4 a S33 (MODIFICARI-S33.md v1.6, „Decizii la planul S33” pct. 12, (1)):
// - cand trecerea schimba cursul sau lista de preturi si amandoua totalurile se pot calcula, randul despre preturi
//   arata si totalul de DUPA trecere: „(totalul: 15.266,81 → 16.961,86 lei, +1.695,05 lei)” in locul lui „(total în
//   ciornă: …)”; cand totalul nu se schimba sau nu se poate calcula, randul ramane cum era.

const FARA_INTOARCERE = "După trecere nu mai e cale de întoarcere: oferta rămâne în listă, cu numărul ei, și nu se mai șterge.";

const mocks = vi.hoisted(() => ({ cePrimeste: vi.fn(), trece: vi.fn(), cauta: vi.fn() }));
vi.mock("../api", async (original) => {
  const real = await original<typeof import("../api")>();
  return { ...real, apiCiorne: { ...real.apiCiorne, cePrimeste: mocks.cePrimeste, trece: mocks.trece }, apiClienti: { ...real.apiClienti, cauta: mocks.cauta } };
});

const PRIMESTE = { numarComplet: "IDM-0042", faraSerie: null, data: "2026-11-26", cursBnr: "5.0921", dataCurs: "2026-11-26", avertizareCurs: null, cursCiorna: "5.0921", cursSchimbat: false, pentruCine: "dl. Popescu, Golești — sună joi", totalCiornaLei: "24560.12" };
const POPESCU = { id: "cl1", nume: "Popescu Ion", telefon: "0744123456", adresa: "Str. Viilor nr. 12", localitate: "Golești", email: null, observatii: null };
const ciorna = { id: "c1", ciorna: true, pentruCine: "dl. Popescu, Golești — sună joi" } as unknown as OfertaDetaliu;

function fereastra() {
  const onInapoi = vi.fn();
  const onTrecuta = vi.fn();
  render(
    <MemoryRouter>
      <TreciLaOferta oferta={ciorna} onInapoi={onInapoi} onTrecuta={onTrecuta} />
    </MemoryRouter>,
  );
  return { onInapoi, onTrecuta };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cePrimeste.mockResolvedValue({ trecere: PRIMESTE });
  mocks.cauta.mockResolvedValue({ clienti: [] });
});

describe("M15 - fereastra „Treci la ofertă”", () => {
  it("clientul (numele si adresa lucrarii obligatorii), reamintirea „Pentru cine e” si ce primeste oferta", async () => {
    fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    expect(within(f).getByText(/Aceleași câmpuri și aceleași reguli ca la „\+ Ofertă nouă”/)).toBeInTheDocument();
    expect(within(f).getByLabelText(/^Nume/)).toBeRequired();
    expect(within(f).getByLabelText(/^Adresa lucrării/)).toBeRequired();
    expect(within(f).getByLabelText(/^Telefon/)).not.toBeRequired();
    expect(within(f).getByLabelText(/^Localitate/)).toBeInTheDocument();
    expect(within(f).getByLabelText(/^Sursa clientului/)).toBeInTheDocument();
    // doar campurile din fereastra: e-mailul si observatiile se completeaza apoi, pe oferta
    expect(within(f).queryByLabelText(/^E-mail/)).toBeNull();
    expect(within(f).queryByLabelText(/^Observații/)).toBeNull();
    // reamintirea: pentru cine era ciorna (nu completeaza nimic in locul omului)
    expect(within(f).getByText(/Pentru cine e/)).toHaveTextContent("Pentru cine e: dl. Popescu, Golești — sună joi");
    expect(within(f).getByLabelText(/^Nume/)).toHaveValue("");
    const primeste = await within(f).findByRole("list", { name: "Oferta primește" });
    expect(primeste).toHaveTextContent("numărul IDM-0042 — următorul pe seria ta");
    expect(primeste).toHaveTextContent("data de azi, 26.11.2026, și cursul zilei, 5,0921");
    expect(primeste).toHaveTextContent("prețurile rămân cele din ciornă — cursul e același");
    expect(within(f).getByRole("button", { name: "Înapoi la ciornă" })).toBeEnabled();
    expect(within(f).getByRole("button", { name: /^Treci la ofertă/ })).toBeEnabled();
  });

  it("scris la vedere, in caseta „Oferta primește”, sub lista: dupa trecere nu mai e cale de intoarcere - un rand obisnuit", async () => {
    fereastra();
    const primeste = await screen.findByRole("list", { name: "Oferta primește" });
    const rand = screen.getByText(FARA_INTOARCERE);
    // in aceeasi caseta cu lista, dupa ea; un rand de text, nu un mesaj de eroare si nu ceva de bifat sau de apasat
    expect(rand.closest(".oferta-primeste")).toBe(primeste.closest(".oferta-primeste"));
    expect(primeste.compareDocumentPosition(rand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(rand.tagName).toBe("P");
    expect(rand.closest(".mesaj")).toBeNull();
    expect(rand.closest("[role=alert]")).toBeNull();
    expect(rand.querySelector("input, button")).toBeNull();
  });

  it("cursorul ferestrei porneste in primul camp - telefonul, cel care propune clientul existent", async () => {
    fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    expect(within(f).getByLabelText(/^Telefon/)).toHaveFocus();
  });

  it("ciorna inceputa pe alt curs: fereastra spune ca preturile se recalculeaza si cat era totalul in ciorna", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, cursCiorna: "5.0412", cursSchimbat: true, totalDupaLei: "24812.40", avertizareCurs: "curs de ieri / offline: cursul BNR al zilei nu a putut fi preluat" } });
    fereastra();
    const primeste = await screen.findByRole("list", { name: "Oferta primește" });
    // pct. 12 (1): si totalul de dupa trecere, cu diferenta
    expect(primeste).toHaveTextContent("prețurile recalculate la cursul acesta — ciorna era pe 5,0412 (totalul: 24.560,12 → 24.812,40 lei, +252,28 lei)");
    expect(screen.getByText(/curs de ieri \/ offline/)).toBeInTheDocument();
  });

  // S33, oprirea 4 (BUG-36; „Decizii la planul S33” pct. 11): oferta porneste pe lista de preturi ACTIVA. Cand
  // vreun pret de baza din ciorna difera de cel din lista activa, fereastra o spune inainte de trecere.
  it("lista de preturi schimbata intre timp (si cursul): „recalculate la cursul și la lista de prețuri de azi”, cu totalul din ciorna alaturi", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, cursCiorna: "5.0412", cursSchimbat: true, listaSchimbata: true, totalCiornaLei: "15266.81", totalDupaLei: "16961.86" } });
    fereastra();
    const primeste = await screen.findByRole("list", { name: "Oferta primește" });
    expect(primeste).toHaveTextContent("prețurile recalculate la cursul și la lista de prețuri de azi — ciorna era pe 5,0412 (totalul: 15.266,81 → 16.961,86 lei, +1.695,05 lei)");
    // totalul de dupa trecere e scris apasat
    expect([...primeste.querySelectorAll("strong")].map((s) => s.textContent)).toContain("16.961,86 lei");
  });

  it("doar lista de preturi schimbata (cursul e acelasi): „recalculate la lista de prețuri de azi”", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, listaSchimbata: true, totalDupaLei: "24100.00" } });
    fereastra();
    const primeste = await screen.findByRole("list", { name: "Oferta primește" });
    // cand scade, cu „−”
    expect(primeste).toHaveTextContent("prețurile recalculate la lista de prețuri de azi — cursul e același (totalul: 24.560,12 → 24.100,00 lei, −460,12 lei)");
  });

  it("totalul nu se schimba la trecere (tinta „total cu TVA în lei”) sau nu se poate calcula: randul ramane cum era", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, listaSchimbata: true, totalDupaLei: "24560.12" } });
    const { unmount } = render(
      <MemoryRouter>
        <TreciLaOferta oferta={ciorna} onInapoi={() => undefined} onTrecuta={() => undefined} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("list", { name: "Oferta primește" })).toHaveTextContent("prețurile recalculate la lista de prețuri de azi — cursul e același (total în ciornă: 24.560,12 lei)");
    unmount();
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, cursCiorna: "5.0412", cursSchimbat: true, totalDupaLei: null } });
    fereastra();
    expect(await screen.findByRole("list", { name: "Oferta primește" })).toHaveTextContent("prețurile recalculate la cursul acesta — ciorna era pe 5,0412 (total în ciornă: 24.560,12 lei)");
  });

  it("lista neschimbata: nimic nou in fereastra", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, listaSchimbata: false } });
    fereastra();
    const primeste = await screen.findByRole("list", { name: "Oferta primește" });
    expect(primeste).toHaveTextContent("prețurile rămân cele din ciornă — cursul e același");
    expect(primeste).not.toHaveTextContent("lista de prețuri");
  });

  it("„Înapoi la ciornă” inchide fereastra fara sa trimita nimic", async () => {
    const { onInapoi, onTrecuta } = fereastra();
    await screen.findByRole("list", { name: "Oferta primește" });
    await userEvent.click(screen.getByRole("button", { name: "Înapoi la ciornă" }));
    expect(onInapoi).toHaveBeenCalledTimes(1);
    expect(mocks.trece).not.toHaveBeenCalled();
    expect(onTrecuta).not.toHaveBeenCalled();
  });

  it("„Treci la ofertă” trimite clientul si sursa lui; pagina primeste oferta si cele doua totaluri", async () => {
    const raspuns = { oferta: { id: "c1", ciorna: false, numarComplet: "IDM-0042" }, trecere: { totalCiornaLei: "14200.00", totalLei: "14310.00" } };
    mocks.trece.mockResolvedValue(raspuns);
    const { onTrecuta } = fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    await userEvent.type(within(f).getByLabelText(/^Nume/), "Vasilescu Dan");
    await userEvent.type(within(f).getByLabelText(/^Adresa lucrării/), "Str. Nouă 5");
    await userEvent.type(within(f).getByLabelText(/^Localitate/), "Panciu");
    await userEvent.type(within(f).getByLabelText(/^Sursa clientului/), "client vechi");
    await userEvent.click(within(f).getByRole("button", { name: /^Treci la ofertă/ }));
    await waitFor(() => expect(onTrecuta).toHaveBeenCalledWith(raspuns.oferta, raspuns.trecere));
    expect(mocks.trece).toHaveBeenCalledTimes(1);
    const [id, client, antet, existent] = mocks.trece.mock.calls[0];
    expect(id).toBe("c1");
    expect(client).toMatchObject({ nume: "Vasilescu Dan", telefon: "", adresa: "Str. Nouă 5", localitate: "Panciu" });
    expect(antet).toEqual({ sursaClient: "client vechi" });
    expect(existent ?? null).toBeNull();
  });

  it("telefonul unui client existent il propune; alegerea completeaza datele si leaga oferta de el", async () => {
    mocks.cauta.mockImplementation(async (f: { telefon?: string }) => ({ clienti: f.telefon ? [POPESCU] : [] }));
    mocks.trece.mockResolvedValue({ oferta: { id: "c1" }, trecere: { totalCiornaLei: null, totalLei: null } });
    fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    await userEvent.type(within(f).getByLabelText(/^Telefon/), "0744 123 456");
    const propunere = await within(f).findByRole("list", { name: "Clienți existenți" });
    await userEvent.click(within(propunere).getByText("Popescu Ion"));
    expect(within(f).getByLabelText(/^Nume/)).toHaveValue("Popescu Ion");
    expect(within(f).getByLabelText(/^Adresa lucrării/)).toHaveValue("Str. Viilor nr. 12");
    expect(within(f).getByText(/Oferta se leagă de clientul existent/)).toHaveTextContent("Popescu Ion · 0744123456");
    await userEvent.click(within(f).getByRole("button", { name: /^Treci la ofertă/ }));
    await waitFor(() => expect(mocks.trece).toHaveBeenCalledTimes(1));
    expect(mocks.trece.mock.calls[0][3]).toBe("cl1");
    // alt nume scris dupa alegere = nu mai e el
    expect(mocks.trece.mock.calls[0][1]).toMatchObject({ nume: "Popescu Ion", telefon: "0744123456" });
  });

  it("contul fara serie: mesajul de azi, fara numar, cu butonul oprit - inainte sa completeze clientul", async () => {
    mocks.cePrimeste.mockResolvedValue({ trecere: { ...PRIMESTE, numarComplet: null, faraSerie: "Contul nu are serie de ofertă; Administratorul o setează în Utilizatori" } });
    fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    expect(await within(f).findByText(/Contul nu are serie de ofertă; Administratorul o setează în Utilizatori/)).toBeInTheDocument();
    expect(within(f).getByText(/Ciorna rămâne în „Ciornele mele”/)).toBeInTheDocument();
    expect(within(f).queryByText(/următorul pe seria ta/)).toBeNull();
    // nu are ce trece: randul „nu mai e cale de întoarcere” nu i se arata
    expect(within(f).queryByText(FARA_INTOARCERE)).toBeNull();
    expect(within(f).getByRole("button", { name: /^Treci la ofertă/ })).toBeDisabled();
    expect(within(f).getByRole("button", { name: "Înapoi la ciornă" })).toBeEnabled();
  });

  it("refuzul serverului ramane in fereastra: motivul la campul lui, ciorna neatinsa", async () => {
    mocks.trece.mockRejectedValue(new EroareCerere("Date invalide", 400, [{ camp: "client.adresa", eticheta: "Adresa lucrării", mesaj: "Adresa lucrării e obligatorie" }]));
    const { onTrecuta, onInapoi } = fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    await userEvent.type(within(f).getByLabelText(/^Nume/), "Vasilescu Dan");
    await userEvent.type(within(f).getByLabelText(/^Adresa lucrării/), " ");
    await userEvent.click(within(f).getByRole("button", { name: /^Treci la ofertă/ }));
    expect(await within(f).findByText("Adresa lucrării e obligatorie")).toBeInTheDocument();
    expect(onTrecuta).not.toHaveBeenCalled();
    expect(onInapoi).not.toHaveBeenCalled();
    expect(within(f).getByRole("button", { name: /^Treci la ofertă/ })).toBeEnabled();
  });

  it("daca serverul nu poate spune ce primeste oferta (de pilda lipsa cursului), fereastra o spune si nu trece", async () => {
    mocks.cePrimeste.mockRejectedValue(new Error("Nu există niciun curs BNR în baza de date"));
    fereastra();
    const f = await screen.findByRole("dialog", { name: "Treci la ofertă" });
    expect(await within(f).findByText(/Nu există niciun curs BNR/)).toBeInTheDocument();
    expect(within(f).getByRole("button", { name: /^Treci la ofertă/ })).toBeDisabled();
  });
});

describe("M15 - totalul din ciorna fata de cel de la trecere (pct. 8)", () => {
  it("cand difera, o spune cu amandoua sumele si cu diferenta", () => {
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14310.00" })).toBe("Totalul din ciornă era 14.200,00 lei; pe cursul de azi e 14.310,00 lei (+110,00 lei).");
    expect(textTrecere({ totalCiornaLei: "14310.00", totalLei: "14200.00" })).toBe("Totalul din ciornă era 14.310,00 lei; pe cursul de azi e 14.200,00 lei (−110,00 lei).");
  });

  it("cand e acelasi sau cand ciorna n-avea total, nu spune nimic", () => {
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14200.00" })).toBeNull();
    // S33 (BUG-36): mentiunea spune ce s-a schimbat - cursul, lista de preturi sau amandoua
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14310.00", cursSchimbat: true, listaSchimbata: false })).toBe("Totalul din ciornă era 14.200,00 lei; pe cursul de azi e 14.310,00 lei (+110,00 lei).");
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14310.00", cursSchimbat: true, listaSchimbata: true })).toBe("Totalul din ciornă era 14.200,00 lei; pe cursul și lista de prețuri de azi e 14.310,00 lei (+110,00 lei).");
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14310.00", cursSchimbat: false, listaSchimbata: true })).toBe("Totalul din ciornă era 14.200,00 lei; pe lista de prețuri de azi e 14.310,00 lei (+110,00 lei).");
    expect(textTrecere({ totalCiornaLei: "14200.00", totalLei: "14200.00", cursSchimbat: false, listaSchimbata: true })).toBeNull();
    expect(textTrecere({ totalCiornaLei: null, totalLei: null })).toBeNull();
    expect(textTrecere({ totalCiornaLei: null, totalLei: "100.00" })).toBeNull();
    expect(textTrecere({ totalCiornaLei: "100.00", totalLei: null })).toBeNull();
  });
});

describe("BUG-35 - dupa trecere pagina urca la inceputul filei, cu mesajele la vedere", () => {
  it("urca o data, la aparitie; mentiunea totalului are „Am văzut”", async () => {
    const urca = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const onVazut = vi.fn();
    const { rerender } = render(<DupaTrecere total="Totalul din ciornă era 14.200,00 lei; pe cursul de azi e 14.310,00 lei (+110,00 lei)." onVazut={onVazut} />);
    expect(urca).toHaveBeenCalledTimes(1);
    expect(urca).toHaveBeenCalledWith(0, 0);
    expect(screen.getByRole("status")).toHaveTextContent("Totalul din ciornă era 14.200,00 lei; pe cursul de azi e 14.310,00 lei (+110,00 lei).");
    await userEvent.click(screen.getByRole("button", { name: "Am văzut" }));
    expect(onVazut).toHaveBeenCalledTimes(1);
    // „Am văzut” scoate doar mentiunea: pagina nu mai urca inca o data
    rerender(<DupaTrecere total={null} onVazut={onVazut} />);
    expect(screen.queryByText(/Totalul din ciornă era/)).toBeNull();
    expect(urca).toHaveBeenCalledTimes(1);
    urca.mockRestore();
  });

  it("urca si cand totalul e acelasi (fara mentiune): mesajul trecerii trebuie vazut oricum", () => {
    const urca = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DupaTrecere total={null} onVazut={() => {}} />);
    expect(urca).toHaveBeenCalledWith(0, 0);
    expect(screen.queryByRole("button", { name: "Am văzut" })).toBeNull();
    urca.mockRestore();
  });
});
