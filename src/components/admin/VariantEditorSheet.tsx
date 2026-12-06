"use client";

import React, { useState } from "react";
import { Check, Info, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import {
  createVariantGroup,
  updateVariantGroup,
} from "@/lib/catalog-service";
import type {
  VariantGroup,
  VariantOption,
  VariantSelectionType,
} from "@/types";

interface VariantEditorSheetProps {
  isOpen: boolean;
  initialGroup?: VariantGroup | null;
  affectedProductCount?: number;
  onClose: () => void;
  onSaved: (savedGroup: VariantGroup, isNew: boolean) => Promise<void> | void;
}

interface DraftOption {
  id: string;
  name: string;
  priceDeltaStr: string;
  is_available: boolean;
}

function makeEmptyOption(idx = 0): DraftOption {
  return {
    id: `opt-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    name: "",
    priceDeltaStr: "0",
    is_available: true,
  };
}

export function VariantEditorSheet({
  isOpen,
  initialGroup,
  affectedProductCount = 0,
  onClose,
  onSaved,
}: VariantEditorSheetProps) {
  const isEdit = Boolean(initialGroup);

  const [name, setName] = useState(initialGroup?.name || "");
  const [selectionType, setSelectionType] = useState<VariantSelectionType>(
    initialGroup?.selection_type || "single"
  );
  const [isRequired, setIsRequired] = useState<boolean>(
    initialGroup ? initialGroup.is_required : false
  );
  const [maxSelectStr, setMaxSelectStr] = useState<string>(
    initialGroup?.max_select ? String(initialGroup.max_select) : ""
  );
  const [options, setOptions] = useState<DraftOption[]>(() => {
    if (initialGroup && initialGroup.options.length > 0) {
      return initialGroup.options.map((o) => ({
        id: o.id,
        name: o.name,
        priceDeltaStr: String(o.price_delta),
        is_available: o.is_available,
      }));
    }
    return [makeEmptyOption(0), makeEmptyOption(1)];
  });

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleOptionChange = (
    idx: number,
    patch: Partial<DraftOption>
  ) => {
    setOptions((prev) =>
      prev.map((opt, i) => (i === idx ? { ...opt, ...patch } : opt))
    );
    setErrorMsg(null);
  };

  const handleAddOptionRow = () => {
    setOptions((prev) => [...prev, makeEmptyOption(prev.length)]);
  };

  const handleRemoveOptionRow = (idx: number) => {
    if (options.length <= 1) return;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedOptions: VariantOption[] = options
      .map((o) => {
        const cleanedPrice = o.priceDeltaStr.replace(/[^0-9]/g, "");
        return {
          id: o.id,
          name: o.name.trim(),
          price_delta: cleanedPrice ? Number.parseInt(cleanedPrice, 10) : 0,
          is_available: o.is_available,
        };
      })
      .filter((o) => o.name.length > 0);

    if (!name.trim()) {
      setErrorMsg("Nama grup varian wajib diisi (contoh: Level Pedas).");
      return;
    }
    if (parsedOptions.length === 0) {
      setErrorMsg("Isi minimal 1 nama opsi varian.");
      return;
    }

    const parsedMax =
      selectionType === "multiple" && maxSelectStr.trim()
        ? Number.parseInt(maxSelectStr.replace(/[^0-9]/g, ""), 10)
        : null;

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        selection_type: selectionType,
        is_required: isRequired,
        max_select: parsedMax && parsedMax > 0 ? parsedMax : null,
        options: parsedOptions,
      };

      const saved =
        isEdit && initialGroup
          ? await updateVariantGroup(initialGroup.id, payload)
          : await createVariantGroup(payload);

      await onSaved(saved, !isEdit);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan template varian."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#0d1f16]/65">
      <div className="w-full max-w-[480px] bg-white rounded-t-[24px] sm:rounded-[24px] px-[16px] pt-[12px] pb-[20px] shadow-[0px_-8px_32px_rgba(0,0,0,0.22)] max-h-[90dvh] flex flex-col gap-[12px]">
        <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto shrink-0 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-[8px] shrink-0">
          <div className="flex items-center gap-[9px] min-w-0">
            <div className="w-[36px] h-[36px] rounded-full bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-[17px] h-[17px]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-[17px] leading-[22px] text-[#1a2420] truncate">
                {isEdit ? "Edit Template Varian" : "Buat Template Varian Baru"}
              </h2>
              <p className="text-[11px] text-[#6b7b73]">
                {isEdit
                  ? "Perubahan langsung tersinkron ke semua menu"
                  : "Wajib tersimpan sebagai template reusable"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-[34px] h-[34px] rounded-full bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-[18px] h-[18px] text-[#1a2420]" />
          </button>
        </div>

        {/* Reusable Notice Banner */}
        <div className="bg-[#fef6e0] border border-[#f8df9b] rounded-[12px] px-[12px] py-[8px] flex items-start gap-[8px] shrink-0">
          <Info className="w-[15px] h-[15px] text-[#8c5a00] shrink-0 mt-[1px]" />
          <p className="text-[11px] leading-[15px] text-[#7c4d00]">
            {isEdit
              ? affectedProductCount > 0
                ? `Template ini sedang dipakai di ${affectedProductCount} menu. Semua perubahan akan otomatis berlaku pada menu-menu tersebut.`
                : "Setiap perubahan pada template ini akan langsung berlaku ke semua menu yang menggunakannya."
              : "Varian baru yang kamu buat di sini otomatis tersimpan sebagai template reusable sehingga bisa langsung dipakai ulang di menu lain."}
          </p>
        </div>

        {/* Form Body */}
        <form
          id="variant-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto flex flex-col gap-[12px] pr-[2px]"
        >
          {/* Nama Grup */}
          <div className="flex flex-col gap-[5px]">
            <label className="font-semibold text-[12px] text-[#1a2420]">
              Nama Grup Varian *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Contoh: Level Pedas, Extra Topping, Ukuran"
              className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[12px] py-[10px] rounded-[12px] text-[13px] text-[#1a2420]"
            />
          </div>

          {/* Tipe Pilihan & Wajib */}
          <div className="grid grid-cols-2 gap-[8px]">
            <button
              type="button"
              onClick={() => setSelectionType("single")}
              className={`px-[10px] py-[9px] rounded-[12px] border text-[12px] font-bold cursor-pointer transition-colors ${
                selectionType === "single"
                  ? "bg-[#e6f4ed] border-[#004e2f] text-[#004e2f]"
                  : "bg-[#f9fbfa] border-[#dde5e0] text-[#6b7b73]"
              }`}
            >
              Pilih 1 (Single)
            </button>
            <button
              type="button"
              onClick={() => setSelectionType("multiple")}
              className={`px-[10px] py-[9px] rounded-[12px] border text-[12px] font-bold cursor-pointer transition-colors ${
                selectionType === "multiple"
                  ? "bg-[#e6f4ed] border-[#004e2f] text-[#004e2f]"
                  : "bg-[#f9fbfa] border-[#dde5e0] text-[#6b7b73]"
              }`}
            >
              Pilih Banyak (Multi)
            </button>
          </div>

          <div className="flex items-center justify-between gap-[10px] bg-[#f9fbfa] border border-[#e5ece8] rounded-[12px] px-[12px] py-[10px]">
            <label className="flex items-center gap-[8px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                className="w-[16px] h-[16px] accent-[#004e2f] rounded cursor-pointer"
              />
              <span className="text-[12px] font-semibold text-[#1a2420]">
                Wajib dipilih pembeli
              </span>
            </label>

            {selectionType === "multiple" && (
              <div className="flex items-center gap-[6px]">
                <span className="text-[11px] text-[#6b7b73]">Maks:</span>
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={maxSelectStr}
                  onChange={(e) => setMaxSelectStr(e.target.value)}
                  placeholder="Bebas"
                  className="w-[62px] bg-white border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[8px] py-[4px] rounded-[8px] text-[12px] text-[#1a2420] text-center"
                />
              </div>
            )}
          </div>

          {/* Daftar Opsi Varian */}
          <div className="flex flex-col gap-[8px]">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[12px] text-[#1a2420]">
                Daftar Pilihan Opsi *
              </label>
              <button
                type="button"
                onClick={handleAddOptionRow}
                className="text-[11px] font-bold text-[#004e2f] bg-[#e6f4ed] hover:bg-[#d3ecdf] px-[10px] py-[4px] rounded-full flex items-center gap-[4px] cursor-pointer"
              >
                <Plus className="w-[12px] h-[12px]" />
                <span>Tambah Opsi</span>
              </button>
            </div>

            <div className="flex flex-col gap-[8px]">
              {options.map((opt, idx) => (
                <div
                  key={opt.id}
                  className="bg-[#f9fbfa] border border-[#e5ece8] rounded-[12px] p-[10px] flex flex-col gap-[8px]"
                >
                  <div className="flex items-center gap-[6px]">
                    <input
                      type="text"
                      value={opt.name}
                      onChange={(e) =>
                        handleOptionChange(idx, { name: e.target.value })
                      }
                      placeholder={`Nama opsi ${idx + 1} (misal: Pedas Sedang)`}
                      className="flex-1 min-w-0 bg-white border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[10px] py-[8px] rounded-[10px] text-[12px] text-[#1a2420]"
                    />
                    <div className="relative w-[96px] shrink-0">
                      <span className="absolute left-[8px] top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#6b7b73]">
                        +Rp
                      </span>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={opt.priceDeltaStr}
                        onChange={(e) =>
                          handleOptionChange(idx, {
                            priceDeltaStr: e.target.value,
                          })
                        }
                        aria-label="Tambahan harga"
                        className="w-full bg-white border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none pl-[32px] pr-[8px] py-[8px] rounded-[10px] text-[12px] font-semibold text-[#004e2f]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={options.length <= 1}
                      onClick={() => handleRemoveOptionRow(idx)}
                      aria-label="Hapus opsi"
                      className="w-[30px] h-[30px] rounded-[8px] bg-white border border-[#e5ece8] hover:bg-[#fef2f2] text-[#94a39c] hover:text-[#dc2626] disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <Trash2 className="w-[14px] h-[14px]" />
                    </button>
                  </div>

                  <label className="flex items-center gap-[6px] text-[11px] text-[#6b7b73] cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={opt.is_available}
                      onChange={(e) =>
                        handleOptionChange(idx, {
                          is_available: e.target.checked,
                        })
                      }
                      className="w-[14px] h-[14px] accent-[#004e2f] cursor-pointer"
                    />
                    <span>
                      {opt.is_available ? "Opsi tersedia" : "Opsi habis"}
                    </span>
                  </label>
                </div>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[12px] px-[12px] py-[8px] text-[12px] font-medium">
              {errorMsg}
            </div>
          )}
        </form>

        {/* Footer CTA */}
        <div className="pt-[4px] shrink-0">
          <button
            type="submit"
            form="variant-editor-form"
            disabled={isSaving}
            className="w-full h-[46px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] rounded-[14px] flex items-center justify-center gap-[6px] cursor-pointer transition-colors"
          >
            <Check className="w-[17px] h-[17px]" />
            <span>
              {isSaving
                ? "Menyimpan Template..."
                : isEdit
                  ? "Simpan Perubahan Template"
                  : "Simpan sebagai Template Varian"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
