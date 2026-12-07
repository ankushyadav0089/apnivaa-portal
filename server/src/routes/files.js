import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { downloadSignatureMatches } from '../security.js';
import { query } from '../db.js';
import { storage } from '../storage.js';

const router = Router();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const downloadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many download requests. Please wait.' });
  },
});

function contentDisposition(name) {
  const fallback = String(name || 'document')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_')
    .slice(0, 120);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(
    String(name || 'document'),
  )}`;
}

async function findFile(kind, id) {
  if (kind === 'proof') {
    const result = await query(
      `SELECT payment_proof_key AS storage_key,
              payment_proof_name AS name,
              payment_proof_mime AS mime_type
       FROM submissions
       WHERE id = $1`,
      [id],
    );
    return result.rows[0] || null;
  }

  const result = await query(
    `SELECT d.storage_key, d.original_name AS name, d.mime_type
     FROM documents d
     WHERE d.id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

router.get('/:kind/:id', downloadLimiter, async (req, res) => {
  const kind = String(req.params.kind || '');
  const id = String(req.params.id || '');
  const expiresAt = Number.parseInt(String(req.query.exp || ''), 10);
  const signature = String(req.query.sig || '');

  if (
    !['proof', 'document'].includes(kind) ||
    !UUID_PATTERN.test(id) ||
    !Number.isFinite(expiresAt) ||
    expiresAt < Math.floor(Date.now() / 1000)
  ) {
    return res.status(403).json({
      error: 'This download link is invalid or has expired. Open /manage for a fresh link.',
    });
  }

  if (!downloadSignatureMatches(kind, id, expiresAt, signature)) {
    return res.status(403).json({ error: 'This download link is invalid.' });
  }

  try {
    const file = await findFile(kind, id);
    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }

    const buffer = await storage.get(file.storage_key);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Disposition', contentDisposition(file.name));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.end(buffer);
  } catch (error) {
    console.error('[files] Download failed:', error?.message || error);
    return res.status(404).json({ error: 'File could not be retrieved.' });
  }
});

export default router;
