import { createReadStream, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Punctul 62.1 (docs/FISA-SERVER.md v1.18): fisierele de care are nevoie pdf.js la deschiderea unui PDF - fonturile
// standard, tabelele de caractere, decodoarele de imagini - se dau de la noi, nu din afara. Se pun in assets/, sub
// versiunea pachetului: se tin minte un an, iar o versiune noua primeste alta adresa.
function fisierelePdfjs(): Plugin {
  const pachet = path.join(import.meta.dirname, "node_modules", "pdfjs-dist");
  const { version } = JSON.parse(readFileSync(path.join(pachet, "package.json"), "utf8")) as { version: string };
  const radacina = `assets/pdfjs-${version}/`;
  // fara „quickjs”: programele din formularele PDF nu se ruleaza
  const fisiere = ["cmaps", "standard_fonts", "wasm", "iccs"].flatMap((f) => readdirSync(path.join(pachet, f)).filter((n) => !n.startsWith("quickjs")).map((n) => `${f}/${n}`));
  return {
    name: "fisierele-pdfjs",
    generateBundle() {
      for (const f of fisiere) this.emitFile({ type: "asset", fileName: radacina + f, source: readFileSync(path.join(pachet, f)) });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const f = (req.url ?? "").split("?")[0].split(`/${radacina}`)[1];
        if (!f || !fisiere.includes(f)) return next();
        res.setHeader("Content-Type", f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream");
        createReadStream(path.join(pachet, f)).pipe(res);
      });
    },
  };
}

// host: true -> aplicatia e accesibila din reteaua locala (tableta, telefon,
// acelasi Wi-Fi), nu doar de pe acest calculator.
// proxy /api -> serverul Express: aplicatia si API-ul au acelasi origin, deci
// cookie-ul de sesiune merge de pe orice adresa, fara CORS.
// xfwd: trimite adresa reala a dispozitivului (X-Forwarded-For), ca jurnalul
// de autentificari sa o vada, nu 127.0.0.1 (serverul are trust proxy loopback).
export default defineConfig({
  plugins: [react(), fisierelePdfjs()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        // VITE_API_PROXY: o a doua instanta (ex. verificarea in browser pe baza de test, S25)
        target: process.env.VITE_API_PROXY ?? "http://localhost:4000",
        xfwd: true,
      },
    },
  },
});
