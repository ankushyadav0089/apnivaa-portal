import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import config from './config.js';

function safeKey(key) {
  const normalized = String(key).replace(/\\/g, '/');
  if (
    normalized.startsWith('/') ||
    normalized.includes('..') ||
    normalized.includes('\0')
  ) {
    throw new Error('Invalid storage key');
  }
  return normalized;
}

class LocalStorage {
  name = 'local';

  constructor(root) {
    this.root = resolve(root);
  }

  pathFor(key) {
    const full = resolve(this.root, safeKey(key));
    if (!full.startsWith(this.root + sep)) throw new Error('Invalid storage path');
    return full;
  }

  async put(key, buffer, contentType) {
    const full = this.pathFor(key);
    void contentType;
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, buffer, { mode: 0o600 });
  }

  async get(key) {
    return readFile(this.pathFor(key));
  }

  async remove(key) {
    await rm(this.pathFor(key), { force: true });
  }
}

class S3Storage {
  name = 's3';

  constructor(options) {
    this.bucket = options.bucket;
    this.encryption = options.serverSideEncryption;
    this.client = new S3Client({
      region: options.region,
      endpoint: options.endpoint || undefined,
      forcePathStyle: options.forcePathStyle,
      credentials:
        options.accessKeyId && options.secretAccessKey
          ? {
              accessKeyId: options.accessKeyId,
              secretAccessKey: options.secretAccessKey,
            }
          : undefined,
    });
  }

  async put(key, buffer, contentType) {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: safeKey(key),
      Body: buffer,
      ContentType: contentType,
      ServerSideEncryption: this.encryption || undefined,
    });
    await this.client.send(command);
  }

  async get(key) {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
    );
    if (!response.Body) throw new Error('Stored file is empty');
    return Buffer.from(await response.Body.transformToByteArray());
  }

  async remove(key) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
    );
  }
}

function createStorage() {
  if (config.storage.driver === 's3') {
    if (!config.storage.bucket) {
      throw new Error('S3_BUCKET is required when STORAGE_DRIVER=s3.');
    }
    console.log(
      `[storage] Private S3 storage enabled (bucket: ${config.storage.bucket}, region: ${config.storage.region}).`,
    );
    return new S3Storage(config.storage);
  }

  console.log(`[storage] Private local storage enabled (${config.storage.localDir}).`);
  return new LocalStorage(config.storage.localDir);
}

export const storage = createStorage();

export function makeStorageKey(publicId, category, extension) {
  const safePublicId = String(publicId).replace(/[^A-Z0-9-]/gi, '');
  const safeCategory = String(category).replace(/[^a-z-]/gi, '');
  return `submissions/${safePublicId}/${safeCategory}/${randomUUID()}.${extension}`;
}
