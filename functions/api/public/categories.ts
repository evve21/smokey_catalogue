import type { Env } from '../../_lib/env';
import { errorResponse, jsonResponse, PUBLIC_CACHE_HEADERS } from '../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const result = await context.env.DB.prepare(
      `SELECT c.id, c.name, c.slug, c.created_at,
              COUNT(CASE WHEN s.is_active = 1 THEN 1 END) AS supplement_count
       FROM categories c
       LEFT JOIN supplements s ON s.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    ).all();

    return jsonResponse({ items: result.results || [] }, 200, PUBLIC_CACHE_HEADERS);
  } catch (err) {
    console.error('Error fetching categories:', err);
    return errorResponse('Failed to load categories', 500);
  }
};
