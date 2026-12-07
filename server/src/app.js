import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import multer from 'multer';
import config from './config.js';
import { query } from './db.js';
import { ValidationError } from './errors.js';
import submissionsRouter from './routes/submissions.js';
import manageRouter from './routes/manage.js';
import filesRouter from './routes/files.js';

const app = express();

app.disable('x-powered-by');

if (config.trustProxy) {
  const proxy = /^\d+$/.test(String(config.trustProxy))
    ? Number(config.trustProxy)
    : config.trustProxy === 'true'
      ? 1
      : config.trustProxy;
  app.set('trust proxy', proxy);
}

const clientDist = resolve(config.serverRoot, '..', 'client', 'dist');
const servingClient = config.serveClient && existsSync(resolve(clientDist, 'index.html'));

app.use(
  helmet({
    contentSecurityPolicy: servingClient
      ? {
          directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            objectSrc: ["'none'"],
            formAction: ["'self'"],
            scriptSrc: [
              "'self'",
              'https://challenges.cloudflare.com',
            ],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'blob:'],
            connectSrc: ["'self'", 'https://challenges.cloudflare.com'],
            frameSrc: ['https://challenges.cloudflare.com'],
            fontSrc: ["'self'", 'data:'],
          },
        }
      : false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, '');
      return callback(null, config.clientOrigins.includes(normalized));
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Upload-Token', 'X-Operator-Key'],
    maxAge: 86400,
  }),
);

app.use(express.json({ limit: '32kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.use('/api/submissions', submissionsRouter);
app.use('/api/manage', manageRouter);
app.use('/api/files', filesRouter);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

if (servingClient) {
  app.use(
    '/assets',
    express.static(resolve(clientDist, 'assets'), {
      immutable: true,
      maxAge: '1y',
    }),
  );
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(resolve(clientDist, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error instanceof ValidationError) {
    return res.status(error.statusCode).json({
      error: error.message,
      fields: error.fields,
    });
  }

  if (error instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'One of your files is too large.',
      LIMIT_FILE_COUNT: 'Too many files in one upload.',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file upload.',
      LIMIT_FIELD_VALUE: 'One of the form fields is too large.',
    };
    return res.status(413).json({
      error: messages[error.code] || 'The upload could not be processed.',
      fields: {},
    });
  }

  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request is too large.' });
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  console.error('[api] Unhandled error:', error);
  return res.status(500).json({
    error: 'Something went wrong. Please try again or contact support.',
  });
});

export { servingClient };
export default app;
