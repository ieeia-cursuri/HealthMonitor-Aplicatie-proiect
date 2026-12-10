import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MasurareNouaDto } from './dto/masurare-noua.dto.js';

// Masuratoarea inregistrata, asa cum o primeste clientul.
export interface Masurare {
  id: number;
  pacient_id: number;
  medic_id: number;
  cod: string;
  unitate: string;
  valoare: number;
  masurat_la: Date;
  stare: 'SUB_PRAG' | 'NORMAL' | 'PESTE_PRAG';
  alarma: boolean;
}

@Injectable()
export class MasuratoriService {
  constructor(private readonly prisma: PrismaService) {}

  async inregistreaza(dto: MasurareNouaDto): Promise<Masurare> {
    // daca dispozitivul nu trimite momentul masurarii, se foloseste ceasul bazei de date
    const moment = dto.moment ? new Date(dto.moment) : null;
    try {
      // procedura intoarce id-ul masuratorii in parametrul INOUT p_id
      const [{ p_id }] = await this.prisma.$queryRaw<{ p_id: bigint }[]>`
        CALL sp_inregistreaza_masurare(${dto.serie}, ${dto.cod}, ${dto.valoare}, ${moment}::timestamptz, NULL)`;
      const [m] = await this.prisma.$queryRaw<Masurare[]>`
        SELECT m.id::int AS id, m.pacient_id, pc.medic_id, p.cod, p.unitate,
               m.valoare::float8 AS valoare, m.masurat_la,
               CASE WHEN m.valoare < p.prag_min THEN 'SUB_PRAG'
                    WHEN m.valoare > p.prag_max THEN 'PESTE_PRAG' ELSE 'NORMAL' END AS stare,
               EXISTS (SELECT 1 FROM alarme a WHERE a.masuratoare_id = m.id) AS alarma
        FROM masuratori m
        JOIN parametri p ON p.id = m.parametru_id
        JOIN pacienti pc ON pc.id = m.pacient_id
        WHERE m.id = ${p_id}`;
      return m;
    } catch (e) {
      // mesajele din RAISE EXCEPTION (procedura, triggerul) ajung la client ca eroare 400
      const mesaj = e instanceof Error ? e.message : String(e);
      const raise = mesaj.match(/(Valoare [^`\n]*|Dispozitiv[^`\n]*)/);
      if (raise) throw new BadRequestException(raise[1]);
      // constrangerea ck_mas_timp: momentul masurarii nu poate fi in viitor
      if (mesaj.includes('ck_mas_timp')) {
        throw new BadRequestException('Momentul masurarii nu poate fi in viitor');
      }
      throw e;
    }
  }
}
