// Testul de structura al lucrarii 8: conturi, JWT, guard global, roluri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('pachetele pentru autentificare', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  assert.ok(p.dependencies['@nestjs/jwt'], '@nestjs/jwt');
  assert.ok(p.dependencies.bcryptjs, 'bcryptjs');
});

test('07_utilizatori.sql: parolele sunt hash bcrypt', () => {
  const s = readFileSync('sql/07_utilizatori.sql', 'utf8');
  assert.match(s, /CREATE EXTENSION IF NOT EXISTS pgcrypto/);
  assert.match(s, /crypt\('parola123', gen_salt\('bf', 10\)\)/);
  assert.match(s, /GRANT SELECT ON utilizatori TO hm_app/);
});

test('guard-ul este global, cu exceptii marcate @Public()', () => {
  assert.match(readFileSync('api/src/auth/auth.module.ts', 'utf8'), /provide: APP_GUARD, useClass: AuthGuard/);
  const publice = ['api/src/auth/auth.controller.ts', 'api/src/masuratori/masuratori.controller.ts'];
  for (const f of publice) assert.match(readFileSync(f, 'utf8'), /@Public\(\)/, `${f} are o ruta publica`);
  // nicio alta ruta publica
  for (const f of ['api/src/pacienti/pacienti.controller.ts', 'api/src/nomenclatoare/nomenclatoare.controller.ts']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /@Public\(\)/, `${f} nu trebuie sa aiba rute publice`);
  }
});

test('regula "medicul vede doar pacientii lui" este in serviciu', () => {
  const s = readFileSync('api/src/pacienti/pacienti.service.ts', 'utf8');
  assert.match(s, /filtruAcces\(u: UtilizatorCurent\)/);
  assert.match(s, /ForbiddenException/);
  const c = readFileSync('api/src/pacienti/pacienti.controller.ts', 'utf8');
  assert.equal((c.match(/@Roluri\('ADMIN'\)/g) ?? []).length, 2, 'POST si DELETE doar pentru ADMIN');
});
