import type { Env } from '../../../_lib/env';
import { requireAdmin } from '../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import { generateUniqueSlug } from '../../../_lib/supplements';
import { sanitizeString, slugify } from '../../../../shared/validation';

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('Invalid store ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(`SELECT id FROM stores WHERE id = ?`)
      .bind(id)
      .first<{ id: number }>();
    if (!existing) {
      return errorResponse('Store not found', 404, undefined, NO_STORE_HEADERS);
    }

    const body = (await context.request.json().catch(() => null)) as {
      name?: unknown;
      address?: unknown;
      phone?: unknown;
      maps_url?: unknown;
      is_active?: unknown;
    } | null;

    const name = sanitizeString(body?.name, 120);
    const address = sanitizeString(body?.address, 400);
    const phone = sanitizeString(body?.phone, 40);
    const mapsUrl = sanitizeString(body?.maps_url, 500);
    const isActive = body?.is_active === false || body?.is_active === 0 ? 0 : 1;

    if (!name || !address) {
      return errorResponse('Store name and address are required', 400, undefined, NO_STORE_HEADERS);
    }

    const slug = await generateUniqueSlug(context.env.DB, slugify(name), 'stores', id);
    const updated = await context.env.DB.prepare(
      `UPDATE stores
       SET name = ?, slug = ?, address = ?, phone = ?, maps_url = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?
       RETURNING id, name, slug, address, phone, maps_url, is_active, created_at, updated_at`
    )
      .bind(name, slug, address, phone, mapsUrl, isActive, id)
      .first();

    return jsonResponse({ item: updated }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin store PUT error:', err);
    return errorResponse('Failed to update store', 500, undefined, NO_STORE_HEADERS);
  }
};
