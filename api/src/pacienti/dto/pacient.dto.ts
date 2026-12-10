import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

// Datele primite la crearea unui pacient. Regulile de validare dubleaza
// constrangerile din baza de date: eroarea ajunge la utilizator mai devreme si mai clar.
export class CreatePacientDto {
  @Matches(/^[1-8][0-9]{12}$/, {
    message: 'CNP-ul trebuie sa aiba 13 cifre si sa inceapa cu 1-8',
  })
  cnp: string;

  @IsString()
  @Length(1, 50)
  nume: string;

  @IsString()
  @Length(1, 50)
  prenume: string;

  @IsDateString({}, { message: 'data_nasterii trebuie sa fie in formatul AAAA-LL-ZZ' })
  data_nasterii: string;

  @IsIn(['M', 'F'])
  sex: string;

  @IsOptional()
  @IsString()
  @Length(0, 15)
  telefon?: string;

  @IsOptional()
  @IsString()
  @Length(0, 200)
  adresa?: string;

  @IsInt()
  medic_id: number;
}

// La modificare toate campurile sunt optionale.
export class UpdatePacientDto extends PartialType(CreatePacientDto) {}

// Parametrii din query string ai listei: /api/pacienti?cautare=pop&pagina=2&pe_pagina=10
export class ListaPacientiQuery {
  @IsOptional()
  @IsString()
  cautare?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pe_pagina: number = 20;
}
