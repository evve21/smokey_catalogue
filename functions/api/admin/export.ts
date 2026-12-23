import { escapeCsvCell } from '../../../shared/validation';
import { requireAdmin } from '../../_lib/auth';
import type { Env } from '../../_lib/env';
import { errorResponse, NO_STORE_HEADERS } from '../../_lib/http';
import { resolveImageUrl } from '../../_lib/supplements';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const [storesResult, supplementsResult, availResult, variantsResult, varAvailResult] =
      await Promise.all([
        context.env.DB.prepare(`SELECT id, name FROM stores ORDER BY id ASC`).all<{
          id: number;
          name: string;
        }>(),
        context.env.DB.prepare(
          `SELECT s.id, s.name, s.brand, c.name AS category, s.description,
                  s.variant_label, s.price, s.show_price, s.image_key, s.is_active, s.updated_at
           FROM supplements s
           JOIN categories c ON c.id = s.category_id
           ORDER BY s.name COLLATE NOCASE ASC`
        ).all<{
          id: number;
          name: string;
          brand: string;
          category: string;
          description: string;
          variant_label: string;
          price: number | null;
          show_price: number;
          image_key: string | null;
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
        context.env.DB.prepare(
          `SELECT id, supplement_id, name, price, image_key, sort_order, is_active, updated_at
           FROM supplement_variants
           ORDER BY supplement_id ASC, sort_order ASC, id ASC`
        ).all<{
          id: number;
          supplement_id: number;
          name: string;
          price: number | null;
          image_key: string | null;
          sort_order: number;
          is_active: number;
          updated_at: string;
        }>(),
        context.env.DB.prepare(
          `SELECT variant_id, store_id, is_available FROM variant_availability`
        ).all<{
          variant_id: number;
          store_id: number;
          is_available: number;
        }>(),
      ]);

    const stores = storesResult.results || [];
    const availMap = new Map<string, boolean>();
    for (const a of availResult.results || []) {
      availMap.set(`${a.supplement_id}:${a.store_id}`, a.is_available === 1);
    }

    const varAvailMap = new Map<string, boolean>();
    for (const va of varAvailResult.results || []) {
      varAvailMap.set(`${va.variant_id}:${va.store_id}`, va.is_available === 1);
    }

    const variantsBySup = new Map<
      number,
      Array<{
        id: number;
        name: string;
        price: number | null;
        image_key: string | null;
        updated_at: string;
      }>
    >();
    for (const v of variantsResult.results || []) {
      const list = variantsBySup.get(v.supplement_id) || [];
      list.push(v);
      variantsBySup.set(v.supplement_id, list);
    }

    const headerCells = [
      'name',
      'brand',
      'category',
      'description',
      'variant_label',
      'variant_name',
      'price',
      'show_price',
      'variant_price',
      'image_url',
      'is_active',
      ...stores.map((s) => s.name),
      'updated_at',
    ];

    const lines: string[] = [headerCells.map(escapeCsvCell).join(',')];

    for (const sup of supplementsResult.results || []) {
      const variants = variantsBySup.get(sup.id) || [];
      if (variants.length > 0) {
        for (const v of variants) {
          const row = [
            sup.name,
            sup.brand,
            sup.category,
            sup.description,
            sup.variant_label || 'Flavor',
            v.name,
            sup.price ?? '',
            sup.show_price === 1 ? 'true' : 'false',
            v.price ?? '',
            resolveImageUrl(context.env, v.image_key) || '',
            sup.is_active === 1 ? 'true' : 'false',
            ...stores.map((st) => (varAvailMap.get(`${v.id}:${st.id}`) ? 'true' : 'false')),
            v.updated_at || sup.updated_at,
          ];
          lines.push(row.map(escapeCsvCell).join(','));
        }
      } else {
        const row = [
          sup.name,
          sup.brand,
          sup.category,
          sup.description,
          sup.variant_label || 'Flavor',
          '',
          sup.price ?? '',
          sup.show_price === 1 ? 'true' : 'false',
          '',
          resolveImageUrl(context.env, sup.image_key) || '',
          sup.is_active === 1 ? 'true' : 'false',
          ...stores.map((st) => (availMap.get(`${sup.id}:${st.id}`) ? 'true' : 'false')),
          sup.updated_at,
        ];
        lines.push(row.map(escapeCsvCell).join(','));
      }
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
