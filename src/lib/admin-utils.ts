import { supabase } from "@/integrations/supabase/client";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Uploads a product photo and returns a long-lived link to it (the photo storage is private). */
export async function uploadProductImage(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const bucket = supabase.storage.from("product-images");
  const { error } = await bucket.upload(path, file, { contentType: file.type });
  if (error) throw error;
  const tenYears = 60 * 60 * 24 * 365 * 10;
  const { data, error: signError } = await bucket.createSignedUrl(path, tenYears);
  if (signError || !data) throw signError ?? new Error("Gagal membuat tautan gambar");
  return data.signedUrl;
}

export function splitList(text: string): string[] {
  return text.split(",").map((s) => s.trim()).filter(Boolean);
}
