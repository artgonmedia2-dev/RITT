/** Schéma PostgreSQL idempotent, exécuté au démarrage quand il a changé (voir migrate). */
export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS schema_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

-- ====================================================================
-- Cahier des modifications (27/12/2026) : arborescence, collections,
-- unités de vente, variantes, tarifs professionnels, devis multi-produits.
-- Toutes les instructions restent rejouables sur une base déjà remplie.
-- ====================================================================

CREATE TABLE IF NOT EXISTS customer_groups (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'wholesale',         -- wholesale | export
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  position INT NOT NULL DEFAULT 0
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_status TEXT NOT NULL DEFAULT 'none';  -- none | pending | approved | refused
ALTER TABLE users ADD COLUMN IF NOT EXISTS company JSONB NOT NULL DEFAULT '{}';      -- {name, tax_id, activity, country, city}
ALTER TABLE users ADD COLUMN IF NOT EXISTS group_id INT REFERENCES customer_groups(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_note TEXT NOT NULL DEFAULT '';        -- note interne
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;      -- augmenté pour fermer toutes les sessions ouvertes

-- NULL = e-mail non vérifié : le cas de tous les comptes créés avant cette colonne
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_expires TIMESTAMPTZ;

-- Catégories à plusieurs niveaux ; « path » = chemin d'URL complet (homme/jeans-pantalons)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS path TEXT;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS in_menu BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS description JSONB NOT NULL DEFAULT '{}';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS seo JSONB NOT NULL DEFAULT '{}';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS filters TEXT[];                       -- NULL = hérités de la catégorie parente
ALTER TABLE categories ADD COLUMN IF NOT EXISTS rule JSONB NOT NULL DEFAULT '{}';     -- remplissage automatique (promotions, nouveautés…)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS link TEXT NOT NULL DEFAULT '';        -- page dédiée (ex. /vente-en-gros)
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Un même nom de sous-catégorie existe sous plusieurs parents : l'unicité porte sur le chemin
ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_slug_key;
CREATE UNIQUE INDEX IF NOT EXISTS categories_path_idx ON categories(path);
CREATE INDEX IF NOT EXISTS categories_parent_idx ON categories(parent_id);

-- Anciennes adresses (catégories, collections) → nouvelles adresses
CREATE TABLE IF NOT EXISTS redirects (
  from_path TEXT PRIMARY KEY,
  to_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collections (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'season',            -- season | custom
  name JSONB NOT NULL DEFAULT '{}',
  description JSONB NOT NULL DEFAULT '{}',
  seo JSONB NOT NULL DEFAULT '{}',
  image TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  in_menu BOOLEAN NOT NULL DEFAULT true,
  featured BOOLEAN NOT NULL DEFAULT false,        -- mise en avant sur la page d'accueil
  auto_feature BOOLEAN NOT NULL DEFAULT false,    -- mise en avant automatique selon la période
  period_start TEXT NOT NULL DEFAULT '',          -- MM-JJ
  period_end TEXT NOT NULL DEFAULT '',            -- MM-JJ
  position INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- quantité : pièces, kilogrammes (décimales) ou lots selon sale_unit
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'products' AND column_name = 'quantity') <> 'numeric' THEN
    ALTER TABLE products ALTER COLUMN quantity TYPE NUMERIC(12,3);
  END IF;
END $$;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_unit TEXT NOT NULL DEFAULT 'piece';       -- piece | kg | lot
ALTER TABLE products ADD COLUMN IF NOT EXISTS channels TEXT[] NOT NULL DEFAULT '{retail}';   -- retail | wholesale | export
ALTER TABLE products ADD COLUMN IF NOT EXISTS moq NUMERIC(12,3) NOT NULL DEFAULT 1;          -- commande minimale, dans l'unité de vente
ALTER TABLE products ADD COLUMN IF NOT EXISTS qty_step NUMERIC(12,3) NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN IF NOT EXISTS low_stock NUMERIC(12,3) NOT NULL DEFAULT 3;    -- seuil « stock limité »
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_mode TEXT NOT NULL DEFAULT 'public';     -- public | pro | quote
ALTER TABLE products ADD COLUMN IF NOT EXISTS wholesale_moq NUMERIC(12,3) NOT NULL DEFAULT 1;-- quantité donnant droit au prix professionnel
ALTER TABLE products ADD COLUMN IF NOT EXISTS export_price NUMERIC(12,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS lot_kind TEXT;                                 -- category | mixed
ALTER TABLE products ADD COLUMN IF NOT EXISTS lot_pieces INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS lot_composition JSONB NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT '';               -- code pays ISO
ALTER TABLE products ADD COLUMN IF NOT EXISTS colors TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS videos TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS products_category_idx ON products(category_id);

CREATE TABLE IF NOT EXISTS product_variants (
  id SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL DEFAULT '',
  quantity NUMERIC(12,3) NOT NULL DEFAULT 0,
  position INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS product_variants_product_idx ON product_variants(product_id);

-- Une seule fiche produit, présente dans autant de catégories et collections que nécessaire
CREATE TABLE IF NOT EXISTS product_categories (
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX IF NOT EXISTS product_categories_category_idx ON product_categories(category_id);
CREATE TABLE IF NOT EXISTS product_collections (
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  collection_id INT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, collection_id)
);
CREATE INDEX IF NOT EXISTS product_collections_collection_idx ON product_collections(collection_id);

-- Listes administrables : marques et couleurs (avec traductions)
CREATE TABLE IF NOT EXISTS attributes (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,                             -- brand | color
  value TEXT NOT NULL,                            -- valeur enregistrée sur les produits
  name JSONB NOT NULL DEFAULT '{}',
  hex TEXT NOT NULL DEFAULT '',
  position INT NOT NULL DEFAULT 0,
  UNIQUE (type, value)
);

-- Tarifs personnalisés. user_id = contrat client ; group_id = groupe ; ni l'un ni l'autre = palier de volume.
CREATE TABLE IF NOT EXISTS price_rules (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  group_id INT REFERENCES customer_groups(id) ON DELETE CASCADE,
  product_id INT REFERENCES products(id) ON DELETE CASCADE,
  category_id INT REFERENCES categories(id) ON DELETE CASCADE,
  min_qty NUMERIC(12,3) NOT NULL DEFAULT 1,
  price NUMERIC(12,2),                            -- prix unitaire fixe…
  discount_percent NUMERIC(5,2),                  -- …ou remise sur le prix public
  starts_on DATE,
  ends_on DATE,
  active BOOLEAN NOT NULL DEFAULT true,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_rules_user_idx ON price_rules(user_id);
CREATE INDEX IF NOT EXISTS price_rules_group_idx ON price_rules(group_id);
CREATE INDEX IF NOT EXISTS price_rules_product_idx ON price_rules(product_id);

ALTER TABLE quotes ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]';        -- [{product_id, sku, name, unit, qty, size, color, offer_price}]
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS destination_country TEXT NOT NULL DEFAULT '';
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS sale_mode TEXT NOT NULL DEFAULT '';       -- piece | kg | lot | mixed
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS offer_note TEXT NOT NULL DEFAULT '';      -- réponse visible par le client

-- Statistiques de consultation anonymes (compteurs par jour, aucune donnée personnelle)
CREATE TABLE IF NOT EXISTS view_stats (
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  kind TEXT NOT NULL,                             -- product | category | collection
  ref TEXT NOT NULL,
  n INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, ref)
);
`;
