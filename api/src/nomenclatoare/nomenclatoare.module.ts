import { Module } from '@nestjs/common';
import { NomenclatoareController } from './nomenclatoare.controller.js';

@Module({ controllers: [NomenclatoareController] })
export class NomenclatoareModule {}
