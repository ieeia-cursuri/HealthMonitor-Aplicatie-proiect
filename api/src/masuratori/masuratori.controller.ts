import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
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

  @UseGuards(CheieDispozitivGuard)
  @ApiHeader({ name: 'x-device-key', required: true })
  @Post('masuratori')
  inregistreaza(@Body() dto: MasurareNouaDto) {
    return this.masuratori.inregistreaza(dto);
  }

  @Get('pacienti/:id/ultimele-valori')
  async ultimeleValori(@Param('id', ParseIntPipe) id: number) {
    await this.pacienti.unul(id); // 404 daca pacientul nu exista
    return this.masuratori.ultimeleValori(id);
  }

  @Get('pacienti/:id/serie')
  async serie(@Param('id', ParseIntPipe) id: number, @Query() q: SerieQuery) {
    await this.pacienti.unul(id);
    return this.masuratori.serie(id, q);
  }

  @Get('pacienti/:id/statistici')
  async statistici(@Param('id', ParseIntPipe) id: number, @Query() q: StatisticiQuery) {
    await this.pacienti.unul(id);
    return this.masuratori.statistici(id, q);
  }
}
