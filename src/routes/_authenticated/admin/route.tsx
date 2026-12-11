import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { LayoutDashboard, Package, Receipt, Settings, Store, Tags, TicketPercent, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

// Admin area: the page gate below hides the UI; the database rules are what actually stop non-admins.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (data !== true) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Dashboard Admin — Kina's Store" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { to: "/admin/produk", label: "Produk", icon: Package, exact: false },
  { to: "/admin/pesanan", label: "Pesanan", icon: Receipt, exact: false },
  { to: "/admin/kategori", label: "Kategori", icon: Tags, exact: false },
  { to: "/admin/promo", label: "Promo", icon: TicketPercent, exact: false },
  { to: "/admin/pelanggan", label: "Pelanggan", icon: Users, exact: false },
  { to: "/admin/pengaturan", label: "Pengaturan Toko", icon: Settings, exact: false },
] as const;

function AdminLayout() {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b bg-sidebar p-4 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r print:hidden">
        <p className="px-2 font-display text-xl font-semibold text-primary">Kina's Store</p>
        <p className="px-2 text-xs text-muted-foreground">Dashboard Admin</p>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:mt-6 lg:flex-col" aria-label="Menu admin">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary" }}
            >
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent lg:mt-4">
            <Store className="size-4" />
            Lihat Toko
          </Link>
        </nav>
      </aside>
      <div className="min-w-0 p-4 sm:p-8">
        <Outlet />
      </div>
    </div>
  );
}
