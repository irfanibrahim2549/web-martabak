"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  buildCartKey,
  isProductOrderable,
  type BuyerInfo,
  type CartItem,
  type OrderNote,
  type Product,
  type SelectedVariantOption,
} from "@/types";

interface AddToCartResult {
  added: boolean;
  reason?: string;
}

interface VisitorState {
  cart: CartItem[];
  savedOrders: OrderNote[];
  buyerProfile: BuyerInfo;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  addToCart: (
    product: Product,
    selectedVariants?: SelectedVariantOption[],
    qty?: number
  ) => AddToCartResult;
  updateCartItemVariant: (
    oldCartKey: string,
    product: Product,
    newSelectedVariants: SelectedVariantOption[],
    newQty: number
  ) => AddToCartResult;
  updateQty: (cartKey: string, delta: number, maxStockOverride?: number) => void;
  removeFromCart: (cartKey: string) => void;
  clearCart: () => void;
  saveOrderNote: (order: OrderNote) => void;
  removeOrderNote: (orderId: string) => void;
  clearOrders: () => void;
  setBuyerProfile: (profile: BuyerInfo) => void;
}

export const useVisitorStore = create<VisitorState>()(
  persist(
    (set, get) => ({
      cart: [],
      savedOrders: [],
      buyerProfile: {
        name: "",
        phone: "",
        address: "",
        notes: "",
      },
      hasHydrated: false,
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      addToCart: (product, selectedVariants = [], qty = 1) => {
        if (!isProductOrderable(product)) {
          return { added: false, reason: "Stok menu ini sedang habis." };
        }

        const state = get();
        const existingProductTotalQty = state.cart
          .filter((i) => i.productId === product.id)
          .reduce((acc, i) => acc + i.qty, 0);

        const safeAddQty = Math.max(1, Math.round(qty));
        if (existingProductTotalQty + safeAddQty > product.stock) {
          return {
            added: false,
            reason: `Stok tersisa hanya ${product.stock} porsi.`,
          };
        }

        const cartKey = buildCartKey(product.id, selectedVariants);
        const variantDelta = selectedVariants.reduce(
          (acc, v) => acc + (v.priceDelta || 0),
          0
        );
        const unitPrice = product.price + variantDelta;

        const existing = state.cart.find((i) => i.cartKey === cartKey);
        if (existing) {
          set({
            cart: state.cart.map((item) =>
              item.cartKey === cartKey
                ? {
                    ...item,
                    qty: item.qty + safeAddQty,
                    maxStock: product.stock,
                    unitPrice,
                    basePrice: product.price,
                  }
                : item.productId === product.id
                  ? { ...item, maxStock: product.stock }
                  : item
            ),
          });
          return { added: true };
        }

        const newItem: CartItem = {
          cartKey,
          productId: product.id,
          sku: product.sku,
          name: product.name,
          basePrice: product.price,
          unitPrice,
          imageUrl:
            product.images[0] || "/assets/products/martabak-goreng.jpg",
          selectedVariants,
          qty: safeAddQty,
          maxStock: product.stock,
        };

        set({
          cart: [
            ...state.cart.map((item) =>
              item.productId === product.id
                ? { ...item, maxStock: product.stock }
                : item
            ),
            newItem,
          ],
        });
        return { added: true };
      },
      updateCartItemVariant: (
        oldCartKey,
        product,
        newSelectedVariants,
        newQty
      ) => {
        if (!isProductOrderable(product)) {
          return { added: false, reason: "Stok menu ini sedang habis." };
        }

        const state = get();
        const oldItem = state.cart.find((i) => i.cartKey === oldCartKey);
        if (!oldItem) {
          return { added: false, reason: "Item tidak ditemukan di keranjang." };
        }

        const safeQty = Math.max(1, Math.round(newQty));
        const otherQtyForProduct = state.cart
          .filter(
            (i) => i.productId === product.id && i.cartKey !== oldCartKey
          )
          .reduce((acc, i) => acc + i.qty, 0);

        if (otherQtyForProduct + safeQty > product.stock) {
          return {
            added: false,
            reason: `Stok tersisa hanya ${product.stock} porsi.`,
          };
        }

        const newCartKey = buildCartKey(product.id, newSelectedVariants);
        const variantDelta = newSelectedVariants.reduce(
          (acc, v) => acc + (v.priceDelta || 0),
          0
        );
        const unitPrice = product.price + variantDelta;

        // Jika kombinasi varian sama dengan item lama, update langsung di tempat
        if (newCartKey === oldCartKey) {
          set({
            cart: state.cart.map((item) =>
              item.cartKey === oldCartKey
                ? {
                    ...item,
                    selectedVariants: newSelectedVariants,
                    basePrice: product.price,
                    unitPrice,
                    qty: safeQty,
                    maxStock: product.stock,
                  }
                : item.productId === product.id
                  ? { ...item, maxStock: product.stock }
                  : item
            ),
          });
          return { added: true };
        }

        // Jika kombinasi varian baru sudah ada di baris lain, gabungkan qty
        const existingTarget = state.cart.find((i) => i.cartKey === newCartKey);
        if (existingTarget) {
          set({
            cart: state.cart
              .filter((item) => item.cartKey !== oldCartKey)
              .map((item) =>
                item.cartKey === newCartKey
                  ? {
                      ...item,
                      qty: item.qty + safeQty,
                      selectedVariants: newSelectedVariants,
                      basePrice: product.price,
                      unitPrice,
                      maxStock: product.stock,
                    }
                  : item.productId === product.id
                    ? { ...item, maxStock: product.stock }
                    : item
              ),
          });
          return { added: true };
        }

        // Ganti item di posisi yang sama
        set({
          cart: state.cart.map((item) =>
            item.cartKey === oldCartKey
              ? {
                  ...item,
                  cartKey: newCartKey,
                  selectedVariants: newSelectedVariants,
                  basePrice: product.price,
                  unitPrice,
                  qty: safeQty,
                  maxStock: product.stock,
                }
              : item.productId === product.id
                ? { ...item, maxStock: product.stock }
                : item
          ),
        });
        return { added: true };
      },
      updateQty: (cartKey, delta, maxStockOverride) =>
        set((state) => {
          const target = state.cart.find((i) => i.cartKey === cartKey);
          if (!target) return state;

          if (delta > 0) {
            const limit = maxStockOverride ?? target.maxStock;
            if (limit > 0) {
              const totalForProduct = state.cart
                .filter((i) => i.productId === target.productId)
                .reduce((acc, i) => acc + i.qty, 0);
              if (totalForProduct + delta > limit) {
                return state;
              }
            }
          }

          return {
            cart: state.cart
              .map((item) =>
                item.cartKey === cartKey
                  ? {
                      ...item,
                      qty: item.qty + delta,
                      maxStock: maxStockOverride ?? item.maxStock,
                    }
                  : item
              )
              .filter((item) => item.qty > 0),
          };
        }),
      removeFromCart: (cartKey) =>
        set((state) => ({
          cart: state.cart.filter((item) => item.cartKey !== cartKey),
        })),
      clearCart: () => set({ cart: [] }),
      saveOrderNote: (order) =>
        set((state) => ({
          savedOrders: [order, ...state.savedOrders],
        })),
      removeOrderNote: (orderId) =>
        set((state) => ({
          savedOrders: state.savedOrders.filter((o) => o.orderId !== orderId),
        })),
      clearOrders: () => set({ savedOrders: [] }),
      setBuyerProfile: (profile) => set({ buyerProfile: profile }),
    }),
    {
      name: "martabak-mantab-visitor-storage",
      partialize: (state) => ({
        cart: state.cart,
        savedOrders: state.savedOrders,
        buyerProfile: state.buyerProfile,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
