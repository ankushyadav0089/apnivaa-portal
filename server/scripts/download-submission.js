/**
 * Operator-only utility for manual payment verification.
 * Downloads a submission's private proof and documents to a local folder.
 *
 * Usage: npm run verify:download -- APV-260101-ABC123 [output-dir]
 *
 * This is intentionally a CLI tool, not a web admin panel. It uses the
 * database connection and private storage credentials from server/.env.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import config from '../src/config.js';
import { closeDb, query } from '../src/db.js';
import { storage } from '../src/storage.js';

const publicId = process.argv[2];
const outputRoot = process.argv[3]
  ? resolve(process.argv[3])
  : resolve(config.serverRoot, 'downloads');

if (!publicId || !/^APV-\d{6}-[A-Z2-9]{6}$/.test(publicId)) {
  console.error('Usage: npm run verify:download -- APV-YYMMDD-XXXXXX [output-dir]');
  process.exit(1);
}

try {
  const result = await query('SELECT * FROM submissions WHERE public_id = $1', [publicId]);
  const submission = result.rows[0];
  if (!submission) {
    console.error(`Submission ${publicId} not found.`);
    process.exitCode = 1;
  } else {
    const docs = await query(
      `SELECT original_name, storage_key, created_at FROM documents
       WHERE submission_id = $1 ORDER BY created_at`,
      [submission.id],
    );

    const folder = resolve(outputRoot, submission.public_id);
    await mkdir(folder, { recursive: true });

    const proofPath = resolve(folder, `payment-proof-${submission.payment_proof_name}`);
    await writeFile(proofPath, await storage.get(submission.payment_proof_key));

    const files = [proofPath];
    for (const [index, doc] of docs.rows.entries()) {
      const name = `${String(index + 1).padStart(2, '0')}-${doc.original_name}`.replace(
        /[\\/:*?"<>|]/g,
        '_',
      );
      const path = resolve(folder, name);
      await writeFile(path, await storage.get(doc.storage_key));
      files.push(path);
    }

    console.log(`Submission : ${submission.public_id}`);
    console.log(`Customer   : ${submission.full_name} / ${submission.mobile}`);
    console.log(`Email      : ${submission.email || '—'}`);
    console.log(`UTR        : ${submission.utr_number}`);
    console.log(`Payment    : ${submission.payment_status}`);
    console.log(`Documents  : ${docs.rows.length}`);
    console.log(`Created    : ${submission.created_at.toISOString()}`);
    console.log(`Downloaded : ${files.length} file(s) to ${folder}`);
    console.log('');
    console.log('To mark payment as verified after checking your bank statement:');
    console.log(
      `  psql "$DATABASE_URL" -c "UPDATE submissions SET payment_status='verified', verified_at=now(), verification_note='Matched bank statement' WHERE public_id='${submission.public_id}';"`,
    );
  }
} catch (error) {
  console.error('Download failed:', error.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
