import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export type Rol = 'ADMIN' | 'MEDIC';

// Datele utilizatorului autentificat, extrase din token-ul JWT.
export interface UtilizatorCurent {
  id: number;
  email: string;
  rol: Rol;
  medic_id: number | null;
}

// @Public(): ruta nu cere autentificare (ex. login).
export const PUBLIC_KEY = 'public';
export const Public = () => SetMetadata(PUBLIC_KEY, true);

// @Roluri('ADMIN'): ruta este permisa doar anumitor roluri.
export const ROLURI_KEY = 'roluri';
export const Roluri = (...roluri: Rol[]) => SetMetadata(ROLURI_KEY, roluri);

// @Utilizator() u: UtilizatorCurent - injecteaza utilizatorul in metoda controllerului.
export const Utilizator = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UtilizatorCurent =>
    ctx.switchToHttp().getRequest<{ utilizator: UtilizatorCurent }>().utilizator,
);
