import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// Logica modulului de pacienti: datele vin din baza de date, prin Prisma.
@Injectable()
export class PacientiService {
  constructor(private readonly prisma: PrismaService) {}

  lista() {
    return this.prisma.pacienti.findMany({ orderBy: { id: 'asc' } });
  }

  // fisa pacientului: medicul, dispozitivele (cu parametrii masurati) si consultatiile
  async unul(id: number) {
    const p = await this.prisma.pacienti.findUnique({
      where: { id },
      include: {
        medici: true,
        dispozitive: {
          include: { dispozitiv_parametri: { include: { parametri: true } } },
        },
        consultatii: { orderBy: { data_consultatie: 'desc' } },
      },
    });
    if (!p) throw new NotFoundException(`Pacientul ${id} nu exista`);
    return p;
  }
}
