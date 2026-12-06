import imageCompression from "browser-image-compression";
import { getSupabaseBrowserClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_VARIANT_GROUPS,
} from "./seed-data";
import { DEFAULT_STORE_SETTINGS, normalizeWhatsAppInput } from "./whatsapp";
import type {
  Category,
  Product,
  StoreSettings,
  VariantGroup,
  VariantOption,
  VariantSelectionType,
} from "@/types";

const DEMO_CATEGORIES_KEY = "martabak-mantab-demo-categories";
const DEMO_PRODUCTS_KEY = "martabak-mantab-demo-products";
const DEMO_VARIANTS_KEY = "martabak-mantab-demo-variant-groups";
const DEMO_SETTINGS_KEY = "martabak-mantab-demo-store-settings";
const STORAGE_BUCKET = "product-images";

function readDemoCategories(): Category[] {
  if (typeof window === "undefined") return SEED_CATEGORIES;
  try {
    const raw = window.localStorage.getItem(DEMO_CATEGORIES_KEY);
    if (!raw) return SEED_CATEGORIES;
    const parsed = JSON.parse(raw) as Category[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : SEED_CATEGORIES;
  } catch {
    return SEED_CATEGORIES;
  }
}

function writeDemoCategories(categories: Category[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_CATEGORIES_KEY, JSON.stringify(categories));
}

function readDemoVariantGroups(): VariantGroup[] {
  if (typeof window === "undefined") return SEED_VARIANT_GROUPS;
  try {
    const raw = window.localStorage.getItem(DEMO_VARIANTS_KEY);
    if (!raw) return SEED_VARIANT_GROUPS;
    const parsed = JSON.parse(raw) as VariantGroup[];
    return Array.isArray(parsed) ? parsed : SEED_VARIANT_GROUPS;
  } catch {
    return SEED_VARIANT_GROUPS;
  }
}

function writeDemoVariantGroups(groups: VariantGroup[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_VARIANTS_KEY, JSON.stringify(groups));
}

function readDemoProductsRaw(): Product[] {
  if (typeof window === "undefined") return SEED_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(DEMO_PRODUCTS_KEY);
    if (!raw) return SEED_PRODUCTS;
    const parsed = JSON.parse(raw) as Product[];
    return Array.isArray(parsed) ? parsed : SEED_PRODUCTS;
  } catch {
    return SEED_PRODUCTS;
  }
}

function writeDemoProductsRaw(products: Product[]) {
  if (typeof window === "undefined") return;
  // Store without embedded variant_groups snapshot so template edits always propagate dynamically
  const normalized = products.map((p) => ({
    ...p,
    variant_groups: [],
  }));
  window.localStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(normalized));
}

function hydrateDemoProducts(
  rawProducts: Product[],
  categories: Category[],
  variantGroups: VariantGroup[]
): Product[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const vgMap = new Map(variantGroups.map((v) => [v.id, v]));

  return rawProducts.map((p) => {
    const cat = catMap.get(p.category_id);
    const ids = Array.isArray(p.variant_group_ids) ? p.variant_group_ids : [];
    const resolvedGroups = ids
      .map((id) => vgMap.get(id))
      .filter((g): g is VariantGroup => Boolean(g));

    return {
      ...p,
      description: p.description || "",
      stock: Number.isFinite(p.stock) ? Math.max(0, Math.round(p.stock)) : 0,
      is_available: Boolean(p.is_available),
      category_name: cat?.name || p.category_name || "Menu",
      category_prefix: cat?.prefix || p.category_prefix || "",
      variant_group_ids: resolvedGroups.map((g) => g.id),
      variant_groups: resolvedGroups,
    };
  });
}

function normalizeVariantOptions(raw: unknown): VariantOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      const obj = (item || {}) as Record<string, unknown>;
      const name = String(obj.name || "").trim();
      const priceDelta = Number(obj.price_delta ?? 0);
      return {
        id: String(obj.id || `opt-${Date.now()}-${idx}`),
        name,
        price_delta: Number.isFinite(priceDelta)
          ? Math.max(0, Math.round(priceDelta))
          : 0,
        is_available: obj.is_available === undefined ? true : Boolean(obj.is_available),
      };
    })
    .filter((o) => o.name.length > 0);
}

interface RawSupabaseVariantGroup {
  id: string;
  name: string;
  selection_type: string;
  is_required: boolean;
  max_select?: number | null;
  options: unknown;
  created_at?: string;
  updated_at?: string;
}

function mapSupabaseVariantGroup(row: RawSupabaseVariantGroup): VariantGroup {
  return {
    id: row.id,
    name: row.name,
    selection_type: row.selection_type === "multiple" ? "multiple" : "single",
    is_required: Boolean(row.is_required),
    max_select: row.max_select ?? null,
    options: normalizeVariantOptions(row.options),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

interface RawSupabaseProduct {
  id: string;
  sku: string;
  name: string;
  description?: string | null;
  price: number;
  stock?: number | null;
  is_available: boolean;
  category_id: string;
  images: string[];
  created_at?: string;
  categories?:
    | { name: string; prefix: string }
    | { name: string; prefix: string }[]
    | null;
  product_variant_groups?:
    | {
        sort_order?: number;
        variant_group_id: string;
        variant_groups?: RawSupabaseVariantGroup | RawSupabaseVariantGroup[] | null;
      }[]
    | null;
}

function mapSupabaseProduct(row: RawSupabaseProduct): Product {
  const cat = Array.isArray(row.categories)
    ? row.categories[0]
    : row.categories;

  const pvgList = Array.isArray(row.product_variant_groups)
    ? [...row.product_variant_groups].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      )
    : [];

  const resolvedGroups: VariantGroup[] = [];
  for (const link of pvgList) {
    const rawVg = Array.isArray(link.variant_groups)
      ? link.variant_groups[0]
      : link.variant_groups;
    if (rawVg) {
      resolvedGroups.push(mapSupabaseVariantGroup(rawVg));
    }
  }

  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description || "",
    price: row.price,
    stock: Number.isFinite(Number(row.stock)) ? Math.max(0, Number(row.stock)) : 0,
    is_available: Boolean(row.is_available),
    category_id: row.category_id,
    category_name: cat?.name || "Menu",
    category_prefix: cat?.prefix || "",
    images: Array.isArray(row.images) ? row.images : [],
    variant_group_ids: resolvedGroups.map((g) => g.id),
    variant_groups: resolvedGroups,
    created_at: row.created_at,
  };
}

const PRODUCT_SELECT_QUERY =
  "*, categories(name, prefix), product_variant_groups(sort_order, variant_group_id, variant_groups(*))";

// ============================================================================
// Categories
// ============================================================================

export async function fetchCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured()) {
    return readDemoCategories();
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return readDemoCategories();

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data || []) as Category[];
}

export async function createCategory(
  name: string,
  prefix: string
): Promise<Category> {
  const cleanName = name.trim();
  const cleanPrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (!cleanName) throw new Error("Nama kategori wajib diisi.");
  if (cleanPrefix.length < 2 || cleanPrefix.length > 4) {
    throw new Error("Prefix SKU harus 2–4 huruf/angka kapital.");
  }

  const existing = await fetchCategories();
  if (
    existing.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())
  ) {
    throw new Error(`Kategori "${cleanName}" sudah ada.`);
  }
  if (existing.some((c) => c.prefix.toUpperCase() === cleanPrefix)) {
    throw new Error(`Prefix "${cleanPrefix}" sudah dipakai kategori lain.`);
  }

  const nextSortOrder =
    existing.reduce((max, c) => Math.max(max, c.sort_order ?? 0), 0) + 1;

  if (!isSupabaseConfigured()) {
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      name: cleanName,
      prefix: cleanPrefix,
      sort_order: nextSortOrder,
      created_at: new Date().toISOString(),
    };
    writeDemoCategories([...existing, newCat]);
    return newCat;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { data, error } = await supabase
    .from("categories")
    .insert({ name: cleanName, prefix: cleanPrefix, sort_order: nextSortOrder })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Category;
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const products = await fetchProducts();
  const count = products.filter((p) => p.category_id === categoryId).length;
  if (count > 0) {
    throw new Error(
      `Kategori ini masih memiliki ${count} menu aktif. Hapus atau pindahkan menu terlebih dahulu.`
    );
  }

  if (!isSupabaseConfigured()) {
    const existing = readDemoCategories();
    writeDemoCategories(existing.filter((c) => c.id !== categoryId));
    return;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId);

  if (error) throw new Error(error.message);
}

// ============================================================================
// Reusable Variant Groups (Templates)
// ============================================================================

export async function fetchVariantGroups(): Promise<VariantGroup[]> {
  if (!isSupabaseConfigured()) {
    return readDemoVariantGroups();
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return readDemoVariantGroups();

  const { data, error } = await supabase
    .from("variant_groups")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data || []) as RawSupabaseVariantGroup[]).map(
    mapSupabaseVariantGroup
  );
}

export interface VariantGroupInput {
  name: string;
  selection_type: VariantSelectionType;
  is_required: boolean;
  max_select?: number | null;
  options: VariantOption[];
}

function validateVariantGroupInput(input: VariantGroupInput): VariantGroupInput {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error("Nama grup varian wajib diisi (contoh: Level Pedas).");
  }

  const cleanOptions = normalizeVariantOptions(input.options);
  if (cleanOptions.length === 0) {
    throw new Error("Tambahkan minimal 1 opsi pilihan varian.");
  }

  return {
    name: cleanName,
    selection_type:
      input.selection_type === "multiple" ? "multiple" : "single",
    is_required: Boolean(input.is_required),
    max_select:
      input.selection_type === "single"
        ? 1
        : input.max_select && input.max_select > 0
          ? Math.round(input.max_select)
          : null,
    options: cleanOptions,
  };
}

export async function createVariantGroup(
  input: VariantGroupInput
): Promise<VariantGroup> {
  const clean = validateVariantGroupInput(input);

  if (!isSupabaseConfigured()) {
    const existing = readDemoVariantGroups();
    const created: VariantGroup = {
      id: `vg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...clean,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    writeDemoVariantGroups([...existing, created]);
    return created;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { data, error } = await supabase
    .from("variant_groups")
    .insert({
      name: clean.name,
      selection_type: clean.selection_type,
      is_required: clean.is_required,
      max_select: clean.max_select,
      options: clean.options,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapSupabaseVariantGroup(data as RawSupabaseVariantGroup);
}

export async function updateVariantGroup(
  id: string,
  input: VariantGroupInput
): Promise<VariantGroup> {
  const clean = validateVariantGroupInput(input);

  if (!isSupabaseConfigured()) {
    const existing = readDemoVariantGroups();
    let updated: VariantGroup | null = null;
    const nextList = existing.map((vg) => {
      if (vg.id !== id) return vg;
      updated = {
        ...vg,
        ...clean,
        updated_at: new Date().toISOString(),
      };
      return updated;
    });
    if (!updated) throw new Error("Template varian tidak ditemukan.");
    writeDemoVariantGroups(nextList);
    return updated;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { data, error } = await supabase
    .from("variant_groups")
    .update({
      name: clean.name,
      selection_type: clean.selection_type,
      is_required: clean.is_required,
      max_select: clean.max_select,
      options: clean.options,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapSupabaseVariantGroup(data as RawSupabaseVariantGroup);
}

export async function deleteVariantGroup(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const existing = readDemoVariantGroups();
    writeDemoVariantGroups(existing.filter((vg) => vg.id !== id));

    const products = readDemoProductsRaw();
    writeDemoProductsRaw(
      products.map((p) => ({
        ...p,
        variant_group_ids: (p.variant_group_ids || []).filter(
          (vgId) => vgId !== id
        ),
      }))
    );
    return;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { error } = await supabase.from("variant_groups").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// Products
// ============================================================================

export async function fetchProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured()) {
    const cats = readDemoCategories();
    const vgs = readDemoVariantGroups();
    const hydrated = hydrateDemoProducts(readDemoProductsRaw(), cats, vgs);
    return hydrated.sort((a, b) =>
      (b.created_at || "").localeCompare(a.created_at || "")
    );
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return SEED_PRODUCTS;

  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT_QUERY)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data || []) as RawSupabaseProduct[]).map(mapSupabaseProduct);
}

export async function fetchProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    const all = await fetchProducts();
    return all.find((p) => p.id === id) || null;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT_QUERY)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapSupabaseProduct(data as RawSupabaseProduct);
}

export function computeNextSkuPreview(
  prefix: string,
  products: Product[]
): string {
  const cleanPrefix = prefix.trim().toUpperCase();
  if (!cleanPrefix) return "---";

  let maxNum = 0;
  for (const prod of products) {
    if (prod.sku.startsWith(`${cleanPrefix}-`)) {
      const part = prod.sku.split("-")[1];
      const parsed = Number.parseInt(part || "0", 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${cleanPrefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

export async function compressAndUploadProductImages(
  files: File[]
): Promise<string[]> {
  const compressionOptions = {
    maxSizeMB: 0.145,
    maxWidthOrHeight: 900,
    initialQuality: 0.78,
    useWebWorker: true,
    fileType: "image/webp" as const,
  };

  const uploadedUrls: string[] = [];

  for (const file of files) {
    let compressed: File | Blob = file;
    try {
      compressed = await imageCompression(file, compressionOptions);
    } catch {
      compressed = file;
    }

    if (!isSupabaseConfigured()) {
      const dataUrl = await fileToDataUrl(compressed);
      uploadedUrls.push(dataUrl);
      continue;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) throw new Error("Supabase client tidak tersedia.");

    const ext = compressed.type === "image/webp" ? "webp" : "jpg";
    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const filePath = `products/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, compressed, {
        contentType: compressed.type || "image/webp",
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Gagal upload foto: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);

    uploadedUrls.push(publicUrlData.publicUrl);
  }

  return uploadedUrls;
}

function extractStoragePathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

export async function cleanupStorageImages(urls: string[]): Promise<void> {
  if (!isSupabaseConfigured() || urls.length === 0) return;

  const paths = urls
    .map(extractStoragePathFromUrl)
    .filter((p): p is string => Boolean(p));

  if (paths.length === 0) return;

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;

  await supabase.storage.from(STORAGE_BUCKET).remove(paths);
}

export interface ProductWriteInput {
  name: string;
  description: string;
  price: number;
  stock: number;
  is_available: boolean;
  category_id: string;
  images: string[];
  variant_group_ids: string[];
}

export async function createProduct(input: ProductWriteInput): Promise<Product> {
  const categories = await fetchCategories();
  const category = categories.find((c) => c.id === input.category_id);
  if (!category) throw new Error("Kategori tidak valid.");

  const cleanStock = Math.max(0, Math.round(input.stock));
  const effectiveAvailable = Boolean(input.is_available) && cleanStock > 0;
  const uniqueVariantIds = Array.from(new Set(input.variant_group_ids));

  if (!isSupabaseConfigured()) {
    const existing = readDemoProductsRaw();
    const sku = computeNextSkuPreview(category.prefix, existing);
    const created: Product = {
      id: `prod-${Date.now()}`,
      sku,
      name: input.name.trim(),
      description: input.description.trim(),
      price: Math.round(input.price),
      stock: cleanStock,
      is_available: effectiveAvailable,
      category_id: input.category_id,
      category_name: category.name,
      category_prefix: category.prefix,
      images: input.images,
      variant_group_ids: uniqueVariantIds,
      variant_groups: [],
      created_at: new Date().toISOString(),
    };
    writeDemoProductsRaw([created, ...existing]);
    const hydrated = await fetchProductById(created.id);
    return hydrated || created;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { data: inserted, error } = await supabase
    .from("products")
    .insert({
      sku: "",
      name: input.name.trim(),
      description: input.description.trim(),
      price: Math.round(input.price),
      stock: cleanStock,
      is_available: effectiveAvailable,
      category_id: input.category_id,
      images: input.images,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || "Gagal membuat produk.");
  }

  if (uniqueVariantIds.length > 0) {
    const { error: linkError } = await supabase
      .from("product_variant_groups")
      .insert(
        uniqueVariantIds.map((vgId, idx) => ({
          product_id: inserted.id,
          variant_group_id: vgId,
          sort_order: idx,
        }))
      );
    if (linkError) throw new Error(linkError.message);
  }

  const fresh = await fetchProductById(inserted.id);
  if (!fresh) throw new Error("Gagal memuat produk baru.");
  return fresh;
}

export async function updateProduct(
  id: string,
  input: ProductWriteInput,
  removedImageUrls: string[] = []
): Promise<Product> {
  const categories = await fetchCategories();
  const category = categories.find((c) => c.id === input.category_id);
  if (!category) throw new Error("Kategori tidak valid.");

  const cleanStock = Math.max(0, Math.round(input.stock));
  const effectiveAvailable = Boolean(input.is_available) && cleanStock > 0;
  const uniqueVariantIds = Array.from(new Set(input.variant_group_ids));

  if (!isSupabaseConfigured()) {
    const existing = readDemoProductsRaw();
    let found = false;
    const nextList = existing.map((p) => {
      if (p.id !== id) return p;
      found = true;
      return {
        ...p,
        name: input.name.trim(),
        description: input.description.trim(),
        price: Math.round(input.price),
        stock: cleanStock,
        is_available: effectiveAvailable,
        category_id: input.category_id,
        category_name: category.name,
        category_prefix: category.prefix,
        images: input.images,
        variant_group_ids: uniqueVariantIds,
      };
    });
    if (!found) throw new Error("Menu tidak ditemukan.");
    writeDemoProductsRaw(nextList);
    const hydrated = await fetchProductById(id);
    if (!hydrated) throw new Error("Menu tidak ditemukan.");
    return hydrated;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { error } = await supabase
    .from("products")
    .update({
      name: input.name.trim(),
      description: input.description.trim(),
      price: Math.round(input.price),
      stock: cleanStock,
      is_available: effectiveAvailable,
      category_id: input.category_id,
      images: input.images,
    })
    .eq("id", id);

  if (error) throw new Error(error.message);

  // Sync relasi template varian
  const { error: delLinkErr } = await supabase
    .from("product_variant_groups")
    .delete()
    .eq("product_id", id);
  if (delLinkErr) throw new Error(delLinkErr.message);

  if (uniqueVariantIds.length > 0) {
    const { error: insLinkErr } = await supabase
      .from("product_variant_groups")
      .insert(
        uniqueVariantIds.map((vgId, idx) => ({
          product_id: id,
          variant_group_id: vgId,
          sort_order: idx,
        }))
      );
    if (insLinkErr) throw new Error(insLinkErr.message);
  }

  if (removedImageUrls.length > 0) {
    await cleanupStorageImages(removedImageUrls);
  }

  const fresh = await fetchProductById(id);
  if (!fresh) throw new Error("Gagal memuat menu terbaru.");
  return fresh;
}

export async function toggleProductAvailability(
  id: string,
  is_available: boolean,
  nextStock?: number
): Promise<void> {
  const payload: { is_available: boolean; stock?: number } = { is_available };
  if (typeof nextStock === "number") {
    payload.stock = Math.max(0, Math.round(nextStock));
  }

  if (!isSupabaseConfigured()) {
    const existing = readDemoProductsRaw();
    writeDemoProductsRaw(
      existing.map((p) => (p.id === id ? { ...p, ...payload } : p))
    );
    return;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { error } = await supabase
    .from("products")
    .update(payload)
    .eq("id", id);

  if (error) throw new Error(error.message);
}

export async function deleteProduct(product: Product): Promise<void> {
  if (!isSupabaseConfigured()) {
    const existing = readDemoProductsRaw();
    writeDemoProductsRaw(existing.filter((p) => p.id !== product.id));
    return;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", product.id);

  if (error) throw new Error(error.message);

  if (product.images.length > 0) {
    await cleanupStorageImages(product.images);
  }
}

// ============================================================================
// Store Settings (WhatsApp Owner)
// ============================================================================

function readDemoStoreSettings(): StoreSettings {
  if (typeof window === "undefined") return DEFAULT_STORE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(DEMO_SETTINGS_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    const parsed = JSON.parse(raw) as StoreSettings;
    if (parsed?.owner_wa_phone && parsed?.owner_wa_display) {
      return parsed;
    }
    return DEFAULT_STORE_SETTINGS;
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  if (!isSupabaseConfigured()) {
    return readDemoStoreSettings();
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return readDemoStoreSettings();

  const { data, error } = await supabase
    .from("store_settings")
    .select("owner_wa_phone, owner_wa_display")
    .eq("id", "default")
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_STORE_SETTINGS;
  }

  return {
    owner_wa_phone: data.owner_wa_phone,
    owner_wa_display: data.owner_wa_display,
  };
}

export async function updateStoreSettings(
  rawPhone: string
): Promise<StoreSettings> {
  const normalized = normalizeWhatsAppInput(rawPhone);

  if (!isSupabaseConfigured()) {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        DEMO_SETTINGS_KEY,
        JSON.stringify(normalized)
      );
    }
    return normalized;
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase client tidak tersedia.");

  const { data, error } = await supabase
    .from("store_settings")
    .upsert(
      {
        id: "default",
        owner_wa_phone: normalized.owner_wa_phone,
        owner_wa_display: normalized.owner_wa_display,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("owner_wa_phone, owner_wa_display")
    .single();

  if (error) throw new Error(error.message);
  return {
    owner_wa_phone: data.owner_wa_phone,
    owner_wa_display: data.owner_wa_display,
  };
}
