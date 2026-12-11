import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";

import { StatusBadge } from "@/components/status-steps";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/")({ component: AdminOverview });

function AdminOverview() {
  const [range, setRange] = useState<"minggu" | "bulan">("minggu");
  const { data } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const [orders, customers] = await Promise.all([
        supabase.from("orders").select("id, invoice_no, recipient, status, total, created_at, order_items(quantity)").order("created_at", { ascending: false }).limit(1000),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
      ]);
      if (orders.error) throw orders.error;
      return { orders: orders.data, customers: customers.count ?? 0 };
    },
  });

  const orders = data?.orders ?? [];
  // Revenue counts orders whose payment is confirmed (or COD in progress).
  const paid = orders.filter((o) => o.status !== "menunggu_pembayaran");
  const revenue = paid.reduce((s, o) => s + o.total, 0);
  const itemsSold = paid.reduce((s, o) => s + o.order_items.reduce((n, i) => n + i.quantity, 0), 0);
  const pending = orders.filter((o) => o.status === "menunggu_pembayaran" || o.status === "diproses").slice(0, 8);

  const now = new Date();
  const buckets: { key: string; label: string; total: number }[] = [];
  if (range === "minggu") {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      buckets.push({ key: d.toDateString(), label: d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric" }), total: 0 });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("id-ID", { month: "short" }), total: 0 });
    }
  }
  for (const o of paid) {
    const d = new Date(o.created_at);
    const key = range === "minggu" ? d.toDateString() : `${d.getFullYear()}-${d.getMonth()}`;
    const bucket = buckets.find((b) => b.key === key);
    if (bucket) bucket.total += o.total;
  }

  const stats = [
    { label: "Total Pendapatan", value: formatRupiah(revenue) },
    { label: "Total Pesanan", value: String(orders.length) },
    { label: "Produk Terjual", value: String(itemsSold) },
    { label: "Jumlah Pelanggan", value: String(data?.customers ?? 0) },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold">Ringkasan</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-card p-5 shadow-soft">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold text-primary">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Grafik Penjualan</h2>
          <div className="flex gap-2">
            <Button size="sm" variant={range === "minggu" ? "default" : "outline"} className="rounded-full" onClick={() => setRange("minggu")}>Mingguan</Button>
            <Button size="sm" variant={range === "bulan" ? "default" : "outline"} className="rounded-full" onClick={() => setRange("bulan")}>Bulanan</Button>
          </div>
        </div>
        <ChartContainer config={{ total: { label: "Penjualan", color: "var(--primary)" } }} className="h-64 w-full">
          <BarChart data={buckets}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent formatter={(v) => formatRupiah(Number(v))} />} />
            <Bar dataKey="total" fill="var(--color-total)" radius={8} />
          </BarChart>
        </ChartContainer>
      </section>

      <section className="rounded-2xl bg-card p-6">
        <h2 className="text-xl font-semibold">Pesanan yang Perlu Diproses</h2>
        {pending.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Tidak ada pesanan yang menunggu.</p>
        ) : (
          <ul className="mt-4 divide-y">
            {pending.map((o) => (
              <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{o.invoice_no}</span>
                  <span className="text-muted-foreground">{o.recipient} · {formatRupiah(o.total)}</span>
                </span>
                <StatusBadge status={o.status} />
              </li>
            ))}
          </ul>
        )}
        <Button asChild variant="outline" size="sm" className="mt-4 rounded-full"><Link to="/admin/pesanan">Kelola Pesanan</Link></Button>
      </section>
    </div>
  );
}
