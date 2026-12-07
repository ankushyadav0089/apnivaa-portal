#!/usr/bin/env node
/**
 * Local development PostgreSQL helper (Windows/macOS/Linux).
 * Creates a private, trust-auth cluster on port 55432 so the app can be
 * tested without touching any existing PostgreSQL installation.
 *
 * Commands: init | start | stop | status
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, appendFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const dataDir = join(root, '.data', 'pg');
const logFile = join(root, '.data', 'postgres.log');
const port = process.env.LOCAL_PG_PORT || '55432';
const dbName = process.env.LOCAL_PG_DB || 'qr_portal';

const candidates = [
  process.env.PGBIN,
  'C:\\Program Files\\PostgreSQL\\17\\bin',
  'C:\\Program Files\\PostgreSQL\\18\\bin',
  '/usr/lib/postgresql/17/bin',
  '/usr/lib/postgresql/16/bin',
  '/opt/homebrew/opt/postgresql@17/bin',
  '/usr/local/opt/postgresql@17/bin',
].filter(Boolean);

function bin(name) {
  for (const dir of candidates) {
    const full = join(dir, process.platform === 'win32' ? `${name}.exe` : name);
    if (existsSync(full)) return full;
  }
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], {
    encoding: 'utf8',
  });
  if (probe.status === 0) return probe.stdout.trim().split(/\r?\n/)[0];
  throw new Error(
    `Could not find ${name}. Install PostgreSQL 14+ or set PGBIN to its bin directory.`,
  );
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: options.quiet ? 'pipe' : 'inherit',
    encoding: 'utf8',
    ...options,
  });
  if (result.status !== 0 && !options.allowFail) {
    throw new Error(`${command} exited with code ${result.status}`);
  }
  return result;
}

function isRunning() {
  const result = run(bin('pg_isready'), ['-h', '127.0.0.1', '-p', port], {
    quiet: true,
    allowFail: true,
  });
  return result.status === 0;
}

async function waitForReady(attempts = 40) {
  for (let i = 0; i < attempts; i += 1) {
    if (isRunning()) return true;
    await sleep(250);
  }
  return false;
}

function start() {
  if (isRunning()) {
    console.log(`PostgreSQL already running on 127.0.0.1:${port}`);
    return;
  }
  if (!existsSync(dataDir)) {
    throw new Error('Local database is not initialised. Run: npm run local:db:init');
  }
  mkdirSync(join(root, '.data'), { recursive: true });
  run(bin('pg_ctl'), ['-D', dataDir, '-l', logFile, '-o', `-p ${port}`, 'start']);
}

async function init() {
  if (!existsSync(dataDir)) {
    mkdirSync(join(root, '.data'), { recursive: true });
    console.log(`Initialising local PostgreSQL cluster in ${dataDir} ...`);
    run(bin('initdb'), [
      '-D',
      dataDir,
      '-U',
      'postgres',
      '-A',
      'trust',
      '--encoding=UTF8',
      '--no-locale',
    ]);
  }

  start();
  if (!(await waitForReady())) {
    throw new Error(`PostgreSQL did not become ready. Check ${logFile}`);
  }

  const psql = bin('psql');
  const exists = run(
    psql,
    [
      '-h',
      '127.0.0.1',
      '-p',
      port,
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-tAc',
      `SELECT 1 FROM pg_database WHERE datname='${dbName}'`,
    ],
    { quiet: true },
  ).stdout.trim();

  if (!exists) {
    console.log(`Creating database "${dbName}" ...`);
    run(bin('createdb'), [
      '-h',
      '127.0.0.1',
      '-p',
      port,
      '-U',
      'postgres',
      dbName,
    ]);
  }

  console.log('Applying database schema ...');
  run(psql, [
    '-h',
    '127.0.0.1',
    '-p',
    port,
    '-U',
    'postgres',
    '-d',
    dbName,
    '-v',
    'ON_ERROR_STOP=1',
    '-f',
    join(root, 'db', 'schema.sql'),
  ]);

  const envPath = join(root, 'server', '.env');
  if (!existsSync(envPath)) {
    appendFileSync(
      envPath,
      [
        'NODE_ENV=development',
        'PORT=4000',
        'CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173',
        `DATABASE_URL=postgres://postgres@127.0.0.1:${port}/${dbName}`,
        'DATABASE_SSL=false',
        'STORAGE_DRIVER=local',
        'LOCAL_STORAGE_DIR=./storage',
        'IP_HASH_SECRET=local-dev-only-change-before-deploying',
        'MAX_DOCUMENT_MB=10',
        'MAX_SCREENSHOT_MB=5',
        'SERVE_CLIENT=false',
        '',
      ].join('\n'),
    );
    console.log('Created server/.env with local development settings.');
  }

  console.log('');
  console.log(`Local database ready: postgres://postgres@127.0.0.1:${port}/${dbName}`);
  console.log('Start the app with: npm run dev');
}

function stop() {
  if (!existsSync(dataDir)) return;
  if (!isRunning()) {
    console.log('Local PostgreSQL is not running.');
    return;
  }
  run(bin('pg_ctl'), ['-D', dataDir, 'stop', '-m', 'fast']);
}

function status() {
  console.log(
    isRunning()
      ? `PostgreSQL is running on 127.0.0.1:${port} (database: ${dbName}).`
      : `PostgreSQL is not running on 127.0.0.1:${port}.`,
  );
}

const command = process.argv[2] || 'status';
try {
  if (command === 'init') await init();
  else if (command === 'start') {
    start();
    console.log(`PostgreSQL start requested on 127.0.0.1:${port}.`);
  } else if (command === 'stop') stop();
  else if (command === 'status') status();
  else if (command === 'reset') {
    stop();
    rmSync(dataDir, { recursive: true, force: true });
    console.log('Local database removed. Run npm run local:db:init to recreate it.');
  } else {
    console.error('Usage: node scripts/local-db.js init|start|stop|status|reset');
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
