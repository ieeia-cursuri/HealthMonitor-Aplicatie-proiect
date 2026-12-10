## B.5 Lucrarea 5 – CRUD, validare, extensia

**CRUD pentru pacienți.** DTO-urile sunt în [`api/src/pacienti/dto/pacient.dto.ts`](../api/src/pacienti/dto/pacient.dto.ts), controllerul în secțiunea 5.3 a lecției. Metodele noi ale serviciului ([`api/src/pacienti/pacienti.service.ts`](../api/src/pacienti/pacienti.service.ts)):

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
    data: { ...dto, ...(dto.data_nasterii && { data_nasterii: new Date(dto.data_nasterii) }) },
  });
}

async sterge(id: number) {
  await this.prisma.pacienti.delete({ where: { id } }); // P2025 -> 404 (filtrul de exceptii)
}
```

| Cerere | Rezultat (verificat) |
|---|---|
| `POST /api/pacienti` cu date corecte | 201 + pacientul creat (cu `id`) |
| `POST /api/pacienti` cu același CNP | 409 „Exista deja o inregistrare cu aceasta valoare unica” (P2002) |
| `POST /api/pacienti` cu `medic_id: 999` | 400 „Referinta catre o inregistrare inexistenta…” (P2003) |
| `PATCH /api/pacienti/:id` `{"telefon":"0700111222"}` | 200; restul câmpurilor rămân neschimbate |
| `DELETE /api/pacienti/:id` | 204, fără corp; a doua oară 404 (P2025) |
| `GET /api/pacienti?cautare=ru&pagina=1&pe_pagina=2` | 200 `{date, total, pagina, pe_pagina}` |
| ștergerea unui medic care are pacienți | refuzată de cheia străină `fk_pacienti_medic` (P2003 → 400) |

Ultimul rând este verificat direct în psql, pentru că API-ul nu are o rută de ștergere a medicilor:

```
healthmonitor=# DELETE FROM medici WHERE id = 1;
ERROR:  update or delete on table "medici" violates foreign key constraint "fk_pacienti_medic" on table "pacienti"
DETAIL:  Key (id)=(1) is still referenced from table "pacienti".
```

### Extensia E1: praguri personalizate

Medicul poate stabili, pentru un anumit pacient, alte limite decât cele generale (de exemplu, un sportiv are pulsul de repaus sub 60). Soluția are trei părți.

**Baza de date** (scriptul `sql/09_extensie_praguri.sql`): tabela, un view cu pragul efectiv al fiecărui parametru și triggerul de alarmă modificat, ca alarmele să folosească pragul personalizat. `hm_app` primește strict drepturile necesare.

```sql
-- HealthMonitor - extensia E1: praguri personalizate
-- Pentru unii pacienti, medicul stabileste alte limite decat cele generale.
-- Alarmele folosesc pragul personalizat, daca exista.
CREATE TABLE IF NOT EXISTS praguri_pacient (
    pacient_id   integer      NOT NULL,
    parametru_id integer      NOT NULL,
    prag_min     numeric(6,2) NOT NULL,
    prag_max     numeric(6,2) NOT NULL,
    motiv        varchar(200),
    stabilit_de  integer,                       -- medicul care a stabilit pragul
    stabilit_la  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_praguri_pacient   PRIMARY KEY (pacient_id, parametru_id),
    CONSTRAINT ck_praguri_ordine    CHECK (prag_min < prag_max),
    CONSTRAINT fk_praguri_pacient   FOREIGN KEY (pacient_id) REFERENCES pacienti (id) ON DELETE CASCADE,
    CONSTRAINT fk_praguri_parametru FOREIGN KEY (parametru_id) REFERENCES parametri (id),
    CONSTRAINT fk_praguri_medic     FOREIGN KEY (stabilit_de) REFERENCES medici (id)
);

-- pragul efectiv al fiecarui parametru masurat de dispozitivele unui pacient
CREATE OR REPLACE VIEW v_praguri_efective AS
SELECT DISTINCT pc.id AS pacient_id, p.id AS parametru_id, p.cod, p.denumire, p.unitate,
       coalesce(pp.prag_min, p.prag_min) AS prag_min,
       coalesce(pp.prag_max, p.prag_max) AS prag_max,
       pp.pacient_id IS NOT NULL AS personalizat,
       pp.motiv, pp.stabilit_la
FROM pacienti pc
JOIN dispozitive d          ON d.pacient_id = pc.id
JOIN dispozitiv_parametri dp ON dp.dispozitiv_id = d.id
JOIN parametri p            ON p.id = dp.parametru_id
LEFT JOIN praguri_pacient pp ON pp.pacient_id = pc.id AND pp.parametru_id = p.id;

-- triggerul de alarma foloseste pragul personalizat, daca exista
CREATE OR REPLACE FUNCTION trg_genereaza_alarma() RETURNS trigger AS $$
DECLARE
    v_min numeric;
    v_max numeric;
BEGIN
    SELECT coalesce(pp.prag_min, p.prag_min), coalesce(pp.prag_max, p.prag_max)
      INTO v_min, v_max
    FROM parametri p
    LEFT JOIN praguri_pacient pp ON pp.parametru_id = p.id AND pp.pacient_id = NEW.pacient_id
    WHERE p.id = NEW.parametru_id;
    IF NEW.valoare < v_min THEN
        INSERT INTO alarme (masuratoare_id, tip) VALUES (NEW.id, 'SUB_PRAG');
    ELSIF NEW.valoare > v_max THEN
        INSERT INTO alarme (masuratoare_id, tip) VALUES (NEW.id, 'PESTE_PRAG');
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- drepturile aplicatiei: strict ce foloseste modulul "praguri"
GRANT SELECT, INSERT, UPDATE, DELETE ON praguri_pacient TO hm_app;
GRANT SELECT ON v_praguri_efective TO hm_app;
```

Pe baza de lucru, scriptul se rulează o dată (la o bază nouă îl rulează initdb, ca pe celelalte):

```powershell
Get-Content sql/09_extensie_praguri.sql | docker exec -i hm-db psql -U postgres -d healthmonitor
cd api
npx prisma db pull      # apare modelul praguri_pacient, cu cheie primara compusa
npx prisma generate
```

**API-ul**: un modul cu DTO, serviciu și controller, `api/src/praguri/praguri.module.ts`. Modulul folosește `PacientiService.unul` pentru a verifica existența pacientului, deci `PacientiModule` trebuie să-l exporte (`exports: [PacientiService]`). `PraguriModule` se adaugă în `imports` din `app.module.ts`.

```typescript
import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Injectable, Module,
  NotFoundException, Param, ParseIntPipe, Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { PacientiModule } from '../pacienti/pacienti.module.js';
import { PacientiService } from '../pacienti/pacienti.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Extensia E1: pragurile personalizate ale unui pacient.
export class PragDto {
  @IsNumber()
  prag_min: number;

  @IsNumber()
  prag_max: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  motiv?: string;
}

export interface PragEfectiv {
  cod: string;
  denumire: string;
  unitate: string;
  prag_min: number;
  prag_max: number;
  personalizat: boolean;
  motiv: string | null;
}

@Injectable()
export class PraguriService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pacienti: PacientiService,
  ) {}

  // pragul efectiv (personalizat sau general) al fiecarui parametru masurat
  async lista(pacientId: number) {
    await this.pacienti.unul(pacientId); // 404 daca pacientul nu exista
    return this.prisma.$queryRaw<PragEfectiv[]>`
      SELECT cod, denumire, unitate, prag_min::float8 AS prag_min, prag_max::float8 AS prag_max,
             personalizat, motiv
      FROM v_praguri_efective
      WHERE pacient_id = ${pacientId}
      ORDER BY cod`;
  }

  // PUT = creeaza sau inlocuieste pragul (operatie idempotenta)
  async stabileste(pacientId: number, cod: string, dto: PragDto) {
    await this.pacienti.unul(pacientId);
    if (dto.prag_min >= dto.prag_max) {
      throw new BadRequestException('prag_min trebuie sa fie mai mic decat prag_max');
    }
    const p = await this.parametru(cod);
    if (dto.prag_min < Number(p.val_min_fizic) || dto.prag_max > Number(p.val_max_fizic)) {
      throw new BadRequestException(
        `Pragurile trebuie sa fie in domeniul fizic [${Number(p.val_min_fizic)} - ${Number(p.val_max_fizic)}]`,
      );
    }
    // stabilit_de ramane gol pana la autentificare (lucrarea 8: medicul conectat)
    const date = { ...dto, stabilit_la: new Date() };
    const r = await this.prisma.praguri_pacient.upsert({
      where: { pacient_id_parametru_id: { pacient_id: pacientId, parametru_id: p.id } },
      create: { pacient_id: pacientId, parametru_id: p.id, ...date },
      update: date,
    });
    return { cod, prag_min: Number(r.prag_min), prag_max: Number(r.prag_max), motiv: r.motiv, personalizat: true };
  }

  // revenirea la pragul general
  async sterge(pacientId: number, cod: string) {
    await this.pacienti.unul(pacientId);
    const p = await this.parametru(cod);
    const { count } = await this.prisma.praguri_pacient.deleteMany({
      where: { pacient_id: pacientId, parametru_id: p.id },
    });
    if (count === 0) throw new NotFoundException(`Pacientul nu are prag personalizat pentru ${cod}`);
  }

  private async parametru(cod: string) {
    const p = await this.prisma.parametri.findUnique({ where: { cod } });
    if (!p) throw new NotFoundException(`Parametrul ${cod} nu exista`);
    return p;
  }
}

@ApiTags('praguri')
@Controller('pacienti/:id/praguri')
export class PraguriController {
  constructor(private readonly praguri: PraguriService) {}

  @Get()
  lista(@Param('id', ParseIntPipe) id: number) {
    return this.praguri.lista(id);
  }

  @Put(':cod')
  stabileste(@Param('id', ParseIntPipe) id: number, @Param('cod') cod: string, @Body() dto: PragDto) {
    return this.praguri.stabileste(id, cod, dto);
  }

  @Delete(':cod')
  @HttpCode(204)
  sterge(@Param('id', ParseIntPipe) id: number, @Param('cod') cod: string) {
    return this.praguri.sterge(id, cod);
  }
}

@Module({
  imports: [PacientiModule],
  controllers: [PraguriController],
  providers: [PraguriService],
})
export class PraguriModule {}
```

- **PUT** este potrivit pentru „stabilește pragul parametrului X”. Resursa este identificată complet de adresă (pacient + cod), iar operația este idempotentă: repetată, are același efect. `upsert` creează sau înlocuiește rândul.
- Regulile care nu pot fi exprimate prin decoratori (ordinea pragurilor, domeniul fizic al parametrului) se verifică în serviciu, cu mesaje clare. Constrângerea `ck_praguri_ordine` rămâne ultima barieră.
- În Lucrarea 8, metodele primesc și utilizatorul conectat: numai medicul curant stabilește praguri, iar `stabilit_de` primește id-ul lui.

**Rezultat (verificat pe baza de lucru):**

```
GET /api/pacienti/1/praguri
200 [{"cod":"BP_DIA",...,"prag_min":60,"prag_max":90,"personalizat":false,"motiv":null}, ...
     {"cod":"HR","denumire":"Puls","unitate":"bpm","prag_min":60,"prag_max":100,"personalizat":false,"motiv":null}, ...]

PUT /api/pacienti/1/praguri/HR {"prag_min":50,"prag_max":130,"motiv":"sportiv, puls de repaus scazut"}
200 {"cod":"HR","prag_min":50,"prag_max":130,"motiv":"sportiv, puls de repaus scazut","personalizat":true}

PUT /api/pacienti/1/praguri/HR {"prag_min":90,"prag_max":80}
400 prag_min trebuie sa fie mai mic decat prag_max

PUT /api/pacienti/1/praguri/HR {"prag_min":10,"prag_max":80}
400 Pragurile trebuie sa fie in domeniul fizic [20 - 250]

PUT /api/pacienti/1/praguri/XYZ ...
404 Parametrul XYZ nu exista

PUT /api/pacienti/999/praguri/HR ...
404 Pacientul 999 nu exista

DELETE /api/pacienti/1/praguri/HR
204
DELETE /api/pacienti/1/praguri/HR
404 Pacientul nu are prag personalizat pentru HR
```

Triggerul, verificat în psql cu procedura care primește măsurătorile dispozitivelor:

```
CALL sp_inregistreaza_masurare('HM-CARD-0001', 'HR', 120, now());
-- cu pragul personal 50-130: nicio alarma noua (251 -> 251)
-- dupa DELETE, cu pragul general 60-100: o alarma PESTE_PRAG (251 -> 252)
```

> [!NOTE]
> Vederea `v_ultima_masurare` (Anexa A) și scorul de risc `fn_scor_risc` folosesc încă pragurile generale. Pentru consistență, și ele trebuie să folosească `v_praguri_efective`: o îmbunătățire lăsată ca exercițiu.
