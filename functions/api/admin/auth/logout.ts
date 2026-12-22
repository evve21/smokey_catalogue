import type { Env } from '../../../_lib/env';
import { requireAdmin, SESSION_COOKIE_NAME } from '../../../_lib/auth';
import { buildSessionCookie, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context, { requireCsrf: false });
  if ('auth' in authResult) {
    await context.env.DB.prepare(`DELETE FROM admin_sessions WHERE id = ?`)
      .bind(authResult.auth.sessionId)
      .run();
  }

  const isHttps = new URL(context.request.url).protocol === 'https:';
  const clearCookie = buildSessionCookie(SESSION_COOKIE_NAME, '', 0, isHttps);

  return jsonResponse(
    { ok: true },
    200,
    {
      ...NO_STORE_HEADERS,
      'Set-Cookie': clearCookie,
    }
  );
};
