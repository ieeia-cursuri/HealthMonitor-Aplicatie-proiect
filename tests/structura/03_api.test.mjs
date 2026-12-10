// Testul de structura al lucrarii 3: folderul api/ este un proiect NestJS 12,
// fara serviciul extern de telemetrie adaugat implicit de generator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('api/ este un proiect NestJS 12 cu module ES', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  assert.equal(p.type, 'module');
  assert.match(p.dependencies['@nestjs/core'], /^\^?12\./, 'NestJS 12');
  assert.ok(existsSync('api/package-lock.json'), 'package-lock.json trebuie pus in Git');
});

test('fara telemetrie externa (@nestjs/observe, @nestjs/mau)', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  const toate = { ...p.dependencies, ...p.devDependencies };
  assert.ok(!toate['@nestjs/observe'], 'scoateti @nestjs/observe (npm uninstall @nestjs/observe)');
  assert.ok(!toate['@nestjs/mau'], 'scoateti @nestjs/mau');
});

test('main.ts foloseste prefixul /api', () => {
  assert.match(readFileSync('api/src/main.ts', 'utf8'), /setGlobalPrefix\('api'\)/);
});
