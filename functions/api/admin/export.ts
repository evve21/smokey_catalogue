import { escapeCsvCell } from '../../../shared/validation';
import { requireAdmin } from '../../_lib/auth';
import type { Env } from '../../_lib/env';
import { errorResponse, NO_STORE_HEADERS } from '../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const [storesResult, supplementsResult, availResult] = await Promise.all([
      context.env.DB.prepare(`SELECT id, name FROM stores ORDER BY id ASC`).all<{
        id: number;
        name: string;
      }>(),
      context.env.DB.prepare(
        `SELECT s.id, s.name, s.brand, c.name AS category, s.description, s.is_active, s.updated_at
         FROM supplements s
         JOIN categories c ON c.id = s.category_id
         ORDER BY s.name COLLATE NOCASE ASC`
      ).all<{
        id: number;
        name: string;
        brand: string;
        category: string;
        description: string;
        is_active: number;
        updated_at: string;
      }>(),
      context.env.DB.prepare(
        `SELECT supplement_id, store_id, is_available FROM supplement_availability`
      ).all<{
        supplement_id: number;
        store_id: number;
        is_available: number;
      }>(),
    ]);

    const stores = storesResult.results || [];
    const availMap = new Map<string, boolean>();
    for (const a of availResult.results || []) {
      availMap.set(`${a.supplement_id}:${a.store_id}`, a.is_available === 1);
    }

    const headerCells = [
      'name',
      'brand',
      'category',
      'description',
      'is_active',
      ...stores.map((s) => s.name),
      'updated_at',
    ];

    const lines: string[] = [headerCells.map(escapeCsvCell).join(',')];

    for (const sup of supplementsResult.results || []) {
      const row = [
        sup.name,
        sup.brand,
        sup.category,
        sup.description,
        sup.is_active === 1 ? 'true' : 'false',
        ...stores.map((st) => (availMap.get(`${sup.id}:${st.id}`) ? 'true' : 'false')),
        sup.updated_at,
      ];
      lines.push(row.map(escapeCsvCell).join(','));
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="smokeys-supplements-export.csv"',
        ...NO_STORE_HEADERS,
      },
    });
  } catch (err) {
    console.error('CSV export error:', err);
    return errorResponse('Failed to export CSV', 500, undefined, NO_STORE_HEADERS);
  }
};
