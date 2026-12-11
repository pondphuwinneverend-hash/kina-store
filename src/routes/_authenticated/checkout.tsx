import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AddressFields, EMPTY_ADDRESS, type AddressInput } from "@/components/address-fields";
import { OrderSummary } from "@/components/order-summary";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useCart, useCartLines } from "@/hooks/use-cart";
import { supabase } from "@/integrations/supabase/client";
import { placeOrder } from "@/lib/orders.functions";
import { COURIERS, PAYMENT_METHODS, computeTotals, formatRupiah, shippingCost } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — Kina's Store" }, { name: "robots", content: "noindex" }] }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const cart = useCart();
  const { lines, subtotal, isPending } = useCartLines();
  const navigate = useNavigate();
  const [address, setAddress] = useState<AddressInput>(EMPTY_ADDRESS);
  const [courierId, setCourierId] = useState<string>("jne");
  const [paymentMethod, setPaymentMethod] = useState<string>("va");
  const totals = computeTotals({ subtotal, voucher: cart.voucher, courierId });

  const { data: saved = [] } = useQuery({
    queryKey: ["addresses"],
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const submitOrder = useServerFn(placeOrder);
  const order = useMutation({
    mutationFn: () =>
      submitOrder({
        data: {
          items: lines.map((l) => ({ productId: l.productId, variant: l.variant, quantity: l.quantity })),
          voucherCode: cart.voucher?.code ?? null,
          courierId,
          paymentMethod,
          address,
        },
      }),
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      cart.clear();
      void navigate({ to: "/pesanan/$invoice", params: { invoice: result.invoice } });
    },
    onError: () => toast.error("Pesanan gagal dibuat. Periksa data Anda lalu coba lagi."),
  });

  if (!isPending && lines.length === 0 && !order.isSuccess) {
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold">Keranjang masih kosong</h1>
        <Button asChild className="mt-6 rounded-full"><Link to="/katalog">Belanja Sekarang</Link></Button>
      </main>
    );
  }

  const card = "rounded-2xl bg-card p-6";
  const option = "flex cursor-pointer items-center gap-3 rounded-xl border bg-background p-3.5 text-sm has-[[data-state=checked]]:border-primary";
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Checkout</h1>
      <form
        className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          order.mutate();
        }}
      >
        <div className="space-y-6">
          <section className={card}>
            <h2 className="text-xl font-semibold">Alamat Pengiriman</h2>
            {saved.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {saved.map((a) => (
                  <Button
                    key={a.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setAddress({ recipient: a.recipient, phone: a.phone, province: a.province, city: a.city, district: a.district, postal_code: a.postal_code, detail: a.detail })}
                  >
                    Pakai alamat “{a.label}”
                  </Button>
                ))}
              </div>
            )}
            <div className="mt-5"><AddressFields value={address} onChange={setAddress} idPrefix="checkout" /></div>
          </section>

          <section className={card}>
            <h2 className="text-xl font-semibold">Ekspedisi Pengiriman</h2>
            <RadioGroup value={courierId} onValueChange={setCourierId} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Ekspedisi pengiriman">
              {COURIERS.map((c) => {
                const cost = shippingCost(c.id, subtotal);
                return (
                  <Label key={c.id} className={option}>
                    <RadioGroupItem value={c.id} />
                    <span className="flex-1">
                      <span className="block font-semibold">{c.name}</span>
                      <span className="text-xs font-normal text-muted-foreground">{c.eta}</span>
                    </span>
                    <span className="font-semibold">{cost === 0 ? "Gratis" : formatRupiah(cost)}</span>
                  </Label>
                );
              })}
            </RadioGroup>
          </section>

          <section className={card}>
            <h2 className="text-xl font-semibold">Metode Pembayaran</h2>
            <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Metode pembayaran">
              {PAYMENT_METHODS.map((p) => (
                <Label key={p.id} className={option}>
                  <RadioGroupItem value={p.id} />
                  <span className="flex-1">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="text-xs font-normal text-muted-foreground">{p.group}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          </section>
        </div>

        <aside className={`${card} h-fit space-y-5`}>
          <h2 className="text-xl font-semibold">Ringkasan Pesanan</h2>
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={`${l.productId}-${l.variant}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                <img src={l.product.images[0] ?? ""} alt="" width={48} height={60} className="h-14 w-12 rounded-lg object-cover" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{l.product.name}</span>
                  <span className="text-xs text-muted-foreground">{[l.variant, `${l.quantity}×`].filter(Boolean).join(" · ")}</span>
                </span>
                <span>{formatRupiah(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          {cart.voucher && <p className="text-sm">Kode promo: <strong>{cart.voucher.code}</strong></p>}
          <OrderSummary totals={totals} />
          <Button type="submit" size="lg" className="w-full rounded-full hover:bg-caramel" disabled={order.isPending || lines.length === 0}>
            {order.isPending ? "Memproses…" : "Buat Pesanan"}
          </Button>
        </aside>
      </form>
    </main>
  );
}
