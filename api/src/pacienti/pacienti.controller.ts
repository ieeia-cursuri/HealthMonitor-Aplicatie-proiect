// src/pacienti/pacienti.controller.ts (varianta lucrarii 3)
import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { PacientiService } from './pacienti.service.js';

@Controller('pacienti')
export class PacientiController {
  constructor(private readonly pacienti: PacientiService) {}

  @Get()
  lista() {
    return this.pacienti.lista();
  }

  @Get(':id')
  unul(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.unul(id);
  }
}
