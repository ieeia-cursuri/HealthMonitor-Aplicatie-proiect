## B.6 Lucrarea 6 – Ingestia măsurătorilor

**Conectarea cu `hm_app`.** După rularea scriptului `sql/08_drepturi_api.sql`, în `api/.env`:

```
DATABASE_URL="postgresql://hm_app:hm_app_parola@localhost:5432/healthmonitor"
```

Verificarea drepturilor, în psql, conectat ca `hm_app`: `INSERT INTO masuratori …` dă „permission denied for table masuratori”, iar `CALL sp_inregistreaza_masurare(…)` reușește (secțiunea 6.3).

**Erorile** (verificate; mesajele vin din guard, din DTO, din `RAISE EXCEPTION` și din constrângerea `ck_mas_timp`):

| Situație | Răspuns |
|---|---|
| fără antetul `x-device-key` | 401 Cheie de dispozitiv invalida |
| valoare imposibilă (HR = 400) | 400 Valoare 400.00 bpm imposibila pentru HR, domeniu [20.00 - 250.00] |
| dispozitiv necunoscut (`XX`) | 400 Dispozitiv necunoscut: XX |
| parametru nemăsurat (TEMP pe HM-CARD-0001) | 400 Dispozitivul HM-CARD-0001 nu masoara parametrul TEMP |
| valoare text (`"abc"`) | 400 valoare must be a number conforming to the specified constraints |
| moment din viitor | 400 Momentul masurarii nu poate fi in viitor |

**Serverul oprit.** Cu `HttpSender` din lecție, toate valorile generate cât timp serverul este oprit se pierd (Întrebarea 4). Soluția este o **coadă locală**:

- valorile pleacă în ordine, una câte una;
- la o eroare de rețea sau 5xx, coada se oprește și se reia după o pauză;
- o valoare respinsă cu 4xx nu se retrimite (ar fi respinsă din nou);
- coada are o limită, ca memoria simulatorului să nu crească la nesfârșit.

`simulator/src/http-sender-coada.ts`:

```typescript
import { SensorValue } from './sensor-value.js';

type Rezultat = 'trimisa' | 'respinsa' | 'server-indisponibil';

// Trimite valorile prin HTTP POST, pastrand ordinea. Daca serverul nu raspunde
// (eroare de retea sau 5xx), valorile raman intr-o coada locala si sunt
// retrimise, in ordine, cand serverul revine. O valoare respinsa cu 4xx
// (date gresite) nu se retrimite: ar fi respinsa din nou.
export class HttpSenderCuCoada {
  private readonly coada: SensorValue[] = [];
  private trimise = 0;
  private respinse = 0;
  private pierdute = 0;
  private ocupat = false;
  private reincercare?: NodeJS.Timeout;

  constructor(
    private readonly url: string,
    private readonly cheie: string,
    private readonly maxCoada = 10_000, // la depasire se pierd cele mai vechi valori
    private readonly pauzaMs = 5000, // intervalul dintre reincercari
  ) {}

  trimite(v: SensorValue): void {
    this.coada.push(v);
    if (this.coada.length > this.maxCoada) {
      this.coada.shift();
      this.pierdute++;
    }
    void this.goleste();
  }

  // o singura golire la un moment dat, ca valorile sa plece in ordine
  private async goleste(): Promise<void> {
    if (this.ocupat || this.reincercare) return;
    this.ocupat = true;
    try {
      while (this.coada.length > 0) {
        const rezultat = await this.posteaza(this.coada[0]);
        if (rezultat === 'server-indisponibil') {
          const n = this.coada.length;
          console.error(`  ! serverul nu raspunde; ${n} valori in coada, reincercare in ${this.pauzaMs / 1000} s`);
          this.reincercare = setTimeout(() => {
            this.reincercare = undefined;
            void this.goleste();
          }, this.pauzaMs);
          return;
        }
        this.coada.shift();
      }
    } finally {
      this.ocupat = false;
    }
  }

  private async posteaza(v: SensorValue): Promise<Rezultat> {
    try {
      const r = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-device-key': this.cheie },
        body: JSON.stringify(v),
        signal: AbortSignal.timeout(5000), // nu asteptam la nesfarsit un server blocat
      });
      if (r.status >= 500) return 'server-indisponibil';
      if (!r.ok) {
        this.respinse++;
        const corp = (await r.json().catch(() => ({}))) as { message?: string };
        console.error(`  ! ${r.status} ${corp.message ?? r.statusText} (${v})`);
        return 'respinsa';
      }
      this.trimise++;
      const m = (await r.json()) as { stare: string; alarma: boolean };
      if (m.alarma) console.log(`  ALARMA ${m.stare}: ${v}`);
      return 'trimisa';
    } catch {
      return 'server-indisponibil';
    }
  }

  // la oprire: oprim reincercarile (valorile ramase in coada se pierd)
  opreste(): void {
    clearTimeout(this.reincercare);
  }

  get statistica() {
    return { trimise: this.trimise, respinse: this.respinse, in_coada: this.coada.length, pierdute: this.pierdute };
  }
}
```

În `index.ts` se schimbă doar clasa (`new HttpSenderCuCoada(…)`), iar la Ctrl+C se apelează și `sender.opreste()`.

**Verificarea.** Testul următor (`simulator/test/coada.test.ts`) folosește ceasul simulat și un `fetch` simulat, care eșuează cât timp „serverul” este oprit:

```typescript
import { afterEach, expect, it, vi } from 'vitest';
import { HttpSenderCuCoada } from '../src/http-sender-coada.js';
import { SensorType } from '../src/sensor-type.js';
import { SensorValue } from '../src/sensor-value.js';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('serverul oprit, apoi repornit: toate valorile ajung, in ordine', async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let pornit = true;
  const primite: number[] = [];
  vi.stubGlobal('fetch', vi.fn(async (_u: string, o: RequestInit) => {
    if (!pornit) throw new TypeError('fetch failed');
    primite.push(JSON.parse(o.body as string).valoare);
    return new Response(JSON.stringify({ stare: 'NORMAL', alarma: false }), { status: 201 });
  }));
  const s = new HttpSenderCuCoada('http://x/api/masuratori', 'k', 10_000, 2000);
  const v = (n: number) => new SensorValue('HM-CARD-0001', SensorType.HeartRate, n);
  s.trimite(v(1)); await vi.advanceTimersByTimeAsync(10);
  pornit = false;
  for (let n = 2; n <= 6; n++) { s.trimite(v(n)); await vi.advanceTimersByTimeAsync(500); }
  expect(s.statistica.in_coada).toBe(5);
  pornit = true;
  await vi.advanceTimersByTimeAsync(2500);
  expect(primite).toEqual([1, 2, 3, 4, 5, 6]);
  expect(s.statistica).toEqual({ trimise: 6, respinse: 0, in_coada: 0, pierdute: 0 });
});

it('o valoare respinsa (400) nu se retrimite; coada plina pierde cele mai vechi', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'x' }), { status: 400 })));
  const s = new HttpSenderCuCoada('http://x/api/masuratori', 'k');
  s.trimite(new SensorValue('XX', SensorType.HeartRate, 70));
  await new Promise((r) => setTimeout(r, 20));
  expect(s.statistica).toEqual({ trimise: 0, respinse: 1, in_coada: 0, pierdute: 0 });

  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
  const p = new HttpSenderCuCoada('http://x/api/masuratori', 'k', 3, 60_000);
  for (let n = 1; n <= 5; n++) p.trimite(new SensorValue('HM-CARD-0001', SensorType.HeartRate, n));
  await new Promise((r) => setTimeout(r, 20));
  expect(p.statistica).toMatchObject({ in_coada: 3, pierdute: 2 });
  p.opreste();
});
```

```
 Test Files  1 passed (1)
      Tests  2 passed (2)
```

Primul test oprește serverul după prima valoare, trimite încă 5 valori (toate rămân în coadă), apoi repornește serverul. După pauza de reîncercare, toate cele 6 valori ajung, în ordine.

Limitele soluției:

- coada este în memorie, deci se pierde dacă se oprește simulatorul; o variantă sigură o scrie într-un fișier;
- dacă serverul a salvat valoarea, dar răspunsul s-a pierdut, valoarea se retrimite și apare de două ori. Pentru asta, baza de date ar trebui să refuze duplicatele (`UNIQUE` pe dispozitiv, parametru și moment), iar procedura să ignore conflictul (`ON CONFLICT DO NOTHING`).
