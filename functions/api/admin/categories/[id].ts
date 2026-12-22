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
    return errorResponse('Invalid category ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const body = (await context.request.json().catch(() => null)) as { name?: unknown } | null;
    const name = sanitizeString(body?.name, 100);
    if (!name || name.length < 2) {
      return errorResponse('Category name must be at least 2 characters', 400, undefined, NO_STORE_HEADERS);
    }

    const existing = await context.env.DB.prepare(`SELECT id FROM categories WHERE id = ?`)
      .bind(id)
      .first<{ id: number }>();
    if (!existing) {
      return errorResponse('Category not found', 404, undefined, NO_STORE_HEADERS);
    }

    const duplicate = await context.env.DB.prepare(
      `SELECT id FROM categories WHERE LOWER(name) = LOWER(?) AND id != ? LIMIT 1`
    )
      .bind(name, id)
      .first<{ id: number }>();
    if (duplicate) {
      return errorResponse('Another category with this name already exists', 409, undefined, NO_STORE_HEADERS);
    }

    const slug = await generateUniqueSlug(context.env.DB, slugify(name), 'categories', id);
    const updated = await context.env.DB.prepare(
      `UPDATE categories SET name = ?, slug = ? WHERE id = ? RETURNING id, name, slug, created_at`
    )
      .bind(name, slug, id)
      .first();

    return jsonResponse({ item: updated }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin category PUT error:', err);
    return errorResponse('Failed to update category', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse('Invalid category ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const usage = await context.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM supplements WHERE category_id = ?`
    )
      .bind(id)
      .first<{ cnt: number }>();

    if ((usage?.cnt || 0) > 0) {
      return errorResponse(
        `Cannot delete category because ${usage?.cnt} supplement(s) are assigned to it.`,
        409,
        undefined,
        NO_STORE_HEADERS
      );
    }

    const result = await context.env.DB.prepare(`DELETE FROM categories WHERE id = ?`).bind(id).run();
    if (!result.meta.changes) {
      return errorResponse('Category not found', 404, undefined, NO_STORE_HEADERS);
    }

    return jsonResponse({ ok: true }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin category DELETE error:', err);
    return errorResponse('Failed to delete category', 500, undefined, NO_STORE_HEADERS);
  }
};
