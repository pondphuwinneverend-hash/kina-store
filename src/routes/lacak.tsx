import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { StatusSteps } from "@/components/status-steps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { courierName } from "@/lib/pricing";

export const Route = createFileRoute("/lacak")({
  validateSearch: (s: Record<string, unknown>): { invoice?: string } => {
    const v = s["invoice"];
    return typeof v === "string" && v.trim() ? { invoice: v.trim().toUpperCase() } : {};
  },
  head: () => ({
    meta: [
      { title: "Lacak Pesanan — Kina's Store" },
      { name: "description", content: "Masukkan nomor invoice untuk melihat status pesanan Kina's Store Anda." },
      { property: "og:title", content: "Lacak Pesanan — Kina's Store" },
      { property: "og:description", content: "Cek status dan nomor resi pesanan Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

function TrackPage() {
  const { invoice } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [value, setValue] = useState(invoice ?? "");

  const { data, isFetching } = useQuery({
    queryKey: ["track", invoice],
    enabled: !!invoice,
    queryFn: async () => {
      const { data: rows, error } = await supabase.rpc("track_order", { _invoice: invoice ?? "" });
      if (error) throw error;
      return rows[0] ?? null;
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void navigate({ to: ".", search: value.trim() ? { invoice: value.trim().toUpperCase() } : {} });
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-semibold">Lacak Pesanan</h1>
      <p className="mt-2 text-muted-foreground">Masukkan nomor invoice yang Anda terima setelah checkout.</p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="invoice">Nomor invoice</Label>
          <Input id="invoice" value={value} onChange={(e) => setValue(e.target.value)} placeholder="KS-20261211-ABC123" className="h-11 bg-card" />
        </div>
        <Button type="submit" size="lg" className="rounded-full px-8">Lacak</Button>
      </form>

      {invoice && !isFetching && data === null && (
        <p className="mt-8 rounded-2xl bg-card p-6 text-muted-foreground">Pesanan dengan nomor {invoice} tidak ditemukan.</p>
      )}
      {data && (
        <section className="mt-8 space-y-6 rounded-2xl bg-card p-6" aria-live="polite">
          <div>
            <p className="text-sm text-muted-foreground">Invoice</p>
            <p className="text-lg font-semibold">{data.invoice_no}</p>
          </div>
          <StatusSteps status={data.status} />
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div><dt className="text-muted-foreground">Kurir</dt><dd className="font-medium">{courierName(data.courier)}</dd></div>
            <div><dt className="text-muted-foreground">Nomor resi</dt><dd className="font-medium">{data.tracking_no || "Belum tersedia"}</dd></div>
            <div><dt className="text-muted-foreground">Kota tujuan</dt><dd className="font-medium">{data.city}</dd></div>
          </dl>
        </section>
      )}
    </main>
  );
}
