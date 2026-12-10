// Testul de structura al lucrarii 13: imaginile Docker si docker-compose.yml complet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('imaginile serverului si interfetei se construiesc in doua etape', () => {
  for (const app of ['api', 'web']) {
    const d = readFileSync(`${app}/Dockerfile`, 'utf8');
    assert.match(d, /FROM node:24-alpine AS build/, `${app}: etapa de compilare`);
    assert.match(d, /COPY --from=build/, `${app}: etapa finala`);
    assert.ok(existsSync(`${app}/.dockerignore`), `${app}/.dockerignore`);
  }
  assert.match(readFileSync('api/Dockerfile', 'utf8'), /npm ci --omit=dev/);
  assert.match(readFileSync('web/Dockerfile', 'utf8'), /FROM nginx:1\.29-alpine/);
  assert.ok(existsSync('simulator/Dockerfile'));
});

test('nginx: /api, /socket.io cu upgrade si rutele SPA', () => {
  const n = readFileSync('web/nginx.conf', 'utf8');
  assert.match(n, /location \/api\/ \{\s*proxy_pass http:\/\/api:3000;/);
  assert.match(n, /proxy_set_header Upgrade \$http_upgrade;/);
  assert.match(n, /try_files \$uri \/index\.html;/);
});

test('docker-compose.yml: db, api, web, simulator (profilul demo); doar interfata are port public', () => {
  const c = readFileSync('docker-compose.yml', 'utf8');
  for (const s of ['db:', 'api:', 'web:', 'simulator:']) assert.ok(c.includes(`\n  ${s}`), s);
  assert.match(c, /DATABASE_URL: postgresql:\/\/hm_app:hm_app_parola@db:5432\/healthmonitor/);
  assert.match(c, /condition: service_healthy/);
  assert.match(c, /profiles: \["demo"\]/);
  assert.match(c, /"\$\{WEB_PORT:-8080\}:80"/);
  assert.match(c, /"127\.0\.0\.1:\$\{DB_PORT:-5432\}:5432"/, 'baza doar pe calculatorul local');
  // serviciul api nu publica porturi
  const api = c.split('\n  api:')[1].split('\n  web:')[0];
  assert.doesNotMatch(api, /ports:/);
  assert.ok(existsSync('.env.example'));
});
