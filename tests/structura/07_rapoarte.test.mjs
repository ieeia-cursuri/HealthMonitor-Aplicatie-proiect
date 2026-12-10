// Testul de structura al lucrarii 7: rapoartele, cu pasul seriei dintr-o lista fixa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('rutele rapoartelor', () => {
  const c = readFileSync('api/src/masuratori/masuratori.controller.ts', 'utf8');
  for (const r of ['ultimele-valori', 'serie', 'statistici']) {
    assert.match(c, new RegExp(`@Get\\('pacienti/:id/${r}'\\)`), `lipseste GET pacienti/:id/${r}`);
  }
});

test('seria: pasul este validat cu @IsIn dintr-o lista fixa', () => {
  const d = readFileSync('api/src/masuratori/dto/rapoarte.dto.ts', 'utf8');
  assert.match(d, /export const PASI = \[/);
  assert.match(d, /@IsIn\(PASI\)/);
});

test('rapoartele folosesc date_bin si view-ul v_ultima_masurare', () => {
  const s = readFileSync('api/src/masuratori/masuratori.service.ts', 'utf8');
  assert.match(s, /date_bin\(/);
  assert.match(s, /FROM v_ultima_masurare/);
  assert.match(s, /AT TIME ZONE 'Europe\/Bucharest'/, 'zilele statisticilor sunt zilele calendarului local');
});
