import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import config from '../config.js';
import { query } from '../db.js';
import { ValidationError } from '../errors.js';
import { operatorKeyMatches, signDownloadUrl } from '../security.js';

const router = Router();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_ID_PATTERN = /^APV-\d{6}-[A-Z2-9]{6}$/;

const operatorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many requests. Please wait and try again.' });
  },
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});

router.use(operatorLimiter);

function requireOperator(req, res, next) {
  if (!config.operator.key) {
    return res.status(503).json({
      error:
        'Private document access is not configured. Set OPERATOR_KEY on the server.',
    });
  }

  const supplied = String(
    req.get('x-operator-key') || req.query.key || '',
  ).slice(0, 512);
  if (!operatorKeyMatches(supplied)) {
    return res.status(401).json({ error: 'Invalid access key.' });
  }

  return next();
}

function signedLink(kind, id) {
  const expiresAt =
    Math.floor(Date.now() / 1000) + config.operator.linkTtlSeconds;
  const signature = signDownloadUrl(kind, id, expiresAt);
  return `/api/files/${kind}/${id}?exp=${expiresAt}&sig=${signature}`;
}

function serializeSubmission(row) {
  return {
    submissionId: row.public_id,
    fullName: row.full_name,
    mobile: row.mobile,
    email: row.email,
    utr: row.utr_number,
    amount: config.amountRupees,
    paymentStatus: row.payment_status,
    documentsStatus: row.documents_status,
    documentCount: Number(row.document_count || 0),
    createdAt: row.created_at,
    verifiedAt: row.verified_at,
    verificationNote: row.verification_note,
  };
}

router.get('/submissions', requireOperator, async (req, res, next) => {
  try {
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 25, 1),
      100,
    );
    const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

    const [rows, total] = await Promise.all([
      query(
        `SELECT s.*,
                (SELECT count(*) FROM documents d WHERE d.submission_id = s.id) AS document_count
         FROM submissions s
         ORDER BY s.created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      ),
      query('SELECT count(*)::int AS count FROM submissions'),
    ]);

    res.json({
      total: total.rows[0].count,
      limit,
      offset,
      submissions: rows.rows.map(serializeSubmission),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/submissions/:publicId', requireOperator, async (req, res, next) => {
  try {
    const publicId = String(req.params.publicId || '');
    if (!PUBLIC_ID_PATTERN.test(publicId)) {
      throw new ValidationError('Submission not found.', {}, 404);
    }

    const result = await query('SELECT * FROM submissions WHERE public_id = $1', [
      publicId,
    ]);
    if (result.rows.length === 0) {
      throw new ValidationError('Submission not found.', {}, 404);
    }
    const submission = result.rows[0];

    const documents = await query(
      `SELECT id, original_name, mime_type, size_bytes, created_at
       FROM documents
       WHERE submission_id = $1
       ORDER BY created_at ASC`,
      [submission.id],
    );

    res.json({
      ...serializeSubmission({
        ...submission,
        document_count: documents.rows.length,
      }),
      proof: {
        name: submission.payment_proof_name,
        mimeType: submission.payment_proof_mime,
        sizeBytes: submission.payment_proof_size,
        url: signedLink('proof', submission.id),
      },
      documents: documents.rows.map((row) => ({
        id: row.id,
        originalName: row.original_name,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at,
        url: signedLink('document', row.id),
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/submissions/:publicId', requireOperator, async (req, res, next) => {
  try {
    const publicId = String(req.params.publicId || '');
    if (!PUBLIC_ID_PATTERN.test(publicId)) {
      throw new ValidationError('Submission not found.', {}, 404);
    }

    const status = String(req.body?.paymentStatus || '');
    if (!['unverified', 'verified', 'rejected'].includes(status)) {
      throw new ValidationError('Choose a valid payment status.', {
        paymentStatus: 'Use verified, rejected or unverified.',
      });
    }

    const note = String(req.body?.note || '').trim().slice(0, 500) || null;

    const result = await query(
      `UPDATE submissions
       SET payment_status = $2,
           verified_at = CASE WHEN $2 = 'verified' THEN now() ELSE NULL END,
           verification_note = $3
       WHERE public_id = $1
       RETURNING public_id, payment_status, documents_status, verified_at,
                 verification_note, updated_at`,
      [publicId, status, note],
    );
    if (result.rows.length === 0) {
      throw new ValidationError('Submission not found.', {}, 404);
    }

    res.json({
      submissionId: result.rows[0].public_id,
      paymentStatus: result.rows[0].payment_status,
      documentsStatus: result.rows[0].documents_status,
      verifiedAt: result.rows[0].verified_at,
      verificationNote: result.rows[0].verification_note,
      updatedAt: result.rows[0].updated_at,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/files/:kind/:id', requireOperator, (req, res) => {
  const { kind, id } = req.params;
  if (
    !['proof', 'document'].includes(kind) ||
    !UUID_PATTERN.test(String(id || ''))
  ) {
    return res.status(400).json({ error: 'Invalid file reference.' });
  }
  return res.json({ url: signedLink(kind, id) });
});

export default router;
