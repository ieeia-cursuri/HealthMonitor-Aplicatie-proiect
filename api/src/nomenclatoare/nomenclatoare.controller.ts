import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';

// Nomenclatoarele (medicii, parametrii) sunt simple citiri: controllerul
// foloseste direct PrismaService, fara un serviciu propriu.
@ApiTags('nomenclatoare')
@ApiBearerAuth()
@Controller()
export class NomenclatoareController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('medici')
  medici() {
    return this.prisma.medici.findMany({ orderBy: { nume: 'asc' } });
  }

  @Get('parametri')
  async parametri() {
    const lista = await this.prisma.parametri.findMany({
      orderBy: { cod: 'asc' },
    });
    // Decimal -> number, ca in JSON sa ajunga numere, nu siruri de caractere
    return lista.map((p) => ({
      ...p,
      val_min_fizic: Number(p.val_min_fizic),
      val_max_fizic: Number(p.val_max_fizic),
      prag_min: Number(p.prag_min),
      prag_max: Number(p.prag_max),
    }));
  }
}
