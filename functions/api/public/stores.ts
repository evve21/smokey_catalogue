import type { Env } from '../../_lib/env';
import { errorResponse, jsonResponse, PUBLIC_CACHE_HEADERS } from '../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const result = await context.env.DB.prepare(
      `SELECT st.id, st.name, st.slug, st.address, st.phone, st.maps_url, st.is_active,
              st.created_at, st.updated_at,
              COUNT(CASE WHEN sa.is_available = 1 AND sup.is_active = 1 THEN 1 END) AS available_count
       FROM stores st
       LEFT JOIN supplement_availability sa ON sa.store_id = st.id
       LEFT JOIN supplements sup ON sup.id = sa.supplement_id
       WHERE st.is_active = 1
       GROUP BY st.id
       ORDER BY st.id ASC`
    ).all();

    return jsonResponse({ items: result.results || [] }, 200, PUBLIC_CACHE_HEADERS);
  } catch (err) {
    console.error('Error fetching stores:', err);
    return errorResponse('Failed to load store locations', 500);
  }
};
