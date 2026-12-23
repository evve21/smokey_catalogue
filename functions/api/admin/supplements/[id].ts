import type { Env } from '../../../_lib/env';
import { requireAdmin } from '../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import { deleteStoredImage } from '../../../_lib/images';
import {
  attachAvailabilityToSupplements,
  generateUniqueSlug,
  isExternalImageKey,
  SUPPLEMENT_SELECT_SQL,
  type RawSupplementRow,
} from '../../../_lib/supplements';
import { parsePriceIdr, sanitizeString, slugify } from '../../../../shared/validation';

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('Invalid supplement ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id, name, slug FROM supplements WHERE id = ?`
    )
      .bind(id)
      .first<{ id: number; name: string; slug: string }>();

    if (!existing) {
      return errorResponse('Supplement not found', 404, undefined, NO_STORE_HEADERS);
    }

    const body = (await context.request.json().catch(() => null)) as {
      name?: unknown;
      brand?: unknown;
      category_id?: unknown;
      description?: unknown;
      variant_label?: unknown;
      price?: unknown;
      show_price?: unknown;
      is_active?: unknown;
    } | null;

    const name = sanitizeString(body?.name, 200);
    const brand = sanitizeString(body?.brand, 120);
    const categoryId = Number(body?.category_id);
    const description = sanitizeString(body?.description, 2500);
    const variantLabel = sanitizeString(body?.variant_label, 50) || 'Flavor';
    const price = parsePriceIdr(body?.price);
    const showPrice = body?.show_price === false || body?.show_price === 0 ? 0 : 1;
    const isActive = body?.is_active === false || body?.is_active === 0 ? 0 : 1;

    if (!name || name.length < 2) {
      return errorResponse('Product name is required (min 2 characters)', 400, undefined, NO_STORE_HEADERS);
    }
    if (!brand) {
      return errorResponse('Brand is required', 400, undefined, NO_STORE_HEADERS);
    }
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return errorResponse('Valid category is required', 400, undefined, NO_STORE_HEADERS);
    }

    const dupName = await context.env.DB.prepare(
      `SELECT id, name FROM supplements WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND id != ? LIMIT 1`
    )
      .bind(name, id)
      .first<{ id: number; name: string }>();
    if (dupName) {
      return errorResponse(
        `Another product named "${dupName.name}" already exists. Duplicate product names are not allowed.`,
        409,
        undefined,
        NO_STORE_HEADERS
      );
    }

    const slug =
      name !== existing.name
        ? await generateUniqueSlug(context.env.DB, slugify(name), 'supplements', id)
        : existing.slug;

    await context.env.DB.prepare(
      `UPDATE supplements
       SET name = ?, slug = ?, brand = ?, category_id = ?, description = ?,
           variant_label = ?, price = ?, show_price = ?, is_active = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(name, slug, brand, categoryId, description, variantLabel, price, showPrice, isActive, id)
      .run();

    const updatedRow = await context.env.DB.prepare(`${SUPPLEMENT_SELECT_SQL} WHERE s.id = ?`)
      .bind(id)
      .first<RawSupplementRow>();

    const [item] = updatedRow
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [updatedRow], false)
      : [null];

    return jsonResponse({ item }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin supplement PUT error:', err);
    return errorResponse('Failed to update supplement', 500, undefined, NO_STORE_HEADERS);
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
    const url = new URL(context.request.url);
    const permanent = url.searchParams.get('permanent') === 'true';

    const existing = await context.env.DB.prepare(
      `SELECT id, image_key FROM supplements WHERE id = ?`
    )
      .bind(id)
      .first<{ id: number; image_key: string | null }>();

    if (!existing) {
      return errorResponse('Supplement not found', 404, undefined, NO_STORE_HEADERS);
    }

    if (permanent) {
      const variantImages = await context.env.DB.prepare(
        `SELECT image_key FROM supplement_variants WHERE supplement_id = ? AND image_key IS NOT NULL`
      )
        .bind(id)
        .all<{ image_key: string }>();

      await context.env.DB.prepare(`DELETE FROM supplements WHERE id = ?`).bind(id).run();
      if (existing.image_key && !isExternalImageKey(existing.image_key)) {
        await deleteStoredImage(context.env, existing.image_key);
      }
      for (const v of variantImages.results || []) {
        if (v.image_key && !isExternalImageKey(v.image_key)) {
          await deleteStoredImage(context.env, v.image_key);
        }
      }
      return jsonResponse({ ok: true, mode: 'deleted' }, 200, NO_STORE_HEADERS);
    } else {
      await context.env.DB.prepare(
        `UPDATE supplements SET is_active = 0, updated_at = datetime('now') WHERE id = ?`
      )
        .bind(id)
        .run();
      return jsonResponse({ ok: true, mode: 'archived' }, 200, NO_STORE_HEADERS);
    }
  } catch (err) {
    console.error('Admin supplement DELETE error:', err);
    return errorResponse('Failed to delete or archive supplement', 500, undefined, NO_STORE_HEADERS);
  }
};
