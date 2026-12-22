import type { Env } from '../../../_lib/env';
import { errorResponse } from '../../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const keyParam = context.params.key;
    const key = Array.isArray(keyParam) ? keyParam.join('/') : String(keyParam || '');

    if (!key || key.includes('..')) {
      return errorResponse('Invalid image key', 400);
    }

    const object = await context.env.IMAGES_BUCKET.get(key);
    if (!object) {
      return errorResponse('Image not found', 404);
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/octet-stream');
    }

    return new Response(object.body, { headers });
  } catch (err) {
    console.error('Error serving R2 image:', err);
    return errorResponse('Failed to load image', 500);
  }
};
