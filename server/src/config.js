import { resolve } from 'node:path';
import dotenv from 'dotenv';

const serverRoot = resolve(import.meta.dirname, '..');

dotenv.config({ path: resolve(serverRoot, '.env'), quiet: true });

function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function int(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: int(process.env.PORT, 4000),
  serverRoot,
  clientOrigins: origins,
  trustProxy: process.env.TRUST_PROXY || '',
  databaseUrl: process.env.DATABASE_URL || '',
  databaseSsl: bool(process.env.DATABASE_SSL, false),
  storage: {
    driver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
    localDir: resolve(serverRoot, process.env.LOCAL_STORAGE_DIR || './storage'),
    bucket: process.env.S3_BUCKET || '',
    region: process.env.S3_REGION || 'ap-south-1',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    endpoint: process.env.S3_ENDPOINT || '',
    forcePathStyle: bool(process.env.S3_FORCE_PATH_STYLE, false),
    serverSideEncryption:
      process.env.S3_SERVER_SIDE_ENCRYPTION === undefined
        ? 'AES256'
        : process.env.S3_SERVER_SIDE_ENCRYPTION || '',
  },
  limits: {
    screenshotBytes: int(process.env.MAX_SCREENSHOT_MB, 5) * 1024 * 1024,
    documentBytes: int(process.env.MAX_DOCUMENT_MB, 10) * 1024 * 1024,
    documentsPerSubmission: int(process.env.MAX_DOCUMENTS_PER_SUBMISSION, 20),
    documentsPerRequest: int(process.env.MAX_DOCUMENTS_PER_REQUEST, 10),
    documentsTotalBytes: int(process.env.MAX_DOCUMENTS_TOTAL_MB, 40) * 1024 * 1024,
  },
  ipHashSecret: process.env.IP_HASH_SECRET || '',
  turnstile: {
    secretKey: process.env.TURNSTILE_SECRET_KEY || '',
  },
  rateLimits: {
    paymentPerHour: int(process.env.PAYMENT_RATE_LIMIT_PER_HOUR, 5),
    uploadPerHour: int(process.env.UPLOAD_RATE_LIMIT_PER_HOUR, 30),
  },
  serveClient: bool(process.env.SERVE_CLIENT, false),
  operator: {
    key: process.env.OPERATOR_KEY || '',
    linkTtlSeconds: int(process.env.DOCUMENT_LINK_TTL_SECONDS, 900),
    signingSecret: '',
  },
  amountRupees: 999,
  amountPaise: 99900,
};

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to server/.env and configure it.');
}

if (!config.ipHashSecret) {
  if (config.isProduction) {
    throw new Error('IP_HASH_SECRET must be set in production.');
  }
  config.ipHashSecret = 'development-only-insecure-secret';
}

config.operator.signingSecret =
  process.env.DOCUMENT_LINK_SECRET || config.ipHashSecret;

if (config.isProduction && !config.operator.key) {
  console.warn(
    '[config] OPERATOR_KEY is not set. The private document console at /manage will stay disabled.',
  );
}

if (config.isProduction && config.storage.driver !== 's3') {
  console.warn(
    '[config] WARNING: STORAGE_DRIVER is not "s3". Use private cloud storage in production.',
  );
}

if (config.isProduction && config.ipHashSecret.length < 32) {
  console.warn('[config] WARNING: IP_HASH_SECRET should be at least 32 characters long.');
}

export default config;
