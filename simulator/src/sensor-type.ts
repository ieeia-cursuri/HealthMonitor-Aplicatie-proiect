// Tipurile de senzori pe care le poate simula programul.
// Valorile enumerarii sunt chiar codurile parametrilor din baza de date.
export enum SensorType {
  HeartRate = 'HR',
  SystolicPressure = 'BP_SYS',
  DiastolicPressure = 'BP_DIA',
  OxygenSaturation = 'SPO2',
  SkinTemperature = 'TEMP',
}

// Profilul de simulare al fiecarui senzor: valoarea medie, amplitudinea
// variatiei zilnice, zgomotul si numarul de zecimale.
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
};
