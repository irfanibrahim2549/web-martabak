"use client";

import React, { useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import {
  VariantSelectorList,
  buildSelectedVariantList,
  getInitialVariantSelection,
  toggleVariantOptionInMap,
  validateRequiredVariants,
} from "./VariantSelectorList";
import { formatRupiah } from "@/lib/format";
import { useVisitorStore } from "@/store/useVisitorStore";
import { isProductOrderable, type CartItem, type Product } from "@/types";

interface VariantPickerSheetProps {
  product: Product | null;
  editingItem?: CartItem | null;
  onClose: () => void;
  onAdded?: (message: string) => void;
}

function buildInitialSelectionForEdit(
  product: Product,
  editingItem: CartItem
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const group of product.variant_groups) {
    const matchedIds = (editingItem.selectedVariants || [])
      .filter((v) => v.groupId === group.id)
      .map((v) => v.optionId)
      .filter((optId) =>
        group.options.some((o) => o.id === optId && o.is_available)
      );
    map[group.id] = matchedIds;
  }
  return map;
}

export function VariantPickerSheet({
  product,
  editingItem = null,
  onClose,
  onAdded,
}: VariantPickerSheetProps) {
  const addToCart = useVisitorStore((s) => s.addToCart);
  const updateCartItemVariant = useVisitorStore((s) => s.updateCartItemVariant);
  const cart = useVisitorStore((s) => s.cart);

  const isEditMode = Boolean(editingItem);

  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>(() => {
    if (!product) return {};
    if (editingItem) {
      return buildInitialSelectionForEdit(product, editingItem);
    }
    return getInitialVariantSelection(product.variant_groups);
  });
  const [qty, setQty] = useState<number>(() => (editingItem ? editingItem.qty : 1));
  const [missingGroupIds, setMissingGroupIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const otherQtyInCartForProduct = useMemo(() => {
    if (!product) return 0;
    return cart
      .filter(
        (i) =>
          i.productId === product.id &&
          (!editingItem || i.cartKey !== editingItem.cartKey)
      )
      .reduce((acc, i) => acc + i.qty, 0);
  }, [cart, product, editingItem]);

  const selectedVariants = useMemo(
    () =>
      product
        ? buildSelectedVariantList(product.variant_groups, selectedMap)
        : [],
    [product, selectedMap]
  );

  if (!product) return null;

  const orderable = isProductOrderable(product);
  const maxAllowedQty = Math.max(0, product.stock - otherQtyInCartForProduct);
  const variantDelta = selectedVariants.reduce(
    (acc, v) => acc + v.priceDelta,
    0
  );
  const unitPrice = product.price + variantDelta;
  const subtotal = unitPrice * qty;

  const handleConfirm = () => {
    const missing = validateRequiredVariants(
      product.variant_groups,
      selectedMap
    );
    if (missing.length > 0) {
      setMissingGroupIds(missing);
      setErrorMsg("Silakan lengkapi pilihan varian yang wajib diisi.");
      return;
    }

    const res =
      isEditMode && editingItem
        ? updateCartItemVariant(
            editingItem.cartKey,
            product,
            selectedVariants,
            qty
          )
        : addToCart(product, selectedVariants, qty);

    if (!res.added) {
      setErrorMsg(res.reason || "Gagal menyimpan perubahan pesanan.");
      return;
    }

    onAdded?.(
      isEditMode
        ? `Pesanan ${product.name} diperbarui`
        : `${qty}x ${product.name} ditambahkan ke keranjang`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1f16]/60">
      <div className="w-full max-w-[480px] bg-white rounded-t-[24px] shadow-[0px_-8px_32px_rgba(0,0,0,0.2)] max-h-[88dvh] flex flex-col">
        {/* Handle + Header */}
        <div className="px-[16px] pt-[10px] pb-[12px] border-b border-[#e5ece8] shrink-0">
          <div className="w-[40px] h-[4px] bg-[#dbe3de] rounded-full mx-auto mb-[10px]" />
          <div className="flex items-start gap-[12px]">
            <div className="w-[62px] h-[62px] rounded-[14px] overflow-hidden bg-[#f4f7f5] shrink-0 border border-[#e5ece8]">
              <img
                src={
                  product.images[0] || "/assets/products/martabak-goreng.jpg"
                }
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-[6px]">
                <span className="text-[10px] font-bold bg-[#e6f4ed] text-[#004e2f] px-[7px] py-[2px] rounded-full">
                  {isEditMode ? `Edit • ${product.sku}` : product.sku}
                </span>
                <span className="text-[11px] font-medium text-[#6b7b73]">
                  Stok: {product.stock}
                </span>
              </div>
              <h2 className="font-bold text-[15px] leading-[20px] text-[#1a2420] line-clamp-2 mt-[3px]">
                {product.name}
              </h2>
              <p className="font-bold text-[14px] text-[#004e2f] mt-[2px]">
                {formatRupiah(product.price)}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-[32px] h-[32px] rounded-full bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-[17px] h-[17px] text-[#1a2420]" />
            </button>
          </div>
        </div>

        {/* Scrollable Variant Groups */}
        <div className="flex-1 overflow-y-auto px-[16px] py-[14px] flex flex-col gap-[12px]">
          {product.description && (
            <p className="text-[12px] leading-[18px] text-[#6b7b73]">
              {product.description}
            </p>
          )}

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
              setErrorMsg(null);
            }}
          />

          {errorMsg && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[12px] px-[12px] py-[8px] text-[12px] font-medium">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer Qty + CTA */}
        <div className="px-[16px] pt-[12px] pb-[16px] border-t border-[#e5ece8] bg-white flex items-center gap-[10px] shrink-0">
          <div className="bg-[#f4f7f5] border border-[#e5ece8] rounded-[14px] flex items-center gap-[10px] px-[10px] h-[46px] shrink-0">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Kurangi jumlah"
              className="w-[24px] h-[24px] rounded-full bg-white flex items-center justify-center text-[#1a2420] cursor-pointer shadow-xs"
            >
              <Minus className="w-[14px] h-[14px]" />
            </button>
            <span className="font-bold text-[14px] text-[#1a2420] min-w-[16px] text-center">
              {qty}
            </span>
            <button
              type="button"
              disabled={qty >= maxAllowedQty}
              onClick={() => setQty((q) => Math.min(maxAllowedQty, q + 1))}
              aria-label="Tambah jumlah"
              className="w-[24px] h-[24px] rounded-full bg-[#fbab17] disabled:bg-[#dbe3de] flex items-center justify-center text-[#1a2420] cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-[14px] h-[14px]" />
            </button>
          </div>

          <button
            type="button"
            disabled={!orderable || maxAllowedQty <= 0}
            onClick={handleConfirm}
            className="flex-1 h-[46px] bg-[#004e2f] hover:bg-[#003b23] disabled:bg-[#d1d9d4] text-white font-bold text-[13px] rounded-[14px] flex items-center justify-center px-[12px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            {!orderable
              ? "Stok Habis"
              : maxAllowedQty <= 0
                ? "Batas Stok di Keranjang"
                : isEditMode
                  ? `Simpan • ${formatRupiah(subtotal)}`
                  : `Tambah • ${formatRupiah(subtotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
