"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Home, MessageCircle, Receipt } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { fetchStoreSettings } from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import {
  DEFAULT_STORE_SETTINGS,
  buildOrderSummaryText,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import { useVisitorStore } from "@/store/useVisitorStore";
import type { StoreSettings } from "@/types";

const COUNTDOWN_SECONDS = 5;

function FinishPageSkeleton() {
  return (
    <MobileShell className="items-center justify-center px-[24px] gap-[16px]">
      <div className="w-[116px] h-[116px] rounded-[24px] bg-[#eef2ef] animate-pulse" />
      <div className="w-[68px] h-[68px] rounded-full bg-[#eef2ef] animate-pulse" />
      <div className="h-[24px] w-[220px] rounded bg-[#eef2ef] animate-pulse" />
      <div className="h-[80px] w-full rounded-[18px] bg-[#eef2ef] animate-pulse" />
    </MobileShell>
  );
}

function CheckoutFinishContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id");

  const savedOrders = useVisitorStore((s) => s.savedOrders);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [countdown, setCountdown] = useState<number>(COUNTDOWN_SECONDS);
  const [hasRedirected, setHasRedirected] = useState<boolean>(false);
  const redirectedRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    fetchStoreSettings()
      .then((settings) => {
        if (active) setStoreSettings(settings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const order = useMemo(() => {
    if (!hasHydrated) return null;
    if (orderId) {
      return savedOrders.find((o) => o.orderId === orderId) || null;
    }
    return savedOrders[0] || null;
  }, [savedOrders, orderId, hasHydrated]);

  const waUrl = useMemo(() => {
    if (!order) return "";
    const summaryText = buildOrderSummaryText(order);
    return buildWhatsAppUrl(summaryText, storeSettings.owner_wa_phone);
  }, [order, storeSettings.owner_wa_phone]);

  // Countdown 5 detik lalu otomatis arahkan ke WhatsApp
  useEffect(() => {
    if (!order || !waUrl || redirectedRef.current) return;

    if (countdown <= 0) {
      redirectedRef.current = true;
      const fireTimer = setTimeout(() => {
        setHasRedirected(true);
        window.location.href = waUrl;
      }, 150);
      return () => clearTimeout(fireTimer);
    }

    const timer = setTimeout(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [order, waUrl, countdown]);

  const handleOpenWhatsAppNow = () => {
    if (!waUrl) return;
    redirectedRef.current = true;
    setHasRedirected(true);
    setCountdown(0);
    window.location.href = waUrl;
  };

  if (!hasHydrated) {
    return <FinishPageSkeleton />;
  }

  if (!order) {
    return (
      <MobileShell className="items-center justify-center px-[24px] text-center gap-[14px]">
        <div className="w-[104px] h-[104px] rounded-[22px] overflow-hidden border-2 border-[#fbab17] shadow-md bg-[#201f1f]">
          <img
            src="/assets/icons/brand-logo-stacked.png"
            alt="Martabak Madura MANTABS"
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="font-extrabold text-[19px] text-[#1a2420]">
          Pesanan tidak ditemukan
        </h1>
        <p className="text-[13px] text-[#6b7b73] max-w-[260px]">
          Yuk kembali ke katalog menu untuk membuat pesanan baru.
        </p>
        <Link
          href="/"
          className="mt-[4px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] px-[22px] py-[12px] rounded-[14px] transition-colors"
        >
          Kembali ke Menu
        </Link>
      </MobileShell>
    );
  }

  const progressPercent =
    ((COUNTDOWN_SECONDS - countdown) / COUNTDOWN_SECONDS) * 100;

  return (
    <MobileShell className="bg-white justify-between overflow-x-hidden">
      {/* Top Green Hero Header with Stacked Logo */}
      <div className="bg-[#004e2f] px-[20px] pt-[28px] pb-[44px] flex flex-col items-center text-center relative">
        <div className="w-[118px] h-[118px] rounded-[24px] overflow-hidden border-[3px] border-[#fbab17] shadow-[0px_10px_28px_rgba(0,0,0,0.28)] bg-[#201f1f]">
          <img
            src="/assets/icons/brand-logo-stacked.png"
            alt="Martabak Madura MANTABS"
            className="w-full h-full object-cover block"
          />
        </div>

        {/* Animated Success Checkmark Badge overlapping bottom edge */}
        <div className="absolute -bottom-[32px] left-1/2 -translate-x-1/2">
          <div className="relative w-[68px] h-[68px] flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-[#fbab17]/50 animate-success-ring"
            />
            <div className="relative w-[64px] h-[64px] rounded-full bg-[#0d9458] border-[4px] border-white shadow-[0px_6px_18px_rgba(13,148,88,0.35)] flex items-center justify-center animate-success-pop">
              <svg
                viewBox="0 0 36 36"
                fill="none"
                className="w-[32px] h-[32px]"
                aria-hidden="true"
              >
                <path
                  d="M9 18.5L15.2 24.5L27.5 12"
                  stroke="#ffffff"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-check-draw"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Message & Countdown Highlight */}
      <main className="flex-1 flex flex-col items-center text-center px-[20px] pt-[46px] pb-[20px] gap-[16px]">
        <div className="flex flex-col items-center gap-[6px]">
          <span className="bg-[#e6f4ed] text-[#004e2f] font-bold text-[11px] px-[11px] py-[4px] rounded-full">
            Order #{order.orderId} • {formatRupiah(order.totalAmount)}
          </span>
          <h1 className="font-extrabold text-[22px] leading-[29px] text-[#1a2420] mt-[2px]">
            Kirim Pesananmu ke WA Kami
          </h1>
          <p className="text-[13px] leading-[19px] text-[#6b7b73] max-w-[310px]">
            Pesananmu sudah siap! Klik kirim di chat WhatsApp agar admin{" "}
            <strong className="text-[#004e2f]">Martabak Madura MANTABS</strong>{" "}
            bisa langsung konfirmasi &amp; memproses pesananmu.
          </p>
        </div>

        {/* Highlight Info Countdown 5 Detik */}
        <div className="w-full bg-[#fef6e0] border-2 border-[#fbab17] rounded-[18px] p-[14px] flex flex-col items-center gap-[10px] shadow-[0px_4px_16px_rgba(251,171,23,0.18)]">
          <div className="flex items-center gap-[8px]">
            <span className="w-[28px] h-[28px] rounded-full bg-[#fbab17] text-[#1a2420] font-extrabold text-[13px] flex items-center justify-center shrink-0">
              {hasRedirected ? "✓" : countdown}
            </span>
            <p className="font-bold text-[13px] leading-[18px] text-[#1a2420] text-left">
              {hasRedirected ? (
                <>Mengarahkan ke WhatsApp...</>
              ) : (
                <>
                  Anda akan diarahkan ke WhatsApp dalam{" "}
                  <span className="text-[#004e2f] underline decoration-[#fbab17] decoration-2 underline-offset-2">
                    {countdown} detik
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Progress bar */}
          <div className="w-full h-[6px] bg-[#f8e1a6] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#004e2f] rounded-full transition-all duration-1000 ease-linear"
              style={{ width: `${Math.min(100, Math.max(8, progressPercent))}%` }}
            />
          </div>

          <p className="text-[11px] font-medium text-[#7c4d00]">
            Tujuan WA: <strong>{storeSettings.owner_wa_display}</strong>
          </p>
        </div>

        {/* Ringkasan Singkat Pesanan */}
        <div className="w-full bg-[#f6f9f7] border border-[#e5ece8] rounded-[16px] p-[12px] text-left flex flex-col gap-[6px]">
          <p className="font-bold text-[11px] uppercase tracking-wide text-[#6b7b73]">
            Ringkasan ({order.totalQty} porsi)
          </p>
          <div className="flex flex-col gap-[5px]">
            {order.items.map((item, idx) => (
              <div key={item.cartKey || idx} className="text-[12px]">
                <p className="font-bold text-[#1a2420]">
                  {idx + 1}. {item.name} (x{item.qty})
                </p>
                {item.selectedVariants && item.selectedVariants.length > 0 && (
                  <p className="text-[11px] text-[#004e2f] pl-[14px]">
                    • {item.selectedVariants.map((v) => v.optionName).join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Bottom CTA Actions */}
      <footer className="px-[20px] pb-[20px] pt-[8px] flex flex-col gap-[10px]">
        <button
          type="button"
          onClick={handleOpenWhatsAppNow}
          className="w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] rounded-[14px] flex items-center justify-center gap-[8px] cursor-pointer transition-colors shadow-sm"
        >
          <MessageCircle className="w-[18px] h-[18px] text-[#fbab17]" />
          <span>Buka WhatsApp Sekarang</span>
        </button>

        <div className="grid grid-cols-2 gap-[8px]">
          <Link
            href={`/orders/detail?id=${order.orderId}`}
            prefetch={false}
            className="h-[42px] bg-[#e6f4ed] hover:bg-[#d3ecdf] text-[#004e2f] font-bold text-[12.5px] rounded-[12px] flex items-center justify-center gap-[6px] transition-colors"
          >
            <Receipt className="w-[15px] h-[15px]" />
            <span>Lihat Struk</span>
          </Link>
          <Link
            href="/"
            prefetch={false}
            className="h-[42px] bg-[#f4f7f5] hover:bg-[#e5ece8] text-[#1a2420] font-bold text-[12.5px] rounded-[12px] flex items-center justify-center gap-[6px] transition-colors"
          >
            <Home className="w-[15px] h-[15px]" />
            <span>Kembali ke Menu</span>
          </Link>
        </div>
      </footer>
    </MobileShell>
  );
}

export default function CheckoutFinishPage() {
  return (
    <Suspense fallback={<FinishPageSkeleton />}>
      <CheckoutFinishContent />
    </Suspense>
  );
}
