import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AddressFields, EMPTY_ADDRESS, type AddressInput } from "@/components/address-fields";
import { ProductCard } from "@/components/product-card";
import { StatusBadge } from "@/components/status-steps";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useWishlist } from "@/hooks/use-wishlist";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah } from "@/lib/pricing";
import { catalogQuery } from "@/lib/queries";
import type { Address } from "@/lib/types";

const TABS = ["profil", "alamat", "pesanan", "wishlist"];

export const Route = createFileRoute("/_authenticated/akun")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } => {
    const t = s["tab"];
    return typeof t === "string" && t ? { tab: t } : {};
  },
  head: () => ({ meta: [{ title: "Akun Saya — Kina's Store" }, { name: "robots", content: "noindex" }] }),
  component: AccountPage,
});

function AccountPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, signOut } = useAuth();
  const tab = search.tab && TABS.includes(search.tab) ? search.tab : "profil";

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">Akun Saya</h1>
          <p className="mt-1 text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <Button variant="outline" className="rounded-full" onClick={() => void signOut()}>Keluar</Button>
      </div>
      <Tabs value={tab} onValueChange={(v) => void navigate({ to: ".", search: { tab: v }, replace: true })} className="mt-8">
        <TabsList className="h-auto flex-wrap bg-card">
          <TabsTrigger value="profil">Edit Profil</TabsTrigger>
          <TabsTrigger value="alamat">Daftar Alamat</TabsTrigger>
          <TabsTrigger value="pesanan">Riwayat Pesanan</TabsTrigger>
          <TabsTrigger value="wishlist">Wishlist</TabsTrigger>
        </TabsList>
        <TabsContent value="profil" className="mt-6"><ProfileTab /></TabsContent>
        <TabsContent value="alamat" className="mt-6"><AddressTab /></TabsContent>
        <TabsContent value="pesanan" className="mt-6"><OrdersTab /></TabsContent>
        <TabsContent value="wishlist" className="mt-6"><WishlistTab /></TabsContent>
      </Tabs>
    </main>
  );
}

function ProfileTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (profile) {
      setName(profile.full_name);
      setPhone(profile.phone);
    }
  }, [profile]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({ full_name: name.trim(), phone: phone.trim() }).eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profil tersimpan");
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: () => toast.error("Profil gagal disimpan"),
  });

  return (
    <form className="max-w-md space-y-4 rounded-2xl bg-card p-6" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
      <div>
        <Label htmlFor="profile-name">Nama lengkap</Label>
        <Input id="profile-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="bg-background" />
      </div>
      <div>
        <Label htmlFor="profile-phone">No. HP</Label>
        <Input id="profile-phone" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} className="bg-background" />
      </div>
      <Button type="submit" className="rounded-full" disabled={save.isPending}>Simpan Profil</Button>
    </form>
  );
}

function AddressTab() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [label, setLabel] = useState("Rumah");
  const [form, setForm] = useState<AddressInput>(EMPTY_ADDRESS);
  const { data: addresses = [] } = useQuery({
    queryKey: ["addresses"],
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["addresses"] });

  const startEdit = (a: Address | null) => {
    setEditing(a);
    setLabel(a?.label ?? "Rumah");
    setForm(a ? { recipient: a.recipient, phone: a.phone, province: a.province, city: a.city, district: a.district, postal_code: a.postal_code, detail: a.detail } : EMPTY_ADDRESS);
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      const row = { ...form, label: label.trim() || "Rumah" };
      const { error } = editing
        ? await supabase.from("addresses").update(row).eq("id", editing.id)
        : await supabase.from("addresses").insert({ ...row, is_default: addresses.length === 0 });
      if (error) throw error;
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Alamat tersimpan");
      refresh();
    },
    onError: () => toast.error("Alamat gagal disimpan"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("addresses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Alamat gagal dihapus"),
  });

  return (
    <div className="space-y-4">
      <Button className="rounded-full" onClick={() => startEdit(null)}>Tambah Alamat</Button>
      {addresses.length === 0 && <p className="rounded-2xl bg-card p-6 text-muted-foreground">Belum ada alamat tersimpan.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <li key={a.id} className="rounded-2xl bg-card p-5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{a.label}{a.is_default && <span className="ml-2 text-xs font-normal text-caramel">Utama</span>}</p>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Ubah alamat ${a.label}`} onClick={() => startEdit(a)}><Pencil /></Button>
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Hapus alamat ${a.label}`} onClick={() => remove.mutate(a.id)}><Trash2 /></Button>
              </div>
            </div>
            <p className="mt-2 font-medium">{a.recipient} · {a.phone}</p>
            <p className="mt-1 text-muted-foreground">{a.detail}, {a.district}, {a.city}, {a.province} {a.postal_code}</p>
          </li>
        ))}
      </ul>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader><DialogTitle>{editing ? "Ubah Alamat" : "Tambah Alamat"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
            <div>
              <Label htmlFor="address-label">Label alamat</Label>
              <Input id="address-label" maxLength={30} placeholder="Rumah, Kantor…" value={label} onChange={(e) => setLabel(e.target.value)} />
            </div>
            <AddressFields value={form} onChange={setForm} idPrefix="address" />
            <Button type="submit" className="w-full rounded-full" disabled={save.isPending}>Simpan Alamat</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrdersTab() {
  const { user } = useAuth();
  const { data: orders = [], isPending } = useQuery({
    queryKey: ["my-orders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, invoice_no, status, total, created_at, tracking_no")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  if (isPending) return <p className="text-muted-foreground">Memuat pesanan…</p>;
  if (orders.length === 0) return <p className="rounded-2xl bg-card p-6 text-muted-foreground">Belum ada pesanan.</p>;
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to="/pesanan/$invoice" params={{ invoice: o.invoice_no }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl bg-card p-5 transition-shadow hover:shadow-soft">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{o.invoice_no}</span>
              <span className="text-sm text-muted-foreground">
                {new Date(o.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })} · {formatRupiah(o.total)}
                {o.tracking_no ? ` · Resi ${o.tracking_no}` : ""}
              </span>
            </span>
            <StatusBadge status={o.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WishlistTab() {
  const { ids } = useWishlist();
  const { data } = useQuery(catalogQuery);
  const products = (data?.products ?? []).filter((p) => ids.includes(p.id));
  if (products.length === 0) return <p className="rounded-2xl bg-card p-6 text-muted-foreground">Wishlist masih kosong. Ketuk ikon hati pada produk untuk menyimpannya.</p>;
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
