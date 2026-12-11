import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { slugify, uploadProductImage } from "@/lib/admin-utils";
import type { Category } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/kategori")({ component: AdminCategories });

function AdminCategories() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [sort, setSort] = useState("0");
  const [uploading, setUploading] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };
  const startEdit = (c: Category | null) => {
    setEditing(c);
    setName(c?.name ?? "");
    setImage(c?.image_url ?? "");
    setSort(String(c?.sort_order ?? categories.length + 1));
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      const row = { name: name.trim(), image_url: image, sort_order: Number(sort) || 0 };
      const { error } = editing
        ? await supabase.from("categories").update(row).eq("id", editing.id)
        : await supabase.from("categories").insert({ ...row, slug: slugify(row.name) });
      if (error) throw error;
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Kategori tersimpan");
      refresh();
    },
    onError: () => toast.error("Kategori gagal disimpan. Nama mungkin sudah dipakai."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Kategori gagal dihapus"),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Kategori</h1>
        <Button className="rounded-full" onClick={() => startEdit(null)}>Tambah Kategori</Button>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => (
          <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl bg-card p-4">
            <img src={c.image_url} alt="" width={56} height={70} className="h-16 w-14 rounded-lg bg-background object-cover" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{c.name}</span>
              <span className="text-xs text-muted-foreground">Urutan {c.sort_order}</span>
            </span>
            <span className="flex">
              <Button variant="ghost" size="icon" aria-label={`Ubah ${c.name}`} onClick={() => startEdit(c)}><Pencil /></Button>
              <Button variant="ghost" size="icon" aria-label={`Hapus ${c.name}`} onClick={() => { if (window.confirm(`Hapus kategori ${c.name}?`)) remove.mutate(c.id); }}><Trash2 /></Button>
            </span>
          </li>
        ))}
      </ul>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Ubah Kategori" : "Tambah Kategori"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
            <div>
              <Label htmlFor="c-name">Nama kategori</Label>
              <Input id="c-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="c-sort">Urutan tampil</Label>
              <Input id="c-sort" inputMode="numeric" value={sort} onChange={(e) => setSort(e.target.value.replace(/\D/g, ""))} />
            </div>
            <div>
              <Label htmlFor="c-image">Gambar kategori</Label>
              <Input
                id="c-image"
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    setImage(await uploadProductImage(file));
                  } catch {
                    toast.error("Gambar gagal diunggah");
                  } finally {
                    setUploading(false);
                  }
                }}
              />
              {image && <img src={image} alt="Gambar kategori" width={80} height={100} className="mt-3 h-24 w-20 rounded-lg object-cover" />}
            </div>
            <Button type="submit" className="w-full rounded-full" disabled={save.isPending || uploading}>Simpan Kategori</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
