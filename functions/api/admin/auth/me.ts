import type { Env } from '../../../_lib/env';
import { requireAdmin } from '../../../_lib/auth';
import { jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const authResult = await requireAdmin(context);
  if ('error' in authResult) return authResult.error;

  return jsonResponse(
    {
      user: authResult.auth.user,
      csrfToken: authResult.auth.csrfToken,
    },
    200,
    NO_STORE_HEADERS
  );
};
