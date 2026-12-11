import { createFileRoute, Link } from "@tanstack/react-router";

import aboutImage from "@/assets/about.jpg.asset.json";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/tentang")({
  head: () => ({
    meta: [
      { title: "Tentang Kami — Kina's Store" },
      { name: "description", content: "Kina's Store mengkurasi fashion earth-tone, tas, aksesori, dan home decor estetik untuk keseharian yang hangat." },
      { property: "og:title", content: "Tentang Kami — Kina's Store" },
      { property: "og:description", content: "Cerita di balik Kina's Store dan cara kami memilih setiap produk." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-caramel">Tentang Kami</p>
          <h1 className="mt-4 text-5xl font-semibold leading-tight">Barang sederhana yang membuat hari terasa hangat.</h1>
          <p className="mt-6 leading-relaxed text-muted-foreground">
            Kina's Store lahir dari kecintaan pada warna-warna bumi dan desain yang tenang. Kami memilih setiap produk
            dengan teliti: bahan yang nyaman, jahitan yang rapi, dan bentuk yang tidak lekang oleh tren.
          </p>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Dari kemeja linen sampai lilin aromaterapi, semuanya kami periksa dan kemas sendiri sebelum dikirim ke
            rumah Anda.
          </p>
          <Button asChild size="lg" className="mt-8 rounded-full px-8 hover:bg-caramel"><Link to="/katalog">Lihat Katalog</Link></Button>
        </div>
        <img
          src={aboutImage.url}
          alt="Meja pengemasan dengan kotak kraft, kertas tisu, dan bunga kering"
          fetchPriority="high"
          width={1472}
          height={1104}
          className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lift"
        />
      </div>
    </main>
  );
}
