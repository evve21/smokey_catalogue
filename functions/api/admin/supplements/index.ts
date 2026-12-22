import type { Env } from '../../../_lib/env';
import { requireAdmin } from '../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import {
  attachAvailabilityToSupplements,
  generateUniqueSlug,
  initializeAvailabilityForSupplement,
  type RawSupplementRow,
} from '../../../_lib/supplements';
import { parsePositiveInt, sanitizeString, slugify } from '../../../../shared/validation';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const url = new URL(context.request.url);
    const page = parsePositiveInt(url.searchParams.get('page'), 1, 1, 1000);
    const limit = parsePositiveInt(url.searchParams.get('limit'), 25, 1, 100);
    const offset = (page - 1) * limit;

    const q = sanitizeString(url.searchParams.get('q'), 100);
    const categoryId = sanitizeString(url.searchParams.get('categoryId'), 20);
    const brand = sanitizeString(url.searchParams.get('brand'), 100);
    const status = url.searchParams.get('status') || 'all'; // all | active | archived

    const whereClauses: string[] = [];
    const bindings: unknown[] = [];

    if (q) {
      whereClauses.push('(s.name LIKE ? OR s.brand LIKE ?)');
      const pattern = `%${q}%`;
      bindings.push(pattern, pattern);
    }

    if (categoryId && /^\d+$/.test(categoryId)) {
      whereClauses.push('s.category_id = ?');
      bindings.push(Number(categoryId));
    }

    if (brand) {
      whereClauses.push('LOWER(s.brand) = LOWER(?)');
      bindings.push(brand);
    }

    if (status === 'active') {
      whereClauses.push('s.is_active = 1');
    } else if (status === 'archived') {
      whereClauses.push('s.is_active = 0');
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [countRow, listResult, brandsResult] = await Promise.all([
      context.env.DB.prepare(
        `SELECT COUNT(*) AS total FROM supplements s ${whereSql}`
      )
        .bind(...bindings)
        .first<{ total: number }>(),
      context.env.DB.prepare(
        `SELECT s.id, s.name, s.slug, s.brand, s.category_id,
                c.name AS category_name, c.slug AS category_slug,
                s.description, s.image_key, s.is_active, s.created_at, s.updated_at
         FROM supplements s
         JOIN categories c ON c.id = s.category_id
         ${whereSql}
         ORDER BY s.updated_at DESC, s.id DESC
         LIMIT ? OFFSET ?`
      )
        .bind(...bindings, limit, offset)
        .all<RawSupplementRow>(),
      context.env.DB.prepare(
        `SELECT DISTINCT brand FROM supplements ORDER BY brand COLLATE NOCASE ASC`
      ).all<{ brand: string }>(),
    ]);

    const total = countRow?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = await attachAvailabilityToSupplements(
      context.env.DB,
      context.env,
      listResult.results || [],
      false
    );

    return jsonResponse(
      {
        items,
        brands: (brandsResult.results || []).map((b) => b.brand),
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
      200,
      NO_STORE_HEADERS
    );
  } catch (err) {
    console.error('Admin supplements GET error:', err);
    return errorResponse('Failed to load supplements', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  try {
    const body = (await context.request.json().catch(() => null)) as {
      name?: unknown;
      brand?: unknown;
      category_id?: unknown;
      description?: unknown;
      is_active?: unknown;
    } | null;

    const name = sanitizeString(body?.name, 200);
    const brand = sanitizeString(body?.brand, 120);
    const categoryId = Number(body?.category_id);
    const description = sanitizeString(body?.description, 2500);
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

    const catExists = await context.env.DB.prepare(`SELECT id FROM categories WHERE id = ?`)
      .bind(categoryId)
      .first<{ id: number }>();
    if (!catExists) {
      return errorResponse('Selected category does not exist', 400, undefined, NO_STORE_HEADERS);
    }

    const slug = await generateUniqueSlug(context.env.DB, slugify(name), 'supplements');

    const inserted = await context.env.DB.prepare(
      `INSERT INTO supplements (name, slug, brand, category_id, description, is_active)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING id`
    )
      .bind(name, slug, brand, categoryId, description, isActive)
      .first<{ id: number }>();

    if (!inserted) {
      return errorResponse('Failed to create supplement', 500, undefined, NO_STORE_HEADERS);
    }

    // Initialize availability for all stores as unavailable (0)
    await initializeAvailabilityForSupplement(
      context.env.DB,
      inserted.id,
      authResult.auth.user.email
    );

    const createdRow = await context.env.DB.prepare(
      `SELECT s.id, s.name, s.slug, s.brand, s.category_id,
              c.name AS category_name, c.slug AS category_slug,
              s.description, s.image_key, s.is_active, s.created_at, s.updated_at
       FROM supplements s
       JOIN categories c ON c.id = s.category_id
       WHERE s.id = ?`
    )
      .bind(inserted.id)
      .first<RawSupplementRow>();

    const [item] = createdRow
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [createdRow], false)
      : [null];

    return jsonResponse({ item }, 201, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin supplements POST error:', err);
    return errorResponse('Failed to create supplement', 500, undefined, NO_STORE_HEADERS);
  }
};
