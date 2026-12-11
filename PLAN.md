# Planul proiectului „Aplicația web HealthMonitor”

Sursa conținutului: îndrumarul `model/HealthMonitor-Aplicatie-proiect.docx` (Ediția 2027): Introducere + 14 lucrări + anexele A–F.
Etapa `etapa-NN` corespunde Lucrării N. `etapa-00` este Introducerea, împreună cu baza de date.

## Etapele

- [x] `etapa-00` – Introducere: scheletul repo-ului, baza de date (Anexa A), rulatorul de teste, generatorul Word
- [x] `etapa-01` – Mediul de lucru: `simulator/` cu primul program TypeScript
- [x] `etapa-02` – POO în TypeScript: simulatorul de senzori
- [x] `etapa-03` – Primul server NestJS: `api/`
- [x] `etapa-04` – Prisma
- [x] `etapa-05` – CRUD, validare, Swagger
- [x] `etapa-06` – Ingestia măsurătorilor: `sql/08_drepturi_api.sql`, `POST /api/masuratori`
- [x] `etapa-07` – Rapoarte și teste automate
- [x] `etapa-08` – Autentificare și autorizare: `sql/07_utilizatori.sql`, JWT
- [x] `etapa-09` – Interfața web: `web/` (Vite, React)
- [x] `etapa-10` – Lista și fișa pacientului
- [x] `etapa-11` – Grafice și alarme
- [x] `etapa-12` – WebSocket
- [x] `etapa-13` – Livrarea cu Docker
- [x] `etapa-14` – Predarea proiectului

## Decizii (2026-12-10)

1. **Numele repo-ului:** `ieeia-cursuri/HealthMonitor-Aplicatie-proiect`, la fel ca folderul local.
2. **Proiect independent de HealthMonitor DB** (cerința titularului). Repo-ul conține de la `etapa-00` scripturile `sql/01_schema` … `06_roles` și `data/pacienti.csv`, în starea finală din HealthMonitor DB. `docker-compose.yml` montează `sql/` în `/docker-entrypoint-initdb.d`, deci baza se creează și se populează singură la prima pornire. Este exact mecanismul din Lucrarea 13 a îndrumarului. **Anexa A** (`docs/anexa-a-baza-de-date.md`) explică baza și include tot codul SQL. În Word, codul este inserat de filtrul Lua prin `<!-- include cale -->`, ca să nu existe două copii ale scripturilor.
3. **Indexurile** din `07_indexuri.sql` (HealthMonitor DB) sunt mutate la sfârșitul lui `01_schema.sql`. Astfel numărul 07 rămâne liber pentru `07_utilizatori.sql`, ca în îndrumar.
4. **Structura ca în îndrumar (monorepo):** `sql/`, `data/`, `simulator/`, `api/`, `web/`, `docker-compose.yml` în rădăcină. Este o abatere de la regula comună `src/`, aleasă ca studentul să compare proiectul 1:1 cu îndrumarul.
5. **Anexele îndrumarului:**
   - **A** (codul de referință) este chiar repository-ul.
   - **B** (grila) este în lecția 0, secțiunea 0.10.
   - **C** (erorile frecvente) este împărțită în lecțiile unde apar erorile.
   - **D** (corespondențele cu laboratorul C#) este în lecția 0, secțiunea 0.11.
   - **E** (răspunsurile) este în fiecare lecție, în `<details>`.
   - **F** (soluțiile temelor, cu extensia E1) este în `solutii/NN-*.md`. În Word apare ca anexă.
   - Anexa nouă A din Word este baza de date, iar anexa B este soluțiile.
6. **Ritmul:** cap-coadă, cu commit, tag, push, release și catalog la fiecare etapă. Titularul verifică la final.
7. **Word:** aceeași metodă ca la HealthMonitor DB: pandoc + `--reference-doc` (copia modelului, cu `scripts/stiluri-extra.xml`) + `scripts/word.lua`. Modelul are același șablon: aceleași 33 de stiluri, Arial, antet „Aplicația web HealthMonitor – Îndrumar de laborator”.
8. **Testele:** `node tests/ruleaza.mjs`, un singur script Node, fără dependențe, pe toate sistemele.
   - Pașii: structura (`tests/structura/*.test.mjs`, `node:test`); baza de test `hm-app-test`, creată din `sql/` prin initdb (tmpfs, port `127.0.0.1:55432`), cu testele `tests/db/*.sql`; `npm test` în `simulator/`, `api/`, `web/`.
   - Instrumentele: simulatorul are teste unitare Vitest; API-ul are teste e2e Vitest + Supertest pe baza de test; interfața are verificarea tipurilor și build-ul.
   - GitHub Actions rulează același script.
9. **Versiunile** sunt fixate la cele din îndrumar, deși npm are deja altele mai noi: Prisma 7 (8 este în test), Vitest 4 (5 a apărut), NestJS 12, React 19, Vite 8, TypeScript 7.
10. **Parolele de laborator** sunt păstrate, ca la HealthMonitor DB, cu acordul titularului:
    - `postgres`, `hm_app_parola`, `hm_raport_parola`;
    - conturile de test din îndrumar (`parola123`);
    - valorile implicite ale `JWT_SECRET` și `DEVICE_KEY` din `docker-compose.yml`.

    `.env` nu intră în Git; există `.env.example`.
11. **Figura 1** din îndrumar („Arhitectura aplicației”) este de fapt diagrama Docker din HealthMonitor DB. A fost înlocuită cu o diagramă nouă, `docs/img/arhitectura.svg` → `.png` (randată cu Chrome headless).
12. **Portul bazei** este configurabil (`DB_PORT`, implicit 5432), pentru calculatoarele pe care 5432 e ocupat.
13. **Site-ul cursului (GitHub Pages, 11.12.2026, la cererea titularului):** lecțiile și soluțiile se publică și ca site, la `https://ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect/`, cu **MkDocs + tema Material**, la fel ca în celelalte cursuri IEEIA (pilotul: `eStudent-DataBase-curs`, decizia 17). Fișierele: `mkdocs.yml`, `scripts/site_hooks.py` (același în toate cursurile), `scripts/site.css`, `scripts/site-requirements.txt` (versiunea fixată) și `.github/workflows/site.yml`. Lecțiile **nu se scriu altfel pentru site**: la construire, casetele GitHub devin casete MkDocs (cu numele din Word), `<details>` devine casetă pliabilă, legăturile spre fișierele din afara `docs/` duc la GitHub (`main`), iar sub titlul fiecărei lecții `NN-*.md` apar butoanele etapei (zip-ul tag-ului, release-ul cu Word-ul, fișierele tag-ului, `compare` cu etapa anterioară, soluțiile). Site-ul arată starea de pe `main` și se reconstruiește la fiecare push pe `main` cu `mkdocs build --strict`: o legătură sau o ancoră greșită oprește publicarea. Python e necesar doar acolo (sau local, opțional); studenții nu instalează nimic. Tag-urile publicate nu se schimbă.

## Corecturi față de îndrumarul original

- Introducere, Figura 1: diagrama a fost înlocuită (decizia 11).
- Lucrarea 1.3: în loc de „containerul proiectului HealthMonitor DB”, baza pornește din acest repository (decizia 2).
- Lucrarea 1: îndrumarul rulează `npx tsc --noEmit` fără `tsconfig.json`. Lecția adaugă `simulator/tsconfig.json`, iar scripturile npm sunt `verifica` și `test`. Versiunile sunt fixate: `typescript@7`, `@types/node@24`.
- Lucrarea 2: testele unitare ale simulatorului (Vitest 4, ceas simulat) sunt o adăugire față de îndrumar, cerută de regula comună „teste la fiecare etapă”.
- Lucrarea 3: generatorul NestJS 12 adaugă `@nestjs/observe` (telemetrie către un serviciu extern, legată în `app.module.ts`/`main.ts`), `@nestjs/mau` (scriptul `deploy`) și instrucțiuni pentru asistenți AI (`AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`).
  - Le scoatem, iar lecția explică de ce.
  - `.gitignore` exclude fișierele asistenților. Testul `03_api` verifică lipsa telemetriei.
  - Exemplul „Hello World” (`app.controller/service`) este șters.
  - Proiectul `api/` rămâne la TypeScript 6, fixat de generatorul NestJS.
- Lucrarea 4: fișierul de configurare Prisma se numește `prisma7.config.ts`, cum îl creează `prisma init` 7.10. `prisma init` adaugă și el instrucțiuni pentru asistenți (`.windsurf/`, `skills-lock.json`), excluse din Git.
  - Funcția `toJSON` pentru `BigInt` stă în `src/common/bigint-json.ts`, importat de `main.ts` și de teste. În îndrumar este doar în `main.ts`, iar testele nu o aveau.
  - `pretest`/`prebuild` rulează `prisma generate`, pentru că `src/generated/` nu este în Git.
- Lucrarea 5: în îndrumar, metodele serviciului primesc deja utilizatorul curent (`u: UtilizatorCurent`, din Lucrarea 8). În etapa 5 nu există autentificare, deci semnăturile sunt fără `u`, iar restricțiile de acces apar în Lucrarea 8.
  - Până la Lucrarea 6, API-ul se conectează ca `postgres`. Utilizatorul `hm_app` nu are drept de `DELETE` pe `pacienti`, deși îndrumarul șterge pacienți prin API. Scriptul `sql/08_drepturi_api.sql` (Lucrarea 6) va da acest drept, iar `tests/ruleaza.mjs` trece pe `hm_app` când scriptul există.
  - Ștergerea unui pacient șterge în cascadă măsurătorile, alarmele și consultațiile lui (`ON DELETE CASCADE`), iar dispozitivele rămân nealocate (`SET NULL`). Îndrumarul nu menționează asta; lecția o semnalează.
  - Pluginul `@nestjs/swagger` (în `nest-cli.json`) descrie DTO-urile în documentație fără decoratori `@ApiProperty`. Îndrumarul nu îl pomenește, dar fără el schemele din Swagger sunt goale.
  - `printWidth: 110` în `.prettierrc`, ca liniile de cod să nu fie rupte la 80 de caractere în lecții.
  - `*.tsbuildinfo` (compilare incrementală) este scos din Git.
- Lucrarea 6: `sql/08_drepturi_api.sql` șterge întâi procedura veche (fără `p_id`). Altfel ar rămâne două proceduri cu același nume, iar un apel cu 4 argumente ar fi ambiguu.
  - Scriptul revocă de la `hm_app` și `INSERT` pe `alarme`. În îndrumar, `hm_app` „nu are acest drept”, dar `06_roles.sql` i-l dădea. Alarmele se creează în continuare, pentru că triggerul rulează în procedura `SECURITY DEFINER`.
  - Scriptul dă `DELETE ON pacienti` lui `hm_app` (vezi Lucrarea 5).
  - `MasuratoriService` nu anunță încă măsurătoarea în timp real (`this.live`, Lucrarea 12), iar ruta nu are `@Public()` (autentificarea apare în Lucrarea 8).
  - Un moment de măsurare din viitor încalcă `ck_mas_timp` și primea 500. Serviciul îl transformă în 400, cu mesaj clar.
  - Testele e2e ale ingestiei (în îndrumar, în Lucrarea 7) și testele `HttpSender` (cu `fetch` simulat) sunt adăugate aici.
- Lucrarea 7: rutele rapoartelor sunt `pacienti/:id/ultimele-valori`, `/serie`, `/statistici`, ca în lucrările 9–10 ale îndrumarului. Lecția 6 („Lucrează singur”) le spunea `/ultimele`; lecția 7 corectează.
  - Statisticile zilnice nu citesc view-ul `v_statistici_zilnice`. View-ul grupează cu `date_trunc('day', …)` în fusul orar al sesiunii, iar sesiunea Prisma este în UTC (Lucrarea 4). Ziua s-ar fi terminat la 02:00/03:00, ora României. Interogarea grupează explicit pe ziua din `Europe/Bucharest`.
  - Lista de pași a seriei (`PASI`) nu este dată în îndrumar: `1 minute`, `5 minutes`, `15 minutes`, `1 hour`, cu cel mult 168 de ore (7 zile). Interfața din Lucrarea 10 folosește 5 minute / 6 ore, 15 minute / 24 de ore și o oră / 7 zile.
  - Rapoartele verifică existența pacientului prin `PacientiService.unul` (404). În Lucrarea 8, aceeași metodă verifică și dreptul medicului.
- Lucrarea 8: `sql/07_utilizatori.sql` adaugă `CREATE EXTENSION IF NOT EXISTS pgcrypto` (funcțiile `crypt` și `gen_salt`), pe care îndrumarul nu o menționează.
  - `JwtModule.registerAsync` citește `JWT_SECRET` la pornire, nu la încărcarea modulului. Varianta `register` din îndrumar depinde de ordinea importurilor.
  - `POST /api/auth/login` răspunde cu 200 (`@HttpCode(200)`), nu cu 201. `GET /api/auth/profil` (din tabelul resurselor, Anexa F a îndrumarului) întoarce utilizatorul din token.
  - Modulul `alarme` (`GET /api/alarme`, `PATCH /api/alarme/:id/confirma`) intră în codul etapei, nu doar în soluție: interfața din Lucrarea 11 are nevoie de el.
  - Confirmarea folosește `updateMany` cu condiția `confirmata_la: null`. O alarmă deja confirmată dă 409, nu o a doua confirmare.
  - Testele e2e se autentifică în `beforeAll`, cu conturile de test (`login`, `http(token)`).
- Lucrarea 9: proiectul `web/` este creat cu `npm create vite@9 web -- --template react-ts --no-interactive`. Din șablon au fost scoase `App.css`, `src/assets/`, `public/icons.svg` și `README.md`.
  - Pachetele se instalează în lecția în care apar, nu toate în Lucrarea 9: `react-router` (9), `@tanstack/react-query` (10), `recharts` (11), `socket.io-client` (12).
  - React Router 8 (ultima versiune); îndrumarul nu fixează versiunea.
  - Testele interfeței sunt o adăugire față de îndrumar: Vitest + jsdom + Testing Library, cu `fetch` simulat.
  - `AuthProvider` verifică la pornire token-ul salvat (`GET /api/auth/profil`). Așa, un token expirat duce imediat la `/login`, iar verificarea cerută de temă se poate face încă din Lucrarea 9.
  - `index.css` nu este dat în îndrumar; este scris de la zero, cu variabile de culoare.
  - README primește secțiunea „Pornirea aplicației” (serverul, simulatorul, interfața, conturile de test). Lipsea de la Lucrarea 3. Pentru etapele 03–08, pașii pentru server sunt în secțiunile „Testează” ale lecțiilor (`copy .env.example .env`, `npm install`, `npx prisma generate`, `npm run start:dev`).
- Lucrarea 10: `QueryClient` are `retry: false`: o eroare API (403, 404) apare imediat, fără cele 3 reîncercări implicite.
  - `logout` golește cache-ul (`queryClient.clear()`), ca un alt utilizator autentificat în aceeași filă să nu vadă datele celui dinainte.
  - Cheia fișei este `['pacient', id]`, cu `id` număr; îndrumarul folosește `String(id)`. Contează doar ca fișa și formularul să folosească aceeași formă.
  - Tipurile datelor (`Pagina`, `Pacient`, `Detaliu`, `UltimaValoare`, `StatisticaZi` și altele) sunt în `api.ts`, împreună cu `dataNasterii` și `momentRo`. Data nașterii se afișează în UTC: este o zi calendaristică, nu un moment.
  - Fișa afișează datele personale, dispozitivele, ultimele valori (la 15 s) și statisticile pe 3 zile. Consultațiile rămân în soluție, ca în Anexa F a îndrumarului.
  - Formularul: medicul nu poate schimba medicul curant (câmp dezactivat). Pentru medic, crearea dă 403 de la server.
  - Testele interfeței: `test/ajutor.tsx` (server simulat, utilizator autentificat) și `test/pacienti.test.tsx` (7 teste).
- Lucrarea 11: graficul (`web/src/components/GraficParametru.tsx`) este cel din îndrumar, plus un mesaj când intervalul nu are măsurători. Starea intervalului se numește `perioada`, ca să nu acopere funcția globală `setInterval`.
  - Pagina de alarme afișează eroarea confirmării (de exemplu 409) și numărul alarmelor afișate (serverul întoarce cel mult 100).
  - Eticheta de stare (`.badge`) nu se mai rupe pe două rânduri (`white-space: nowrap`).
  - Testele: `web/test/grafice-alarme.test.tsx` (5 teste). Recharts are nevoie de `ResizeObserver`, pe care jsdom nu îl are; testul îl înlocuiește cu o clasă goală.
  - `vite build` avertizează că pachetul JavaScript depășește 500 kB (742 kB, 218 kB comprimat), din cauza Recharts. Avertismentul este explicat în lecție, fără împărțirea codului.
- Lucrarea 12: pachetele serverului sunt `@nestjs/websockets@12` și `@nestjs/platform-socket.io@12`. Instalarea lor a adus și `@nestjs/core`/`@nestjs/common` la 12.6.3 (în `package-lock.json`).
  - `socket.io-client` (în `web/` și, pentru teste, în `api/`) depinde de `ws ~8.21`, cu o vulnerabilitate cunoscută. `overrides: { ws: '^8.23.2' }` în ambele `package.json` (explicat în lecție).
  - `trimiteMasurare` primește tipul `Masurare` din `MasuratoriService`, nu un obiect parțial ca în îndrumar.
  - Testele e2e pornesc serverul pe un port liber (`app.listen(0)`) și se conectează cu `socket.io-client`. Ele verifică trei lucruri: respingerea unui token invalid, filtrarea pe camere (doi medici, administratorul) și evenimentul `alarma`. Total: 34 de teste e2e.
  - Testul interfeței (`web/test/monitor.test.tsx`) înlocuiește `socket.io-client` cu un socket simulat (`vi.mock`).
  - Pagina de monitorizare este cea din îndrumar. Bannerul de alarmă și măsurarea întârzierii sunt în soluție.
- Lucrarea 13: `docker-compose.yml` păstrează portul bazei pentru dezvoltare (serverul pornit cu `npm run start:dev` are nevoie de el), dar numai pe `127.0.0.1`. Din rețea, singurul port accesibil rămâne cel al interfeței. Îndrumarul scoate portul bazei de date.
  - `container_name: hm-db`, montarea `./data` și healthcheck-ul cu `-h 127.0.0.1` rămân din etapa 0.
  - Imaginea simulatorului rulează `node --import tsx`, cu `STOPSIGNAL SIGINT`, ca `docker compose stop` să-l oprească la fel ca Ctrl+C. Îndrumarul nu dă Dockerfile-ul simulatorului.
  - `.dockerignore` în `api/`, `web/`, `simulator/`; `.env.example` la rădăcină, pentru variabilele lui Docker Compose.
  - Imaginea serverului rămâne mare (1,14 GB): `@prisma/client` aduce CLI-ul `prisma` ca dependență peer, iar `--omit=peer` nu îl scoate. Varianta simplă din îndrumar este păstrată, iar dimensiunile reale sunt explicate în lecție.
  - Verificarea s-a făcut pe o bază nouă, într-un proiect separat (`-p hm-livrare`): pornirea completă, profilul `demo`, WebSocket prin nginx, schimbarea `JWT_SECRET`, a doua pornire fără reinițializare.
- Lucrarea 14: proba de predare s-a făcut pe o clonă proaspătă a lui `etapa-13`, de pe GitHub, urmând doar README-ul. A găsit două conflicte cu alte containere de pe calculator: numele `hm-db` (folosit și de proiectul HealthMonitor DB) și portul 5432. Numele containerului rămâne `hm-db`, pentru că lecțiile 0–13 folosesc `docker exec hm-db`. README-ul explică în schimb cele trei cazuri (nume, portul bazei, portul interfeței).
  - Autentificarea dezvăluia prin timpul de răspuns ce conturi există: 7–8 ms pentru un email inexistent, față de aproximativ 90 ms cu bcrypt. Corectura este în etapa 14: comparația cu un hash fals (`HASH_FALS`, cost 10) când contul nu există. Testul unitar `api/src/auth/auth.service.spec.ts` (primul test unitar al serverului) pică fără corectură. Îndrumarul are aceeași greșeală.
  - Corecturi notate în lecția 14 (tag-urile publicate nu se modifică): `.env.example` de la rădăcină exista din etapa 0 și doar a fost completat în etapa 13 (lecția 13 spune „Apare”); secțiunea „Pornirea aplicației” din README a apărut în etapa 9, fără mențiune în lecția 9.
  - Pentru prezentare, o valoare anormală se trimite cu `Invoke-RestMethod`, nu cu `curl.exe`: ghilimelele din JSON se transmit diferit în Windows PowerShell 5.1 și PowerShell 7.
- Lecția 0 (actualizare pe `main`, 11.12.2026, la cererea titularului): secțiunea nouă **0.9 „Cum lucrezi cu etapele și cum îți salvezi munca”** – Git pentru începători, după modelul din `eStudent-Aplicatie-curs`: îndrumarul fără Git (Releases, `compare`, site), commit/tag/ramură/HEAD, starea *detached HEAD* și `git switch -c lucrul-meu etapa-05`, salvarea pe trei niveluri (repository propriu: `git remote set-url origin`, `push --all`, `push --tags`; corecturile prin remote-ul `curs`; fork-ul din prima variantă a fost scos tot pe 11.12.2026), compararea cu soluția (`git diff etapa-06`, plus Anexa B pentru temă), GitHub Desktop și VS Code. Secțiunile următoare s-au renumerotat (0.10–0.12), cu trimiterile din README și lecția 14. Ieșirile provin din rulări reale, într-o copie temporară a repo-ului. Tag-urile publicate nu se schimbă: `etapa-00`…`etapa-14` au lecția fără această secțiune.
