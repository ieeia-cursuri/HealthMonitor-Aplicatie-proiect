import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Length, Max, Min } from 'class-validator';

// Pasii permisi pentru seria de timp: costul fiecarei cereri ramane previzibil.
export const PASI = ['1 minute', '5 minutes', '15 minutes', '1 hour'] as const;

// /api/pacienti/1/serie?cod=HR&ore=24&pas=15 minutes
export class SerieQuery {
  @IsString()
  @Length(1, 10)
  cod: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(168) // cel mult 7 zile
  ore: number = 24;

  @IsIn(PASI)
  pas: string = '15 minutes';
}

// /api/pacienti/1/statistici?zile=3
export class StatisticiQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  zile: number = 7;
}
