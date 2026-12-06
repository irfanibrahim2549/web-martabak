"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  Receipt,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  User,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { VariantPickerSheet } from "@/components/VariantPickerSheet";
import {
  fetchProductById,
  fetchProducts,
  fetchStoreSettings,
} from "@/lib/catalog-service";
import { formatRupiah, generateOrderId } from "@/lib/format";
import { DEFAULT_STORE_SETTINGS } from "@/lib/whatsapp";
import { useVisitorStore } from "@/store/useVisitorStore";
import type { CartItem, OrderNote, Product, StoreSettings } from "@/types";

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useVisitorStore((s) => s.cart);
  const buyerProfile = useVisitorStore((s) => s.buyerProfile);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);
  const updateQty = useVisitorStore((s) => s.updateQty);
  const removeFromCart = useVisitorStore((s) => s.removeFromCart);
  const clearCart = useVisitorStore((s) => s.clearCart);
  const saveOrderNote = useVisitorStore((s) => s.saveOrderNote);
  const setBuyerProfile = useVisitorStore((s) => s.setBuyerProfile);

  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftPhone, setDraftPhone] = useState<string | null>(null);
  const [draftAddress, setDraftAddress] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<string | null>(null);
  const [isEditingBuyer, setIsEditingBuyer] = useState<boolean>(false);

  const name = draftName ?? (hasHydrated ? buyerProfile.name : "");
  const phone = draftPhone ?? (hasHydrated ? buyerProfile.phone : "");
  const address =
    draftAddress ?? (hasHydrated ? buyerProfile.address || "" : "");
  const notes = draftNotes ?? (hasHydrated ? buyerProfile.notes : "");

  const hasSavedBuyerInfo = Boolean(
    hasHydrated && buyerProfile.name.trim() && buyerProfile.phone.trim()
  );

  // Jika form info pembeli masih kosong, tampilkan full form dulu.
  const isFormStep =
    hasHydrated && cart.length > 0 && (!hasSavedBuyerInfo || isEditingBuyer);

  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [copiedOwner, setCopiedOwner] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );

  // Catalog cache untuk edit varian item langsung di halaman checkout
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchStoreSettings(), fetchProducts()])
      .then(([settings, products]) => {
        if (!active) return;
        setStoreSettings(settings);
        setCatalogProducts(products);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2000);
  };

  const totalQty = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const totalAmount = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0),
    [cart]
  );

  const productTotalMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) || 0) + item.qty);
    }
    return map;
  }, [cart]);

  const handleOpenEditItem = async (item: CartItem) => {
    let found = catalogProducts.find((p) => p.id === item.productId) || null;
    if (!found) {
      try {
        found = await fetchProductById(item.productId);
      } catch {
        found = null;
      }
    }
    if (!found) {
      showToast("Data menu tidak ditemukan.");
      return;
    }
    setEditingProduct(found);
    setEditingCartItem(item);
  };

  const handleOpenBuyerEdit = () => {
    setDraftName(buyerProfile.name);
    setDraftPhone(buyerProfile.phone);
    setDraftAddress(buyerProfile.address || "");
    setDraftNotes(buyerProfile.notes || "");
    setErrors({});
    setIsEditingBuyer(true);
  };

  const handleContinueCheckout = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanNotes = notes.trim();

    const nextErrors: { name?: string; phone?: string } = {};
    if (!cleanName) {
      nextErrors.name = "Nama lengkap wajib diisi";
    }
    if (!cleanPhone) {
      nextErrors.phone = "Nomor WhatsApp wajib diisi";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name) nameInputRef.current?.focus();
      else if (nextErrors.phone) phoneInputRef.current?.focus();
      return;
    }

    setErrors({});
    setBuyerProfile({
      name: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
      notes: cleanNotes,
    });
    setDraftName(null);
    setDraftPhone(null);
    setDraftAddress(null);
    setDraftNotes(null);
    setIsEditingBuyer(false);
  };

  const handleCopyOwnerPhone = async () => {
    const raw = storeSettings.owner_wa_display.replace(/[^0-9]/g, "");
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedOwner(true);
      setTimeout(() => setCopiedOwner(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSubmitOrder = () => {
    if (cart.length === 0 || isSubmitting) return;
    if (!hasSavedBuyerInfo) {
      setIsEditingBuyer(true);
      return;
    }

    setIsSubmitting(true);

    const order: OrderNote = {
      orderId: generateOrderId(),
      createdAt: new Date().toISOString(),
      buyerInfo: {
        name: buyerProfile.name.trim(),
        phone: buyerProfile.phone.trim(),
        address: (buyerProfile.address || "").trim(),
        notes: (buyerProfile.notes || "").trim(),
      },
      items: [...cart],
      totalAmount,
      totalQty,
    };

    saveOrderNote(order);
    clearCart();
    router.push(`/checkout/finish?id=${order.orderId}`);
  };

  const handleBackButton = () => {
    if (isEditingBuyer && hasSavedBuyerInfo) {
      setDraftName(null);
      setDraftPhone(null);
      setDraftAddress(null);
      setDraftNotes(null);
      setErrors({});
      setIsEditingBuyer(false);
      return;
    }
    router.back();
  };

  return (
    <MobileShell>
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-[#004e2f] flex items-center gap-[12px] px-[16px] pt-[14px] pb-[12px]">
        <button
          type="button"
          onClick={handleBackButton}
          aria-label="Kembali"
          className="bg-white/15 hover:bg-white/25 flex items-center justify-center rounded-full w-[38px] h-[38px] cursor-pointer transition-colors shrink-0 text-white"
        >
          <ArrowLeft className="w-[19px] h-[19px]" />
        </button>
        <div className="min-w-0">
          <h1 className="font-bold text-[19px] leading-[24px] text-white truncate">
            {isFormStep ? "Informasi Pembeli" : "Checkout Pesanan"}
          </h1>
          {isFormStep && (
            <p className="text-[11px] text-white/75 leading-[15px]">
              Langkah 1 dari 2 • Lengkapi data pemesan
            </p>
          )}
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 flex flex-col gap-[12px] px-[16px] pt-[14px] pb-[24px] relative">
        {!hasHydrated ? (
          <div className="flex flex-col gap-[12px] animate-pulse">
            <div className="h-[72px] bg-[#eef2ef] rounded-[16px]" />
            <div className="h-[72px] bg-[#eef2ef] rounded-[16px]" />
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-[64px] gap-[10px]">
            <div className="w-[56px] h-[56px] rounded-full bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center">
              <Receipt className="w-[24px] h-[24px]" />
            </div>
            <p className="font-bold text-[16px] text-[#1a2420]">
              Keranjangmu masih kosong
            </p>
            <p className="text-[13px] text-[#6b7b73] max-w-[260px]">
              Yuk pilih menu Martabak Madura MANTAB favoritmu terlebih dahulu.
            </p>
            <Link
              href="/"
              className="mt-[6px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] px-[20px] py-[12px] rounded-[16px] transition-colors"
            >
              Lihat Daftar Menu
            </Link>
          </div>
        ) : isFormStep ? (
          /* ================================================================
             STATE 1: FULL FORM INFORMASI PEMBELI
             ================================================================ */
          <form
            id="buyer-info-form"
            onSubmit={handleContinueCheckout}
            className="flex flex-col gap-[14px]"
          >
            <div className="bg-[#e6f4ed] border border-[#cde6d8] rounded-[16px] px-[14px] py-[12px] flex items-center justify-between gap-[10px]">
              <div className="min-w-0">
                <p className="font-bold text-[13px] text-[#004e2f]">
                  Isi Data Pemesan
                </p>
                <p className="text-[11.5px] text-[#3e6452] mt-[2px]">
                  Data ini tersimpan otomatis agar pesanan berikutnya lebih cepat.
                </p>
              </div>
              <span className="bg-[#fbab17] text-[#1a2420] font-extrabold text-[11px] px-[9px] py-[4px] rounded-full shrink-0">
                {totalQty} porsi
              </span>
            </div>

            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="buyer-name"
                className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
              >
                Nama Lengkap *
              </label>
              <input
                ref={nameInputRef}
                id="buyer-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setDraftName(e.target.value);
                  if (errors.name)
                    setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Contoh: Budi Santoso"
                className={`bg-[#f9fbfa] border ${
                  errors.name ? "border-[#dc2626]" : "border-[#dde5e0]"
                } focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] leading-[20px] text-[#1a2420] placeholder:text-[#94a39c] w-full transition-colors`}
              />
              {errors.name && (
                <p className="text-[11px] font-medium text-[#dc2626]">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="buyer-phone"
                className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
              >
                Nomor WhatsApp *
              </label>
              <input
                ref={phoneInputRef}
                id="buyer-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setDraftPhone(e.target.value);
                  if (errors.phone)
                    setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="Contoh: 08123456789"
                className={`bg-[#f9fbfa] border ${
                  errors.phone ? "border-[#dc2626]" : "border-[#dde5e0]"
                } focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] leading-[20px] text-[#1a2420] placeholder:text-[#94a39c] w-full transition-colors`}
              />
              {errors.phone && (
                <p className="text-[11px] font-medium text-[#dc2626]">
                  {errors.phone}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="buyer-address"
                className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
              >
                Alamat Pengiriman / Info Ambil (Opsional)
              </label>
              <textarea
                id="buyer-address"
                rows={3}
                value={address}
                onChange={(e) => setDraftAddress(e.target.value)}
                placeholder="Contoh: Ambil sendiri jam 19.00 / Kirim ke Jl. Merdeka No. 12"
                className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] leading-[20px] text-[#1a2420] placeholder:text-[#94a39c] w-full resize-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-[6px]">
              <label
                htmlFor="buyer-notes"
                className="font-semibold text-[12px] leading-[16px] text-[#1a2420]"
              >
                Catatan Pesanan (Opsional)
              </label>
              <input
                id="buyer-notes"
                type="text"
                value={notes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Contoh: Petis dipisah, goreng agak kering ya kak"
                className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] leading-[20px] text-[#1a2420] placeholder:text-[#94a39c] w-full transition-colors"
              />
            </div>
          </form>
        ) : (
          /* ================================================================
             STATE 2: CHECKOUT RINGKASAN + CARD INFO PEMBELI + EDIT VARIAN
             ================================================================ */
          <>
            {/* Card Informasi Pembeli dengan Icon Pensil (Edit) */}
            <div className="flex items-center justify-between">
              <p className="font-bold text-[11px] leading-[15px] text-[#6b7b73] tracking-wide">
                INFORMASI PEMBELI
              </p>
            </div>

            <div className="bg-[#f5f8f6] border border-[#d6e4dc] rounded-[16px] p-[13px] flex items-start justify-between gap-[10px]">
              <div className="flex flex-col gap-[5px] min-w-0 flex-1">
                <div className="flex items-center gap-[7px]">
                  <span className="w-[24px] h-[24px] rounded-full bg-[#004e2f] text-white flex items-center justify-center shrink-0">
                    <User className="w-[13px] h-[13px]" />
                  </span>
                  <span className="font-bold text-[14px] text-[#1a2420] truncate">
                    {buyerProfile.name}
                  </span>
                </div>

                <div className="flex items-center gap-[6px] text-[12px] text-[#4c5e55] pl-[2px]">
                  <Phone className="w-[13px] h-[13px] text-[#004e2f] shrink-0" />
                  <span className="font-semibold">{buyerProfile.phone}</span>
                </div>

                {buyerProfile.address?.trim() && (
                  <div className="flex items-start gap-[6px] text-[12px] text-[#6b7b73] pl-[2px]">
                    <MapPin className="w-[13px] h-[13px] text-[#004e2f] shrink-0 mt-[2px]" />
                    <span className="break-words">{buyerProfile.address}</span>
                  </div>
                )}

                {buyerProfile.notes?.trim() && (
                  <div className="flex items-start gap-[6px] text-[12px] text-[#6b7b73] pl-[2px]">
                    <StickyNote className="w-[13px] h-[13px] text-[#8c5a00] shrink-0 mt-[2px]" />
                    <span className="break-words">{buyerProfile.notes}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleOpenBuyerEdit}
                aria-label="Edit informasi pembeli"
                title="Edit info pembeli"
                className="w-[34px] h-[34px] rounded-[11px] bg-white border border-[#d6e4dc] hover:border-[#004e2f] hover:bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center cursor-pointer transition-colors shrink-0 shadow-2xs"
              >
                <Pencil className="w-[15px] h-[15px]" />
              </button>
            </div>

            {/* Ringkasan Item (Klik Item untuk Edit Varian) */}
            <div className="flex items-center justify-between pt-[4px]">
              <p className="font-bold text-[11px] leading-[15px] text-[#6b7b73] tracking-wide">
                RINGKASAN PESANAN ({cart.length} ITEM)
              </p>
              <span className="text-[10.5px] font-semibold text-[#004e2f]">
                Tap item untuk ubah varian
              </span>
            </div>

            <div className="flex flex-col gap-[10px]">
              {cart.map((item) => {
                const totalForProd = productTotalMap.get(item.productId) || 0;
                const atStockLimit =
                  item.maxStock > 0 && totalForProd >= item.maxStock;

                return (
                  <div
                    key={item.cartKey}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenEditItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenEditItem(item);
                      }
                    }}
                    className="bg-[#f8faf9] hover:bg-[#f1f7f4] border border-[#e5ece8] hover:border-[#004e2f]/40 flex items-start gap-[10px] px-[10px] py-[10px] rounded-[16px] w-full cursor-pointer transition-colors text-left"
                  >
                    <div className="w-[54px] h-[54px] rounded-[12px] overflow-hidden bg-[#eef2ef] shrink-0">
                      <img
                        src={
                          item.imageUrl || "/assets/products/martabak-goreng.jpg"
                        }
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
                      <div className="flex items-start justify-between gap-[6px]">
                        <p className="font-bold text-[13px] leading-[17px] text-[#1a2420] line-clamp-2">
                          {item.name}
                        </p>
                        <span className="inline-flex items-center gap-[3px] text-[10px] font-bold text-[#004e2f] bg-[#e6f4ed] px-[6px] py-[2px] rounded-full shrink-0">
                          <SlidersHorizontal className="w-[9px] h-[9px]" />
                          Ubah
                        </span>
                      </div>

                      {item.selectedVariants &&
                        item.selectedVariants.length > 0 && (
                          <p className="text-[11px] leading-[15px] text-[#004e2f] font-medium">
                            {item.selectedVariants
                              .map((v) =>
                                v.priceDelta > 0
                                  ? `${v.optionName} (+${formatRupiah(
                                      v.priceDelta
                                    )})`
                                  : v.optionName
                              )
                              .join(" • ")}
                          </p>
                        )}
                      <p className="font-semibold text-[11px] leading-[15px] text-[#6b7b73]">
                        {item.sku} • {formatRupiah(item.unitPrice)}
                      </p>

                      {/* Controls (stopPropagation agar tidak buka popup edit) */}
                      <div
                        className="flex items-center justify-between gap-[8px] pt-[6px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-extrabold text-[13px] text-[#004e2f]">
                          {formatRupiah(item.unitPrice * item.qty)}
                        </span>

                        <div className="flex items-center gap-[6px] shrink-0">
                          <div className="bg-white border border-[#dde5e0] flex items-center gap-[8px] px-[8px] py-[4px] rounded-[10px]">
                            <button
                              type="button"
                              onClick={() => updateQty(item.cartKey, -1)}
                              aria-label={`Kurangi jumlah ${item.name}`}
                              className="cursor-pointer flex items-center justify-center w-[18px] h-[18px] text-[#1a2420]"
                            >
                              <Minus className="w-[13px] h-[13px]" />
                            </button>
                            <span className="font-bold text-[13px] leading-[18px] text-[#1a2420] min-w-[14px] text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              disabled={atStockLimit}
                              onClick={() => updateQty(item.cartKey, 1)}
                              aria-label={`Tambah jumlah ${item.name}`}
                              className="cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center w-[18px] h-[18px] text-[#004e2f]"
                            >
                              <Plus className="w-[13px] h-[13px]" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.cartKey)}
                            aria-label={`Hapus ${item.name}`}
                            title="Hapus item"
                            className="w-[30px] h-[30px] rounded-[10px] bg-white border border-[#dde5e0] hover:bg-[#fef2f2] hover:border-[#fecaca] text-[#6b7b73] hover:text-[#dc2626] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-[14px] h-[14px]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Payment Summary */}
            <div className="bg-[#f5f8f6] border border-[#dde5e0] flex flex-col gap-[4px] px-[14px] py-[12px] rounded-[16px] w-full mt-[2px]">
              <div className="flex items-center justify-between text-[12px] leading-[16px]">
                <span className="font-medium text-[#6b7b73]">Total Porsi</span>
                <span className="font-semibold text-[#1a2420]">
                  {totalQty} porsi
                </span>
              </div>
              <div className="flex items-center justify-between pt-[2px]">
                <span className="font-bold text-[14px] leading-[19px] text-[#1a2420]">
                  Total Pembayaran
                </span>
                <span className="font-extrabold text-[18px] leading-[24px] text-[#004e2f]">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>

            {/* Owner WA Banner */}
            <div className="bg-[#fef6e0] border border-[#f8df9b] flex items-center justify-between px-[14px] py-[10px] rounded-[16px] w-full">
              <div className="flex flex-col gap-[2px]">
                <span className="font-bold text-[11px] leading-[15px] text-[#8c5a00]">
                  WhatsApp Martabak Madura MANTABS
                </span>
                <span className="font-bold text-[13px] leading-[18px] text-[#1a2420]">
                  {storeSettings.owner_wa_display}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyOwnerPhone}
                className="bg-white hover:bg-[#fffbf0] border border-[#f5d57a] flex items-center gap-[5px] px-[10px] py-[6px] rounded-full cursor-pointer transition-colors"
              >
                <Copy className="w-[13px] h-[13px] text-[#004e2f]" />
                <span className="font-bold text-[11px] leading-[15px] text-[#004e2f]">
                  {copiedOwner ? "Tersalin!" : "Salin Nomor"}
                </span>
              </button>
            </div>
          </>
        )}

        {toastMsg && (
          <div className="pointer-events-none fixed bottom-[82px] inset-x-0 z-30 flex justify-center px-[16px]">
            <div className="bg-[#004e2f] text-white text-[12px] font-semibold px-[14px] py-[8px] rounded-full shadow-lg border border-[#fbab17]/50">
              {toastMsg}
            </div>
          </div>
        )}
      </main>

      {/* Sticky Bottom CTA */}
      {hasHydrated && cart.length > 0 && (
        <footer className="sticky bottom-0 z-20 bg-white border-t border-[#e5ece8] px-[16px] pt-[12px] pb-[14px] shadow-[0px_-4px_16px_rgba(0,78,47,0.08)]">
          {isFormStep ? (
            <button
              type="submit"
              form="buyer-info-form"
              className="w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center gap-[8px] cursor-pointer transition-colors"
            >
              {isEditingBuyer && hasSavedBuyerInfo
                ? "Simpan & Lanjut Checkout"
                : "Lanjut Checkout"}
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmitOrder}
              className="w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center gap-[8px] cursor-pointer transition-colors"
            >
              {isSubmitting ? "Memproses Pesanan..." : "Buat Pesanan"}
            </button>
          )}
        </footer>
      )}

      {/* Popup Edit Varian Item Checkout (sama persis dengan popup saat pilih menu) */}
      <VariantPickerSheet
        key={editingCartItem ? `edit-${editingCartItem.cartKey}` : "closed"}
        product={editingProduct}
        editingItem={editingCartItem}
        onClose={() => {
          setEditingCartItem(null);
          setEditingProduct(null);
        }}
        onAdded={(msg) => showToast(msg)}
      />
    </MobileShell>
  );
}
