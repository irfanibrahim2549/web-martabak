"use client";

import React, { useState } from "react";
import { Pencil, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { VariantEditorSheet } from "./VariantEditorSheet";
import { deleteVariantGroup } from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import type { Product, VariantGroup } from "@/types";

interface VariantManagerSheetProps {
  isOpen: boolean;
  variantGroups: VariantGroup[];
  products: Product[];
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export function VariantManagerSheet({
  isOpen,
  variantGroups,
  products,
  onClose,
  onUpdated,
}: VariantManagerSheetProps) {
  const [editorState, setEditorState] = useState<{
    open: boolean;
    group: VariantGroup | null;
    affectedCount: number;
  }>({ open: false, group: null, affectedCount: 0 });
  const [confirmDelete, setConfirmDelete] = useState<VariantGroup | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const getUsageCount = (vgId: string) =>
    products.filter((p) => p.variant_group_ids.includes(vgId)).length;

  const handleDeleteConfirm = async () => {
    if (!confirmDelete || isDeleting) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteVariantGroup(confirmDelete.id);
      setConfirmDelete(null);
      await onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus template varian."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1f16]/60">
        <div className="w-full max-w-[480px] bg-white rounded-t-[24px] px-[16px] pt-[12px] pb-[24px] shadow-[0px_-8px_32px_rgba(0,0,0,0.18)] max-h-[86dvh] flex flex-col gap-[14px]">
          <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto shrink-0" />

          {/* Header */}
          <div className="flex items-center justify-between gap-[8px] shrink-0">
            <div className="flex items-center gap-[9px]">
              <div className="w-[36px] h-[36px] rounded-full bg-[#fef6e0] text-[#8c5a00] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-[17px] h-[17px]" />
              </div>
              <div>
                <h2 className="font-bold text-[18px] leading-[24px] text-[#1a2420]">
                  Template Varian Reusable
                </h2>
                <p className="text-[11px] text-[#6b7b73]">
                  Edit sekali, otomatis update di semua menu terkait
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-[34px] h-[34px] rounded-full bg-[#f4f7f5] hover:bg-[#e5ece8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-[18px] h-[18px] text-[#1a2420]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setEditorState({ open: true, group: null, affectedCount: 0 })
            }
            className="w-full h-[42px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[13px] rounded-[12px] flex items-center justify-center gap-[6px] cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-[16px] h-[16px]" />
            <span>Buat Template Varian Baru</span>
          </button>

          {errorMsg && (
            <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[12px] px-[12px] py-[8px] text-[12px] font-medium shrink-0">
              {errorMsg}
            </div>
          )}

          {/* List Template */}
          <div className="flex-1 overflow-y-auto flex flex-col gap-[10px] pr-[2px]">
            {variantGroups.length === 0 ? (
              <div className="py-[32px] text-center text-[13px] text-[#6b7b73]">
                Belum ada template varian. Klik tombol di atas untuk membuat.
              </div>
            ) : (
              variantGroups.map((vg) => {
                const usageCount = getUsageCount(vg.id);
                return (
                  <div
                    key={vg.id}
                    className="bg-[#f9fbfa] border border-[#e5ece8] rounded-[16px] p-[12px] flex flex-col gap-[8px]"
                  >
                    <div className="flex items-start justify-between gap-[8px]">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-[6px]">
                          <h3 className="font-bold text-[14px] text-[#1a2420]">
                            {vg.name}
                          </h3>
                          <span className="text-[10px] font-bold px-[7px] py-[2px] rounded-full bg-[#e6f4ed] text-[#004e2f]">
                            {vg.selection_type === "single"
                              ? "Pilih 1"
                              : "Pilih Banyak"}
                          </span>
                          {vg.is_required && (
                            <span className="text-[10px] font-bold px-[7px] py-[2px] rounded-full bg-[#fef6e0] text-[#8c5a00]">
                              Wajib
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6b7b73] mt-[2px]">
                          Dipakai di{" "}
                          <strong className="text-[#1a2420]">
                            {usageCount} menu
                          </strong>{" "}
                          • {vg.options.length} opsi
                        </p>
                      </div>

                      <div className="flex items-center gap-[4px] shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEditorState({
                              open: true,
                              group: vg,
                              affectedCount: usageCount,
                            })
                          }
                          aria-label={`Edit ${vg.name}`}
                          className="w-[30px] h-[30px] rounded-[9px] bg-white border border-[#dde5e0] hover:bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-[13px] h-[13px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(vg)}
                          aria-label={`Hapus ${vg.name}`}
                          className="w-[30px] h-[30px] rounded-[9px] bg-white border border-[#dde5e0] hover:bg-[#fef2f2] text-[#94a39c] hover:text-[#dc2626] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-[13px] h-[13px]" />
                        </button>
                      </div>
                    </div>

                    {/* Preview Opsi */}
                    <div className="flex flex-wrap gap-[5px]">
                      {vg.options.map((opt) => (
                        <span
                          key={opt.id}
                          className={`text-[11px] px-[8px] py-[3px] rounded-full border ${
                            opt.is_available
                              ? "bg-white border-[#dde5e0] text-[#1a2420]"
                              : "bg-[#f3f5f4] border-[#e5ece8] text-[#94a39c] line-through"
                          }`}
                        >
                          {opt.name}
                          {opt.price_delta > 0 && (
                            <span className="text-[#004e2f] font-semibold">
                              {" "}
                              +{formatRupiah(opt.price_delta)}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Nested Editor Sheet */}
      <VariantEditorSheet
        key={editorState.group?.id || (editorState.open ? "new-vg" : "closed")}
        isOpen={editorState.open}
        initialGroup={editorState.group}
        affectedProductCount={editorState.affectedCount}
        onClose={() =>
          setEditorState({ open: false, group: null, affectedCount: 0 })
        }
        onSaved={async () => {
          await onUpdated();
        }}
      />

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0d1f16]/65">
          <div className="w-full max-w-[480px] bg-white rounded-t-[24px] px-[18px] pt-[12px] pb-[24px] flex flex-col gap-[14px]">
            <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto" />
            <div>
              <h3 className="font-bold text-[17px] text-[#1a2420]">
                Hapus Template Varian?
              </h3>
              <p className="text-[13px] text-[#6b7b73] mt-[4px]">
                Template{" "}
                <strong className="text-[#1a2420]">{confirmDelete.name}</strong>{" "}
                akan dihapus dan dilepas dari{" "}
                <strong className="text-[#1a2420]">
                  {getUsageCount(confirmDelete.id)} menu
                </strong>{" "}
                yang menggunakannya.
              </p>
            </div>
            <div className="flex gap-[10px]">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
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
    </>
  );
}
