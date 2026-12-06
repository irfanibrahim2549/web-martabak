"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import {
  VariantSelectorList,
  buildSelectedVariantList,
  getInitialVariantSelection,
  toggleVariantOptionInMap,
  validateRequiredVariants,
} from "@/components/VariantSelectorList";
import { fetchProductById } from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import { useVisitorStore } from "@/store/useVisitorStore";
import { isProductOrderable, type Product } from "@/types";

function ProductDetailSkeleton() {
  return (
    <MobileShell>
      <div className="px-[16px] pt-[14px] pb-[12px] flex items-center justify-between">
        <div className="w-[40px] h-[40px] rounded-full bg-[#eef2ef] animate-pulse" />
        <div className="w-[72px] h-[26px] rounded-full bg-[#eef2ef] animate-pulse" />
      </div>
      <div className="px-[16px] flex flex-col gap-[16px] animate-pulse">
        <div className="aspect-square w-full rounded-[24px] bg-[#eef2ef]" />
        <div className="h-[16px] w-[90px] rounded bg-[#eef2ef]" />
        <div className="h-[28px] w-4/5 rounded bg-[#eef2ef]" />
        <div className="h-[48px] w-full rounded-[14px] bg-[#eef2ef]" />
      </div>
    </MobileShell>
  );
}

function ProductDetailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const productId = searchParams.get("id");

  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(productId));
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [missingGroupIds, setMissingGroupIds] = useState<string[]>([]);
  const [qty, setQty] = useState<number>(1);
  const [actionError, setActionError] = useState<string | null>(null);

  const touchStartX = useRef<number | null>(null);

  const addToCart = useVisitorStore((s) => s.addToCart);
  const cart = useVisitorStore((s) => s.cart);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    async function load(id: string) {
      try {
        const found = await fetchProductById(id);
        if (!active) return;
        setProduct(found);
        setActiveIndex(0);
        if (found) {
          setSelectedMap(getInitialVariantSelection(found.variant_groups));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load(productId);
    return () => {
      active = false;
    };
  }, [productId]);

  const images = useMemo(() => {
    if (!product || !product.images || product.images.length === 0) {
      return ["/assets/products/martabak-goreng.jpg"];
    }
    return product.images;
  }, [product]);

  const qtyInCart = useMemo(() => {
    if (!hasHydrated || !product) return 0;
    return cart
      .filter((i) => i.productId === product.id)
      .reduce((acc, i) => acc + i.qty, 0);
  }, [cart, hasHydrated, product]);

  const selectedVariants = useMemo(
    () =>
      product
        ? buildSelectedVariantList(product.variant_groups, selectedMap)
        : [],
    [product, selectedMap]
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 36) {
      if (diff > 0) {
        setActiveIndex((prev) => (prev + 1) % images.length);
      } else {
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    }
    touchStartX.current = null;
  };

  if (productId && isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <MobileShell>
        <header className="px-[16px] pt-[14px] pb-[12px] flex items-center">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="bg-[#f4f7f5] flex items-center justify-center rounded-full w-[40px] h-[40px] cursor-pointer"
          >
            <ArrowLeft className="w-[19px] h-[19px] text-[#1a2420]" />
          </button>
        </header>
        <main className="flex-1 flex flex-col items-center justify-center px-[24px] text-center gap-[12px]">
          <p className="font-bold text-[18px] text-[#1a2420]">
            Menu tidak ditemukan
          </p>
          <p className="text-[13px] text-[#6b7b73]">
            Menu mungkin sudah dihapus atau tautan tidak valid.
          </p>
          <Link
            href="/"
            className="mt-[6px] bg-[#004e2f] text-white font-bold text-[14px] px-[20px] py-[12px] rounded-[16px]"
          >
            Kembali ke Daftar Menu
          </Link>
        </main>
      </MobileShell>
    );
  }

  const orderable = isProductOrderable(product);
  const remainingStock = Math.max(0, product.stock - qtyInCart);
  const variantDelta = selectedVariants.reduce(
    (acc, v) => acc + v.priceDelta,
    0
  );
  const unitPrice = product.price + variantDelta;
  const totalPrice = unitPrice * qty;

  const handleAddToCart = () => {
    if (!orderable) return;

    const missing = validateRequiredVariants(
      product.variant_groups,
      selectedMap
    );
    if (missing.length > 0) {
      setMissingGroupIds(missing);
      setActionError("Pilih opsi varian wajib terlebih dahulu.");
      return;
    }

    const res = addToCart(product, selectedVariants, qty);
    if (!res.added) {
      setActionError(res.reason || "Gagal menambahkan ke keranjang.");
      return;
    }

    router.push("/");
  };

  return (
    <MobileShell>
      {/* TopNavBar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs flex items-center justify-between px-[16px] pt-[14px] pb-[12px] border-b border-[#eef2ef] shrink-0">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Kembali"
          className="bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center rounded-full w-[40px] h-[40px] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-[19px] h-[19px] text-[#1a2420]" />
        </button>

        <div className="bg-[#e6f4ed] px-[12px] py-[5px] rounded-full">
          <span className="font-bold text-[12px] leading-[16px] text-[#004e2f]">
            {product.sku}
          </span>
        </div>
      </header>

      {/* DetailContent */}
      <main className="flex-1 flex flex-col gap-[16px] px-[16px] pt-[14px] pb-[24px]">
        {/* Main Image Carousel */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative aspect-square w-full bg-[#f4f7f5] rounded-[24px] overflow-hidden select-none border border-[#e5ece8]"
        >
          <img
            src={images[activeIndex]}
            alt={`${product.name} - Foto ${activeIndex + 1}`}
            className="w-full h-full object-cover"
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  setActiveIndex(
                    (prev) => (prev - 1 + images.length) % images.length
                  )
                }
                className="absolute inset-y-0 left-0 w-1/4 cursor-pointer opacity-0"
              />
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % images.length)
                }
                className="absolute inset-y-0 right-0 w-1/4 cursor-pointer opacity-0"
              />
            </>
          )}

          <div className="absolute right-[14px] bottom-[14px] bg-[#0d1f16]/70 px-[10px] py-[4px] rounded-full">
            <span className="font-semibold text-[11px] leading-[15px] text-white">
              {activeIndex + 1} / {images.length}
            </span>
          </div>
        </div>

        {/* Thumbnail Selector */}
        {images.length > 1 && (
          <div className="flex items-center gap-[10px] overflow-x-auto no-scrollbar">
            {images.map((imgUrl, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Pilih foto ${idx + 1}`}
                  className={`relative w-[50px] h-[50px] rounded-[12px] overflow-hidden shrink-0 cursor-pointer bg-white transition-all ${
                    isActive
                      ? "border-2 border-[#004e2f]"
                      : "border border-[#e5ece8] opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Product Info */}
        <div className="flex flex-col gap-[6px] w-full">
          <span className="font-bold text-[12px] leading-[16px] text-[#004e2f] uppercase tracking-wide">
            {product.category_name}
          </span>
          <h1 className="font-extrabold text-[22px] leading-[29px] text-[#1a2420]">
            {product.name}
          </h1>

          <div className="flex items-center justify-between w-full pt-[2px]">
            <span className="font-extrabold text-[20px] leading-[28px] text-[#004e2f]">
              {formatRupiah(product.price)}
            </span>
            {orderable ? (
              <span
                className={`font-bold text-[11px] leading-[15px] px-[10px] py-[4px] rounded-full ${
                  product.stock <= 5
                    ? "bg-[#fef6e0] text-[#9a6500]"
                    : "bg-[#e6f4ed] text-[#004e2f]"
                }`}
              >
                Stok Tersedia: {product.stock}
              </span>
            ) : (
              <span className="bg-[#fef2f2] text-[#dc2626] font-bold text-[11px] leading-[15px] px-[10px] py-[4px] rounded-full">
                Stok Habis
              </span>
            )}
          </div>

          {product.description && (
            <p className="mt-[4px] text-[13px] leading-[20px] text-[#5c6d64] bg-[#f7faf8] border border-[#e5ece8] rounded-[14px] px-[12px] py-[10px]">
              {product.description}
            </p>
          )}
        </div>

        {/* Reusable Variant Selector */}
        {product.variant_groups.length > 0 && (
          <div className="flex flex-col gap-[8px]">
            <p className="font-bold text-[12px] uppercase tracking-wide text-[#6b7b73]">
              Pilihan Varian
            </p>
            <VariantSelectorList
              groups={product.variant_groups}
              selectedMap={selectedMap}
              missingGroupIds={missingGroupIds}
              onToggleOption={(group, option) => {
                setSelectedMap((prev) =>
                  toggleVariantOptionInMap(prev, group, option)
                );
                setMissingGroupIds((prev) =>
                  prev.filter((id) => id !== group.id)
                );
                setActionError(null);
              }}
            />
          </div>
        )}

        {qtyInCart > 0 && (
          <div className="bg-[#fef6e0] border border-[#f8df9b] rounded-[14px] px-[14px] py-[10px] flex items-center justify-between gap-[10px]">
            <span className="font-semibold text-[12px] text-[#7c4d00]">
              {qtyInCart} porsi menu ini sudah di keranjang
            </span>
            <Link
              href="/checkout"
              prefetch={false}
              className="font-bold text-[12px] text-[#004e2f] underline underline-offset-2 whitespace-nowrap"
            >
              Lihat Checkout
            </Link>
          </div>
        )}

        {actionError && (
          <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[14px] px-[12px] py-[10px] text-[12px] font-medium">
            {actionError}
          </div>
        )}
      </main>

      {/* Sticky Bottom Action Bar */}
      <footer className="sticky bottom-0 z-20 bg-white border-t border-[#e5ece8] px-[16px] pt-[12px] pb-[14px] shadow-[0px_-4px_16px_rgba(0,78,47,0.08)] flex items-center gap-[10px]">
        {orderable && remainingStock > 0 && (
          <div className="bg-[#f4f7f5] border border-[#e5ece8] rounded-[14px] flex items-center gap-[10px] px-[10px] h-[48px] shrink-0">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Kurangi jumlah"
              className="w-[24px] h-[24px] rounded-full bg-white flex items-center justify-center text-[#1a2420] cursor-pointer shadow-2xs"
            >
              <Minus className="w-[14px] h-[14px]" />
            </button>
            <span className="font-bold text-[14px] text-[#1a2420] min-w-[16px] text-center">
              {qty}
            </span>
            <button
              type="button"
              disabled={qty >= remainingStock}
              onClick={() => setQty((q) => Math.min(remainingStock, q + 1))}
              aria-label="Tambah jumlah"
              className="w-[24px] h-[24px] rounded-full bg-[#fbab17] disabled:bg-[#dbe3de] flex items-center justify-center text-[#1a2420] cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-[14px] h-[14px]" />
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={!orderable || remainingStock <= 0}
          onClick={handleAddToCart}
          className={`flex-1 h-[48px] rounded-[14px] font-bold text-[14px] leading-[20px] flex items-center justify-center transition-colors ${
            orderable && remainingStock > 0
              ? "bg-[#004e2f] hover:bg-[#003b23] text-white cursor-pointer"
              : "bg-[#f3f6f4] text-[#94a39c] cursor-not-allowed"
          }`}
        >
          {!orderable
            ? "Stok Habis"
            : remainingStock <= 0
              ? "Batas Stok di Keranjang"
              : `+ Keranjang • ${formatRupiah(totalPrice)}`}
        </button>
      </footer>
    </MobileShell>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent />
    </Suspense>
  );
}
