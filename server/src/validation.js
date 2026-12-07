import { ValidationError, textValue } from './errors.js';

const NAME_PATTERN = /^[\p{L}][\p{L}\p{M}\s.'-]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function normalizeUtr(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 30);
}

export function validatePaymentFields(body = {}) {
  const errors = {};

  const fullName = textValue(body.fullName).replace(/\s+/g, ' ').trim();
  if (fullName.length < 2 || fullName.length > 80 || !NAME_PATTERN.test(fullName)) {
    errors.fullName = 'Enter your full name (2–80 letters).';
  }

  const mobile = normalizeMobile(textValue(body.mobile));
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.mobile = 'Enter a valid 10-digit Indian mobile number.';
  }

  const emailRaw = textValue(body.email).trim();
  const email = emailRaw === '' ? null : emailRaw;
  if (email && (email.length > 254 || !EMAIL_PATTERN.test(email))) {
    errors.email = 'Enter a valid email address or leave it blank.';
  }

  const utr = normalizeUtr(textValue(body.utr));
  if (utr.length < 8 || utr.length > 30) {
    errors.utr = 'Enter the 8–30 character UTR / transaction ID from your UPI app.';
  }

  if (textValue(body.paidConfirmed) !== 'true') {
    errors.paidConfirmed = 'Please confirm that you have paid ₹999.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Please correct the highlighted fields.', errors);
  }

  return { fullName, mobile, email, utr };
}

export function validateAntiSpam(body = {}) {
  // Honeypot: real customers never see or fill this field.
  if (textValue(body.website).trim() !== '') {
    throw new ValidationError('Submission could not be processed.', {}, 400);
  }

  const startedAt = Number(textValue(body.formStartedAt));
  if (!Number.isFinite(startedAt) || startedAt <= 0) {
    throw new ValidationError('Your session expired. Please refresh the page and try again.');
  }

  // Bots usually submit instantly. Real customers need a moment to scan and pay.
  if (Date.now() - startedAt < 2000) {
    throw new ValidationError('Please take a moment to review the form, then submit again.');
  }
}
