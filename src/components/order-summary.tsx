import { formatRupiah } from "@/lib/pricing";

type Totals = { subtotal: number; discount: number; shipping: number; total: number };

export function OrderSummary({ totals, shippingLabel = "Ongkos kirim" }: { totals: Totals; shippingLabel?: string }) {
  const row = "flex items-center justify-between text-sm";
  return (
    <dl className="space-y-2.5">
      <div className={row}><dt className="text-muted-foreground">Subtotal</dt><dd>{formatRupiah(totals.subtotal)}</dd></div>
      {totals.discount > 0 && (
        <div className={row}><dt className="text-muted-foreground">Diskon</dt><dd>-{formatRupiah(totals.discount)}</dd></div>
      )}
      <div className={row}>
        <dt className="text-muted-foreground">{shippingLabel}</dt>
        <dd>{totals.shipping === 0 ? "Gratis" : formatRupiah(totals.shipping)}</dd>
      </div>
      <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
        <dt>Total</dt><dd className="text-primary">{formatRupiah(totals.total)}</dd>
      </div>
    </dl>
  );
}
