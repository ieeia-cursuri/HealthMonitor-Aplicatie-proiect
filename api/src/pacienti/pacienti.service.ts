// src/pacienti/pacienti.service.ts (varianta lucrarii 3)
import { Injectable, NotFoundException } from '@nestjs/common';

export interface Pacient {
  id: number;
  nume: string;
  prenume: string;
}

@Injectable()
export class PacientiService {
  private readonly pacienti: Pacient[] = [
    { id: 1, nume: 'Matei', prenume: 'Ion' },
    { id: 2, nume: 'Rusu', prenume: 'Elena' },
  ];

  lista(): Pacient[] {
    return this.pacienti;
  }

  unul(id: number): Pacient {
    const p = this.pacienti.find((x) => x.id === id);
    if (!p) throw new NotFoundException(`Pacientul ${id} nu exista`);
    return p;
  }
}
