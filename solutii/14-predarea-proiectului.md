## B.14 Lucrarea 14 – Predarea proiectului

Lucrarea nu are temă separată: lista de verificare din secțiunea 14.4 este chiar criteriul de acceptare. Soluția de mai jos arată cum arată, pe codul de referință, cele două probe cerute: pornirea dintr-o clonă nouă și lista de verificare, cu rezultatele notate.

**Proba pe o clonă nouă, urmând doar README-ul.** Pașii, exact cum i-a urmat evaluatorul:

```powershell
git clone https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect proba
cd proba
git switch --detach etapa-13
docker compose down -v
docker compose --profile demo up -d --build
```

Ce s-a notat la fiecare pas:

| Pas | Ce s-a întâmplat | Ce s-a schimbat în README |
|---|---|---|
| `up` | `The container name "/hm-db" is already in use`: containerul proiectului HealthMonitor DB | cazul și rezolvarea (`docker compose down` în celălalt proiect) |
| `up`, din nou | `Bind for 127.0.0.1:5432 failed: port is already allocated` | trimitere la `DB_PORT` în `.env` |
| `.env` cu `DB_PORT=5433`, `WEB_PORT=8081` | pornire în 10 s; `git status` curat (`.env` ignorat) | `WEB_PORT`, pentru portul 8080 ocupat |
| http://localhost:8081 | login, pacienți, fișă, grafice, alarme, monitorizare live | – |

Pe un calculator de laborator fără alte proiecte, primul `up` ar fi reușit. Proba trebuie făcută totuși pe calculatorul pe care se predă, sau pe unul cât mai apropiat de el.

**Extensia la predare.** Pentru extensia E1 (soluțiile lucrărilor 5, 8, 10, 11), proba pe clonă verifică în plus:

- `sql/09_extensie_praguri.sql` este în folderul `sql/`, deci rulează la crearea bazei. Altfel, serverul pornește, dar orice cerere la `/api/pacienti/:id/praguri` răspunde cu eroarea 500 de la Prisma (tabela lipsește).
- Drepturile lui `hm_app` pe `praguri_pacient` sunt în același script. Fără ele, eroarea este `permission denied for table praguri_pacient`.
- Pe baza de dezvoltare, deja creată, scriptul nu rulează singur: `docker compose down -v`, apoi `up`. Datele de test se pierd și se recreează din `sql/`.

**Lista de verificare completată** (codul de referință, clona `etapa-13`, cu corectura de la autentificare din etapa 14):

```
[x] README: varianta (profilul cardiac), pornirea (Node.js și Docker), conturile de test
[x] API protejat: GET /api/pacienti fara token -> 401
[x] API validat: POST /api/pacienti {"nume":""} -> 400, 7 mesaje
[x] Swagger: 15 operatii; bearer peste tot, mai putin login si POST /api/masuratori (x-device-key)
[x] teste: node tests/ruleaza.mjs -> toate trec
[x] medicul: GET /api/pacienti/3 ca andrei -> 403
[x] hm_app: pg_stat_activity -> 4 conexiuni hm_app (serverul)
[x] secrete: git ls-files -> doar .env.example si api/.env.example
[x] istoric: un commit si un tag pentru fiecare lucrare
[x] autentificare: acelasi timp pentru email inexistent si parola gresita (~90 ms)
```

**Planul prezentării (12 minute).**

| Minut | Ce se arată |
|---|---|
| 0–2 | `docker compose --profile demo up -d --build` pe o bază nouă; `docker compose ps` |
| 2–4 | administratorul: lista pacienților, crearea unui pacient, validarea în formular |
| 4–6 | medicul: doar pacienții lui; în Swagger, `GET /api/pacienti/3` → 403 |
| 6–8 | monitorizare live; o valoare anormală (`Invoke-RestMethod`, secțiunea 14.6) → alarma în jurnal → confirmarea pe pagina Alarme |
| 8–12 | extensia: tabela, ruta din API, pagina din interfață |

Întrebările de la predare se pregătesc pe codul propriu. Exemplu, la „De ce serverul nu are port publicat?”: arătați `docker-compose.yml` (serviciul `api`, fără `ports`) și `docker compose ps` (`3000/tcp`), nu doar răspunsul din lecție.
