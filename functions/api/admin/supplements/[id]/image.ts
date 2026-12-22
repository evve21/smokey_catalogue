import type { Env } from '../../../../_lib/env';
import { requireAdmin } from '../../../../_lib/auth';
import { generateRandomHex } from '../../../../_lib/crypto';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../../_lib/http';
import { resolveImageUrl } from '../../../../_lib/supplements';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE_BYTES } from '../../../../../shared/validation';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('Invalid supplement ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id, image_key FROM supplements WHERE id = ?`
    )
      .bind(id)
      .first<{ id: number; image_key: string | null }>();

    if (!existing) {
      return errorResponse('Supplement not found', 404, undefined, NO_STORE_HEADERS);
    }

    const formData = await context.request.formData().catch(() => null);
    if (!formData) {
      return errorResponse('Multipart form data expected', 400, undefined, NO_STORE_HEADERS);
    }

    const file = formData.get('image') as unknown as File | null;
    if (!file || typeof file !== 'object' || typeof file.arrayBuffer !== 'function') {
      return errorResponse('Image file is required under field "image"', 400, undefined, NO_STORE_HEADERS);
    }

    const ext = ALLOWED_IMAGE_MIME_TYPES.get(file.type);
    if (!ext) {
      return errorResponse(
        'Unsupported image type. Allowed formats: JPEG, PNG, WebP.',
        400,
        undefined,
        NO_STORE_HEADERS
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
      return errorResponse(
        'Image size must be between 1 byte and 5 MB.',
        400,
        undefined,
        NO_STORE_HEADERS
      );
    }

    const uniqueKey = `supplements/${id}-${Date.now()}-${generateRandomHex(8)}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    await context.env.IMAGES_BUCKET.put(uniqueKey, arrayBuffer, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    await context.env.DB.prepare(
      `UPDATE supplements SET image_key = ?, updated_at = datetime('now') WHERE id = ?`
    )
      .bind(uniqueKey, id)
      .run();

    // Remove previous image from R2 to avoid orphan files
    if (existing.image_key && existing.image_key !== uniqueKey) {
      await context.env.IMAGES_BUCKET.delete(existing.image_key).catch(() => {});
    }

    return jsonResponse(
      {
        image_key: uniqueKey,
        image_url: resolveImageUrl(context.env, uniqueKey),
      },
      200,
      NO_STORE_HEADERS
    );
  } catch (err) {
    console.error('Image upload error:', err);
    return errorResponse('Failed to upload product image', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('Invalid supplement ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id, image_key FROM supplements WHERE id = ?`
    )
      .bind(id)
      .first<{ id: number; image_key: string | null }>();

    if (!existing) {
      return errorResponse('Supplement not found', 404, undefined, NO_STORE_HEADERS);
    }

    if (existing.image_key) {
      await context.env.IMAGES_BUCKET.delete(existing.image_key).catch(() => {});
    }

    await context.env.DB.prepare(
      `UPDATE supplements SET image_key = NULL, updated_at = datetime('now') WHERE id = ?`
    )
      .bind(id)
      .run();

    return jsonResponse({ ok: true }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Image delete error:', err);
    return errorResponse('Failed to remove product image', 500, undefined, NO_STORE_HEADERS);
  }
};
