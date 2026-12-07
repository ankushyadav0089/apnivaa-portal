const STORAGE_KEY = 'apnivaa:submission:v1';

export function readSubmission() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.submissionId || !parsed?.uploadToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSubmission(submission) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(submission));
  } catch {
    // Session storage can be unavailable in strict privacy modes.
  }
}

export function updateSubmission(patch) {
  const current = readSubmission();
  if (!current) return null;
  const next = { ...current, ...patch };
  saveSubmission(next);
  return next;
}

export function clearSubmission() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function extensionOf(name) {
  const clean = String(name || '');
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
}
