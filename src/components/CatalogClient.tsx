"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MobileShell } from "./MobileShell";
import { BrandLogo } from "./BrandLogo";
import { VariantPickerSheet } from "./VariantPickerSheet";
import { fetchCategories, fetchProducts } from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import { useVisitorStore } from "@/store/useVisitorStore";
import { isProductOrderable, type Category, type Product } from "@/types";

interface CategorySection {
  category: Category;
  items: Product[];
}

export function CatalogClient() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [variantSheetProduct, setVariantSheetProduct] =
    useState<Product | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const sidebarBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const scrollLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cart = useVisitorStore((s) => s.cart);
  const savedOrders = useVisitorStore((s) => s.savedOrders);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);
  const addToCart = useVisitorStore((s) => s.addToCart);
  const updateQty = useVisitorStore((s) => s.updateQty);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2000);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        setIsLoading(true);
        const [cats, prods] = await Promise.all([
          fetchCategories(),
          fetchProducts(),
        ]);
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
        setErrorMsg(null);
      } catch (err) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Gagal memuat katalog menu."
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
      if (scrollLockTimerRef.current) clearTimeout(scrollLockTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Kelompokkan produk per kategori (tetap rapi saat pencarian)
  const sections: CategorySection[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category_name.toLowerCase().includes(q)
        )
      : products;

    const grouped: CategorySection[] = [];
    for (const cat of categories) {
      const catItems = filtered.filter((p) => p.category_id === cat.id);
      if (catItems.length > 0) {
        grouped.push({ category: cat, items: catItems });
      }
    }

    // Fallback jika ada produk yang kategorinya tidak ada di list
    const knownCatIds = new Set(categories.map((c) => c.id));
    const orphanItems = filtered.filter((p) => !knownCatIds.has(p.category_id));
    if (orphanItems.length > 0) {
      grouped.push({
        category: { id: "cat-other", name: "Menu Lainnya", prefix: "MN" },
        items: orphanItems,
      });
    }

    return grouped;
  }, [categories, products, searchQuery]);

  const effectiveActiveCategoryId = useMemo(() => {
    if (sections.length === 0) return "";
    if (sections.some((s) => s.category.id === activeCategoryId)) {
      return activeCategoryId;
    }
    return sections[0].category.id;
  }, [sections, activeCategoryId]);

  // Pastikan tombol kategori aktif di sidebar selalu terlihat
  useEffect(() => {
    if (!effectiveActiveCategoryId) return;
    const btn = sidebarBtnRefs.current[effectiveActiveCategoryId];
    if (btn) {
      btn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [effectiveActiveCategoryId]);

  // Scrollspy handler pada daftar menu sebelah kanan
  const handleListScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    const container = listScrollRef.current;
    if (!container || sections.length === 0) return;

    const { scrollTop, clientHeight, scrollHeight } = container;

    // Jika sudah mentok bawah, aktifkan kategori terakhir
    if (scrollTop + clientHeight >= scrollHeight - 16) {
      const lastId = sections[sections.length - 1].category.id;
      if (lastId !== activeCategoryId) setActiveCategoryId(lastId);
      return;
    }

    let currentId = sections[0].category.id;
    for (const sec of sections) {
      const el = sectionRefs.current[sec.category.id];
      if (!el) continue;
      if (el.offsetTop <= scrollTop + 28) {
        currentId = sec.category.id;
      } else {
        break;
      }
    }

    if (currentId !== activeCategoryId) {
      setActiveCategoryId(currentId);
    }
  }, [sections, activeCategoryId]);

  const handleSelectSidebarCategory = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    const container = listScrollRef.current;
    const targetEl = sectionRefs.current[categoryId];
    if (!container || !targetEl) return;

    isProgrammaticScrollRef.current = true;
    if (scrollLockTimerRef.current) clearTimeout(scrollLockTimerRef.current);

    container.scrollTo({
      top: targetEl.offsetTop,
      behavior: "smooth",
    });

    scrollLockTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 500);
  };

  // Hitung total qty per productId di keranjang (gabungan semua varian)
  const productCartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!hasHydrated) return map;
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) || 0) + item.qty);
    }
    return map;
  }, [cart, hasHydrated]);

  const totalQty = useMemo(() => {
    if (!hasHydrated) return 0;
    return cart.reduce((acc, item) => acc + item.qty, 0);
  }, [cart, hasHydrated]);

  const totalAmount = useMemo(() => {
    if (!hasHydrated) return 0;
    return cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0);
  }, [cart, hasHydrated]);

  const orderCount = hasHydrated ? savedOrders.length : 0;

  const handleQuickAdd = (product: Product) => {
    if (!isProductOrderable(product)) return;

    if (product.variant_groups && product.variant_groups.length > 0) {
      setVariantSheetProduct(product);
      return;
    }

    const res = addToCart(product, [], 1);
    if (!res.added) {
      showToast(res.reason || "Stok tidak mencukupi.");
      return;
    }
    showToast(`${product.name} masuk keranjang`);
  };

  return (
    <MobileShell fixedHeight>
      {/* Top Branded Green Header */}
      <header className="shrink-0 z-20 bg-[#004e2f] px-[14px] pt-[12px] pb-[12px] flex flex-col gap-[10px] shadow-[0px_2px_10px_rgba(0,78,47,0.18)]">
        <div className="flex items-center justify-between gap-[8px]">
          <BrandLogo variant="on-dark" height={38} />
          <Link
            href="/orders"
            prefetch={false}
            className="bg-[#fbab17] hover:bg-[#e59609] transition-colors flex items-center gap-[5px] pl-[11px] pr-[10px] py-[6px] rounded-full shrink-0 shadow-xs"
          >
            <Receipt className="w-[14px] h-[14px] text-[#1a2420] shrink-0" />
            <span className="font-bold text-[12px] leading-[16px] text-[#1a2420] whitespace-nowrap">
              Pesanan ({orderCount})
            </span>
          </Link>
        </div>

        {/* Search Input */}
        <div className="relative flex items-center">
          <Search className="w-[15px] h-[15px] text-[#6b7b73] absolute left-[12px] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu martabak, isian, atau kode..."
            className="w-full bg-white border border-transparent focus:border-[#fbab17] focus:outline-none pl-[34px] pr-[34px] py-[8px] rounded-full text-[13px] text-[#1a2420] placeholder:text-[#94a39c] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Hapus pencarian"
              className="absolute right-[10px] w-[20px] h-[20px] rounded-full bg-[#eef2ef] flex items-center justify-center text-[#6b7b73] cursor-pointer"
            >
              <X className="w-[12px] h-[12px]" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split-Pane Scrollspy Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden bg-white relative">
        {isLoading ? (
          <div className="flex-1 flex overflow-hidden animate-pulse">
            <div className="w-[96px] shrink-0 bg-[#f4f7f5] border-r border-[#e5ece8] p-[10px] flex flex-col gap-[12px]">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-[34px] rounded-[10px] bg-[#e5ece8]" />
              ))}
            </div>
            <div className="flex-1 p-[12px] flex flex-col gap-[14px]">
              <div className="h-[18px] w-[140px] rounded bg-[#e5ece8]" />
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-[10px]">
                  <div className="w-[84px] h-[84px] rounded-[14px] bg-[#eef2ef] shrink-0" />
                  <div className="flex-1 flex flex-col gap-[6px]">
                    <div className="h-[15px] w-5/6 rounded bg-[#eef2ef]" />
                    <div className="h-[12px] w-full rounded bg-[#eef2ef]" />
                    <div className="h-[16px] w-1/3 rounded bg-[#eef2ef] mt-auto" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : errorMsg ? (
          <div className="flex-1 flex flex-col items-center justify-center p-[24px] text-center gap-[10px]">
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[16px] p-[14px] text-[13px] w-full">
              {errorMsg}
            </div>
          </div>
        ) : sections.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-[24px] text-center gap-[8px]">
            <p className="font-bold text-[15px] text-[#1a2420]">
              Menu tidak ditemukan
            </p>
            <p className="text-[12px] text-[#6b7b73]">
              Coba kata kunci lain untuk menemukan menu martabak favoritmu.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-[6px] bg-[#e6f4ed] text-[#004e2f] font-bold text-[12px] px-[16px] py-[8px] rounded-full cursor-pointer"
              >
                Reset Pencarian
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Left Vertical Category Sidebar (Scrollspy) */}
            <aside
              aria-label="Kategori Menu"
              className="w-[94px] sm:w-[104px] shrink-0 bg-[#f3f6f4] border-r border-[#e5ece8] overflow-y-auto no-scrollbar pb-[24px]"
            >
              {sections.map(({ category, items }) => {
                const isActive = effectiveActiveCategoryId === category.id;
                return (
                  <button
                    key={category.id}
                    ref={(el) => {
                      sidebarBtnRefs.current[category.id] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectSidebarCategory(category.id)}
                    className={`relative w-full text-left px-[10px] py-[13px] border-b border-[#e8efeb] transition-colors cursor-pointer flex flex-col gap-[2px] ${
                      isActive
                        ? "bg-white text-[#004e2f] font-bold"
                        : "bg-transparent text-[#5c6d64] hover:bg-[#eaf0ec] font-medium"
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-[6px] bottom-[6px] w-[4px] rounded-r-full bg-[#fbab17]"
                      />
                    )}
                    <span className="text-[11px] leading-[14px] uppercase tracking-[0.01em] line-clamp-2 break-words">
                      {category.name}
                    </span>
                    <span
                      className={`text-[10px] leading-[13px] ${
                        isActive ? "text-[#004e2f]/75 font-semibold" : "text-[#94a39c]"
                      }`}
                    >
                      {items.length} menu
                    </span>
                  </button>
                );
              })}
            </aside>

            {/* Right Scrollable Menu List Grouped by Category */}
            <main
              ref={listScrollRef}
              onScroll={handleListScroll}
              className="flex-1 min-w-0 overflow-y-auto bg-white relative pb-[28px]"
            >
              {sections.map(({ category, items }, sectionIdx) => (
                <section
                  key={category.id}
                  ref={(el) => {
                    sectionRefs.current[category.id] = el;
                  }}
                  aria-label={category.name}
                  className={
                    sectionIdx > 0 ? "border-t-[6px] border-[#f2f6f4]" : ""
                  }
                >
                  {/* Sticky Category Title & Divider */}
                  <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-[#e5ece8] px-[12px] py-[9px] flex items-center justify-between gap-[8px]">
                    <div className="flex items-center gap-[7px] min-w-0">
                      <span className="w-[4px] h-[14px] rounded-full bg-[#004e2f] shrink-0" />
                      <h2 className="font-extrabold text-[12px] leading-[16px] text-[#004e2f] uppercase tracking-wide truncate">
                        {category.name} ({items.length})
                      </h2>
                    </div>
                  </div>

                  {/* Category Menu Cards */}
                  <div className="divide-y divide-[#eef3f0]">
                    {items.map((product) => {
                      const orderable = isProductOrderable(product);
                      const hasVariants = product.variant_groups.length > 0;
                      const qtyInCart = productCartQtyMap.get(product.id) || 0;
                      const coverImg =
                        product.images[0] ||
                        "/assets/products/martabak-goreng.jpg";

                      return (
                        <div
                          key={product.id}
                          className={`px-[12px] py-[12px] flex items-start gap-[10px] transition-colors ${
                            orderable ? "bg-white" : "bg-[#fafbfb]"
                          }`}
                        >
                          {/* Thumbnail 1:1 */}
                          <Link
                            href={`/product?id=${product.id}`}
                            prefetch={false}
                            className="relative w-[82px] h-[82px] rounded-[14px] overflow-hidden bg-[#f4f7f5] border border-[#e5ece8] shrink-0 block"
                          >
                            <img
                              src={coverImg}
                              alt={product.name}
                              loading="lazy"
                              decoding="async"
                              className={`w-full h-full object-cover ${
                                !orderable ? "grayscale opacity-60" : ""
                              }`}
                            />
                            {orderable && qtyInCart > 0 && (
                              <span className="absolute top-[5px] right-[5px] bg-[#004e2f] border border-[#fbab17] text-white font-bold text-[10px] leading-[14px] px-[6px] py-[1px] rounded-full shadow-xs">
                                {qtyInCart}x
                              </span>
                            )}
                            {!orderable && (
                              <div className="absolute inset-0 bg-[#1a2420]/45 flex items-center justify-center">
                                <span className="bg-[#1a2420] text-white font-bold text-[10px] px-[8px] py-[3px] rounded-full">
                                  Habis
                                </span>
                              </div>
                            )}
                          </Link>

                          {/* Info & Quick Add */}
                          <div className="flex-1 min-w-0 flex flex-col min-h-[82px]">
                            <Link
                              href={`/product?id=${product.id}`}
                              prefetch={false}
                              className="group flex flex-col gap-[2px]"
                            >
                              <h3
                                className={`font-bold text-[13.5px] leading-[18px] line-clamp-2 transition-colors ${
                                  orderable
                                    ? "text-[#1a2420] group-hover:text-[#004e2f]"
                                    : "text-[#8b9992]"
                                }`}
                              >
                                {product.name}
                              </h3>

                              {product.description && (
                                <p className="text-[11px] leading-[15px] text-[#6b7b73] line-clamp-2">
                                  {product.description}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-[5px] pt-[3px]">
                                {hasVariants && (
                                  <span className="inline-flex items-center gap-[3px] bg-[#fef6e0] text-[#8c5a00] font-semibold text-[10px] leading-[13px] px-[6px] py-[2px] rounded-full">
                                    <SlidersHorizontal className="w-[9px] h-[9px]" />
                                    {product.variant_groups.length} Varian
                                  </span>
                                )}
                                {orderable && product.stock <= 5 ? (
                                  <span className="bg-[#fef2f2] text-[#dc2626] font-semibold text-[10px] leading-[13px] px-[6px] py-[2px] rounded-full">
                                    Sisa {product.stock}
                                  </span>
                                ) : orderable ? (
                                  <span className="text-[10px] leading-[13px] text-[#94a39c] font-medium">
                                    Stok {product.stock}
                                  </span>
                                ) : (
                                  <span className="text-[10px] leading-[13px] text-[#dc2626] font-semibold">
                                    Stok Habis
                                  </span>
                                )}
                              </div>
                            </Link>

                            {/* Bottom Row: Price + Quick Add / Stepper */}
                            <div className="mt-auto pt-[6px] flex items-center justify-between gap-[6px]">
                              <span
                                className={`font-extrabold text-[14px] leading-[18px] ${
                                  orderable
                                    ? "text-[#004e2f]"
                                    : "text-[#94a39c]"
                                }`}
                              >
                                {formatRupiah(product.price)}
                              </span>

                              {!orderable ? (
                                <span className="text-[10px] font-bold text-[#94a39c] bg-[#eef2ef] px-[8px] py-[4px] rounded-[8px]">
                                  Habis
                                </span>
                              ) : !hasVariants && qtyInCart > 0 ? (
                                <div className="flex items-center gap-[6px] bg-[#e6f4ed] border border-[#cde6d8] rounded-[10px] px-[5px] py-[3px]">
                                  <button
                                    type="button"
                                    onClick={() => updateQty(product.id, -1)}
                                    aria-label={`Kurangi ${product.name}`}
                                    className="w-[22px] h-[22px] rounded-[7px] bg-white text-[#004e2f] flex items-center justify-center cursor-pointer shadow-2xs"
                                  >
                                    <Minus className="w-[12px] h-[12px] stroke-[2.5]" />
                                  </button>
                                  <span className="font-bold text-[12px] text-[#004e2f] min-w-[14px] text-center">
                                    {qtyInCart}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={qtyInCart >= product.stock}
                                    onClick={() =>
                                      updateQty(product.id, 1, product.stock)
                                    }
                                    aria-label={`Tambah ${product.name}`}
                                    className="w-[22px] h-[22px] rounded-[7px] bg-[#fbab17] disabled:bg-[#dbe3de] text-[#1a2420] flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <Plus className="w-[12px] h-[12px] stroke-[2.5]" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleQuickAdd(product)}
                                  aria-label={`Tambah ${product.name}`}
                                  className="w-[30px] h-[30px] rounded-[10px] bg-[#fbab17] hover:bg-[#e59609] active:scale-95 text-[#1a2420] flex items-center justify-center shadow-xs cursor-pointer transition-all shrink-0"
                                >
                                  <Plus className="w-[17px] h-[17px] stroke-[2.75]" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </main>
          </>
        )}

        {/* Floating Mini Toast */}
        {toastMsg && (
          <div className="pointer-events-none absolute bottom-[12px] inset-x-[16px] z-30 flex justify-center">
            <div className="bg-[#004e2f] text-white text-[12px] font-semibold px-[14px] py-[8px] rounded-full shadow-lg border border-[#fbab17]/50 max-w-full truncate">
              {toastMsg}
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom Cart Action Bar */}
      <footer className="shrink-0 z-20 bg-white border-t border-[#e5ece8] px-[14px] pt-[10px] pb-[12px] shadow-[0px_-4px_16px_rgba(0,78,47,0.08)] flex items-center gap-[12px]">
        <Link
          href={totalQty > 0 ? "/checkout" : "#"}
          prefetch={false}
          aria-disabled={totalQty === 0}
          onClick={(e) => {
            if (totalQty === 0) e.preventDefault();
          }}
          className={`relative w-[46px] h-[46px] shrink-0 block ${
            totalQty === 0 ? "pointer-events-none" : ""
          }`}
        >
          <div
            className={`w-[42px] h-[42px] mt-[4px] rounded-full flex items-center justify-center transition-colors ${
              totalQty > 0 ? "bg-[#004e2f]" : "bg-[#cbd5d0]"
            }`}
          >
            <ShoppingBag className="w-[19px] h-[19px] text-white" />
          </div>
          {totalQty > 0 && (
            <span className="absolute top-0 right-0 bg-[#fbab17] text-[#1a2420] font-extrabold text-[11px] leading-[15px] min-w-[20px] h-[20px] px-[5px] rounded-full flex items-center justify-center border-2 border-white">
              {totalQty}
            </span>
          )}
        </Link>

        {totalQty > 0 ? (
          <Link
            href="/checkout"
            prefetch={false}
            className="flex-1 h-[46px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center px-[16px] transition-colors shadow-xs"
          >
            Checkout • {formatRupiah(totalAmount)}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="flex-1 h-[46px] bg-[#f3f6f4] text-[#94a39c] font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center px-[16px] cursor-not-allowed"
          >
            Pilih Menu Dulu
          </button>
        )}
      </footer>

      {/* Quick Variant Picker Bottom Sheet */}
      <VariantPickerSheet
        key={variantSheetProduct?.id || "none"}
        product={variantSheetProduct}
        onClose={() => setVariantSheetProduct(null)}
        onAdded={(msg) => showToast(msg)}
      />
    </MobileShell>
  );
}
