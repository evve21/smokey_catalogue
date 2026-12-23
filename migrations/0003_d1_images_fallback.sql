-- Migration: 0003_d1_images_fallback.sql
-- Stores uploaded product & variant images directly in D1 when R2 is not enabled.

CREATE TABLE IF NOT EXISTS stored_images (
    key TEXT PRIMARY KEY,
    content_type TEXT NOT NULL,
    data_base64 TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
