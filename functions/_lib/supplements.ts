import type { StoreAvailability, Supplement, SupplementVariant } from '../../shared/types';
import type { Env } from './env';

export interface RawSupplementRow {
  id: number;
  name: string;
  slug: string;
  brand: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  description: string;
  variant_label?: string | null;
  price?: number | null;
  show_price?: number | null;
  image_key: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface RawVariantRow {
  id: number;
  supplement_id: number;
  name: string;
  price: number | null;
  image_key: string | null;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export function isExternalImageKey(imageKey: string | null | undefined): boolean {
  if (!imageKey) return false;
  return /^https?:\/\//i.test(imageKey);
}

export function resolveImageUrl(env: Env, imageKey: string | null): string | null {
  if (!imageKey) return null;
  if (isExternalImageKey(imageKey)) {
    return imageKey;
  }
  const base = (env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  if (base) {
    return `${base}/${imageKey}`;
  }
  return `/api/public/images/${imageKey}`;
}

export async function getGlobalShowPrices(db: D1Database): Promise<boolean> {
  try {
    const row = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'show_prices' LIMIT 1`)
      .first<{ value: string }>();
    if (!row) return true;
    return row.value !== '0' && row.value.toLowerCase() !== 'false';
  } catch {
    return true;
  }
}

export async function attachAvailabilityToSupplements(
  db: D1Database,
  env: Env,
  rows: RawSupplementRow[],
  activeStoresOnly = true,
  options: { maskHiddenPrices?: boolean; activeVariantsOnly?: boolean } = {}
): Promise<Supplement[]> {
  if (rows.length === 0) return [];

  const { maskHiddenPrices = false, activeVariantsOnly = activeStoresOnly } = options;
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const storesQuery = activeStoresOnly
    ? `SELECT id, name, slug, address, maps_url FROM stores WHERE is_active = 1 ORDER BY id ASC`
    : `SELECT id, name, slug, address, maps_url FROM stores ORDER BY id ASC`;

  const variantsQuery = activeVariantsOnly
    ? `SELECT id, supplement_id, name, price, image_key, sort_order, is_active, created_at, updated_at
       FROM supplement_variants
       WHERE supplement_id IN (${placeholders}) AND is_active = 1
       ORDER BY sort_order ASC, id ASC`
    : `SELECT id, supplement_id, name, price, image_key, sort_order, is_active, created_at, updated_at
       FROM supplement_variants
       WHERE supplement_id IN (${placeholders})
       ORDER BY sort_order ASC, id ASC`;

  const [storesResult, availResult, variantsResult, globalShowPrices] = await Promise.all([
    db.prepare(storesQuery).all<{
      id: number;
      name: string;
      slug: string;
      address: string;
      maps_url: string;
    }>(),
    db
      .prepare(
        `SELECT supplement_id, store_id, is_available, updated_at, updated_by
         FROM supplement_availability
         WHERE supplement_id IN (${placeholders})`
      )
      .bind(...ids)
      .all<{
        supplement_id: number;
        store_id: number;
        is_available: number;
        updated_at: string | null;
        updated_by: string | null;
      }>(),
    db
      .prepare(variantsQuery)
      .bind(...ids)
      .all<RawVariantRow>(),
    maskHiddenPrices ? getGlobalShowPrices(db) : Promise.resolve(true),
  ]);

  const stores = storesResult.results || [];
  const variantRows = variantsResult.results || [];

  const availMap = new Map<
    string,
    { is_available: boolean; updated_at: string | null; updated_by: string | null }
  >();
  for (const a of availResult.results || []) {
    availMap.set(`${a.supplement_id}:${a.store_id}`, {
      is_available: a.is_available === 1,
      updated_at: a.updated_at,
      updated_by: a.updated_by,
    });
  }

  // Load variant_availability if any variants exist
  const variantAvailMap = new Map<
    string,
    { is_available: boolean; updated_at: string | null; updated_by: string | null }
  >();
  if (variantRows.length > 0) {
    const vIds = variantRows.map((v) => v.id);
    const vPlaceholders = vIds.map(() => '?').join(',');
    const vAvailResult = await db
      .prepare(
        `SELECT variant_id, store_id, is_available, updated_at, updated_by
         FROM variant_availability
         WHERE variant_id IN (${vPlaceholders})`
      )
      .bind(...vIds)
      .all<{
        variant_id: number;
        store_id: number;
        is_available: number;
        updated_at: string | null;
        updated_by: string | null;
      }>();

    for (const va of vAvailResult.results || []) {
      variantAvailMap.set(`${va.variant_id}:${va.store_id}`, {
        is_available: va.is_available === 1,
        updated_at: va.updated_at,
        updated_by: va.updated_by,
      });
    }
  }

  // Group variants by supplement_id
  const variantsBySupplement = new Map<number, RawVariantRow[]>();
  for (const v of variantRows) {
    const list = variantsBySupplement.get(v.supplement_id) || [];
    list.push(v);
    variantsBySupplement.set(v.supplement_id, list);
  }

  return rows.map((row) => {
    const rawShowPrice = row.show_price === undefined || row.show_price === null ? true : row.show_price === 1;
    const priceVisible = maskHiddenPrices ? globalShowPrices && rawShowPrice : rawShowPrice;

    const availability: StoreAvailability[] = stores.map((store) => {
      const entry = availMap.get(`${row.id}:${store.id}`);
      return {
        store_id: store.id,
        store_name: store.name,
        store_slug: store.slug,
        store_address: store.address,
        store_maps_url: store.maps_url,
        is_available: entry ? entry.is_available : false,
        updated_at: entry ? entry.updated_at : null,
        updated_by: entry ? entry.updated_by : null,
      };
    });

    const variants: SupplementVariant[] = (variantsBySupplement.get(row.id) || []).map((v) => {
      const vAvailability: StoreAvailability[] = stores.map((store) => {
        const entry = variantAvailMap.get(`${v.id}:${store.id}`);
        return {
          store_id: store.id,
          store_name: store.name,
          store_slug: store.slug,
          store_address: store.address,
          store_maps_url: store.maps_url,
          is_available: entry ? entry.is_available : false,
          updated_at: entry ? entry.updated_at : null,
          updated_by: entry ? entry.updated_by : null,
        };
      });

      const resolvedVariantPrice =
        maskHiddenPrices && !(globalShowPrices && rawShowPrice) ? null : (v.price ?? null);

      return {
        id: v.id,
        supplement_id: v.supplement_id,
        name: v.name,
        price: resolvedVariantPrice,
        image_key: v.image_key,
        image_url: resolveImageUrl(env, v.image_key),
        sort_order: v.sort_order,
        is_active: v.is_active === 1,
        created_at: v.created_at,
        updated_at: v.updated_at,
        availability: vAvailability,
      };
    });

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      brand: row.brand,
      category_id: row.category_id,
      category_name: row.category_name,
      category_slug: row.category_slug,
      description: row.description,
      variant_label: row.variant_label || 'Flavor',
      price: maskHiddenPrices && !priceVisible ? null : (row.price ?? null),
      show_price: maskHiddenPrices ? priceVisible : rawShowPrice,
      image_key: row.image_key,
      image_url: resolveImageUrl(env, row.image_key),
      is_active: row.is_active === 1,
      created_at: row.created_at,
      updated_at: row.updated_at,
      availability,
      variants,
    };
  });
}

export async function initializeAvailabilityForSupplement(
  db: D1Database,
  supplementId: number,
  updatedBy = 'system'
): Promise<void> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO supplement_availability (supplement_id, store_id, is_available, updated_at, updated_by)
       SELECT ?, id, 0, datetime('now'), ? FROM stores`
    )
    .bind(supplementId, updatedBy)
    .run();
}

export async function initializeAvailabilityForVariant(
  db: D1Database,
  variantId: number,
  supplementId: number,
  copyFromSupplementIfFirst: boolean,
  updatedBy = 'system'
): Promise<void> {
  if (copyFromSupplementIfFirst) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO variant_availability (variant_id, store_id, is_available, updated_at, updated_by)
         SELECT ?, s.id, COALESCE(sa.is_available, 0), datetime('now'), ?
         FROM stores s
         LEFT JOIN supplement_availability sa
           ON sa.store_id = s.id AND sa.supplement_id = ?`
      )
      .bind(variantId, updatedBy, supplementId)
      .run();
    return;
  }

  await db
    .prepare(
      `INSERT OR IGNORE INTO variant_availability (variant_id, store_id, is_available, updated_at, updated_by)
       SELECT ?, id, 0, datetime('now'), ? FROM stores`
    )
    .bind(variantId, updatedBy)
    .run();
}

/**
 * Recomputes supplement_availability from active variants:
 * a store is marked Available if ANY active variant is available there.
 * If the supplement has 0 active variants, leaves supplement_availability untouched.
 */
export async function syncSupplementAvailabilityFromVariants(
  db: D1Database,
  supplementId: number,
  updatedBy = 'system'
): Promise<void> {
  const countRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM supplement_variants WHERE supplement_id = ? AND is_active = 1`
    )
    .bind(supplementId)
    .first<{ cnt: number }>();

  if (!countRow || countRow.cnt === 0) {
    return;
  }

  const storesResult = await db.prepare(`SELECT id FROM stores`).all<{ id: number }>();
  const stores = storesResult.results || [];

  const availResult = await db
    .prepare(
      `SELECT va.store_id, MAX(va.is_available) AS any_avail
       FROM variant_availability va
       JOIN supplement_variants v ON v.id = va.variant_id
       WHERE v.supplement_id = ? AND v.is_active = 1
       GROUP BY va.store_id`
    )
    .bind(supplementId)
    .all<{ store_id: number; any_avail: number }>();

  const availMap = new Map<number, number>();
  for (const row of availResult.results || []) {
    availMap.set(row.store_id, row.any_avail === 1 ? 1 : 0);
  }

  const stmts = stores.map((st) =>
    db
      .prepare(
        `INSERT INTO supplement_availability (supplement_id, store_id, is_available, updated_at, updated_by)
         VALUES (?, ?, ?, datetime('now'), ?)
         ON CONFLICT (supplement_id, store_id)
         DO UPDATE SET is_available = excluded.is_available,
                       updated_at = datetime('now'),
                       updated_by = excluded.updated_by`
      )
      .bind(supplementId, st.id, availMap.get(st.id) ?? 0, updatedBy)
  );

  if (stmts.length > 0) {
    await db.batch(stmts);
  }
}

export async function generateUniqueSlug(
  db: D1Database,
  baseSlug: string,
  table: 'supplements' | 'categories' | 'stores',
  excludeId?: number
): Promise<string> {
  let candidate = baseSlug || 'item';
  let suffix = 1;

  while (true) {
    const query = excludeId
      ? `SELECT id FROM ${table} WHERE slug = ? AND id != ? LIMIT 1`
      : `SELECT id FROM ${table} WHERE slug = ? LIMIT 1`;
    const stmt = excludeId
      ? db.prepare(query).bind(candidate, excludeId)
      : db.prepare(query).bind(candidate);
    const existing = await stmt.first<{ id: number }>();
    if (!existing) return candidate;
    suffix++;
    candidate = `${baseSlug}-${suffix}`;
  }
}

export const SUPPLEMENT_SELECT_SQL = `
  SELECT s.id, s.name, s.slug, s.brand, s.category_id,
         c.name AS category_name, c.slug AS category_slug,
         s.description, s.variant_label, s.price, s.show_price,
         s.image_key, s.is_active, s.created_at, s.updated_at
  FROM supplements s
  JOIN categories c ON c.id = s.category_id
`;
