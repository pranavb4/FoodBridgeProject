import { createHash, randomUUID } from 'node:crypto';
import { cleanPhoto } from '../domain/photos.js';
import { AppError } from '../domain/policy.js';

function config() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret || !/^[a-z0-9_-]+$/i.test(cloud)) {
    throw new AppError('Photo storage is not configured.', 503);
  }
  return { cloud, key, secret };
}

async function cloudRequest(action, id, bytes) {
  const { cloud, key, secret } = config();
  const params = { public_id: id, timestamp: Math.floor(Date.now() / 1000), type: 'authenticated' };
  const signed = Object.keys(params).sort().map(k => k + '=' + params[k]).join('&');
  const form = new FormData();
  for (const [k,v] of Object.entries(params)) form.append(k, v);
  form.append('api_key', key);
  form.append('signature', createHash('sha256').update(signed + secret).digest('hex'));
  if (bytes) form.append('file', new Blob([bytes], { type: 'image/png' }), 'food.png');
  const res = await fetch('https://api.cloudinary.com/v1_1/' + cloud + '/image/' + action,
    { method: 'POST', body: form, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new AppError('Photo storage unavailable.', 502);
  return res.json();
}

export async function storePhoto(value) {
  const bytes = cleanPhoto(value);
  if (!process.env.PHOTO_STORAGE || process.env.PHOTO_STORAGE === 'mongodb') return { bytes };
  if (process.env.PHOTO_STORAGE !== 'cloudinary') throw new AppError('Unknown photo storage.', 503);
  const id = 'foodbridge/' + randomUUID();
  const result = await cloudRequest('upload', id, bytes);
  if (result.public_id !== id || result.type !== 'authenticated') throw new AppError('Upload failed.', 502);
  return { cloudId: id };
}

export async function discardPhoto(photo) {
  if (!photo?.cloudId) return;
  try { await cloudRequest('destroy', photo.cloudId); }
  catch { console.warn('Cloudinary cleanup needed for', photo.cloudId); }
}

export async function readPhoto(photo) {
  if (photo.bytes) return photo.bytes;
  const { cloud, secret } = config();
  const path = photo.cloudId + '.png';
  const signature = createHash('sha1').update(path + secret).digest('base64url').slice(0, 8);
  const url = 'https://res.cloudinary.com/' + cloud + '/image/authenticated/s--' + signature + '--/' + path;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok || !res.headers.get('content-type')?.startsWith('image/png')) throw new AppError('Photo unavailable.', 502);
  return Buffer.from(await res.arrayBuffer());
}
