// Testul de structura al lucrarii 9: proiectul web cu Vite, React si React Router.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('proiectul web: React 19, Vite 8, TypeScript 7, React Router', () => {
  const p = JSON.parse(readFileSync('web/package.json', 'utf8'));
  assert.match(p.dependencies.react, /^\^?19\./);
  assert.match(p.devDependencies.vite, /^\^?8\./);
  assert.match(p.devDependencies.typescript, /^[~^]?7\./);
  assert.ok(p.dependencies['react-router'], 'react-router');
  assert.ok(p.scripts.test, 'scriptul npm test');
});

test('proxy-ul Vite catre API (/api si /socket.io)', () => {
  const v = readFileSync('web/vite.config.ts', 'utf8');
  assert.match(v, /'\/api': API/);
  assert.match(v, /'\/socket\.io': \{ target: API, ws: true \}/);
});

test('fisierele interfetei', () => {
  for (const f of ['src/api.ts', 'src/auth.tsx', 'src/App.tsx', 'src/components/Layout.tsx', 'src/pages/Login.tsx']) {
    assert.ok(existsSync(`web/${f}`), `lipseste web/${f}`);
  }
  const a = readFileSync('web/src/api.ts', 'utf8');
  assert.match(a, /authorization: `Bearer \$\{t\}`/, 'api() adauga token-ul');
  assert.match(readFileSync('web/src/App.tsx', 'utf8'), /<NecesitaAutentificare>/);
});
