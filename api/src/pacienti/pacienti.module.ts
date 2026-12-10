import { Module } from '@nestjs/common';
import { PacientiController } from './pacienti.controller.js';
import { PacientiService } from './pacienti.service.js';

@Module({
  controllers: [PacientiController],
  providers: [PacientiService],
  exports: [PacientiService], // folosit si de modulul masuratori
})
export class PacientiModule {}
