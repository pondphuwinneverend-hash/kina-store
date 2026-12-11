import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/pengaturan")({ component: AdminSettings });

const FIELDS = [
  { key: "promo_banner", label: "Banner promo (tampil di atas menu)", max: 160 },
  { key: "whatsapp", label: "Kontak WhatsApp (contoh: 6281234567890)", max: 20 },
  { key: "bank_name", label: "Nama bank", max: 40 },
  { key: "bank_account_no", label: "Nomor rekening", max: 40 },
  { key: "bank_account_name", label: "Atas nama rekening", max: 80 },
] as const;
type Form = Record<(typeof FIELDS)[number]["key"], string>;

function AdminSettings() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>({ promo_banner: "", whatsapp: "", bank_name: "", bank_account_no: "", bank_account_name: "" });
  const { data } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data: row, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return row;
    },
  });
  useEffect(() => {
    if (data) setForm({ promo_banner: data.promo_banner, whatsapp: data.whatsapp, bank_name: data.bank_name, bank_account_no: data.bank_account_no, bank_account_name: data.bank_account_name });
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("store_settings").update(form).eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pengaturan toko tersimpan");
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: () => toast.error("Pengaturan gagal disimpan"),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Pengaturan Toko</h1>
      <form className="max-w-xl space-y-4 rounded-2xl bg-card p-6" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        {FIELDS.map((f) => (
          <div key={f.key}>
            <Label htmlFor={`s-${f.key}`}>{f.label}</Label>
            <Input id={`s-${f.key}`} maxLength={f.max} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className="bg-background" />
          </div>
        ))}
        <Button type="submit" className="rounded-full" disabled={save.isPending}>Simpan Pengaturan</Button>
      </form>
    </div>
  );
}
