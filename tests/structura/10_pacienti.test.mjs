// Testul de structura al lucrarii 10: TanStack Query, lista, fisa si formularul pacientului.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('TanStack Query 5 si cache-ul comun (QueryClientProvider)', () => {
  const p = JSON.parse(readFileSync('web/package.json', 'utf8'));
  assert.match(p.dependencies['@tanstack/react-query'] ?? '', /^\^?5\./);
  assert.match(readFileSync('web/src/main.tsx', 'utf8'), /<QueryClientProvider client=\{queryClient\}>/);
});

test('rutele pacientilor: lista, creare, fisa, editare', () => {
  const a = readFileSync('web/src/App.tsx', 'utf8');
  for (const r of ['pacienti', 'pacienti/nou', 'pacienti/:id', 'pacienti/:id/editare']) {
    assert.ok(a.includes(`path="${r}"`), `ruta ${r}`);
  }
  for (const f of ['Pacienti', 'PacientDetaliu', 'PacientForm']) {
    assert.ok(existsSync(`web/src/pages/${f}.tsx`), `lipseste web/src/pages/${f}.tsx`);
  }
});

test('interogari cu cheie, reimprospatare si invalidarea cache-ului dupa salvare', () => {
  assert.match(readFileSync('web/src/pages/Pacienti.tsx', 'utf8'), /queryKey: \['pacienti', cautare, pagina\]/);
  assert.match(readFileSync('web/src/pages/PacientDetaliu.tsx', 'utf8'), /refetchInterval: 15_000/);
  const f = readFileSync('web/src/pages/PacientForm.tsx', 'utf8');
  assert.match(f, /useMutation/);
  assert.match(f, /invalidateQueries\(\{ queryKey: \['pacienti'\] \}\)/);
});
