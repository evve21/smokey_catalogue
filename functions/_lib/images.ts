import type { Env } from './env';

export const MAX_D1_IMAGE_SIZE_BYTES = 1 * 1024 * 1024; // 1 MB (keeps D1 rows well below limits)

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function putStoredImage(
  env: Env,
  key: string,
  arrayBuffer: ArrayBuffer,
  contentType: string
): Promise<'r2' | 'd1'> {
  if (env.IMAGES_BUCKET) {
    await env.IMAGES_BUCKET.put(key, arrayBuffer, {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    return 'r2';
  }

  if (arrayBuffer.byteLength > MAX_D1_IMAGE_SIZE_BYTES) {
    throw new Error(
      'Image is too large for database storage (max 1 MB while R2 is disabled). Please compress it to WebP/JPEG under 1 MB.'
    );
  }

  const base64 = arrayBufferToBase64(arrayBuffer);
  await env.DB.prepare(
    `INSERT INTO stored_images (key, content_type, data_base64, size_bytes, created_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT (key) DO UPDATE SET
       content_type = excluded.content_type,
       data_base64 = excluded.data_base64,
       size_bytes = excluded.size_bytes`
  )
    .bind(key, contentType, base64, arrayBuffer.byteLength)
    .run();

  return 'd1';
}

export async function getStoredImageResponse(env: Env, key: string): Promise<Response | null> {
  if (env.IMAGES_BUCKET) {
    const object = await env.IMAGES_BUCKET.get(key);
    if (object) {
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/octet-stream');
      }
      return new Response(object.body, { headers });
    }
  }

  const row = await env.DB.prepare(
    `SELECT content_type, data_base64 FROM stored_images WHERE key = ? LIMIT 1`
  )
    .bind(key)
    .first<{ content_type: string; data_base64: string }>();

  if (!row) {
    return null;
  }

  const bytes = base64ToUint8Array(row.data_base64);
  const headers = new Headers();
  headers.set('Content-Type', row.content_type || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(bytes, { headers });
}

export async function deleteStoredImage(env: Env, key: string): Promise<void> {
  if (env.IMAGES_BUCKET) {
    await env.IMAGES_BUCKET.delete(key).catch(() => {});
  }
  await env.DB.prepare(`DELETE FROM stored_images WHERE key = ?`).bind(key).run().catch(() => {});
}
