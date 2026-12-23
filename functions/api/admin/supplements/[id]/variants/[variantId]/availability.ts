import type { Env } from '../../../../../../_lib/env';
import { requireAdmin } from '../../../../../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../../../../_lib/http';
import {
  attachAvailabilityToSupplements,
  SUPPLEMENT_SELECT_SQL,
  syncSupplementAvailabilityFromVariants,
  type RawSupplementRow,
} from '../../../../../../_lib/supplements';

interface AvailabilityUpdateItem {
  store_id: number;
  is_available: boolean;
}

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  const supplementId = Number(context.params.id);
  const variantId = Number(context.params.variantId);
  if (
    !Number.isInteger(supplementId) ||
    supplementId <= 0 ||
    !Number.isInteger(variantId) ||
    variantId <= 0
  ) {
    return errorResponse('Invalid supplement or variant ID', 400, undefined, NO_STORE_HEADERS);
  }

  try {
    const existing = await context.env.DB.prepare(
      `SELECT id FROM supplement_variants WHERE id = ? AND supplement_id = ?`
    )
      .bind(variantId, supplementId)
      .first<{ id: number }>();

    if (!existing) {
      return errorResponse('Variant not found', 404, undefined, NO_STORE_HEADERS);
    }

    const body = (await context.request.json().catch(() => null)) as
      | { store_id?: unknown; is_available?: unknown; updates?: unknown }
      | null;

    const updates: AvailabilityUpdateItem[] = [];
    if (Array.isArray(body?.updates)) {
      for (const entry of body.updates) {
        const sid = Number((entry as { store_id?: unknown })?.store_id);
        const avail = Boolean((entry as { is_available?: unknown })?.is_available);
        if (Number.isInteger(sid) && sid > 0) {
          updates.push({ store_id: sid, is_available: avail });
        }
      }
    } else if (body?.store_id !== undefined) {
      const sid = Number(body.store_id);
      if (Number.isInteger(sid) && sid > 0) {
        updates.push({ store_id: sid, is_available: Boolean(body.is_available) });
      }
    }

    if (updates.length === 0) {
      return errorResponse('No valid store availability updates provided', 400, undefined, NO_STORE_HEADERS);
    }

    const adminEmail = authResult.auth.user.email;
    const statements = updates.map((u) =>
      context.env.DB.prepare(
        `INSERT INTO variant_availability (variant_id, store_id, is_available, updated_at, updated_by)
         VALUES (?, ?, ?, datetime('now'), ?)
         ON CONFLICT (variant_id, store_id)
         DO UPDATE SET is_available = excluded.is_available,
                       updated_at = datetime('now'),
                       updated_by = excluded.updated_by`
      ).bind(variantId, u.store_id, u.is_available ? 1 : 0, adminEmail)
    );

    statements.push(
      context.env.DB.prepare(
        `UPDATE supplement_variants SET updated_at = datetime('now') WHERE id = ?`
      ).bind(variantId),
      context.env.DB.prepare(`UPDATE supplements SET updated_at = datetime('now') WHERE id = ?`).bind(
        supplementId
      )
    );

    await context.env.DB.batch(statements);
    await syncSupplementAvailabilityFromVariants(context.env.DB, supplementId, adminEmail);

    const row = await context.env.DB.prepare(`${SUPPLEMENT_SELECT_SQL} WHERE s.id = ?`)
      .bind(supplementId)
      .first<RawSupplementRow>();

    const [item] = row
      ? await attachAvailabilityToSupplements(context.env.DB, context.env, [row], false)
      : [null];

    return jsonResponse({ item }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Variant availability update error:', err);
    return errorResponse('Failed to update variant availability', 500, undefined, NO_STORE_HEADERS);
  }
};
