// Testul de structura al lucrarii 12: gateway-ul WebSocket si pagina de monitorizare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('serverul: @nestjs/websockets si socket.io (versiunea 12 a NestJS)', () => {
  const p = JSON.parse(readFileSync('api/package.json', 'utf8'));
  assert.match(p.dependencies['@nestjs/websockets'] ?? '', /^\^?12\./);
  assert.match(p.dependencies['@nestjs/platform-socket.io'] ?? '', /^\^?12\./);
});

test('gateway-ul /live: token JWT la conectare, camere admin si medic:<id>', () => {
  assert.ok(existsSync('api/src/live/live.module.ts'));
  const g = readFileSync('api/src/live/live.gateway.ts', 'utf8');
  assert.match(g, /namespace: '\/live'/);
  assert.match(g, /verifyAsync/);
  assert.match(g, /'admin' : `medic:\$\{u\.medic_id\}`/);
  assert.match(g, /emit\('masurare'/);
  assert.match(g, /emit\('alarma'/);
  assert.match(readFileSync('api/src/masuratori/masuratori.service.ts', 'utf8'), /this\.live\.trimiteMasurare\(m\)/);
});

test('interfata: socket.io-client, conexiunea inchisa la parasirea paginii', () => {
  const p = JSON.parse(readFileSync('web/package.json', 'utf8'));
  assert.match(p.dependencies['socket.io-client'] ?? '', /^\^?4\./);
  const m = readFileSync('web/src/pages/Monitor.tsx', 'utf8');
  assert.match(m, /io\('\/live', \{ auth: \{ token: token\.citeste\(\) \} \}\)/);
  assert.match(m, /return \(\) => \{\s*socket\.disconnect\(\)/);
});
