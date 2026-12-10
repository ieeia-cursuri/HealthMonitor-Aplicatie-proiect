# Lucrarea 6 – Ingestia măsurătorilor

## 6.1 Obiectivul etapei

Dispozitivele (simulatorul) trimit valorile măsurate la server, iar serverul le scrie în baza de date. Construiești endpoint-ul `POST /api/masuratori`, protejat printr-o cheie a dispozitivelor, care apelează procedura stocată `sp_inregistreaza_masurare` cu SQL direct (`$queryRaw`). Serverul trece pe utilizatorul `hm_app`, cu drepturi minime, iar simulatorul trimite valorile prin HTTP.

## 6.2 Ce trebuie să știi dinainte

- [Lucrarea 2](02-simulatorul-poo.md): clasele `SensorValue` și `PumpSensorValues`, evenimentele.
- [Lucrarea 5](05-crud-validare-swagger.md): DTO-uri, validarea, filtrul de excepții.
- [Anexa A](anexa-a-baza-de-date.md): procedura `sp_inregistreaza_masurare`, triggerele de validare și de alarmă, rolurile `hm_app` și `hm_raport`.

## 6.3 Procedura stocată, adaptată pentru aplicație

### Teorie

Până acum, serverul s-a conectat ca `postgres`, administratorul bazei de date. O greșeală în cod sau un atac reușit ar putea atunci modifica sau șterge orice. Principiul **drepturilor minime** cere ca fiecare program să aibă doar drepturile de care are nevoie. Utilizatorul `hm_app` (Anexa A) a fost creat exact pentru server.

O procedură obișnuită rulează cu drepturile celui care o apelează. O procedură **`SECURITY DEFINER`** rulează cu drepturile **proprietarului** ei. Astfel, un utilizator poate face o operație *numai prin procedură*, care verifică datele, fără să aibă dreptul să o facă direct. Pentru că rulează cu drepturi mari, procedura trebuie să fixeze `search_path`, lista de scheme în care PostgreSQL caută tabelele. Altfel, cineva ar putea crea în altă schemă un tabel cu același nume, pe care procedura l-ar folosi cu drepturi de proprietar.

### În proiect

Scriptul nou `sql/08_drepturi_api.sql` aduce două îmbunătățiri procedurii din Anexa A:

- procedura **întoarce id-ul** măsurătorii prin parametrul `INOUT p_id`, ca serverul să poată citi imediat măsurătoarea completă (starea, alarma);
- procedura rulează cu drepturile proprietarului (`SECURITY DEFINER`). `hm_app` nu mai are voie să insereze direct în `masuratori` și `alarme`: poate adăuga valori **numai** prin procedură, care le validează. Triggerul de alarmă, declanșat din procedură, rulează și el cu drepturile proprietarului.

```sql
-- Varianta veche (fara p_id) se sterge: altfel ar exista doua proceduri
-- cu acelasi nume, iar un apel cu 4 argumente ar fi ambiguu.
DROP PROCEDURE IF EXISTS sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz);

CREATE OR REPLACE PROCEDURE sp_inregistreaza_masurare(
    p_serie      varchar,
    p_cod_param  varchar,
    p_valoare    numeric,
    p_moment     timestamptz DEFAULT now(),
    INOUT p_id   bigint DEFAULT NULL)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public      -- obligatoriu pentru SECURITY DEFINER
AS $$
DECLARE
    v_disp  dispozitive%ROWTYPE;
    v_param integer;
BEGIN
    ... (verificarile din Anexa A: dispozitivul exista, este activ, masoara parametrul)

    -- fara moment (NULL), se foloseste ceasul bazei de date
    INSERT INTO masuratori (pacient_id, dispozitiv_id, parametru_id, valoare, masurat_la)
    VALUES (v_disp.pacient_id, v_disp.id, v_param, p_valoare, coalesce(p_moment, now()))
    RETURNING id INTO p_id;
END;
$$;

REVOKE INSERT ON masuratori FROM hm_app;
REVOKE INSERT ON alarme     FROM hm_app;
REVOKE ALL ON PROCEDURE sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint) FROM PUBLIC;
GRANT EXECUTE ON PROCEDURE sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint) TO hm_app;

GRANT DELETE ON pacienti TO hm_app;     -- DELETE /api/pacienti/:id (lucrarea 5)
```

`REVOKE ... FROM PUBLIC` contează: implicit, orice utilizator poate apela o procedură nouă. Scriptul complet este în Anexa A.

O bază nouă rulează scriptul automat, la prima pornire (initdb). Pe baza de lucru existentă, îl rulezi o dată:

```powershell
Get-Content sql/08_drepturi_api.sql | docker exec -i hm-db psql -U postgres -d healthmonitor
```

Apoi serverul trece pe `hm_app`, în `api/.env` (portul îl adaptezi, ca înainte):

```
DATABASE_URL="postgresql://hm_app:hm_app_parola@localhost:5432/healthmonitor"
```

### Rezultat

Conectat ca `hm_app` (`docker exec -it hm-db psql -U hm_app -h 127.0.0.1 -d healthmonitor`, parola `hm_app_parola`):

```
healthmonitor=> INSERT INTO masuratori (pacient_id, dispozitiv_id, parametru_id, valoare, masurat_la) VALUES (1,1,1,70,now());
ERROR:  permission denied for table masuratori

healthmonitor=> CALL sp_inregistreaza_masurare('HM-CARD-0001','HR',131,now(),NULL);
 p_id
-------
 14136
(1 row)
```

Procedura a întors id-ul măsurătorii, iar triggerul a creat alarma `PESTE_PRAG` (pulsul 131 depășește pragul 100).

## 6.4 Endpoint-ul POST /api/masuratori

### Teorie

Dispozitivele nu au cont de utilizator; ele se autentifică printr-o **cheie** trimisă într-un antet HTTP (`x-device-key`). Un **guard** este o clasă NestJS care decide, înainte de controller, dacă cererea are voie să treacă. Dacă guard-ul aruncă o excepție, controllerul nu mai este apelat.

Rapoartele și procedurile se apelează mai simplu cu SQL direct decât cu metodele Prisma. **`$queryRaw`** primește SQL ca *template string* (text între `` ` ``). Valorile scrise în `${…}` nu sunt lipite în textul comenzii: sunt trimise separat, ca **parametri**. Astfel, o valoare nu poate schimba comanda, deci nu există risc de **SQL injection** (o valoare care conține cod SQL și ajunge să fie executată).

### În proiect

Guard-ul (`api/src/masuratori/cheie-dispozitiv.guard.ts`):

```typescript
// Dispozitivele nu au cont de utilizator: se autentifica prin cheia din antetul x-device-key.
@Injectable()
export class CheieDispozitivGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const cheie = ctx.switchToHttp().getRequest<Request>().headers['x-device-key'];
    if (!cheie || cheie !== process.env.DEVICE_KEY) {
      throw new UnauthorizedException('Cheie de dispozitiv invalida');
    }
    return true;
  }
}
```

Controllerul și DTO-ul (`api/src/masuratori/`):

```typescript
// Ingestia: dispozitivele (simulatorul) trimit aici valorile masurate.
@ApiTags('masuratori')
@Controller('masuratori')
export class MasuratoriController {
  constructor(private readonly masuratori: MasuratoriService) {}

  @UseGuards(CheieDispozitivGuard)
  @ApiHeader({ name: 'x-device-key', required: true })
  @Post()
  inregistreaza(@Body() dto: MasurareNouaDto) {
    return this.masuratori.inregistreaza(dto);
  }
}

// O valoare trimisa de un dispozitiv. Restul (pacientul, asocierile, domeniul
// fizic) il verifica baza de date, in procedura sp_inregistreaza_masurare.
export class MasurareNouaDto {
  @IsString()
  @Length(1, 20)
  serie: string;

  @IsString()
  @Length(1, 10)
  cod: string;

  @IsNumber()
  valoare: number;

  // momentul masurarii; lipsa = momentul primirii, dupa ceasul bazei de date
  @IsOptional()
  @IsDateString()
  moment?: string;
}
```

Serviciul apelează procedura cu `$queryRaw` și citește măsurătoarea completă (`api/src/masuratori/masuratori.service.ts`):

```typescript
async inregistreaza(dto: MasurareNouaDto): Promise<Masurare> {
  // daca dispozitivul nu trimite momentul masurarii, se foloseste ceasul bazei de date
  const moment = dto.moment ? new Date(dto.moment) : null;
  try {
    // procedura intoarce id-ul masuratorii in parametrul INOUT p_id
    const [{ p_id }] = await this.prisma.$queryRaw<{ p_id: bigint }[]>`
      CALL sp_inregistreaza_masurare(${dto.serie}, ${dto.cod}, ${dto.valoare}, ${moment}::timestamptz, NULL)`;
    const [m] = await this.prisma.$queryRaw<Masurare[]>`
      SELECT m.id::int AS id, m.pacient_id, pc.medic_id, p.cod, p.unitate,
             m.valoare::float8 AS valoare, m.masurat_la,
             CASE WHEN m.valoare < p.prag_min THEN 'SUB_PRAG'
                  WHEN m.valoare > p.prag_max THEN 'PESTE_PRAG' ELSE 'NORMAL' END AS stare,
             EXISTS (SELECT 1 FROM alarme a WHERE a.masuratoare_id = m.id) AS alarma
      FROM masuratori m
      JOIN parametri p ON p.id = m.parametru_id
      JOIN pacienti pc ON pc.id = m.pacient_id
      WHERE m.id = ${p_id}`;
    return m;
  } catch (e) {
    // mesajele din RAISE EXCEPTION (procedura, triggerul) ajung la client ca eroare 400
    const mesaj = e instanceof Error ? e.message : String(e);
    const raise = mesaj.match(/(Valoare [^`\n]*|Dispozitiv[^`\n]*)/);
    if (raise) throw new BadRequestException(raise[1]);
    // constrangerea ck_mas_timp: momentul masurarii nu poate fi in viitor
    if (mesaj.includes('ck_mas_timp')) {
      throw new BadRequestException('Momentul masurarii nu poate fi in viitor');
    }
    throw e;
  }
}
```

- `::int` și `::float8` convertesc `bigint` și `numeric` în tipuri care ajung în JSON ca numere (Lucrarea 4).
- Erorile ridicate de procedură și de triggere (`RAISE EXCEPTION`) ajung la Prisma ca eroare P2010 („Raw query failed”), cu mesajul bazei de date în text. Serviciul extrage mesajul și răspunde cu 400; fără `try/catch`, filtrul de excepții ar răspunde cu 500.
- `MasuratoriModule` se adaugă în `imports` din `app.module.ts`.

### Rezultat

```
POST /api/masuratori {"serie":"HM-CARD-0001","cod":"HR","valoare":131}   (fara antet)
401 {"message":"Cheie de dispozitiv invalida","error":"Unauthorized","statusCode":401}

POST /api/masuratori  x-device-key: cheie-dispozitive-dev  {"serie":"HM-CARD-0001","cod":"HR","valoare":131}
201 {"id":14955,"pacient_id":1,"medic_id":1,"cod":"HR","unitate":"bpm","valoare":131,
     "masurat_la":"2026-12-10T15:18:18.804Z","stare":"PESTE_PRAG","alarma":true}

{"serie":"HM-CARD-0001","cod":"HR","valoare":400}
400 {"message":"Valoare 400.00 bpm imposibila pentru HR, domeniu [20.00 - 250.00]",...}

{"serie":"XX","cod":"HR","valoare":70}
400 {"message":"Dispozitiv necunoscut: XX",...}

{"serie":"HM-CARD-0001","cod":"TEMP","valoare":37}
400 {"message":"Dispozitivul HM-CARD-0001 nu masoara parametrul TEMP",...}

{"serie":"HM-CARD-0001","cod":"HR","valoare":72,"moment":"2027-01-15T08:30:00.000Z"}
400 {"message":"Momentul masurarii nu poate fi in viitor",...}

{"serie":"x';DROP TABLE x;--","cod":"HR","valoare":70}
400 {"message":"Dispozitiv necunoscut: x';DROP TABLE x;--",...}
```

Ultima cerere este o încercare de SQL injection. Textul a fost tratat ca o serie de dispozitiv, nu ca o comandă SQL.

> [!NOTE]
> Constrângerea `ck_mas_timp` din Anexa A permite un moment de măsurare cel mult 5 minute în viitor, față de ceasul bazei de date. Ceasurile dispozitivelor nu sunt perfect sincronizate, de aceea există toleranța de 5 minute.

## 6.5 Simulatorul trimite valorile la server

### Teorie

Node.js are funcția **`fetch`**, care trimite cereri HTTP, fără pachete suplimentare. Ea întoarce un `Promise`, adică un rezultat care vine mai târziu. O funcție `async` apelată **fără `await`** pornește trimiterea și nu așteaptă răspunsul: simulatorul generează valorile în ritmul lui, chiar dacă serverul răspunde încet.

### În proiect

`simulator/src/http-sender.ts`:

```typescript
// Trimite valorile catre API prin HTTP POST, cu cheia dispozitivului in antet.
export class HttpSender {
  private trimise = 0;
  private erori = 0;

  constructor(
    private readonly url: string,
    private readonly cheie: string,
  ) {}

  async trimite(v: SensorValue): Promise<void> {
    try {
      const r = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-device-key': this.cheie },
        body: JSON.stringify(v),
      });
      if (!r.ok) {
        this.erori++;
        const corp = (await r.json().catch(() => ({}))) as { message?: string };
        console.error(`  ! ${r.status} ${corp.message ?? r.statusText}`);
        return;
      }
      this.trimise++;
      const m = (await r.json()) as { stare: string; alarma: boolean };
      if (m.alarma) console.log(`  ALARMA ${m.stare}: ${v}`);
    } catch (e) {
      // serverul nu raspunde: nu oprim simulatorul, doar raportam
      this.erori++;
      console.error(`  ! serverul nu raspunde (${(e as Error).message})`);
    }
  }

  get statistica() {
    return { trimise: this.trimise, erori: this.erori };
  }
}
```

`JSON.stringify(v)` folosește metoda `toJSON` a clasei `SensorValue` (Lucrarea 2), care produce exact corpul așteptat de API: `{serie, cod, valoare, moment}`. Programul principal (`simulator/src/index.ts`) pornește trei dispozitive:

```typescript
// Configurarea: adresa API-ului si cheia dispozitivelor (variabile de mediu).
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const CHEIE = process.env.DEVICE_KEY ?? 'cheie-dispozitive-dev';
const PERIOADA = Number(process.env.PERIOADA_MS ?? 5000);

// Dispozitivele simulate: seriile trebuie sa existe in tabela "dispozitive".
const dispozitive = [
  new PumpSensorValues(
    'HM-CARD-0001',
    [SensorType.HeartRate, SensorType.SystolicPressure, SensorType.DiastolicPressure, SensorType.OxygenSaturation],
    PERIOADA,
  ),
  new PumpSensorValues('HM-CARD-0002', [SensorType.HeartRate, SensorType.OxygenSaturation], PERIOADA),
  new PumpSensorValues('HM-THERM-001', [SensorType.SkinTemperature], PERIOADA * 2),
];

const sender = new HttpSender(`${API}/masuratori`, CHEIE);
for (const d of dispozitive) {
  d.on('valoare', (v) => {
    console.log(v.toString());
    void sender.trimite(v);
  });
  d.startPumping();
}
console.log(`Simulator pornit: ${dispozitive.length} dispozitive, perioada ${PERIOADA} ms, API ${API}`);

// Ctrl+C: oprim ceasurile si afisam statistica
process.on('SIGINT', () => {
  dispozitive.forEach((d) => d.stopPumping());
  console.log('\nSimulator oprit.', sender.statistica);
  process.exit(0);
});
```

`void` marchează explicit că rezultatul lui `trimite` nu este așteptat.

### Rezultat

Cu serverul pornit (`npm run start:dev` în `api/`), în alt terminal:

```powershell
cd simulator
$env:PERIOADA_MS = 1000; npm start
```

```
Simulator pornit: 3 dispozitive, perioada 1000 ms, API http://localhost:3000/api
17:15:08 HM-CARD-0001  HR      83
17:15:08 HM-CARD-0001  BP_SYS  136
17:15:08 HM-CARD-0001  BP_DIA  85
17:15:08 HM-CARD-0001  SPO2    97
17:15:09 HM-CARD-0002  HR      80
17:15:09 HM-CARD-0002  SPO2    98
17:15:09 HM-THERM-001  TEMP    37.7
...
17:16:50 HM-CARD-0001  BP_DIA  101
  ALARMA PESTE_PRAG: 17:16:50 HM-CARD-0001  BP_DIA  101
```

În aproape două minute, simulatorul a adăugat 785 de măsurători în baza de date. Cu serverul oprit, simulatorul continuă:

```
Simulator pornit: 3 dispozitive, perioada 2000 ms, API http://localhost:3000/api
17:17:24 HM-CARD-0001  HR      76
...
  ! serverul nu raspunde (fetch failed)
```

## Testează

```powershell
cd api
npm test                    # testele e2e, pe baza de date din .env (conectat ca hm_app)
cd ..\simulator
npm test                    # testele simulatorului, cu fetch simulat
cd ..
node tests/ruleaza.mjs      # toate testele, pe baza de test separata
```

- **Testele e2e noi:** cheia lipsă (401); o măsurătoare cu alarmă și una normală (201); valoarea imposibilă, dispozitivul necunoscut, parametrul nemăsurat, momentul din viitor (400).
- **Testele `HttpSender`:** înlocuiesc funcția `fetch` cu una simulată (`vi.stubGlobal`) și verifică cererea trimisă, un răspuns 400 și serverul oprit.
- **`tests/db/08_drepturi_api.sql`:** verifică drepturile lui `hm_app` și apelează procedura ca `hm_app`.
- **Mediul de test:** de la această etapă, `tests/ruleaza.mjs` conectează serverul ca `hm_app`.

```
Aplicatia simulator/:
  [OK]   npm test
         Test Files  2 passed (2)
         Tests  11 passed (11)
Aplicatia api/:
  [OK]   npm test
         Test Files  1 passed (1)
         Tests  17 passed (17)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Rulați scriptul `08_drepturi_api.sql` adaptat variantei voastre, apoi conectați API-ul cu utilizatorul `hm_app`, nu cu `postgres`.
> - Implementați `POST /api/masuratori` și trimiteți valori din simulator. Verificați în psql că apar măsurători și alarme noi.
> - Testați toate erorile: cheie lipsă (401), valoare imposibilă, dispozitiv necunoscut, parametru nemăsurat (400).
> - Opriți serverul cât timp simulatorul rulează. Ce se întâmplă? Ce valori se pierd? Propuneți o soluție (de exemplu, o coadă locală retrimisă la reconectare).

> [!IMPORTANT]
> Simulatorul trimite valori care ajung în baza de date prin API; API-ul rulează cu `hm_app`.

Soluția temei, cu o coadă locală verificată prin teste: [`solutii/06-ingestia-masuratorilor.md`](../solutii/06-ingestia-masuratorilor.md).

## Lucrează singur

Pornind de la `etapa-06`, scrie `GET /api/pacienti/:id/ultimele`: ultima valoare a fiecărui parametru al pacientului, din view-ul `v_ultima_masurare` (Anexa A), cu `$queryRaw`. Compari cu `git diff etapa-06 etapa-07 -- api/src`.

## Întrebări de verificare

1. De ce procedura este `SECURITY DEFINER`? Ce drepturi are acum `hm_app` asupra tabelei `masuratori`?

<details>
<summary>Răspuns</summary>

O procedură `SECURITY DEFINER` rulează cu drepturile **proprietarului** ei, nu ale celui care o apelează. Astfel, `hm_app` poate adăuga măsurători **doar prin procedură**, care verifică dispozitivul și parametrul. Triggerul de alarmă, declanșat de `INSERT`-ul din procedură, rulează și el cu drepturile proprietarului, deci poate scrie în `alarme`, deși `hm_app` nu mai are acest drept. Fără `SECURITY DEFINER`, apelul ar eșua cu „permission denied for table masuratori”, pentru că `INSERT` a fost revocat.

Asupra tabelei `masuratori`, `hm_app` are acum doar **`SELECT`**: nu poate insera direct, nu poate modifica și nu poate șterge măsurători. Testul `tests/db/08_drepturi_api.sql` verifică exact aceste drepturi.

</details>

2. De ce dispozitivele se autentifică cu o cheie și nu cu cont și parolă?

<details>
<summary>Răspuns</summary>

Un dispozitiv nu este o persoană: nu introduce o parolă, nu are un rol în clinică și nu are nevoie de sesiune sau de token cu expirare. Are nevoie de o singură operație, trimiterea valorilor. Pentru ea, o cheie trimisă în antet (`x-device-key`) este suficientă și simplu de implementat în firmware. Cheia se poate revoca separat de conturile oamenilor. În sistemele reale, fiecare dispozitiv are cheia lui (sau un certificat), ca un dispozitiv compromis să poată fi blocat fără să le afecteze pe celelalte. În aplicația de laborator, cheia comună este o simplificare.

</details>

3. Cum vă protejează parametrii din `$queryRaw` de SQL injection?

<details>
<summary>Răspuns</summary>

Valorile scrise în `${…}` nu sunt lipite în textul comenzii SQL. Prisma trimite serverului comanda cu marcaje (`$1`, `$2`, …) și, separat, valorile. Serverul analizează comanda înainte de a primi valorile, deci o valoare nu poate schimba structura comenzii. În secțiunea 6.4, textul `x';DROP TABLE x;--` a fost tratat ca o serie de dispozitiv (inexistentă), nu ca SQL. Protecția dispare dacă textul comenzii este construit prin concatenare sau cu `$queryRawUnsafe`.

</details>

4. Din temă: ce se întâmplă dacă serverul este oprit cât timp simulatorul rulează? Ce valori se pierd?

<details>
<summary>Răspuns</summary>

Simulatorul continuă să genereze valori, iar fiecare trimitere eșuează. `fetch` aruncă o eroare de conexiune, iar `HttpSender` afișează „serverul nu răspunde” și crește contorul de erori, fără să oprească programul. **Toate valorile generate cât timp serverul este oprit se pierd**: nu sunt păstrate nicăieri.

Soluția este o **coadă locală**. Valorile care nu au putut fi trimise se păstrează (în memorie sau, mai sigur, într-un fișier) și se retrimit, în ordine, la reconectare. Fiecare valoare are momentul măsurării (`moment`), deci ordinea în timp se păstrează. Pentru a evita salvarea dublă (o confirmare pierdută pe drum), serverul ar trebui să refuze duplicatele, printr-o constrângere `UNIQUE` pe dispozitiv, parametru și moment. Soluția completă este în Anexa B.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-05 etapa-06 --stat
```

- Apare `sql/08_drepturi_api.sql`: procedura cu `p_id` și `SECURITY DEFINER`, drepturile lui `hm_app`.
- Apare modulul `api/src/masuratori/` (guard, DTO, serviciu, controller); `api/.env.example` folosește `hm_app`.
- Simulatorul are `src/http-sender.ts`, iar `src/index.ts` trimite valorile la server.
- Testele noi: e2e pentru ingestie, `simulator/test/http-sender.test.ts`, `tests/db/08_drepturi_api.sql`, `tests/structura/06_ingestie.test.mjs`.
