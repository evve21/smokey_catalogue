import type { Env } from '../../../_lib/env';
import { requireAdmin } from '../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import { generateUniqueSlug } from '../../../_lib/supplements';
import { sanitizeString, slugify } from '../../../../shared/validation';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const result = await context.env.DB.prepare(
      `SELECT c.id, c.name, c.slug, c.created_at,
              COUNT(s.id) AS supplement_count
       FROM categories c
       LEFT JOIN supplements s ON s.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    ).all();

    return jsonResponse({ items: result.results || [] }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin categories GET error:', err);
    return errorResponse('Failed to load categories', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  try {
    const body = (await context.request.json().catch(() => null)) as { name?: unknown } | null;
    const name = sanitizeString(body?.name, 100);
    if (!name || name.length < 2) {
      return errorResponse('Category name must be at least 2 characters', 400, undefined, NO_STORE_HEADERS);
    }

    const duplicate = await context.env.DB.prepare(
      `SELECT id FROM categories WHERE LOWER(name) = LOWER(?) LIMIT 1`
    )
      .bind(name)
      .first<{ id: number }>();

    if (duplicate) {
      return errorResponse('A category with this name already exists', 409, undefined, NO_STORE_HEADERS);
    }

    const slug = await generateUniqueSlug(context.env.DB, slugify(name), 'categories');
    const inserted = await context.env.DB.prepare(
      `INSERT INTO categories (name, slug) VALUES (?, ?) RETURNING id, name, slug, created_at`
    )
      .bind(name, slug)
      .first();

    return jsonResponse({ item: inserted }, 201, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin categories POST error:', err);
    return errorResponse('Failed to create category', 500, undefined, NO_STORE_HEADERS);
  }
};
