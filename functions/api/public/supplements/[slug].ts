import type { Env } from '../../../_lib/env';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import {
  attachAvailabilityToSupplements,
  SUPPLEMENT_SELECT_SQL,
  type RawSupplementRow,
} from '../../../_lib/supplements';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const slug = String(context.params.slug || '').trim();
    if (!slug) {
      return errorResponse('Missing supplement slug', 400);
    }

    const row = await context.env.DB.prepare(
      `${SUPPLEMENT_SELECT_SQL}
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
      true,
      { maskHiddenPrices: true, activeVariantsOnly: true }
    );

    return jsonResponse({ item: supplement }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Error fetching supplement detail:', err);
    return errorResponse('Failed to load supplement details', 500);
  }
};
