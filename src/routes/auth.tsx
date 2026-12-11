import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Masuk atau Daftar — Kina's Store" },
      { name: "description", content: "Masuk ke akun Kina's Store untuk checkout, melihat pesanan, dan menyimpan wishlist." },
      { property: "og:title", content: "Masuk atau Daftar — Kina's Store" },
      { property: "og:description", content: "Masuk ke akun Kina's Store Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "masuk" | "daftar" | "lupa";

function GoogleButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      disabled={busy}
      className="h-10 w-full rounded-full border-[#747775] bg-[#FFFFFF] pl-3 pr-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
      onClick={async () => {
        setBusy(true);
        const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
        if (result.error) {
          toast.error("Masuk dengan Google gagal. Coba lagi.");
          setBusy(false);
        }
      }}
    >
      <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="mr-0.5 !size-[18px]">
        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
        <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
      </svg>
      Lanjutkan dengan Google
    </Button>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<Mode>("masuk");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // Already signed in (or just signed in): continue to where the visitor was heading.
  useEffect(() => {
    if (ready && user) router.history.replace(search.redirect ?? "/");
  }, [ready, user, router, search.redirect]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    if (mode === "daftar" && password !== confirm) return void toast.error("Konfirmasi password tidak sama.");
    setBusy(true);
    try {
      if (mode === "masuk") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error("Email atau password salah, atau email belum dikonfirmasi.");
        // "Ingat Saya" off: the session ends when the browser is closed (see AuthProvider).
        if (remember) window.localStorage.removeItem("kina-session-only");
        else {
          window.localStorage.setItem("kina-session-only", "1");
          window.sessionStorage.setItem("kina-session-alive", "1");
        }
      } else if (mode === "daftar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (error) throw new Error(error.message);
        if (!data.session) setNotice("Pendaftaran berhasil. Cek email Anda dan klik tautan konfirmasi untuk mulai masuk.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw new Error(error.message);
        setNotice("Jika email terdaftar, tautan untuk mengatur ulang password sudah dikirim.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "masuk" ? "Selamat datang kembali" : mode === "daftar" ? "Buat akun baru" : "Lupa password";
  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl bg-card p-8 shadow-soft">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "lupa" ? "Masukkan email Anda, kami kirimkan tautan untuk membuat password baru." : "Masuk untuk checkout, melihat pesanan, dan menyimpan wishlist."}
        </p>

        {notice && <p role="status" className="mt-5 rounded-xl bg-background p-4 text-sm">{notice}</p>}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "daftar" && (
            <div>
              <Label htmlFor="name">Nama lengkap</Label>
              <Input id="name" required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="bg-background" />
            </div>
          )}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-background" />
          </div>
          {mode !== "lupa" && (
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" required minLength={8} autoComplete={mode === "masuk" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="bg-background" />
            </div>
          )}
          {mode === "daftar" && (
            <div>
              <Label htmlFor="confirm">Ulangi password</Label>
              <Input id="confirm" type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="bg-background" />
            </div>
          )}
          {mode === "masuk" && (
            <div className="flex items-center justify-between text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
                Ingat Saya
              </label>
              <button type="button" className="cursor-pointer text-primary underline-offset-4 hover:underline" onClick={() => setMode("lupa")}>
                Lupa Password?
              </button>
            </div>
          )}
          <Button type="submit" size="lg" className="w-full rounded-full hover:bg-caramel" disabled={busy}>
            {mode === "masuk" ? "Masuk" : mode === "daftar" ? "Daftar" : "Kirim Tautan"}
          </Button>
        </form>

        {mode !== "lupa" && (
          <>
            <p className="my-5 text-center text-xs text-muted-foreground">atau</p>
            <GoogleButton />
          </>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === "masuk" ? "Belum punya akun? " : "Sudah punya akun? "}
          <button type="button" className="cursor-pointer font-semibold text-primary underline-offset-4 hover:underline" onClick={() => { setNotice(""); setMode(mode === "masuk" ? "daftar" : "masuk"); }}>
            {mode === "masuk" ? "Daftar" : "Masuk"}
          </button>
        </p>
      </div>
    </main>
  );
}
