// src/index.ts (varianta lucrarii 6): valorile pleaca la server, prin HTTP
import { HttpSender } from './http-sender.js';
import { PumpSensorValues } from './pump-sensor-values.js';
import { SensorType } from './sensor-type.js';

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
