import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Heart, Minus, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { variantLabel } from "@/components/product-card";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah } from "@/lib/pricing";
import { catalogQuery, reviewsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/produk/$slug")({
  loader: async ({ context, params }) => {
    const catalog = await context.queryClient.ensureQueryData(catalogQuery);
    const product = catalog.products.find((p) => p.slug === params.slug);
    if (!product) throw notFound();
    await context.queryClient.ensureQueryData(reviewsQuery(product.id));
    return { name: product.name, description: product.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Produk — Kina's Store" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} — Kina's Store`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description.slice(0, 155) },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.description.slice(0, 155) },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Produk tidak ditemukan</h1>
      <p className="mt-3 text-muted-foreground">Produk ini mungkin sudah tidak dijual.</p>
      <Button asChild className="mt-6 rounded-full"><Link to="/katalog">Kembali ke Katalog</Link></Button>
    </main>
  ),
  errorComponent: ProductError,
  component: ProductPage,
});

function ProductError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Produk gagal dimuat</h1>
      <Button className="mt-6 rounded-full" onClick={() => { void router.invalidate(); reset(); }}>Coba lagi</Button>
    </main>
  );
}

function OptionPicker({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  if (options.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{label}: <span className="font-normal text-muted-foreground">{value}</span></p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === value}
            onClick={() => onChange(o)}
            className={cn(
              "cursor-pointer rounded-full border px-4 py-1.5 text-sm transition-colors",
              o === value ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(catalogQuery);
  const product = data.products.find((p) => p.slug === slug);
  if (!product) throw notFound();
  const { data: reviews } = useSuspenseQuery(reviewsQuery(product.id));

  const cart = useCart();
  const wishlist = useWishlist();
  const navigate = useNavigate();
  const [imageIndex, setImageIndex] = useState(0);
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [color, setColor] = useState(product.colors[0] ?? "");
  const [quantity, setQuantity] = useState(1);
  const wished = wishlist.ids.includes(product.id);
  const soldOut = product.stock < 1;
  const category = data.categories.find((c) => c.id === product.category_id);
  const hasDiscount = !!product.compare_at_price && product.compare_at_price > product.price;

  const addToCart = () => {
    cart.add(product.id, variantLabel(size, color), quantity);
    toast.success(`${product.name} masuk keranjang`);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <nav className="mb-6 text-sm text-muted-foreground" aria-label="Breadcrumb">
        <Link to="/katalog" className="hover:text-caramel">Katalog</Link>
        {category && (
          <>
            {" / "}
            <Link to="/katalog" search={{ kategori: category.slug }} className="hover:text-caramel">{category.name}</Link>
          </>
        )}
      </nav>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <img
            src={product.images[imageIndex] ?? product.images[0] ?? ""}
            alt={product.name}
            fetchPriority="high"
            width={1152}
            height={1440}
            className="aspect-[4/5] w-full rounded-3xl bg-card object-cover shadow-soft"
          />
          {product.images.length > 1 && (
            <div className="mt-4 flex gap-3">
              {product.images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setImageIndex(i)}
                  aria-label={`Foto ${i + 1}`}
                  className={cn("cursor-pointer overflow-hidden rounded-xl border-2", i === imageIndex ? "border-primary" : "border-transparent")}
                >
                  <img src={src} alt="" width={80} height={100} className="h-24 w-20 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-4xl font-semibold">{product.name}</h1>
            <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Stars value={product.rating} />
              <span>{product.rating.toFixed(1)} · {product.review_count} ulasan · {product.sold_count} terjual</span>
            </div>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-semibold text-primary">{formatRupiah(product.price)}</span>
            {hasDiscount && product.compare_at_price && (
              <span className="text-lg text-muted-foreground line-through">{formatRupiah(product.compare_at_price)}</span>
            )}
          </div>
          <p className="leading-relaxed text-muted-foreground">{product.description}</p>
          <OptionPicker label="Ukuran" options={product.sizes} value={size} onChange={setSize} />
          <OptionPicker label="Warna" options={product.colors} value={color} onChange={setColor} />
          <div className="flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center rounded-full border bg-background">
              <Button variant="ghost" size="icon" className="rounded-full" aria-label="Kurangi jumlah" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                <Minus />
              </Button>
              <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
              <Button variant="ghost" size="icon" className="rounded-full" aria-label="Tambah jumlah" onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}>
                <Plus />
              </Button>
            </div>
            <span className="text-sm text-muted-foreground">{soldOut ? "Stok habis" : `Stok tersedia: ${product.stock}`}</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" className="rounded-full px-8 hover:bg-caramel" disabled={soldOut} onClick={() => { addToCart(); void navigate({ to: "/checkout" }); }}>
              Beli Langsung
            </Button>
            <Button size="lg" variant="outline" className="rounded-full px-8" disabled={soldOut} onClick={addToCart}>
              + Keranjang
            </Button>
            <Button size="lg" variant="ghost" className="rounded-full" onClick={() => wishlist.toggle(product.id)} aria-pressed={wished}>
              <Heart className={cn(wished && "fill-caramel text-caramel")} />
              {wished ? "Di Wishlist" : "Wishlist"}
            </Button>
          </div>
        </div>
      </div>

      <section className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <h2 className="text-2xl font-semibold">Ulasan Pembeli</h2>
          {reviews.length === 0 ? (
            <p className="mt-4 text-muted-foreground">Belum ada ulasan untuk produk ini.</p>
          ) : (
            <ul className="mt-6 space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl bg-card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{r.author_name}</p>
                    <Stars value={r.rating} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ReviewForm productId={product.id} />
      </section>
    </main>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Masuk dulu untuk menulis ulasan.");
      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
      const { error } = await supabase.from("reviews").insert({
        product_id: productId,
        user_id: user.id,
        author_name: profile?.full_name || "Pembeli",
        rating: Number(rating),
        comment: comment.trim().slice(0, 600),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setComment("");
      toast.success("Terima kasih, ulasan Anda tersimpan");
      void queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Ulasan gagal disimpan"),
  });

  if (!user) {
    return (
      <div className="h-fit rounded-2xl bg-card p-6">
        <p className="font-semibold">Tulis ulasan</p>
        <p className="mt-2 text-sm text-muted-foreground">Masuk ke akun Anda untuk membagikan pengalaman berbelanja.</p>
        <Button asChild variant="outline" className="mt-4 rounded-full"><Link to="/auth">Masuk</Link></Button>
      </div>
    );
  }
  return (
    <form
      className="h-fit space-y-4 rounded-2xl bg-card p-6"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit.mutate();
      }}
    >
      <p className="font-semibold">Tulis ulasan</p>
      <div>
        <Label htmlFor="review-rating">Rating</Label>
        <Select value={rating} onValueChange={setRating}>
          <SelectTrigger id="review-rating" className="bg-background"><SelectValue /></SelectTrigger>
          <SelectContent>
            {["5", "4", "3", "2", "1"].map((n) => (
              <SelectItem key={n} value={n}>{n} bintang</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="review-comment">Ulasan</Label>
        <Textarea id="review-comment" required minLength={5} maxLength={600} value={comment} onChange={(e) => setComment(e.target.value)} className="bg-background" />
      </div>
      <Button type="submit" className="w-full rounded-full" disabled={submit.isPending}>Kirim Ulasan</Button>
    </form>
  );
}
