// Testul de structura al etapei 0: repository-ul are fisierele de baza,
// iar baza de date se creeaza din scripturile sql/ (Anexa A).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('fisierele de baza ale repository-ului', () => {
  for (const f of ['README.md', 'PLAN.md', '.gitignore', 'docker-compose.yml', 'docs/00-introducere.md',
                   'docs/anexa-a-baza-de-date.md']) {
    assert.ok(existsSync(f), `lipseste ${f}`);
  }
});

test('scripturile bazei de date, in ordine', () => {
  for (const f of ['01_schema', '02_seed', '03_generator', '04_views', '05_plpgsql', '06_roles']) {
    assert.ok(existsSync(`sql/${f}.sql`), `lipseste sql/${f}.sql`);
  }
  assert.ok(existsSync('data/pacienti.csv'), 'lipseste data/pacienti.csv');
});

test('docker-compose.yml initializeaza baza din sql/', () => {
  const c = readFileSync('docker-compose.yml', 'utf8');
  assert.match(c, /image:\s*postgres:18/);
  assert.match(c, /\.\/sql:\/docker-entrypoint-initdb\.d/);
  assert.match(c, /\.\/data:\/data/);
});

test('.gitignore exclude node_modules, dist si .env', () => {
  const g = readFileSync('.gitignore', 'utf8').split(/\r?\n/).map((l) => l.trim());
  for (const x of ['node_modules/', 'dist/', '.env']) {
    assert.ok(g.includes(x), `.gitignore trebuie sa contina ${x}`);
  }
});
