import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { Rol, UtilizatorCurent } from './auth.decorators.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, parola: string) {
    const u = await this.prisma.utilizatori.findUnique({ where: { email } });
    // acelasi mesaj pentru email gresit si parola gresita: nu dezvaluim ce conturi exista
    if (!u || !u.activ || !(await bcrypt.compare(parola, u.parola_hash))) {
      throw new UnauthorizedException('Email sau parola incorecta');
    }
    const utilizator: UtilizatorCurent = {
      id: u.id,
      email: u.email,
      rol: u.rol as Rol,
      medic_id: u.medic_id,
    };
    return { access_token: await this.jwt.signAsync(utilizator), utilizator };
  }
}
