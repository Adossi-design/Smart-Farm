import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

// Images go to Supabase Storage when it is configured (required on hosts with ephemeral disks,
// like Render), otherwise to the local uploads folder served at /uploads.

const useSupabase = () => Boolean(config.supabase.url && config.supabase.serviceKey);

const LOCAL_PREFIX = '/uploads/';

async function saveToSupabase(key, buffer, mime) {
  const { url, serviceKey, bucket } = config.supabase;
  const response = await fetch(`${url}/storage/v1/object/${bucket}/${key}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': mime,
      'x-upsert': 'false'
    },
    body: buffer
  });
  if (!response.ok) {
    throw new Error(`Supabase upload failed (${response.status}): ${await response.text()}`);
  }
  return `${url}/storage/v1/object/public/${bucket}/${key}`;
}

async function saveToDisk(key, buffer) {
  const destination = path.join(config.uploadDir, key);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, buffer);
  return `${LOCAL_PREFIX}${key}`;
}

/** Stores an uploaded image (with detectedType from the upload middleware) and returns its URL. */
export async function saveImage(file, folder) {
  const key = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${file.detectedType.ext}`;
  return useSupabase() ? saveToSupabase(key, file.buffer, file.detectedType.mime) : saveToDisk(key, file.buffer);
}

/** Best-effort removal of an image this service stored earlier. */
export async function deleteImage(url) {
  if (!url) return;
  try {
    if (url.startsWith(LOCAL_PREFIX)) {
      const target = path.resolve(config.uploadDir, url.slice(LOCAL_PREFIX.length));
      if (target.startsWith(path.resolve(config.uploadDir) + path.sep)) {
        await fs.unlink(target);
      }
      return;
    }
    const publicPrefix = `${config.supabase.url}/storage/v1/object/public/${config.supabase.bucket}/`;
    if (useSupabase() && url.startsWith(publicPrefix)) {
      const key = url.slice(publicPrefix.length);
      await fetch(`${config.supabase.url}/storage/v1/object/${config.supabase.bucket}/${key}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${config.supabase.serviceKey}` }
      });
    }
  } catch (err) {
    console.warn('Could not delete image', url, err.message);
  }
}
