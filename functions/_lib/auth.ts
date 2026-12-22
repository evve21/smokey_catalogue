import type { AdminUser } from '../../shared/types';
import type { AppPagesContext } from './env';
import { sha256Hex, generateRandomHex } from './crypto';
import { buildSessionCookie, errorResponse, NO_STORE_HEADERS, parseCookies } from './http';

export const SESSION_COOKIE_NAME = 'smokeys_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const MAX_LOGIN_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MINUTES = 15;
const BLOCK_DURATION_MINUTES = 15;

export interface AuthenticatedAdmin {
  user: AdminUser;
  sessionId: string;
  csrfToken: string;
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

export async function checkLoginRateLimit(
  db: D1Database,
  identifier: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const row = await db
    .prepare(
      `SELECT attempts, window_start, blocked_until
       FROM login_attempts
       WHERE identifier = ?`
    )
    .bind(identifier)
    .first<{ attempts: number; window_start: string; blocked_until: string | null }>();

  if (!row) return { allowed: true };

  const now = Date.now();
  if (row.blocked_until) {
    const blockedUntilMs = Date.parse(row.blocked_until + 'Z');
    if (!Number.isNaN(blockedUntilMs) && blockedUntilMs > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((blockedUntilMs - now) / 1000),
      };
    }
  }

  return { allowed: true };
}

export async function recordFailedLogin(db: D1Database, identifier: string): Promise<void> {
  const row = await db
    .prepare(
      `SELECT attempts, window_start FROM login_attempts WHERE identifier = ?`
    )
    .bind(identifier)
    .first<{ attempts: number; window_start: string }>();

  const now = Date.now();
  const windowMs = RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;

  if (!row) {
    await db
      .prepare(
        `INSERT INTO login_attempts (identifier, attempts, window_start, blocked_until)
         VALUES (?, 1, datetime('now'), NULL)`
      )
      .bind(identifier)
      .run();
    return;
  }

  const windowStartMs = Date.parse(row.window_start + 'Z');
  if (Number.isNaN(windowStartMs) || now - windowStartMs > windowMs) {
    await db
      .prepare(
        `UPDATE login_attempts
         SET attempts = 1, window_start = datetime('now'), blocked_until = NULL
         WHERE identifier = ?`
      )
      .bind(identifier)
      .run();
    return;
  }

  const nextAttempts = row.attempts + 1;
  if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
    await db
      .prepare(
        `UPDATE login_attempts
         SET attempts = ?, blocked_until = datetime('now', '+${BLOCK_DURATION_MINUTES} minutes')
         WHERE identifier = ?`
      )
      .bind(nextAttempts, identifier)
      .run();
  } else {
    await db
      .prepare(`UPDATE login_attempts SET attempts = ? WHERE identifier = ?`)
      .bind(nextAttempts, identifier)
      .run();
  }
}

export async function clearLoginAttempts(db: D1Database, identifier: string): Promise<void> {
  await db
    .prepare(`DELETE FROM login_attempts WHERE identifier = ?`)
    .bind(identifier)
    .run();
}

export async function createAdminSession(
  context: AppPagesContext,
  adminId: number
): Promise<{ cookieHeader: string; csrfToken: string }> {
  const rawToken = generateRandomHex(32);
  const secret = context.env.SESSION_SECRET || '';
  const tokenHash = await sha256Hex(`${rawToken}:${secret}`);
  const csrfToken = generateRandomHex(24);
  const sessionId = generateRandomHex(16);

  // Clean up expired sessions opportunistically
  await context.env.DB.prepare(`DELETE FROM admin_sessions WHERE expires_at <= datetime('now')`).run();

  await context.env.DB.prepare(
    `INSERT INTO admin_sessions (id, admin_id, token_hash, csrf_token, expires_at)
     VALUES (?, ?, ?, ?, datetime('now', '+${SESSION_TTL_SECONDS} seconds'))`
  )
    .bind(sessionId, adminId, tokenHash, csrfToken)
    .run();

  const isHttps = new URL(context.request.url).protocol === 'https:';
  const cookieHeader = buildSessionCookie(
    SESSION_COOKIE_NAME,
    rawToken,
    SESSION_TTL_SECONDS,
    isHttps
  );

  return { cookieHeader, csrfToken };
}

export async function requireAdmin(
  context: AppPagesContext,
  options: { requireCsrf?: boolean } = {}
): Promise<{ auth: AuthenticatedAdmin } | { error: Response }> {
  const cookies = parseCookies(context.request.headers.get('Cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];

  if (!rawToken) {
    return { error: errorResponse('Authentication required', 401, undefined, NO_STORE_HEADERS) };
  }

  const secret = context.env.SESSION_SECRET || '';
  const tokenHash = await sha256Hex(`${rawToken}:${secret}`);

  const session = await context.env.DB.prepare(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
            u.id AS user_id, u.email, u.name, u.is_active
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
  )
    .bind(tokenHash)
    .first<{
      session_id: string;
      csrf_token: string;
      expires_at: string;
      user_id: number;
      email: string;
      name: string;
      is_active: number;
    }>();

  if (!session || session.is_active !== 1) {
    return { error: errorResponse('Invalid or expired session', 401, undefined, NO_STORE_HEADERS) };
  }

  if (options.requireCsrf) {
    const headerToken = context.request.headers.get('X-CSRF-Token');
    if (!headerToken || headerToken !== session.csrf_token) {
      return { error: errorResponse('Invalid CSRF token', 403, undefined, NO_STORE_HEADERS) };
    }
  }

  return {
    auth: {
      user: {
        id: session.user_id,
        email: session.email,
        name: session.name,
      },
      sessionId: session.session_id,
      csrfToken: session.csrf_token,
    },
  };
}
