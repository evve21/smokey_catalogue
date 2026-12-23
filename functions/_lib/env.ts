export interface Env {
  DB: D1Database;
  IMAGES_BUCKET?: R2Bucket;
  WHATSAPP_NUMBER?: string;
  STORE_BRAND_NAME?: string;
  R2_PUBLIC_URL?: string;
  SESSION_SECRET?: string;
  PASSWORD_PEPPER?: string;
}

export type AppPagesContext = EventContext<Env, string, Record<string, unknown>>;
