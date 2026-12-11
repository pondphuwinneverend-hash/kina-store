import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { slugify, splitList, uploadProductImage } from "@/lib/admin-utils";
import { formatRupiah } from "@/lib/pricing";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/produk")({ component: AdminProducts });

type Form = {
  name: string;
  description: string;
  category_id: string;
  price: string;
  compare_at_price: string;
  stock: string;
  sizes: string;
  colors: string;
  images: string[];
  is_active: boolean;
};
const EMPTY: Form = { name: "", description: "", category_id: "", price: "", compare_at_price: "", stock: "0", sizes: "", colors: "", images: [], is_active: true };

function AdminProducts() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [uploading, setUploading] = useState(false);

  const { data: products = [] } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };

  const startEdit = (p: Product | null) => {
    setEditing(p);
    setForm(
      p
        ? { name: p.name, description: p.description, category_id: p.category_id ?? "", price: String(p.price), compare_at_price: p.compare_at_price ? String(p.compare_at_price) : "", stock: String(p.stock), sizes: p.sizes.join(", "), colors: p.colors.join(", "), images: p.images, is_active: p.is_active }
        : EMPTY,
    );
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        name: form.name.trim(),
        description: form.description.trim(),
        category_id: form.category_id || null,
        price: Number(form.price),
        compare_at_price: form.compare_at_price ? Number(form.compare_at_price) : null,
        stock: Number(form.stock),
        sizes: splitList(form.sizes),
        colors: splitList(form.colors),
        images: form.images,
        is_active: form.is_active,
      };
      const { error } = editing
        ? await supabase.from("products").update(row).eq("id", editing.id)
        : await supabase.from("products").insert({ ...row, slug: `${slugify(row.name)}-${crypto.randomUUID().slice(0, 4)}` });
      if (error) throw error;
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Produk tersimpan");
      refresh();
    },
    onError: () => toast.error("Produk gagal disimpan"),
  });
  const toggle = useMutation({
    mutationFn: async (p: Product) => {
      const { error } = await supabase.from("products").update({ is_active: !p.is_active }).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Status gagal diubah"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Produk dihapus");
      refresh();
    },
    onError: () => toast.error("Produk gagal dihapus"),
  });

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(Array.from(files).map(uploadProductImage));
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
    } catch {
      toast.error("Gambar gagal diunggah (maks. 5 MB per gambar)");
    } finally {
      setUploading(false);
    }
  };
  const digits = (v: string) => v.replace(/\D/g, "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Produk</h1>
        <Button className="rounded-full" onClick={() => startEdit(null)}>Tambah Produk</Button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card p-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produk</TableHead><TableHead>Harga</TableHead><TableHead>Stok</TableHead><TableHead>Aktif</TableHead><TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <img src={p.images[0] ?? ""} alt="" width={40} height={50} className="h-12 w-10 shrink-0 rounded-md bg-background object-cover" />
                    <span className="font-medium">{p.name}</span>
                  </div>
                </TableCell>
                <TableCell>{formatRupiah(p.price)}</TableCell>
                <TableCell>{p.stock}</TableCell>
                <TableCell><Switch checked={p.is_active} onCheckedChange={() => toggle.mutate(p)} aria-label={`Aktifkan ${p.name}`} /></TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" aria-label={`Ubah ${p.name}`} onClick={() => startEdit(p)}><Pencil /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Hapus ${p.name}`} onClick={() => { if (window.confirm(`Hapus ${p.name}?`)) remove.mutate(p.id); }}><Trash2 /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editing ? "Ubah Produk" : "Tambah Produk"}</DialogTitle></DialogHeader>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
            <div className="sm:col-span-2">
              <Label htmlFor="p-name">Nama produk</Label>
              <Input id="p-name" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="p-desc">Deskripsi</Label>
              <Textarea id="p-desc" rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="p-cat">Kategori</Label>
              <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                <SelectTrigger id="p-cat"><SelectValue placeholder="Pilih kategori" /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="p-stock">Stok</Label>
              <Input id="p-stock" required inputMode="numeric" value={form.stock} onChange={(e) => setForm({ ...form, stock: digits(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="p-price">Harga jual (Rp)</Label>
              <Input id="p-price" required inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: digits(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="p-compare">Harga sebelum diskon (Rp)</Label>
              <Input id="p-compare" inputMode="numeric" placeholder="Kosongkan jika tanpa diskon" value={form.compare_at_price} onChange={(e) => setForm({ ...form, compare_at_price: digits(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="p-sizes">Varian ukuran</Label>
              <Input id="p-sizes" placeholder="S, M, L" value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="p-colors">Varian warna</Label>
              <Input id="p-colors" placeholder="Krem, Cokelat" value={form.colors} onChange={(e) => setForm({ ...form, colors: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="p-images">Gambar produk</Label>
              <Input id="p-images" type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
              {form.images.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {form.images.map((src, i) => (
                    <div key={src} className="relative">
                      <img src={src} alt={`Gambar ${i + 1}`} width={64} height={80} className="h-20 w-16 rounded-lg object-cover" />
                      <button type="button" aria-label={`Hapus gambar ${i + 1}`} className="absolute -right-2 -top-2 grid size-6 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground" onClick={() => setForm({ ...form, images: form.images.filter((s) => s !== src) })}>
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              Tampilkan di toko
            </label>
            <Button type="submit" className="rounded-full sm:col-span-2" disabled={save.isPending || uploading}>
              {uploading ? "Mengunggah gambar…" : "Simpan Produk"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
