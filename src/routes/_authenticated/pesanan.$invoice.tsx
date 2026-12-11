import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";

import { OrderSummary } from "@/components/order-summary";
import { StatusSteps } from "@/components/status-steps";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { courierName, formatRupiah, paymentName } from "@/lib/pricing";
import { catalogQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/pesanan/$invoice")({
  head: () => ({ meta: [{ title: "Invoice Pesanan — Kina's Store" }, { name: "robots", content: "noindex" }] }),
  component: InvoicePage,
});

function InvoicePage() {
  const { invoice } = Route.useParams();
  const { data: catalog } = useQuery(catalogQuery);
  const { data: order, isPending } = useQuery({
    queryKey: ["order", invoice],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, order_items(*)").eq("invoice_no", invoice).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isPending) return <main className="mx-auto max-w-3xl px-4 py-24 text-center text-muted-foreground">Memuat pesanan…</main>;
  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-semibold">Pesanan tidak ditemukan</h1>
        <Button asChild className="mt-6 rounded-full"><Link to="/akun" search={{ tab: "pesanan" }}>Riwayat Pesanan</Link></Button>
      </main>
    );
  }

  const settings = catalog?.settings;
  const awaitingPayment = order.status === "menunggu_pembayaran";
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-xl font-semibold text-primary">Kina's Store</p>
          <h1 className="mt-1 text-3xl font-semibold">Invoice {order.invoice_no}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(order.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <Button variant="outline" className="rounded-full print:hidden" onClick={() => window.print()}>
          <Printer /> Cetak Invoice
        </Button>
      </div>

      <section className="mt-8 rounded-2xl bg-card p-6 print:hidden"><StatusSteps status={order.status} /></section>

      {awaitingPayment && (
        <section className="mt-6 rounded-2xl border border-caramel bg-background p-6">
          <h2 className="text-lg font-semibold">Selesaikan pembayaran {formatRupiah(order.total)}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Metode: {paymentName(order.payment_method)}</p>
          {settings?.bank_account_no ? (
            <p className="mt-3 text-sm">
              Transfer ke <strong>{settings.bank_name} {settings.bank_account_no}</strong> a.n. {settings.bank_account_name}, lalu
              kirim bukti pembayaran beserta nomor invoice ini. Pesanan diproses setelah pembayaran kami konfirmasi.
            </p>
          ) : (
            <p className="mt-3 text-sm">Admin akan menghubungi Anda dengan petunjuk pembayaran. Pesanan diproses setelah pembayaran kami konfirmasi.</p>
          )}
          {settings?.whatsapp && (
            <Button asChild variant="outline" size="sm" className="mt-4 rounded-full print:hidden">
              <a href={`https://wa.me/${settings.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Halo, saya ingin konfirmasi pembayaran ${order.invoice_no}`)}`} target="_blank" rel="noreferrer">
                Konfirmasi via WhatsApp
              </a>
            </Button>
          )}
        </section>
      )}

      <section className="mt-6 grid gap-6 rounded-2xl bg-card p-6 sm:grid-cols-2">
        <div className="text-sm">
          <h2 className="mb-2 text-base font-semibold">Dikirim ke</h2>
          <p className="font-medium">{order.recipient} · {order.phone}</p>
          <p className="mt-1 text-muted-foreground">
            {order.address_detail}, {order.district}, {order.city}, {order.province} {order.postal_code}
          </p>
        </div>
        <dl className="space-y-1.5 text-sm">
          <h2 className="mb-2 text-base font-semibold">Pengiriman & Pembayaran</h2>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Kurir</dt><dd>{courierName(order.courier)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Nomor resi</dt><dd>{order.tracking_no || "Belum tersedia"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Pembayaran</dt><dd>{paymentName(order.payment_method)}</dd></div>
        </dl>
      </section>

      <section className="mt-6 rounded-2xl bg-card p-6">
        <h2 className="text-base font-semibold">Barang</h2>
        <ul className="mt-4 divide-y">
          {order.order_items.map((item) => (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">{item.name}</span>
                <span className="text-xs text-muted-foreground">{[item.variant, `${item.quantity} × ${formatRupiah(item.price)}`].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="font-medium">{formatRupiah(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t pt-4">
          <OrderSummary totals={{ subtotal: order.subtotal, discount: order.discount, shipping: order.shipping_cost, total: order.total }} />
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        <Button asChild className="rounded-full"><Link to="/katalog">Lanjut Belanja</Link></Button>
        <Button asChild variant="outline" className="rounded-full"><Link to="/akun" search={{ tab: "pesanan" }}>Riwayat Pesanan</Link></Button>
      </div>
    </main>
  );
}
