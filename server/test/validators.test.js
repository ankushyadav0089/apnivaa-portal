import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { validateUpload } from '../src/files.js';
import { generatePublicId, PUBLIC_ID_PATTERN } from '../src/publicId.js';
import {
  normalizeMobile,
  normalizeUtr,
  validateAntiSpam,
  validatePaymentFields,
} from '../src/validation.js';

const fixtures = resolve(import.meta.dirname, 'fixtures');

async function fixture(name) {
  const buffer = await readFile(resolve(fixtures, name));
  return {
    originalname: name,
    buffer,
    size: buffer.length,
  };
}

function paymentBody(overrides = {}) {
  return {
    fullName: 'Test Customer',
    mobile: '9876543210',
    email: '',
    utr: 'TEST12345678',
    paidConfirmed: 'true',
    formStartedAt: String(Date.now() - 5000),
    website: '',
    ...overrides,
  };
}

test('normalises Indian mobile numbers', () => {
  assert.equal(normalizeMobile('+91 98765 43210'), '9876543210');
  assert.equal(normalizeMobile('098765-43210'), '9876543210');
  assert.equal(normalizeMobile('9876543210'), '9876543210');
  assert.equal(normalizeMobile('12345'), '12345');
});

test('normalises UTR values', () => {
  assert.equal(normalizeUtr(' utr-123 456 '), 'UTR123456');
  assert.equal(normalizeUtr('abcd!@#$1234'), 'ABCD1234');
  assert.equal(normalizeUtr('a'.repeat(50)).length, 30);
});

test('accepts valid payment fields and normalises values', () => {
  const result = validatePaymentFields(paymentBody({ email: ' test@example.com ' }));
  assert.deepEqual(result, {
    fullName: 'Test Customer',
    mobile: '9876543210',
    email: 'test@example.com',
    utr: 'TEST12345678',
  });
});

test('rejects invalid payment fields with field errors', () => {
  assert.throws(
    () =>
      validatePaymentFields(
        paymentBody({
          fullName: 'A',
          mobile: '123',
          email: 'not-an-email',
          utr: '123',
          paidConfirmed: '',
        }),
      ),
    (error) => {
      assert.equal(error.statusCode, 400);
      assert.ok(error.fields.fullName);
      assert.ok(error.fields.mobile);
      assert.ok(error.fields.email);
      assert.ok(error.fields.utr);
      assert.ok(error.fields.paidConfirmed);
      return true;
    },
  );
});

test('email remains optional', () => {
  const result = validatePaymentFields(paymentBody({ email: '   ' }));
  assert.equal(result.email, null);
});

test('anti-spam rejects honeypot and instant submissions', () => {
  assert.throws(
    () => validateAntiSpam(paymentBody({ website: 'https://spam.example' })),
    /could not be processed/i,
  );
  assert.throws(
    () => validateAntiSpam(paymentBody({ formStartedAt: String(Date.now()) })),
    /take a moment/i,
  );
  assert.doesNotThrow(() => validateAntiSpam(paymentBody()));
});

test('submission IDs are unique and well formed', () => {
  const ids = new Set();
  for (let index = 0; index < 500; index += 1) {
    const id = generatePublicId(new Date('2026-12-07T00:00:00Z'));
    assert.ok(PUBLIC_ID_PATTERN.test(id), id);
    assert.ok(id.startsWith('APV-261207-'));
    ids.add(id);
  }
  assert.equal(ids.size, 500);
});

test('validates PNG, JPG and PDF documents', async () => {
  const png = await validateUpload(await fixture('test.png'), {
    kind: 'document',
    maxBytes: 10 * 1024 * 1024,
  });
  assert.equal(png.mime, 'image/png');

  const jpg = await validateUpload(await fixture('test.jpg'), {
    kind: 'document',
    maxBytes: 10 * 1024 * 1024,
  });
  assert.equal(jpg.mime, 'image/jpeg');

  const pdf = await validateUpload(await fixture('test.pdf'), {
    kind: 'document',
    maxBytes: 10 * 1024 * 1024,
  });
  assert.equal(pdf.mime, 'application/pdf');
});

test('validates DOCX by package contents', async () => {
  const docx = await validateUpload(await fixture('test.docx'), {
    kind: 'document',
    maxBytes: 10 * 1024 * 1024,
  });
  assert.equal(
    docx.mime,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
  assert.equal(docx.extension, 'docx');
});

test('validates legacy DOC signatures', async () => {
  const buffer = Buffer.concat([
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
    Buffer.alloc(32),
    Buffer.from('WordDocument', 'utf16le'),
  ]);
  const doc = await validateUpload(
    { originalname: 'letter.doc', buffer, size: buffer.length },
    { kind: 'document', maxBytes: 10 * 1024 * 1024 },
  );
  assert.equal(doc.mime, 'application/msword');
  assert.equal(doc.extension, 'doc');
});

test('rejects disallowed, mismatched, fake and oversized files', async () => {
  await assert.rejects(
    validateUpload(
      { originalname: 'malware.exe', buffer: Buffer.from('MZ'), size: 2 },
      { kind: 'document', maxBytes: 1024 },
    ),
    /not allowed/i,
  );

  const png = await fixture('test.png');
  await assert.rejects(
    validateUpload(
      { ...png, originalname: 'fake.pdf' },
      { kind: 'document', maxBytes: 1024 },
    ),
    /does not appear to be a valid file/i,
  );

  await assert.rejects(
    validateUpload(
      { originalname: 'fake.docx', buffer: Buffer.from('not a zip'), size: 9 },
      { kind: 'document', maxBytes: 1024 },
    ),
    /does not appear to be a valid file/i,
  );

  const jpg = await fixture('test.jpg');
  await assert.rejects(
    validateUpload(
      { ...jpg, originalname: 'big.jpg' },
      { kind: 'document', maxBytes: 100 },
    ),
    /too large/i,
  );
});

test('screenshot validation only accepts images', async () => {
  const jpg = await fixture('test.jpg');
  const screenshot = await validateUpload(
    { ...jpg, originalname: 'payment.jpg' },
    { kind: 'screenshot', maxBytes: 5 * 1024 * 1024 },
  );
  assert.equal(screenshot.mime, 'image/jpeg');

  const pdf = await fixture('test.pdf');
  await assert.rejects(
    validateUpload(
      { ...pdf, originalname: 'payment.pdf' },
      { kind: 'screenshot', maxBytes: 5 * 1024 * 1024 },
    ),
    /not allowed/i,
  );
});

test('original filenames are sanitised', async () => {
  const pdf = await fixture('test.pdf');
  const result = await validateUpload(
    { ...pdf, originalname: '..\\..\\invoice.pdf' },
    { kind: 'document', maxBytes: 1024 * 1024 },
  );
  assert.ok(!result.originalName.includes('\\'));
  assert.ok(!result.originalName.includes('/'));
  assert.ok(result.originalName.endsWith('.pdf'));
});

test('upload tokens are hashed and compared in constant time', async () => {
  process.env.DATABASE_URL ||= 'postgres://test:test@127.0.0.1:5432/test';
  process.env.IP_HASH_SECRET ||= 'test-secret-that-is-long-enough';
  const { generateUploadToken, hashToken, tokensMatch } = await import(
    '../src/security.js'
  );
  const token = generateUploadToken();
  const hash = hashToken(token);
  assert.notEqual(token, hash);
  assert.equal(hash.length, 64);
  assert.equal(tokensMatch(token, hash), true);
  assert.equal(tokensMatch(`${token}x`, hash), false);
  assert.equal(tokensMatch('', hash), false);
});

test('document download signatures are verifiable and tamper-proof', async () => {
  process.env.DATABASE_URL ||= 'postgres://test:test@127.0.0.1:5432/test';
  process.env.IP_HASH_SECRET ||= 'test-secret-that-is-long-enough';
  const { signDownloadUrl, downloadSignatureMatches } = await import(
    '../src/security.js'
  );
  const expiresAt = Math.floor(Date.now() / 1000) + 900;
  const signature = signDownloadUrl('document', 'abc-123', expiresAt);

  assert.equal(
    downloadSignatureMatches('document', 'abc-123', expiresAt, signature),
    true,
  );
  assert.equal(
    downloadSignatureMatches('proof', 'abc-123', expiresAt, signature),
    false,
  );
  assert.equal(
    downloadSignatureMatches('document', 'abc-124', expiresAt, signature),
    false,
  );
  assert.equal(
    downloadSignatureMatches('document', 'abc-123', expiresAt + 1, signature),
    false,
  );
  assert.equal(
    downloadSignatureMatches(
      'document',
      'abc-123',
      expiresAt,
      `${signature.slice(0, -1)}x`,
    ),
    false,
  );
});
