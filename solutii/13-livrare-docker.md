## B.13 Lucrarea 13 – Livrarea cu Docker

Fișierele Docker sunt cele din lecție: `api/Dockerfile`, `web/Dockerfile`, `web/nginx.conf`, `simulator/Dockerfile` și `docker-compose.yml`.

**Secretele într-un fișier `.env`.** Copiați `.env.example` în `.env`, lângă `docker-compose.yml`. Fișierul este exclus din Git, iar Docker Compose îl citește automat:

```
# .env (langa docker-compose.yml)
JWT_SECRET=4f9c1e...un-sir-lung-si-aleator...
DEVICE_KEY=cheie-dispozitive-laborator
DB_PASSWORD=o-parola-buna
```

```powershell
docker compose up -d                          # serverul este recreat cu noile variabile
docker compose exec api printenv JWT_SECRET
```

Observații:

- Simulatorul primește aceeași `DEVICE_KEY` (în `docker-compose.yml` o citește din aceeași variabilă).
- `DB_PASSWORD` este parola utilizatorului `postgres`. Ea se aplică doar la crearea bazei, pe un volum gol.
- Parola lui `hm_app` este cea din `sql/06_roles.sql` și din `DATABASE_URL`.

**Ce se întâmplă cu utilizatorii autentificați când se schimbă `JWT_SECRET`.** Toate token-urile emise anterior devin invalide: au fost semnate cu vechiul secret. Verificat pe aplicația pornită în Docker:

```
GET /api/pacienti cu token-ul obtinut inainte   → 200
docker compose up -d api                        (cu alt JWT_SECRET)
docker compose exec api printenv JWT_SECRET     → valoarea noua
GET /api/pacienti cu acelasi token              → 401 {"message":"Token invalid sau expirat", ...}
```

În interfață, funcția `api()` (Lucrarea 9) tratează acest caz: la un 401, șterge token-ul și trimite utilizatorul la pagina de autentificare. Practic, toți utilizatorii sunt delogați. Schimbarea secretului este, de altfel, modul de a invalida toate sesiunile, de exemplu după o suspiciune că secretul a fost compromis.

> [!NOTE]
> Imediat după recrearea serverului, nginx poate răspunde câteva secunde cu **502 Bad Gateway**: containerul `api` pornește, dar NestJS nu ascultă încă pe portul 3000. Cererile următoare reușesc.

**API-ul nu este accesibil direct**, ci doar prin nginx și din rețeaua internă:

```powershell
docker compose ps                                                     # api: "3000/tcp", fara port pe calculator
curl.exe -s -o NUL -w "%{http_code}" http://localhost:8080/api/docs   # 200, prin nginx
docker compose exec web wget -qO- http://api:3000/api/medici          # reteaua interna: raspunde serverul (401, fara token)
```

Dacă pe calculator rulează și serverul de dezvoltare (`npm run start:dev`), `http://localhost:3000` răspunde: acela este serverul pornit din `api/`, nu containerul. Oprit acesta, `curl http://localhost:3000/api/docs` eșuează, pentru că portul containerului nu este publicat.

**Proba pe un calculator „curat”.** Pe o bază nouă (volum gol), `docker compose --profile demo up -d --build` pornește tot sistemul. Pornirea a durat aproximativ 13 secunde, cu imaginile deja construite. Rezultatele:

- baza a fost creată din `sql/` (14 133 de măsurători, 3 utilizatori);
- autentificarea funcționează prin nginx;
- rutele SPA (`/pacienti/3`) primesc `index.html`;
- monitorizarea live primește valorile simulatorului prin WebSocket.

La a doua pornire, datele au rămas, iar scripturile nu au mai rulat.
