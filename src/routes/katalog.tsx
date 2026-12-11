import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { catalogQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

type KatalogSearch = { q?: string; kategori?: string; min?: number; max?: number; rating?: number; urut?: string };

function parseSearch(s: Record<string, unknown>): KatalogSearch {
  const out: KatalogSearch = {};
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const num = (v: unknown) => {
    const n = typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : NaN;
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  const q = text(s["q"]);
  const kategori = text(s["kategori"]);
  const urut = text(s["urut"]);
  const min = num(s["min"]);
  const max = num(s["max"]);
  const rating = num(s["rating"]);
  if (q) out.q = q;
  if (kategori) out.kategori = kategori;
  if (urut) out.urut = urut;
  if (min) out.min = min;
  if (max) out.max = max;
  if (rating) out.rating = rating;
  return out;
}

export const Route = createFileRoute("/katalog")({
  validateSearch: parseSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "Katalog Produk — Kina's Store" },
      { name: "description", content: "Semua produk Kina's Store: fashion, tas, aksesori, dan home decor. Saring menurut kategori, harga, dan rating." },
      { property: "og:title", content: "Katalog Produk — Kina's Store" },
      { property: "og:description", content: "Fashion, tas, aksesori, dan home decor estetik." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KatalogPage,
});

const SORTS = [
  { id: "terbaru", label: "Terbaru" },
  { id: "termurah", label: "Termurah" },
  { id: "termahal", label: "Termahal" },
  { id: "terlaris", label: "Terlaris" },
];

function KatalogPage() {
  const { data } = useSuspenseQuery(catalogQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const update = (patch: Record<string, string | number | undefined>) =>
    void navigate({ to: ".", search: (prev) => parseSearch({ ...prev, ...patch }), replace: true });

  const [min, setMin] = useState(search.min?.toString() ?? "");
  const [max, setMax] = useState(search.max?.toString() ?? "");
  useEffect(() => {
    setMin(search.min?.toString() ?? "");
    setMax(search.max?.toString() ?? "");
  }, [search.min, search.max]);

  const category = data.categories.find((c) => c.slug === search.kategori);
  const sort = SORTS.some((s) => s.id === search.urut) ? search.urut : "terbaru";
  const term = search.q?.toLowerCase();
  const products = data.products
    .filter((p) => !category || p.category_id === category.id)
    .filter((p) => !term || p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term))
    .filter((p) => (search.min ? p.price >= search.min : true) && (search.max ? p.price <= search.max : true))
    .filter((p) => (search.rating ? p.rating >= search.rating : true))
    .sort((a, b) => {
      if (sort === "termurah") return a.price - b.price;
      if (sort === "termahal") return b.price - a.price;
      if (sort === "terlaris") return b.sold_count - a.sold_count;
      return b.created_at.localeCompare(a.created_at);
    });

  const chip = (active: boolean) =>
    cn(
      "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
    );

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold">{category ? category.name : "Katalog Produk"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {products.length} produk{search.q ? ` untuk “${search.q}”` : ""}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="h-fit space-y-6 rounded-2xl bg-card p-5" aria-label="Filter produk">
          <div>
            <p className="mb-3 text-sm font-semibold">Kategori</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(!category)} onClick={() => update({ kategori: undefined })}>Semua</button>
              {data.categories.map((c) => (
                <button key={c.id} type="button" className={chip(category?.id === c.id)} onClick={() => update({ kategori: c.slug })}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({ min: min || undefined, max: max || undefined });
            }}
          >
            <p className="mb-3 text-sm font-semibold">Rentang Harga (Rp)</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="harga-min" className="text-xs text-muted-foreground">Minimum</Label>
                <Input id="harga-min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="bg-background" />
              </div>
              <div>
                <Label htmlFor="harga-max" className="text-xs text-muted-foreground">Maksimum</Label>
                <Input id="harga-max" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} className="bg-background" />
              </div>
            </div>
            <Button type="submit" variant="outline" size="sm" className="mt-3 w-full rounded-full">Terapkan Harga</Button>
          </form>
          <div>
            <p className="mb-3 text-sm font-semibold">Rating</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chip(!search.rating)} onClick={() => update({ rating: undefined })}>Semua</button>
              {[4, 4.5].map((r) => (
                <button key={r} type="button" className={chip(search.rating === r)} onClick={() => update({ rating: r })}>
                  {r}+ bintang
                </button>
              ))}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="w-full" onClick={() => void navigate({ to: ".", search: {}, replace: true })}>
            Hapus semua filter
          </Button>
        </aside>

        <section>
          <div className="mb-5 flex items-center justify-end gap-3">
            <Label htmlFor="urutkan" className="text-sm text-muted-foreground">Urutkan</Label>
            <Select value={sort ?? "terbaru"} onValueChange={(v) => update({ urut: v })}>
              <SelectTrigger id="urutkan" className="w-40 rounded-full bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {products.length === 0 ? (
            <p className="rounded-2xl bg-card p-10 text-center text-muted-foreground">Belum ada produk yang cocok dengan filter ini.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
