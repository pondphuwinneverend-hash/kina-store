// Store pricing rules, shared by the cart/checkout screens and the server-side order creation.

export type Voucher = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  min_spend: number;
};

export const COURIERS = [
  { id: "jne", name: "JNE Reguler", eta: "2–4 hari", cost: 18000 },
  { id: "jnt", name: "J&T Express", eta: "2–4 hari", cost: 16000 },
  { id: "sicepat", name: "SiCepat", eta: "2–3 hari", cost: 15000 },
  { id: "instant", name: "Instant", eta: "Hari ini", cost: 35000 },
] as const;
export type CourierId = (typeof COURIERS)[number]["id"];

export const PAYMENT_METHODS = [
  { id: "va", name: "Transfer Bank (Virtual Account)", group: "Transfer Bank" },
  { id: "gopay", name: "GoPay", group: "E-Wallet" },
  { id: "ovo", name: "OVO", group: "E-Wallet" },
  { id: "dana", name: "Dana", group: "E-Wallet" },
  { id: "shopeepay", name: "ShopeePay", group: "E-Wallet" },
  { id: "qris", name: "QRIS", group: "QRIS" },
  { id: "cod", name: "Bayar di Tempat (COD)", group: "COD" },
] as const;
export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export const ORDER_STATUSES = [
  { id: "menunggu_pembayaran", label: "Menunggu Pembayaran" },
  { id: "diproses", label: "Diproses" },
  { id: "dikirim", label: "Dikirim" },
  { id: "selesai", label: "Selesai" },
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number]["id"];

/** Regular couriers ship free from this subtotal; Instant always charges. */
export const FREE_SHIPPING_MIN = 300000;

export function formatRupiah(amount: number): string {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

export function statusLabel(status: string): string {
  return ORDER_STATUSES.find((s) => s.id === status)?.label ?? status;
}

export function courierName(id: string): string {
  return COURIERS.find((c) => c.id === id)?.name ?? id;
}

export function paymentName(id: string): string {
  return PAYMENT_METHODS.find((p) => p.id === id)?.name ?? id;
}

/** Discount a voucher gives on a subtotal; 0 when the minimum spend is not reached. */
export function voucherDiscount(voucher: Voucher | null, subtotal: number): number {
  if (!voucher || subtotal < voucher.min_spend) return 0;
  if (voucher.type === "percent") return Math.floor((subtotal * voucher.value) / 100);
  return Math.min(voucher.value, subtotal);
}

export function shippingCost(courierId: string | null, subtotal: number): number {
  const courier = COURIERS.find((c) => c.id === courierId);
  if (!courier) return 0;
  if (courier.id !== "instant" && subtotal >= FREE_SHIPPING_MIN) return 0;
  return courier.cost;
}

export function computeTotals(input: {
  subtotal: number;
  voucher: Voucher | null;
  courierId: string | null;
}) {
  const discount = voucherDiscount(input.voucher, input.subtotal);
  const shipping = shippingCost(input.courierId, input.subtotal);
  return { subtotal: input.subtotal, discount, shipping, total: input.subtotal - discount + shipping };
}

/** COD orders have nothing to pay up front, so they skip "Menunggu Pembayaran". */
export function initialOrderStatus(paymentMethod: string): OrderStatus {
  return paymentMethod === "cod" ? "diproses" : "menunggu_pembayaran";
}
