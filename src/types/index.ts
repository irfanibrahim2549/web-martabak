export interface Category {
  id: string;
  name: string;
  prefix: string;
  sort_order?: number;
  created_at?: string;
}

export interface VariantOption {
  id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
}

export type VariantSelectionType = "single" | "multiple";

export interface VariantGroup {
  id: string;
  name: string;
  selection_type: VariantSelectionType;
  is_required: boolean;
  max_select?: number | null;
  options: VariantOption[];
  created_at?: string;
  updated_at?: string;
}

export interface SelectedVariantOption {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  is_available: boolean;
  category_id: string;
  category_name: string;
  category_prefix?: string;
  images: string[];
  variant_group_ids: string[];
  variant_groups: VariantGroup[];
  created_at?: string;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  sku: string;
  name: string;
  basePrice: number;
  unitPrice: number;
  imageUrl: string;
  selectedVariants: SelectedVariantOption[];
  qty: number;
  maxStock: number;
}

export interface BuyerInfo {
  name: string;
  phone: string;
  address?: string;
  notes: string;
}

export interface OrderNote {
  orderId: string;
  createdAt: string;
  buyerInfo: BuyerInfo;
  items: CartItem[];
  totalAmount: number;
  totalQty: number;
}

export interface StoreSettings {
  owner_wa_phone: string;
  owner_wa_display: string;
}

export function isProductOrderable(product: {
  is_available: boolean;
  stock: number;
}): boolean {
  return Boolean(product.is_available) && product.stock > 0;
}

export function buildCartKey(
  productId: string,
  selectedVariants: SelectedVariantOption[]
): string {
  if (!selectedVariants || selectedVariants.length === 0) {
    return productId;
  }
  const sorted = [...selectedVariants]
    .map((v) => `${v.groupId}:${v.optionId}`)
    .sort()
    .join("|");
  return `${productId}::${sorted}`;
}
