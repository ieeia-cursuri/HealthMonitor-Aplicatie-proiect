// src/parametri/parametri.controller.ts (varianta lucrarii 3)
import { Controller, Get, Param } from '@nestjs/common';
import { ParametriService } from './parametri.service.js';

@Controller('parametri')
export class ParametriController {
  constructor(private readonly parametri: ParametriService) {}

  @Get()
  lista() {
    return this.parametri.lista();
  }

  @Get(':cod')
  unul(@Param('cod') cod: string) {
    return this.parametri.unul(cod);
  }
}
