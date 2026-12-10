// src/index.ts (varianta lucrarii 2)
import { PumpSensorValues } from './pump-sensor-values.js';
import { SensorType } from './sensor-type.js';

const pompa = new PumpSensorValues('HM-CARD-0001', [SensorType.HeartRate, SensorType.OxygenSaturation], 2000);
pompa.on('valoare', (v) => console.log(v.toString()));
pompa.startPumping();

// oprim simulatorul dupa 20 de secunde
setTimeout(() => pompa.stopPumping(), 20_000);
