import { Plus, Minus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Product } from "@/lib/products";
import { formatBRL, useCart } from "@/lib/cart-context";

function QuantityControl({ product, qty, compact = false }: { product: Product; qty: number; compact?: boolean }) {
  const { add, setQty } = useCart();
  return (
    <div className={`inline-flex animate-add-pop items-center rounded-xl bg-brand text-brand-foreground shadow-soft ${compact ? "h-9" : "h-10"}`} aria-label={`Quantidade de ${product.name} no carrinho`}>
      <button
        type="button"
        onClick={() => setQty(product.id, qty - 1)}
        aria-label={`Diminuir quantidade de ${product.name}`}
        className="flex h-full w-9 items-center justify-center rounded-l-xl transition-colors hover:bg-white/10"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span key={qty} className="min-w-6 animate-add-pop text-center text-sm font-extrabold tabular-nums" aria-live="polite">{qty}</span>
      <button
        type="button"
        onClick={() => add(product)}
        aria-label={`Aumentar quantidade de ${product.name}`}
        className="flex h-full w-9 items-center justify-center rounded-r-xl transition-colors hover:bg-white/10"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function ProductBadges({ product, soldOut }: { product: Product; soldOut: boolean }) {
  const badge = product.badge || (product.featured ? "Mais pedido" : null);
  if (soldOut) {
    return <span className="rounded-full bg-muted px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-muted-foreground shadow-soft">Esgotado</span>;
  }
  return (
    <div className="flex max-w-full flex-col items-start gap-1.5">
      {badge && <span className="max-w-full truncate rounded-full bg-gold px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-gold-foreground shadow-soft">{badge}</span>}
      {product.stock > 0 && product.stock <= 5 && <span className="rounded-full bg-cherry px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-cherry-foreground shadow-soft">Últimas unidades</span>}
    </div>
  );
}

/** Product list row; selecting an available product adds it to the cart. */
export function ProductRow({ product }: { product: Product }) {
  const { add, items } = useCart();
  const [added, setAdded] = useState(false);
  const soldOut = product.stock <= 0;
  const qty = items.find((item) => item.product.id === product.id)?.qty ?? 0;

  function addProduct() {
    if (soldOut) return;
    add(product);
    setAdded(true);
    toast.success(`${product.name} adicionado ao carrinho`);
    window.setTimeout(() => setAdded(false), 900);
  }

  return (
    <article className={`group grid grid-cols-[118px_minmax(0,1fr)] gap-3.5 rounded-3xl border bg-card p-3 transition-all duration-200 sm:grid-cols-[142px_minmax(0,1fr)] sm:gap-4 sm:p-4 ${soldOut ? "border-border/60" : "border-border/75 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-card"}`}>
      <div className="relative min-h-[150px] overflow-hidden rounded-2xl bg-muted sm:min-h-[164px]">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            width={500}
            height={500}
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 group-active:scale-105 ${soldOut ? "grayscale" : ""}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ShoppingBag className="h-7 w-7 opacity-40" />
          </div>
        )}
        <div className="absolute left-2 top-2 max-w-[calc(100%-16px)]"><ProductBadges product={product} soldOut={soldOut} /></div>
      </div>

      <div className="flex min-w-0 flex-col py-0.5">
        <h3 className="line-clamp-2 font-sans text-sm font-extrabold leading-snug tracking-normal text-foreground sm:text-base">{product.name}</h3>
        {product.description && (
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
            {product.description}
          </p>
        )}
        <div className="mt-auto pt-3">
          <p className={`font-display text-lg font-bold tabular-nums ${soldOut ? "text-muted-foreground" : "text-primary"} sm:text-xl`}>
            {soldOut ? "Indisponível" : formatBRL(product.price)}
          </p>
          <div className="mt-2.5">
            {soldOut ? (
              <button type="button" disabled aria-label={`${product.name} esgotado`} className="h-10 w-full cursor-not-allowed rounded-xl bg-muted text-xs font-bold text-muted-foreground opacity-70">Esgotado</button>
            ) : qty > 0 ? (
              <QuantityControl product={product} qty={qty} />
            ) : (
              <button
                type="button"
                onClick={addProduct}
                aria-label={`Adicionar ${product.name} ao carrinho`}
                className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all active:scale-[0.98] ${added ? "animate-add-pop bg-emerald-700 text-primary-foreground" : "bg-brand text-brand-foreground shadow-soft hover:brightness-110"}`}
              >
                <Plus className="h-4 w-4" />
                {added ? "Adicionado!" : "Adicionar"}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Square card used inside the "Mais pedidos" carousel. */
export function ProductHighlightCard({ product }: { product: Product }) {
  const { add, items } = useCart();
  const soldOut = product.stock <= 0;
  const qty = items.find((item) => item.product.id === product.id)?.qty ?? 0;

  function addProduct() {
    if (soldOut) return;
    add(product);
    toast.success(`${product.name} adicionado ao carrinho`);
  }

  return (
    <article className={`group w-48 shrink-0 overflow-hidden rounded-3xl border bg-card p-3 transition-all duration-200 sm:w-52 ${soldOut ? "border-border/60" : "border-border/80 hover:-translate-y-1 hover:border-primary/30 hover:shadow-card"}`}>
      <div className="relative aspect-[4/4.4] overflow-hidden rounded-2xl bg-muted">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            width={500}
            height={550}
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 group-active:scale-105 ${soldOut ? "grayscale" : ""}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground"><ShoppingBag className="h-7 w-7 opacity-40" /></div>
        )}
        <div className="absolute left-2 top-2 max-w-[calc(100%-16px)]"><ProductBadges product={product} soldOut={soldOut} /></div>
      </div>
      <h3 className="mt-3 line-clamp-2 min-h-10 font-sans text-sm font-extrabold leading-snug tracking-normal text-foreground">{product.name}</h3>
      <p className={`mt-2 font-display text-lg font-bold tabular-nums ${soldOut ? "text-muted-foreground" : "text-primary"}`}>{soldOut ? "Indisponível" : formatBRL(product.price)}</p>
      <div className="mt-3">
        {soldOut ? (
          <button type="button" disabled aria-label={`${product.name}, esgotado`} className="h-10 w-full cursor-not-allowed rounded-xl bg-muted text-xs font-bold text-muted-foreground opacity-70">Esgotado</button>
        ) : qty > 0 ? (
          <QuantityControl product={product} qty={qty} compact />
        ) : (
          <button type="button" onClick={addProduct} aria-label={`Adicionar ${product.name} ao carrinho`} className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand text-xs font-extrabold text-brand-foreground shadow-soft transition-all hover:brightness-110 active:scale-[0.98]">
            <Plus className="h-4 w-4" /> Adicionar
          </button>
        )}
      </div>
    </article>
  );
}
