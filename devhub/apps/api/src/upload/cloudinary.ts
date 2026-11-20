import { createHash, randomBytes } from 'node:crypto';

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** cloudinary://<api_key>:<api_secret>@<cloud_name> → parts. Never logged. */
export function parseCloudinaryUrl(raw: string | undefined): CloudinaryConfig | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'cloudinary:' || !u.username || !u.password || !u.hostname) return null;
    return { cloudName: u.hostname, apiKey: decodeURIComponent(u.username), apiSecret: decodeURIComponent(u.password) };
  } catch {
    return null;
  }
}

/** Cloudinary signature: sha1 of the sorted "k=v&k=v" params followed by the API secret. */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(payload + apiSecret).digest('hex');
}

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

/** Real type from the first bytes, ignoring the client's filename and Content-Type. */
export function sniffImage(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Delivery URL with a resize + auto format/quality transformation (also drops EXIF metadata). */
export function transformedUrl(secureUrl: string, transformation: string): string {
  return secureUrl.replace('/image/upload/', `/image/upload/${transformation}/`);
}

export interface CloudinaryUploadResponse {
  secure_url: string;
  width: number;
  height: number;
  bytes: number;
}

export async function uploadImage(cfg: CloudinaryConfig, file: Buffer, type: ImageType, folder: string, signal?: AbortSignal): Promise<CloudinaryUploadResponse> {
  const params = { folder, public_id: randomBytes(12).toString('hex'), timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(file)], { type }));
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set('api_key', cfg.apiKey);
  form.set('signature', signParams(params, cfg.apiSecret));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, { method: 'POST', body: form, signal });
  if (!res.ok) throw new Error(`cloudinary upload failed: HTTP ${res.status}`);
  return (await res.json()) as CloudinaryUploadResponse;
}
