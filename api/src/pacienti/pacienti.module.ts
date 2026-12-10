import { Module } from '@nestjs/common';
import { PacientiController } from './pacienti.controller.js';
import { PacientiService } from './pacienti.service.js';

@Module({
  controllers: [PacientiController],
  providers: [PacientiService],
})
export class PacientiModule {}
