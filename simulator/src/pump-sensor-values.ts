import { EventEmitter } from 'node:events';
import { PROFILURI, SensorType } from './sensor-type.js';
import { SensorValue } from './sensor-value.js';

// Evenimentele emise de clasa (tipizate, ca editorul sa ne ajute).
interface Evenimente {
  valoare: [SensorValue];
}

// Simuleaza un dispozitiv: la fiecare "perioada" genereaza cate o valoare
// pentru fiecare senzor si o anunta prin evenimentul "valoare".
export class PumpSensorValues extends EventEmitter<Evenimente> {
  private timer?: NodeJS.Timeout;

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
    this.timer = undefined;
  }

  private genereaza(): void {
    const acum = new Date();
    for (const tip of this.senzori) {
      this.emit('valoare', new SensorValue(this.serie, tip, this.valoareSimulata(tip, acum), acum));
    }
  }

  // medie + variatie zilnica (sinus) + zgomot; rar, o anomalie
  private valoareSimulata(tip: SensorType, t: Date): number {
    const p = PROFILURI[tip];
    const ora = t.getHours() + t.getMinutes() / 60;
    let v = p.medie + p.amplitudine * Math.sin((2 * Math.PI * (ora - 9)) / 24) + p.zgomot * (2 * Math.random() - 1);
    if (Math.random() < this.probAnomalie) {
      v += (Math.random() < 0.5 ? -1 : 1) * 4 * p.zgomot;
    }
    v = Math.min(Math.max(v, p.min), p.max);
    return Number(v.toFixed(p.zecimale));
  }
}
