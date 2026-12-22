import type { StoreAvailability, Supplement } from '../../shared/types';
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
  image_key: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export function resolveImageUrl(env: Env, imageKey: string | null): string | null {
  if (!imageKey) return null;
  const base = (env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
  if (base) {
    return `${base}/${imageKey}`;
  }
  return `/api/public/images/${imageKey}`;
}

export async function attachAvailabilityToSupplements(
  db: D1Database,
  env: Env,
  rows: RawSupplementRow[],
  activeStoresOnly = true
): Promise<Supplement[]> {
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const storesQuery = activeStoresOnly
    ? `SELECT id, name, slug, address, maps_url FROM stores WHERE is_active = 1 ORDER BY id ASC`
    : `SELECT id, name, slug, address, maps_url FROM stores ORDER BY id ASC`;

  const [storesResult, availResult] = await Promise.all([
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
  ]);

  const stores = storesResult.results || [];
  const availMap = new Map<string, { is_available: boolean; updated_at: string | null; updated_by: string | null }>();
  for (const a of availResult.results || []) {
    availMap.set(`${a.supplement_id}:${a.store_id}`, {
      is_available: a.is_available === 1,
      updated_at: a.updated_at,
      updated_by: a.updated_by,
    });
  }

  return rows.map((row) => {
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

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      brand: row.brand,
      category_id: row.category_id,
      category_name: row.category_name,
      category_slug: row.category_slug,
      description: row.description,
      image_key: row.image_key,
      image_url: resolveImageUrl(env, row.image_key),
      is_active: row.is_active === 1,
      created_at: row.created_at,
      updated_at: row.updated_at,
      availability,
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
