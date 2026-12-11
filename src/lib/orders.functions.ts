import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { COURIERS, PAYMENT_METHODS, computeTotals, initialOrderStatus, type Voucher } from "./pricing";

const courierIds = COURIERS.map((c) => c.id) as [string, ...string[]];
const paymentIds = PAYMENT_METHODS.map((p) => p.id) as [string, ...string[]];

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variant: z.string().max(80),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
  voucherCode: z.string().max(40).nullable(),
  courierId: z.enum(courierIds),
  paymentMethod: z.enum(paymentIds),
  address: z.object({
    recipient: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(8).max(20),
    province: z.string().trim().min(2).max(60),
    city: z.string().trim().min(2).max(60),
    district: z.string().trim().min(2).max(60),
    postal_code: z.string().trim().min(4).max(10),
    detail: z.string().trim().min(5).max(300),
  }),
});

export type PlaceOrderResult = { ok: true; invoice: string } | { ok: false; error: string };

function newInvoiceNo(): string {
  const d = new Date();
  const date = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tail = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `KS-${date}-${tail}`;
}

// Prices, voucher and shipping are always recomputed here; the browser only sends what was chosen.
export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => orderSchema.parse(d))
  .handler(async ({ data, context }): Promise<PlaceOrderResult> => {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const { data: products, error: productsError } = await context.supabase
      .from("products")
      .select("id,name,price,stock,images,is_active")
      .in("id", ids);
    if (productsError) {
      console.error(productsError);
      return { ok: false, error: "Produk tidak dapat dimuat. Coba lagi." };
    }

    const lines = [];
    for (const item of data.items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product || !product.is_active) return { ok: false, error: "Ada produk yang sudah tidak tersedia." };
      if (product.stock < item.quantity) return { ok: false, error: `Stok ${product.name} tidak mencukupi.` };
      lines.push({ product, item });
    }
    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);

    let voucher: Voucher | null = null;
    if (data.voucherCode) {
      const { data: rows } = await context.supabase.rpc("get_voucher", { _code: data.voucherCode });
      const row = rows?.[0];
      if (!row) return { ok: false, error: "Kode promo tidak berlaku." };
      if (subtotal < row.min_spend) return { ok: false, error: "Belanja belum mencapai minimum kode promo." };
      voucher = { code: row.code, type: row.type === "percent" ? "percent" : "fixed", value: row.value, min_spend: row.min_spend };
    }
    const totals = computeTotals({ subtotal, voucher, courierId: data.courierId });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const taken: { id: string; qty: number }[] = [];
    const release = async () => {
      for (const t of taken) await supabaseAdmin.rpc("adjust_stock", { _product_id: t.id, _delta: t.qty });
    };
    for (const l of lines) {
      const { data: ok } = await supabaseAdmin.rpc("adjust_stock", { _product_id: l.product.id, _delta: -l.item.quantity });
      if (!ok) {
        await release();
        return { ok: false, error: `Stok ${l.product.name} tidak mencukupi.` };
      }
      taken.push({ id: l.product.id, qty: l.item.quantity });
    }

    const invoice = newInvoiceNo();
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        invoice_no: invoice,
        user_id: context.userId,
        status: initialOrderStatus(data.paymentMethod),
        recipient: data.address.recipient,
        phone: data.address.phone,
        province: data.address.province,
        city: data.address.city,
        district: data.address.district,
        postal_code: data.address.postal_code,
        address_detail: data.address.detail,
        courier: data.courierId,
        payment_method: data.paymentMethod,
        subtotal: totals.subtotal,
        discount: totals.discount,
        shipping_cost: totals.shipping,
        total: totals.total,
        voucher_code: voucher?.code ?? null,
      })
      .select("id")
      .single();
    if (orderError || !order) {
      console.error(orderError);
      await release();
      return { ok: false, error: "Pesanan gagal dibuat. Coba lagi." };
    }

    const { error: itemsError } = await supabaseAdmin.from("order_items").insert(
      lines.map((l) => ({
        order_id: order.id,
        product_id: l.product.id,
        name: l.product.name,
        image: l.product.images[0] ?? "",
        variant: l.item.variant,
        price: l.product.price,
        quantity: l.item.quantity,
      })),
    );
    if (itemsError) {
      console.error(itemsError);
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      await release();
      return { ok: false, error: "Pesanan gagal dibuat. Coba lagi." };
    }
    return { ok: true, invoice };
  });
