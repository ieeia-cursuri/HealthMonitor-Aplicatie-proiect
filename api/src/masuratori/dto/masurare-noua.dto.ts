import { IsDateString, IsNumber, IsOptional, IsString, Length } from 'class-validator';

// O valoare trimisa de un dispozitiv. Restul (pacientul, asocierile, domeniul
// fizic) il verifica baza de date, in procedura sp_inregistreaza_masurare.
export class MasurareNouaDto {
  @IsString()
  @Length(1, 20)
  serie: string;

  @IsString()
  @Length(1, 10)
  cod: string;

  @IsNumber()
  valoare: number;

  // momentul masurarii; lipsa = momentul primirii, dupa ceasul bazei de date
  @IsOptional()
  @IsDateString()
  moment?: string;
}
