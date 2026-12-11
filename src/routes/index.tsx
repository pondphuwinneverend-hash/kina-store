import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, ShieldCheck, Truck } from "lucide-react";

import heroImage from "@/assets/hero.jpg.asset.json";
import { ProductCard } from "@/components/product-card";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { FREE_SHIPPING_MIN, formatRupiah } from "@/lib/pricing";
import { catalogQuery } from "@/lib/queries";
import type { Product } from "@/lib/types";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "Kina's Store — Fashion, Tas, Aksesori & Home Decor Estetik" },
      { name: "description", content: "Belanja fashion earth-tone, tas kulit, aksesori minimalis, dan home decor estetik di Kina's Store." },
      { property: "og:title", content: "Kina's Store — Belanja Estetik yang Hangat" },
      { property: "og:description", content: "Fashion earth-tone, tas kulit, aksesori minimalis, dan home decor estetik." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const BENEFITS = [
  { icon: Truck, title: "Gratis Ongkir", text: `Untuk belanja mulai ${formatRupiah(FREE_SHIPPING_MIN)} dengan kurir reguler.` },
  { icon: BadgeCheck, title: "Garansi Kualitas", text: "Setiap produk kami periksa satu per satu sebelum dikirim." },
  { icon: ShieldCheck, title: "Pembayaran Aman", text: "Transfer bank, e-wallet, QRIS, atau bayar di tempat." },
];

// Sample testimonials until the store has real ones.
const TESTIMONIALS = [
  { name: "Anisa, Bandung", text: "Tote bag-nya cantik sekali dan terasa kokoh. Pengemasannya rapi, seperti menerima kado." },
  { name: "Rani, Jakarta", text: "Warna-warnanya kalem dan mudah dipadukan. Sudah tiga kali belanja di sini." },
  { name: "Maya, Surabaya", text: "Lilin dan vasnya bikin sudut kamar jadi lebih hangat. Pengirimannya juga cepat." },
];

function SectionHeading({ eyebrow, title, to }: { eyebrow: string; title: string; to?: "terlaris" | "terbaru" }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-caramel">{eyebrow}</p>
        <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">{title}</h2>
      </div>
      {to && (
        <Link to="/katalog" search={{ urut: to }} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:text-caramel">
          Lihat semua <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

function ProductRow({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

function Index() {
  const { data } = useSuspenseQuery(catalogQuery);
  const bestSellers = [...data.products].sort((a, b) => b.sold_count - a.sold_count).slice(0, 4);
  const newest = data.products.slice(0, 4);

  return (
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-caramel">Koleksi pilihan Kina</p>
          <h1 className="mt-4 text-5xl font-semibold leading-[1.05] sm:text-6xl">
            Hangat, tenang, dan <span className="italic font-normal text-primary">estetik</span> setiap hari.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            Fashion earth-tone, tas kulit, aksesori minimalis, dan home decor yang dikurasi untuk gaya yang sederhana
            namun berkelas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-8 hover:bg-caramel">
              <Link to="/katalog">Belanja Sekarang</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-8">
              <Link to="/katalog" search={{ urut: "terbaru" }}>Koleksi Terbaru</Link>
            </Button>
          </div>
        </div>
        <img
          src={heroImage.url}
          alt="Sudut ruangan hangat dengan kursi linen, tas kulit, dan vas keramik"
          fetchPriority="high"
          width={1536}
          height={1024}
          className="aspect-[3/2] w-full rounded-[2rem] object-cover shadow-lift"
        />
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6" aria-label="Keunggulan toko">
        <div className="grid gap-4 rounded-3xl bg-card p-6 sm:grid-cols-3 sm:p-8">
          {BENEFITS.map((b) => (
            <div key={b.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
              <span className="grid size-11 place-items-center rounded-full bg-background text-primary">
                <b.icon className="size-5" />
              </span>
              <div>
                <p className="font-semibold">{b.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Jelajahi" title="Kategori Pilihan" />
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {data.categories.map((c) => (
            <Link
              key={c.id}
              to="/katalog"
              search={{ kategori: c.slug }}
              className="group relative isolate block aspect-[4/5] overflow-hidden rounded-2xl bg-card shadow-soft"
            >
              {c.image_url && (
                <img
                  src={c.image_url}
                  alt=""
                  loading="lazy"
                  width={600}
                  height={750}
                  className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <span className="absolute inset-x-3 bottom-3 rounded-xl bg-background/90 px-4 py-3 font-display text-lg font-semibold backdrop-blur-sm">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Favorit pelanggan" title="Produk Terlaris" to="terlaris" />
        <ProductRow products={bestSellers} />
      </section>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Baru datang" title="Koleksi Terbaru" to="terbaru" />
        <ProductRow products={newest} />
      </section>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Cerita mereka" title="Testimoni Pelanggan" />
        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="rounded-2xl bg-card p-6 shadow-soft">
              <Stars value={5} />
              <blockquote className="mt-4 font-display text-lg italic leading-relaxed">“{t.text}”</blockquote>
              <figcaption className="mt-4 text-sm text-muted-foreground">{t.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
