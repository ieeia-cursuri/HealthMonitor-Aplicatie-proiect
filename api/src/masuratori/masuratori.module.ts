import { Module } from '@nestjs/common';
import { MasuratoriController } from './masuratori.controller.js';
import { MasuratoriService } from './masuratori.service.js';

@Module({
  controllers: [MasuratoriController],
  providers: [MasuratoriService],
})
export class MasuratoriModule {}
