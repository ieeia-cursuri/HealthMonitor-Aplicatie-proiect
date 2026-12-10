import {
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Utilizator, type UtilizatorCurent } from '../auth/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Alarmele neconfirmate (view-ul v_alarme_active) si confirmarea lor de catre medicul curant.
@Injectable()
export class AlarmeService {
  constructor(private readonly prisma: PrismaService) {}

  // medicul vede doar alarmele pacientilor lui; administratorul le vede pe toate
  active(u: UtilizatorCurent) {
    const medic = u.rol === 'MEDIC' ? u.medic_id : null;
    return this.prisma.$queryRaw`
      SELECT alarma_id::int AS id, tip, generata_la, pacient_id, pacient, medic_id,
             cod, unitate, valoare::float8 AS valoare,
             prag_min::float8 AS prag_min, prag_max::float8 AS prag_max, masurat_la
      FROM v_alarme_active
      WHERE ${medic}::int IS NULL OR medic_id = ${medic}::int
      ORDER BY generata_la DESC
      LIMIT 100`;
  }

  async confirma(id: number, u: UtilizatorCurent) {
    if (u.rol !== 'MEDIC') throw new ForbiddenException('Doar un medic poate confirma alarme');
    const alarma = await this.prisma.alarme.findUnique({
      where: { id },
      include: { masuratori: { include: { pacienti: true } } },
    });
    if (!alarma) throw new NotFoundException(`Alarma ${id} nu exista`);
    if (alarma.masuratori.pacienti.medic_id !== u.medic_id) {
      throw new ForbiddenException('Pacientul nu este in grija dumneavoastra');
    }
    // conditia "confirmata_la IS NULL" in UPDATE: doua confirmari simultane nu reusesc amandoua
    const confirmata_la = new Date();
    const { count } = await this.prisma.alarme.updateMany({
      where: { id, confirmata_la: null },
      data: { confirmata_de: u.medic_id, confirmata_la },
    });
    if (count === 0) throw new ConflictException(`Alarma ${id} a fost deja confirmata`);
    return { id, confirmata_la };
  }
}

@ApiTags('alarme')
@ApiBearerAuth()
@Controller('alarme')
export class AlarmeController {
  constructor(private readonly alarme: AlarmeService) {}

  @Get()
  active(@Utilizator() u: UtilizatorCurent) {
    return this.alarme.active(u);
  }

  @Patch(':id/confirma')
  @HttpCode(200)
  confirma(@Param('id', ParseIntPipe) id: number, @Utilizator() u: UtilizatorCurent) {
    return this.alarme.confirma(id, u);
  }
}

@Module({
  controllers: [AlarmeController],
  providers: [AlarmeService],
})
export class AlarmeModule {}
