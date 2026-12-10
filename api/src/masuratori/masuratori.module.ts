import { Module } from '@nestjs/common';
import { LiveModule } from '../live/live.module.js';
import { PacientiModule } from '../pacienti/pacienti.module.js';
import { MasuratoriController } from './masuratori.controller.js';
import { MasuratoriService } from './masuratori.service.js';

@Module({
  imports: [PacientiModule, LiveModule], // PacientiService verifica pacientul; LiveGateway trimite masuratorile
  controllers: [MasuratoriController],
  providers: [MasuratoriService],
})
export class MasuratoriModule {}
