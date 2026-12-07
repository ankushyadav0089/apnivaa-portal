import app, { servingClient } from './app.js';
import config from './config.js';
import { closeDb, pool } from './db.js';
import { storage } from './storage.js';

const server = app.listen(config.port, () => {
  console.log('');
  console.log(`  QR payment portal API listening on http://localhost:${config.port}`);
  console.log(`  Environment : ${config.nodeEnv}`);
  console.log(`  Storage     : ${storage.name}`);
  console.log(`  Fixed amount: ₹${config.amountRupees}`);
  console.log(`  Web app     : ${servingClient ? `http://localhost:${config.port}` : 'http://localhost:5173 (Vite dev server)'}`);
  console.log('');
});

async function shutdown(signal) {
  console.log(`\n[api] ${signal} received, shutting down...`);
  server.close(async () => {
    await closeDb().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (error) => {
  console.error('[api] Unhandled rejection:', error);
});

pool.on('connect', () => {
  // Connection established; kept quiet to avoid noisy logs.
});
