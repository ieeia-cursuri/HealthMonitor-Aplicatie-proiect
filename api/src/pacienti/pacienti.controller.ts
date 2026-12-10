import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roluri, Utilizator, type UtilizatorCurent } from '../auth/auth.decorators.js';
import { CreatePacientDto, ListaPacientiQuery, UpdatePacientDto } from './dto/pacient.dto.js';
import { PacientiService } from './pacienti.service.js';

// Stratul HTTP al pacientilor: adrese, parametri, coduri de raspuns.
@ApiTags('pacienti')
@ApiBearerAuth()
@Controller('pacienti')
export class PacientiController {
  constructor(private readonly pacienti: PacientiService) {}

  @Get()
  lista(@Query() q: ListaPacientiQuery, @Utilizator() u: UtilizatorCurent) {
    return this.pacienti.lista(q, u);
  }

  @Get(':id')
  unul(@Param('id', ParseIntPipe) id: number, @Utilizator() u: UtilizatorCurent) {
    return this.pacienti.unul(id, u);
  }

  @Roluri('ADMIN')
  @Post() // 201 Created (implicit pentru POST)
  creeaza(@Body() dto: CreatePacientDto) {
    return this.pacienti.creeaza(dto);
  }

  @Patch(':id')
  modifica(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePacientDto,
    @Utilizator() u: UtilizatorCurent,
  ) {
    return this.pacienti.modifica(id, dto, u);
  }

  @Roluri('ADMIN')
  @Delete(':id')
  @HttpCode(204) // No Content: stergerea nu intoarce nimic
  sterge(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.sterge(id);
  }
}
