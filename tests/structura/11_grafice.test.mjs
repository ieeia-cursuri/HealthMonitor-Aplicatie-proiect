// Testul de structura al lucrarii 11: graficul cu Recharts si pagina de alarme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Recharts 3', () => {
  const p = JSON.parse(readFileSync('web/package.json', 'utf8'));
  assert.match(p.dependencies.recharts ?? '', /^\^?3\./);
});

test('graficul: intervalele cu pasul lor, reimprospatare la 30 s, pragurile', () => {
  assert.ok(existsSync('web/src/components/GraficParametru.tsx'));
  const g = readFileSync('web/src/components/GraficParametru.tsx', 'utf8');
  for (const i of ["ore: 6, pas: '5 minutes'", "ore: 24, pas: '15 minutes'", "ore: 168, pas: '1 hour'"]) {
    assert.ok(g.includes(i), i);
  }
  assert.match(g, /refetchInterval: 30_000/);
  assert.match(g, /<ReferenceLine/);
  assert.match(readFileSync('web/src/pages/PacientDetaliu.tsx', 'utf8'), /<GraficParametru /);
});

test('alarmele: lista reimprospatata si confirmarea cu PATCH', () => {
  const a = readFileSync('web/src/pages/Alarme.tsx', 'utf8');
  assert.match(a, /queryKey: \['alarme'\]/);
  assert.match(a, /\/alarme\/\$\{id\}\/confirma`, \{ method: 'PATCH' \}/);
  assert.match(a, /invalidateQueries\(\{ queryKey: \['alarme'\] \}\)/);
});
