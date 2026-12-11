# Aplicația web HealthMonitor

**Monitorizarea la distanță a pacienților – server, interfață web, timp real, livrare cu Docker.**
TypeScript · NestJS · Prisma · React · Vite · WebSocket · Docker, construite pas cu pas în 14 lucrări.

Acest repository este **soluția de referință** pe exemplul din lecții (profilul cardiac). Fiecare lucrare are o etapă, adică un tag `etapa-NN`. Un tag conține proiectul exact în starea de la sfârșitul lucrării. Pentru fiecare etapă găsești:

- **lecția**, cu teoria și partea practică puse în paralel (`docs/NN-*.md`);
- **codul**: simulatorul, serverul, interfața și scripturile bazei de date;
- **testele** automate ale etapei;
- **documentul Word** al îndrumarului, atașat release-ului;
- **soluția temei** (`solutii/`).

Proiectul continuă [HealthMonitor DB](https://github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect), dar **poate fi parcurs independent**: baza de date este inclusă (folderul `sql/`, explicat în [Anexa A](docs/anexa-a-baza-de-date.md)) și se creează singură la prima pornire.

Toate cursurile: [github.com/ieeia-cursuri](https://github.com/ieeia-cursuri)

📖 **Citește cursul online:** [ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect](https://ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect/) (lecțiile și soluțiile, cu căutare).

## Cuprinsul etapelor

| Etapa | Lucrarea | Lecția | Stare |
|----|----|----|----|
| `etapa-00` | Introducere: aplicația, baza de date, testele | [00-introducere](docs/00-introducere.md) | publicată |
| `etapa-01` | Mediul de lucru | [01-mediul-de-lucru](docs/01-mediul-de-lucru.md) | publicată |
| `etapa-02` | Programare orientată obiect în TypeScript: simulatorul de senzori | [02-simulatorul-poo](docs/02-simulatorul-poo.md) | publicată |
| `etapa-03` | Primul server NestJS | [03-server-nestjs](docs/03-server-nestjs.md) | publicată |
| `etapa-04` | Accesul la baza de date cu Prisma | [04-prisma](docs/04-prisma.md) | publicată |
| `etapa-05` | CRUD, validare și documentarea API-ului | [05-crud-validare-swagger](docs/05-crud-validare-swagger.md) | publicată |
| `etapa-06` | Ingestia măsurătorilor | [06-ingestia-masuratorilor](docs/06-ingestia-masuratorilor.md) | publicată |
| `etapa-07` | Rapoarte și teste automate | [07-rapoarte-teste](docs/07-rapoarte-teste.md) | publicată |
| `etapa-08` | Autentificare și autorizare | [08-autentificare-autorizare](docs/08-autentificare-autorizare.md) | publicată |
| `etapa-09` | Interfața web: Vite și React | [09-interfata-web](docs/09-interfata-web.md) | publicată |
| `etapa-10` | Lista și fișa pacientului | [10-lista-fisa-pacient](docs/10-lista-fisa-pacient.md) | publicată |
| `etapa-11` | Grafice și alarme | [11-grafice-alarme](docs/11-grafice-alarme.md) | publicată |
| `etapa-12` | Monitorizare în timp real: WebSocket | [12-monitorizare-timp-real](docs/12-monitorizare-timp-real.md) | publicată |
| `etapa-13` | Livrarea aplicației cu Docker | [13-livrare-docker](docs/13-livrare-docker.md) | publicată |
| `etapa-14` | Predarea proiectului | [14-predarea-proiectului](docs/14-predarea-proiectului.md) | publicată |

Anexa A – [Baza de date HealthMonitor: creare și populare](docs/anexa-a-baza-de-date.md)

## Ce trebuie instalat

| Program | Pentru ce | Când |
|----|----|----|
| [Git](https://git-scm.com/downloads) | descărcarea etapelor, versionarea proiectului tău | de la început |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | baza de date PostgreSQL 18, testele, livrarea | de la început |
| [Node.js 24 LTS](https://nodejs.org/) | simulatorul, serverul, interfața, testele | Lucrarea 1 |
| [Visual Studio Code](https://code.visualstudio.com/) | editorul de cod | Lucrarea 1 |
| [pandoc](https://pandoc.org/installing.html) | doar pentru a regenera documentul Word (nu este necesar studenților) | opțional |

## Pornirea bazei de date

Cu Docker Desktop pornit, din folderul proiectului:

```powershell
docker compose up -d db
docker exec -it hm-db psql -U postgres -d healthmonitor -c "SELECT count(*) FROM masuratori;"
```

La prima pornire, scripturile din `sql/` creează și populează baza (Anexa A). Pentru a o recrea de la zero: `docker compose down -v`, apoi din nou `docker compose up -d db`. Dacă portul 5432 este ocupat, creează un fișier `.env` cu linia `DB_PORT=5433`.

## Pornirea aplicației

Cu baza de date pornită, fiecare parte rulează în terminalul ei, din folderul proiectului. Fiecare parte există de la lucrarea în care apare: serverul de la Lucrarea 3, simulatorul de la Lucrarea 2 (trimite date serverului de la Lucrarea 6), interfața de la Lucrarea 9.

Serverul (API-ul):

```powershell
cd api
copy .env.example .env      # o singura data; portul din DATABASE_URL = DB_PORT
npm install
npx prisma generate
npm run start:dev           # http://localhost:3000/api/docs
```

Simulatorul:

```powershell
cd simulator
npm install
npm start
```

Interfața web:

```powershell
cd web
npm install
npm run dev                 # http://localhost:5173
```

Totul în Docker, fără Node.js instalat (de la Lucrarea 13): `docker compose up -d --build` pornește baza, serverul și interfața la http://localhost:8080. Cu `--profile demo` pornește și simulatorul.

Dacă pornirea eșuează (Lucrarea 14):

- `The container name "/hm-db" is already in use`: containerul `hm-db` este al altui proiect, de exemplu HealthMonitor DB. Rulează `docker compose down` în folderul acelui proiect. Containerul se șterge, datele lui rămân în volum.
- `Bind for 127.0.0.1:5432 failed: port is already allocated`: portul este ocupat de altă bază de date. Pune `DB_PORT=5433` în `.env` (ca mai sus).
- Portul 8080 ocupat: pune `WEB_PORT=8081` în `.env`, iar interfața va fi la http://localhost:8081.

Conturile de test: `admin@clinica.ro`, `andrei.popescu@clinica.ro`, `maria.ionescu@clinica.ro`, toate cu parola `parola123` (Anexa A).

## Cum folosești o etapă

```powershell
git clone https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect
cd HealthMonitor-Aplicatie-proiect
git switch --detach etapa-00          # proiectul la sfarsitul etapei alese
```

Fără Git: pagina [Releases](https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect/releases) → etapa dorită → *Source code (zip)* și documentul Word.

Vrei să rezolvi singur etapa următoare și să compari apoi cu soluția?

```powershell
git switch -c incercarea-mea etapa-00   # pornesti de la etapa 0
git diff etapa-00 etapa-01              # dupa ce ai lucrat: ce contine solutia etapei 1
```

## Testele

Testele pornesc o bază de date separată, în Docker, creată din `sql/` exact ca baza de lucru. Apoi rulează testele bazei și `npm test` în fiecare aplicație existentă. Ai nevoie de Docker Desktop pornit și de Node.js.

```powershell
node tests/ruleaza.mjs
```

Detalii în [lecția 0, secțiunea 0.10](docs/00-introducere.md#010-testele-automate).

## Site-ul cursului

Lecțiile și soluțiile se pot citi și ca site: **[ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect](https://ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect/)**. Site-ul are meniu cu lucrările, căutare și, sub titlul fiecărei lecții, butoanele etapei: codul (zip), documentul Word, fișierele de pe GitHub, diferențele față de etapa anterioară și soluțiile. Arată conținutul ultimei etape (`main`); codul unei etape anume îl iei de la tag-ul ei.

Site-ul se reconstruiește automat la fiecare push pe `main` (`.github/workflows/site.yml`), cu [MkDocs](https://www.mkdocs.org/) și tema Material, din aceleași fișiere `docs/*.md` și `solutii/` ca documentul Word. Ca să-l vezi local înainte de publicare (opțional, cere Python 3):

```powershell
pip install -r scripts/site-requirements.txt
mkdocs serve        # apoi deschizi http://127.0.0.1:8000/HealthMonitor-Aplicatie-proiect/
```

## Structura

```
sql/         scripturile bazei de date, rulate în ordinea numerelor (Anexa A)
data/        fișierul CSV importat de sql/02_seed.sql
docs/        lecțiile (câte una pe etapă) și anexele
tests/       testele automate și baza de test
solutii/     soluțiile temelor
scripts/     generarea documentului Word (pandoc)
word/        documentul Word generat
model/       modelul Word al îndrumarului (nu se modifică)
```

Documentul Word se regenerează cu `powershell -ExecutionPolicy Bypass -File scripts/genereaza-word.ps1`.
