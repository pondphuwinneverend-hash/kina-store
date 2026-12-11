import { describe, expect, it } from "vitest";

import {
  computeTotals,
  formatRupiah,
  initialOrderStatus,
  shippingCost,
  voucherDiscount,
} from "@/lib/pricing";

describe("pricing rules", () => {
  it("formats prices in Rupiah", () => {
    expect(formatRupiah(289000)).toBe("Rp289.000");
  });

  it("applies a percentage voucher to the subtotal", () => {
    expect(voucherDiscount({ code: "A", type: "percent", value: 10, min_spend: 0 }, 250000)).toBe(25000);
  });

  it("caps a fixed voucher at the subtotal", () => {
    expect(voucherDiscount({ code: "A", type: "fixed", value: 50000, min_spend: 0 }, 30000)).toBe(30000);
  });

  it("gives no discount below the voucher's minimum spend", () => {
    expect(voucherDiscount({ code: "A", type: "fixed", value: 50000, min_spend: 200000 }, 199000)).toBe(0);
  });

  it("charges the courier's rate, free for regular couriers from Rp300.000, never free for Instant", () => {
    expect(shippingCost("jne", 100000)).toBe(18000);
    expect(shippingCost("jne", 300000)).toBe(0);
    expect(shippingCost("instant", 500000)).toBe(35000);
  });

  it("totals subtotal minus discount plus shipping", () => {
    const totals = computeTotals({
      subtotal: 200000,
      voucher: { code: "A", type: "percent", value: 10, min_spend: 0 },
      courierId: "sicepat",
    });
    expect(totals).toEqual({ subtotal: 200000, discount: 20000, shipping: 15000, total: 195000 });
  });

  it("starts COD orders as Diproses and other payments as Menunggu Pembayaran", () => {
    expect(initialOrderStatus("cod")).toBe("diproses");
    expect(initialOrderStatus("qris")).toBe("menunggu_pembayaran");
  });
});
