import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { Voucher } from "@/lib/pricing";
import { catalogQuery } from "@/lib/queries";
import type { Product } from "@/lib/types";

export type CartItem = { productId: string; variant: string; quantity: number };
type Stored = { items: CartItem[]; voucher: Voucher | null };

type CartState = Stored & {
  count: number;
  add: (productId: string, variant: string, quantity?: number) => void;
  setQuantity: (productId: string, variant: string, quantity: number) => void;
  remove: (productId: string, variant: string) => void;
  setVoucher: (voucher: Voucher | null) => void;
  clear: () => void;
};

const KEY = "kina-cart";
const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>({ items: [], voucher: null });
  const [hydrated, setHydrated] = useState(false);

  // Read the saved cart after mount so server and first client render match.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Stored>;
        setState({ items: Array.isArray(parsed.items) ? parsed.items : [], voucher: parsed.voucher ?? null });
      }
    } catch {
      // A broken saved cart starts empty.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, hydrated]);

  const value = useMemo<CartState>(() => {
    const same = (i: CartItem, productId: string, variant: string) => i.productId === productId && i.variant === variant;
    return {
      ...state,
      count: state.items.reduce((n, i) => n + i.quantity, 0),
      add: (productId, variant, quantity = 1) =>
        setState((s) => {
          const found = s.items.some((i) => same(i, productId, variant));
          const items = found
            ? s.items.map((i) => (same(i, productId, variant) ? { ...i, quantity: Math.min(99, i.quantity + quantity) } : i))
            : [...s.items, { productId, variant, quantity }];
          return { ...s, items };
        }),
      setQuantity: (productId, variant, quantity) =>
        setState((s) => ({
          ...s,
          items: s.items.map((i) => (same(i, productId, variant) ? { ...i, quantity: Math.max(1, Math.min(99, quantity)) } : i)),
        })),
      remove: (productId, variant) =>
        setState((s) => ({ ...s, items: s.items.filter((i) => !same(i, productId, variant)) })),
      setVoucher: (voucher) => setState((s) => ({ ...s, voucher })),
      clear: () => setState({ items: [], voucher: null }),
    };
  }, [state]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}

export type CartLine = CartItem & { product: Product; lineTotal: number };

/** Cart items joined with current catalog prices; items whose product is gone are left out. */
export function useCartLines() {
  const { items } = useCart();
  const { data, isPending } = useQuery(catalogQuery);
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = data?.products.find((p) => p.id === item.productId);
    if (product) lines.push({ ...item, product, lineTotal: product.price * item.quantity });
  }
  return { lines, subtotal: lines.reduce((s, l) => s + l.lineTotal, 0), isPending };
}
