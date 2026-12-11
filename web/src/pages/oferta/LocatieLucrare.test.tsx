import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfertaDetaliu } from "../../api";
import { FormularClient, clientGol } from "../../components/FormularClient";
import { LocatieLucrare } from "./LocatieLucrare";
import { butonLocatie, etichetaSursa, mesajGeolocatie, preaAproximativa, textLocatie, type LocatieOferta } from "./locatie";

// S30, a doua oprire (MODIFICAREA M13, docs/MODIFICARI-S30.md v1.5; „Decizii la planul S30” pct. 6): campul
// „Locația lucrării” din caseta „Lucrarea” (fila Date generale) - link de harta lipit, coordonate scrise sau
// „Ia locația de aici” (pozitia aparatului, cu precizia afisata; peste prag nu se salveaza; butonul e stins pe
// adresa nesecurizata, cu explicatia dedesubt). Dupa salvare: coordonatele sau linkul, de unde vine, cine si
// cand, „Deschide pe hartă” si cosul. Dupa „Comandat” se arata locatia comenzii si se corecteaza din comanda.
// V13: campul din caseta Client se numeste „Adresa clientului” (doar pe pagina ofertei).

const mocks = vi.hoisted(() => ({ locatie: vi.fn() }));
vi.mock("../../api", async (original) => {
  const real = await original<typeof import("../../api")>();
  return { ...real, apiOferte: { ...real.apiOferte, locatie: mocks.locatie } };
});

const GPS: LocatieOferta = { url: "https://www.google.com/maps?q=45.69612,27.18446", lat: "45.69612", lng: "27.18446", sursa: "GPS", precizieM: 6, de: "Agent M13", la: "2026-12-11T10:05:00Z" };
const oferta = (peste: Record<string, unknown> = {}) => ({ id: "o1", status: "IN_LUCRU", poateModifica: true, locatie: null, locatieDinComanda: false, pragLocatieM: 100, ...peste }) as unknown as OfertaDetaliu;

// pozitia aparatului, simulata: reuseste cu precizia data sau pica cu codul dat
const geolocatie = (rezultat: { precizie: number } | { cod: number }) =>
  ({
    getCurrentPosition: (ok: PositionCallback, nu?: PositionErrorCallback) => {
      if ("cod" in rezultat) nu?.({ code: rezultat.cod, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError);
      else ok({ coords: { latitude: 45.696123, longitude: 27.184461, accuracy: rezultat.precizie } } as GeolocationPosition);
    },
  }) as unknown as Geolocation;

function Proba({ initial, mediu }: { initial: OfertaDetaliu; mediu: { sigur: boolean; geolocatie?: Geolocation } }) {
  const [o, setO] = useState(initial);
  return <LocatieLucrare oferta={o} onOferta={setO} mentiuni="cerut de client" mediu={mediu} />;
}
const buton = (nume: string | RegExp) => screen.getByRole("button", { name: nume });
const clic = (nume: string | RegExp) => act(async () => void fireEvent.click(buton(nume)));

beforeEach(() => {
  mocks.locatie.mockReset();
});

describe("locatia lucrarii: logica fara ecran (S30, M13)", () => {
  it("ce se vede dupa salvare: coordonatele (cand se cunosc) sau linkul, si de unde vine", () => {
    expect(textLocatie(GPS)).toBe("45.69612, 27.18446");
    expect(etichetaSursa(GPS)).toBe("GPS ± 6 m");
    const link: LocatieOferta = { ...GPS, url: "https://maps.app.goo.gl/AbC", lat: null, lng: null, sursa: "LINK", precizieM: null };
    expect(textLocatie(link)).toBe("https://maps.app.goo.gl/AbC");
    expect(etichetaSursa(link)).toBe("lipită");
    expect(etichetaSursa({ ...GPS, sursa: "COORDONATE", precizieM: null })).toBe("scrisă");
    expect(etichetaSursa({ ...link, sursa: "COMANDA" })).toBe("de pe comandă");
  });

  it("pozitia prea aproximativa (peste pragul primit de la server) nu se salveaza, iar mesajul spune de ce", () => {
    expect(preaAproximativa(6, 100)).toBeNull();
    expect(preaAproximativa(100, 100)).toBeNull();
    expect(preaAproximativa(100.4, 100)).toContain("± 100 m");
    expect(preaAproximativa(2300, 100)).toBe("poziție prea aproximativă (± 2.300 m) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele");
  });

  it("butonul „Ia locația de aici” lucreaza doar pe adresa securizata; altfel e stins, cu explicatia", () => {
    expect(butonLocatie({ sigur: true, areGeolocatie: true })).toEqual({ activ: true, explicatie: null });
    const stins = butonLocatie({ sigur: false, areGeolocatie: true });
    expect(stins.activ).toBe(false);
    expect(stins.explicatie).toContain("adresă securizată (https)");
    expect(stins.explicatie).toContain("coordonatele");
    expect(butonLocatie({ sigur: true, areGeolocatie: false }).activ).toBe(false);
  });

  it("mesajele cand aparatul nu da pozitia: permisiune refuzata, pozitie indisponibila, timp depasit", () => {
    expect(mesajGeolocatie(1)).toContain("permisiunea");
    expect(mesajGeolocatie(2)).toContain("nu a putut afla poziția");
    expect(mesajGeolocatie(3)).toContain("minut");
  });
});

describe("campul „Locația lucrării” (S30, M13)", () => {
  it("fara locatie, pe adresa nesecurizata: campul de link / coordonate merge, butonul e stins, cu explicatia dedesubt", async () => {
    mocks.locatie.mockResolvedValue({ oferta: oferta({ locatie: { ...GPS, sursa: "COORDONATE", precizieM: null } }), avertizare: null });
    render(<Proba initial={oferta()} mediu={{ sigur: false, geolocatie: geolocatie({ precizie: 6 }) }} />);
    expect(buton("Ia locația de aici")).toBeDisabled();
    expect(screen.getByText(/adresă securizată \(https\)/)).toBeInTheDocument();
    const camp = screen.getByLabelText(/Link de hartă sau coordonate/);
    expect(buton("Salvează locația")).toBeDisabled();
    fireEvent.change(camp, { target: { value: " 45,69612 27,18446 " } });
    await clic("Salvează locația");
    expect(mocks.locatie).toHaveBeenCalledWith("o1", { text: "45,69612 27,18446", mentiuni: "cerut de client" });
    // dupa salvare: coordonatele, de unde vin, cine, „Deschide pe hartă”
    await waitFor(() => expect(screen.getByText("45.69612, 27.18446")).toBeInTheDocument());
    expect(screen.getByText(/scrisă/)).toBeInTheDocument();
    expect(screen.getByText(/Agent M13/)).toBeInTheDocument();
    const harta = screen.getByRole("link", { name: "Deschide pe hartă" });
    expect(harta).toHaveAttribute("href", GPS.url);
    expect(harta).toHaveAttribute("target", "_blank");
  });

  it("refuzul serverului (nici link, nici coordonate) si avertizarea „în afara României” apar pe loc", async () => {
    mocks.locatie.mockRejectedValueOnce(new Error("Locația: lipește un link de hartă care începe cu http:// sau https://, sau scrie coordonatele"));
    render(<Proba initial={oferta()} mediu={{ sigur: false }} />);
    fireEvent.change(screen.getByLabelText(/Link de hartă sau coordonate/), { target: { value: "lângă biserică" } });
    await clic("Salvează locația");
    await waitFor(() => expect(screen.getByText(/lipește un link de hartă/)).toBeInTheDocument());
    mocks.locatie.mockResolvedValueOnce({ oferta: oferta({ locatie: { ...GPS, lat: "48.85837", lng: "2.29448", sursa: "COORDONATE", precizieM: null } }), avertizare: "Coordonatele 48.85837, 2.29448 sunt în afara României — verifică-le." });
    fireEvent.change(screen.getByLabelText(/Link de hartă sau coordonate/), { target: { value: "48.85837, 2.29448" } });
    await clic("Salvează locația");
    await waitFor(() => expect(screen.getByText(/în afara României/)).toBeInTheDocument());
    expect(screen.getByText("48.85837, 2.29448")).toBeInTheDocument();
  });

  it("„Ia locația de aici”: pozitia apare cu precizia ei, apoi se salveaza", async () => {
    mocks.locatie.mockResolvedValue({ oferta: oferta({ locatie: GPS }), avertizare: null });
    render(<Proba initial={oferta()} mediu={{ sigur: true, geolocatie: geolocatie({ precizie: 6.4 }) }} />);
    expect(buton("Ia locația de aici")).toBeEnabled();
    await clic("Ia locația de aici");
    expect(screen.getByText(/45\.69612, 27\.18446 · ± 6 m/)).toBeInTheDocument();
    expect(mocks.locatie).not.toHaveBeenCalled();
    await clic("Salvează poziția");
    expect(mocks.locatie).toHaveBeenCalledWith("o1", { gps: { lat: 45.696123, lng: 27.184461, precizieM: 6.4 }, mentiuni: "cerut de client" });
    await waitFor(() => expect(screen.getByText(/GPS ± 6 m/)).toBeInTheDocument());
  });

  it("pozitie prea aproximativa (± 2.300 m): nu se poate salva si ecranul spune de ce", async () => {
    render(<Proba initial={oferta()} mediu={{ sigur: true, geolocatie: geolocatie({ precizie: 2300 }) }} />);
    await clic("Ia locația de aici");
    expect(screen.getByText("poziție prea aproximativă (± 2.300 m) — aparatul nu are GPS; ia locația de pe telefon sau scrie coordonatele")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvează poziția" })).toBeNull();
    expect(mocks.locatie).not.toHaveBeenCalled();
  });

  it("permisiunea refuzata: mesaj limpede, campul de coordonate ramane la indemana", async () => {
    render(<Proba initial={oferta()} mediu={{ sigur: true, geolocatie: geolocatie({ cod: 1 }) }} />);
    await clic("Ia locația de aici");
    expect(screen.getByText(/permisiunea pentru locație e refuzată/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Link de hartă sau coordonate/)).toBeInTheDocument();
  });

  it("locatia salvata: cosul o sterge (cu un clic), „Schimbă” redeschide campul", async () => {
    mocks.locatie.mockResolvedValue({ oferta: oferta(), avertizare: null });
    render(<Proba initial={oferta({ locatie: GPS })} mediu={{ sigur: false }} />);
    expect(screen.getByText("45.69612, 27.18446")).toBeInTheDocument();
    expect(screen.getByText(/GPS ± 6 m/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Link de hartă sau coordonate/)).toBeNull();
    await clic("Schimbă");
    expect(screen.getByLabelText(/Link de hartă sau coordonate/)).toBeInTheDocument();
    await clic("Șterge locația lucrării");
    expect(mocks.locatie).toHaveBeenCalledWith("o1", { sterge: true, mentiuni: "cerut de client" });
    await waitFor(() => expect(screen.queryByText("45.69612, 27.18446")).toBeNull());
  });

  it("oferta comandata: se arata locatia comenzii, fara cos si fara camp, cu trimiterea la comanda", () => {
    render(<Proba initial={oferta({ status: "COMANDAT", poateModifica: false, locatie: { ...GPS, sursa: "COMANDA", lat: null, lng: null, precizieM: null, url: "https://maps.app.goo.gl/AbC" }, locatieDinComanda: true })} mediu={{ sigur: true, geolocatie: geolocatie({ precizie: 6 }) }} />);
    expect(screen.getByRole("link", { name: "Deschide pe hartă" })).toHaveAttribute("href", "https://maps.app.goo.gl/AbC");
    expect(screen.getByText(/se corectează din comandă/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Șterge locația lucrării" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ia locația de aici" })).toBeNull();
    expect(screen.queryByLabelText(/Link de hartă sau coordonate/)).toBeNull();
  });

  it("cine nu poate modifica oferta vede locatia, dar nu o schimba", () => {
    render(<Proba initial={oferta({ poateModifica: false, locatie: GPS })} mediu={{ sigur: true }} />);
    expect(screen.getByText("45.69612, 27.18446")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Schimbă" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Șterge locația lucrării" })).toBeNull();
  });
});

describe("V13: adresa din caseta Client", () => {
  it("pe pagina ofertei campul se numeste „Adresa clientului”; la „Ofertă nouă” ramane „Adresa lucrării”", () => {
    const { unmount } = render(<FormularClient client={clientGol()} onSchimba={() => {}} onAlegeExistent={() => {}} etichetaAdresa="Adresa clientului" />);
    expect(screen.getByLabelText(/Adresa clientului/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Adresa lucrării/)).toBeNull();
    unmount();
    render(<FormularClient client={clientGol()} onSchimba={() => {}} onAlegeExistent={() => {}} />);
    expect(screen.getByLabelText(/Adresa lucrării/)).toBeInTheDocument();
  });
});
