import path from "node:path";
import express, { type Express } from "express";

// S34, oprirea 1 (docs/FISA-SERVER.md v1.1, cap. 4, P2): in productie serverul aplicatiei da si INTERFATA -
// fisierele construite de Vite (web/dist), din calea data prin setarea WEB_DIST. O singura adresa pentru
// interfata si pentru /api, deci fara CORS.
//   - fisierele din assets/ au amprenta continutului in nume: browserul le tine minte un an;
//   - pagina de intrare nu se tine minte deloc: o versiune noua ajunge la om la prima reincarcare;
//   - o adresa a aplicatiei incarcata direct (/oferte/…, /zona-tehnica/…) primeste pagina de intrare;
//   - un fisier care lipseste primeste 404, nu pagina (o pagina veche care cere cod vechi nu primeste HTML);
//   - /api/… nu trece niciodata pe aici.
// Se leaga INAINTEA sesiunii: un fisier al interfetei nu atinge baza de date.

const UN_AN = "public, max-age=31536000, immutable";
const esteApi = (cale: string): boolean => cale === "/api" || cale.startsWith("/api/");

export function serveInterfata(app: Express, webDist: string): void {
  const radacina = path.resolve(webDist);
  const assets = path.join(radacina, "assets") + path.sep;
  const paginaDeIntrare = path.join(radacina, "index.html");

  const fisiere = express.static(radacina, {
    index: false,
    setHeaders(res, cale) {
      if (cale.startsWith(assets)) res.setHeader("Cache-Control", UN_AN);
      else if (cale === paginaDeIntrare) res.setHeader("Cache-Control", "no-store");
      else res.setHeader("Cache-Control", "no-cache");
    },
  });

  app.use((req, res, next) => {
    if (esteApi(req.path)) next();
    else fisiere(req, res, next);
  });

  app.use((req, res, next) => {
    if ((req.method !== "GET" && req.method !== "HEAD") || esteApi(req.path) || path.extname(req.path) !== "") {
      next();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(paginaDeIntrare);
  });
}
