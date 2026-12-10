import { BadRequestException, Injectable } from '@nestjs/common';
import { LiveGateway } from '../live/live.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MasurareNouaDto } from './dto/masurare-noua.dto.js';
import { SerieQuery, StatisticiQuery } from './dto/rapoarte.dto.js';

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveGateway,
  ) {}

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
      this.live.trimiteMasurare(m); // in timp real, catre medicul curant si administratori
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

  // Ultima valoare a fiecarui parametru, din view-ul v_ultima_masurare (Anexa A).
  ultimeleValori(pacientId: number) {
    return this.prisma.$queryRaw`
      SELECT cod, denumire, unitate, valoare::float8 AS valoare, masurat_la, stare
      FROM v_ultima_masurare
      WHERE pacient_id = ${pacientId}
      ORDER BY cod`;
  }

  // Seria de timp pentru grafic: valorile agregate pe intervale (date_bin).
  serie(pacientId: number, q: SerieQuery) {
    return this.prisma.$queryRaw`
      SELECT date_bin(${q.pas}::interval, m.masurat_la, TIMESTAMPTZ '2000-01-01') AS t,
             round(avg(m.valoare), 2)::float8 AS medie,
             min(m.valoare)::float8 AS minim,
             max(m.valoare)::float8 AS maxim,
             count(*)::int AS n
      FROM masuratori m
      JOIN parametri p ON p.id = m.parametru_id
      WHERE m.pacient_id = ${pacientId}
        AND p.cod = ${q.cod}
        AND m.masurat_la >= now() - make_interval(hours => ${q.ore}::int)
      GROUP BY 1
      ORDER BY 1`;
  }

  // Statisticile zilnice ale ultimelor q.zile zile. Ziua este cea din calendarul
  // clinicii (Europe/Bucharest), nu cea din UTC, in care lucreaza sesiunea Prisma.
  statistici(pacientId: number, q: StatisticiQuery) {
    return this.prisma.$queryRaw`
      SELECT (m.masurat_la AT TIME ZONE 'Europe/Bucharest')::date::text AS zi,
             p.cod, p.unitate,
             count(*)::int AS nr_valori,
             min(m.valoare)::float8 AS minim,
             max(m.valoare)::float8 AS maxim,
             round(avg(m.valoare), 2)::float8 AS medie,
             count(*) FILTER (WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max)::int AS nr_anormale
      FROM masuratori m
      JOIN parametri p ON p.id = m.parametru_id
      WHERE m.pacient_id = ${pacientId}
        AND (m.masurat_la AT TIME ZONE 'Europe/Bucharest')::date
            > (now() AT TIME ZONE 'Europe/Bucharest')::date - ${q.zile}::int
      GROUP BY 1, 2, 3
      ORDER BY zi DESC, p.cod`;
  }
}
