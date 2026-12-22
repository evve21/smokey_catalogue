import type { Env } from '../../_lib/env';
import { NO_STORE_HEADERS } from '../../_lib/http';

export const onRequest: PagesFunction<Env> = async (context) => {
  const response = await context.next();
  const newResponse = new Response(response.body, response);
  for (const [k, v] of Object.entries(NO_STORE_HEADERS)) {
    newResponse.headers.set(k, v);
  }
  return newResponse;
};
