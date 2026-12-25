# syntax=docker/dockerfile:1
# Imaginea softului de ofertare (docs/FISA-SERVER.md, cap. 4, „Oprirea 3”). Se construiește pe server, din arhiva
# unui commit, cu folderul versiunii drept context:  docker build -f instalare/Dockerfile --target aplicatie .
# Două ținte: „aplicatie” (ce merge în producție) și „teste” (aceeași imagine, plus testele — pentru rularea suitei
# pe server și pentru datele de probă). Așezarea folderelor e cea din depozit: /aplicatie/server, /aplicatie/web/dist,
# /aplicatie/docs/…, /aplicatie/VERSIUNE — codul își caută fișierele la fel ca la birou.

# Versiunea de Node de la birou (fixată până la ultima cifră).
ARG NODE=24.19.0

# ---------------------------------------------------------------- temelia: Node și bibliotecile de sistem
# Bibliotecile cerute de Chrome-ul adus de puppeteer sunt cele din README.md („Serverul Linux — ce îi trebuie
# pentru PDF”); openssl îl cere Prisma. Fonturile documentelor sunt în proiect (server/fonturi), nu în sistem.
# unzip îl cere puppeteer: cu el despachetează arhiva Chrome-ului (imaginea „slim” nu îl are; fără el Chrome rămâne
# adus pe jumătate și construirea pică — văzut pe server, S35, oprirea 2).
FROM node:${NODE}-bookworm-slim AS temelie
ENV TZ=Europe/Bucharest \
    PUPPETEER_CACHE_DIR=/aplicatie/chrome \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates fonts-liberation openssl tzdata \
      unzip \
      libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
      libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 \
 && rm -rf /var/lib/apt/lists/*

# ---------------------------------------------------------------- pachetele serverului și Chrome
# „npm ci” instalează exact ce scrie în package-lock.json. Rămân în imagine și uneltele de rulare: prisma (linia de
# comandă, pentru migrări), tsx (pentru seed, restore și datele de probă) și tsc (pentru construire).
# Chrome e cel fixat de versiunea de puppeteer din package-lock.json — aceeași versiune ca la birou.
FROM temelie AS pachete
WORKDIR /aplicatie/server
COPY server/package.json server/package-lock.json ./
RUN npm ci \
 && npx puppeteer browsers install chrome

# ---------------------------------------------------------------- interfața, construită
FROM node:${NODE}-bookworm-slim AS interfata
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false
WORKDIR /aplicatie/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build

# ---------------------------------------------------------------- aplicația (producție)
# Programul rulează compilat (node dist/index.js). Migrările, seed-ul și restore rulează din aceeași imagine:
#   npx prisma migrate deploy · npm run seed · npm run restore -- <arhiva>
FROM temelie AS aplicatie
WORKDIR /aplicatie
COPY --from=pachete /aplicatie/chrome ./chrome
COPY --from=pachete /aplicatie/server/node_modules ./server/node_modules
COPY server/package.json server/package-lock.json server/tsconfig.json server/tsconfig.build.json ./server/
COPY server/prisma ./server/prisma
COPY server/src ./server/src
COPY server/scripts ./server/scripts
COPY server/fonturi ./server/fonturi
# ce cer seed-ul, importul și calculul de probă: fișierele de import, ofertele-model, siglele, șablonul de referință
COPY docs/import ./docs/import
COPY docs/etalon ./docs/etalon
COPY docs/design/sigle ./docs/design/sigle
COPY docs/Liste ./docs/Liste
COPY VERSIUNE ./VERSIUNE
COPY --from=interfata /aplicatie/web/dist ./web/dist
WORKDIR /aplicatie/server
# clientul bazei și motoarele Prisma (aduse acum, ca migrările să nu aibă nevoie de internet), apoi compilarea
RUN npx prisma generate \
 && npx prisma version \
 && npm run build \
 && mkdir -p /date \
 && chown node:node /date
# fără drepturi de root: programul poate scrie doar în folderul de date
USER node
EXPOSE 4000
CMD ["node", "dist/index.js"]

# ---------------------------------------------------------------- ținta de teste
# Aceeași imagine, plus folderul cu teste și setările lui vitest. Nu pornește odată cu aplicația și nu rămâne
# pornită: e rulată la cerere (pe-server/teste.sh, pe-server/date-de-proba.sh) și ștearsă după.
FROM aplicatie AS teste
USER root
COPY server/tests ./tests
COPY server/vitest.config.ts server/vitest.etalon.config.ts ./
# fișiere din afara folderului server/ pe care le citesc testele softului (cazurile împărțite cu testul de ecran);
# imaginea de producție rămâne fără teste și fără sursele interfeței
COPY web/src/pages/oferta/s33-alta-culoare.cazuri.json ../web/src/pages/oferta/
# Uneltele de test își fac singure foldere de lucru: vitest își scrie o copie trecătoare a fișierului de setări lângă
# el (în folderul serverului) și își ține ce a pregătit în node_modules/.vitest-cache, .vite și .vite-temp; prisma și
# jiti, în node_modules/.cache. De aceea, în ținta de teste, folderul serverului și node_modules — doar ele, nu și ce
# e în ele — sunt ale utilizatorului fără drepturi. Imaginea de producție rămâne cu amândouă ale lui root.
RUN mkdir -p data-test node_modules/.vitest-cache node_modules/.vite node_modules/.vite-temp node_modules/.cache \
 && chown -R node:node data-test node_modules/.vitest-cache node_modules/.vite node_modules/.vite-temp node_modules/.cache \
 && chown node:node . node_modules
USER node
CMD ["npm", "run", "test:toate"]
