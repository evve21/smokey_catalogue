import type { Env } from '../../../_lib/env';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  createAdminSession,
  getClientIp,
  recordFailedLogin,
} from '../../../_lib/auth';
import { verifyPassword } from '../../../_lib/crypto';
import { errorResponse, jsonResponse, NO_STORE_HEADERS } from '../../../_lib/http';
import { sanitizeString } from '../../../../shared/validation';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const body = (await context.request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;

    const email = sanitizeString(body?.email, 150).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return errorResponse('Email and password are required', 400, undefined, NO_STORE_HEADERS);
    }

    const clientIp = getClientIp(context.request);
    const rateKeys = [`ip:${clientIp}`, `email:${email}`];

    for (const key of rateKeys) {
      const limitCheck = await checkLoginRateLimit(context.env.DB, key);
      if (!limitCheck.allowed) {
        return errorResponse(
          `Too many failed login attempts. Please try again in ${limitCheck.retryAfterSeconds ?? 900} seconds.`,
          429,
          { retryAfterSeconds: limitCheck.retryAfterSeconds },
          NO_STORE_HEADERS
        );
      }
    }

    const admin = await context.env.DB.prepare(
      `SELECT id, email, name, password_hash, is_active
       FROM admin_users
       WHERE email = ?
       LIMIT 1`
    )
      .bind(email)
      .first<{
        id: number;
        email: string;
        name: string;
        password_hash: string;
        is_active: number;
      }>();

    const pepper = context.env.PASSWORD_PEPPER || '';
    const isValid =
      admin && admin.is_active === 1
        ? await verifyPassword(password, admin.password_hash, pepper)
        : false;

    if (!isValid || !admin) {
      await Promise.all(rateKeys.map((k) => recordFailedLogin(context.env.DB, k)));
      return errorResponse('Invalid email or password', 401, undefined, NO_STORE_HEADERS);
    }

    await Promise.all(rateKeys.map((k) => clearLoginAttempts(context.env.DB, k)));

    const { cookieHeader, csrfToken } = await createAdminSession(context, admin.id);

    return jsonResponse(
      {
        user: {
          id: admin.id,
          email: admin.email,
          name: admin.name,
        },
        csrfToken,
      },
      200,
      {
        ...NO_STORE_HEADERS,
        'Set-Cookie': cookieHeader,
      }
    );
  } catch (err) {
    console.error('Login error:', err);
    return errorResponse('Authentication failed', 500, undefined, NO_STORE_HEADERS);
  }
};
