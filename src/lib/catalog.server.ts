import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { Catalog, Review } from "./types";

// Public, read-only client for SSR: only reaches rows the anon policies expose.
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function fetchCatalog(): Promise<Catalog> {
  const sb = publicClient();
  const [products, categories, settings] = await Promise.all([
    sb.from("products").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(500),
    sb.from("categories").select("*").order("sort_order"),
    sb.from("store_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (products.error || categories.error) {
    console.error(products.error ?? categories.error);
    throw new Error("Katalog tidak dapat dimuat");
  }
  return { products: products.data, categories: categories.data, settings: settings.data ?? null };
}

export async function fetchReviews(productId: string): Promise<Review[]> {
  const { data, error } = await publicClient()
    .from("reviews")
    .select("*")
    .eq("product_id", productId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error(error);
    return [];
  }
  return data;
}
