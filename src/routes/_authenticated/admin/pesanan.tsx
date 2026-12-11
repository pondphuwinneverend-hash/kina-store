import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/status-steps";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { ORDER_STATUSES, courierName, formatRupiah, paymentName, type OrderStatus } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/pesanan")({ component: AdminOrders });

function AdminOrders() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("semua");
  const [shipping, setShipping] = useState<{ id: string; invoice: string } | null>(null);
  const [resi, setResi] = useState("");

  const { data: orders = [] } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, invoice_no, recipient, phone, city, courier, payment_method, status, total, tracking_no, created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });

  const setStatus = useMutation({
    mutationFn: async (input: { id: string; status: OrderStatus; tracking_no?: string }) => {
      const { error } = await supabase
        .from("orders")
        .update({ status: input.status, ...(input.tracking_no ? { tracking_no: input.tracking_no } : {}) })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setShipping(null);
      setResi("");
      toast.success("Status pesanan diperbarui");
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: () => toast.error("Status gagal diperbarui"),
  });

  const visible = filter === "semua" ? orders : orders.filter((o) => o.status === filter);
  const chip = (active: boolean) =>
    cn("cursor-pointer rounded-full border px-3.5 py-1.5 text-sm", active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent");

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Pesanan</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status">
        <button type="button" className={chip(filter === "semua")} onClick={() => setFilter("semua")}>Semua</button>
        {ORDER_STATUSES.map((s) => (
          <button key={s.id} type="button" className={chip(filter === s.id)} onClick={() => setFilter(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card p-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead><TableHead>Pembeli</TableHead><TableHead>Pengiriman</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 && (
              <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Belum ada pesanan.</TableCell></TableRow>
            )}
            {visible.map((o) => (
              <TableRow key={o.id}>
                <TableCell>
                  <span className="block font-medium">{o.invoice_no}</span>
                  <span className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span>
                </TableCell>
                <TableCell>
                  <span className="block">{o.recipient}</span>
                  <span className="text-xs text-muted-foreground">{o.phone} · {o.city}</span>
                </TableCell>
                <TableCell>
                  <span className="block">{courierName(o.courier)}</span>
                  <span className="text-xs text-muted-foreground">{o.tracking_no ? `Resi ${o.tracking_no}` : paymentName(o.payment_method)}</span>
                </TableCell>
                <TableCell>{formatRupiah(o.total)}</TableCell>
                <TableCell><StatusBadge status={o.status} /></TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    {o.status === "menunggu_pembayaran" && (
                      <Button size="sm" className="rounded-full" onClick={() => setStatus.mutate({ id: o.id, status: "diproses" })}>Konfirmasi Pembayaran</Button>
                    )}
                    {o.status === "diproses" && (
                      <Button size="sm" className="rounded-full" onClick={() => setShipping({ id: o.id, invoice: o.invoice_no })}>Input Resi & Kirim</Button>
                    )}
                    {o.status === "dikirim" && (
                      <Button size="sm" className="rounded-full" onClick={() => setStatus.mutate({ id: o.id, status: "selesai" })}>Tandai Selesai</Button>
                    )}
                    <Button asChild size="sm" variant="outline" className="rounded-full">
                      <Link to="/pesanan/$invoice" params={{ invoice: o.invoice_no }}>Invoice / Cetak</Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!shipping} onOpenChange={(v) => { if (!v) setShipping(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Kirim pesanan {shipping?.invoice}</DialogTitle></DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (shipping) setStatus.mutate({ id: shipping.id, status: "dikirim", tracking_no: resi.trim() });
            }}
          >
            <div>
              <Label htmlFor="resi">Nomor resi</Label>
              <Input id="resi" required minLength={4} maxLength={40} value={resi} onChange={(e) => setResi(e.target.value)} />
            </div>
            <Button type="submit" className="w-full rounded-full" disabled={setStatus.isPending}>Simpan & Tandai Dikirim</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
