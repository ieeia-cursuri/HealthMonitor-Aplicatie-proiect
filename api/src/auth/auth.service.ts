import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { Rol, UtilizatorCurent } from './auth.decorators.js';

// Hash-ul unei parole oarecare, cu acelasi cost (10) ca hash-urile din baza de date.
// Pentru un email inexistent comparam parola cu el, ca raspunsul sa dureze la fel:
// altfel, timpul de raspuns ar dezvalui ce conturi exista (lucrarea 14).
const HASH_FALS = bcrypt.hashSync('parola-pentru-conturi-inexistente', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, parola: string) {
    const u = await this.prisma.utilizatori.findUnique({ where: { email } });
    // comparatia se face mereu, chiar si fara cont: acelasi mesaj si acelasi timp
    // pentru email gresit si parola gresita, deci nu dezvaluim ce conturi exista
    const parolaCorecta = await bcrypt.compare(parola, u?.parola_hash ?? HASH_FALS);
    if (!u || !u.activ || !parolaCorecta) {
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
