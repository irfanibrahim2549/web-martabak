"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Share2 } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { ReceiptCard } from "@/components/ReceiptCard";
import { HiddenReceiptTemplate } from "@/components/HiddenReceiptTemplate";
import { ShareFallbackModal } from "@/components/ShareFallbackModal";
import { fetchStoreSettings } from "@/lib/catalog-service";
import {
  generateReceiptPngBlob,
  shareOrDownloadOrderNote,
} from "@/lib/receipt-export";
import { DEFAULT_STORE_SETTINGS, triggerDownloadBlob } from "@/lib/whatsapp";
import { useVisitorStore } from "@/store/useVisitorStore";
import type { StoreSettings } from "@/types";

function OrderReceiptSkeleton() {
  return (
    <MobileShell className="bg-[#f4f7f5]">
      <div className="bg-[#004e2f] px-[16px] pt-[14px] pb-[12px] flex items-center gap-[12px]">
        <div className="w-[38px] h-[38px] rounded-full bg-white/15 animate-pulse" />
        <div className="h-[24px] w-[180px] bg-white/20 rounded animate-pulse" />
      </div>
      <div className="p-[16px]">
        <div className="h-[380px] bg-white rounded-[20px] animate-pulse" />
      </div>
    </MobileShell>
  );
}

function OrderReceiptPreviewContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get("id");

  const savedOrders = useVisitorStore((s) => s.savedOrders);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);

  const receiptRef = useRef<HTMLDivElement | null>(null);
  const [isProcessing, setIsProcessing] = useState<"share" | "download" | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fallbackData, setFallbackData] = useState<{
    summaryText: string;
    copiedImage: boolean;
  } | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );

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

  const order = useMemo(
    () =>
      orderId ? savedOrders.find((o) => o.orderId === orderId) || null : null,
    [savedOrders, orderId]
  );

  const handleReshare = async () => {
    if (!order || !receiptRef.current || isProcessing) return;
    setIsProcessing("share");
    setStatusMessage(null);
    try {
      const result = await shareOrDownloadOrderNote(
        order,
        receiptRef.current,
        storeSettings.owner_wa_phone
      );
      if (result.mode === "fallback") {
        setFallbackData({
          summaryText: result.summaryText,
          copiedImage: result.copiedImage,
        });
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setStatusMessage("Gagal membagikan struk. Coba download gambar.");
      }
    } finally {
      setIsProcessing(null);
    }
  };

  const handleDownload = async () => {
    if (!order || !receiptRef.current || isProcessing) return;
    setIsProcessing("download");
    setStatusMessage(null);
    try {
      const blob = await generateReceiptPngBlob(receiptRef.current);
      triggerDownloadBlob(blob, `Order-Notes-${order.orderId}.png`);
      setStatusMessage("Gambar struk berhasil diunduh.");
      setTimeout(() => setStatusMessage(null), 2500);
    } catch {
      setStatusMessage("Gagal mengunduh gambar struk.");
    } finally {
      setIsProcessing(null);
    }
  };

  if (!hasHydrated) {
    return <OrderReceiptSkeleton />;
  }

  if (!order) {
    return (
      <MobileShell>
        <header className="bg-[#004e2f] flex items-center gap-[12px] px-[16px] pt-[14px] pb-[12px]">
          <button
            type="button"
            onClick={() => router.push("/orders")}
            className="bg-white/15 flex items-center justify-center rounded-full w-[38px] h-[38px] cursor-pointer text-white"
          >
            <ArrowLeft className="w-[19px] h-[19px]" />
          </button>
          <h1 className="font-bold text-[19px] leading-[26px] text-white">
            Preview Order Notes
          </h1>
        </header>
        <main className="flex-1 flex flex-col items-center justify-center text-center px-[24px] gap-[12px]">
          <p className="font-bold text-[16px] text-[#1a2420]">
            Struk pesanan tidak ditemukan
          </p>
          <Link
            href="/orders"
            className="bg-[#004e2f] text-white font-bold text-[14px] px-[20px] py-[12px] rounded-[16px]"
          >
            Kembali ke Riwayat
          </Link>
        </main>
      </MobileShell>
    );
  }

  return (
    <MobileShell className="bg-[#f4f7f5]">
      <header className="sticky top-0 z-20 bg-[#004e2f] flex items-center gap-[12px] px-[16px] pt-[14px] pb-[12px]">
        <button
          type="button"
          onClick={() => router.push("/orders")}
          aria-label="Kembali ke riwayat"
          className="bg-white/15 hover:bg-white/25 flex items-center justify-center rounded-full w-[38px] h-[38px] cursor-pointer transition-colors shrink-0 text-white"
        >
          <ArrowLeft className="w-[19px] h-[19px]" />
        </button>
        <h1 className="font-bold text-[19px] leading-[26px] text-white">
          Preview Order Notes
        </h1>
      </header>

      <main className="flex-1 px-[16px] py-[16px] flex flex-col gap-[12px]">
        <ReceiptCard order={order} />

        {statusMessage && (
          <div className="bg-[#e6f4ed] text-[#004e2f] text-[12px] font-semibold text-center px-[12px] py-[8px] rounded-[12px]">
            {statusMessage}
          </div>
        )}
      </main>

      <footer className="sticky bottom-0 z-20 bg-white border-t border-[#e5ece8] px-[16px] pt-[12px] pb-[14px] shadow-[0px_-4px_16px_rgba(0,78,47,0.08)] flex flex-col gap-[8px]">
        <button
          type="button"
          disabled={Boolean(isProcessing)}
          onClick={handleReshare}
          className="w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center gap-[8px] cursor-pointer transition-colors"
        >
          <Share2 className="w-[16px] h-[16px]" />
          <span>
            {isProcessing === "share"
              ? "Memproses Struk..."
              : "Kirim Ulang ke WhatsApp"}
          </span>
        </button>
        <button
          type="button"
          disabled={Boolean(isProcessing)}
          onClick={handleDownload}
          className="w-full h-[44px] bg-[#fef6e0] hover:bg-[#fdebb5] disabled:opacity-70 text-[#004e2f] font-bold text-[14px] leading-[20px] rounded-[14px] flex items-center justify-center gap-[8px] cursor-pointer transition-colors"
        >
          <Download className="w-[16px] h-[16px]" />
          <span>
            {isProcessing === "download"
              ? "Mengunduh PNG..."
              : "Download Gambar Struk"}
          </span>
        </button>
      </footer>

      <HiddenReceiptTemplate order={order} receiptRef={receiptRef} />

      <ShareFallbackModal
        isOpen={Boolean(fallbackData)}
        orderId={order.orderId}
        summaryText={fallbackModalDataOrEmpty(fallbackData)}
        ownerPhone={storeSettings.owner_wa_phone}
        copiedImage={fallbackData?.copiedImage}
        onClose={() => setFallbackData(null)}
        onGoToOrders={() => {
          setFallbackData(null);
          router.push("/orders");
        }}
      />
    </MobileShell>
  );
}

function fallbackModalDataOrEmpty(
  data: { summaryText: string; copiedImage: boolean } | null
): string {
  return data?.summaryText || "";
}

export default function OrderReceiptPreviewPage() {
  return (
    <Suspense fallback={<OrderReceiptSkeleton />}>
      <OrderReceiptPreviewContent />
    </Suspense>
  );
}
