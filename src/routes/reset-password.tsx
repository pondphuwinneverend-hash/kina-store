import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Atur Ulang Password — Kina's Store" },
      { name: "description", content: "Buat password baru untuk akun Kina's Store Anda." },
      { property: "og:title", content: "Atur Ulang Password — Kina's Store" },
      { property: "og:description", content: "Buat password baru untuk akun Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  // The emailed link opens this page with type=recovery in the URL hash.
  useEffect(() => {
    setRecovery(window.location.hash.includes("type=recovery"));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return void toast.error("Konfirmasi password tidak sama.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error("Password gagal diperbarui. Minta tautan baru lalu coba lagi.");
    toast.success("Password berhasil diperbarui");
    void navigate({ to: "/" });
  };

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl bg-card p-8 shadow-soft">
        <h1 className="text-3xl font-semibold">Password baru</h1>
        {recovery === false ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">Tautan ini tidak berlaku. Minta tautan baru dari halaman masuk.</p>
            <Button asChild className="mt-6 rounded-full"><Link to="/auth">Ke Halaman Masuk</Link></Button>
          </>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="new-password">Password baru</Label>
              <Input id="new-password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="bg-background" />
            </div>
            <div>
              <Label htmlFor="confirm-password">Ulangi password</Label>
              <Input id="confirm-password" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="bg-background" />
            </div>
            <Button type="submit" size="lg" className="w-full rounded-full" disabled={busy}>Simpan Password</Button>
          </form>
        )}
      </div>
    </main>
  );
}
