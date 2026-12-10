import { Module } from '@nestjs/common';
import { PacientiModule } from '../pacienti/pacienti.module.js';
import { MasuratoriController } from './masuratori.controller.js';
import { MasuratoriService } from './masuratori.service.js';

@Module({
  imports: [PacientiModule], // PacientiService verifica existenta pacientului
  controllers: [MasuratoriController],
  providers: [MasuratoriService],
})
export class MasuratoriModule {}
