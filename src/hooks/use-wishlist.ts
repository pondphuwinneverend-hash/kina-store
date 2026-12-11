import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./use-auth";

export function useWishlist() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = ["wishlist", user?.id];

  const { data: ids = [] } = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("wishlists").select("product_id");
      if (error) throw error;
      return data.map((r) => r.product_id);
    },
  });

  const toggle = useMutation({
    mutationFn: async (productId: string) => {
      if (!user) throw new Error("Masuk dulu untuk menyimpan wishlist.");
      if (ids.includes(productId)) {
        const { error } = await supabase.from("wishlists").delete().eq("product_id", productId).eq("user_id", user.id);
        if (error) throw error;
        return false;
      }
      const { error } = await supabase.from("wishlists").insert({ product_id: productId, user_id: user.id });
      if (error) throw error;
      return true;
    },
    onSuccess: (added) => {
      toast.success(added ? "Ditambahkan ke wishlist" : "Dihapus dari wishlist");
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Wishlist gagal diperbarui"),
  });

  return { ids: user ? ids : [], toggle: (productId: string) => toggle.mutate(productId) };
}
