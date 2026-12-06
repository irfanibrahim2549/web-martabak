"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Receipt, Trash2 } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { formatOrderDate, formatRupiah } from "@/lib/format";
import { useVisitorStore } from "@/store/useVisitorStore";

export default function OrdersHistoryPage() {
  const router = useRouter();
  const savedOrders = useVisitorStore((s) => s.savedOrders);
  const hasHydrated = useVisitorStore((s) => s.hasHydrated);
  const removeOrderNote = useVisitorStore((s) => s.removeOrderNote);
  const clearOrders = useVisitorStore((s) => s.clearOrders);

  const [deleteTarget, setDeleteTarget] = useState<
    { type: "single"; orderId: string } | { type: "all" } | null
  >(null);

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === "single") {
      removeOrderNote(deleteTarget.orderId);
    } else {
      clearOrders();
    }
    setDeleteTarget(null);
  };

  return (
    <MobileShell>
      <header className="sticky top-0 z-20 bg-[#004e2f] flex items-center justify-between gap-[12px] px-[16px] pt-[14px] pb-[12px]">
        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={() => router.push("/")}
            aria-label="Kembali ke katalog"
            className="bg-white/15 hover:bg-white/25 flex items-center justify-center rounded-full w-[38px] h-[38px] cursor-pointer transition-colors shrink-0 text-white"
          >
            <ArrowLeft className="w-[19px] h-[19px]" />
          </button>
          <h1 className="font-bold text-[19px] leading-[26px] text-white">
            Riwayat Pesanan
          </h1>
        </div>

        {hasHydrated && savedOrders.length > 0 && (
          <button
            type="button"
            onClick={() => setDeleteTarget({ type: "all" })}
            className="text-[11px] font-bold text-[#fef2f2] hover:bg-[#dc2626] bg-white/15 px-[12px] py-[6px] rounded-full cursor-pointer transition-colors"
          >
            Hapus Semua
          </button>
        )}
      </header>

      <main className="flex-1 flex flex-col gap-[12px] px-[16px] pt-[14px] pb-[24px]">
        {!hasHydrated ? (
          <div className="flex flex-col gap-[12px] animate-pulse">
            <div className="h-[136px] bg-[#eef2ef] rounded-[20px]" />
            <div className="h-[136px] bg-[#eef2ef] rounded-[20px]" />
          </div>
        ) : savedOrders.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-[64px] gap-[10px]">
            <div className="w-[56px] h-[56px] rounded-full bg-[#e6f4ed] text-[#004e2f] flex items-center justify-center">
              <Receipt className="w-[24px] h-[24px]" />
            </div>
            <p className="font-bold text-[16px] text-[#1a2420]">
              Belum ada riwayat pesanan
            </p>
            <p className="text-[13px] text-[#6b7b73] max-w-[260px]">
              Pesanan yang sudah kamu buat akan tersimpan otomatis di perangkat
              ini.
            </p>
            <Link
              href="/"
              className="mt-[6px] bg-[#004e2f] hover:bg-[#003b23] text-white font-bold text-[14px] px-[20px] py-[12px] rounded-[16px] transition-colors"
            >
              Mulai Pesan
            </Link>
          </div>
        ) : (
          <>
            <p className="font-medium text-[12px] leading-[16px] text-[#6b7b73]">
              Tersimpan otomatis di perangkat ini ({savedOrders.length} pesanan)
            </p>

            <div className="flex flex-col gap-[12px]">
              {savedOrders.map((order, idx) => {
                const isLatest = idx === 0;
                const previewThumbs = order.items.slice(0, 3);
                return (
                  <div
                    key={order.orderId}
                    className={`bg-white flex flex-col gap-[10px] p-[14px] rounded-[20px] shadow-[0px_2px_8px_rgba(0,78,47,0.05)] transition-colors ${
                      isLatest
                        ? "border-[1.5px] border-[#004e2f]"
                        : "border border-[#dde5e0] hover:border-[#004e2f]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-[8px] w-full">
                      <Link
                        href={`/orders/detail?id=${order.orderId}`}
                        prefetch={false}
                        className="font-bold text-[12px] leading-[16px] text-[#004e2f] hover:underline"
                      >
                        #{order.orderId}
                      </Link>
                      <div className="flex items-center gap-[8px]">
                        <span className="font-medium text-[11px] leading-[15px] text-[#6b7b73]">
                          {formatOrderDate(order.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: "single",
                              orderId: order.orderId,
                            })
                          }
                          aria-label={`Hapus pesanan ${order.orderId}`}
                          title="Hapus pesanan"
                          className="w-[28px] h-[28px] rounded-[8px] bg-[#f4f7f5] hover:bg-[#fef2f2] text-[#6b7b73] hover:text-[#dc2626] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-[14px] h-[14px]" />
                        </button>
                      </div>
                    </div>

                    <Link
                      href={`/orders/detail?id=${order.orderId}`}
                      prefetch={false}
                      className="flex flex-col gap-[10px] w-full"
                    >
                      <div className="flex items-center gap-[8px] w-full">
                        {previewThumbs.map((item) => (
                          <div
                            key={`${order.orderId}-${item.cartKey || item.productId}`}
                            className="w-[40px] h-[40px] rounded-[12px] overflow-hidden bg-[#f4f7f5] shrink-0 border border-[#e5ece8]"
                          >
                            <img
                              src={
                                item.imageUrl ||
                                "/assets/products/martabak-goreng.jpg"
                              }
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                        <p className="font-semibold text-[13px] leading-[18px] text-[#1a2420] truncate">
                          {order.buyerInfo.name} • {order.totalQty} porsi
                        </p>
                      </div>

                      <div className="w-full border-t border-dashed border-[#dde5e0]" />

                      <div className="flex items-center justify-between w-full">
                        <span className="font-extrabold text-[14px] leading-[20px] text-[#004e2f]">
                          Total: {formatRupiah(order.totalAmount)}
                        </span>
                        <div className="flex items-center gap-[2px] text-[#004e2f]">
                          <span className="font-bold text-[12px] leading-[16px]">
                            Lihat Struk
                          </span>
                          <ChevronRight className="w-[16px] h-[16px]" />
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1f16]/60">
          <div className="w-full max-w-[480px] bg-white rounded-t-[24px] px-[18px] pt-[12px] pb-[24px] flex flex-col gap-[14px]">
            <div className="w-[40px] h-[4px] bg-[#dde5e0] rounded-full mx-auto" />
            <div>
              <h2 className="font-bold text-[17px] text-[#1a2420]">
                {deleteTarget.type === "all"
                  ? "Hapus Semua Riwayat Pesanan?"
                  : "Hapus Riwayat Pesanan Ini?"}
              </h2>
              <p className="text-[13px] text-[#6b7b73] mt-[4px]">
                {deleteTarget.type === "all"
                  ? `Seluruh ${savedOrders.length} pesanan yang tersimpan di perangkat ini akan dihapus.`
                  : `Pesanan #${deleteTarget.orderId} akan dihapus dari riwayat perangkat ini.`}
              </p>
            </div>
            <div className="flex gap-[10px]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-[44px] bg-[#f4f7f5] text-[#1a2420] font-bold text-[13px] rounded-[14px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 h-[44px] bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-[13px] rounded-[14px] cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
