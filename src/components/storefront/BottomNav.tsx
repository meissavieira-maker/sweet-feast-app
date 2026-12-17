import { ArrowRight, ShoppingBag } from "lucide-react";
import { formatBRL, useCart } from "@/lib/cart-context";

export function BottomNav({ onOrders }: { onOrders: () => void }) {
  const { count, total } = useCart();

  if (count === 0) return null;

  return (
    <aside aria-label="Resumo do carrinho" className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md animate-cart-bar sm:bottom-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border border-white/15 bg-brand-deep p-2.5 pl-4 text-brand-deep-foreground shadow-glow backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10" aria-hidden="true">
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-gold-foreground">{count}</span>
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-brand-deep-foreground/70">{count === 1 ? "1 item" : `${count} itens`}</p>
            <p className="truncate font-display text-lg font-semibold tabular-nums">{formatBRL(total)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOrders}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-card px-4 text-sm font-bold text-brand-deep shadow-soft transition-all hover:bg-accent active:scale-[0.98]"
        >
          Ver carrinho
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
