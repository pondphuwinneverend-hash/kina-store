import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah } from "@/lib/pricing";
import type { VoucherRow } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/promo")({ component: AdminVouchers });

type Form = { code: string; type: string; value: string; min_spend: string; expires: string; is_active: boolean };
const EMPTY: Form = { code: "", type: "percent", value: "", min_spend: "0", expires: "", is_active: true };

function AdminVouchers() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherRow | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);

  const { data: vouchers = [] } = useQuery({
    queryKey: ["admin", "vouchers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("vouchers").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin", "vouchers"] });
  const startEdit = (v: VoucherRow | null) => {
    setEditing(v);
    setForm(v ? { code: v.code, type: v.type, value: String(v.value), min_spend: String(v.min_spend), expires: v.expires_at?.slice(0, 10) ?? "", is_active: v.is_active } : EMPTY);
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      const value = Number(form.value);
      if (form.type === "percent" && (value < 1 || value > 100)) throw new Error("Persentase harus antara 1 dan 100.");
      const row = {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value,
        min_spend: Number(form.min_spend) || 0,
        expires_at: form.expires ? new Date(`${form.expires}T23:59:59`).toISOString() : null,
        is_active: form.is_active,
      };
      const { error } = editing ? await supabase.from("vouchers").update(row).eq("id", editing.id) : await supabase.from("vouchers").insert(row);
      if (error) throw new Error("Voucher gagal disimpan. Kode mungkin sudah dipakai.");
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Voucher tersimpan");
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Voucher gagal disimpan"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("vouchers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Voucher gagal dihapus"),
  });
  const digits = (v: string) => v.replace(/\D/g, "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Promo & Voucher</h1>
        <Button className="rounded-full" onClick={() => startEdit(null)}>Buat Voucher</Button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card p-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead><TableHead>Potongan</TableHead><TableHead>Min. belanja</TableHead><TableHead>Berlaku sampai</TableHead><TableHead>Aktif</TableHead><TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vouchers.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-semibold">{v.code}</TableCell>
                <TableCell>{v.type === "percent" ? `${v.value}%` : formatRupiah(v.value)}</TableCell>
                <TableCell>{formatRupiah(v.min_spend)}</TableCell>
                <TableCell>{v.expires_at ? new Date(v.expires_at).toLocaleDateString("id-ID") : "Tanpa batas"}</TableCell>
                <TableCell>{v.is_active ? "Ya" : "Tidak"}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" aria-label={`Ubah ${v.code}`} onClick={() => startEdit(v)}><Pencil /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Hapus ${v.code}`} onClick={() => { if (window.confirm(`Hapus voucher ${v.code}?`)) remove.mutate(v.id); }}><Trash2 /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Ubah Voucher" : "Buat Voucher"}</DialogTitle></DialogHeader>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
            <div className="sm:col-span-2">
              <Label htmlFor="v-code">Kode voucher</Label>
              <Input id="v-code" required minLength={3} maxLength={30} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, "") })} />
            </div>
            <div>
              <Label htmlFor="v-type">Jenis potongan</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger id="v-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Persentase (%)</SelectItem>
                  <SelectItem value="fixed">Nominal (Rp)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="v-value">{form.type === "percent" ? "Besar potongan (%)" : "Besar potongan (Rp)"}</Label>
              <Input id="v-value" required inputMode="numeric" value={form.value} onChange={(e) => setForm({ ...form, value: digits(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="v-min">Minimal belanja (Rp)</Label>
              <Input id="v-min" inputMode="numeric" value={form.min_spend} onChange={(e) => setForm({ ...form, min_spend: digits(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="v-expires">Berlaku sampai</Label>
              <Input id="v-expires" type="date" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} />
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              Voucher aktif
            </label>
            <Button type="submit" className="rounded-full sm:col-span-2" disabled={save.isPending}>Simpan Voucher</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
