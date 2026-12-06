"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FolderKanban,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { BrandLogo } from "@/components/BrandLogo";
import { AdminAuthGuard } from "@/components/admin/AdminAuthGuard";
import { CategoryManagerSheet } from "@/components/admin/CategoryManagerSheet";
import { VariantManagerSheet } from "@/components/admin/VariantManagerSheet";
import { WhatsAppSettingsSheet } from "@/components/admin/WhatsAppSettingsSheet";
import {
  deleteProduct,
  fetchCategories,
  fetchProducts,
  fetchStoreSettings,
  fetchVariantGroups,
  toggleProductAvailability,
} from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEMO_ADMIN_COOKIE, isSupabaseConfigured } from "@/lib/supabase/config";
import { DEFAULT_STORE_SETTINGS } from "@/lib/whatsapp";
import {
  isProductOrderable,
  type Category,
  type Product,
  type StoreSettings,
  type VariantGroup,
} from "@/types";

export default function AdminDashboardPage() {
  return (
    <AdminAuthGuard>
      <AdminDashboardContent />
    </AdminAuthGuard>
  );
}

function AdminDashboardContent() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [variantGroups, setVariantGroups] = useState<VariantGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [isVariantSheetOpen, setIsVariantSheetOpen] = useState(false);
  const [isWaSheetOpen, setIsWaSheetOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cats, prods, vgs, settings] = await Promise.all([
        fetchCategories(),
        fetchProducts(),
        fetchVariantGroups(),
        fetchStoreSettings(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setVariantGroups(vgs);
      setStoreSettings(settings);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memuat data katalog."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [cats, prods, vgs, settings] = await Promise.all([
          fetchCategories(),
          fetchProducts(),
          fetchVariantGroups(),
          fetchStoreSettings(),
        ]);
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
        setVariantGroups(vgs);
        setStoreSettings(settings);
        setErrorMsg(null);
      } catch (err) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Gagal memuat data katalog."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategoryId === "all" || p.category_id === selectedCategoryId;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategoryId, searchQuery]);

  const handleToggleAvailability = async (product: Product) => {
    const currentlyOrderable = isProductOrderable(product);
    const nextAvailable = !currentlyOrderable;
    // Jika admin menghidupkan menu yang stoknya 0, otomatis isi stok default 10 agar langsung Ready
    const nextStock =
      nextAvailable && product.stock <= 0 ? 10 : product.stock;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? { ...p, is_available: nextAvailable, stock: nextStock }
          : p
      )
    );
    try {
      await toggleProductAvailability(product.id, nextAvailable, nextStock);
    } catch (err) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? product : p))
      );
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memperbarui status stok."
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDeleteProduct || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteProduct(confirmDeleteProduct);
      setProducts((prev) =>
        prev.filter((p) => p.id !== confirmDeleteProduct.id)
      );
      setConfirmDeleteProduct(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus menu."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    if (!isSupabaseConfigured()) {
      document.cookie = `${DEMO_ADMIN_COOKIE}=; path=/; max-age=0`;
      router.push("/admin/login");
      router.refresh();
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <MobileShell className="bg-[#f4f7f5]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-[#dde5e0] flex flex-col">
        {/* Branded Green Bar */}
        <div className="bg-[#004e2f] px-[14px] py-[11px] flex items-center justify-between gap-[8px]">
          <div className="flex items-center gap-[8px] min-w-0">
            <BrandLogo variant="on-dark" height={32} />
            <span className="bg-[#fbab17] text-[#1a2420] text-[10px] font-extrabold px-[7px] py-[2px] rounded-full shrink-0">
              ADMIN
            </span>
          </div>

          <div className="flex items-center gap-[6px] shrink-0">
            <Link
              href="/"
              title="Lihat Katalog Pengunjung"
              className="w-[32px] h-[32px] rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
            >
              <ExternalLink className="w-[15px] h-[15px]" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Logout"
              className="w-[32px] h-[32px] rounded-full bg-white/15 hover:bg-[#dc2626] text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <LogOut className="w-[15px] h-[15px]" />
            </button>
          </div>
        </div>

        {/* Management Action Bar & Search */}
        <div className="px-[14px] pt-[10px] pb-[12px] flex flex-col gap-[10px]">
          {/* Quick Manage Buttons: Kategori, Varian, WA Owner */}
          <div className="grid grid-cols-2 gap-[8px]">
            <button
              type="button"
              onClick={() => setIsCategorySheetOpen(true)}
              className="h-[36px] px-[12px] rounded-[12px] bg-[#e6f4ed] hover:bg-[#d3ecdf] text-[#004e2f] font-bold text-[12px] flex items-center justify-center gap-[6px] cursor-pointer transition-colors"
            >
              <FolderKanban className="w-[15px] h-[15px]" />
              <span>Kategori ({categories.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setIsVariantSheetOpen(true)}
              className="h-[36px] px-[12px] rounded-[12px] bg-[#fef6e0] hover:bg-[#fdebb5] text-[#8c5a00] font-bold text-[12px] flex items-center justify-center gap-[6px] cursor-pointer transition-colors"
            >
              <SlidersHorizontal className="w-[15px] h-[15px]" />
              <span>Varian ({variantGroups.length})</span>
            </button>
          </div>

          {/* Info Banner Nomor WA Owner */}
          <button
            type="button"
            onClick={() => setIsWaSheetOpen(true)}
            className="w-full bg-[#f5f8f6] hover:bg-[#e6f4ed] border border-[#d6e4dc] rounded-[12px] px-[12px] py-[7px] flex items-center justify-between gap-[8px] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-[6px] min-w-0">
              <MessageCircle className="w-[14px] h-[14px] text-[#004e2f] shrink-0" />
              <span className="text-[11px] text-[#1a2420] truncate">
                WA Owner:{" "}
                <strong className="font-bold text-[#004e2f]">
                  {storeSettings.owner_wa_display}
                </strong>
              </span>
            </div>
            <span className="text-[11px] font-bold text-[#004e2f] shrink-0">
              Ubah
            </span>
          </button>

          {/* Search Input */}
          <div className="relative flex items-center">
            <Search className="w-[15px] h-[15px] text-[#6b7b73] absolute left-[12px] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama menu atau kode SKU (misal: MG-001)..."
              className="w-full bg-[#f4f7f5] border border-transparent focus:border-[#004e2f] focus:bg-white focus:outline-none pl-[35px] pr-[12px] py-[8px] rounded-[12px] text-[13px] text-[#1a2420] placeholder:text-[#94a39c] transition-colors"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-[6px] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={`px-[12px] py-[5px] rounded-full text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                selectedCategoryId === "all"
                  ? "bg-[#004e2f] text-white font-bold"
                  : "bg-[#f3f6f4] text-[#1a2420] font-medium"
              }`}
            >
              Semua ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-[12px] py-[5px] rounded-full text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  selectedCategoryId === cat.id
                    ? "bg-[#004e2f] text-white font-bold"
                    : "bg-[#f3f6f4] text-[#1a2420] font-medium"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Product Card List */}
      <main className="flex-1 px-[14px] pt-[12px] pb-[92px] flex flex-col gap-[10px]">
        {errorMsg && (
          <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[14px] px-[12px] py-[10px] text-[12px]">
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-[16px] p-[12px] h-[94px] animate-pulse border border-[#e5ece8]"
            />
          ))
        ) : filteredProducts.length === 0 ? (
          <div className="py-[56px] text-center flex flex-col items-center gap-[8px]">
            <p className="font-semibold text-[14px] text-[#1a2420]">
              Tidak ada menu ditemukan
            </p>
            <p className="text-[12px] text-[#6b7b73]">
              Tambahkan menu baru atau ubah kata kunci pencarianmu.
            </p>
          </div>
        ) : (
          filteredProducts.map((product) => {
            const thumb =
              product.images[0] || "/assets/products/martabak-goreng.jpg";
            const orderable = isProductOrderable(product);

            return (
              <div
                key={product.id}
                className="bg-white border border-[#e5ece8] rounded-[16px] p-[12px] flex items-center gap-[12px] shadow-[0px_1px_4px_rgba(0,78,47,0.04)]"
              >
                <Link
                  href={`/admin/product/edit?id=${product.id}`}
                  className="w-[62px] h-[62px] rounded-[12px] overflow-hidden bg-[#f4f7f5] shrink-0 relative border border-[#e5ece8]"
                >
                  <img
                    src={thumb}
                    alt={product.name}
                    className={`w-full h-full object-cover ${
                      !orderable ? "opacity-55 grayscale" : ""
                    }`}
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
                  <div className="flex items-center gap-[5px] flex-wrap">
                    <span className="bg-[#e6f4ed] text-[#004e2f] font-bold text-[10px] px-[7px] py-[1.5px] rounded-full">
                      {product.sku}
                    </span>
                    <span className="text-[10.5px] text-[#6b7b73] truncate">
                      {product.category_name}
                    </span>
                  </div>
                  <Link
                    href={`/admin/product/edit?id=${product.id}`}
                    className="font-bold text-[13px] leading-[17px] text-[#1a2420] line-clamp-2 hover:text-[#004e2f] transition-colors"
                  >
                    {product.name}
                  </Link>
                  <div className="flex items-center gap-[6px] flex-wrap">
                    <span className="font-extrabold text-[13px] text-[#004e2f]">
                      {formatRupiah(product.price)}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#6b7b73]">
                      • Stok: {product.stock}
                    </span>
                    {product.variant_groups.length > 0 && (
                      <span className="text-[10px] font-semibold bg-[#fef6e0] text-[#8c5a00] px-[6px] py-[1px] rounded-full">
                        {product.variant_groups.length} varian
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Controls: Quick Toggle Ready/Habis + Edit & Delete */}
                <div className="flex flex-col items-end gap-[8px] shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={orderable}
                    onClick={() => handleToggleAvailability(product)}
                    className="flex items-center gap-[5px] cursor-pointer"
                  >
                    <span
                      className={`text-[10px] font-bold ${
                        orderable ? "text-[#0d9458]" : "text-[#dc2626]"
                      }`}
                    >
                      {orderable ? "Ready" : "Habis"}
                    </span>
                    <span
                      className={`w-[36px] h-[20px] rounded-full p-[2px] transition-colors flex items-center ${
                        orderable ? "bg-[#004e2f]" : "bg-[#cbd5d0]"
                      }`}
                    >
                      <span
                        className={`w-[16px] h-[16px] rounded-full bg-white shadow-sm transition-transform ${
                          orderable ? "translate-x-[16px]" : "translate-x-0"
                        }`}
                      />
                    </span>
                  </button>

                  <div className="flex items-center gap-[4px]">
                    <Link
                      href={`/admin/product/edit?id=${product.id}`}
                      aria-label={`Edit ${product.name}`}
                      className="w-[30px] h-[30px] rounded-[10px] bg-[#f4f7f5] hover:bg-[#e6f4ed] text-[#1a2420] hover:text-[#004e2f] flex items-center justify-center transition-colors"
                    >
                      <Pencil className="w-[14px] h-[14px]" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProduct(product)}
                      aria-label={`Hapus ${product.name}`}
                      className="w-[30px] h-[30px] rounded-[10px] bg-[#f4f7f5] hover:bg-[#fef2f2] text-[#6b7b73] hover:text-[#dc2626] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-[14px] h-[14px]" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </main>

      {/* Floating Action Button (+ Tambah Menu) */}
      <div className="sticky bottom-[18px] z-20 px-[16px] flex justify-end pointer-events-none">
        <Link
          href="/admin/product/new"
          className="pointer-events-auto bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[13px] h-[48px] px-[18px] rounded-full shadow-[0px_8px_24px_rgba(0,78,47,0.35)] border border-[#fbab17]/50 flex items-center gap-[6px] transition-colors"
        >
          <Plus className="w-[18px] h-[18px] text-[#fbab17]" />
          <span>Tambah Menu</span>
        </Link>
      </div>

      {/* Bottom Sheet Kelola Kategori */}
      <CategoryManagerSheet
        isOpen={isCategorySheetOpen}
        categories={categories}
        products={products}
        onClose={() => setIsCategorySheetOpen(false)}
        onUpdated={loadData}
      />

      {/* Bottom Sheet Kelola Template Varian Reusable */}
      <VariantManagerSheet
        isOpen={isVariantSheetOpen}
        variantGroups={variantGroups}
        products={products}
        onClose={() => setIsVariantSheetOpen(false)}
        onUpdated={loadData}
      />

      {/* Bottom Sheet Pengaturan Nomor WA Owner */}
      <WhatsAppSettingsSheet
        isOpen={isWaSheetOpen}
        currentSettings={storeSettings}
        onClose={() => setIsWaSheetOpen(false)}
        onSaved={(nextSettings) => setStoreSettings(nextSettings)}
      />

      {/* Bottom Sheet Konfirmasi Hapus Menu */}
      {confirmDeleteProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1f16]/60">
          <div className="w-full max-w-[480px] bg-white rounded-t-[24px] px-[18px] pt-[12px] pb-[24px] flex flex-col gap-[14px]">
            <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto" />
            <div>
              <h3 className="font-bold text-[17px] text-[#1a2420]">
                Hapus Menu Ini?
              </h3>
              <p className="text-[13px] text-[#6b7b73] mt-[4px]">
                Menu{" "}
                <strong className="text-[#1a2420]">
                  [{confirmDeleteProduct.sku}] {confirmDeleteProduct.name}
                </strong>{" "}
                dan foto terkait akan dihapus permanen.
              </p>
            </div>
            <div className="flex gap-[10px]">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="flex-1 h-[44px] bg-[#f4f7f5] text-[#1a2420] font-bold text-[13px] rounded-[14px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="flex-1 h-[44px] bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-70 text-white font-bold text-[13px] rounded-[14px] cursor-pointer"
              >
                {isDeleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
