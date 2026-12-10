import { Module } from '@nestjs/common';
import { ParametriController } from './parametri.controller.js';
import { ParametriService } from './parametri.service.js';

@Module({
  controllers: [ParametriController],
  providers: [ParametriService],
})
export class ParametriModule {}
