import config from './config.js';
import { ValidationError } from './errors.js';
import { singleValue } from './errors.js';

export async function verifyTurnstile(body, remoteIp) {
  if (!config.turnstile.secretKey) return;

  const token = singleValue(body['cf-turnstile-response']);
  if (!token) {
    throw new ValidationError('Please complete the human verification check.');
  }

  const form = new URLSearchParams({
    secret: config.turnstile.secretKey,
    response: String(token),
  });
  if (remoteIp) form.set('remoteip', String(remoteIp));

  let response;
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new ValidationError(
      'Human verification is temporarily unavailable. Please try again.',
      {},
      503,
    );
  }

  const result = await response.json().catch(() => ({}));
  if (!result.success) {
    throw new ValidationError('Human verification failed. Please try again.');
  }
}
