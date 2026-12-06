-- ============================================================================
-- Martabak Madura MANTAB — Web Katalog Menu F&B & Order Notes Generator
-- Supabase Schema, Auto-SKU Trigger, Reusable Variants, Storage & RLS Policies
-- ============================================================================

-- 1. Tabel Kategori Menu
CREATE TABLE IF NOT EXISTS categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,        -- Contoh: 'Martabak Goreng', 'Martabak Telor'
  prefix TEXT UNIQUE NOT NULL,      -- Contoh: 'MG', 'MT' (2-4 huruf kapital untuk SKU)
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabel Produk / Menu
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,         -- Ter-generate otomatis (misal: 'MG-001')
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_available BOOLEAN NOT NULL DEFAULT true,
  category_id UUID REFERENCES categories(id) ON DELETE RESTRICT NOT NULL,
  images TEXT[] NOT NULL DEFAULT '{}', -- Array URL foto untuk carousel detail menu
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabel Template Varian Reusable (Edit sekali, berubah di semua produk terkait)
CREATE TABLE IF NOT EXISTS variant_groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,               -- Contoh: 'Level Pedas', 'Extra Topping'
  selection_type TEXT NOT NULL DEFAULT 'single'
    CHECK (selection_type IN ('single', 'multiple')),
  is_required BOOLEAN NOT NULL DEFAULT false,
  max_select INTEGER NULL CHECK (max_select IS NULL OR max_select >= 1),
  -- Format JSONB options: [{ "id": "opt-1", "name": "Pedas Sedang", "price_delta": 0, "is_available": true }]
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Tabel Relasi Many-to-Many Produk <-> Template Varian
CREATE TABLE IF NOT EXISTS product_variant_groups (
  product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
  variant_group_id UUID REFERENCES variant_groups(id) ON DELETE CASCADE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, variant_group_id)
);

CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_pvg_product_id ON product_variant_groups(product_id);
CREATE INDEX IF NOT EXISTS idx_pvg_variant_group_id ON product_variant_groups(variant_group_id);

-- 5. Function & Trigger Auto-Generate SKU saat Insert Produk Baru
CREATE OR REPLACE FUNCTION generate_product_sku()
RETURNS TRIGGER AS $$
DECLARE
  cat_prefix TEXT;
  next_num INTEGER;
BEGIN
  SELECT prefix INTO cat_prefix FROM categories WHERE id = NEW.category_id;

  IF cat_prefix IS NULL THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan untuk category_id: %', NEW.category_id;
  END IF;

  SELECT COALESCE(MAX(CAST(SPLIT_PART(sku, '-', 2) AS INTEGER)), 0) + 1
  INTO next_num
  FROM products
  WHERE sku LIKE cat_prefix || '-%';

  NEW.sku := cat_prefix || '-' || LPAD(next_num::TEXT, 3, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_auto_sku ON products;
CREATE TRIGGER trg_auto_sku
BEFORE INSERT ON products
FOR EACH ROW
WHEN (NEW.sku IS NULL OR NEW.sku = '')
EXECUTE FUNCTION generate_product_sku();

-- 6. Permissions (GRANT) & Row Level Security (RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE categories, products, variant_groups, product_variant_groups TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE categories, products, variant_groups, product_variant_groups TO authenticated;

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE variant_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variant_groups ENABLE ROW LEVEL SECURITY;

-- Public (anon & authenticated) boleh membaca katalog & varian
DROP POLICY IF EXISTS "Public can view categories" ON categories;
CREATE POLICY "Public can view categories"
ON categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can view products" ON products;
CREATE POLICY "Public can view products"
ON products FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can view variant groups" ON variant_groups;
CREATE POLICY "Public can view variant groups"
ON variant_groups FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can view product variant groups" ON product_variant_groups;
CREATE POLICY "Public can view product variant groups"
ON product_variant_groups FOR SELECT TO anon, authenticated USING (true);

-- Hanya Admin (authenticated) yang boleh INSERT, UPDATE, DELETE
DROP POLICY IF EXISTS "Authenticated can insert categories" ON categories;
CREATE POLICY "Authenticated can insert categories"
ON categories FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update categories" ON categories;
CREATE POLICY "Authenticated can update categories"
ON categories FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can delete categories" ON categories;
CREATE POLICY "Authenticated can delete categories"
ON categories FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert products" ON products;
CREATE POLICY "Authenticated can insert products"
ON products FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update products" ON products;
CREATE POLICY "Authenticated can update products"
ON products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can delete products" ON products;
CREATE POLICY "Authenticated can delete products"
ON products FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert variant groups" ON variant_groups;
CREATE POLICY "Authenticated can insert variant groups"
ON variant_groups FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update variant groups" ON variant_groups;
CREATE POLICY "Authenticated can update variant groups"
ON variant_groups FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can delete variant groups" ON variant_groups;
CREATE POLICY "Authenticated can delete variant groups"
ON variant_groups FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert product variant groups" ON product_variant_groups;
CREATE POLICY "Authenticated can insert product variant groups"
ON product_variant_groups FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update product variant groups" ON product_variant_groups;
CREATE POLICY "Authenticated can update product variant groups"
ON product_variant_groups FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can delete product variant groups" ON product_variant_groups;
CREATE POLICY "Authenticated can delete product variant groups"
ON product_variant_groups FOR DELETE TO authenticated USING (true);

-- 7. Storage Bucket 'product-images' (Public untuk CORS html-to-image)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
CREATE POLICY "Public can view product images"
ON storage.objects FOR SELECT TO public USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated can upload product images" ON storage.objects;
CREATE POLICY "Authenticated can upload product images"
ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Authenticated can delete product images" ON storage.objects;
CREATE POLICY "Authenticated can delete product images"
ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images');

-- 8. Tabel Pengaturan Toko (Nomor WhatsApp Owner Dinamis)
CREATE TABLE IF NOT EXISTS store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  owner_wa_phone TEXT NOT NULL,
  owner_wa_display TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

GRANT SELECT ON TABLE store_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE store_settings TO authenticated;

ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view store settings" ON store_settings;
CREATE POLICY "Public can view store settings"
ON store_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert store settings" ON store_settings;
CREATE POLICY "Authenticated can insert store settings"
ON store_settings FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated can update store settings" ON store_settings;
CREATE POLICY "Authenticated can update store settings"
ON store_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

INSERT INTO store_settings (id, owner_wa_phone, owner_wa_display)
VALUES ('default', '6285850757148', '0858-5075-7148')
ON CONFLICT (id) DO NOTHING;

-- 9. Seed Kategori Awal Martabak Madura MANTAB
INSERT INTO categories (name, prefix, sort_order) VALUES
  ('Martabak Goreng', 'MG', 1),
  ('Martabak Lempengan', 'ML', 2),
  ('Martabak Telor', 'MT', 3),
  ('Paket Hemat', 'PH', 4),
  ('Lempeng / Eber-Eber', 'LE', 5),
  ('Cilok Gajeh', 'CG', 6),
  ('Tombo Pedes', 'TP', 7)
ON CONFLICT (name) DO NOTHING;

-- 10. Seed Template Varian Reusable Awal (Opsional)
INSERT INTO variant_groups (name, selection_type, is_required, max_select, options)
SELECT * FROM (
  VALUES
    (
      'Level Pedas',
      'single',
      true,
      1,
      '[
        {"id":"lvl-0","name":"Tidak Pedas","price_delta":0,"is_available":true},
        {"id":"lvl-1","name":"Pedas Sedang","price_delta":0,"is_available":true},
        {"id":"lvl-2","name":"Pedas Nampol","price_delta":0,"is_available":true},
        {"id":"lvl-3","name":"Extra Rawit","price_delta":1000,"is_available":true}
      ]'::jsonb
    ),
    (
      'Extra Topping',
      'multiple',
      false,
      NULL,
      '[
        {"id":"top-gajeh","name":"Extra Gajeh","price_delta":3000,"is_available":true},
        {"id":"top-usus","name":"Extra Usus Ayam","price_delta":2500,"is_available":true},
        {"id":"top-kulit","name":"Extra Kulit Crispy","price_delta":2500,"is_available":true},
        {"id":"top-telor","name":"Extra Telor","price_delta":3000,"is_available":true}
      ]'::jsonb
    ),
    (
      'Pilihan Bumbu / Saos',
      'single',
      false,
      1,
      '[
        {"id":"bmb-petis","name":"Petis Madura","price_delta":0,"is_available":true},
        {"id":"bmb-kacang","name":"Bumbu Kacang","price_delta":0,"is_available":true},
        {"id":"bmb-saos","name":"Saos Sambal","price_delta":0,"is_available":true},
        {"id":"bmb-campur","name":"Campur Komplit","price_delta":1000,"is_available":true}
      ]'::jsonb
    )
) AS v(name, selection_type, is_required, max_select, options)
WHERE NOT EXISTS (SELECT 1 FROM variant_groups);
