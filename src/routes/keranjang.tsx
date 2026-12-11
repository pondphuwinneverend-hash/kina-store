import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { OrderSummary } from "@/components/order-summary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart, useCartLines } from "@/hooks/use-cart";
import { supabase } from "@/integrations/supabase/client";
import { computeTotals, formatRupiah } from "@/lib/pricing";

export const Route = createFileRoute("/keranjang")({
  head: () => ({
    meta: [
      { title: "Keranjang Belanja — Kina's Store" },
      { name: "description", content: "Periksa barang di keranjang, pakai kode promo, lalu lanjut ke checkout." },
      { property: "og:title", content: "Keranjang Belanja — Kina's Store" },
      { property: "og:description", content: "Periksa barang di keranjang dan lanjut ke checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const cart = useCart();
  const { lines, subtotal } = useCartLines();
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  // Cheapest regular courier, as an estimate before the buyer picks one at checkout.
  const totals = computeTotals({ subtotal, voucher: cart.voucher, courierId: "sicepat" });

  const applyVoucher = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    const { data } = await supabase.rpc("get_voucher", { _code: code });
    setChecking(false);
    const row = data?.[0];
    if (!row) return void toast.error("Kode promo tidak berlaku");
    if (subtotal < row.min_spend) return void toast.error(`Minimal belanja ${formatRupiah(row.min_spend)} untuk kode ini`);
    cart.setVoucher({ code: row.code, type: row.type === "percent" ? "percent" : "fixed", value: row.value, min_spend: row.min_spend });
    setCode("");
    toast.success(`Kode ${row.code} dipakai`);
  };

  if (lines.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-4xl font-semibold">Keranjang masih kosong</h1>
        <p className="mt-3 text-muted-foreground">Yuk, temukan produk favorit Anda di katalog.</p>
        <Button asChild size="lg" className="mt-8 rounded-full px-8"><Link to="/katalog">Belanja Sekarang</Link></Button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold">Keranjang Belanja</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="space-y-4">
          {lines.map((l) => (
            <li key={`${l.productId}-${l.variant}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-2xl bg-card p-4">
              <img src={l.product.images[0] ?? ""} alt="" width={96} height={120} className="h-28 w-24 rounded-xl object-cover" />
              <div className="flex min-w-0 flex-col gap-2">
                <Link to="/produk/$slug" params={{ slug: l.product.slug }} className="truncate font-medium hover:text-caramel">{l.product.name}</Link>
                {l.variant && <p className="text-sm text-muted-foreground">{l.variant}</p>}
                <p className="font-semibold text-primary">{formatRupiah(l.lineTotal)}</p>
                <div className="mt-auto flex items-center gap-2">
                  <div className="inline-flex items-center rounded-full border bg-background">
                    <Button variant="ghost" size="icon" className="size-8 rounded-full" aria-label={`Kurangi ${l.product.name}`} onClick={() => cart.setQuantity(l.productId, l.variant, l.quantity - 1)}>
                      <Minus />
                    </Button>
                    <span className="w-7 text-center text-sm font-semibold">{l.quantity}</span>
                    <Button variant="ghost" size="icon" className="size-8 rounded-full" aria-label={`Tambah ${l.product.name}`} onClick={() => cart.setQuantity(l.productId, l.variant, Math.min(l.product.stock, l.quantity + 1))}>
                      <Plus />
                    </Button>
                  </div>
                  <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Hapus ${l.product.name}`} onClick={() => cart.remove(l.productId, l.variant)}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit space-y-5 rounded-2xl bg-card p-6">
          <h2 className="text-xl font-semibold">Ringkasan</h2>
          <form onSubmit={applyVoucher} className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Kode promo" aria-label="Kode promo" className="bg-background" />
            <Button type="submit" variant="outline" disabled={checking}>Pakai</Button>
          </form>
          {cart.voucher && (
            <p className="flex items-center justify-between text-sm">
              <span>Kode <strong>{cart.voucher.code}</strong> dipakai</span>
              <button type="button" className="cursor-pointer text-muted-foreground underline" onClick={() => cart.setVoucher(null)}>Hapus</button>
            </p>
          )}
          <OrderSummary totals={totals} shippingLabel="Estimasi ongkir" />
          <Button asChild size="lg" className="w-full rounded-full hover:bg-caramel"><Link to="/checkout">Lanjut ke Checkout</Link></Button>
        </aside>
      </div>
    </main>
  );
}
