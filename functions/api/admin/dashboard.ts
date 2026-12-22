import type { Env } from '../../_lib/env';
import { requireAdmin } from '../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const [countsRow, storeSummaryResult, recentResult] = await Promise.all([
      context.env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM supplements WHERE is_active = 1) AS total_active_supplements,
           (SELECT COUNT(*) FROM supplements) AS total_supplements,
           (SELECT COUNT(*) FROM categories) AS total_categories,
           (SELECT COUNT(*) FROM stores WHERE is_active = 1) AS total_active_stores`
      ).first<{
        total_active_supplements: number;
        total_supplements: number;
        total_categories: number;
        total_active_stores: number;
      }>(),
      context.env.DB.prepare(
        `SELECT st.id AS store_id, st.name AS store_name, st.is_active,
                COUNT(CASE WHEN sa.is_available = 1 AND sup.is_active = 1 THEN 1 END) AS available_count
         FROM stores st
         LEFT JOIN supplement_availability sa ON sa.store_id = st.id
         LEFT JOIN supplements sup ON sup.id = sa.supplement_id
         GROUP BY st.id
         ORDER BY st.id ASC`
      ).all<{
        store_id: number;
        store_name: string;
        is_active: number;
        available_count: number;
      }>(),
      context.env.DB.prepare(
        `SELECT s.id, s.name, s.brand, c.name AS category_name, s.updated_at, s.is_active
         FROM supplements s
         JOIN categories c ON c.id = s.category_id
         ORDER BY s.updated_at DESC, s.id DESC
         LIMIT 8`
      ).all<{
        id: number;
        name: string;
        brand: string;
        category_name: string;
        updated_at: string;
        is_active: number;
      }>(),
    ]);

    return jsonResponse(
      {
        totalActiveSupplements: countsRow?.total_active_supplements || 0,
        totalSupplements: countsRow?.total_supplements || 0,
        totalCategories: countsRow?.total_categories || 0,
        totalActiveStores: countsRow?.total_active_stores || 0,
        storeAvailabilitySummary: (storeSummaryResult.results || []).map((s) => ({
          store_id: s.store_id,
          store_name: s.store_name,
          is_active: s.is_active === 1,
          available_count: s.available_count,
        })),
        recentlyUpdated: (recentResult.results || []).map((r) => ({
          id: r.id,
          name: r.name,
          brand: r.brand,
          category_name: r.category_name,
          updated_at: r.updated_at,
          is_active: r.is_active === 1,
        })),
      },
      200,
      NO_STORE_HEADERS
    );
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return errorResponse('Failed to load dashboard summary', 500, undefined, NO_STORE_HEADERS);
  }
};
