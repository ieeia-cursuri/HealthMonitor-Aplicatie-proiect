import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Public, Utilizator, type UtilizatorCurent } from '../auth/auth.decorators.js';
import { PacientiService } from '../pacienti/pacienti.service.js';
import { CheieDispozitivGuard } from './cheie-dispozitiv.guard.js';
import { MasurareNouaDto } from './dto/masurare-noua.dto.js';
import { SerieQuery, StatisticiQuery } from './dto/rapoarte.dto.js';
import { MasuratoriService } from './masuratori.service.js';

// Ingestia (dispozitivele trimit valori) si rapoartele pe masuratorile unui pacient.
@ApiTags('masuratori')
@Controller()
export class MasuratoriController {
  constructor(
    private readonly masuratori: MasuratoriService,
    private readonly pacienti: PacientiService,
  ) {}

  @Public() // dispozitivele nu au token; au cheia lor, verificata de CheieDispozitivGuard
  @UseGuards(CheieDispozitivGuard)
  @ApiHeader({ name: 'x-device-key', required: true })
  @Post('masuratori')
  inregistreaza(@Body() dto: MasurareNouaDto) {
    return this.masuratori.inregistreaza(dto);
  }

  @ApiBearerAuth()
  @Get('pacienti/:id/ultimele-valori')
  async ultimeleValori(@Param('id', ParseIntPipe) id: number, @Utilizator() u: UtilizatorCurent) {
    await this.pacienti.unul(id, u); // 404 daca pacientul nu exista, 403 daca nu este al medicului
    return this.masuratori.ultimeleValori(id);
  }

  @ApiBearerAuth()
  @Get('pacienti/:id/serie')
  async serie(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: SerieQuery,
    @Utilizator() u: UtilizatorCurent,
  ) {
    await this.pacienti.unul(id, u);
    return this.masuratori.serie(id, q);
  }

  @ApiBearerAuth()
  @Get('pacienti/:id/statistici')
  async statistici(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: StatisticiQuery,
    @Utilizator() u: UtilizatorCurent,
  ) {
    await this.pacienti.unul(id, u);
    return this.masuratori.statistici(id, q);
  }
}
