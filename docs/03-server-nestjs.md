# Lucrarea 3 – Primul server NestJS

## 3.1 Obiectivul etapei

Creezi serverul aplicației, în folderul `api/`, cu **NestJS**. Înveți cum comunică un client cu un server pe web (HTTP, metode, coduri de stare, JSON). Înveți și din ce este făcută o aplicație NestJS: module, controllere, servicii, injecția dependențelor. La final, serverul are primele rute GET, cu date ținute în memorie, și primele teste end-to-end.

## 3.2 Ce trebuie să știi dinainte

- [Lucrarea 1](01-mediul-de-lucru.md): Node.js, npm, `npx`, TypeScript.
- [Lucrarea 2](02-simulatorul-poo.md): clase, constructori, `private readonly`, module ES (importuri cu `.js`), Vitest.

## 3.3 HTTP și REST

### Teorie

Browserul (sau simulatorul) comunică cu serverul prin **cereri HTTP**. O cerere are o **metodă** și o **adresă**, iar răspunsul are un **cod de stare** și, de obicei, un corp în format **JSON**. Un API **REST** organizează adresele în jurul resurselor (pacienți, alarme), iar metoda HTTP spune ce facem cu resursa:

| Cerere | Semnificație | Răspuns tipic |
|----|----|----|
| `GET /api/pacienti` | lista pacienților | 200 OK + listă JSON |
| `GET /api/pacienti/3` | pacientul 3 | 200 OK sau 404 Not Found |
| `POST /api/pacienti` | creează un pacient (datele în corpul cererii) | 201 Created sau 400 Bad Request |
| `PATCH /api/pacienti/3` | modifică o parte din datele pacientului 3 | 200 OK |
| `DELETE /api/pacienti/3` | șterge pacientul 3 | 204 No Content |

Alte coduri importante:

- **401**: nu sunteți autentificat;
- **403**: sunteți autentificat, dar nu aveți dreptul;
- **409**: conflict, de exemplu un CNP duplicat;
- **500**: eroare internă a serverului. Este întotdeauna un defect de corectat.

### În proiect

Serverul HealthMonitor va expune resursele aplicației sub prefixul `/api`. Lista completă, la care ajungem până în Lucrarea 12, este în soluția temei ([`solutii/03-server-nestjs.md`](../solutii/03-server-nestjs.md)).

### Rezultat

Codul de stare al fiecărei cereri se vede în browser, în tab-ul *Network* (F12), coloana *Status*.

## 3.4 Crearea proiectului

### Teorie

**NestJS** este un *framework* (cadru de lucru) pentru servere Node.js. Codul este organizat după reguli fixe, iar NestJS face legăturile între părți. Proiectul se creează cu generatorul `@nestjs/cli`, care scrie structura de fișiere, configurările și primul test.

### În proiect

Din rădăcina repository-ului:

```powershell
npx @nestjs/cli@12 new api --package-manager npm --skip-git --strict
cd api
npm run start:dev       # porneste serverul si il reporneste la fiecare modificare
```

În browser, `http://localhost:3000` afișează „Hello World!”. Proiectul generat conține:

- `src/main.ts` – punctul de pornire: creează aplicația și pornește serverul HTTP;
- `src/app.module.ts` – modulul rădăcină, care adună celelalte module;
- `src/app.controller.ts` – un **controller**: primește cererile HTTP pe anumite adrese;
- `src/app.service.ts` – un **serviciu** (*provider*): conține logica, apelată de controller;
- `test/` – testele end-to-end (Vitest), `vitest.config.ts` și `vitest.config.e2e.ts`;
- `.prettierrc` și `.oxlintrc.json` – formatarea automată a codului (`npm run format`) și verificarea stilului (`npm run lint`).

> [!WARNING]
> Generatorul NestJS 12 adaugă, pe lângă aplicație, lucruri care nu fac parte din proiect:
> - **`@nestjs/observe`** este un serviciu extern de monitorizare. Este legat în `app.module.ts` și `main.ts` și ar trimite date despre aplicație unui server din afara laboratorului.
> - **`@nestjs/mau`** este un pachet pentru publicarea aplicației, cu scriptul `deploy`.
> - Fișierele `AGENTS.md`, `CLAUDE.md` și folderele `.agents/`, `.claude/` sunt instrucțiuni pentru asistenții AI de programare.
>
> Le scoatem:
>
> ```powershell
> npm uninstall @nestjs/observe @nestjs/mau
> npm pkg delete scripts.deploy
> Remove-Item AGENTS.md, CLAUDE.md, README.md
> Remove-Item -Recurse .agents, .claude
> ```
>
> Apoi scoatem din `src/app.module.ts` importul și blocul `ObserveModule.forRoot(...)`, iar din `src/main.ts` opțiunea `instrument: ObserveInstrument`. `.gitignore` din rădăcină exclude oricum `.agents/`, `.claude/` și `AGENTS.md`.

### Rezultat

`src/main.ts`, după curățare:

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
```

## 3.5 Modul, controller, serviciu

### Teorie

O aplicație NestJS este împărțită în **module**, câte unul pentru fiecare zonă a aplicației (pacienți, măsurători, alarme). Un modul grupează:

- un **controller**: stratul HTTP, cu adresele, parametrii și codurile de răspuns;
- unul sau mai multe **servicii**: logica și accesul la date.

Elementele noi din cod sunt **decoratorii**, scriși cu `@`. Ei adaugă informații unei clase sau unei metode, pe care NestJS le citește la pornire:

- `@Controller('pacienti')` spune că acest controller răspunde la adresele `/pacienti…`;
- `@Get(':id')` leagă metoda de cererile `GET /pacienti/3`;
- `@Param('id', ParseIntPipe)` extrage parametrul din adresă și îl convertește în număr (pentru `/pacienti/abc` răspunde automat cu 400);
- `@Injectable()` marchează o clasă pe care NestJS o poate crea și injecta.

### În proiect

Generăm modulul pentru pacienți:

```powershell
npx nest generate module pacienti
npx nest generate controller pacienti --no-spec
npx nest generate service pacienti --no-spec
```

```
CREATE src/pacienti/pacienti.module.ts (89 bytes)
UPDATE src/app.module.ts (333 bytes)
CREATE src/pacienti/pacienti.controller.ts (109 bytes)
UPDATE src/pacienti/pacienti.module.ts (189 bytes)
CREATE src/pacienti/pacienti.service.ts (96 bytes)
UPDATE src/pacienti/pacienti.module.ts (278 bytes)
```

Generatorul înregistrează singur controllerul și serviciul în `PacientiModule`, iar modulul în `AppModule`. Deocamdată serviciul ține pacienții într-un vector în memorie: `api/src/pacienti/pacienti.service.ts`.

```typescript
// src/pacienti/pacienti.service.ts (varianta lucrarii 3)
import { Injectable, NotFoundException } from '@nestjs/common';

export interface Pacient {
  id: number;
  nume: string;
  prenume: string;
}

@Injectable()
export class PacientiService {
  private readonly pacienti: Pacient[] = [
    { id: 1, nume: 'Matei', prenume: 'Ion' },
    { id: 2, nume: 'Rusu', prenume: 'Elena' },
  ];

  lista(): Pacient[] {
    return this.pacienti;
  }

  unul(id: number): Pacient {
    const p = this.pacienti.find((x) => x.id === id);
    if (!p) throw new NotFoundException(`Pacientul ${id} nu exista`);
    return p;
  }
}
```

`api/src/pacienti/pacienti.controller.ts`:

```typescript
// src/pacienti/pacienti.controller.ts (varianta lucrarii 3)
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { PacientiService } from './pacienti.service.js';

@Controller('pacienti')
export class PacientiController {
  constructor(private readonly pacienti: PacientiService) {}

  @Get()
  lista() {
    return this.pacienti.lista();
  }

  @Get(':id')
  unul(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.unul(id);
  }
}
```

`NotFoundException` este o excepție a NestJS. Aruncată oriunde în timpul unei cereri, devine automat un răspuns 404 cu mesajul dat. Metodele controllerului întorc obiecte obișnuite, iar NestJS le transformă în JSON.

Exemplul „Hello World” nu mai este necesar: ștergem `app.controller.ts`, `app.service.ts` și `app.controller.spec.ts`, iar `AppModule` rămâne cu modulele aplicației:

```typescript
import { Module } from '@nestjs/common';
import { PacientiModule } from './pacienti/pacienti.module.js';
import { ParametriModule } from './parametri/parametri.module.js';

// Modulul radacina: aduna modulele aplicatiei.
@Module({
  imports: [PacientiModule, ParametriModule],
})
export class AppModule {}
```

`ParametriModule` este modulul din temă (secțiunea „Temă și livrabil”), construit la fel.

### Rezultat

La pornire, NestJS afișează rutele găsite:

```
[RoutesResolver] PacientiController {/api/pacienti}:
[RouterExplorer] Mapped {/api/pacienti, GET} route
[RouterExplorer] Mapped {/api/pacienti/:id, GET} route
[RoutesResolver] ParametriController {/api/parametri}:
[RouterExplorer] Mapped {/api/parametri, GET} route
[RouterExplorer] Mapped {/api/parametri/:cod, GET} route
[NestApplication] Nest application successfully started
```

## 3.6 Injecția dependențelor

### Teorie

Controllerul nu creează singur serviciul (`new PacientiService()`), ci îl **primește în constructor**. NestJS creează **o singură instanță** a serviciului și o „injectează” oriunde este cerută. Acest mecanism se numește **injecția dependențelor** (*dependency injection*). Avantajele:

- serviciile pot fi înlocuite ușor, de exemplu cu variante false în teste;
- serviciile pot fi partajate între controllere.

### În proiect

`constructor(private readonly pacienti: PacientiService) {}` este tot ce trebuie. NestJS citește tipul parametrului (`PacientiService`), caută în modul un *provider* cu acest tip și îl transmite. În Lucrarea 4, același serviciu va primi la rândul lui, prin injecție, accesul la baza de date.

### Rezultat

Dacă scoți `PacientiService` din `providers` în `pacienti.module.ts`, aplicația refuză să pornească și spune ce dependență nu poate rezolva (`Nest can't resolve dependencies of the PacientiController`).

## 3.7 Prefixul /api

### Teorie

Serverul și interfața web vor fi servite, în final, de la aceeași adresă (Lucrarea 13). Un prefix comun pentru toate rutele API-ului le deosebește de paginile interfeței.

### În proiect

În `src/main.ts`:

```typescript
  // toate rutele API-ului incep cu /api (le deosebim de paginile interfetei web)
  app.setGlobalPrefix('api');
```

### Rezultat

```
GET /api/pacienti
[{"id":1,"nume":"Matei","prenume":"Ion"},{"id":2,"nume":"Rusu","prenume":"Elena"}]
  -> 200
GET /api/pacienti/1
{"id":1,"nume":"Matei","prenume":"Ion"}
  -> 200
GET /api/pacienti/99
{"message":"Pacientul 99 nu exista","error":"Not Found","statusCode":404}
  -> 404
GET /api/pacienti/abc
{"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}
  -> 400
```

> [!NOTE]
> Eroarea `EADDRINUSE: address already in use :::3000` la pornire înseamnă că portul 3000 este folosit de alt program, de obicei un alt server pornit și uitat. Opriți-l sau porniți serverul pe alt port: `$env:PORT=3001; npm run start:dev`.

## 3.8 Testele end-to-end

### Teorie

Un test **end-to-end** (e2e) pornește aplicația completă și îi trimite cereri HTTP reale, exact ca un client. **Supertest** trimite cererile direct către aplicație, fără să deschidă un port. Generatorul NestJS a pregătit deja Vitest, Supertest și fișierul `test/app.e2e-spec.ts`.

### În proiect

`api/test/app.e2e-spec.ts` creează aplicația cu aceeași configurare ca `main.ts` (prefixul `/api`) și verifică cele patru adrese din temă:

```typescript
  beforeAll(async () => {
    const modul = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modul.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  it('GET /api/pacienti/99 raspunde cu 404', () => {
    return request(app.getHttpServer()).get('/api/pacienti/99').expect(404);
  });

  it('GET /api/pacienti/abc raspunde cu 400 (ParseIntPipe)', async () => {
    const r = await request(app.getHttpServer()).get('/api/pacienti/abc').expect(400);
    expect(r.body.message).toContain('numeric string is expected');
  });
```

Scriptul `test` din `api/package.json` verifică tipurile, rulează testele unitare (`*.spec.ts`), apoi pe cele e2e:

```json
    "test": "tsc --noEmit && vitest run --passWithNoTests && vitest run --config ./vitest.config.e2e.ts",
```

### Rezultat

```
 RUN  v4.1.12 D:/ieeia-cursuri/HealthMonitor-Aplicatie-proiect/api

 Test Files  1 passed (1)
      Tests  5 passed (5)
```

## Testează

```powershell
cd api
npm run start:dev       # http://localhost:3000/api/pacienti
npm test                # in alt terminal: tipurile + testele e2e
cd ..
node tests/ruleaza.mjs  # toate testele proiectului
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Construiți modulul `pacienti` de mai sus și testați cele patru adrese în browser. Notați codul de stare primit în fiecare caz (tab-ul *Network* din F12).
> - Adăugați un modul `parametri` care întoarce lista parametrilor variantei voastre (cod, denumire, unitate), ținută tot în memorie.
> - Desenați în `docs/` lista resurselor REST pe care le va avea aplicația voastră, inclusiv cele ale extensiei.

> [!IMPORTANT]
> Folderul `api` cu modulele `pacienti` și `parametri` funcționale.

Soluția temei: [`solutii/03-server-nestjs.md`](../solutii/03-server-nestjs.md). Modulul `parametri` al profilului cardiac este și în codul etapei (`api/src/parametri/`).

## Lucrează singur

Pornind de la `etapa-03`, conectează serverul la baza de date cu Prisma (Lucrarea 4): `GET /api/pacienti` trebuie să întoarcă cei 10 pacienți din bază. Compari cu `git diff etapa-03 etapa-04 -- api/src`.

## Întrebări de verificare

1. Ce diferență este între un controller și un serviciu?

<details>
<summary>Răspuns</summary>

**Controllerul** este stratul HTTP. Stabilește adresele și metodele (`@Get(':id')`), extrage parametrii din cerere, apelează serviciul și întoarce răspunsul. Nu conține logică de business. **Serviciul** conține logica aplicației și accesul la date: interogări, reguli (medicul vede doar pacienții lui), calcule. Separarea permite ca aceeași logică să fie folosită din mai multe controllere (sau din gateway-ul WebSocket, sau dintr-un job programat). Permite și ca serviciul să fie testat fără cereri HTTP.

</details>

2. Ce face `ParseIntPipe`? Ce cod de stare primiți pentru `/api/pacienti/abc`?

<details>
<summary>Răspuns</summary>

`ParseIntPipe` convertește parametrul din adresă (care este întotdeauna text) în număr întreg, înainte de apelul metodei. Dacă textul nu este un număr, cererea este oprită cu **400 Bad Request**:

```
GET /api/pacienti/abc
400 {"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}
```

Fără pipe, metoda ar primi textul „abc”, iar interogarea ar eșua mai târziu, cu o eroare 500 neclară.

</details>

3. Când răspundeți cu 401 și când cu 403?

<details>
<summary>Răspuns</summary>

**401 Unauthorized** când serverul **nu știe cine** face cererea: lipsește token-ul sau token-ul este invalid ori expirat. Clientul trebuie să se autentifice (din nou). **403 Forbidden** când serverul știe cine este utilizatorul, dar acesta **nu are dreptul** la operația cerută, de exemplu un medic care încearcă să șteargă un pacient sau să vadă pacientul altui medic. O nouă autentificare nu ajută.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-02 etapa-03 --stat
```

Apare folderul `api/`: proiectul NestJS generat și curățat, modulele `pacienti` și `parametri`, testul `test/app.e2e-spec.ts`. `.gitignore` exclude instrucțiunile pentru asistenții AI, iar testele au în plus `tests/structura/03_api.test.mjs`.
