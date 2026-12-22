import type { Env } from '../../../_lib/env';
import { errorResponse, jsonResponse, PUBLIC_CACHE_HEADERS } from '../../../_lib/http';
import { attachAvailabilityToSupplements, type RawSupplementRow } from '../../../_lib/supplements';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const slug = String(context.params.slug || '').trim();
    if (!slug) {
      return errorResponse('Missing supplement slug', 400);
    }

    const row = await context.env.DB.prepare(
      `SELECT s.id, s.name, s.slug, s.brand, s.category_id,
              c.name AS category_name, c.slug AS category_slug,
              s.description, s.image_key, s.is_active, s.created_at, s.updated_at
       FROM supplements s
       JOIN categories c ON c.id = s.category_id
       WHERE s.slug = ? AND s.is_active = 1
       LIMIT 1`
    )
      .bind(slug)
      .first<RawSupplementRow>();

    if (!row) {
      return errorResponse('Supplement not found', 404);
    }

    const [supplement] = await attachAvailabilityToSupplements(
      context.env.DB,
      context.env,
      [row],
      true
    );

    return jsonResponse({ item: supplement }, 200, PUBLIC_CACHE_HEADERS);
  } catch (err) {
    console.error('Error fetching supplement detail:', err);
    return errorResponse('Failed to load supplement details', 500);
  }
};
