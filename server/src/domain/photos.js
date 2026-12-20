import { crc32, inflateSync, deflateSync } from 'node:zlib';
import { requireValue } from './policy.js';

const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const check = ok => requireValue(ok, 'Invalid photo. Select a readable JPEG, PNG or WebP image.');

function chunk(type, data) {
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length);
  result.write(type, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}

// The React canvas sends only 8-bit RGB/RGBA PNG. Rebuild it without metadata.
export function cleanPhoto(value) {
  check(typeof value === 'string' && value.startsWith('data:image/png;base64,'));
  const bytes = Buffer.from(value.slice(22), 'base64');
  requireValue(bytes.length <= 3 * 1024 * 1024, 'Processed photo exceeds 3 MB.', 413);
  check(bytes.subarray(0, 8).equals(signature));
  let header, ended = false;
  const parts = [];
  for (let offset = 8; offset < bytes.length;) {
    check(!ended && offset + 12 <= bytes.length);
    const length = bytes.readUInt32BE(offset);
    const end = offset + 8 + length;
    check(end + 4 <= bytes.length);
    check(crc32(bytes.subarray(offset + 4, end)) === bytes.readUInt32BE(end));
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    const data = bytes.subarray(offset + 8, end);
    if (type === 'IHDR') {
      check(offset === 8 && length === 13);
      header = data;
    } else if (type === 'IDAT') parts.push(data);
    else if (type === 'IEND') ended = length === 0;
    else check(/^[a-z]/.test(type));
    offset = end + 4;
  }
  check(header && ended && parts.length);
  const width = header.readUInt32BE(0), height = header.readUInt32BE(4);
  check(width > 0 && height > 0 && width <= 850 && height <= 850);
  check(header[8] === 8 && [2,6].includes(header[9]) && header.readUIntBE(10,3) === 0);
  const stride = width * (header[9] === 6 ? 4 : 3) + 1;
  let pixels;
  try { pixels = inflateSync(Buffer.concat(parts), { maxOutputLength: stride * height }); }
  catch { check(false); }
  check(pixels.length === stride * height);
  for (let i = 0; i < pixels.length; i += stride) check(pixels[i] <= 4);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

export function mayViewPhoto(user, donation, kind) {
  if (user.role === 'admin') return true;
  if (!user.verified) return false;
  const mine = id => String(id?._id ?? id) === String(user._id);
  if (kind === 'food' && user.role === 'donor') return mine(donation.donor);
  return user.role === 'ngo' && (mine(donation.ngo) || (kind === 'food' && donation.status === 'Available'));
}
