# Lucrarea 5 – CRUD, validare și documentarea API-ului

## 5.1 Obiectivul etapei

Completezi API-ul pacienților cu toate operațiile: creare, citire, modificare, ștergere (**CRUD**). Datele primite de la client sunt validate automat, prin DTO-uri, înainte să ajungă la baza de date. Lista primește paginare și căutare. Erorile bazei de date devin răspunsuri HTTP cu sens, iar API-ul primește o documentație interactivă, generată automat (Swagger).

## 5.2 Ce trebuie să știi dinainte

- [Lucrarea 3](03-server-nestjs.md): metodele și codurile de stare HTTP, controllere, servicii, pipe-ul `ParseIntPipe`.
- [Lucrarea 4](04-prisma.md): `PrismaService`, interogările `findMany`/`findUnique`, relațiile.
- [Anexa A](anexa-a-baza-de-date.md): constrângerile tabelei `pacienti` (CNP unic, sexul `M`/`F`, cheia străină către `medici`).

## 5.3 Operațiile CRUD

### Teorie

**CRUD** (*Create, Read, Update, Delete*) sunt cele patru operații de bază asupra datelor. Într-un API REST, fiecare operație are metoda HTTP și codul de răspuns ei:

| Operația | Cerere | Răspuns reușit |
|---|---|---|
| Create | `POST /api/pacienti` + datele în corp | `201 Created` + resursa creată |
| Read | `GET /api/pacienti`, `GET /api/pacienti/:id` | `200 OK` |
| Update | `PATCH /api/pacienti/:id` + câmpurile modificate | `200 OK` + resursa modificată |
| Delete | `DELETE /api/pacienti/:id` | `204 No Content`, fără corp |

`PATCH` modifică **parțial** o resursă: clientul trimite doar câmpurile care se schimbă. `PUT` o **înlocuiește** complet. În NestJS, `POST` răspunde implicit cu 201, iar celelalte metode cu 200; decoratorul `@HttpCode` schimbă codul implicit.

### În proiect

`api/src/pacienti/pacienti.controller.ts`:

```typescript
// Stratul HTTP al pacientilor: adrese, parametri, coduri de raspuns.
@ApiTags('pacienti')
@Controller('pacienti')
export class PacientiController {
  constructor(private readonly pacienti: PacientiService) {}

  @Get()
  lista(@Query() q: ListaPacientiQuery) {
    return this.pacienti.lista(q);
  }

  @Get(':id')
  unul(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.unul(id);
  }

  @Post() // 201 Created (implicit pentru POST)
  creeaza(@Body() dto: CreatePacientDto) {
    return this.pacienti.creeaza(dto);
  }

  @Patch(':id')
  modifica(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePacientDto) {
    return this.pacienti.modifica(id, dto);
  }

  @Delete(':id')
  @HttpCode(204) // No Content: stergerea nu intoarce nimic
  sterge(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.sterge(id);
  }
}
```

`@Body()` extrage corpul cererii (JSON-ul trimis de client), iar `@Query()` extrage parametrii din *query string* (partea adresei de după `?`). Metodele noi ale serviciului (`api/src/pacienti/pacienti.service.ts`):

```typescript
creeaza(dto: CreatePacientDto) {
  return this.prisma.pacienti.create({
    data: { ...dto, data_nasterii: new Date(dto.data_nasterii) },
  });
}

async modifica(id: number, dto: UpdatePacientDto) {
  await this.unul(id); // 404 daca nu exista
  return this.prisma.pacienti.update({
    where: { id },
    data: {
      ...dto,
      ...(dto.data_nasterii && {
        data_nasterii: new Date(dto.data_nasterii),
      }),
    },
  });
}

async sterge(id: number) {
  await this.prisma.pacienti.delete({ where: { id } }); // P2025 -> 404 (filtrul de exceptii)
}
```

Data nașterii vine ca text (`"1990-01-01"`), iar Prisma cere un obiect `Date`, de aceea este convertită. La modificare, conversia se face doar dacă data a fost trimisă.

### Rezultat

Cererile se pot trimite direct din pagina Swagger (secțiunea 5.7), cu butonul *Try it out*. `id`-ul pacientului creat diferă de la o bază la alta:

```
POST /api/pacienti {"cnp":"1900101123456","nume":"Test","prenume":"Ion","data_nasterii":"1990-01-01","sex":"M","medic_id":1}
201 {"id":19,"cnp":"1900101123456","nume":"Test","prenume":"Ion","data_nasterii":"1990-01-01T00:00:00.000Z",
     "sex":"M","telefon":null,"adresa":null,"medic_id":1,"creat_la":"2026-12-10T15:02:46.994Z"}

PATCH /api/pacienti/19 {"telefon":"0700111222"}
200 {"id":19,"cnp":"1900101123456","nume":"Test",...,"telefon":"0700111222",...}

DELETE /api/pacienti/19
204
```

> [!WARNING]
> Ștergerea unui pacient nu este o operație mică. Cheile străine din baza de date au `ON DELETE CASCADE`, deci odată cu pacientul dispar **toate** măsurătorile, alarmele și consultațiile lui. Dispozitivele rămân în bază, nealocate (`ON DELETE SET NULL`). Cererea `DELETE /api/pacienti/1` răspunde simplu cu 204, fără nicio confirmare. În Lucrarea 8, ștergerea va fi permisă doar administratorului.

## 5.4 DTO și validare

### Teorie

Un **DTO** (*Data Transfer Object*) este o clasă care descrie forma datelor primite de la client. Pachetul **class-validator** adaugă câmpurilor *decoratori* de validare (`@IsInt()`, `@Length(1, 50)`, `@Matches(...)`). Pachetul **class-transformer** transformă JSON-ul primit într-un obiect al clasei, ca decoratorii să poată fi verificați. Un *pipe* global (`ValidationPipe`) face verificarea automat, **înainte** ca cererea să ajungă la controller. Dacă datele sunt greșite, controllerul nu mai este apelat, iar clientul primește 400 cu lista tuturor problemelor.

### În proiect

```powershell
cd api
npm install class-validator class-transformer @nestjs/swagger
```

Pachetul `@nestjs/swagger` este folosit în secțiunea 5.7; din el vine și `PartialType`. DTO-urile pacientului (`api/src/pacienti/dto/pacient.dto.ts`):

```typescript
// Datele primite la crearea unui pacient. Regulile de validare dubleaza
// constrangerile din baza de date: eroarea ajunge la utilizator mai devreme si mai clar.
export class CreatePacientDto {
  @Matches(/^[1-8][0-9]{12}$/, {
    message: 'CNP-ul trebuie sa aiba 13 cifre si sa inceapa cu 1-8',
  })
  cnp: string;

  @IsString()
  @Length(1, 50)
  nume: string;

  @IsString()
  @Length(1, 50)
  prenume: string;

  @IsDateString({}, { message: 'data_nasterii trebuie sa fie in formatul AAAA-LL-ZZ' })
  data_nasterii: string;

  @IsIn(['M', 'F'])
  sex: string;

  @IsOptional()
  @IsString()
  @Length(0, 15)
  telefon?: string;

  @IsOptional()
  @IsString()
  @Length(0, 200)
  adresa?: string;

  @IsInt()
  medic_id: number;
}

// La modificare toate campurile sunt optionale.
export class UpdatePacientDto extends PartialType(CreatePacientDto) {}
```

`PartialType` creează o clasă nouă, cu aceleași câmpuri și reguli, dar toate opționale. Regulile dublează constrângerile din baza de date (CNP, sex). Nu este o redundanță inutilă: baza de date rămâne ultima barieră, dar validarea din API dă mesaje clare, pentru toate câmpurile deodată, fără niciun acces la bază. Validarea se activează global, în `api/src/main.ts`:

```typescript
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
```

- `whitelist`: câmpurile fără reguli sunt eliminate din cerere;
- `forbidNonWhitelisted`: un câmp necunoscut (de exemplu `rol`) produce eroare 400;
- `transform`: parametrii din adresă și din *query string* (care sunt mereu text) sunt convertiți la tipurile din DTO.

### Rezultat

Pentru date greșite, răspunsul conține toate problemele deodată:

```
POST /api/pacienti {"cnp":"123","nume":"","prenume":"Ion","data_nasterii":"1990-01-01","sex":"Z","medic_id":"1","rol":"x"}
400 {"message":["property rol should not exist",
                "CNP-ul trebuie sa aiba 13 cifre si sa inceapa cu 1-8",
                "nume must be longer than or equal to 1 characters",
                "sex must be one of the following values: M, F",
                "medic_id must be an integer number"],
     "error":"Bad Request","statusCode":400}
```

Mesajele fără text propriu sunt cele implicite ale class-validator, în engleză. Fiecare decorator acceptă un `message` propriu, ca la CNP.

## 5.5 Paginare și căutare

### Teorie

O listă care poate crește (pacienți, măsurători) nu se trimite niciodată întreagă. Clientul cere o **pagină** (`pagina=2`, câte `pe_pagina=10` rânduri), iar serverul răspunde cu rândurile paginii și cu **numărul total** de rezultate, ca interfața să poată afișa „pagina 2 din 5”. Căutarea restrânge lista înainte de paginare. În SQL, paginarea se face cu `LIMIT` și `OFFSET`, iar căutarea fără deosebire între litere mari și mici, cu `ILIKE`.

### În proiect

Parametrii listei au și ei un DTO. Din *query string* vin doar texte, de aceea `@Type(() => Number)` (din class-transformer) îi convertește în numere înainte de validare (`api/src/pacienti/dto/pacient.dto.ts`):

```typescript
// Parametrii din query string ai listei: /api/pacienti?cautare=pop&pagina=2&pe_pagina=10
export class ListaPacientiQuery {
  @IsOptional()
  @IsString()
  cautare?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pe_pagina: number = 20;
}
```

Serviciul întoarce pagina curentă și numărul total, calculate în aceeași tranzacție (`api/src/pacienti/pacienti.service.ts`):

```typescript
// o pagina din lista, cu cautare dupa nume, prenume sau inceputul CNP-ului
async lista(q: ListaPacientiQuery) {
  const where: Prisma.pacientiWhereInput = {
    ...(q.cautare && {
      OR: [
        { nume: { contains: q.cautare, mode: 'insensitive' } },
        { prenume: { contains: q.cautare, mode: 'insensitive' } },
        { cnp: { startsWith: q.cautare } },
      ],
    }),
  };
  // doua interogari in aceeasi tranzactie: pagina curenta si numarul total
  const [date, total] = await this.prisma.$transaction([
    this.prisma.pacienti.findMany({
      where,
      orderBy: [{ nume: 'asc' }, { prenume: 'asc' }],
      skip: (q.pagina - 1) * q.pe_pagina,
      take: q.pe_pagina,
      include: { medici: { select: { nume: true, prenume: true } } },
    }),
    this.prisma.pacienti.count({ where }),
  ]);
  return { date, total, pagina: q.pagina, pe_pagina: q.pe_pagina };
}
```

`skip` și `take` sunt echivalentele lui `OFFSET` și `LIMIT`, iar `mode: 'insensitive'` corespunde lui `ILIKE`. Fără `cautare`, `where` este gol și lista conține toți pacienții.

### Rezultat

```
GET /api/pacienti?cautare=ru&pagina=1&pe_pagina=2
200 {"date":[{"id":7,"cnp":"1990101226707","nume":"Dumitru","prenume":"Mihai",...,"medici":{"nume":"Georgescu","prenume":"Radu"}},
             {"id":2,"cnp":"2621105226702","nume":"Rusu","prenume":"Elena",...,"medici":{"nume":"Popescu","prenume":"Andrei"}}],
     "total":2,"pagina":1,"pe_pagina":2}

GET /api/pacienti?pagina=0
400 {"message":["pagina must not be less than 1"],"error":"Bad Request","statusCode":400}
```

„Dumitru” apare pentru că textul `ru` este căutat oriunde în nume, nu doar la început.

## 5.6 Erorile bazei de date

### Teorie

Unele erori pot fi descoperite doar de baza de date: un CNP care există deja (constrângerea `UNIQUE`), un medic inexistent (cheia străină). Prisma le transmite ca excepții cu un cod: **P2002** (valoare unică duplicată), **P2003** (cheie străină încălcată), **P2025** (înregistrarea nu există). Netratate, ele ajung la client ca „500 Internal server error”, deși vina este a datelor trimise. Un **filtru de excepții** (*exception filter*) prinde un anumit tip de excepție și construiește el răspunsul HTTP.

### În proiect

`api/src/common/prisma-exception.filter.ts`:

```typescript
import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

// Transforma erorile Prisma in raspunsuri HTTP cu sens, in loc de "500 Internal server error".
// Codurile Prisma: https://www.prisma.io/docs/orm/reference/error-reference
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const raspuns = host.switchToHttp().getResponse<Response>();
    const [status, mesaj] =
      e.code === 'P2002'
        ? [HttpStatus.CONFLICT, 'Exista deja o inregistrare cu aceasta valoare unica']
        : e.code === 'P2003'
          ? [HttpStatus.BAD_REQUEST, 'Referinta catre o inregistrare inexistenta sau folosita in alta parte']
          : e.code === 'P2025'
            ? [HttpStatus.NOT_FOUND, 'Inregistrarea nu exista']
            : [HttpStatus.INTERNAL_SERVER_ERROR, 'Eroare la accesul bazei de date'];
    raspuns.status(status).json({ statusCode: status, message: mesaj, cod: e.code });
  }
}
```

Filtrul se înregistrează global, în `main.ts`: `app.useGlobalFilters(new PrismaExceptionFilter());`. Testele e2e configurează aplicația la fel ca `main.ts` (prefixul, `ValidationPipe`, filtrul), altfel ar testa altceva decât rulează serverul.

### Rezultat

```
POST /api/pacienti  (acelasi CNP a doua oara)
409 {"statusCode":409,"message":"Exista deja o inregistrare cu aceasta valoare unica","cod":"P2002"}

POST /api/pacienti  {... "medic_id":999}
400 {"statusCode":400,"message":"Referinta catre o inregistrare inexistenta sau folosita in alta parte","cod":"P2003"}

DELETE /api/pacienti/19  (a doua oara)
404 {"statusCode":404,"message":"Inregistrarea nu exista","cod":"P2025"}
```

## 5.7 Documentația Swagger

### Teorie

**OpenAPI** este un format standard pentru descrierea unui API: adresele, metodele, parametrii, forma datelor trimise și primite. **Swagger UI** este o pagină web care afișează această descriere și permite trimiterea de cereri de test direct din browser. Pachetul `@nestjs/swagger` generează descrierea automat, din controllere și DTO-uri.

### În proiect

În `api/src/main.ts`:

```typescript
const config = new DocumentBuilder()
  .setTitle('HealthMonitor API')
  .setDescription('API-ul aplicatiei de monitorizare a pacientilor')
  .setVersion('1.0')
  .addBearerAuth()
  .build();
SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config));
```

`addBearerAuth()` pregătește butonul *Authorize*, folosit din Lucrarea 8. `@ApiTags('pacienti')` pe controller grupează rutele în pagină. Ca documentația să descrie și câmpurile DTO-urilor, compilatorul NestJS primește pluginul Swagger (`api/nest-cli.json`):

```json
"compilerOptions": {
  "deleteOutDir": true,
  "plugins": [{ "name": "@nestjs/swagger", "options": { "introspectComments": true } }]
}
```

Pluginul citește tipurile câmpurilor la compilare. Fără el, fiecare câmp ar trebui marcat și cu `@ApiProperty()`, iar schemele din pagină ar fi goale.

### Rezultat

`npm run start:dev`, apoi `http://localhost:3000/api/docs`:

![Documentația Swagger a API-ului (/api/docs)](img/swagger.png)

*Figura 2: Documentația Swagger a API-ului (/api/docs)*

Descrierea în format JSON este la `http://localhost:3000/api/docs-json`. Din ea se pot genera automat clienți pentru alte limbaje.

## Testează

```powershell
cd api
npm run start:dev           # http://localhost:3000/api/docs
npm test                    # tipurile + testele e2e, pe baza de date din .env
cd ..
node tests/ruleaza.mjs      # toate testele, pe baza de test separata
```

Testele e2e noi ale etapei verifică:

- căutarea și paginarea;
- validarea unui pacient nou, cu toate erorile deodată;
- ciclul complet: creare (201), CNP duplicat (409), modificare (200), ștergere (204), a doua ștergere (404);
- medicul inexistent (400, P2003).

Testul de structură `tests/structura/05_crud.test.mjs` verifică pachetele, opțiunile `ValidationPipe`, filtrul și adresa documentației.

```
 Test Files  1 passed (1)
      Tests  11 passed (11)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Implementați `POST`, `PATCH`, `DELETE` pentru pacienți, cu DTO-uri validate. Răspunsurile trebuie să aibă codurile corecte (201, 200, 204).
> - Implementați paginarea și căutarea.
> - Adăugați filtrul de excepții și verificați răspunsul pentru un CNP duplicat (409) și pentru ștergerea unui medic care are pacienți (ce cod primiți?).
> - Implementați CRUD-ul pentru o resursă a extensiei voastre.

> [!IMPORTANT]
> API-ul complet pentru pacienți și pentru resursa extensiei, documentat în Swagger.

Soluția temei, cu extensia E1 (praguri personalizate): [`solutii/05-crud-validare-swagger.md`](../solutii/05-crud-validare-swagger.md).

## Lucrează singur

Pornind de la `etapa-05`, scrie un endpoint `POST /api/masuratori` care primește seria dispozitivului, codul parametrului și valoarea, și le înregistrează prin procedura `sp_inregistreaza_masurare` (Anexa A). Validează datele cu un DTO. Compari cu `git diff etapa-05 etapa-06 -- api/src`.

## Întrebări de verificare

1. De ce validăm datele în API, dacă baza de date are deja constrângeri?

<details>
<summary>Răspuns</summary>

Cele două validări au roluri diferite și se completează. Validarea din API dă **mesaje clare**, pentru **toate câmpurile deodată** („CNP-ul trebuie să aibă 13 cifre”, „sex trebuie să fie M sau F”), fără niciun acces la baza de date. Baza de date se oprește la prima constrângere încălcată, cu un mesaj tehnic. API-ul poate verifica și reguli care nu țin de baza de date (formatul unei date, câmpuri care nu au voie să existe). Constrângerile bazei rămân **ultima barieră**, valabilă pentru orice alt program sau script care scrie în bază.

</details>

2. Ce face opțiunea `whitelist`? Ce atac previne?

<details>
<summary>Răspuns</summary>

`whitelist: true` elimină din corpul cererii toate câmpurile care nu au reguli de validare în DTO. Împreună cu `forbidNonWhitelisted: true`, cererea care conține astfel de câmpuri este respinsă cu 400. Opțiunea previne atacul numit **mass assignment**: un client trimite câmpuri pe care nu ar trebui să le poată seta (de exemplu `"rol": "ADMIN"` sau `"creat_la"`), sperând că serverul copiază tot obiectul primit în baza de date. Serviciul nostru face exact asta (`data: { ...dto }`), deci fără `whitelist` ar fi vulnerabil.

</details>

3. Ce diferență este între `PUT` și `PATCH`?

<details>
<summary>Răspuns</summary>

`PUT` **înlocuiește** complet resursa: clientul trimite toate câmpurile, iar cele lipsă sunt considerate golite. `PATCH` **modifică parțial**: clientul trimite doar câmpurile care se schimbă, iar restul rămân neschimbate. Aplicația folosește `PATCH` pentru pacienți (`UpdatePacientDto` are toate câmpurile opționale), deci schimbarea telefonului nu cere retrimiterea CNP-ului și a celorlalte date.

</details>

4. Din temă: ce cod primiți la ștergerea unui medic care are pacienți?

<details>
<summary>Răspuns</summary>

Baza de date refuză ștergerea: cheia străină `fk_pacienti_medic` are acțiunea implicită (`NO ACTION`), care interzice ștergerea unui rând încă folosit. Prisma aruncă eroarea cu codul **P2003**. Fără filtrul de excepții, clientul ar primi 500; cu filtrul, primește **400 Bad Request**, cu mesajul despre referința încălcată. Aplicația nu are o rută de ștergere a medicilor, de aceea verificarea se face în psql:

```
DELETE FROM medici WHERE id = 1;
ERROR:  update or delete on table "medici" violates foreign key constraint "fk_pacienti_medic" on table "pacienti"
```

Comparați cu ștergerea unui pacient (secțiunea 5.3): acolo cheile străine au `ON DELETE CASCADE`, deci baza nu refuză, ci șterge și datele legate.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-04 etapa-05 --stat
```

- Apar `api/src/pacienti/dto/pacient.dto.ts` și `api/src/common/prisma-exception.filter.ts`.
- `PacientiService` și `PacientiController` au operațiile CRUD, paginarea și căutarea.
- `main.ts` activează validarea, filtrul și documentația Swagger; `nest-cli.json` are pluginul Swagger.
- `package.json` are dependențele `class-validator`, `class-transformer`, `@nestjs/swagger`.
- Testele e2e cresc de la 7 la 11; apare testul de structură `05_crud`.
- `.prettierrc` permite linii de 110 caractere, iar `*.tsbuildinfo` (fișier de compilare) iese din Git.
- `tests/ruleaza.mjs` conectează serverul ca `postgres` până la Lucrarea 6, când apar drepturile utilizatorului `hm_app`.
