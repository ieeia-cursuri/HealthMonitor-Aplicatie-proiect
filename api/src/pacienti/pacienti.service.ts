import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePacientDto, ListaPacientiQuery, UpdatePacientDto } from './dto/pacient.dto.js';

// Logica modulului de pacienti: datele vin din baza de date, prin Prisma.
@Injectable()
export class PacientiService {
  constructor(private readonly prisma: PrismaService) {}

  // o pagina din lista, cu cautare dupa nume, prenume sau inceputul CNP-ului
  async lista(q: ListaPacientiQuery) {
    const where: Prisma.pacientiWhereInput = {
      ...(q.cautare && {
        OR: [
          { nume: { contains: q.cautare, mode: 'insensitive' } },
          { prenume: { contains: q.cautare, mode: 'insensitive' } },
          { cnp: { startsWith: q.cautare } },
        ],
      }),
    };
    // doua interogari in aceeasi tranzactie: pagina curenta si numarul total
    const [date, total] = await this.prisma.$transaction([
      this.prisma.pacienti.findMany({
        where,
        orderBy: [{ nume: 'asc' }, { prenume: 'asc' }],
        skip: (q.pagina - 1) * q.pe_pagina,
        take: q.pe_pagina,
        include: { medici: { select: { nume: true, prenume: true } } },
      }),
      this.prisma.pacienti.count({ where }),
    ]);
    return { date, total, pagina: q.pagina, pe_pagina: q.pe_pagina };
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

  creeaza(dto: CreatePacientDto) {
    return this.prisma.pacienti.create({
      data: { ...dto, data_nasterii: new Date(dto.data_nasterii) },
    });
  }

  async modifica(id: number, dto: UpdatePacientDto) {
    await this.unul(id); // 404 daca nu exista
    return this.prisma.pacienti.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.data_nasterii && {
          data_nasterii: new Date(dto.data_nasterii),
        }),
      },
    });
  }

  async sterge(id: number) {
    await this.prisma.pacienti.delete({ where: { id } }); // P2025 -> 404 (filtrul de exceptii)
  }
}
