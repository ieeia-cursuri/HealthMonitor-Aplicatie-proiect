// =====================================================================
// Ruleaza toate testele proiectului (Windows, Linux, macOS, GitHub Actions).
//   1. testele de structura (tests/structura/*.test.mjs, cu node:test);
//   2. porneste o baza de test separata (containerul hm-app-test), creata
//      din scripturile sql/ exact ca baza de lucru, si ruleaza tests/db/*.sql;
//   3. pentru fiecare aplicatie (simulator/, api/, web/) care exista:
//      instaleaza pachetele (daca lipsesc) si ruleaza "npm test";
//   4. opreste si sterge baza de test.
// Utilizare (din radacina proiectului):
//   node tests/ruleaza.mjs [--pastreaza-serverul]
// Necesita: Node.js 24 si Docker pornit.
// =====================================================================
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const radacina = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(radacina);

const PASTREAZA = process.argv.includes('--pastreaza-serverul');
const PORT = process.env.TEST_DB_PORT ?? '55432';
const PE_WINDOWS = process.platform === 'win32';
const COMPOSE = ['compose', '-f', 'tests/docker-compose.test.yml', '-p', 'hm-app-test'];

// Serverul se conecteaza la baza cu utilizatorul folosit in etapa curenta:
// postgres pana la lucrarea 6, apoi hm_app (cu drepturi minime, sql/08_drepturi_api.sql).
const UTILIZATOR = existsSync('sql/08_drepturi_api.sql') ? 'hm_app:hm_app_parola' : 'postgres:postgres';

// variabilele de mediu primite de testele aplicatiilor (doar valori de test)
const MEDIU_TESTE = {
  ...process.env,
  TEST_DB_PORT: PORT,
  DATABASE_URL: `postgresql://${UTILIZATOR}@127.0.0.1:${PORT}/healthmonitor`,
  DATABASE_URL_ADMIN: `postgresql://postgres:postgres@127.0.0.1:${PORT}/healthmonitor`,
  JWT_SECRET: 'secret-doar-pentru-teste',
  DEVICE_KEY: 'cheie-dispozitive-test',
};

let esecuri = 0;

function ruleaza(comanda, argumente, optiuni = {}) {
  const r = spawnSync(comanda, argumente, {
    encoding: 'utf8',
    shell: PE_WINDOWS && comanda === 'npm',   // pe Windows npm este npm.cmd
    ...optiuni,
  });
  return { ok: r.status === 0, iesire: (r.stdout ?? '') + (r.stderr ?? '') };
}

function rezultat(ok, nume, iesire = '') {
  console.log(`  [${ok ? 'OK' : 'ESEC'}]${ok ? '  ' : ''} ${nume}`);
  if (!ok) {
    esecuri++;
    console.log(iesire.trimEnd().split('\n').map((l) => '         ' + l).join('\n'));
  }
}

// 1. structura -------------------------------------------------------
const teste = existsSync('tests/structura')
  ? readdirSync('tests/structura').filter((f) => f.endsWith('.test.mjs')).sort()
  : [];
if (teste.length > 0) {
  console.log('Testele de structura (tests/structura/):');
  for (const t of teste) {
    const r = ruleaza(process.execPath, ['--test', '--test-reporter=dot', `tests/structura/${t}`]);
    rezultat(r.ok, t, r.iesire);
  }
}

// 2. baza de date ----------------------------------------------------
console.log('Pornesc baza de test (hm-app-test, creata din sql/)...');
const pornire = ruleaza('docker', [...COMPOSE, 'up', '-d', '--wait'], {
  env: { ...process.env, TEST_DB_PORT: PORT },
});
if (!pornire.ok) {
  console.log('Nu pot porni baza de test. Este pornit Docker? Au rulat scripturile din sql/?');
  console.log(ruleaza('docker', [...COMPOSE, 'logs', '--tail', '30']).iesire);
  ruleaza('docker', [...COMPOSE, 'down']);
  process.exit(1);
}

try {
  const fisiere = readdirSync('tests/db').filter((f) => f.endsWith('.sql')).sort();
  console.log('Testele bazei de date (tests/db/):');
  for (const f of fisiere) {
    const r = ruleaza('docker', ['exec', '-e', 'PGOPTIONS=-c client_min_messages=warning', 'hm-app-test',
      'psql', '-X', '-q', '-U', 'postgres', '-d', 'healthmonitor', '-v', 'ON_ERROR_STOP=1',
      '-f', `/teste/db/${f}`]);
    rezultat(r.ok, f, r.iesire);
  }

  // 3. aplicatiile ---------------------------------------------------
  for (const app of ['simulator', 'api', 'web']) {
    if (!existsSync(join(app, 'package.json'))) continue;
    console.log(`Aplicatia ${app}/:`);
    if (process.env.CI || !existsSync(join(app, 'node_modules'))) {
      const inst = ruleaza('npm', ['ci', '--no-audit', '--no-fund'], { cwd: app });
      rezultat(inst.ok, 'npm ci', inst.iesire);
      if (!inst.ok) continue;
    }
    const r = ruleaza('npm', ['test'], { cwd: app, env: MEDIU_TESTE });
    rezultat(r.ok, 'npm test', r.iesire);
    if (r.ok) {
      // un rezumat scurt: liniile cu numarul de teste
      const rez = r.iesire.split('\n').filter((l) => /Tests? .*(passed|failed)|# (pass|fail)/.test(l));
      rez.forEach((l) => console.log('         ' + l.trim()));
    }
  }
} finally {
  if (!PASTREAZA) ruleaza('docker', [...COMPOSE, 'down']);
}

if (esecuri === 0) {
  console.log('TOATE TESTELE AU TRECUT.');
  process.exit(0);
}
console.log(`${esecuri} test(e) au esuat.`);
process.exit(1);
