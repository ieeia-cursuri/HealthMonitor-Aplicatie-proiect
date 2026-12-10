import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';
import { Public, Utilizator, type UtilizatorCurent } from './auth.decorators.js';
import { AuthService } from './auth.service.js';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(1, 100)
  parola: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200) // autentificarea nu creeaza o resursa noua
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.parola);
  }

  // datele utilizatorului conectat, citite din token
  @ApiBearerAuth()
  @Get('profil')
  profil(@Utilizator() u: UtilizatorCurent) {
    return u;
  }
}
