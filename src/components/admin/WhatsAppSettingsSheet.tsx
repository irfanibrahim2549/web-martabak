"use client";

import React, { useMemo, useState } from "react";
import { Check, MessageCircle, X } from "lucide-react";
import { updateStoreSettings } from "@/lib/catalog-service";
import { normalizeWhatsAppInput } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types";

interface WhatsAppSettingsSheetProps {
  isOpen: boolean;
  currentSettings: StoreSettings;
  onClose: () => void;
  onSaved: (nextSettings: StoreSettings) => void;
}

export function WhatsAppSettingsSheet({
  isOpen,
  currentSettings,
  onClose,
  onSaved,
}: WhatsAppSettingsSheetProps) {
  const [draftPhone, setDraftPhone] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const phoneInput = draftPhone ?? currentSettings.owner_wa_display;

  const preview = useMemo(() => {
    try {
      return normalizeWhatsAppInput(phoneInput);
    } catch {
      return null;
    }
  }, [phoneInput]);

  if (!isOpen) return null;

  const handleClose = () => {
    setDraftPhone(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const updated = await updateStoreSettings(phoneInput);
      onSaved(updated);
      setDraftPhone(null);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan nomor WhatsApp owner."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1f16]/60">
      <div className="w-full max-w-[480px] bg-white rounded-t-[24px] px-[16px] pt-[12px] pb-[24px] shadow-[0px_-8px_32px_rgba(0,0,0,0.18)] flex flex-col gap-[14px]">
        <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[10px]">
            <div className="w-[36px] h-[36px] rounded-full bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center shrink-0">
              <MessageCircle className="w-[18px] h-[18px]" />
            </div>
            <div>
              <h2 className="font-bold text-[18px] leading-[24px] text-[#1a2420]">
                Nomor WhatsApp Owner
              </h2>
              <p className="text-[12px] text-[#6b7b73]">
                Tujuan pesanan pembeli saat checkout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup"
            className="w-[34px] h-[34px] rounded-full bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center cursor-pointer"
          >
            <X className="w-[18px] h-[18px] text-[#1a2420]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-[12px]">
          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="owner-wa-input"
              className="font-semibold text-[12px] text-[#1a2420]"
            >
              Nomor WhatsApp Aktif *
            </label>
            <input
              id="owner-wa-input"
              type="tel"
              value={phoneInput}
              onChange={(e) => {
                setDraftPhone(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Contoh: 081234567890 atau 6281234567890"
              className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] font-semibold text-[#1a2420] placeholder:text-[#94a39c]"
            />
            <p className="text-[11px] text-[#6b7b73]">
              Boleh diawali <code className="font-semibold">08...</code> atau{" "}
              <code className="font-semibold">628...</code> — otomatis diformat
              untuk tautan WhatsApp.
            </p>
          </div>

          <div className="bg-[#f5f8f6] border border-[#dde5e0] rounded-[14px] px-[12px] py-[10px] flex flex-col gap-[4px]">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#6b7b73]">Tampilan di Checkout</span>
              <span className="font-bold text-[#1a2420]">
                {preview ? preview.owner_wa_display : "-"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#6b7b73]">Link Tujuan WA</span>
              <span className="font-semibold text-[#004e2f]">
                {preview ? `wa.me/${preview.owner_wa_phone}` : "Format belum valid"}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[12px] px-[12px] py-[8px] text-[12px] font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full h-[46px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] rounded-[14px] flex items-center justify-center gap-[6px] cursor-pointer transition-colors"
          >
            <Check className="w-[17px] h-[17px]" />
            <span>
              {isSaving ? "Menyimpan..." : "Simpan Nomor WhatsApp"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
