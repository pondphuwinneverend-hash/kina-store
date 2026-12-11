import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { formatRupiah } from "@/lib/pricing";
import { catalogQuery } from "@/lib/queries";

function Badge({ count }: { count: number }) {
  if (count < 1) return null;
  return (
    <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-5 text-primary-foreground">
      {count}
    </span>
  );
}

function SearchBox({ className }: { className?: string }) {
  const { data } = useQuery(catalogQuery);
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const term = q.trim().toLowerCase();
  const results = term ? (data?.products ?? []).filter((p) => p.name.toLowerCase().includes(term)).slice(0, 6) : [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFocused(false);
    void navigate({ to: "/katalog", search: term ? { q: q.trim() } : {} });
  };

  return (
    <form onSubmit={submit} role="search" className={className}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 150)}
          placeholder="Cari produk…"
          aria-label="Cari produk"
          className="h-10 rounded-full bg-card pl-9"
        />
        {focused && term && (
          <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border bg-popover shadow-lift">
            {results.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Tidak ada produk yang cocok.</p>
            ) : (
              results.map((p) => (
                <Link
                  key={p.id}
                  to="/produk/$slug"
                  params={{ slug: p.slug }}
                  onClick={() => setQ("")}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-2 hover:bg-accent"
                >
                  <img src={p.images[0] ?? ""} alt="" width={40} height={50} className="h-12 w-10 rounded-md object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{formatRupiah(p.price)}</span>
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>
    </form>
  );
}

export function SiteHeader() {
  const { data } = useQuery(catalogQuery);
  const { user, isAdmin, signOut } = useAuth();
  const cart = useCart();
  const wishlist = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const categories = data?.categories ?? [];
  const banner = data?.settings?.promo_banner;
  const linkClass = "text-sm font-medium text-foreground/80 transition-colors hover:text-caramel";
  const activeProps = { className: "text-primary" };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-md print:hidden">
      {banner && <p className="bg-primary px-4 py-1.5 text-center text-xs text-primary-foreground">{banner}</p>}
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72">
            <SheetTitle className="font-display text-xl">Kina's Store</SheetTitle>
            <nav className="mt-6 flex flex-col gap-4" onClick={() => setMenuOpen(false)}>
              <Link to="/" className={linkClass}>Beranda</Link>
              <Link to="/katalog" className={linkClass}>Katalog Produk</Link>
              {categories.map((c) => (
                <Link key={c.id} to="/katalog" search={{ kategori: c.slug }} className={`${linkClass} pl-4`}>
                  {c.name}
                </Link>
              ))}
              <Link to="/tentang" className={linkClass}>Tentang Kami</Link>
              <Link to="/lacak" className={linkClass}>Lacak Pesanan</Link>
            </nav>
          </SheetContent>
        </Sheet>

        <Link to="/" className="shrink-0 font-display text-2xl font-semibold tracking-tight text-primary">
          Kina's <span className="italic font-normal">Store</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-6 lg:flex" aria-label="Menu utama">
          <Link to="/" className={linkClass} activeProps={activeProps} activeOptions={{ exact: true }}>Beranda</Link>
          <Link to="/katalog" className={linkClass} activeProps={activeProps}>Katalog Produk</Link>
          <DropdownMenu>
            <DropdownMenuTrigger className={`${linkClass} inline-flex cursor-pointer items-center gap-1`}>
              Kategori <ChevronDown className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {categories.map((c) => (
                <DropdownMenuItem key={c.id} asChild>
                  <Link to="/katalog" search={{ kategori: c.slug }}>{c.name}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/tentang" className={linkClass} activeProps={activeProps}>Tentang Kami</Link>
          <Link to="/lacak" className={linkClass} activeProps={activeProps}>Lacak Pesanan</Link>
        </nav>

        <SearchBox className="ml-auto hidden w-56 md:block xl:w-72" />

        <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
          <Button variant="ghost" size="icon" asChild className="relative">
            <Link to="/akun" search={{ tab: "wishlist" }} aria-label={`Wishlist, ${wishlist.ids.length} produk`}>
              <Heart />
              <Badge count={wishlist.ids.length} />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" asChild className="relative">
            <Link to="/keranjang" aria-label={`Keranjang, ${cart.count} barang`}>
              <ShoppingBag />
              <Badge count={cart.count} />
            </Link>
          </Button>
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Akun saya">
                  <User />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <p className="truncate px-2 py-1.5 text-xs text-muted-foreground">{user.email}</p>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/akun">Akun Saya</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/akun" search={{ tab: "pesanan" }}>Riwayat Pesanan</Link></DropdownMenuItem>
                {isAdmin && <DropdownMenuItem asChild><Link to="/admin">Dashboard Admin</Link></DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>Keluar</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" className="ml-1 rounded-full px-4">
              <Link to="/auth">Masuk</Link>
            </Button>
          )}
        </div>
      </div>
      <div className="px-4 pb-3 md:hidden">
        <SearchBox />
      </div>
    </header>
  );
}
