## B.4 Lucrarea 4 – Accesul la baza de date cu Prisma

Lista și fișa pacientului sunt metodele `lista` și `unul` din `PacientiService` (secțiunea 4.6). Medicii și parametrii vin dintr-un controller fără serviciu propriu, pentru că sunt simple citiri de nomenclatoare ([`api/src/nomenclatoare/nomenclatoare.controller.ts`](../api/src/nomenclatoare/nomenclatoare.controller.ts)):

```typescript
@Controller()
export class NomenclatoareController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('medici')
  medici() {
    return this.prisma.medici.findMany({ orderBy: { nume: 'asc' } });
  }

  @Get('parametri')
  async parametri() {
    const lista = await this.prisma.parametri.findMany({ orderBy: { cod: 'asc' } });
    // Decimal -> number, ca in JSON sa ajunga numere, nu siruri de caractere
    return lista.map((p) => ({
      ...p,
      val_min_fizic: Number(p.val_min_fizic),
      val_max_fizic: Number(p.val_max_fizic),
      prag_min: Number(p.prag_min),
      prag_max: Number(p.prag_max),
    }));
  }
}
```

```typescript
@Module({ controllers: [NomenclatoareController] })
export class NomenclatoareModule {}
```

**Verificarea orelor.** Aceeași consultație, văzută în psql (fusul orar al serverului, `Europe/Bucharest`), în răspunsul API-ului (UTC, litera `Z`) și în interfață (fusul orar al browserului, din Lucrarea 10):

```
psql:   SELECT data_consultatie FROM consultatii WHERE pacient_id = 1;   -- 2027-09-01 10:00:00+03
API:    "data_consultatie": "2027-09-01T07:00:00.000Z"
pagina: 01.09.2027, 10:00
```

Cele trei forme reprezintă același moment. Fără `-c timezone=UTC`, API-ul ar fi întors `10:00:00.000Z`, iar pagina ar fi afișat 13:00: o eroare de 3 ore, fără niciun mesaj. Testul e2e `orele sunt corecte (sesiunea bazei de date in UTC)` verifică exact această consultație.
