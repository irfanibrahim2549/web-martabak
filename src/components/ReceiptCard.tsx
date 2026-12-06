import React from "react";
import { BrandLogo } from "./BrandLogo";
import { formatOrderDate, formatRupiah } from "@/lib/format";
import type { OrderNote } from "@/types";

interface ReceiptCardProps {
  order: OrderNote;
  isExport?: boolean;
}

export function ReceiptCard({ order, isExport = false }: ReceiptCardProps) {
  const addressText = order.buyerInfo.address?.trim();
  const notesText = order.buyerInfo.notes?.trim();

  return (
    <div
      className={`bg-white border border-[#dde5e0] flex flex-col rounded-[20px] overflow-hidden ${
        isExport
          ? "w-[420px] shadow-none"
          : "w-full shadow-[0px_2px_10px_0px_rgba(0,78,47,0.06)]"
      }`}
    >
      {/* Brand Header Struk (Hijau MANTAB + Logo Asli) */}
      <div className="bg-[#004e2f] px-[18px] py-[14px] flex items-center justify-between gap-[10px]">
        <BrandLogo variant="on-dark" height={34} />
        <div className="flex flex-col items-end gap-[2px] whitespace-nowrap">
          <span className="font-bold text-[12px] leading-[16px] text-[#fbab17]">
            #{order.orderId}
          </span>
          <span className="font-medium text-[10px] leading-[14px] text-white/80">
            {formatOrderDate(order.createdAt)}
          </span>
        </div>
      </div>

      {/* Body Struk */}
      <div className="flex flex-col gap-[12px] p-[18px]">
        {/* Info Pembeli */}
        <div className="bg-[#f5f8f6] border border-[#e5ece8] flex flex-col gap-[3px] px-[12px] py-[10px] rounded-[12px] w-full">
          <p className="font-bold text-[12px] leading-[16px] text-[#1a2420]">
            Pembeli: {order.buyerInfo.name}
          </p>
          <p className="font-medium text-[11px] leading-[15px] text-[#6b7b73]">
            No. WA: {order.buyerInfo.phone}
          </p>
          <p className="font-medium text-[11px] leading-[15px] text-[#6b7b73] break-words">
            Alamat: {addressText || "-"}
          </p>
          <p className="font-medium text-[11px] leading-[15px] text-[#6b7b73] break-words">
            Catatan: {notesText || "-"}
          </p>
        </div>

        {/* Daftar Item */}
        <div className="flex flex-col gap-[12px] w-full">
          {order.items.map((item) => (
            <div
              key={item.cartKey || `${item.productId}-${item.sku}`}
              className="flex items-start gap-[10px] w-full"
            >
              <div className="w-[42px] h-[42px] rounded-[12px] overflow-hidden bg-[#f4f7f5] shrink-0 border border-[#e5ece8]">
                <img
                  src={
                    item.imageUrl || "/assets/products/martabak-goreng.jpg"
                  }
                  alt={item.name}
                  width={42}
                  height={42}
                  crossOrigin="anonymous"
                  className="w-full h-full object-cover block"
                />
              </div>
              <div className="flex flex-col gap-[2px] flex-1 min-w-0">
                <p className="font-semibold text-[12px] leading-[16px] text-[#1a2420] break-words">
                  {item.name}
                </p>
                {item.selectedVariants && item.selectedVariants.length > 0 && (
                  <p className="font-medium text-[10px] leading-[14px] text-[#004e2f] break-words">
                    {item.selectedVariants
                      .map((v) =>
                        v.priceDelta > 0
                          ? `${v.optionName} (+${formatRupiah(v.priceDelta)})`
                          : v.optionName
                      )
                      .join(" • ")}
                  </p>
                )}
                <p className="font-medium text-[11px] leading-[15px] text-[#94a39c]">
                  [{item.sku}] • x{item.qty}
                </p>
              </div>
              <span className="font-bold text-[12px] leading-[16px] text-[#1a2420] whitespace-nowrap shrink-0">
                {formatRupiah(item.unitPrice * item.qty)}
              </span>
            </div>
          ))}
        </div>

        {/* Dashed Divider */}
        <div className="w-full border-t border-dashed border-[#d8e2dc]" />

        {/* Total Qty */}
        <div className="flex items-center justify-between w-full text-[11px] leading-[15px]">
          <span className="font-medium text-[#6b7b73]">Total Item</span>
          <span className="font-semibold text-[#1a2420]">
            {order.totalQty} porsi
          </span>
        </div>

        {/* Grand Total */}
        <div className="flex items-center justify-between w-full bg-[#fef6e0] px-[12px] py-[10px] rounded-[12px]">
          <span className="font-bold text-[12px] leading-[16px] text-[#1a2420]">
            TOTAL PEMBAYARAN
          </span>
          <span className="font-extrabold text-[18px] leading-[24px] text-[#004e2f]">
            {formatRupiah(order.totalAmount)}
          </span>
        </div>

        {/* Footer Note */}
        <p className="font-medium text-[11px] leading-[15px] text-[#6b7b73] text-center pt-[2px]">
          Mohon tunggu konfirmasi pesanan &amp; estimasi siap dari admin
        </p>
      </div>
    </div>
  );
}
