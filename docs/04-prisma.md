# Lucrarea 4 – Accesul la baza de date cu Prisma

## 4.1 Obiectivul etapei

Conectezi serverul la baza de date PostgreSQL prin **Prisma**. Generezi modelele TypeScript direct din tabelele existente și injectezi clientul Prisma în servicii. Înlocuiești datele din memorie cu date reale: lista și fișa pacientului (cu medic, dispozitive și consultații), medicii și parametrii. Înveți două capcane ale tipurilor de date (`BigInt`, `Decimal`) și una a fusului orar.

## 4.2 Ce trebuie să știi dinainte

- [Lucrarea 3](03-server-nestjs.md): module, controllere, servicii, injecția dependențelor, testele e2e.
- [Anexa A](anexa-a-baza-de-date.md): tabelele bazei și legăturile dintre ele.
- Baza de date pornită: `docker compose up -d db`.

## 4.3 Instalare și configurare

### Teorie

Un **ORM** (*Object-Relational Mapper*) leagă tabelele bazei de date de obiectele din program. În loc să scrii text SQL și să copiezi rândurile rezultate în obiecte, apelezi metode tipizate: `prisma.pacienti.findMany()`. Editorul știe ce coloane are fiecare tabel. **Prisma** este ORM-ul folosit în proiect. Din versiunea 7, Prisma se conectează la PostgreSQL printr-un **adaptor** care folosește driverul `pg`.

Fișierul **`.env`** păstrează configurările care diferă de la un calculator la altul și secretele (adresa bazei cu parola, cheile). El nu se pune niciodată în Git. În Git se pune un model fără secrete reale, `.env.example`.

### În proiect

```powershell
cd api
npm install @prisma/client@7 @prisma/adapter-pg@7 pg dotenv
npm install -D prisma@7 @types/pg
npx prisma init
```

`prisma init` creează folderul `prisma/` cu fișierul `schema.prisma`, fișierul de configurare `prisma7.config.ts` și fișierul `.env`. În `.env` se scrie adresa bazei de date (cu portul din `DB_PORT`, dacă l-ați schimbat):

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/healthmonitor"
JWT_SECRET="schimba-acest-secret-in-productie"
DEVICE_KEY="cheie-dispozitive-dev"
```

`JWT_SECRET` și `DEVICE_KEY` vor fi folosite în lucrările 6 și 8. Generatorul clientului se configurează astfel încât codul generat să fie în `src/`, ca modul ES compatibil cu NestJS (`api/prisma/schema.prisma`):

```
generator client {
  provider            = "prisma-client"
  output              = "../src/generated/prisma"
  importFileExtension = "js"
}

datasource db {
  provider = "postgresql"
}
```

`prisma7.config.ts` citește adresa din `.env`, prin `import 'dotenv/config'`.

> [!WARNING]
> Ca și generatorul NestJS, `prisma init` instalează instrucțiuni pentru asistenții AI (`.agents/`, `.claude/`, `.windsurf/`, `skills-lock.json`). Ele nu fac parte din proiect, iar `.gitignore` din rădăcină le exclude. `prisma init` propune și o bază de date Prisma în cloud (`npx create-db`). Noi nu o folosim: avem baza noastră, în Docker.

### Rezultat

`git status` nu arată fișierul `api/.env`: este exclus de `.gitignore`. Colegii primesc `api/.env.example`, pe care îl copiază în `.env`.

## 4.4 Modelele generate din baza de date

### Teorie

Prisma poate lucra în două direcții. Poate crea tabelele din modele (*migrații*) sau poate citi tabelele existente și scrie modelele (*introspecție*). La noi, baza există deja și are reguli pe care Prisma nu le poate exprima (triggere, proceduri, constrângeri `CHECK`). De aceea baza de date rămâne **sursa adevărului**: structura se modifică prin scripturi SQL, apoi se rulează din nou introspecția.

### În proiect

```powershell
npx prisma db pull      # citeste tabelele, cheile si relatiile din baza de date
npx prisma generate     # genereaza clientul TypeScript in src/generated/prisma
```

Modelul generat pentru `pacienti`:

```
model pacienti {
  id            Int           @id(map: "pk_pacienti") @default(autoincrement())
  cnp           String        @unique(map: "uk_pacienti_cnp") @db.Char(13)
  nume          String        @db.VarChar(50)
  prenume       String        @db.VarChar(50)
  data_nasterii DateTime      @db.Date
  sex           String        @db.Char(1)
  telefon       String?       @db.VarChar(15)
  adresa        String?       @db.VarChar(200)
  medic_id      Int
  creat_la      DateTime      @default(now()) @db.Timestamptz(6)
  consultatii   consultatii[]
  dispozitive   dispozitive[]
  masuratori    masuratori[]
  medici        medici        @relation(fields: [medic_id], references: [id], onDelete: NoAction, onUpdate: NoAction, map: "fk_pacienti_medic")
}
```

Pentru fiecare coloană, Prisma alege tipul TypeScript corespunzător (`?` = poate lipsi). Cheile străine devin **câmpuri de relație**: `pacient.medici` este medicul curant, iar `pacient.dispozitive` este lista dispozitivelor.

### Rezultat

```
✔ Introspected 9 models and wrote them into prisma\schema.prisma in 144ms

*** WARNING ***

These constraints are not supported by Prisma Client, because Prisma currently does not fully support check constraints.
  - Model: "alarme", constraint: "ck_alarme_confirm"
  ...
✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 119ms
```

Avertismentul este normal. Constrângerile `CHECK` rămân în baza de date și o protejează, chiar dacă Prisma nu le cunoaște. Folderul `src/generated/` nu se pune în Git: se reface oricând cu `npx prisma generate`. Scripturile `pretest` și `prebuild` din `package.json` îl refac automat înainte de teste și de compilare.

## 4.5 PrismaService

### Teorie

Conexiunea la baza de date trebuie deschisă o singură dată, la pornirea serverului, și folosită de toate serviciile. În NestJS, asta înseamnă un **serviciu injectabil**, înregistrat într-un modul **global**. Interfețele `OnModuleInit` și `OnModuleDestroy` sunt *hook-uri* (metode apelate automat): NestJS le apelează la pornirea și la oprirea aplicației.

### În proiect

`api/src/prisma/prisma.service.ts`:

```typescript
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// Un singur client Prisma pentru toata aplicatia, injectat in servicii.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        // Prisma transmite si citeste momentele de timp in UTC; sesiunea bazei de date
        // trebuie sa lucreze tot in UTC, altfel orele se decaleaza cu fusul orar al serverului.
        options: '-c timezone=UTC',
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

`api/src/prisma/prisma.module.ts`:

```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// @Global: PrismaService poate fi injectat in orice modul, fara import explicit.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

`PrismaModule` se adaugă în `imports` din `AppModule`, iar `main.ts` începe cu `import 'dotenv/config';`, ca `DATABASE_URL` să fie citit din `.env`.

> [!WARNING]
> Opțiunea `-c timezone=UTC` este esențială. Prisma trimite și citește momentele de timp în UTC, dar serverul nostru PostgreSQL are fusul orar `Europe/Bucharest`. Fără această opțiune, toate orele din aplicație apar decalate cu 2–3 ore. Eroarea nu produce niciun mesaj, doar date greșite, deci este greu de observat.

### Rezultat

Aceeași consultație, văzută în psql (fusul orar al serverului) și în răspunsul API-ului (UTC, litera `Z`):

```
psql:  2027-09-01 10:00:00+03
API:   "data_consultatie": "2027-09-01T07:00:00.000Z"
```

Cele două forme reprezintă același moment. Testul e2e care verifică ora a fost rulat și fără opțiune. A eșuat cu o eroare de 3 ore, fără niciun alt mesaj:

```
Expected: "2027-09-01T07:00:00.000Z"
Received: "2027-09-01T10:00:00.000Z"
```

## 4.6 Interogări cu relații

### Teorie

În SQL, datele legate se aduc cu `JOIN`. În Prisma, echivalentul este opțiunea **`include`**: Prisma aduce, într-o singură cerere, și înregistrările legate, pe oricâte niveluri. Rezultatul este un obiect cu obiecte imbricate, exact forma potrivită pentru JSON.

### În proiect

Serviciul de pacienți primește acum `PrismaService` prin injecție și citește datele din bază (`api/src/pacienti/pacienti.service.ts`):

```typescript
@Injectable()
export class PacientiService {
  constructor(private readonly prisma: PrismaService) {}

  lista() {
    return this.prisma.pacienti.findMany({ orderBy: { id: 'asc' } });
  }

  // fisa pacientului: medicul, dispozitivele (cu parametrii masurati) si consultatiile
  async unul(id: number) {
    const p = await this.prisma.pacienti.findUnique({
      where: { id },
      include: {
        medici: true,
        dispozitive: { include: { dispozitiv_parametri: { include: { parametri: true } } } },
        consultatii: { orderBy: { data_consultatie: 'desc' } },
      },
    });
    if (!p) throw new NotFoundException(`Pacientul ${id} nu exista`);
    return p;
  }
}
```

Metodele sunt acum asincrone: interogarea durează, iar `await` așteaptă rezultatul fără să blocheze serverul. Controllerul nu se schimbă: NestJS așteaptă singur rezultatul promis (*Promise*) și trimite JSON-ul.

Medicii și parametrii sunt simple citiri de **nomenclatoare** (liste de referință). Pentru ele, un controller fără serviciu propriu folosește direct `PrismaService` (`api/src/nomenclatoare/nomenclatoare.controller.ts`). Modulul `parametri` din Lucrarea 3, cu date în memorie, dispare.

### Rezultat

`GET /api/pacienti/1`, prescurtat:

```json
{
  "id": 1,
  "nume": "Matei",
  "prenume": "Ion",
  "data_nasterii": "1950-03-12T00:00:00.000Z",
  "medic_id": 1,
  "medici": { "nume": "Popescu", "prenume": "Andrei" },
  "dispozitive": [
    { "serie": "HM-CARD-0001", "parametri": ["HR", "BP_SYS", "BP_DIA", "SPO2"] }
  ],
  "consultatii": [
    { "data_consultatie": "2027-09-01T07:00:00.000Z", "diagnostic": "Hipertensiune arteriala grad II" }
  ]
}
```

În răspunsul real, fiecare dispozitiv are lista `dispozitiv_parametri`, cu obiectul `parametri` complet pentru fiecare parametru măsurat.

## 4.7 Tipuri de date: BigInt și Decimal

### Teorie

Două tipuri PostgreSQL nu au corespondent direct în JSON:

- `bigint` (cheia tabelului `masuratori`) devine în TypeScript `BigInt`, pe care `JSON.stringify` nu îl poate serializa;
- `numeric` (valorile măsurate, pragurile) devine `Decimal`, un tip exact. În JSON apare ca **șir de caractere** („36.1”), nu ca număr.

### În proiect

Pentru `BigInt`, o funcție `toJSON` adăugată tipului îl transformă în număr. Ea stă în `api/src/common/bigint-json.ts`, importat la începutul lui `main.ts` și al testelor:

```typescript
// JSON nu stie sa serializeze BigInt (coloanele bigint din PostgreSQL, de exemplu
// masuratori.id). Adaugam tipului BigInt o metoda toJSON, care il transforma in numar.
// Fisierul se importa o singura data, la pornire (main.ts si testele).
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function (this: bigint) {
  return Number(this);
};
```

Pentru `Decimal`, rezultatele Prisma se convertesc cu `Number(…)`, iar în SQL scris de mână (Lucrarea 7) cu `::float8`. În controllerul nomenclatoarelor:

```typescript
    // Decimal -> number, ca in JSON sa ajunga numere, nu siruri de caractere
    return lista.map((p) => ({
      ...p,
      val_min_fizic: Number(p.val_min_fizic),
      val_max_fizic: Number(p.val_max_fizic),
      prag_min: Number(p.prag_min),
      prag_max: Number(p.prag_max),
    }));
```

### Rezultat

Fără conversii, citite direct cu Prisma:

```
{"cod":"TEMP","prag_min":"36.1","prag_max":"37.5"}
bigint 1n
Do not know how to serialize a BigInt
```

Cu conversii, `GET /api/parametri`:

```
[{"id":3,"cod":"BP_DIA","denumire":"Tensiune arteriala diastolica","unitate":"mmHg","val_min_fizic":30,"val_max_fizic":160,"prag_min":60,"prag_max":90}, ...]
```

## Testează

```powershell
cd api
copy .env.example .env      # o singura data; apoi adaptati portul
npm run start:dev           # http://localhost:3000/api/pacienti/1
npm test                    # tipurile + testele e2e, pe baza de date din .env
cd ..
node tests/ruleaza.mjs      # toate testele, pe baza de test separata
```

Testele e2e ale etapei verifică:

- lista celor 10 pacienți;
- fișa cu relații;
- ora consultației în UTC;
- erorile 404 și 400;
- pragurile numerice ale parametrilor;
- lista medicilor.

```
 Test Files  1 passed (1)
      Tests  7 passed (7)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Conectați API-ul la baza de date a variantei proprii și generați modelele.
> - Înlocuiți datele din memorie cu date reale în `GET /api/pacienti`, `GET /api/pacienti/:id` (cu medic, dispozitive, consultații) și `GET /api/parametri`.
> - Adăugați `GET /api/medici`.
> - Verificați orele afișate pentru o consultație comparându-le cu cele din psql.

> [!IMPORTANT]
> API-ul întoarce date reale din baza de date; `schema.prisma` este în repository, iar `.env` nu este.

Soluția temei: [`solutii/04-prisma.md`](../solutii/04-prisma.md).

## Lucrează singur

Pornind de la `etapa-04`, adaugă `POST /api/pacienti`, cu validarea datelor primite (Lucrarea 5): un CNP cu 12 cifre trebuie refuzat cu 400, nu cu o eroare a bazei de date. Compari cu `git diff etapa-04 etapa-05 -- api/src/pacienti`.

## Întrebări de verificare

1. Ce face `prisma db pull` și când trebuie rulat din nou?

<details>
<summary>Răspuns</summary>

`prisma db pull` citește structura bazei de date existente (tabele, coloane, tipuri, chei primare și străine, constrângeri `UNIQUE`) și scrie modelele corespunzătoare în `schema.prisma` (*introspecție*). Trebuie rulat din nou **după orice modificare a structurii** făcută prin SQL, de exemplu o coloană sau un tabel nou, ca `utilizatori` în Lucrarea 8. După el se rulează `prisma generate`, care regenerează clientul TypeScript. Altfel, codul nu vede modificările, iar compilatorul nu semnalează folosirea unor coloane inexistente.

</details>

2. Ce s-ar întâmpla fără opțiunea `-c timezone=UTC`?

<details>
<summary>Răspuns</summary>

Toate momentele de timp ar fi **decalate** cu diferența de fus orar a serverului PostgreSQL (2 ore iarna, 3 ore vara pentru `Europe/Bucharest`), atât la citire, cât și la scriere. Adaptorul Prisma pentru `pg` presupune că sesiunea bazei de date lucrează în UTC. În testul acestei etape, fără opțiune, consultația de la 10:00 (ora României, adică 07:00 UTC) apărea ca `10:00:00.000Z`. Eroarea nu produce niciun mesaj, doar date greșite, deci este ușor de ratat.

</details>

3. De ce o valoare `numeric` ajunge în JSON ca șir de caractere?

<details>
<summary>Răspuns</summary>

Tipul `numeric` este **exact**, cu orice număr de zecimale, iar tipul `number` din JavaScript este în virgulă mobilă și nu poate reprezenta exact orice valoare. Ca să nu piardă precizie, Prisma întoarce `numeric` ca obiect `Decimal`, care la conversia în JSON devine text (`"36.1"`). Pentru valori măsurate cu 1–2 zecimale, conversia în număr este sigură: `Number(…)` în TypeScript sau `::float8` în SQL.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-03 etapa-04 --stat
```

- În `api/` apar `prisma/schema.prisma`, `prisma7.config.ts`, `.env.example` și modulele `src/prisma/`, `src/nomenclatoare/`, `src/common/bigint-json.ts`.
- `PacientiService` citește din bază, iar modulul `parametri` (date în memorie) dispare.
- `package.json` are dependențele Prisma, `pg`, `dotenv` și scripturile `pretest`/`prebuild`.
- `.gitignore` exclude și instrucțiunile pentru asistenți adăugate de `prisma init`.
