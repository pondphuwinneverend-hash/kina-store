import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { catalogQuery } from "@/lib/queries";

export function SiteFooter() {
  const { data } = useQuery(catalogQuery);
  const whatsapp = data?.settings?.whatsapp;
  const linkClass = "text-sm text-muted-foreground transition-colors hover:text-caramel";
  return (
    <footer className="mt-24 border-t bg-card print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-semibold text-primary">
            Kina's <span className="italic font-normal">Store</span>
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Fashion earth-tone, tas kulit, aksesori minimalis, dan home decor estetik untuk keseharian yang hangat.
          </p>
        </div>
        <nav className="flex flex-col gap-2.5" aria-label="Belanja">
          <p className="text-sm font-semibold">Belanja</p>
          <Link to="/katalog" className={linkClass}>Katalog Produk</Link>
          {(data?.categories ?? []).map((c) => (
            <Link key={c.id} to="/katalog" search={{ kategori: c.slug }} className={linkClass}>{c.name}</Link>
          ))}
        </nav>
        <nav className="flex flex-col gap-2.5" aria-label="Bantuan">
          <p className="text-sm font-semibold">Bantuan</p>
          <Link to="/lacak" className={linkClass}>Lacak Pesanan</Link>
          <Link to="/tentang" className={linkClass}>Tentang Kami</Link>
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className={linkClass}>
              WhatsApp: {whatsapp}
            </a>
          )}
        </nav>
      </div>
      <p className="border-t py-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Kina's Store</p>
    </footer>
  );
}
