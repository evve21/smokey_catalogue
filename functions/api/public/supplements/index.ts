import type { Env } from '../../../_lib/env';
import { errorResponse, jsonResponse, PUBLIC_CACHE_HEADERS } from '../../../_lib/http';
import { attachAvailabilityToSupplements, type RawSupplementRow } from '../../../_lib/supplements';
import { parsePositiveInt, sanitizeString } from '../../../../shared/validation';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const url = new URL(context.request.url);
    const page = parsePositiveInt(url.searchParams.get('page'), 1, 1, 1000);
    const limit = parsePositiveInt(url.searchParams.get('limit'), 24, 1, 60);
    const offset = (page - 1) * limit;

    const q = sanitizeString(url.searchParams.get('q'), 100);
    const category = sanitizeString(url.searchParams.get('category'), 100);
    const store = sanitizeString(url.searchParams.get('store'), 100);
    const availableOnly = url.searchParams.get('availableOnly') === 'true';
    const sort = url.searchParams.get('sort') || 'name_asc';

    const whereClauses: string[] = ['s.is_active = 1'];
    const bindings: unknown[] = [];

    if (q) {
      whereClauses.push('(s.name LIKE ? OR s.brand LIKE ?)');
      const pattern = `%${q}%`;
      bindings.push(pattern, pattern);
    }

    if (category) {
      if (/^\d+$/.test(category)) {
        whereClauses.push('s.category_id = ?');
        bindings.push(Number(category));
      } else {
        whereClauses.push('c.slug = ?');
        bindings.push(category);
      }
    }

    if (store) {
      if (/^\d+$/.test(store)) {
        whereClauses.push(
          `EXISTS (
            SELECT 1 FROM supplement_availability sa
            JOIN stores st ON st.id = sa.store_id
            WHERE sa.supplement_id = s.id AND sa.is_available = 1 AND st.is_active = 1 AND st.id = ?
          )`
        );
        bindings.push(Number(store));
      } else {
        whereClauses.push(
          `EXISTS (
            SELECT 1 FROM supplement_availability sa
            JOIN stores st ON st.id = sa.store_id
            WHERE sa.supplement_id = s.id AND sa.is_available = 1 AND st.is_active = 1 AND st.slug = ?
          )`
        );
        bindings.push(store);
      }
    } else if (availableOnly) {
      whereClauses.push(
        `EXISTS (
          SELECT 1 FROM supplement_availability sa
          JOIN stores st ON st.id = sa.store_id
          WHERE sa.supplement_id = s.id AND sa.is_available = 1 AND st.is_active = 1
        )`
      );
    }

    const whereSql = whereClauses.join(' AND ');

    let orderSql = 's.name COLLATE NOCASE ASC, s.id ASC';
    if (sort === 'name_desc') {
      orderSql = 's.name COLLATE NOCASE DESC, s.id DESC';
    } else if (sort === 'newest') {
      orderSql = 's.created_at DESC, s.id DESC';
    }

    const countRow = await context.env.DB.prepare(
      `SELECT COUNT(*) AS total
       FROM supplements s
       JOIN categories c ON c.id = s.category_id
       WHERE ${whereSql}`
    )
      .bind(...bindings)
      .first<{ total: number }>();

    const total = countRow?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const listResult = await context.env.DB.prepare(
      `SELECT s.id, s.name, s.slug, s.brand, s.category_id,
              c.name AS category_name, c.slug AS category_slug,
              s.description, s.image_key, s.is_active, s.created_at, s.updated_at
       FROM supplements s
       JOIN categories c ON c.id = s.category_id
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`
    )
      .bind(...bindings, limit, offset)
      .all<RawSupplementRow>();

    const items = await attachAvailabilityToSupplements(
      context.env.DB,
      context.env,
      listResult.results || [],
      true
    );

    return jsonResponse(
      {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
      200,
      PUBLIC_CACHE_HEADERS
    );
  } catch (err) {
    console.error('Error querying public supplements:', err);
    return errorResponse('Failed to load supplements', 500);
  }
};
