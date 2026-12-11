import { Link } from "@tanstack/react-router";
import { Heart, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { formatRupiah } from "@/lib/pricing";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export function variantLabel(size?: string, color?: string): string {
  return [size, color].filter(Boolean).join(" / ");
}

export function ProductCard({ product }: { product: Product }) {
  const cart = useCart();
  const wishlist = useWishlist();
  const wished = wishlist.ids.includes(product.id);
  const discount =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round((1 - product.price / product.compare_at_price) * 100)
      : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative">
        <Link to="/produk/$slug" params={{ slug: product.slug }} className="block aspect-[4/5] overflow-hidden">
          <img
            src={product.images[0] ?? ""}
            alt={product.name}
            loading="lazy"
            width={600}
            height={750}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
            -{discount}%
          </span>
        )}
        <button
          type="button"
          onClick={() => wishlist.toggle(product.id)}
          aria-label={wished ? `Hapus ${product.name} dari wishlist` : `Tambah ${product.name} ke wishlist`}
          aria-pressed={wished}
          className="absolute right-3 top-3 grid size-9 cursor-pointer place-items-center rounded-full bg-background/90 text-foreground shadow-soft transition-colors hover:text-caramel"
        >
          <Heart className={cn("size-4", wished && "fill-caramel text-caramel")} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Link to="/produk/$slug" params={{ slug: product.slug }} className="font-medium leading-snug hover:text-caramel">
          {product.name}
        </Link>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Stars value={product.rating} />
          <span>
            {product.rating.toFixed(1)} ({product.review_count})
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-semibold text-primary">{formatRupiah(product.price)}</span>
          {discount > 0 && product.compare_at_price && (
            <span className="text-xs text-muted-foreground line-through">{formatRupiah(product.compare_at_price)}</span>
          )}
        </div>
        <Button
          className="mt-auto rounded-full"
          disabled={product.stock < 1}
          onClick={() => {
            cart.add(product.id, variantLabel(product.sizes[0], product.colors[0]));
            toast.success(`${product.name} masuk keranjang`);
          }}
        >
          <ShoppingBag />
          {product.stock < 1 ? "Stok Habis" : "Tambah ke Keranjang"}
        </Button>
      </div>
    </article>
  );
}
