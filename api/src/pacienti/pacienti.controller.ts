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
import { ApiTags } from '@nestjs/swagger';
import { CreatePacientDto, ListaPacientiQuery, UpdatePacientDto } from './dto/pacient.dto.js';
import { PacientiService } from './pacienti.service.js';

// Stratul HTTP al pacientilor: adrese, parametri, coduri de raspuns.
@ApiTags('pacienti')
@Controller('pacienti')
export class PacientiController {
  constructor(private readonly pacienti: PacientiService) {}

  @Get()
  lista(@Query() q: ListaPacientiQuery) {
    return this.pacienti.lista(q);
  }

  @Get(':id')
  unul(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.unul(id);
  }

  @Post() // 201 Created (implicit pentru POST)
  creeaza(@Body() dto: CreatePacientDto) {
    return this.pacienti.creeaza(dto);
  }

  @Patch(':id')
  modifica(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePacientDto) {
    return this.pacienti.modifica(id, dto);
  }

  @Delete(':id')
  @HttpCode(204) // No Content: stergerea nu intoarce nimic
  sterge(@Param('id', ParseIntPipe) id: number) {
    return this.pacienti.sterge(id);
  }
}
