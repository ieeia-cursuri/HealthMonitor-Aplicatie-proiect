// Testul de structura al lucrarii 4: Prisma 7, schema in Git, secretele nu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

test('Prisma 7 cu driverul pg', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  assert.match(p.devDependencies.prisma, /^\^?7\./, 'prisma@7');
  assert.match(p.dependencies['@prisma/client'], /^\^?7\./, '@prisma/client@7');
  assert.ok(p.dependencies['@prisma/adapter-pg'], '@prisma/adapter-pg');
});

test('schema.prisma este generata din baza de date si pusa in Git', () => {
  const s = readFileSync('api/prisma/schema.prisma', 'utf8');
  for (const m of ['pacienti', 'medici', 'parametri', 'masuratori', 'alarme']) {
    assert.match(s, new RegExp(`model ${m} \\{`), `modelul ${m} (npx prisma db pull)`);
  }
  assert.match(s, /output\s*=\s*"\.\.\/src\/generated\/prisma"/);
});

test('.env nu este in Git, .env.example da', () => {
  assert.ok(existsSync('api/.env.example'), 'lipseste api/.env.example');
  const urmarite = execFileSync('git', ['ls-files', 'api'], { encoding: 'utf8' }).split('\n');
  assert.ok(!urmarite.includes('api/.env'), 'api/.env nu trebuie pus in Git');
  assert.ok(!urmarite.some((f) => f.startsWith('api/src/generated/')), 'codul generat nu se pune in Git');
});

test('PrismaService lucreaza in UTC', () => {
  assert.match(readFileSync('api/src/prisma/prisma.service.ts', 'utf8'), /-c timezone=UTC/);
});
