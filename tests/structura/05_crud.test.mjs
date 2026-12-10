// Testul de structura al lucrarii 5: validare globala, filtrul de exceptii, Swagger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('pachetele pentru validare si documentatie', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  for (const d of ['class-validator', 'class-transformer', '@nestjs/swagger']) {
    assert.ok(p.dependencies[d], `lipseste ${d}`);
  }
});

test('validarea este activata global, cu whitelist', () => {
  const m = readFileSync('api/src/main.ts', 'utf8');
  assert.match(m, /useGlobalPipes\(\s*new ValidationPipe/);
  assert.match(m, /whitelist:\s*true/);
  assert.match(m, /forbidNonWhitelisted:\s*true/);
  assert.match(m, /transform:\s*true/);
});

test('erorile Prisma sunt traduse in coduri HTTP', () => {
  const cale = 'api/src/common/prisma-exception.filter.ts';
  assert.ok(existsSync(cale), `lipseste ${cale}`);
  const f = readFileSync(cale, 'utf8');
  for (const cod of ['P2002', 'P2003', 'P2025']) assert.match(f, new RegExp(cod));
  assert.match(readFileSync('api/src/main.ts', 'utf8'), /useGlobalFilters\(\s*new PrismaExceptionFilter/);
});

test('documentatia Swagger la /api/docs', () => {
  assert.match(readFileSync('api/src/main.ts', 'utf8'), /SwaggerModule\.setup\(\s*'api\/docs'/);
});

test('DTO-urile pacientilor', () => {
  const d = readFileSync('api/src/pacienti/dto/pacient.dto.ts', 'utf8');
  for (const c of ['CreatePacientDto', 'UpdatePacientDto', 'ListaPacientiQuery']) {
    assert.match(d, new RegExp(`export class ${c}`));
  }
});
