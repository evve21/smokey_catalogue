import type { Env } from '../../../../../_lib/env';
import { requireAdmin } from '../../../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../../../_lib/http';
import { deleteStoredImage } from '../../../../../_lib/images';
import {
  attachAvailabilityToSupplements,
  isExternalImageKey,
  SUPPLEMENT_SELECT_SQL,
  syncSupplementAvailabilityFromVariants,
  type RawSupplementRow,
} from '../../../../../_lib/supplements';
import { isValidImageUrl, parsePriceIdr, sanitizeString } from '../../../../../../shared/validation';

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const supplementId = Number(context.params.id);
  const variantId = Number(context.params.variantId);
  if (
    !Number.isInteger(supplementId) ||
    supplementId <= 0 ||
    !Number.isInteger(variantId) ||
    variantId <= 0
  ) {
    return errorResponse('Invalid supplement or variant ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id, image_key FROM supplement_variants WHERE id = ? AND supplement_id = ?`
    )
      .bind(variantId, supplementId)
      .first<{ id: number; image_key: string | null }>();

    if (!existing) {
      return errorResponse('Variant not found', 404, undefined, NO_STORE_HEADERS);
    }

    const body = (await context.request.json().catch(() => null)) as {
      name?: unknown;
      price?: unknown;
      image_url?: unknown;
      sort_order?: unknown;
      is_active?: unknown;
    } | null;

    const name = sanitizeString(body?.name, 120);
    if (!name) {
      return errorResponse('Variant name is required', 400, undefined, NO_STORE_HEADERS);
    }

    const price = parsePriceIdr(body?.price);
    const isActive = body?.is_active === false || body?.is_active === 0 ? 0 : 1;
    const sortOrder =
      typeof body?.sort_order === 'number' && Number.isInteger(body.sort_order)
        ? body.sort_order
        : 0;

    let imageKey = existing.image_key;
    if (body && 'image_url' in body) {
      if (typeof body.image_url === 'string' && body.image_url.trim()) {
        const candidate = body.image_url.trim();
        if (!isValidImageUrl(candidate)) {
          return errorResponse('Invalid image URL (must start with http:// or https://)', 400, undefined, NO_STORE_HEADERS);
        }
        imageKey = candidate;
      } else if (body.image_url === '' || body.image_url === null) {
        if (existing.image_key && !isExternalImageKey(existing.image_key)) {
          await deleteStoredImage(context.env, existing.image_key);
        }
        imageKey = null;
      }
    }

    await context.env.DB.prepare(
      `UPDATE supplement_variants
       SET name = ?, price = ?, image_key = ?, sort_order = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ? AND supplement_id = ?`
    )
      .bind(name, price, imageKey, sortOrder, isActive, variantId, supplementId)
      .run();

    await context.env.DB.prepare(`UPDATE supplements SET updated_at = datetime('now') WHERE id = ?`)
      .bind(supplementId)
      .run();
    await syncSupplementAvailabilityFromVariants(
      context.env.DB,
      supplementId,
      authResult.auth.user.email
    );

    const row = await context.env.DB.prepare(`${SUPPLEMENT_SELECT_SQL} WHERE s.id = ?`)
      .bind(supplementId)
      .first<RawSupplementRow>();

    const [item] = row
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [row], false)
      : [null];

    return jsonResponse({ item }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Variant PUT error:', err);
    return errorResponse('Failed to update variant', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const supplementId = Number(context.params.id);
  const variantId = Number(context.params.variantId);
  if (
    !Number.isInteger(supplementId) ||
    supplementId <= 0 ||
    !Number.isInteger(variantId) ||
    variantId <= 0
  ) {
    return errorResponse('Invalid supplement or variant ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id, image_key FROM supplement_variants WHERE id = ? AND supplement_id = ?`
    )
      .bind(variantId, supplementId)
      .first<{ id: number; image_key: string | null }>();

    if (!existing) {
      return errorResponse('Variant not found', 404, undefined, NO_STORE_HEADERS);
    }

    await context.env.DB.prepare(
      `DELETE FROM supplement_variants WHERE id = ? AND supplement_id = ?`
    )
      .bind(variantId, supplementId)
      .run();

    if (existing.image_key && !isExternalImageKey(existing.image_key)) {
      await deleteStoredImage(context.env, existing.image_key);
    }

    await context.env.DB.prepare(`UPDATE supplements SET updated_at = datetime('now') WHERE id = ?`)
      .bind(supplementId)
      .run();
    await syncSupplementAvailabilityFromVariants(
      context.env.DB,
      supplementId,
      authResult.auth.user.email
    );

    const row = await context.env.DB.prepare(`${SUPPLEMENT_SELECT_SQL} WHERE s.id = ?`)
      .bind(supplementId)
      .first<RawSupplementRow>();

    const [item] = row
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [row], false)
      : [null];

    return jsonResponse({ ok: true, item }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Variant DELETE error:', err);
    return errorResponse('Failed to delete variant', 500, undefined, NO_STORE_HEADERS);
  }
};
