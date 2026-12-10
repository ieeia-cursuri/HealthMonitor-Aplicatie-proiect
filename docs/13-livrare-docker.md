# Lucrarea 13 – Livrarea aplicației cu Docker

## 13.1 Obiectivul etapei

Aplicația pornește complet cu o singură comandă, `docker compose up`: baza de date, serverul, interfața și, la cerere, simulatorul. Serverul și interfața primesc imagini Docker construite în două etape. Interfața compilată este servită de **nginx**, care redirecționează și cererile către server. Configurarea se face prin variabile de mediu, fără secrete în cod.

## 13.2 Ce trebuie să știi dinainte

- [Lucrarea 0](00-introducere.md) și Anexa A: baza de date pornită cu `docker compose up -d db` și scripturile din `sql/`, rulate la prima pornire.
- [Lucrarea 8](08-autentificare-autorizare.md): `JWT_SECRET` și `DEVICE_KEY`, citite din variabile de mediu.
- [Lucrarea 9](09-interfata-web.md): proxy-ul Vite pentru `/api` și `/socket.io`; `npm run build`.
- [Lucrarea 12](12-monitorizare-timp-real.md): conexiunea WebSocket.

## 13.3 Imaginea serverului

### Teorie

O **imagine** Docker conține tot ce trebuie pentru a rula un program: sistemul de bază, Node.js, pachetele și codul. Imaginea se descrie într-un fișier `Dockerfile`, cu instrucțiuni executate în ordine:

| Instrucțiune | Ce face |
|---|---|
| `FROM` | imaginea de pornire |
| `WORKDIR` | folderul de lucru |
| `COPY` | copiază fișiere în imagine |
| `RUN` | rulează o comandă la construirea imaginii |
| `CMD` | comanda executată la pornirea containerului |

Fiecare instrucțiune produce un **strat** (*layer*), păstrat în cache. Copierea lui `package*.json` și `npm ci` înaintea restului codului face ca pachetele să se reinstaleze doar când se schimbă `package.json`, nu la fiecare modificare a codului.

Pentru compilare sunt necesare unelte care la rulare nu mai folosesc: compilatorul TypeScript, CLI-urile NestJS și Prisma, dependențele de dezvoltare, codul sursă. De aceea imaginea se construiește în **două etape** (*multi-stage build*):

- prima etapă instalează toate pachetele și compilează;
- a doua pornește de la o imagine curată și copiază doar codul compilat, cu pachetele necesare la rulare.

Imaginea finală este mai mică și nu conține uneltele de dezvoltare.

### În proiect

`api/Dockerfile`:

```dockerfile
# --- etapa 1: compilare (toate pachetele, inclusiv uneltele de dezvoltare) ---
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# "prebuild" ruleaza "prisma generate", apoi "nest build" compileaza in dist/
RUN npm run build

# --- etapa 2: imaginea finala, doar cu ce trebuie la rulare ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

- `npm ci` instalează exact versiunile din `package-lock.json`, iar `--omit=dev` sare peste `devDependencies`.
- `COPY --from=build` copiază din prima etapă doar folderul `dist/`, care conține și clientul Prisma generat (`src/generated/`, compilat).

Fișierul `api/.dockerignore` spune ce **nu** se copiază în imagine: `node_modules`, `dist`, `src/generated` (se refac la construire) și `.env` (secretele locale nu intră în imagine).

### Rezultat

Dimensiunile măsurate cu `docker images`, la construirea imaginilor:

| Imaginea | Doar prima etapă (`--target build`) | Imaginea finală |
|---|---|---|
| serverul (`api`) | 1,38 GB | 1,14 GB |
| interfața (`web`) | 607 MB | 94 MB |

La interfață, câștigul este mare: imaginea finală conține doar nginx și fișierele statice. La server, câștigul este mai mic, din cauza clientului Prisma. Pachetul `@prisma/client` aduce cu el CLI-ul `prisma`, ca dependență *peer*, cu motoarele lui, chiar și la `npm ci --omit=dev`.

## 13.4 Imaginea interfeței și nginx

### Teorie

`npm run build` transformă interfața într-un set de **fișiere statice** (HTML, JavaScript, CSS), în folderul `dist/`. Ele nu mai au nevoie de Node.js: le poate servi orice server web. Folosim **nginx**, un server web mic și foarte rapid.

În dezvoltare, Vite făcea două lucruri: servea interfața și redirecționa `/api` și `/socket.io` către NestJS (Lucrarea 9). În producție, nginx le face pe amândouă. Browserul vede tot o singură origine, deci nu apar probleme CORS, iar codul interfeței nu se schimbă deloc.

### În proiect

`web/Dockerfile`:

```dockerfile
# --- etapa 1: build-ul de productie (fisiere statice in dist/) ---
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- etapa 2: nginx serveste fisierele si redirectioneaza /api catre server ---
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

`web/nginx.conf`:

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;

  # cererile catre API ("api" este numele serviciului din docker-compose.yml)
  location /api/ {
    proxy_pass http://api:3000;
    proxy_set_header Host $host;
  }

  # WebSocket (socket.io) - necesita antetele de "upgrade"
  location /socket.io/ {
    proxy_pass http://api:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }

  # aplicatie SPA: orice alta adresa (/pacienti/1) primeste index.html
  location / {
    try_files $uri /index.html;
  }
}
```

- **WebSocket.** Conexiunea începe ca o cerere HTTP cu antetul `Upgrade: websocket` (Lucrarea 12). nginx nu transmite implicit acest antet, de aceea blocul `/socket.io/` îl adaugă explicit.
- **Rutele SPA.** Regula `try_files $uri /index.html` este necesară pentru o aplicație cu rutare în browser. Adresa `/pacienti/3` nu este un fișier pe server, deci nginx trimite `index.html`, iar React Router afișează pagina potrivită. Fără această regulă, reîncărcarea paginii `/pacienti/3` ar da 404.

Simulatorul are o imagine cu o singură etapă (`simulator/Dockerfile`). El rulează codul TypeScript direct, cu `tsx`, deci are nevoie de toate pachetele:

```dockerfile
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# "docker compose stop" trimite SIGINT, ca la Ctrl+C: simulatorul isi afiseaza statistica
STOPSIGNAL SIGINT
# node direct (nu npx), ca semnalul sa ajunga la simulator
CMD ["node", "--import", "tsx", "src/index.ts"]
```

### Rezultat

Cu sistemul pornit, nginx servește atât interfața, cât și API-ul:

```
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/docs        → 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/pacienti/3      → 200 (index.html)
```

Oprirea simulatorului (`docker compose stop simulator`) afișează statistica, ca la Ctrl+C:

```
simulator-1  | Simulator oprit. { trimise: 39, erori: 0 }
```

## 13.5 Sistemul complet: docker-compose.yml

### Teorie

**Docker Compose** descrie mai multe containere care lucrează împreună (*servicii*), într-un singur fișier. Toate serviciile din fișier sunt într-o **rețea internă** comună, în care se găsesc după numele serviciului:

- serverul ajunge la baza de date la adresa `db:5432`;
- nginx ajunge la server la `api:3000`.

Un port **publicat** (`ports:`) face serviciul accesibil și din afara containerelor. Publicăm doar ce trebuie: interfața. Mai sunt utile:

- `depends_on`, care stabilește ordinea pornirii (cu `condition: service_healthy`: serverul pornește abia după ce baza a trecut verificarea de sănătate);
- **profilurile** (`profiles`), care marchează serviciile pornite doar la cerere.

Valorile de forma `${JWT_SECRET:-valoare}` sunt citite din variabilele de mediu sau din fișierul `.env` de lângă `docker-compose.yml`. Fără ele se folosește valoarea implicită de după `:-`. Secretele stau în afara codului și se schimbă fără reconstruirea imaginilor.

### În proiect

`docker-compose.yml` primește trei servicii noi lângă `db`:

```yaml
  api:
    build: ./api
    restart: unless-stopped
    environment:
      # "db" este numele serviciului bazei de date, in reteaua interna a containerelor
      DATABASE_URL: postgresql://hm_app:hm_app_parola@db:5432/healthmonitor
      JWT_SECRET: ${JWT_SECRET:-schimba-acest-secret-in-productie}
      DEVICE_KEY: ${DEVICE_KEY:-cheie-dispozitive-dev}
      PORT: 3000
    depends_on:
      db:
        condition: service_healthy
    # fara "ports": serverul este accesibil doar prin nginx (serviciul web)

  web:
    build: ./web
    restart: unless-stopped
    ports:
      - "${WEB_PORT:-8080}:80"                        # singurul port publicat
    depends_on:
      - api

  simulator:
    build: ./simulator
    profiles: ["demo"]                                # porneste doar cu: docker compose --profile demo up
    environment:
      API_URL: http://api:3000/api
      DEVICE_KEY: ${DEVICE_KEY:-cheie-dispozitive-dev}
      PERIOADA_MS: 5000
    depends_on:
      - api
```

- **Conectarea.** Serverul se conectează cu utilizatorul `hm_app`, cu drepturi minime (Lucrarea 6).
- **Porturile.** Serverul nu are porturi publicate. Baza de date își păstrează portul, pentru că serverul pornit cu `npm run start:dev` (în dezvoltare) are nevoie de el. Portul este legat însă doar de `127.0.0.1`: e accesibil de pe calculatorul nostru, nu și din rețea:

  ```yaml
      ports:
        - "127.0.0.1:${DB_PORT:-5432}:5432"
  ```

- **Variabilele.** Modelul lor este în `.env.example`, la rădăcina proiectului: `DB_PORT`, `WEB_PORT`, `JWT_SECRET`, `DEVICE_KEY`, `DB_PASSWORD`.

Comenzile:

```powershell
docker compose up -d --build                  # baza + server + interfata: http://localhost:8080
docker compose --profile demo up -d --build   # ... plus simulatorul
docker compose logs -f api                    # mesajele serverului
docker compose down                           # oprire (datele raman in volum)
```

### Rezultat

Pe un calculator fără baza creată (volum gol), `docker compose up -d --build` construiește imaginile, apoi pornește totul. Baza de date se creează și se populează singură din `sql/`: 14 133 de măsurători și 3 utilizatori. Starea serviciilor, afișată de `docker compose ps` (aici cu `DB_PORT=55433` în `.env`):

```
SERVICE   STATUS                   PORTS
api       Up 1 second              3000/tcp
web       Up 1 second              0.0.0.0:8080->80/tcp, [::]:8080->80/tcp
db        Up 5 seconds (healthy)   127.0.0.1:55433->5432/tcp
```

`api` are doar `3000/tcp`: portul există în rețeaua internă, dar nu este publicat pe calculator. Cu profilul `demo`, monitorizarea live primește valorile simulatorului din container, prin WebSocket, prin nginx:

![Monitorizare live, cu aplicația pornită în Docker (administrator)](img/docker-monitor.png)

*Figura 11: Monitorizare live, cu aplicația pornită în Docker*

La a doua pornire (`docker compose down`, apoi `docker compose up -d`), scripturile din `sql/` nu mai rulează: volumul conține deja baza. Datele adăugate rămân: 14 172 de măsurători înainte și după, inclusiv cele 39 trimise de simulator.

## Testează

```powershell
docker compose --profile demo up -d --build
docker compose ps
docker compose logs --tail 5 simulator
docker compose stop simulator
node tests/ruleaza.mjs
```

Aplicația: http://localhost:8080, cu conturile de test din Anexa A. `tests/structura/13_docker.test.mjs` verifică fișierele Docker:

- cele două etape ale imaginilor serverului și interfeței;
- blocurile nginx pentru `/api`, WebSocket și rutele SPA;
- serviciile din `docker-compose.yml` și faptul că serverul nu publică porturi.

> [!NOTE]
> Dacă baza de dezvoltare rulează deja (`docker compose up -d db` din lecțiile anterioare), `docker compose up -d --build` o refolosește, cu datele ei. Serverul pornit cu `npm run start:dev` poate rămâne pornit: containerul `api` nu folosește portul 3000 al calculatorului.

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Scrieți fișierele Docker pentru proiectul vostru și porniți sistemul complet pe un calculator „curat” (de exemplu, al colegului).
> - Schimbați `JWT_SECRET` printr-un fișier `.env`. Ce se întâmplă cu utilizatorii autentificați?
> - Verificați că API-ul nu este accesibil direct pe portul 3000 din afara containerelor.

> [!IMPORTANT]
> `docker compose up` pornește aplicația completă, pe o bază de date nouă, fără alte comenzi.

Soluția temei: [`solutii/13-livrare-docker.md`](../solutii/13-livrare-docker.md).

## Lucrează singur

Pornind de la `etapa-13`, clonează proiectul într-un folder nou și pornește aplicația urmând **doar** pașii din `README.md`. Notează orice pas lipsă sau neclar. Lucrarea 14 transformă această probă în lista de verificare a predării.

## Întrebări de verificare

1. De ce imaginea se construiește în două etape?

<details>
<summary>Răspuns</summary>

Pentru compilare sunt necesare unelte care la rulare nu mai sunt folosite: compilatorul TypeScript, CLI-ul NestJS și Prisma, dependențele de dezvoltare, codul sursă. Prima etapă le instalează și compilează aplicația. A doua pornește de la o imagine curată și copiază doar rezultatul (`dist/`) și dependențele de producție.

Imaginea finală este mai mică, deci se descarcă și pornește mai repede: în proiectul nostru, 94 MB în loc de 607 MB pentru interfață. Este și mai sigură: conține mai puțin cod, deci mai puține vulnerabilități posibile, și nu conține sursele.

</details>

2. Când rulează scripturile din `/docker-entrypoint-initdb.d`? Ce se întâmplă la a doua pornire?

<details>
<summary>Răspuns</summary>

Imaginea PostgreSQL rulează scripturile din acest folder, în ordine alfabetică, **doar la prima pornire**: atunci volumul de date este gol și baza de date este creată. La a doua pornire, volumul conține deja baza de date, deci scripturile **nu mai rulează**, iar datele existente rămân neschimbate.

Consecință practică: o modificare a scripturilor nu are efect pe o bază deja creată. Pentru a o aplica, fie se rulează scriptul manual, fie se pornește de la zero cu `docker compose down -v`, cu pierderea datelor.

</details>

3. De ce serverul și baza de date nu au porturi publicate?

<details>
<summary>Răspuns</summary>

Pentru că nu trebuie să fie accesibile din exterior. Containerele comunică între ele în rețeaua internă creată de Docker Compose, folosind numele serviciilor (`db:5432`, `api:3000`). Din exterior se ajunge doar la nginx (portul 8080), care servește interfața și transmite cererile `/api` către server.

Astfel, baza de date nu poate fi atacată direct din rețea, iar toate cererile trec prin același punct de intrare. Este aplicarea principiului „expune doar strictul necesar”. În proiectul nostru, baza păstrează un port doar pe `127.0.0.1`, pentru dezvoltare. Pe un server de producție, linia `ports` a serviciului `db` se șterge.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-12 etapa-13 --stat
```

- Apar `api/Dockerfile`, `web/Dockerfile`, `web/nginx.conf`, `simulator/Dockerfile` și fișierele `.dockerignore`.
- `docker-compose.yml` primește serviciile `api`, `web`, `simulator` (profilul `demo`); portul bazei de date rămâne doar pe `127.0.0.1`.
- Apare `.env.example` la rădăcină.
- `README.md`: pornirea aplicației în Docker.
- Apare `tests/structura/13_docker.test.mjs`.
