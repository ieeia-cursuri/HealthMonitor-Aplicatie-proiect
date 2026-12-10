import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

// Dispozitivele nu au cont de utilizator: se autentifica prin cheia din antetul x-device-key.
@Injectable()
export class CheieDispozitivGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const cheie = ctx.switchToHttp().getRequest<Request>().headers['x-device-key'];
    if (!cheie || cheie !== process.env.DEVICE_KEY) {
      throw new UnauthorizedException('Cheie de dispozitiv invalida');
    }
    return true;
  }
}
