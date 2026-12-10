# Aplicația web HealthMonitor – reguli specifice proiectului

Citește întâi `../CLAUDE.md` (regulile comune) și `PLAN.md` (etapele și deciziile).

## Proiectul
- Repo: `ieeia-cursuri/HealthMonitor-Aplicatie-proiect` (public). Folder local: `D:\ieeia-cursuri\HealthMonitor-Aplicatie-proiect`.
- Conținutul vine din îndrumarul `model/HealthMonitor-Aplicatie-proiect.docx`: Introducere + 14 lucrări + anexele A (structura codului de referință), B (grilă), C (erori), D (corespondențe C#), E (răspunsuri), F (soluții, cu extensia E1).
- Etapa `etapa-NN` = Lucrarea N; `etapa-00` = Introducerea + baza de date (Anexa A nouă).
- Proiect independent de HealthMonitor DB: baza de date este în `sql/` + `data/` și se creează prin initdb la prima pornire.

## Tehnologii
Node.js 24, TypeScript 7, NestJS 12, Prisma 7, React 19, Vite 8, TanStack Query 5, Recharts 3, Socket.IO 4, Vitest 4 + Supertest, PostgreSQL 18 în Docker, nginx. Versiunile majore sunt fixate ca în îndrumar (PLAN.md, decizia 9).

## Structura (monorepo, ca în îndrumar)
`sql/`, `data/`, `simulator/`, `api/`, `web/`, `docker-compose.yml`, plus `docs/` (lecțiile `NN-*.md` și `anexa-*.md`), `tests/`, `solutii/`, `scripts/`, `word/`, `model/`.

## Comenzi
- Baza de lucru: `docker compose up -d db` (container `hm-db`; portul din `DB_PORT`, implicit 5432).
- Teste: `node tests/ruleaza.mjs` (Docker pornit). Baza de test: `hm-app-test`, port 127.0.0.1:55432.
- Word: `powershell -ExecutionPolicy Bypass -File scripts/genereaza-word.ps1` → `word/HealthMonitor-Aplicatie-proiect.docx`.
- Release: `gh release create etapa-NN word/HealthMonitor-Aplicatie-proiect.docx --title "Etapa N: <titlu>" --notes-file docs/NN-<subiect>.md`.

## Convenții
- Lecțiile: casete GitHub `[!NOTE]`/`[!WARNING]`/`[!TIP]`/`[!IMPORTANT]` (Observație/Atenție/Temă/Livrabil).
- Concepte: `## N.k Titlu`, apoi `### Teorie`, `### În proiect`, `### Rezultat`. Răspunsurile la întrebări sunt în `<details>`.
- Rezultatele afișate în lecții provin din rulări reale.
- Comentariile din cod sunt în română, fără diacritice în SQL. Identificatorii sunt în engleză acolo unde îndrumarul îi dă în engleză (SensorValue, PumpSensorValues), altfel sunt cei din îndrumar.
- `<!-- include cale -->` într-un fișier `.md` inserează fișierul în Word (filtrul `scripts/word.lua`).
- După fiecare etapă: cuprinsul din README, bifa din PLAN.md și catalogul `../_catalog/profile/README.md`.
