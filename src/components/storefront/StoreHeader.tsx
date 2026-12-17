import { ArrowDown, MapPin, Search, Share2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useStoreStatus } from "@/hooks/use-store-status";
import { useHeroSettings } from "@/hooks/use-hero-settings";
import { useBusinessHours, storeStatus, DEFAULT_BUSINESS_HOURS } from "@/hooks/use-business-hours";
import heroImageFallback from "@/assets/meissa-hero-doces.webp.asset.json";

export function StoreHeader({
  query,
  onQueryChange,
  onViewMenu,
}: {
  query: string;
  onQueryChange: (v: string) => void;
  onViewMenu: () => void;
}) {
  const { isOpen } = useStoreStatus();
  const { data: hero } = useHeroSettings();
  const { data: hours } = useBusinessHours();
  const [searching, setSearching] = useState(false);

  const title = hero?.hero_title ?? "Meissa Vieira Confeitaria";
  const subtitle = hero?.hero_subtitle ?? "Confeitaria Artesanal";
  const status = storeStatus(hours ?? DEFAULT_BUSINESS_HOURS, isOpen);

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, text: `Confira o cardápio da ${title}!`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copiado!");
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copiado!");
      } catch {
        toast.error("Não foi possível compartilhar o link");
      }
    }
  }

  return (
    <header className="bg-brand-deep text-brand-deep-foreground">
      <div className="border-b border-white/10 bg-brand-deep text-brand-deep-foreground">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 px-4 py-2.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
          <p className="min-w-0 text-center text-[11px] font-medium leading-relaxed tracking-wide sm:text-xs">
            Entregamos em Cachoeira, São Félix, Muritiba e Capoeiruçu
          </p>
        </div>
      </div>

      <div className="border-b border-border/70 bg-card text-card-foreground">
        <div className="mx-auto grid min-h-16 max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          {searching ? (
            <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2 focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/15">
              <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Buscar uma delícia..."
                aria-label="Buscar no cardápio"
                className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
              />
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary shadow-soft" aria-hidden="true">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold leading-tight sm:text-lg">{title}</p>
                <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Feito com carinho</p>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1">
            {searching ? (
              <button
                type="button"
                aria-label="Fechar busca"
                onClick={() => {
                  onQueryChange("");
                  setSearching(false);
                }}
                className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Buscar produtos"
                onClick={() => setSearching(true)}
                className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
              >
                <Search className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Compartilhar loja"
              onClick={share}
              className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
            >
              <Share2 className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <section aria-labelledby="store-hero-title" className="relative isolate min-h-[480px] overflow-hidden sm:min-h-[520px]">
        <img
          src={hero?.hero_image_url || heroImageFallback.url}
          alt="Torta de morango com creme e torta de chocolate da confeitaria"
          width={1792}
          height={1008}
          fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[68%_center] sm:object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-hero" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-brand-deep/15" aria-hidden="true" />

        <div className="mx-auto flex min-h-[480px] max-w-5xl flex-col justify-end px-5 py-9 sm:min-h-[520px] sm:px-8 sm:py-12 lg:px-10">
          <div className="max-w-xl animate-store-enter">
            <div className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-semibold shadow-soft backdrop-blur-md ${status.open ? "border-white/25 bg-card/95 text-emerald-800" : "border-white/20 bg-brand-deep/85 text-brand-deep-foreground"}`}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${status.open ? "bg-emerald-500" : "bg-rose-400"}`} aria-hidden="true" />
              <span>{status.open ? "Aberto agora" : "Fechado"}</span>
              <span className="opacity-60" aria-hidden="true">•</span>
              <span className="font-medium">{status.message.replace(/^Loja (?:F|f)echada no momento\s*•?\s*/, "").replace(/^Loja aberta agora\s*—?\s*/, "") || "Consulte os horários"}</span>
            </div>

            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.24em] text-gold sm:text-sm">{subtitle}</p>
            <h1 id="store-hero-title" className="mt-3 max-w-lg text-balance font-display text-4xl font-semibold leading-[1.04] text-brand-deep-foreground sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-deep-foreground/85 sm:text-base">
              Tortas, bolos e doces feitos à mão para deixar o seu dia muito mais doce.
            </p>
            <button
              type="button"
              onClick={onViewMenu}
              className="group mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-card px-6 py-3 text-sm font-bold text-brand-deep shadow-glow transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent active:translate-y-0"
            >
              Ver cardápio
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </header>
  );
}
