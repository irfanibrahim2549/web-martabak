"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Pencil,
  Plus,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { ImageCropSheet } from "@/components/admin/ImageCropSheet";
import { VariantEditorSheet } from "@/components/admin/VariantEditorSheet";
import {
  compressAndUploadProductImages,
  computeNextSkuPreview,
  createProduct,
  fetchCategories,
  fetchProducts,
  fetchVariantGroups,
  updateProduct,
} from "@/lib/catalog-service";
import { formatRupiah } from "@/lib/format";
import type { Category, Product, VariantGroup } from "@/types";

interface ProductFormProps {
  mode: "create" | "edit";
  initialProduct?: Product | null;
}

export function ProductForm({ mode, initialProduct }: ProductFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stockInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [variantGroups, setVariantGroups] = useState<VariantGroup[]>([]);
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);

  const [name, setName] = useState(initialProduct?.name || "");
  const [description, setDescription] = useState(
    initialProduct?.description || ""
  );
  const [priceStr, setPriceStr] = useState(
    initialProduct ? String(initialProduct.price) : ""
  );
  const [stockStr, setStockStr] = useState(
    initialProduct ? String(initialProduct.stock) : "20"
  );
  const [isOutOfStock, setIsOutOfStock] = useState<boolean>(
    initialProduct
      ? !initialProduct.is_available || initialProduct.stock <= 0
      : false
  );
  const [categoryId, setCategoryId] = useState(
    initialProduct?.category_id || ""
  );
  const [images, setImages] = useState<string[]>(initialProduct?.images || []);
  const [removedOriginalImages, setRemovedOriginalImages] = useState<string[]>(
    []
  );
  const [selectedVariantGroupIds, setSelectedVariantGroupIds] = useState<
    string[]
  >(initialProduct?.variant_group_ids || []);

  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [cropTotalCount, setCropTotalCount] = useState<number>(0);

  // Inline reusable variant editor modal state
  const [variantEditor, setVariantEditor] = useState<{
    open: boolean;
    group: VariantGroup | null;
    affectedCount: number;
  }>({ open: false, group: null, affectedCount: 0 });

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoadingMeta(true);
      try {
        const [cats, prods, vgs] = await Promise.all([
          fetchCategories(),
          fetchProducts(),
          fetchVariantGroups(),
        ]);
        if (!active) return;
        setCategories(cats);
        setAllProducts(prods);
        setVariantGroups(vgs);
        if (!categoryId && cats.length > 0) {
          setCategoryId(cats[0].id);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Gagal memuat data referensi."
          );
        }
      } finally {
        if (active) setIsLoadingMeta(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [categoryId]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const skuPreview = useMemo(() => {
    if (mode === "edit" && initialProduct) {
      return initialProduct.sku;
    }
    if (!selectedCategory) return "---";
    return computeNextSkuPreview(selectedCategory.prefix, allProducts);
  }, [mode, initialProduct, selectedCategory, allProducts]);

  const numericPrice = useMemo(() => {
    const cleaned = priceStr.replace(/[^0-9]/g, "");
    return cleaned ? Number.parseInt(cleaned, 10) : 0;
  }, [priceStr]);

  const numericStock = useMemo(() => {
    const cleaned = stockStr.replace(/[^0-9]/g, "");
    return cleaned ? Number.parseInt(cleaned, 10) : 0;
  }, [stockStr]);

  const handleStockInputChange = (raw: string) => {
    setStockStr(raw);
    const cleaned = raw.replace(/[^0-9]/g, "");
    const val = cleaned ? Number.parseInt(cleaned, 10) : 0;
    if (val === 0) {
      setIsOutOfStock(true);
    } else if (isOutOfStock) {
      setIsOutOfStock(false);
    }
  };

  const handleOutOfStockToggle = (checked: boolean) => {
    setIsOutOfStock(checked);
    if (!checked && numericStock === 0) {
      setStockStr("10");
      setTimeout(() => stockInputRef.current?.focus(), 0);
    }
  };

  const toggleVariantSelection = (vgId: string) => {
    setSelectedVariantGroupIds((prev) =>
      prev.includes(vgId) ? prev.filter((id) => id !== vgId) : [...prev, vgId]
    );
  };

  const handleVariantSaved = async (saved: VariantGroup, isNew: boolean) => {
    const freshVgs = await fetchVariantGroups();
    setVariantGroups(freshVgs);
    if (isNew) {
      // Nambah varian baru otomatis tersimpan sebagai template & langsung dipasang ke produk ini
      setSelectedVariantGroupIds((prev) =>
        prev.includes(saved.id) ? prev : [...prev, saved.id]
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = 5 - images.length;
    if (remainingSlots <= 0) {
      setErrorMsg("Maksimal 5 foto per menu.");
      return;
    }

    const selected = files.slice(0, remainingSlots);
    setErrorMsg(null);
    setCropQueue(selected);
    setCropTotalCount(selected.length);
  };

  const advanceCropQueue = () => {
    setCropQueue((prev) => {
      const next = prev.slice(1);
      if (next.length === 0) setCropTotalCount(0);
      return next;
    });
  };

  const handleConfirmCrop = async (croppedFile: File) => {
    setErrorMsg(null);
    setIsUploading(true);
    try {
      const uploadedUrls = await compressAndUploadProductImages([croppedFile]);
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 5));
      advanceCropQueue();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengunggah foto."
      );
      throw err;
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = (index: number) => {
    const targetUrl = images[index];
    setImages((prev) => prev.filter((_, i) => i !== index));

    if (
      mode === "edit" &&
      initialProduct?.images.includes(targetUrl) &&
      !removedOriginalImages.includes(targetUrl)
    ) {
      setRemovedOriginalImages((prev) => [...prev, targetUrl]);
    }
  };

  const handleMakeCover = (index: number) => {
    if (index === 0) return;
    setImages((prev) => {
      const target = prev[index];
      const rest = prev.filter((_, i) => i !== index);
      return [target, ...rest];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Nama menu wajib diisi.");
      return;
    }
    if (numericPrice <= 0) {
      setErrorMsg("Harga menu harus lebih dari 0.");
      return;
    }
    if (!categoryId) {
      setErrorMsg("Pilih kategori menu terlebih dahulu.");
      return;
    }
    if (images.length === 0) {
      setErrorMsg("Unggah minimal 1 foto menu.");
      return;
    }

    const finalStock = isOutOfStock ? 0 : numericStock;
    const finalAvailable = !isOutOfStock && finalStock > 0;

    setIsSaving(true);
    try {
      const payload = {
        name,
        description,
        price: numericPrice,
        stock: finalStock,
        is_available: finalAvailable,
        category_id: categoryId,
        images,
        variant_group_ids: selectedVariantGroupIds,
      };

      if (mode === "create") {
        await createProduct(payload);
      } else if (initialProduct) {
        await updateProduct(initialProduct.id, payload, removedOriginalImages);
      }
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan menu."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MobileShell>
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-[#004e2f] flex items-center gap-[12px] px-[16px] pt-[14px] pb-[12px]">
        <button
          type="button"
          onClick={() => router.push("/admin")}
          aria-label="Kembali ke dashboard"
          className="w-[38px] h-[38px] rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors text-white"
        >
          <ArrowLeft className="w-[18px] h-[18px]" />
        </button>
        <h1 className="font-bold text-[18px] leading-[24px] text-white">
          {mode === "create" ? "Tambah Menu Baru" : "Edit Menu"}
        </h1>
      </header>

      <form
        id="product-form"
        onSubmit={handleSubmit}
        className="flex-1 px-[16px] py-[16px] flex flex-col gap-[16px]"
      >
        {/* Multi-Photo Upload */}
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-[12px] text-[#1a2420]">
              Foto Menu (Maks. 5 Foto) *
            </label>
            <span className="text-[11px] text-[#6b7b73]">
              {images.length}/5 • WebP &lt;150KB
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="grid grid-cols-3 gap-[10px]">
            {images.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className={`relative aspect-square rounded-[16px] overflow-hidden bg-[#f4f7f5] border ${
                  idx === 0
                    ? "border-2 border-[#004e2f]"
                    : "border-[#dde5e0]"
                }`}
              >
                <img
                  src={url}
                  alt={`Foto ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                {idx === 0 ? (
                  <span className="absolute bottom-[6px] left-[6px] bg-[#004e2f] text-[#fbab17] text-[10px] font-bold px-[7px] py-[2px] rounded-full">
                    Cover
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMakeCover(idx)}
                    title="Jadikan foto utama"
                    className="absolute bottom-[6px] left-[6px] bg-[#1a2420]/75 text-white text-[10px] font-semibold px-[6px] py-[2px] rounded-full flex items-center gap-[3px] cursor-pointer"
                  >
                    <Star className="w-[10px] h-[10px]" />
                    <span>Cover</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  aria-label="Hapus foto"
                  className="absolute top-[6px] right-[6px] w-[22px] h-[22px] rounded-full bg-[#1a2420]/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-[12px] h-[12px]" />
                </button>
              </div>
            ))}

            {images.length < 5 && (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square rounded-[16px] border-2 border-dashed border-[#cfd9d3] hover:border-[#004e2f] bg-[#f8faf9] flex flex-col items-center justify-center gap-[4px] text-[#6b7b73] hover:text-[#004e2f] cursor-pointer transition-colors"
              >
                {isUploading ? (
                  <span className="w-[20px] h-[20px] border-2 border-[#004e2f] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <ImagePlus className="w-[22px] h-[22px]" />
                )}
                <span className="text-[11px] font-semibold">
                  {isUploading ? "Kompres..." : "+ Foto"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Pilih Kategori + Preview SKU Otomatis */}
        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center justify-between gap-[8px]">
            <label className="font-semibold text-[12px] text-[#1a2420]">
              Kategori *
            </label>
            <span className="bg-[#e6f4ed] text-[#004e2f] font-bold text-[11px] px-[10px] py-[3px] rounded-full">
              {mode === "create"
                ? `SKU otomatis: ${skuPreview}`
                : `SKU: ${skuPreview}`}
            </span>
          </div>

          {isLoadingMeta ? (
            <div className="h-[40px] bg-[#eef2ef] rounded-[14px] animate-pulse" />
          ) : (
            <div className="flex flex-wrap gap-[8px]">
              {categories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`px-[12px] py-[7px] rounded-full text-[12px] cursor-pointer transition-colors ${
                      selected
                        ? "bg-[#004e2f] text-white font-semibold"
                        : "bg-[#f3f6f4] text-[#1a2420] font-medium hover:bg-[#e5ece8]"
                    }`}
                  >
                    {cat.name} ({cat.prefix})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Nama Menu */}
        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="product-name"
            className="font-semibold text-[12px] text-[#1a2420]"
          >
            Nama Menu *
          </label>
          <input
            id="product-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Martabak Goreng Isian Mie + Gajeh"
            className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] text-[#1a2420] placeholder:text-[#94a39c]"
          />
        </div>

        {/* Deskripsi Menu */}
        <div className="flex flex-col gap-[6px]">
          <label
            htmlFor="product-description"
            className="font-semibold text-[12px] text-[#1a2420]"
          >
            Deskripsi Menu
          </label>
          <textarea
            id="product-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan isian, rasa, porsi, atau keunggulan menu martabak ini..."
            className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[11px] rounded-[14px] text-[13px] leading-[19px] text-[#1a2420] placeholder:text-[#94a39c] resize-none"
          />
        </div>

        {/* Harga */}
        <div className="flex flex-col gap-[6px]">
          <div className="flex items-center justify-between">
            <label
              htmlFor="product-price"
              className="font-semibold text-[12px] text-[#1a2420]"
            >
              Harga Dasar (Rupiah) *
            </label>
            {numericPrice > 0 && (
              <span className="text-[11px] font-bold text-[#004e2f]">
                {formatRupiah(numericPrice)}
              </span>
            )}
          </div>
          <input
            id="product-price"
            type="number"
            inputMode="numeric"
            min={0}
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            placeholder="Contoh: 12000"
            className="bg-[#f9fbfa] border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none px-[14px] py-[12px] rounded-[14px] text-[14px] text-[#1a2420] placeholder:text-[#94a39c]"
          />
        </div>

        {/* Input Stok & Checkbox Stok Habis */}
        <div className="bg-[#f5f8f6] border border-[#dde5e0] rounded-[16px] p-[14px] flex flex-col gap-[12px]">
          <div className="flex items-center justify-between gap-[8px]">
            <label
              htmlFor="product-stock"
              className="font-bold text-[13px] text-[#1a2420]"
            >
              Stok Menu (Porsi)
            </label>
            <span
              className={`text-[11px] font-bold px-[9px] py-[3px] rounded-full ${
                isOutOfStock || numericStock <= 0
                  ? "bg-[#fef2f2] text-[#dc2626]"
                  : "bg-[#e6f4ed] text-[#004e2f]"
              }`}
            >
              {isOutOfStock || numericStock <= 0
                ? "Stok Habis"
                : `Ready (${numericStock} porsi)`}
            </span>
          </div>

          <input
            ref={stockInputRef}
            id="product-stock"
            type="number"
            inputMode="numeric"
            min={0}
            disabled={isOutOfStock}
            value={isOutOfStock ? "0" : stockStr}
            onChange={(e) => handleStockInputChange(e.target.value)}
            placeholder="Masukkan jumlah stok tersedia, misal: 25"
            className="bg-white border border-[#dde5e0] focus:border-[#004e2f] focus:outline-none disabled:bg-[#eef2ef] disabled:text-[#94a39c] px-[14px] py-[11px] rounded-[12px] text-[14px] font-semibold text-[#1a2420]"
          />

          <label className="flex items-center gap-[10px] bg-white border border-[#e5ece8] rounded-[12px] px-[12px] py-[10px] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isOutOfStock}
              onChange={(e) => handleOutOfStockToggle(e.target.checked)}
              className="w-[18px] h-[18px] accent-[#dc2626] rounded cursor-pointer shrink-0"
            />
            <div className="flex flex-col">
              <span className="font-bold text-[12.5px] text-[#1a2420]">
                Tandai Stok Habis
              </span>
              <span className="text-[11px] text-[#6b7b73]">
                Centang jika menu sedang kosong agar tidak bisa dipesan pembeli
              </span>
            </div>
          </label>
        </div>

        {/* Varian Menu (Reusable Templates) */}
        <div className="bg-[#f5f8f6] border border-[#dde5e0] rounded-[16px] p-[14px] flex flex-col gap-[10px]">
          <div className="flex items-center justify-between gap-[8px]">
            <div className="flex items-center gap-[6px]">
              <SlidersHorizontal className="w-[15px] h-[15px] text-[#004e2f]" />
              <span className="font-bold text-[13px] text-[#1a2420]">
                Varian Menu (Template Reusable)
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setVariantEditor({ open: true, group: null, affectedCount: 0 })
              }
              className="bg-[#fbab17] hover:bg-[#e59609] text-[#1a2420] font-bold text-[11px] px-[10px] py-[5px] rounded-full flex items-center gap-[4px] cursor-pointer transition-colors"
            >
              <Plus className="w-[13px] h-[13px]" />
              <span>Varian Baru</span>
            </button>
          </div>

          <p className="text-[11px] leading-[16px] text-[#6b7b73]">
            Pilih template varian yang ingin dipakai menu ini. Mengedit template
            akan otomatis memperbarui semua menu yang memakainya, dan varian baru
            otomatis tersimpan sebagai template.
          </p>

          {variantGroups.length === 0 ? (
            <div className="bg-white border border-dashed border-[#cfd9d3] rounded-[12px] p-[12px] text-center text-[12px] text-[#6b7b73]">
              Belum ada template varian. Klik <strong>+ Varian Baru</strong>{" "}
              untuk membuat.
            </div>
          ) : (
            <div className="flex flex-col gap-[8px]">
              {variantGroups.map((vg) => {
                const isSelected = selectedVariantGroupIds.includes(vg.id);
                const usageCount = allProducts.filter((p) =>
                  p.variant_group_ids.includes(vg.id)
                ).length;

                return (
                  <div
                    key={vg.id}
                    className={`rounded-[12px] border p-[10px] transition-colors flex items-start gap-[10px] ${
                      isSelected
                        ? "bg-white border-[#004e2f] shadow-2xs"
                        : "bg-white/75 border-[#e5ece8]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleVariantSelection(vg.id)}
                      className="flex items-start gap-[10px] flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <span
                        className={`mt-[2px] w-[18px] h-[18px] rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? "bg-[#004e2f] border-[#004e2f] text-white"
                            : "bg-white border-[#cbd5d0]"
                        }`}
                      >
                        {isSelected && (
                          <Check className="w-[12px] h-[12px] stroke-[3]" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-[5px]">
                          <span className="font-bold text-[13px] text-[#1a2420]">
                            {vg.name}
                          </span>
                          <span className="text-[10px] font-semibold bg-[#e6f4ed] text-[#004e2f] px-[6px] py-[1px] rounded-full">
                            {vg.selection_type === "single"
                              ? "Pilih 1"
                              : "Multi"}
                          </span>
                          {vg.is_required && (
                            <span className="text-[10px] font-semibold bg-[#fef6e0] text-[#8c5a00] px-[6px] py-[1px] rounded-full">
                              Wajib
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6b7b73] mt-[2px] truncate">
                          {vg.options.map((o) => o.name).join(", ")}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setVariantEditor({
                          open: true,
                          group: vg,
                          affectedCount: usageCount,
                        })
                      }
                      title="Edit template varian (berlaku ke semua menu)"
                      aria-label={`Edit template ${vg.name}`}
                      className="w-[30px] h-[30px] rounded-[9px] bg-[#f4f7f5] hover:bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Pencil className="w-[13px] h-[13px]" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] rounded-[14px] px-[12px] py-[10px] text-[12px] font-medium">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Sticky Bottom CTA */}
      <footer className="sticky bottom-0 z-20 bg-white border-t border-[#e5ece8] px-[16px] pt-[12px] pb-[14px] shadow-[0px_-4px_16px_rgba(0,78,47,0.08)]">
        <button
          type="submit"
          form="product-form"
          disabled={isSaving || isUploading}
          className="w-full h-[48px] bg-[#004e2f] hover:bg-[#003b23] disabled:opacity-70 text-white font-bold text-[14px] rounded-[14px] flex items-center justify-center cursor-pointer transition-colors"
        >
          {isSaving ? "Menyimpan Menu..." : "Simpan Menu"}
        </button>
      </footer>

      {/* Modal Crop 1:1 Foto Produk */}
      <ImageCropSheet
        key={
          cropQueue[0]
            ? `${cropQueue[0].name}-${cropQueue[0].size}-${cropQueue.length}`
            : "empty"
        }
        file={cropQueue[0] || null}
        queuePosition={
          cropTotalCount > 1
            ? {
                current: cropTotalCount - cropQueue.length + 1,
                total: cropTotalCount,
              }
            : undefined
        }
        onCancelAll={() => {
          setCropQueue([]);
          setCropTotalCount(0);
        }}
        onSkipCurrent={advanceCropQueue}
        onConfirmCrop={handleConfirmCrop}
      />

      {/* Modal Tambah / Edit Template Varian Reusable */}
      <VariantEditorSheet
        key={
          variantEditor.group?.id ||
          (variantEditor.open ? "new-inline-vg" : "closed")
        }
        isOpen={variantEditor.open}
        initialGroup={variantEditor.group}
        affectedProductCount={variantEditor.affectedCount}
        onClose={() =>
          setVariantEditor({ open: false, group: null, affectedCount: 0 })
        }
        onSaved={handleVariantSaved}
      />
    </MobileShell>
  );
}
