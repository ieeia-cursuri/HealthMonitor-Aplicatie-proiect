import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PUBLIC_KEY, Rol, ROLURI_KEY, UtilizatorCurent } from './auth.decorators.js';

// Guard global: fiecare cerere trebuie sa aiba antetul "Authorization: Bearer <token>",
// in afara rutelor marcate cu @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const tinta = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, tinta)) return true;

    const cerere = ctx.switchToHttp().getRequest<Request & { utilizator: UtilizatorCurent }>();
    const [tip, token] = (cerere.headers.authorization ?? '').split(' ');
    if (tip !== 'Bearer' || !token) throw new UnauthorizedException('Lipseste token-ul de autentificare');
    try {
      cerere.utilizator = await this.jwt.verifyAsync<UtilizatorCurent>(token);
    } catch {
      throw new UnauthorizedException('Token invalid sau expirat');
    }

    const roluri = this.reflector.getAllAndOverride<Rol[]>(ROLURI_KEY, tinta);
    if (roluri && !roluri.includes(cerere.utilizator.rol)) {
      throw new ForbiddenException('Nu aveti dreptul sa accesati aceasta resursa');
    }
    return true;
  }
}
