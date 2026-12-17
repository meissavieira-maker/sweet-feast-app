import { Bike, Clock3, Store, UserRound } from "lucide-react";

const items = [
  { icon: Clock3, title: "40–60 min", text: "Tempo de entrega" },
  { icon: Bike, title: "R$ 7–20", text: "Taxa por cidade" },
  { icon: Store, title: "Retirada grátis", text: "Rua Rodrigo Brandão, 32" },
];

export function StoreInfoBar({ onProfile }: { onProfile?: () => void }) {
  return (
    <section aria-label="Informações de entrega e retirada" className="border-b border-border/80 bg-card">
      <div className="no-scrollbar mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 py-4 sm:grid sm:grid-cols-4 sm:px-6">
        {items.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex min-w-[190px] items-center gap-3 rounded-2xl bg-background px-3.5 py-3 sm:min-w-0 sm:px-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary" aria-hidden="true">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground sm:text-sm">{title}</p>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">{text}</p>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={onProfile}
          className="flex min-w-[170px] items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary/30 hover:bg-accent sm:min-w-0 sm:px-3"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary" aria-hidden="true">
            <UserRound className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold text-foreground sm:text-sm">Perfil da loja</span>
            <span className="mt-0.5 block truncate text-[10px] text-muted-foreground sm:text-[11px]">Horários e pagamento</span>
          </span>
        </button>
      </div>
    </section>
  );
}
