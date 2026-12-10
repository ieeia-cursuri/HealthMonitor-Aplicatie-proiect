# Lucrarea 8 – Autentificare și autorizare

## 8.1 Obiectivul etapei

Până acum, oricine ajungea la server putea citi și modifica datele pacienților. În această etapă adaugi conturi de utilizator, cu parole stocate sigur (hash bcrypt), și autentificarea cu token JWT. Un guard global protejează toate rutele, mai puțin cele marcate explicit ca publice. Autorizarea lucrează pe două niveluri: pe roluri (doar administratorul creează și șterge pacienți) și pe date (medicul vede doar pacienții lui).

## 8.2 Ce trebuie să știi dinainte

- [Lucrarea 5](05-crud-validare-swagger.md): DTO-uri, rutele pacienților, Swagger.
- [Lucrarea 6](06-ingestia-masuratorilor.md): guard-ul cheii dispozitivelor.
- [Lucrarea 7](07-rapoarte-teste.md): rapoartele verifică pacientul prin `PacientiService.unul`.

## 8.3 Tabela de utilizatori

### Teorie

**Autentificarea** răspunde la întrebarea „cine ești?”, iar **autorizarea**, la „ce ai voie să faci?”. Aplicația are două roluri: **ADMIN** (gestionează pacienții, vede tot) și **MEDIC** (vede și confirmă doar datele pacienților lui). Contul unui medic este legat de înregistrarea lui din tabela `medici`.

Parola **nu** se stochează niciodată în clar, ci ca **hash**: rezultatul unei transformări ireversibile. La autentificare, parola primită trece prin aceeași transformare, iar rezultatele se compară. Algoritmul **bcrypt** adaugă parolei o valoare aleatoare (*salt*), deci două parole identice au hash-uri diferite. Calculul este intenționat lent (parametrul *cost*), ca ghicirea parolelor prin încercări să fie foarte costisitoare.

### În proiect

Scriptul nou `sql/07_utilizatori.sql` (inclus în Anexa A):

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS utilizatori;
CREATE TABLE utilizatori (
    id           integer GENERATED ALWAYS AS IDENTITY,
    email        varchar(100) NOT NULL,
    parola_hash  varchar(100) NOT NULL,
    rol          varchar(10)  NOT NULL,
    medic_id     integer,
    activ        boolean      NOT NULL DEFAULT true,
    creat_la     timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_utilizatori        PRIMARY KEY (id),
    CONSTRAINT uk_utilizatori_email  UNIQUE (email),
    CONSTRAINT ck_utilizatori_rol    CHECK (rol IN ('ADMIN', 'MEDIC')),
    CONSTRAINT ck_utilizatori_medic  CHECK ((rol = 'MEDIC') = (medic_id IS NOT NULL)),
    CONSTRAINT fk_utilizatori_medic  FOREIGN KEY (medic_id) REFERENCES medici (id)
);

-- conturi de test: parola fiecaruia este "parola123" (doar pentru laborator)
INSERT INTO utilizatori (email, parola_hash, rol, medic_id) VALUES
    ('admin@clinica.ro',          crypt('parola123', gen_salt('bf', 10)), 'ADMIN', NULL),
    ('andrei.popescu@clinica.ro', crypt('parola123', gen_salt('bf', 10)), 'MEDIC', 1),
    ('maria.ionescu@clinica.ro',  crypt('parola123', gen_salt('bf', 10)), 'MEDIC', 2);

-- serverul doar citeste conturile (verifica parola la autentificare)
GRANT SELECT ON utilizatori TO hm_app;
```

- Extensia **pgcrypto** aduce funcțiile `crypt` și `gen_salt`. `gen_salt('bf', 10)` generează un salt pentru bcrypt (*Blowfish*), cu costul 10.
- `ck_utilizatori_medic` cere ca un MEDIC să aibă `medic_id`, iar un ADMIN să nu aibă.

Pe baza de lucru, scriptul se rulează o dată, apoi se reface modelul Prisma:

```powershell
Get-Content sql/07_utilizatori.sql | docker exec -i hm-db psql -U postgres -d healthmonitor
cd api
npx prisma db pull      # apare modelul utilizatori
npx prisma generate
```

### Rezultat

```
SELECT id, email, rol, medic_id, left(parola_hash, 7) FROM utilizatori;
 1 | admin@clinica.ro          | ADMIN |   | $2a$10$
 2 | andrei.popescu@clinica.ro | MEDIC | 1 | $2a$10$
 3 | maria.ionescu@clinica.ro  | MEDIC | 2 | $2a$10$
```

`$2a$` marchează algoritmul bcrypt, iar `10$`, costul. Cele trei hash-uri sunt diferite, deși parola este aceeași.

## 8.4 Autentificarea cu token JWT

### Teorie

La autentificare, serverul verifică parola și emite un **token JWT** (*JSON Web Token*): un șir format din trei părți separate prin puncte, `antet.conținut.semnătură`. Conținutul are datele utilizatorului (id, rol, medic) și momentele emiterii (`iat`) și expirării (`exp`). Semnătura este calculată cu un secret pe care îl știe doar serverul. Clientul trimite token-ul la fiecare cerere, în antetul `Authorization: Bearer <token>`. Serverul verifică semnătura și află cine face cererea, fără să consulte baza de date.

> [!WARNING]
> Conținutul unui JWT **nu este secret**: oricine îl poate decoda. Semnătura garantează doar că nu a fost modificat. În token nu se pun parole sau date confidențiale.

### În proiect

Două pachete noi:

```powershell
cd api
npm install @nestjs/jwt@12 bcryptjs@3
```

- **@nestjs/jwt** creează și verifică token-urile;
- **bcryptjs** verifică parolele bcrypt, în JavaScript pur (fără compilare de cod nativ, deci se instalează la fel pe toate sistemele).

Serviciul de autentificare (`api/src/auth/auth.service.ts`):

```typescript
async login(email: string, parola: string) {
  const u = await this.prisma.utilizatori.findUnique({ where: { email } });
  // acelasi mesaj pentru email gresit si parola gresita: nu dezvaluim ce conturi exista
  if (!u || !u.activ || !(await bcrypt.compare(parola, u.parola_hash))) {
    throw new UnauthorizedException('Email sau parola incorecta');
  }
  const utilizator: UtilizatorCurent = { id: u.id, email: u.email, rol: u.rol as Rol, medic_id: u.medic_id };
  return { access_token: await this.jwt.signAsync(utilizator), utilizator };
}
```

`bcrypt.compare` citește salt-ul și costul din hash, calculează hash-ul parolei primite și le compară. Hash-urile create de PostgreSQL (`crypt`) și cele verificate de `bcryptjs` sunt compatibile: același algoritm, același format. Controllerul are două rute (`api/src/auth/auth.controller.ts`):

```typescript
@Public()
@Post('login')
@HttpCode(200) // autentificarea nu creeaza o resursa noua
login(@Body() dto: LoginDto) {
  return this.auth.login(dto.email, dto.parola);
}

// datele utilizatorului conectat, citite din token
@ApiBearerAuth()
@Get('profil')
profil(@Utilizator() u: UtilizatorCurent) {
  return u;
}
```

Modulul înregistrează `JwtModule` cu secretul din `.env` și durata de valabilitate a token-ului (`api/src/auth/auth.module.ts`):

```typescript
JwtModule.registerAsync({
  global: true,
  useFactory: () => ({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '8h' } }),
}),
```

`registerAsync` cu `useFactory` citește secretul la pornirea aplicației, după ce `dotenv` a încărcat fișierul `.env`.

### Rezultat

```
POST /api/auth/login {"email":"andrei.popescu@clinica.ro","parola":"parola123"}
200 {"access_token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MiwiZW1haWwiOi...",
     "utilizator":{"id":2,"email":"andrei.popescu@clinica.ro","rol":"MEDIC","medic_id":1}}

POST /api/auth/login {"email":"andrei.popescu@clinica.ro","parola":"gresita"}
401 {"message":"Email sau parola incorecta","error":"Unauthorized","statusCode":401}
```

Partea a doua a token-ului, decodată (base64url):

```
{"id":2,"email":"andrei.popescu@clinica.ro","rol":"MEDIC","medic_id":1,"iat":1796916600,"exp":1796945400}
```

`exp - iat = 28 800` de secunde, adică cele 8 ore din configurare.

## 8.5 Guard-ul global și decoratorii

### Teorie

Un **guard** decide dacă o cerere poate continua (Lucrarea 6). Înregistrat **global**, el se aplică tuturor rutelor, mai puțin celor marcate explicit cu `@Public()`. Este mai sigur așa decât invers: o rută nouă, uitată fără protecție, ar fi publică. Decoratorii proprii atașează **metadate** rutelor (`@Public()`, `@Roluri('ADMIN')`). Guard-ul le citește cu `Reflector`, serviciul NestJS care întoarce metadatele unei metode sau ale unei clase.

### În proiect

Decoratorii (`api/src/auth/auth.decorators.ts`):

```typescript
export type Rol = 'ADMIN' | 'MEDIC';

// Datele utilizatorului autentificat, extrase din token-ul JWT.
export interface UtilizatorCurent {
  id: number;
  email: string;
  rol: Rol;
  medic_id: number | null;
}

// @Public(): ruta nu cere autentificare (ex. login).
export const PUBLIC_KEY = 'public';
export const Public = () => SetMetadata(PUBLIC_KEY, true);

// @Roluri('ADMIN'): ruta este permisa doar anumitor roluri.
export const ROLURI_KEY = 'roluri';
export const Roluri = (...roluri: Rol[]) => SetMetadata(ROLURI_KEY, roluri);

// @Utilizator() u: UtilizatorCurent - injecteaza utilizatorul in metoda controllerului.
export const Utilizator = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UtilizatorCurent =>
    ctx.switchToHttp().getRequest<{ utilizator: UtilizatorCurent }>().utilizator,
);
```

Guard-ul (`api/src/auth/auth.guard.ts`):

```typescript
async canActivate(ctx: ExecutionContext): Promise<boolean> {
  const tinta = [ctx.getHandler(), ctx.getClass()];
  if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, tinta)) return true;

  const cerere = ctx.switchToHttp().getRequest<Request & { utilizator: UtilizatorCurent }>();
  const [tip, token] = (cerere.headers.authorization ?? '').split(' ');
  if (tip !== 'Bearer' || !token) throw new UnauthorizedException('Lipseste token-ul de autentificare');
  try {
    cerere.utilizator = await this.jwt.verifyAsync<UtilizatorCurent>(token);
  } catch {
    throw new UnauthorizedException('Token invalid sau expirat');
  }

  const roluri = this.reflector.getAllAndOverride<Rol[]>(ROLURI_KEY, tinta);
  if (roluri && !roluri.includes(cerere.utilizator.rol)) {
    throw new ForbiddenException('Nu aveti dreptul sa accesati aceasta resursa');
  }
  return true;
}
```

Guard-ul devine global în `AuthModule`, prin furnizorul special `APP_GUARD`: `providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }]`. `AuthModule` se adaugă în `imports` din `app.module.ts`. În controllere, decoratorii se folosesc astfel (`api/src/pacienti/pacienti.controller.ts`):

```typescript
@Get(':id')
unul(@Param('id', ParseIntPipe) id: number, @Utilizator() u: UtilizatorCurent) {
  return this.pacienti.unul(id, u);
}

@Roluri('ADMIN')
@Post() // 201 Created (implicit pentru POST)
creeaza(@Body() dto: CreatePacientDto) {
  return this.pacienti.creeaza(dto);
}
```

Ingestia rămâne publică pentru token-uri: dispozitivele au cheia lor, verificată de `CheieDispozitivGuard`.

```typescript
@Public() // dispozitivele nu au token; au cheia lor, verificata de CheieDispozitivGuard
@UseGuards(CheieDispozitivGuard)
@Post('masuratori')
```

`@ApiBearerAuth()` pe controllere leagă rutele de butonul *Authorize* din Swagger: după autentificare, token-ul se lipește acolo o dată și se trimite la toate cererile de test.

### Rezultat

```
GET /api/pacienti                          (fara token)
401 {"message":"Lipseste token-ul de autentificare","error":"Unauthorized","statusCode":401}

DELETE /api/pacienti/5                     (token medic)
403 {"message":"Nu aveti dreptul sa accesati aceasta resursa","error":"Forbidden","statusCode":403}

GET /api/pacienti/5                        (token cu "rol":"ADMIN" scris de mana in continut)
401 {"message":"Token invalid sau expirat","error":"Unauthorized","statusCode":401}
```

Ultima cerere folosește token-ul medicului, cu partea de conținut înlocuită (rolul schimbat în ADMIN). Semnătura nu mai corespunde conținutului, deci token-ul este respins.

## 8.6 Autorizarea pe date

### Teorie

Rolul nu este suficient: un medic are dreptul să vadă pacienți, dar **doar pe ai lui**. Regula ține de date, deci se aplică pe server, în serviciu, adăugând o condiție la fiecare interogare. Interfața din browser poate ascunde ce nu e relevant, dar nu poate proteja nimic: oricine poate trimite cereri direct către API.

### În proiect

`api/src/pacienti/pacienti.service.ts`:

```typescript
// medicul vede doar pacientii lui; administratorul ii vede pe toti
private filtruAcces(u: UtilizatorCurent): Prisma.pacientiWhereInput {
  return u.rol === 'MEDIC' ? { medic_id: u.medic_id! } : {};
}

async lista(q: ListaPacientiQuery, u: UtilizatorCurent) {
  const where: Prisma.pacientiWhereInput = {
    ...this.filtruAcces(u),
    ...(q.cautare && { OR: [ /* ... ca in lucrarea 5 ... */ ] }),
  };
  ...
}

async unul(id: number, u: UtilizatorCurent) {
  const p = await this.prisma.pacienti.findUnique({ ... });
  if (!p) throw new NotFoundException(`Pacientul ${id} nu exista`);
  if (u.rol === 'MEDIC' && p.medic_id !== u.medic_id) {
    throw new ForbiddenException('Pacientul nu este in grija dumneavoastra');
  }
  return p;
}
```

Rapoartele din Lucrarea 7 apelează deja `this.pacienti.unul(id, u)` înaintea oricărei citiri, deci regula este scrisă **o singură dată**. La fel, `modifica` apelează `unul`, deci medicul modifică doar pacienții lui.

Modulul nou **`alarme`** (`api/src/alarme/alarme.module.ts`) aplică aceeași regulă:

- `GET /api/alarme` citește view-ul `v_alarme_active` (Anexa A), cu condiția `medic_id = u.medic_id` pentru un medic;
- `PATCH /api/alarme/:id/confirma` este permisă doar medicului curant al pacientului:

```typescript
async confirma(id: number, u: UtilizatorCurent) {
  if (u.rol !== 'MEDIC') throw new ForbiddenException('Doar un medic poate confirma alarme');
  const alarma = await this.prisma.alarme.findUnique({
    where: { id },
    include: { masuratori: { include: { pacienti: true } } },
  });
  if (!alarma) throw new NotFoundException(`Alarma ${id} nu exista`);
  if (alarma.masuratori.pacienti.medic_id !== u.medic_id) {
    throw new ForbiddenException('Pacientul nu este in grija dumneavoastra');
  }
  // conditia "confirmata_la IS NULL" in UPDATE: doua confirmari simultane nu reusesc amandoua
  const confirmata_la = new Date();
  const { count } = await this.prisma.alarme.updateMany({
    where: { id, confirmata_la: null },
    data: { confirmata_de: u.medic_id, confirmata_la },
  });
  if (count === 0) throw new ConflictException(`Alarma ${id} a fost deja confirmata`);
  return { id, confirmata_la };
}
```

Utilizatorul `hm_app` are dreptul `UPDATE` doar pe coloanele `confirmata_de` și `confirmata_la` ale alarmelor (Anexa A, `06_roles.sql`). Exact acestea se modifică aici.

### Rezultat

Cu token-ul medicului 1 (Andrei Popescu):

```
GET /api/pacienti
200 total 4: Avram Constantin, Barbu Lucia, Matei Ion, Rusu Elena (toti cu medic_id 1)

GET /api/pacienti/3                        (pacientul doamnei doctor Ionescu)
403 {"message":"Pacientul nu este in grija dumneavoastra","error":"Forbidden","statusCode":403}

GET /api/alarme
200 [{"id":286,"tip":"PESTE_PRAG","generata_la":"2026-12-10T15:29:26.954Z","pacient_id":1,"pacient":"Matei Ion",
      "medic_id":1,"cod":"HR","unitate":"bpm","valoare":131,"prag_min":60,"prag_max":100,...}, ...]

PATCH /api/alarme/286/confirma             (token administrator)
403 {"message":"Doar un medic poate confirma alarme","error":"Forbidden","statusCode":403}
PATCH /api/alarme/286/confirma             (token medic 1)
200 {"id":286,"confirmata_la":"2026-12-10T15:30:08.878Z"}
PATCH /api/alarme/286/confirma             (a doua oara)
409 {"message":"Alarma 286 a fost deja confirmata","error":"Conflict","statusCode":409}
```

## Testează

```powershell
Get-Content sql/07_utilizatori.sql | docker exec -i hm-db psql -U postgres -d healthmonitor   # o singura data
cd api
npx prisma db pull; npx prisma generate
npm run start:dev           # Swagger: POST /api/auth/login, apoi butonul Authorize
npm test
cd ..
node tests/ruleaza.mjs
```

Testele e2e se autentifică în `beforeAll`, cu conturile de test. Funcția `http(token)` trimite fiecare cerere cu antetul `Authorization`:

```typescript
// autentificarea cu un cont de test (sql/07_utilizatori.sql)
const login = async (email: string) => {
  const r = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, parola: 'parola123' })
    .expect(200);
  return r.body.access_token as string;
};
// o cerere cu token-ul dat (implicit, administratorul)
const http = (token = tokenAdmin) =>
  request.agent(app.getHttpServer()).set('Authorization', `Bearer ${token}`);
```

Testele noi verifică:

- cererile fără token și cu token modificat (401);
- același mesaj pentru parolă greșită și pentru email inexistent;
- conținutul răspunsului de autentificare și `GET /api/auth/profil`;
- lista medicului și pacientul altui medic (403, inclusiv în rapoarte și la modificare);
- crearea și ștergerea de către un medic (403);
- alarmele: lista medicului și confirmarea (403 pentru administrator și pentru alt medic, 200 pentru medicul curant, 409 a doua oară).

`tests/db/07_utilizatori.sql` verifică hash-urile și drepturile, iar `tests/structura/08_auth.test.mjs` verifică guard-ul global și rutele publice.

```
 Test Files  1 passed (1)
      Tests  31 passed (31)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Rulați `07_utilizatori.sql` (cu medicii voștri) și implementați autentificarea.
> - Protejați toate rutele; marcați public doar login-ul (și ingestia, care are cheia ei).
> - Aplicați regula „medicul vede doar pacienții lui” pe toate rutele care întorc date despre pacienți, inclusiv cele ale extensiei.
> - Adăugați teste e2e pentru 401 și 403.
> - Confirmarea unei alarme: `PATCH /api/alarme/:id/confirma`, permisă doar medicului curant.

> [!IMPORTANT]
> API-ul complet protejat; testele pentru drepturi trec.

Soluția temei, cu drepturile pentru extensia E1: [`solutii/08-autentificare-autorizare.md`](../solutii/08-autentificare-autorizare.md).

## Lucrează singur

Pornind de la `etapa-08`, creează interfața web în folderul `web/`, cu Vite și React: o pagină de autentificare care trimite `POST /api/auth/login` și afișează numele utilizatorului conectat. Compari cu `git diff etapa-08 etapa-09 -- web`.

## Întrebări de verificare

1. De ce parolele se stochează ca hash și nu criptate (reversibil)?

<details>
<summary>Răspuns</summary>

Pentru că serverul **nu are nevoie** să afle vreodată parola: are nevoie doar să verifice că parola introdusă este corectă, iar pentru asta este suficient să compare hash-urile. Dacă parolele ar fi criptate, cheia de decriptare ar trebui să existe pe server. Un atacator care fură baza de date și cheia ar obține toate parolele, iar oamenii folosesc adesea aceeași parolă și pe alte site-uri. Un hash bcrypt nu poate fi inversat, iar calculul lui este intenționat lent, deci ghicirea parolelor prin încercări este foarte costisitoare.

</details>

2. Ce conține un token JWT și cine îl poate citi?

<details>
<summary>Răspuns</summary>

Trei părți, separate prin puncte: **antetul** (algoritmul de semnare), **conținutul** (*payload*: datele utilizatorului și momentele emiterii și expirării) și **semnătura**. Conținutul token-ului din secțiunea 8.4, decodat:

```
{"id":2,"email":"andrei.popescu@clinica.ro","rol":"MEDIC","medic_id":1,"iat":1796916600,"exp":1796945400}
```

**Oricine** are token-ul îl poate citi: antetul și conținutul sunt doar codificate (base64url), nu criptate. Doar serverul, care știe secretul, poate crea un token valid. Un token modificat (de exemplu, cu `"rol":"ADMIN"` în loc de `"MEDIC"`) are semnătura invalidă și este respins cu 401 (secțiunea 8.5).

</details>

3. De ce guard-ul este global, cu excepții marcate `@Public()`, și nu invers?

<details>
<summary>Răspuns</summary>

Pentru că o greșeală prin omisiune trebuie să fie **sigură**. Dacă protecția s-ar adăuga rută cu rută, o rută nouă la care programatorul uită decoratorul ar fi publică. Datele pacienților ar fi accesibile oricui, fără nicio eroare vizibilă. Cu guard-ul global, o rută nouă este protejată implicit. Dacă este uitată marcarea `@Public()` la o rută care chiar trebuia să fie publică, eroarea (401) se observă imediat la testare. Principiul se numește **secure by default** (sigur în mod implicit). Testul de structură `08_auth` verifică și că nu apar rute publice noi.

</details>

4. Unde se verifică regula „medicul vede doar pacienții lui”? De ce nu în interfață?

<details>
<summary>Răspuns</summary>

Pe **server**, în `PacientiService`: condiția `medic_id = u.medic_id` se adaugă la interogări (`filtruAcces`), iar `unul()` răspunde cu 403 pentru pacientul altui medic. Rapoartele și modificarea apelează `PacientiService.unul`, iar alarmele aplică aceeași condiție, deci regula este scrisă o singură dată pentru pacienți. Nu se verifică în interfață, pentru că interfața rulează pe calculatorul utilizatorului și poate fi ocolită. Oricine poate trimite cereri direct către API (cu Swagger, din consola browserului, cu un script), schimbând id-ul pacientului din adresă. Interfața doar ascunde ce nu este relevant pentru utilizator.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-07 etapa-08 --stat
```

- Apare `sql/07_utilizatori.sql`; `schema.prisma` are modelul `utilizatori`.
- Apar modulele `api/src/auth/` (decoratori, guard, serviciu, controller) și `api/src/alarme/`.
- `PacientiService`, `PacientiController` și `MasuratoriController` primesc utilizatorul curent; POST și DELETE pe pacienți sunt doar pentru ADMIN.
- `package.json` are dependențele `@nestjs/jwt` și `bcryptjs`.
- Testele e2e cresc de la 22 la 31; apar `tests/db/07_utilizatori.sql` și `tests/structura/08_auth.test.mjs`.
