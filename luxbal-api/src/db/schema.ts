/** Schéma PostgreSQL idempotent, exécuté au démarrage. */
export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  -- customer | admin | catalog | orders | content
  role TEXT NOT NULL DEFAULT 'customer',
  addresses JSONB NOT NULL DEFAULT '[]',
  reset_token TEXT,
  reset_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  parent_id INT REFERENCES categories(id) ON DELETE SET NULL,
  universe TEXT NOT NULL DEFAULT 'luxbal',
  name JSONB NOT NULL DEFAULT '{}',
  position INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS media (
  id SERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  universe TEXT NOT NULL DEFAULT 'luxbal',      -- luxbal | ofeir
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  gender TEXT NOT NULL DEFAULT 'unisexe',         -- homme | femme | enfant | unisexe
  condition TEXT NOT NULL DEFAULT 'used',         -- new | used
  grade TEXT,                                     -- excellent | tres_bon | bon
  brand TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  sizes TEXT[] NOT NULL DEFAULT '{}',
  composition TEXT NOT NULL DEFAULT '',
  defects TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL,
  promo_price NUMERIC(12,2),
  wholesale_price NUMERIC(12,2),
  quantity INT NOT NULL DEFAULT 1,
  unique_piece BOOLEAN NOT NULL DEFAULT true,
  weight_kg NUMERIC(8,3) NOT NULL DEFAULT 0.5,
  status TEXT NOT NULL DEFAULT 'available',       -- available | reserved | sold | archived
  reserved_until TIMESTAMPTZ,
  featured BOOLEAN NOT NULL DEFAULT false,
  images TEXT[] NOT NULL DEFAULT '{}',
  i18n JSONB NOT NULL DEFAULT '{}',               -- {fr:{name,description}, en:{...}, ar:{...}}
  seo JSONB NOT NULL DEFAULT '{}',                -- {fr:{title,description}, ...}
  tajer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_status_idx ON products(status);
CREATE INDEX IF NOT EXISTS products_universe_idx ON products(universe);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  customer JSONB NOT NULL,          -- {name, phone, address, city, postal_code, country}
  items JSONB NOT NULL,             -- [{product_id, sku, name, size, qty, unit_price}]
  subtotal NUMERIC(12,2) NOT NULL,
  shipping NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_to_confirm BOOLEAN NOT NULL DEFAULT false,
  total NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'MAD',
  display_currency TEXT NOT NULL DEFAULT 'MAD',
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
  -- pending | to_verify | paid | cancelled | refunded
  payment_status TEXT NOT NULL DEFAULT 'pending',
  -- new | confirmed | preparing | shipped | delivered | cancelled
  status TEXT NOT NULL DEFAULT 'new',
  payment_reference TEXT NOT NULL DEFAULT '',
  tracking_number TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT '',
  customer_note TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  history JSONB NOT NULL DEFAULT '[]',
  lang TEXT NOT NULL DEFAULT 'fr',
  reserved_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quotes (
  id SERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'wholesale',   -- wholesale | export | ofeir | contact
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  goods_type TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  quantity TEXT NOT NULL DEFAULT '',
  frequency TEXT NOT NULL DEFAULT '',
  contact_mode TEXT NOT NULL DEFAULT 'whatsapp',
  comment TEXT NOT NULL DEFAULT '',
  -- received | in_progress | sent | accepted | refused | closed
  status TEXT NOT NULL DEFAULT 'received',
  internal_notes TEXT NOT NULL DEFAULT '',
  history JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shipping_zones (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  countries TEXT[] NOT NULL DEFAULT '{}',   -- codes ISO, '*' = reste du monde
  base_rate NUMERIC(12,2) NOT NULL DEFAULT 0,
  per_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
  free_over NUMERIC(12,2),
  carrier TEXT NOT NULL DEFAULT '',
  delay TEXT NOT NULL DEFAULT '',
  to_confirm BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  position INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS currencies (
  code TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  rate NUMERIC(14,6) NOT NULL,              -- 1 MAD = rate unités
  countries TEXT[] NOT NULL DEFAULT '{}',   -- suggestion automatique selon le pays
  active BOOLEAN NOT NULL DEFAULT true,
  position INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  i18n JSONB NOT NULL DEFAULT '{}',          -- {fr:{title, body, seo_title, seo_description}}
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banners (
  id SERIAL PRIMARY KEY,
  placement TEXT NOT NULL DEFAULT 'home',
  i18n JSONB NOT NULL DEFAULT '{}',          -- {fr:{title, subtitle, cta}}
  link TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  position INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS posts (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  i18n JSONB NOT NULL DEFAULT '{}',          -- {fr:{title, excerpt, body}}
  cover TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY,
  topic TEXT NOT NULL DEFAULT 'general',
  i18n JSONB NOT NULL DEFAULT '{}',          -- {fr:{q, a}}
  position INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id SERIAL PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'tajer',
  direction TEXT NOT NULL DEFAULT 'pull',
  status TEXT NOT NULL,                      -- success | error | skipped
  message TEXT NOT NULL DEFAULT '',
  stats JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS newsletter (
  email TEXT PRIMARY KEY,
  lang TEXT NOT NULL DEFAULT 'fr',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
