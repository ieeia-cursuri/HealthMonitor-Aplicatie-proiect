import { UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';

// Test unitar (fara baza de date): PrismaService si JwtService sunt inlocuite cu obiecte simple.
describe('AuthService.login', () => {
  afterEach(() => vi.restoreAllMocks());

  const serviciu = (utilizator: unknown) =>
    new AuthService(
      { utilizatori: { findUnique: async () => utilizator } } as never,
      { signAsync: async () => 'token' } as never,
    );

  it('email inexistent: parola se verifica tot cu bcrypt (acelasi timp de raspuns)', async () => {
    const compara = vi.spyOn(bcrypt, 'compare');
    await expect(serviciu(null).login('nimeni@clinica.ro', 'oarecare')).rejects.toThrow(
      UnauthorizedException,
    );
    // fara aceasta comparatie, raspunsul pentru un cont inexistent ar veni de ~15 ori mai repede
    expect(compara).toHaveBeenCalledTimes(1);
  });

  it('acelasi mesaj pentru email gresit si parola gresita', async () => {
    const u = {
      id: 1,
      email: 'admin@clinica.ro',
      rol: 'ADMIN',
      medic_id: null,
      activ: true,
      parola_hash: await bcrypt.hash('parola-corecta', 4),
    };
    const mesaj = (p: Promise<unknown>) => p.catch((e: Error) => e.message);
    expect(await mesaj(serviciu(u).login(u.email, 'gresita'))).toBe(
      await mesaj(serviciu(null).login('nimeni@clinica.ro', 'gresita')),
    );
  });
});
