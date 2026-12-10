// src/parametri/parametri.service.ts (varianta lucrarii 3)
import { Injectable, NotFoundException } from '@nestjs/common';

export interface Parametru {
  cod: string;
  denumire: string;
  unitate: string;
}

@Injectable()
export class ParametriService {
  // parametrii variantei (aici: profilul cardiac); in lucrarea 4 vin din baza de date
  private readonly parametri: Parametru[] = [
    { cod: 'HR', denumire: 'Puls', unitate: 'bpm' },
    {
      cod: 'BP_SYS',
      denumire: 'Tensiune arteriala sistolica',
      unitate: 'mmHg',
    },
    {
      cod: 'BP_DIA',
      denumire: 'Tensiune arteriala diastolica',
      unitate: 'mmHg',
    },
    { cod: 'SPO2', denumire: 'Saturatie oxigen', unitate: '%' },
    { cod: 'TEMP', denumire: 'Temperatura corporala', unitate: '°C' },
  ];

  lista(): Parametru[] {
    return this.parametri;
  }

  // codul se cauta fara sa conteze literele mari sau mici
  unul(cod: string): Parametru {
    const p = this.parametri.find((x) => x.cod === cod.toUpperCase());
    if (!p) throw new NotFoundException(`Parametrul ${cod} nu exista`);
    return p;
  }
}
