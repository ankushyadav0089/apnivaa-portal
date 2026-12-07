import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import config from './config.js';

export function generateUploadToken() {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function tokensMatch(token, expectedHash) {
  if (!token || !expectedHash) return false;
  const actual = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function hashIp(ip) {
  if (!ip) return null;
  return createHmac('sha256', config.ipHashSecret).update(String(ip)).digest('hex');
}

export function clientIp(req) {
  return (
    req.ip ||
    req.socket?.remoteAddress ||
    req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    null
  );
}
