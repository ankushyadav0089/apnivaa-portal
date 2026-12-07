import { fileTypeFromBuffer } from 'file-type';
import { ValidationError } from './errors.js';

export const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const DOCUMENT_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'];
export const SCREENSHOT_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

function containsAscii(buffer, text) {
  return buffer.includes(Buffer.from(text, 'latin1'));
}

function containsUtf16Le(buffer, text) {
  const needle = Buffer.from(text, 'utf16le');
  return buffer.includes(needle);
}

function normalizeExtension(name) {
  const clean = String(name || '').split(/[\\/]/).pop() || '';
  const dot = clean.lastIndexOf('.');
  if (dot < 0) return '';
  return clean.slice(dot + 1).toLowerCase();
}

function normalizeUploadName(name, extension) {
  let result = String(name || '');
  // Busboy exposes multipart filenames as latin1; recover UTF-8 where possible.
  try {
    const decoded = Buffer.from(result, 'latin1').toString('utf8');
    if (!decoded.includes('\uFFFD')) result = decoded;
  } catch {
    // Keep the original name.
  }
  result = result
    .replace(/[\\/]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return result || `document.${extension}`;
}

async function matchesMagic(file, extension) {
  const buffer = file.buffer;
  if (!buffer || buffer.length === 0) return false;

  const detected = await fileTypeFromBuffer(buffer);
  const detectedExt = detected?.ext;

  if (extension === 'pdf') {
    return (
      (detectedExt === 'pdf' || detected?.mime === 'application/pdf') &&
      buffer.subarray(0, 5).toString('latin1') === '%PDF-'
    );
  }

  if (extension === 'jpg' || extension === 'jpeg') {
    return detectedExt === 'jpg' || detected?.mime === 'image/jpeg';
  }

  if (extension === 'png') {
    return detectedExt === 'png' || detected?.mime === 'image/png';
  }

  if (extension === 'webp') {
    return detectedExt === 'webp' || detected?.mime === 'image/webp';
  }

  if (extension === 'docx') {
    const zipSignature =
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    const looksLikeDocx =
      detectedExt === 'docx' ||
      (detectedExt === 'zip' &&
        containsAscii(buffer, '[Content_Types].xml') &&
        containsAscii(buffer, 'word/document.xml'));
    return (
      zipSignature &&
      looksLikeDocx &&
      containsAscii(buffer, '[Content_Types].xml') &&
      containsAscii(buffer, 'word/document.xml')
    );
  }

  if (extension === 'doc') {
    const cfbSignature =
      buffer.length >= 8 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0 &&
      buffer[4] === 0xa1 &&
      buffer[5] === 0xb1 &&
      buffer[6] === 0x1a &&
      buffer[7] === 0xe1;
    return cfbSignature && containsUtf16Le(buffer, 'WordDocument');
  }

  return false;
}

export async function validateUpload(file, { kind = 'document', maxBytes } = {}) {
  if (!file || !file.buffer) {
    throw new ValidationError('Choose a file to upload.');
  }

  const extension = normalizeExtension(file.originalname);
  const allowed = kind === 'screenshot' ? SCREENSHOT_EXTENSIONS : DOCUMENT_EXTENSIONS;
  const label = kind === 'screenshot' ? 'screenshot' : 'document';

  if (!extension || !allowed.includes(extension)) {
    const expected =
      kind === 'screenshot' ? 'JPG, PNG or WEBP' : 'PDF, JPG, PNG, DOC or DOCX';
    throw new ValidationError(`This ${label} type is not allowed. Use ${expected}.`, {
      [kind]: `Use ${expected}.`,
    });
  }

  if (maxBytes && file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new ValidationError(`The ${label} is too large. Maximum size is ${maxMb} MB.`, {
      [kind]: `Maximum file size is ${maxMb} MB.`,
    });
  }

  const validMagic = await matchesMagic(file, extension);
  if (!validMagic) {
    throw new ValidationError(
      `The ${label} does not appear to be a valid file. Please upload a fresh copy.`,
      { [kind]: 'File content could not be verified.' },
    );
  }

  const canonicalExtension = extension === 'jpeg' ? 'jpg' : extension;

  return {
    extension: canonicalExtension,
    mime: MIME_BY_EXTENSION[extension],
    size: file.size,
    originalName: normalizeUploadName(file.originalname, canonicalExtension),
  };
}
