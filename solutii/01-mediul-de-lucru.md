## B.1 Lucrarea 1 – Mediul de lucru

**Eroarea de tip.** După decomentarea liniei, editorul subliniază argumentul, iar compilatorul raportează:

```
> npx tsc --noEmit
src/salut.ts(12,34): error TS2322: Type 'string' is not assignable to type 'number'.
> npx tsx src/salut.ts
HR = 72
HR = 72
```

`tsx` rulează programul fără să verifice tipurile (doar elimină adnotările), deci eroarea trece neobservată la rulare. De aceea verificarea cu `tsc --noEmit` (scriptul `npm run verifica`) se face înainte de fiecare commit.

**Fișierul `.gitignore`** (în rădăcina repository-ului, valabil pentru toate aplicațiile din monorepo):

```
node_modules/
dist/
.env
generated/
*.log
```

`generated/` este codul generat de `prisma generate` (lucrarea 4). Se reface oricând din `schema.prisma`, deci nu se versionează.

**README.md** – secțiunea cerută:

```markdown
## Baza de date

1. Pornire: `docker compose up -d db` (containerul hm-db, PostgreSQL 18).
   La prima pornire, scripturile din sql/ creeaza si populeaza baza.
2. Verificare:
   `docker exec -it hm-db psql -U postgres -d healthmonitor -c "SELECT count(*) FROM masuratori;"`
3. Recreare (baza stricata sau date vechi): `docker compose down -v`, apoi `docker compose up -d db`;
   03_generator.sql produce masuratori pentru ultimele 7 zile.
```
