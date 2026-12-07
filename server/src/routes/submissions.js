import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import config from '../config.js';
import { query, withTransaction } from '../db.js';
import { ValidationError, textValue } from '../errors.js';
import { validateUpload } from '../files.js';
import { generatePublicId } from '../publicId.js';
import { generateUploadToken, hashIp, hashToken, tokensMatch, clientIp } from '../security.js';
import { makeStorageKey, storage } from '../storage.js';
import { verifyTurnstile } from '../turnstile.js';
import { validateAntiSpam, validatePaymentFields } from '../validation.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const paymentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.limits.screenshotBytes,
    files: 1,
    fields: 30,
    fieldSize: 20 * 1024,
  },
});

const documentsUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.limits.documentBytes,
    files: config.limits.documentsPerRequest,
    fields: 10,
    fieldSize: 20 * 1024,
  },
});

function rateLimiter(limit, windowMs = 60 * 60 * 1000) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        error: 'Too many requests. Please wait a while and try again.',
      });
    },
  });
}

const paymentLimiter = rateLimiter(config.rateLimits.paymentPerHour);
const uploadLimiter = rateLimiter(config.rateLimits.uploadPerHour);
const statusLimiter = rateLimiter(120, 15 * 60 * 1000);

function isUniqueViolation(error, constraint) {
  return error?.code === '23505' && (!constraint || error.constraint === constraint);
}

function submissionErrorForDb(error) {
  if (isUniqueViolation(error, 'submissions_utr_number_key')) {
    return new ValidationError(
      'This UTR has already been submitted. Check the transaction ID or contact support if you believe this is a mistake.',
      { utr: 'This UTR is already linked to another submission.' },
      409,
    );
  }
  return error;
}

async function insertSubmission(data) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const publicId = generatePublicId();
    try {
      const result = await query(
        `INSERT INTO submissions (
           public_id, access_token_hash, full_name, mobile, email, utr_number,
           amount_paise, payment_proof_key, payment_proof_name, payment_proof_mime,
           payment_proof_size, ip_hash, user_agent
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING public_id, full_name, mobile, email, payment_status,
                   documents_status, created_at`,
        [
          publicId,
          data.accessTokenHash,
          data.fullName,
          data.mobile,
          data.email,
          data.utr,
          config.amountPaise,
          data.proofKey,
          data.proofName,
          data.proofMime,
          data.proofSize,
          data.ipHash,
          data.userAgent,
        ],
      );
      return result.rows[0];
    } catch (error) {
      if (isUniqueViolation(error, 'submissions_public_id_key')) {
        lastError = error;
        continue;
      }
      throw submissionErrorForDb(error);
    }
  }
  throw lastError || new Error('Could not allocate a unique submission ID.');
}

async function getAuthorizedSubmission(req) {
  const publicId = String(req.params.submissionId || '');
  if (!/^APV-\d{6}-[A-Z2-9]{6}$/.test(publicId)) {
    throw new ValidationError('Submission not found.', {}, 404);
  }

  const token = String(
    req.get('x-upload-token') || textValue(req.body?.uploadToken) || '',
  ).slice(0, 512);
  if (!token) {
    throw new ValidationError('Upload token is missing. Please reopen the upload page.', {}, 401);
  }

  const result = await query('SELECT * FROM submissions WHERE public_id = $1', [publicId]);
  const submission = result.rows[0];
  if (!submission || !tokensMatch(token, submission.access_token_hash)) {
    throw new ValidationError(
      'This upload link is invalid or has expired. Please contact support with your Submission ID.',
      {},
      401,
    );
  }
  return submission;
}

router.post(
  '/payment',
  paymentLimiter,
  paymentUpload.single('screenshot'),
  async (req, res, next) => {
    let storedKey = null;
    try {
      validateAntiSpam(req.body);
      const fields = validatePaymentFields(req.body);
      await verifyTurnstile(req.body, clientIp(req));

      if (!req.file) {
        throw new ValidationError('Upload a screenshot of your payment.', {
          screenshot: 'Payment screenshot is required.',
        });
      }

      const proof = await validateUpload(req.file, {
        kind: 'screenshot',
        maxBytes: config.limits.screenshotBytes,
      });

      const uploadToken = generateUploadToken();
      const proofKey = makeStorageKey(generatePublicId(), 'payment-proof', proof.extension);

      await storage.put(proofKey, req.file.buffer, proof.mime);
      storedKey = proofKey;

      const row = await insertSubmission({
        accessTokenHash: hashToken(uploadToken),
        ...fields,
        proofKey,
        proofName: proof.originalName,
        proofMime: proof.mime,
        proofSize: proof.size,
        ipHash: hashIp(clientIp(req)),
        userAgent: String(req.get('user-agent') || '').slice(0, 500) || null,
      });

      res.status(201).json({
        submissionId: row.public_id,
        uploadToken,
        amount: config.amountRupees,
        fullName: row.full_name,
        mobile: row.mobile,
        email: row.email,
        paymentStatus: row.payment_status,
        documentsStatus: row.documents_status,
        createdAt: row.created_at,
      });
    } catch (error) {
      if (storedKey) {
        await storage.remove(storedKey).catch(() => {});
      }
      next(error);
    }
  },
);

router.post(
  '/:submissionId/documents',
  uploadLimiter,
  documentsUpload.array('documents', config.limits.documentsPerRequest),
  async (req, res, next) => {
    const uploadedKeys = [];
    try {
      const submission = await getAuthorizedSubmission(req);

      if (submission.payment_status === 'rejected') {
        throw new ValidationError(
          'This submission cannot accept documents. Please contact support with your Submission ID.',
          {},
          403,
        );
      }

      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        throw new ValidationError('Choose at least one document to upload.', {
          documents: 'Add at least one document.',
        });
      }

      if (files.length > config.limits.documentsPerRequest) {
        throw new ValidationError(
          `Upload at most ${config.limits.documentsPerRequest} files at a time.`,
          { documents: 'Too many files in one upload.' },
        );
      }

      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      if (totalBytes > config.limits.documentsTotalBytes) {
        throw new ValidationError(
          `The total upload is too large. Maximum is ${Math.round(
            config.limits.documentsTotalBytes / (1024 * 1024),
          )} MB per submission.`,
          { documents: 'Reduce the number or size of files.' },
        );
      }

      const validatedFiles = await Promise.all(
        files.map((file) =>
          validateUpload(file, {
            kind: 'document',
            maxBytes: config.limits.documentBytes,
          }),
        ),
      );

      const existing = await query(
        'SELECT count(*)::int AS count FROM documents WHERE submission_id = $1',
        [submission.id],
      );
      if (
        existing.rows[0].count + validatedFiles.length >
        config.limits.documentsPerSubmission
      ) {
        throw new ValidationError(
          `You can upload up to ${config.limits.documentsPerSubmission} documents in total.`,
          { documents: 'Document limit reached.' },
        );
      }

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const validated = validatedFiles[index];
        const key = makeStorageKey(
          submission.public_id,
          'documents',
          validated.extension,
        );
        await storage.put(key, file.buffer, validated.mime);
        uploadedKeys.push(key);
      }

      const inserted = await withTransaction(async (client) => {
        // Serialise concurrent uploads for the same submission.
        await client.query('SELECT id FROM submissions WHERE id = $1 FOR UPDATE', [
          submission.id,
        ]);
        const countResult = await client.query(
          'SELECT count(*)::int AS count FROM documents WHERE submission_id = $1',
          [submission.id],
        );
        if (
          countResult.rows[0].count + validatedFiles.length >
          config.limits.documentsPerSubmission
        ) {
          throw new ValidationError(
            `You can upload up to ${config.limits.documentsPerSubmission} documents in total.`,
            { documents: 'Document limit reached.' },
          );
        }

        const rows = [];
        for (let index = 0; index < validatedFiles.length; index += 1) {
          const validated = validatedFiles[index];
          const result = await client.query(
            `INSERT INTO documents
               (submission_id, original_name, storage_key, mime_type, size_bytes)
             VALUES ($1,$2,$3,$4,$5)
             RETURNING original_name, mime_type, size_bytes, created_at`,
            [
              submission.id,
              validated.originalName,
              uploadedKeys[index],
              validated.mime,
              validated.size,
            ],
          );
          rows.push(result.rows[0]);
        }

        await client.query(
          `UPDATE submissions
           SET documents_status = 'received'
           WHERE id = $1`,
          [submission.id],
        );

        return rows;
      });

      res.status(201).json({
        submissionId: submission.public_id,
        documentsStatus: 'received',
        paymentStatus: submission.payment_status,
        documents: inserted.map((row) => ({
          originalName: row.original_name,
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
          createdAt: row.created_at,
        })),
      });
    } catch (error) {
      await Promise.allSettled(uploadedKeys.map((key) => storage.remove(key)));
      next(error);
    }
  },
);

router.get('/:submissionId', statusLimiter, async (req, res, next) => {
  try {
    const submission = await getAuthorizedSubmission(req);
    const documents = await query(
      `SELECT original_name, mime_type, size_bytes, created_at
       FROM documents
       WHERE submission_id = $1
       ORDER BY created_at ASC`,
      [submission.id],
    );

    res.json({
      submissionId: submission.public_id,
      amount: config.amountRupees,
      paymentStatus: submission.payment_status,
      documentsStatus: submission.documents_status,
      verifiedAt: submission.verified_at,
      createdAt: submission.created_at,
      documents: documents.rows.map((row) => ({
        originalName: row.original_name,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', (req, res) => {
  res.status(404).json({ error: 'Submission not found.' });
});

export default router;
