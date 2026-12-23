import type { Env } from '../../_lib/env';
import { requireAdmin } from '../../_lib/auth';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../_lib/http';
import { getGlobalShowPrices } from '../../_lib/supplements';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  try {
    const showPrices = await getGlobalShowPrices(context.env.DB);
    return jsonResponse({ showPrices }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin settings GET error:', err);
    return errorResponse('Failed to load settings', 500, undefined, NO_STORE_HEADERS);
  }
};

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: true });
  if ('error' in authResult) return authResult.error;

  try {
    const body = (await context.request.json().catch(() => null)) as {
      showPrices?: unknown;
    } | null;

    if (typeof body?.showPrices !== 'boolean') {
      return errorResponse('showPrices must be a boolean', 400, undefined, NO_STORE_HEADERS);
    }

    const value = body.showPrices ? '1' : '0';
    await context.env.DB.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ('show_prices', ?, datetime('now'))
       ON CONFLICT (key)
       DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
      .bind(value)
      .run();

    return jsonResponse({ showPrices: body.showPrices }, 200, NO_STORE_HEADERS);
  } catch (err) {
    console.error('Admin settings PUT error:', err);
    return errorResponse('Failed to update settings', 500, undefined, NO_STORE_HEADERS);
  }
};
