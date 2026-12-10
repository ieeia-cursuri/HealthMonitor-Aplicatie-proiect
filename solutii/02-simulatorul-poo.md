## B.2 Lucrarea 2 – Simulatorul de senzori

**Senzorii variantei.** Enumerarea primește codurile noi, fiecare cu profilul lui de simulare. Datorită tipului `Record<SensorType, ProfilSenzor>`, compilatorul cere un profil pentru fiecare senzor nou. Pragurile normale (aceleași ca în tabela `parametri`), necesare contorului de valori anormale și episodului de criză, stau într-un al doilea tabel, `PRAGURI`.

`src/sensor-type.ts`:

```typescript
// Tipurile de senzori pe care le poate simula programul.
// Valorile enumerarii sunt chiar codurile parametrilor din baza de date.
export enum SensorType {
  HeartRate = 'HR',
  SystolicPressure = 'BP_SYS',
  DiastolicPressure = 'BP_DIA',
  OxygenSaturation = 'SPO2',
  SkinTemperature = 'TEMP',
  Glucose = 'GLU',               // varianta "diabet": glicemie (mg/dL)
  RespiratoryRate = 'RR',        // varianta "respirator": frecventa respiratorie (resp/min)
}

export interface ProfilSenzor {
  medie: number;
  amplitudine: number;
  zgomot: number;
  zecimale: number;
  min: number;
  max: number;
}

export const PROFILURI: Record<SensorType, ProfilSenzor> = {
  [SensorType.HeartRate]: { medie: 75, amplitudine: 8, zgomot: 6, zecimale: 0, min: 30, max: 200 },
  [SensorType.SystolicPressure]: { medie: 120, amplitudine: 10, zgomot: 8, zecimale: 0, min: 70, max: 220 },
  [SensorType.DiastolicPressure]: { medie: 78, amplitudine: 6, zgomot: 5, zecimale: 0, min: 40, max: 140 },
  [SensorType.OxygenSaturation]: { medie: 97, amplitudine: 1, zgomot: 1, zecimale: 0, min: 70, max: 100 },
  [SensorType.SkinTemperature]: { medie: 36.7, amplitudine: 0.3, zgomot: 0.2, zecimale: 1, min: 34, max: 41 },
  [SensorType.Glucose]: { medie: 110, amplitudine: 20, zgomot: 12, zecimale: 0, min: 30, max: 500 },
  [SensorType.RespiratoryRate]: { medie: 16, amplitudine: 1, zgomot: 2, zecimale: 0, min: 4, max: 60 },
};

// Intervalul normal al fiecarui parametru (aceleasi valori ca in tabela "parametri").
export const PRAGURI: Record<SensorType, { min: number; max: number }> = {
  [SensorType.HeartRate]: { min: 60, max: 100 },
  [SensorType.SystolicPressure]: { min: 90, max: 140 },
  [SensorType.DiastolicPressure]: { min: 60, max: 90 },
  [SensorType.OxygenSaturation]: { min: 94, max: 100 },
  [SensorType.SkinTemperature]: { min: 36.1, max: 37.5 },
  [SensorType.Glucose]: { min: 70, max: 140 },
  [SensorType.RespiratoryRate]: { min: 12, max: 20 },
};

// O valoare este anormala daca iese din intervalul normal al parametrului.
export const esteAnormala = (tip: SensorType, valoare: number): boolean =>
  valoare < PRAGURI[tip].min || valoare > PRAGURI[tip].max;
```

**Al doilea abonat.** Contorul este o clasă separată. Metoda `inregistreaza` este o funcție săgeată, deci poate fi dată direct ca handler fără să piardă legătura cu `this`.

`src/contor-anormale.ts`:

```typescript
import { esteAnormala } from './sensor-type.js';
import { SensorValue } from './sensor-value.js';

// Al doilea abonat la evenimentul "valoare": numara valorile anormale
// si afiseaza un rezumat la fiecare "laFiecare" valori primite.
export class ContorAnormale {
  private total = 0;
  private anormale = 0;
  private readonly peParametru = new Map<string, number>();

  constructor(private readonly laFiecare = 10) {}

  // functie sageata: poate fi data direct la on('valoare', ...) fara sa pierdem "this"
  readonly inregistreaza = (v: SensorValue): void => {
    this.total++;
    if (esteAnormala(v.type, v.value)) {
      this.anormale++;
      this.peParametru.set(v.type, (this.peParametru.get(v.type) ?? 0) + 1);
    }
    if (this.total % this.laFiecare === 0) console.log(`   [rezumat] ${this.rezumat}`);
  };

  get rezumat(): string {
    const detalii = [...this.peParametru].map(([cod, n]) => `${cod}: ${n}`).join(', ');
    return `${this.anormale} anormale din ${this.total} valori${detalii ? ` (${detalii})` : ''}`;
  }

  get numar() {
    return { total: this.total, anormale: this.anormale };
  }
}
```

**Episodul de criză.** `PumpSensorValues` primește o metodă `criza(durataMs)`, un eveniment nou (`criza`) și o ramură în generarea valorilor. Temporizatorul crizei se oprește și el în `stopPumping`.

`src/pump-sensor-values.ts`:

```typescript
import { EventEmitter } from 'node:events';
import { PRAGURI, PROFILURI, SensorType } from './sensor-type.js';
import { SensorValue } from './sensor-value.js';

interface Evenimente {
  valoare: [SensorValue];
  criza: [activa: boolean];
}

export class PumpSensorValues extends EventEmitter<Evenimente> {
  private timer?: NodeJS.Timeout;
  private crizaPanaLa = 0;            // momentul (ms) pana la care dispozitivul este "in criza"
  private timerCriza?: NodeJS.Timeout;

  constructor(
    public readonly serie: string,
    private readonly senzori: SensorType[],
    private readonly perioadaMs: number,
    private readonly probAnomalie = 0.05,
  ) {
    super();
    if (perioadaMs < 100) throw new RangeError('Perioada minima este de 100 ms');
  }

  get ruleaza(): boolean {
    return this.timer !== undefined;
  }

  startPumping(): void {
    if (this.ruleaza) return;
    this.timer = setInterval(() => this.genereaza(), this.perioadaMs);
  }

  stopPumping(): void {
    clearInterval(this.timer);
    clearTimeout(this.timerCriza);
    this.timer = undefined;
    this.crizaPanaLa = 0;
  }

  // Episod de criza: timp de "durataMs", dispozitivul trimite doar valori anormale.
  criza(durataMs = 30_000): void {
    clearTimeout(this.timerCriza);
    this.crizaPanaLa = Date.now() + durataMs;
    this.emit('criza', true);
    this.timerCriza = setTimeout(() => this.emit('criza', false), durataMs);
  }

  get inCriza(): boolean {
    return Date.now() < this.crizaPanaLa;
  }

  private genereaza(): void {
    const acum = new Date();
    for (const tip of this.senzori) {
      this.emit('valoare', new SensorValue(this.serie, tip, this.valoareSimulata(tip, acum), acum));
    }
  }

  private valoareSimulata(tip: SensorType, t: Date): number {
    const p = PROFILURI[tip];
    if (this.inCriza) {
      // in afara intervalului normal cu 10-40% din latimea lui: peste maxim (sub minim la SpO2)
      const n = PRAGURI[tip];
      const abatere = (n.max - n.min) * (0.1 + 0.3 * Math.random());
      const v = tip === SensorType.OxygenSaturation ? n.min - abatere : n.max + abatere;
      return Number(Math.min(Math.max(v, p.min), p.max).toFixed(p.zecimale));
    }
    const ora = t.getHours() + t.getMinutes() / 60;
    let v = p.medie + p.amplitudine * Math.sin((2 * Math.PI * (ora - 9)) / 24) + p.zgomot * (2 * Math.random() - 1);
    if (Math.random() < this.probAnomalie) {
      v += (Math.random() < 0.5 ? -1 : 1) * 4 * p.zgomot;
    }
    v = Math.min(Math.max(v, p.min), p.max);
    return Number(v.toFixed(p.zecimale));
  }
}
```

**Programul principal** are trei dispozitive cu perioade diferite, doi abonați și comenzi de la tastatură. Numărul sau seria unui dispozitiv pornește o criză de 30 de secunde.

`src/index.ts`:

```typescript
// src/index.ts (varianta temei din lucrarea 2): trei dispozitive, doi abonati, episod de criza
import { createInterface } from 'node:readline';
import { ContorAnormale } from './contor-anormale.js';
import { PumpSensorValues } from './pump-sensor-values.js';
import { SensorType } from './sensor-type.js';

const dispozitive = [
  new PumpSensorValues('HM-CARD-0001', [SensorType.HeartRate, SensorType.SystolicPressure, SensorType.DiastolicPressure], 2000),
  new PumpSensorValues('HM-CARD-0002', [SensorType.HeartRate, SensorType.OxygenSaturation], 3000),
  new PumpSensorValues('HM-THERM-001', [SensorType.SkinTemperature], 5000),
];
const contor = new ContorAnormale(10);

for (const d of dispozitive) {
  d.on('valoare', (v) => console.log(v.toString()));   // abonatul 1: consola
  d.on('valoare', contor.inregistreaza);               // abonatul 2: contorul
  d.on('criza', (activa) => console.log(`*** ${d.serie}: criza ${activa ? 'INCEPE' : 's-a terminat'}`));
  d.startPumping();
}

// comenzi de la tastatura: seria unui dispozitiv (sau numarul lui, 1-3) porneste o criza de 30 s
const rl = createInterface({ input: process.stdin });
rl.on('line', (linie) => {
  const t = linie.trim();
  const d = dispozitive.find((x, i) => x.serie === t || String(i + 1) === t);
  if (d) d.criza(30_000);
  else if (t === 'q') opreste();
  else console.log('Comenzi: 1-3 sau seria dispozitivului = criza de 30 s; q = iesire');
});

function opreste() {
  dispozitive.forEach((d) => d.stopPumping());
  rl.close();
  console.log('Simulator oprit.', contor.rezumat);
}
process.on('SIGINT', opreste);

// oprire automata (doar pentru demonstratie / testare): SIMULARE_MS=20000
if (process.env.SIMULARE_MS) setTimeout(opreste, Number(process.env.SIMULARE_MS));
```

Rulare (`npx tsx src/index.ts`, apoi tasta `1` și Enter): primul dispozitiv intră în criză, iar contorul arată rezumatul.

```
*** HM-CARD-0001: criza INCEPE
16:44:46 HM-CARD-0001  HR      106
16:44:46 HM-CARD-0001  BP_SYS  156
16:44:46 HM-CARD-0001  BP_DIA  95
16:44:47 HM-CARD-0002  HR      83
16:44:47 HM-CARD-0002  SPO2    97
16:44:48 HM-CARD-0001  HR      114
16:44:48 HM-CARD-0001  BP_SYS  146
16:44:48 HM-CARD-0001  BP_DIA  102
16:44:49 HM-THERM-001  TEMP    37
16:44:50 HM-CARD-0002  HR      79
   [rezumat] 6 anormale din 10 valori (HR: 2, BP_SYS: 2, BP_DIA: 2)
...
```
