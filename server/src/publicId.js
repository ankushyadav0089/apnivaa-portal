import { randomInt } from 'node:crypto';

// Human-friendly ID without ambiguous characters (no 0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const PUBLIC_ID_PATTERN = /^APV-\d{6}-[A-Z2-9]{6}$/;

function datePart(date = new Date()) {
  const year = String(date.getUTCFullYear()).slice(-2);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function generatePublicId(date = new Date()) {
  let suffix = '';
  for (let index = 0; index < 6; index += 1) {
    suffix += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return `APV-${datePart(date)}-${suffix}`;
}
