## B.7 Lucrarea 7 – Rapoarte și teste

Ultimele valori, seria de timp și statisticile zilnice sunt în `MasuratoriService` și în `MasuratoriController` (secțiunile 7.3–7.5).

### Raportul cu funcție fereastră: episoadele de valori anormale

Un **episod** este un șir de valori anormale consecutive ale aceluiași parametru (problema este cunoscută ca *gaps and islands*). Valorile se numerotează de două ori, în ordinea timpului: o dată în toată seria (`row_number() OVER (ORDER BY masurat_la)`) și o dată în grupul lor, normal sau anormal (`PARTITION BY anormal`). Diferența dintre cele două numere rămâne constantă cât timp grupul nu se schimbă, deci identifică episodul.

| valoare | anormal | nr. general | nr. în grup | diferență |
|---|---|---|---|---|
| 97 | nu | 1 | 1 | 0 |
| 85 | da | 2 | 1 | 1 |
| 85 | da | 3 | 2 | 1 |
| 85 | da | 4 | 3 | 1 |
| 96 | nu | 5 | 2 | 3 |

Parametrii, în `api/src/masuratori/dto/rapoarte.dto.ts`:

```typescript
// /api/pacienti/1/episoade?cod=SPO2&zile=7&minim=3
export class EpisoadeQuery {
  @IsString()
  @Length(1, 10)
  cod: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  zile: number = 7;

  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(100)
  minim: number = 3;
}
```

Metoda serviciului (`EpisoadeQuery` se importă alături de celelalte DTO-uri):

```typescript
  // Episoadele de valori anormale consecutive ("gaps and islands"). Diferenta dintre
  // numarul de ordine general si cel din grupul normal/anormal este constanta
  // pe durata unui episod, deci identifica episodul.
  episoade(pacientId: number, q: EpisoadeQuery) {
    return this.prisma.$queryRaw`
      WITH m AS (
        SELECT m.masurat_la, m.valoare,
               (m.valoare < p.prag_min OR m.valoare > p.prag_max) AS anormal
        FROM masuratori m
        JOIN parametri p ON p.id = m.parametru_id
        WHERE m.pacient_id = ${pacientId}
          AND p.cod = ${q.cod}
          AND m.masurat_la >= now() - make_interval(days => ${q.zile}::int)
      ), g AS (
        SELECT *, row_number() OVER (ORDER BY masurat_la)
                - row_number() OVER (PARTITION BY anormal ORDER BY masurat_la) AS episod
        FROM m
      )
      SELECT min(masurat_la) AS inceput, max(masurat_la) AS sfarsit, count(*)::int AS nr_valori,
             min(valoare)::float8 AS minim, max(valoare)::float8 AS maxim
      FROM g
      WHERE anormal
      GROUP BY episod
      HAVING count(*) >= ${q.minim}::int
      ORDER BY inceput DESC`;
  }
```

Ruta, în `MasuratoriController`:

```typescript
  @Get('pacienti/:id/episoade')
  async episoade(@Param('id', ParseIntPipe) id: number, @Query() q: EpisoadeQuery) {
    await this.pacienti.unul(id);
    return this.masuratori.episoade(id, q);
  }
```

**Verificat** pe baza de lucru: o valoare normală de SpO2 (97), urmată de trei valori anormale (85), trimise prin `POST /api/masuratori` la o secundă una de alta:

```
GET /api/pacienti/1/episoade?cod=SPO2&zile=1&minim=3
200 [{"inceput":"2026-12-10T15:22:49.514Z","sfarsit":"2026-12-10T15:22:51.514Z","nr_valori":3,"minim":85,"maxim":85}]

GET /api/pacienti/1/episoade?cod=SPO2&zile=1&minim=1
400 {"message":["minim must not be less than 2"],...}
```

### Testele e2e

Cerința (cel puțin 6 teste, un caz reușit și unul de eroare pentru pacienți, măsurători și rapoarte) este acoperită de `api/test/app.e2e-spec.ts`: 22 de teste, rezumate în tabelul din secțiunea 7.6.
