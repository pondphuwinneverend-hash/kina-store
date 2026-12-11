import { Check } from "lucide-react";

import { ORDER_STATUSES } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export function StatusSteps({ status }: { status: string }) {
  const current = ORDER_STATUSES.findIndex((s) => s.id === status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {ORDER_STATUSES.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s.id} className="flex flex-col items-center gap-2 text-center" aria-current={i === current ? "step" : undefined}>
            <span className={cn("grid size-8 place-items-center rounded-full border text-xs font-semibold", done ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground")}>
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("text-xs", done ? "font-semibold" : "text-muted-foreground")}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const label = ORDER_STATUSES.find((s) => s.id === status)?.label ?? status;
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", status === "selesai" ? "bg-primary text-primary-foreground" : status === "menunggu_pembayaran" ? "bg-accent text-accent-foreground" : "border border-caramel bg-background text-primary")}>
      {label}
    </span>
  );
}
