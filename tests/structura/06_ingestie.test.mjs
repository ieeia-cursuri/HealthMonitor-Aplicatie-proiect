// Testul de structura al lucrarii 6: drepturile serverului, ingestia, simulatorul prin HTTP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('scriptul 08_drepturi_api.sql: procedura SECURITY DEFINER, INSERT revocat', () => {
  const s = readFileSync('sql/08_drepturi_api.sql', 'utf8');
  assert.match(s, /INOUT p_id\s+bigint/);
  assert.match(s, /SECURITY DEFINER/);
  assert.match(s, /SET search_path = public/, 'SECURITY DEFINER cere search_path fixat');
  assert.match(s, /REVOKE INSERT ON masuratori FROM hm_app/);
});

test('serverul se conecteaza ca hm_app', () => {
  assert.match(readFileSync('api/.env.example', 'utf8'), /postgresql:\/\/hm_app:/);
});

test('POST /api/masuratori este protejat de cheia dispozitivului', () => {
  for (const f of ['masuratori.module.ts', 'masuratori.controller.ts', 'masuratori.service.ts', 'cheie-dispozitiv.guard.ts']) {
    assert.ok(existsSync(`api/src/masuratori/${f}`), `lipseste api/src/masuratori/${f}`);
  }
  const c = readFileSync('api/src/masuratori/masuratori.controller.ts', 'utf8');
  assert.match(c, /@UseGuards\(CheieDispozitivGuard\)/);
  assert.match(readFileSync('api/src/masuratori/cheie-dispozitiv.guard.ts', 'utf8'), /x-device-key/);
  // valorile se trimit ca parametri ai interogarii, nu lipite in textul SQL
  assert.doesNotMatch(readFileSync('api/src/masuratori/masuratori.service.ts', 'utf8'), /\$queryRawUnsafe/);
});

test('simulatorul trimite valorile prin HTTP', () => {
  assert.ok(existsSync('simulator/src/http-sender.ts'), 'lipseste simulator/src/http-sender.ts');
  const i = readFileSync('simulator/src/index.ts', 'utf8');
  assert.match(i, /new HttpSender\(/);
  assert.match(i, /process\.env\.API_URL/);
});
