import type { Tables } from "@/integrations/supabase/types";

export type Product = Tables<"products">;
export type Category = Tables<"categories">;
export type StoreSettings = Tables<"store_settings">;
export type Review = Tables<"reviews">;
export type Order = Tables<"orders">;
export type OrderItem = Tables<"order_items">;
export type Address = Tables<"addresses">;
export type VoucherRow = Tables<"vouchers">;
export type Profile = Tables<"profiles">;

export type Catalog = {
  products: Product[];
  categories: Category[];
  settings: StoreSettings | null;
};
