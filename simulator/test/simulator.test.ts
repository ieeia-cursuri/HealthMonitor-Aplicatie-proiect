// Testele unitare ale simulatorului (lucrarea 2), cu Vitest.
// Ceasul este simulat (vi.useFakeTimers), deci testele nu asteapta secunde reale.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PumpSensorValues } from '../src/pump-sensor-values.js';
import { PROFILURI, SensorType } from '../src/sensor-type.js';
import { SensorValue } from '../src/sensor-value.js';

describe('SensorType', () => {
  it('valorile sunt codurile parametrilor din baza de date', () => {
    expect(Object.values(SensorType)).toEqual(['HR', 'BP_SYS', 'BP_DIA', 'SPO2', 'TEMP']);
  });

  it('fiecare senzor are un profil de simulare coerent', () => {
    for (const tip of Object.values(SensorType)) {
      const p = PROFILURI[tip];
      expect(p.min).toBeLessThan(p.medie);
      expect(p.medie).toBeLessThan(p.max);
    }
  });
});

describe('SensorValue', () => {
  it('toJSON produce corpul cererii POST /api/masuratori', () => {
    const v = new SensorValue('HM-CARD-0001', SensorType.HeartRate, 72, new Date('2027-01-15T08:30:00Z'));
    expect(JSON.parse(JSON.stringify(v))).toEqual({
      serie: 'HM-CARD-0001', cod: 'HR', valoare: 72, moment: '2027-01-15T08:30:00.000Z',
    });
  });

  it('fara moment, foloseste momentul curent', () => {
    const inainte = Date.now();
    const v = new SensorValue('HM-CARD-0001', SensorType.HeartRate, 72);
    expect(v.timeStamp.getTime()).toBeGreaterThanOrEqual(inainte);
  });
});

describe('PumpSensorValues', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refuza o perioada mai mica de 100 ms', () => {
    expect(() => new PumpSensorValues('X', [SensorType.HeartRate], 50)).toThrow(RangeError);
  });

  it('emite cate o valoare pentru fiecare senzor, la fiecare perioada', () => {
    const pompa = new PumpSensorValues('HM-CARD-0001', [SensorType.HeartRate, SensorType.OxygenSaturation], 1000);
    const primite: SensorValue[] = [];
    pompa.on('valoare', (v) => primite.push(v));

    pompa.startPumping();
    expect(pompa.ruleaza).toBe(true);
    vi.advanceTimersByTime(3000);                 // 3 perioade
    expect(primite).toHaveLength(6);
    expect(primite.map((v) => v.type).slice(0, 2)).toEqual(['HR', 'SPO2']);

    pompa.stopPumping();
    expect(pompa.ruleaza).toBe(false);
    vi.advanceTimersByTime(5000);                 // dupa oprire nu mai vine nimic
    expect(primite).toHaveLength(6);
  });

  it('valorile raman in domeniul profilului si au zecimalele cerute', () => {
    const pompa = new PumpSensorValues('HM-THERM-001', [SensorType.SkinTemperature], 100, 1); // doar anomalii
    const valori: number[] = [];
    pompa.on('valoare', (v) => valori.push(v.value));
    pompa.startPumping();
    vi.advanceTimersByTime(100 * 200);
    pompa.stopPumping();
    const p = PROFILURI[SensorType.SkinTemperature];
    for (const x of valori) {
      expect(x).toBeGreaterThanOrEqual(p.min);
      expect(x).toBeLessThanOrEqual(p.max);
      expect(Number(x.toFixed(1))).toBe(x);
    }
  });

  it('startPumping de doua ori nu porneste doua ceasuri', () => {
    const pompa = new PumpSensorValues('X', [SensorType.HeartRate], 1000);
    let n = 0;
    pompa.on('valoare', () => n++);
    pompa.startPumping();
    pompa.startPumping();
    vi.advanceTimersByTime(1000);
    pompa.stopPumping();
    expect(n).toBe(1);
  });
});
