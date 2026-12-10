import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { CheieDispozitivGuard } from './cheie-dispozitiv.guard.js';
import { MasurareNouaDto } from './dto/masurare-noua.dto.js';
import { MasuratoriService } from './masuratori.service.js';

// Ingestia: dispozitivele (simulatorul) trimit aici valorile masurate.
@ApiTags('masuratori')
@Controller('masuratori')
export class MasuratoriController {
  constructor(private readonly masuratori: MasuratoriService) {}

  @UseGuards(CheieDispozitivGuard)
  @ApiHeader({ name: 'x-device-key', required: true })
  @Post()
  inregistreaza(@Body() dto: MasurareNouaDto) {
    return this.masuratori.inregistreaza(dto);
  }
}
