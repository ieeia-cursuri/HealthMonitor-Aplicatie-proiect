// Testul de structura al lucrarii 1: folderul simulator/ este un proiect
// Node.js cu module ES si TypeScript.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('simulator/ este un proiect npm cu module ES', () => {
  assert.ok(existsSync('simulator/package.json'), 'lipseste simulator/package.json');
  assert.ok(existsSync('simulator/package-lock.json'), 'package-lock.json trebuie pus in Git');
  const p = JSON.parse(readFileSync('simulator/package.json', 'utf8'));
  assert.equal(p.type, 'module', '"type": "module" (npm pkg set type=module)');
  for (const d of ['typescript', 'tsx', '@types/node']) {
    assert.ok(p.devDependencies?.[d], `${d} trebuie instalat cu npm install -D`);
  }
  assert.ok(p.scripts?.verifica, 'scriptul npm "verifica" (tsc --noEmit)');
});

test('primul program TypeScript si configurarea compilatorului', () => {
  assert.ok(existsSync('simulator/src/salut.ts'), 'lipseste simulator/src/salut.ts');
  assert.ok(existsSync('simulator/tsconfig.json'), 'lipseste simulator/tsconfig.json');
});

test('node_modules nu este in Git', () => {
  assert.ok(!existsSync('simulator/node_modules') || readFileSync('.gitignore', 'utf8').includes('node_modules/'));
});
