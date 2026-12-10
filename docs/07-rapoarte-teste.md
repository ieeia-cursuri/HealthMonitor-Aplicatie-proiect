# Lucrarea 7 – Rapoarte și teste automate

## 7.1 Obiectivul etapei

Construiești rapoartele de care are nevoie interfața: ultimele valori ale unui pacient, seria de timp pentru grafice și statisticile zilnice. Rapoartele folosesc SQL direct (`$queryRaw`), view-urile din Anexa A și agregarea pe intervale cu `date_bin`. Completezi testele automate end-to-end, astfel încât fiecare zonă a API-ului să aibă un caz reușit și unul de eroare.

## 7.2 Ce trebuie să știi dinainte

- [Lucrarea 3](03-server-nestjs.md): testele e2e cu Vitest și Supertest.
- [Lucrarea 4](04-prisma.md): fusul orar al sesiunii Prisma (UTC) și conversiile `::float8`.
- [Lucrarea 6](06-ingestia-masuratorilor.md): `$queryRaw` cu parametri, modulul `masuratori`.
- [Anexa A](anexa-a-baza-de-date.md): view-urile `v_ultima_masurare` și `v_statistici_zilnice`.

> [!NOTE]
> Exercițiul „Lucrează singur” din Lucrarea 6 numea ruta `/ultimele`. Interfața din lucrările 9–10 o folosește cu numele `/ultimele-valori`, pe care îl folosim de acum.

## 7.3 Prisma Client sau SQL direct

### Teorie

Pentru operațiile obișnuite (CRUD, citiri cu relații, filtre, paginare), **Prisma Client** este alegerea potrivită. Compilatorul verifică numele tabelelor și ale coloanelor, iar interogarea se adaptează când schema se schimbă. **Rapoartele** (agregări pe intervale de timp, view-uri, funcții fereastră) se scriu mai clar direct în SQL, cu `$queryRaw`. Prețul: rezultatul nu mai este verificat de compilator, iar tipul lui se declară manual.

### În proiect

Rapoartele stau în `MasuratoriService` (`api/src/masuratori/masuratori.service.ts`). Ultimele valori vin din view-ul `v_ultima_masurare`:

```typescript
// Ultima valoare a fiecarui parametru, din view-ul v_ultima_masurare (Anexa A).
ultimeleValori(pacientId: number) {
  return this.prisma.$queryRaw`
    SELECT cod, denumire, unitate, valoare::float8 AS valoare, masurat_la, stare
    FROM v_ultima_masurare
    WHERE pacient_id = ${pacientId}
    ORDER BY cod`;
}
```

Rutele rapoartelor sunt în `MasuratoriController`, cu adrese de forma `pacienti/:id/...`. Decoratorul `@Controller()` nu mai are prefix, iar fiecare rută își scrie adresa completă:

```typescript
@Get('pacienti/:id/ultimele-valori')
async ultimeleValori(@Param('id', ParseIntPipe) id: number) {
  await this.pacienti.unul(id); // 404 daca pacientul nu exista
  return this.masuratori.ultimeleValori(id);
}
```

Controllerul folosește `PacientiService`, din alt modul. Ca să-l poată injecta, `PacientiModule` îl **exportă** (`exports: [PacientiService]`), iar `MasuratoriModule` importă `PacientiModule`. În Lucrarea 8, aceeași metodă `unul` va verifica și dreptul medicului de a vedea pacientul.

### Rezultat

```
GET /api/pacienti/1/ultimele-valori
200 [{"cod":"BP_DIA","denumire":"Tensiune arteriala diastolica","unitate":"mmHg","valoare":82,
      "masurat_la":"2026-12-10T15:17:12.712Z","stare":"NORMAL"},
     {"cod":"BP_SYS",...,"valoare":153,...,"stare":"PESTE_PRAG"},
     {"cod":"HR","denumire":"Puls","unitate":"bpm","valoare":131,"masurat_la":"2026-12-10T15:18:18.804Z","stare":"PESTE_PRAG"},
     {"cod":"SPO2",...,"valoare":98,...,"stare":"NORMAL"}]

GET /api/pacienti/99/ultimele-valori
404 {"message":"Pacientul 99 nu exista","error":"Not Found","statusCode":404}
```

## 7.4 Seria de timp: agregarea pe intervale

### Teorie

Un grafic pe 24 de ore nu are nevoie de fiecare valoare măsurată. Valorile se grupează pe **intervale** (de exemplu, câte 15 minute), iar pentru fiecare interval se calculează media, minimul și maximul. Funcția PostgreSQL **`date_bin(pas, moment, origine)`** rotunjește fiecare moment în jos, la începutul intervalului lui. Intervalele sunt numărate de la origine: `date_bin('15 minutes', '10:37', '2000-01-01')` dă `10:30`.

### În proiect

```typescript
// Seria de timp pentru grafic: valorile agregate pe intervale (date_bin).
serie(pacientId: number, q: SerieQuery) {
  return this.prisma.$queryRaw`
    SELECT date_bin(${q.pas}::interval, m.masurat_la, TIMESTAMPTZ '2000-01-01') AS t,
           round(avg(m.valoare), 2)::float8 AS medie,
           min(m.valoare)::float8 AS minim,
           max(m.valoare)::float8 AS maxim,
           count(*)::int AS n
    FROM masuratori m
    JOIN parametri p ON p.id = m.parametru_id
    WHERE m.pacient_id = ${pacientId}
      AND p.cod = ${q.cod}
      AND m.masurat_la >= now() - make_interval(hours => ${q.ore}::int)
    GROUP BY 1
    ORDER BY 1`;
}
```

Parametrii vin din *query string*: `/api/pacienti/1/serie?cod=HR&ore=24&pas=15 minutes`. Pasul este ales dintr-o **listă fixă** (`api/src/masuratori/dto/rapoarte.dto.ts`):

```typescript
// Pasii permisi pentru seria de timp: costul fiecarei cereri ramane previzibil.
export const PASI = ['1 minute', '5 minutes', '15 minutes', '1 hour'] as const;

// /api/pacienti/1/serie?cod=HR&ore=24&pas=15 minutes
export class SerieQuery {
  @IsString()
  @Length(1, 10)
  cod: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(168) // cel mult 7 zile
  ore: number = 24;

  @IsIn(PASI)
  pas: string = '15 minutes';
}
```

Utilizatorul nu poate cere, de exemplu, un pas de o secundă pe un an de date, care ar încărca inutil serverul.

### Rezultat

```
GET /api/pacienti/1/serie?cod=HR&ore=6&pas=1 hour
200 [{"t":"2026-12-10T09:00:00.000Z","medie":77,"minim":77,"maxim":77,"n":2},
     {"t":"2026-12-10T10:00:00.000Z","medie":81.5,"minim":74,"maxim":88,"n":4},
     ...
     {"t":"2026-12-10T15:00:00.000Z","medie":84.16,"minim":52,"maxim":131,"n":133}]

GET /api/pacienti/1/serie?cod=HR&pas=7 minutes
400 {"message":["pas must be one of the following values: 1 minute, 5 minutes, 15 minutes, 1 hour"],...}
```

Generatorul din Anexa A produce o valoare la 15 minute, deci 4 pe oră. Primul interval are doar 2 valori, pentru că fereastra de 6 ore începe la mijlocul lui. Ultimul interval are 133, pentru că în acea oră a rulat simulatorul (Lucrarea 6), cu o valoare pe secundă.

## 7.5 Statisticile zilnice și fusul orar

### Teorie

„Ziua” depinde de fusul orar. Ziua de 10 decembrie din București începe la 9 decembrie, ora 22:00 UTC (iarna; vara, la 21:00). Funcția `date_trunc('day', moment)` taie momentul la începutul zilei **în fusul orar al sesiunii**. Sesiunea Prisma lucrează în UTC (Lucrarea 4), deci view-ul `v_statistici_zilnice`, citit din server, ar număra zile UTC. Valorile măsurate între miezul nopții și ora 2 (iarna) sau 3 (vara), ora României, ar ajunge la ziua anterioară. Expresia `moment AT TIME ZONE 'Europe/Bucharest'` dă ora locală a momentului, deci ziua corectă.

### În proiect

```typescript
// Statisticile zilnice ale ultimelor q.zile zile. Ziua este cea din calendarul
// clinicii (Europe/Bucharest), nu cea din UTC, in care lucreaza sesiunea Prisma.
statistici(pacientId: number, q: StatisticiQuery) {
  return this.prisma.$queryRaw`
    SELECT (m.masurat_la AT TIME ZONE 'Europe/Bucharest')::date::text AS zi,
           p.cod, p.unitate,
           count(*)::int AS nr_valori,
           min(m.valoare)::float8 AS minim,
           max(m.valoare)::float8 AS maxim,
           round(avg(m.valoare), 2)::float8 AS medie,
           count(*) FILTER (WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max)::int AS nr_anormale
    FROM masuratori m
    JOIN parametri p ON p.id = m.parametru_id
    WHERE m.pacient_id = ${pacientId}
      AND (m.masurat_la AT TIME ZONE 'Europe/Bucharest')::date
          > (now() AT TIME ZONE 'Europe/Bucharest')::date - ${q.zile}::int
    GROUP BY 1, 2, 3
    ORDER BY zi DESC, p.cod`;
}
```

Interogarea este cea din view, cu ziua calculată explicit. `::date::text` trimite ziua ca text (`"2026-12-10"`), nu ca moment de timp, pe care browserul l-ar muta din nou în fusul lui orar.

### Rezultat

```
GET /api/pacienti/1/statistici?zile=2
200 [{"zi":"2026-12-10","cod":"BP_DIA","unitate":"mmHg","nr_valori":193,"minim":63,"maxim":105,"medie":80.56,"nr_anormale":3},
     ...
     {"zi":"2026-12-10","cod":"HR","unitate":"bpm","nr_valori":201,"minim":52,"maxim":131,"medie":83.9,"nr_anormale":16},
     ...
     {"zi":"2026-12-09","cod":"HR","unitate":"bpm","nr_valori":96,"minim":46,"maxim":109,"medie":79.04,"nr_anormale":5}, ...]
```

Același calcul, prin view, într-o sesiune UTC (în psql: `SET timezone = 'UTC';`):

```
SELECT zi, nr_valori FROM v_statistici_zilnice WHERE pacient_id = 1 AND cod = 'HR' ORDER BY zi DESC LIMIT 2;
     zi     | nr_valori
------------+-----------
 2026-12-10 |       193
 2026-12-09 |        96
```

Diferența de 8 valori sunt cele măsurate pe 10 decembrie între 00:00 și 02:00, ora României (8 valori, câte una la 15 minute). Pentru ziua UTC, ele aparțin încă de 9 decembrie.

## 7.6 Teste automate end-to-end

### Teorie

Un **test automat** verifică un comportament și poate fi rulat oricând, în câteva secunde, după fiecare modificare. Testele **end-to-end** (e2e) pornesc aplicația completă, cu baza de date reală, și trimit cereri HTTP exact ca un client. Ele prind erorile de integrare: o rută greșită, un drept lipsă în baza de date, un filtru neînregistrat. Pentru fiecare zonă a API-ului se testează cel puțin un caz reușit și unul de eroare.

### În proiect

Testele sunt în `api/test/app.e2e-spec.ts`, grupate pe lucrări. Configurarea din `beforeAll` (prefixul, `ValidationPipe`, filtrul) este aceeași cu cea din `main.ts`. Testele rapoartelor:

```typescript
describe('rapoarte', () => {
  it('ultimele valori ale pacientului, cu starea fiecareia', async () => {
    const r = await request(app.getHttpServer()).get('/api/pacienti/1/ultimele-valori').expect(200);
    expect(r.body.map((u: { cod: string }) => u.cod)).toEqual(['BP_DIA', 'BP_SYS', 'HR', 'SPO2']);
    for (const u of r.body) {
      expect(typeof u.valoare).toBe('number');
      expect(['SUB_PRAG', 'NORMAL', 'PESTE_PRAG']).toContain(u.stare);
    }
  });

  it('seria de timp agregata pe ore', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti/1/serie?cod=HR&ore=6&pas=1 hour')
      .expect(200);
    expect(r.body.length).toBeGreaterThan(0);
    for (const p of r.body) {
      expect(p.minim).toBeLessThanOrEqual(p.medie);
      expect(p.medie).toBeLessThanOrEqual(p.maxim);
      expect(new Date(p.t).getUTCMinutes()).toBe(0); // intervale de o ora
    }
  });

  it('un pas care nu este in lista este refuzat cu 400', () => {
    return request(app.getHttpServer()).get('/api/pacienti/1/serie?cod=HR&pas=7 minutes').expect(400);
  });

  it('statisticile zilnice, pe zilele calendarului local', async () => {
    const r = await request(app.getHttpServer()).get('/api/pacienti/1/statistici?zile=2').expect(200);
    const hr = r.body.filter((s: { cod: string }) => s.cod === 'HR');
    expect(hr.length).toBeGreaterThan(0);
    expect(hr.length).toBeLessThanOrEqual(2);
    expect(hr[0].zi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(hr[0].nr_anormale).toBeLessThanOrEqual(hr[0].nr_valori);
  });

  it('rapoartele unui pacient inexistent raspund cu 404', () => {
    return request(app.getHttpServer()).get('/api/pacienti/99/statistici').expect(404);
  });
});
```

Testele nu se bazează pe valori exacte (generatorul folosește valori aleatoare și ora curentă), ci pe proprietăți care trebuie să fie mereu adevărate: minimul nu depășește media, intervalele încep la ora fixă, ziua are formatul `AAAA-LL-ZZ`.

### Rezultat

Pe lângă testele e2e, `tests/ruleaza.mjs` rulează testele de structură, testele bazei de date și testele simulatorului:

| Zona | Caz reușit | Caz de eroare |
|---|---|---|
| pacienți | listă, fișă, căutare, CRUD | 404, 400 (validare), 409 (CNP duplicat), 400 (medic inexistent) |
| nomenclatoare | medici, parametri | – |
| măsurători | 201 cu alarmă / fără alarmă | 401, 400 (valoare imposibilă, dispozitiv, parametru, moment) |
| rapoarte | ultimele valori, serie, statistici | 400 (pas), 404 (pacient) |

```
 Test Files  1 passed (1)
      Tests  22 passed (22)
```

## Testează

```powershell
cd api
npm run start:dev           # http://localhost:3000/api/pacienti/1/statistici?zile=3
npm test                    # testele e2e, pe baza de date din .env
cd ..
node tests/ruleaza.mjs      # toate testele, pe baza de test separata
```

Testul de structură `tests/structura/07_rapoarte.test.mjs` verifică rutele, lista fixă a pașilor și ziua locală a statisticilor.

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Implementați rapoartele: ultimele valori, seria de timp, statisticile zilnice. Folosiți view-urile voastre din proiectul HealthMonitor DB.
> - Adăugați un raport bazat pe o funcție fereastră (de exemplu, episoadele de valori anormale consecutive).
> - Scrieți cel puțin 6 teste e2e: un caz reușit și un caz de eroare pentru pacienți, măsurători și rapoarte.

> [!IMPORTANT]
> Endpoint-urile de rapoarte; `npm test` trece.

Soluția temei, cu raportul episoadelor: [`solutii/07-rapoarte-teste.md`](../solutii/07-rapoarte-teste.md).

## Lucrează singur

Pornind de la `etapa-07`, adaugă tabelul `utilizatori` (email, parolă criptată, rol `ADMIN`/`MEDIC`, legătura cu medicul) și ruta `POST /api/auth/login`, care verifică parola și întoarce un token. Compari cu `git diff etapa-07 etapa-08`.

## Întrebări de verificare

1. Când folosiți Prisma Client și când `$queryRaw`?

<details>
<summary>Răspuns</summary>

**Prisma Client** pentru operațiile obișnuite: CRUD, citiri cu relații (`include`), filtre simple, paginare. Este verificat de compilator, protejat implicit împotriva SQL injection și se adaptează automat când schema se schimbă (după `db pull`). **`$queryRaw`** pentru ce Prisma nu exprimă bine sau deloc: rapoarte cu agregări pe intervale de timp (`date_bin`), funcții fereastră, citirea view-urilor, apelul funcțiilor și procedurilor stocate. Dezavantaj: rezultatul nu este verificat de compilator, iar tipul trebuie declarat manual. Valorile se transmit tot ca parametri, deci protecția împotriva SQL injection rămâne.

</details>

2. De ce pasul seriei este ales dintr-o listă fixă?

<details>
<summary>Răspuns</summary>

Ca să controlăm **costul** fiecărei cereri și **mărimea** răspunsului. Un client ar putea cere, de exemplu, un pas de o secundă pe 7 zile, adică peste 600 000 de intervale, care ar încărca baza de date, rețeaua și browserul. Cu o listă fixă, validată cu `@IsIn(PASI)`, și cu cel mult 168 de ore, orice cerere are un cost previzibil: cel mult 10 080 de puncte (pasul de un minut pe 7 zile). Valoarea pasului este transmisă ca parametru (`${q.pas}::interval`), deci nici nu poate fi folosită pentru SQL injection.

</details>

3. Ce verifică un test e2e și ce nu poate verifica?

<details>
<summary>Răspuns</summary>

Un test e2e verifică aplicația **completă, din exterior**, cum o vede un client: rutele, validarea, autentificarea și drepturile, filtrul de erori, legătura cu baza de date reală, inclusiv triggerele și procedurile. Prinde erorile de integrare dintre componente.

Nu poate verifica: interfața din browser (afișarea, interacțiunea), comportamentul sub încărcare mare (performanța), situațiile greu de reprodus (baza de date oprită la mijlocul unei operații, rețeaua lentă) și, desigur, cazurile pentru care nu s-a scris un test. Este și mai lent decât un test unitar și are nevoie de date de test stabile. De aceea testele noastre verifică proprietăți, nu valori exacte.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-06 etapa-07 --stat
```

- `MasuratoriService` are rapoartele `ultimeleValori`, `serie`, `statistici`; DTO-urile lor sunt în `api/src/masuratori/dto/rapoarte.dto.ts`.
- `MasuratoriController` nu mai are prefix și are rutele `pacienti/:id/ultimele-valori`, `/serie`, `/statistici`.
- `PacientiModule` exportă `PacientiService`, iar `MasuratoriModule` îl importă.
- Testele e2e cresc de la 17 la 22; apare testul de structură `07_rapoarte`.
