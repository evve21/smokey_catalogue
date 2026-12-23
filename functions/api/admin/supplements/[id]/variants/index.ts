import type { Env } from '../../../../../_lib/env';
import { requireAdmin } from '../../../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../../../_lib/http';
import {
  attachAvailabilityToSupplements,
  initializeAvailabilityForVariant,
  SUPPLEMENT_SELECT_SQL,
  syncSupplementAvailabilityFromVariants,
  type RawSupplementRow,
} from '../../../../../_lib/supplements';
import { isValidImageUrl, parsePriceIdr, sanitizeString } from '../../../../../../shared/validation';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const supplementId = Number(context.params.id);
  if (!Number.isInteger(supplementId) || supplementId <= 0) {
    return errorResponse('Invalid supplement ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const supplementExists = await context.env.DB.prepare(
      `SELECT id FROM supplements WHERE id = ?`
    )
      .bind(supplementId)
      .first<{ id: number }>();

    if (!supplementExists) {
      return errorResponse('Supplement not found', 404, undefined, NO_STORE_HEADERS);
    }

    const body = (await context.request.json().catch(() => null)) as {
      name?: unknown;
      price?: unknown;
      image_url?: unknown;
      sort_order?: unknown;
      is_active?: unknown;
      availability?: unknown;
    } | null;

    const name = sanitizeString(body?.name, 120);
    if (!name) {
      return errorResponse('Variant name is required', 400, undefined, NO_STORE_HEADERS);
    }

    const price = parsePriceIdr(body?.price);
    const isActive = body?.is_active === false || body?.is_active === 0 ? 0 : 1;

    let imageKey: string | null = null;
    if (typeof body?.image_url === 'string' && body.image_url.trim()) {
      const candidate = body.image_url.trim();
      if (!isValidImageUrl(candidate)) {
        return errorResponse('Invalid image URL (must start with http:// or https://)', 400, undefined, NO_STORE_HEADERS);
      }
      imageKey = candidate;
    }

    const existingCountRow = await context.env.DB.prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(MAX(sort_order), -1) AS max_order
       FROM supplement_variants WHERE supplement_id = ?`
    )
      .bind(supplementId)
      .first<{ cnt: number; max_order: number }>();

    const isFirstVariant = (existingCountRow?.cnt ?? 0) === 0;
    const sortOrder =
      typeof body?.sort_order === 'number' && Number.isInteger(body.sort_order)
        ? body.sort_order
        : (existingCountRow?.max_order ?? -1) + 1;

    const inserted = await context.env.DB.prepare(
      `INSERT INTO supplement_variants (supplement_id, name, price, image_key, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING id`
    )
      .bind(supplementId, name, price, imageKey, sortOrder, isActive)
      .first<{ id: number }>();

    if (!inserted) {
      return errorResponse('Failed to create variant', 500, undefined, NO_STORE_HEADERS);
    }

    const adminEmail = authResult.auth.user.email;
    await initializeAvailabilityForVariant(
      context.env.DB,
      inserted.id,
      supplementId,
      isFirstVariant && !Array.isArray(body?.availability),
      adminEmail
    );

    if (Array.isArray(body?.availability) && body.availability.length > 0) {
      const stmts = body.availability
        .map((entry) => {
          const sid = Number((entry as { store_id?: unknown })?.store_id);
          const avail = Boolean((entry as { is_available?: unknown })?.is_available);
          if (!Number.isInteger(sid) || sid <= 0) return null;
          return context.env.DB.prepare(
            `INSERT INTO variant_availability (variant_id, store_id, is_available, updated_at, updated_by)
             VALUES (?, ?, ?, datetime('now'), ?)
             ON CONFLICT (variant_id, store_id)
             DO UPDATE SET is_available = excluded.is_available,
                           updated_at = datetime('now'),
                           updated_by = excluded.updated_by`
          ).bind(inserted.id, sid, avail ? 1 : 0, adminEmail);
        })
        .filter((s): s is D1PreparedStatement => s !== null);

      if (stmts.length > 0) {
        await context.env.DB.batch(stmts);
      }
    }

    await context.env.DB.prepare(`UPDATE supplements SET updated_at = datetime('now') WHERE id = ?`)
      .bind(supplementId)
      .run();
    await syncSupplementAvailabilityFromVariants(context.env.DB, supplementId, adminEmail);

    const row = await context.env.DB.prepare(`${SUPPLEMENT_SELECT_SQL} WHERE s.id = ?`)
      .bind(supplementId)
      .first<RawSupplementRow>();

    const [item] = row
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [row], false)
      : [null];
    const variant = item?.variants.find((v) => v.id === inserted.id) || null;

    return jsonResponse({ item, variant }, 201, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Variant POST error:', err);
    return errorResponse('Failed to create variant', 500, undefined, NO_STORE_HEADERS);
  }
};
