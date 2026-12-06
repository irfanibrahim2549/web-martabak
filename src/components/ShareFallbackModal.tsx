"use client";

import React from "react";
import Link from "next/link";
import { Check, Receipt, X } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface ShareFallbackModalProps {
  isOpen: boolean;
  orderId: string;
  summaryText: string;
  ownerPhone?: string;
  copiedImage?: boolean;
  onClose: () => void;
  onGoToOrders: () => void;
}

export function ShareFallbackModal({
  isOpen,
  orderId,
  summaryText,
  ownerPhone,
  copiedImage = false,
  onClose,
  onGoToOrders,
}: ShareFallbackModalProps) {
  if (!isOpen) return null;

  const waUrl = buildWhatsAppUrl(summaryText, ownerPhone);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1f16]/60 px-[16px]">
      <div className="bg-white w-full max-w-[344px] rounded-[24px] px-[18px] py-[20px] shadow-[0px_12px_32px_0px_rgba(0,0,0,0.18)] flex flex-col gap-[14px]">
        <div className="flex items-center justify-between w-full">
          <div className="bg-[#e6f4ed] flex items-center gap-[6px] px-[10px] py-[6px] rounded-full">
            <span className="bg-[#004e2f] flex items-center justify-center rounded-full w-[18px] h-[18px] shrink-0 text-white">
              <Check className="w-[11px] h-[11px] stroke-[3]" />
            </span>
            <span className="font-bold text-[11px] leading-[15px] text-[#004e2f]">
              Order Notes Tersimpan
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center rounded-full w-[32px] h-[32px] cursor-pointer transition-colors"
          >
            <X className="w-[17px] h-[17px] text-[#1a2420]" />
          </button>
        </div>

        <h2 className="font-bold text-[20px] leading-[28px] text-[#1a2420]">
          Kirim Struk ke WhatsApp
        </h2>

        <div className="bg-[#f5f8f6] border border-[#e5ece8] flex items-center gap-[10px] px-[12px] py-[10px] rounded-[16px] w-full">
          <div className="w-[34px] h-[34px] rounded-[10px] bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center shrink-0">
            <Receipt className="w-[18px] h-[18px]" />
          </div>
          <div className="flex flex-col gap-[2px] min-w-0">
            <p className="font-semibold text-[12px] leading-[16px] text-[#1a2420] truncate">
              Order-Notes-{orderId}.png
            </p>
            <p className="font-medium text-[11px] leading-[15px] text-[#0d9458]">
              {copiedImage
                ? "Gambar disalin ke clipboard & terunduh otomatis"
                : "Terunduh otomatis ke perangkat"}
            </p>
          </div>
        </div>

        <p className="font-medium text-[13px] leading-[18px] text-[#6b7b73]">
          {copiedImage
            ? "Di WhatsApp Desktop/Web, langsung tekan Ctrl+V (Tempel) di kolom chat untuk melampirkan gambar Order Notes bersama teks pesanan."
            : "Gambar Order Notes telah terunduh otomatis. Silakan lampirkan gambar tersebut di chat WhatsApp yang terbuka."}
        </p>

        <div className="flex flex-col gap-[10px] w-full">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] leading-[20px] h-[48px] rounded-[16px] flex items-center justify-center w-full transition-colors"
          >
            Buka WhatsApp Sekarang
          </a>
          <Link
            href="/orders"
            onClick={onGoToOrders}
            className="bg-[#fef6e0] hover:bg-[#fdebb5] text-[#004e2f] font-bold text-[14px] leading-[20px] h-[44px] rounded-[16px] flex items-center justify-center w-full transition-colors"
          >
            Lihat Riwayat Pesanan
          </Link>
        </div>
      </div>
    </div>
  );
}
