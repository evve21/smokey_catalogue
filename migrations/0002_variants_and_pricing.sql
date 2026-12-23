-- Migration: 0002_variants_and_pricing.sql
-- Adds product variants (flavors/types with per-variant image & store availability)
-- and configurable pricing (global ON/OFF + per-product ON/OFF & price + optional per-variant price).

PRAGMA foreign_keys = ON;

-- 1. Extend supplements with variant label and optional pricing controls
ALTER TABLE supplements ADD COLUMN variant_label TEXT NOT NULL DEFAULT 'Flavor';
ALTER TABLE supplements ADD COLUMN price INTEGER DEFAULT NULL;
ALTER TABLE supplements ADD COLUMN show_price INTEGER NOT NULL DEFAULT 1 CHECK (show_price IN (0, 1));

-- 2. Application settings (e.g., global show_prices toggle)
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO app_settings (key, value) VALUES ('show_prices', '1');

-- 3. Product Variants (e.g. Flavor / Type / Size)
CREATE TABLE IF NOT EXISTS supplement_variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    supplement_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    price INTEGER DEFAULT NULL,
    image_key TEXT DEFAULT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (supplement_id) REFERENCES supplements(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_variants_supplement ON supplement_variants(supplement_id, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_variants_active ON supplement_variants(is_active);

-- 4. Per-Variant Store Availability Matrix
CREATE TABLE IF NOT EXISTS variant_availability (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    variant_id INTEGER NOT NULL,
    store_id INTEGER NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 0 CHECK (is_available IN (0, 1)),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT DEFAULT NULL,
    FOREIGN KEY (variant_id) REFERENCES supplement_variants(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
    UNIQUE (variant_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_variant_avail_variant ON variant_availability(variant_id);
CREATE INDEX IF NOT EXISTS idx_variant_avail_store_status ON variant_availability(store_id, is_available);
