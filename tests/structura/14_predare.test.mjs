// Testul de structura al lucrarii 14: ce verifica evaluatorul la predare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('README: pornirea in Docker, conflictele de nume si de port, conturile de test', () => {
  const r = readFileSync('README.md', 'utf8');
  assert.match(r, /docker compose up -d --build/);
  assert.match(r, /--profile demo/);
  assert.match(r, /container name "\/hm-db" is already in use/);
  assert.match(r, /port is already allocated/);
  assert.match(r, /DB_PORT=5433/);
  assert.match(r, /WEB_PORT=/);
  for (const cont of ['admin@clinica.ro', 'andrei.popescu@clinica.ro', 'maria.ionescu@clinica.ro']) {
    assert.ok(r.includes(cont), cont);
  }
});

test('niciun fisier .env in Git (doar modelele .env.example)', () => {
  const fisiere = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n');
  const env = fisiere.filter((f) => /(^|\/)\.env(\.|$)/.test(f));
  assert.deepEqual(env.filter((f) => !f.endsWith('.env.example')), []);
});

test('autentificarea compara parola si cand contul nu exista (acelasi timp de raspuns)', () => {
  const s = readFileSync('api/src/auth/auth.service.ts', 'utf8');
  assert.match(s, /const HASH_FALS = bcrypt\.hashSync\(/);
  assert.match(s, /bcrypt\.compare\(parola, u\?\.parola_hash \?\? HASH_FALS\)/);
  readFileSync('api/src/auth/auth.service.spec.ts', 'utf8');
});
