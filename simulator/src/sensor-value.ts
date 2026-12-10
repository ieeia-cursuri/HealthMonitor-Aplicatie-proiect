import { SensorType } from './sensor-type.js';

// O valoare trimisa de un senzor: ce dispozitiv, ce marime, cat si cand.
export class SensorValue {
  constructor(
    public readonly serie: string,
    public readonly type: SensorType,
    public readonly value: number,
    public readonly timeStamp: Date = new Date(),
  ) {}

  toString(): string {
    const ora = this.timeStamp.toLocaleTimeString('ro-RO');
    return `${ora} ${this.serie.padEnd(13)} ${this.type.padEnd(7)} ${this.value}`;
  }

  // Corpul cererii HTTP asteptat de API (POST /api/masuratori)
  toJSON() {
    return { serie: this.serie, cod: this.type, valoare: this.value, moment: this.timeStamp.toISOString() };
  }
}
