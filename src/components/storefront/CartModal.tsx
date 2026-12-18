import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { formatBRL, useCart, type CartItem } from "@/lib/cart-context";
import { supabase } from "@/integrations/supabase/client";
import {
  DELIVERY_CITIES,
  checkoutDetailsSchema,
  formatBrazilianPhone,
  getCheckoutSummary,
  type DeliveryMode,
} from "@/lib/checkout";
import type { Product } from "@/lib/products";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStoreStatus } from "@/hooks/use-store-status";
import { useHeroSettings, DEFAULT_WHATSAPP_TEMPLATE } from "@/hooks/use-hero-settings";

const PICKUP_ADDRESS = "Rua Rodrigo Brandão, Número 32, Cachoeira - BA";
// Destination resolved from https://wa.me/message/MU4ONOLZI5GTF1.
const CARD_WHATSAPP_PHONE = "557591074216";
const CARD_REQUEST_LABEL = "solicitar pagamento via cartão de crédito";
const PIX_KEY = "meissavieira@hotmail.com";
const PIX_BENEFICIARY = "Meissa Vieira dos Santos Mendes";
const CLOSED_MESSAGE =
  "Pedidos do Festival de Tortas suspensos temporariamente. Lembrando que as entregas e retiradas ocorrerão neste domingo a partir das 14h!";

type PaymentMethod = "pix" | "card";
type CheckoutStep = 1 | 2 | 3;
type FieldName = "name" | "phone" | "cityId" | "address";
type FieldErrors = Partial<Record<FieldName, string>>;

type SuccessInfo = {
  orderId: string;
  name: string;
  phone: string;
  mode: DeliveryMode;
  address: string;
  items: CartItem[];
  total: number;
  paymentMethod?: PaymentMethod;
};

type PixInfo = {
  payment_id: string;
  qr_code: string;
  qr_code_base64: string;
  ticket_url: string;
};

const CHECKOUT_STEPS: { number: CheckoutStep; label: string }[] = [
  { number: 1, label: "Itens" },
  { number: 2, label: "Entrega e dados" },
  { number: 3, label: "Pagamento" },
];

export function CartModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { items, setQty, remove, add, total, count, clear } = useCart();
  const { isOpen: storeOpen } = useStoreStatus();
  const { data: heroSettings } = useHeroSettings();
  const [bumps, setBumps] = useState<{ pudim: Product | null; caseirinho: Product | null }>({ pudim: null, caseirinho: null });
  const [step, setStep] = useState<CheckoutStep>(1);
  const [mode, setMode] = useState<DeliveryMode>("entrega");
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cityId, setCityId] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [pix, setPix] = useState<PixInfo | null>(null);
  const [pending, setPending] = useState<SuccessInfo | null>(null);
  const [success, setSuccess] = useState<SuccessInfo | null>(null);

  const selectedCity = DELIVERY_CITIES.find((city) => city.id === cityId);
  const summary = getCheckoutSummary(total, mode, cityId);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from("products")
        .select("id, category, name, description, price, image_url, stock, badge")
        .eq("active", true)
        .gt("stock", 0);
      if (cancelled || !data) return;
      const pudim = data.find((product) => /pudim|pudins/i.test(product.name)) ?? null;
      const caseirinho = data.find((product) => /caseirinho/i.test(product.name)) ?? null;
      setBumps({ pudim: pudim as Product | null, caseirinho: caseirinho as Product | null });
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  function toggleBump(product: Product | null) {
    if (!product) return;
    const inCart = items.some((item) => item.product.id === product.id);
    if (inCart) remove(product.id);
    else add(product);
  }

  function clearError(field: FieldName) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function validateDetails() {
    const result = checkoutDetailsSchema.safeParse({ name, phone, mode, cityId, address });
    if (result.success) {
      setErrors({});
      return true;
    }
    const nextErrors: FieldErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (field === "name" || field === "phone" || field === "cityId" || field === "address") {
        nextErrors[field] ??= issue.message;
      }
    }
    setErrors(nextErrors);
    toast.error(result.error.issues[0]?.message ?? "Revise os dados do pedido.");
    return false;
  }

  function goToPayment() {
    if (validateDetails()) setStep(3);
  }

  async function handleCheckout(paymentMethod: PaymentMethod = method) {
    if (submitting || items.length === 0) return;
    if (!storeOpen) {
      toast.error(CLOSED_MESSAGE);
      return;
    }
    if (!validateDetails()) {
      setStep(2);
      return;
    }

    // Open during the user gesture so mobile browsers do not block the new tab.
    const whatsappWindow = paymentMethod === "card" ? window.open("about:blank", "_blank") : null;
    if (whatsappWindow) whatsappWindow.opener = null;
    setSubmitting(true);
    const fullAddress = mode === "entrega" && selectedCity
      ? `${address.trim().replace(/—/g, "-")} — ${selectedCity.label}`
      : PICKUP_ADDRESS;
    const snapshotItems = items.map((item) => ({ ...item }));
    const snapshotTotal = summary.total;
    const { data, error } = await supabase.rpc("place_order", {
      _customer_name: name.trim(),
      _customer_phone: phoneDigitsForOrder(phone),
      _mode: mode,
      _address: fullAddress,
      _delivery_fee: summary.deliveryFee,
      _items: items.map((item) => ({ product_id: item.product.id, quantity: item.qty })),
      _notes: paymentMethod === "card"
        ? "Solicitação de pagamento via cartão de crédito pelo WhatsApp — aguardando pagamento."
        : undefined,
    });

    if (error) {
      whatsappWindow?.close();
      setSubmitting(false);
      toast.error(error.message || "Não foi possível concluir o pedido");
      return;
    }

    const orderId = typeof data === "string" ? data : "";
    const pendingInfo: SuccessInfo = {
      orderId,
      name: name.trim(),
      phone: phoneDigitsForOrder(phone),
      mode,
      address: fullAddress,
      items: snapshotItems,
      total: snapshotTotal,
      paymentMethod,
    };

    try {
      if (paymentMethod === "pix") {
        setPending(pendingInfo);
        setPix({ payment_id: "", qr_code: "", qr_code_base64: "", ticket_url: "" });
        clear();
      } else {
        setSuccess(pendingInfo);
        clear();
        const url = buildCardWhatsAppUrl(pendingInfo, heroSettings?.whatsapp_template ?? DEFAULT_WHATSAPP_TEMPLATE);
        if (whatsappWindow) whatsappWindow.location.replace(url);
        else window.location.assign(url);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Falha ao iniciar pagamento";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleConfirmPaid() {
    if (!pending) return;
    setSuccess(pending);
    setPix(null);
  }

  function copyPix() {
    void navigator.clipboard.writeText(PIX_KEY).then(() => toast.success("Chave Pix copiada!"));
  }

  function handleClose(value: boolean) {
    if (!value) {
      setSuccess(null);
      setPix(null);
      setPending(null);
      setName("");
      setPhone("");
      setAddress("");
      setCityId("");
      setMethod("pix");
      setMode("entrega");
      setStep(1);
      setErrors({});
    }
    onOpenChange(value);
  }

  const showPix = Boolean(pix) && !success;
  const showCart = !success && !showPix;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="storefront-theme flex h-[100dvh] max-h-[100dvh] w-full max-w-xl flex-col gap-0 overflow-hidden rounded-none border-border bg-card p-0 sm:h-auto sm:max-h-[92vh] sm:rounded-3xl">
        <div className="shrink-0 border-b border-border bg-card px-5 py-4 sm:px-6">
          <DialogTitle className="pr-8 font-display text-xl font-semibold text-card-foreground sm:text-2xl">
            {success ? "Comanda pronta!" : showPix ? "Pagamento com Pix" : "Seu carrinho"}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {success
              ? "Revise o resumo e envie a comanda para a confeitaria."
              : showPix
                ? "Faça a transferência e depois envie sua comanda pelo WhatsApp."
                : `${count} ${count === 1 ? "item adicionado" : "itens adicionados"} · Etapa ${step} de 3`}
          </DialogDescription>

          {showCart && items.length > 0 && (
            <ol aria-label="Etapas do pedido" className="mt-4 grid grid-cols-3 gap-1">
              {CHECKOUT_STEPS.map((item) => {
                const complete = step > item.number;
                const active = step === item.number;
                return (
                  <li key={item.number} className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${complete || active ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>
                        {complete ? <Check className="h-3.5 w-3.5" /> : item.number}
                      </span>
                      <span className={`truncate text-[10px] font-semibold sm:text-xs ${active ? "text-primary" : "text-muted-foreground"}`}>{item.label}</span>
                    </div>
                    <span className={`mt-2 block h-1 rounded-full ${step >= item.number ? "bg-brand" : "bg-muted"}`} />
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain bg-background">
          {showPix && pending && (
            <div className="px-5 py-6 sm:px-6">
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary"><QrCode className="h-7 w-7" /></span>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Total para transferência</p>
                <p className="mt-1 font-display text-3xl font-semibold text-primary">{formatBRL(pending.total)}</p>
              </div>

              <div className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-soft">
                <dl className="space-y-3 text-sm">
                  <div><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Tipo de chave</dt><dd className="mt-1 font-medium">E-mail</dd></div>
                  <div><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Chave Pix</dt><dd className="mt-1 break-all font-mono text-sm">{PIX_KEY}</dd></div>
                  <div><dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Beneficiária</dt><dd className="mt-1 font-medium">{PIX_BENEFICIARY}</dd></div>
                </dl>
                <button type="button" onClick={copyPix} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-brand-foreground transition hover:brightness-110">
                  <Copy className="h-4 w-4" /> Copiar chave Pix
                </button>
              </div>

              <OrderReceipt info={pending} />

              <button type="button" onClick={handleConfirmPaid} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-cherry px-5 py-3 text-sm font-bold text-cherry-foreground shadow-glow transition hover:brightness-110">
                <CheckCircle2 className="h-5 w-5" /> Já fiz o Pix — preparar comanda
              </button>
              <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">O pedido será analisado pela confeitaria após o envio da comanda.</p>
            </div>
          )}

          {success && (
            <div className="px-5 py-7 sm:px-6">
              <div className="text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent text-primary"><CheckCircle2 className="h-9 w-9" /></span>
                <p className="mt-4 font-display text-2xl font-semibold">Obrigada, {success.name || "cliente"}!</p>
                <p className="mt-1 text-sm text-muted-foreground">Pedido <span className="font-mono font-semibold text-foreground">#{success.orderId.slice(0, 8).toUpperCase()}</span> registrado.</p>
                <span className="mt-3 inline-flex rounded-full bg-accent px-3 py-1.5 text-[11px] font-bold text-accent-foreground">
                  {success.paymentMethod === "card" ? "Aguardando pagamento com cartão" : "Pagamento Pix informado"}
                </span>
              </div>

              {success.mode === "retirada" && (
                <div className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Endereço para retirada</p><p className="mt-1 text-sm leading-relaxed">{PICKUP_ADDRESS}</p></div>
                </div>
              )}

              <OrderReceipt info={success} />

              <button
                type="button"
                onClick={() => success.paymentMethod === "card"
                  ? window.open(buildCardWhatsAppUrl(success, heroSettings?.whatsapp_template ?? DEFAULT_WHATSAPP_TEMPLATE), "_blank", "noopener,noreferrer")
                  : openWhatsAppOrder(success, heroSettings?.whatsapp_template ?? DEFAULT_WHATSAPP_TEMPLATE)}
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-whatsapp px-5 py-3 text-sm font-bold text-whatsapp-foreground shadow-glow transition hover:brightness-110"
              >
                <WhatsAppIcon className="h-5 w-5" /> Enviar comanda pelo WhatsApp
              </button>
              <button type="button" onClick={() => handleClose(false)} className="mt-3 min-h-10 w-full rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-accent hover:text-primary">Continuar comprando</button>
            </div>
          )}

          {showCart && (
            <div className="px-4 py-5 sm:px-6">
              {items.length === 0 ? (
                <div className="flex flex-col items-center py-14 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent text-primary"><ShoppingBag className="h-7 w-7" /></span>
                  <p className="mt-4 font-display text-xl font-semibold">Seu carrinho está vazio</p>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">Escolha uma delícia do cardápio para começar seu pedido.</p>
                </div>
              ) : (
                <>
                  {step === 1 && (
                    <section aria-labelledby="cart-items-title">
                      <div className="mb-4 flex items-end justify-between gap-3">
                        <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Revise suas escolhas</p><h2 id="cart-items-title" className="mt-1 font-display text-xl font-semibold">Itens do pedido</h2></div>
                        <span className="text-xs text-muted-foreground">{count} {count === 1 ? "item" : "itens"}</span>
                      </div>
                      <ul className="space-y-3">
                        {items.map(({ product, qty }) => (
                          <li key={product.id} className="rounded-2xl border border-border bg-card p-3 shadow-soft">
                            <div className="flex gap-3">
                              <ProductThumb product={product} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-sm font-bold leading-snug">{product.name}</h3>
                                  <button type="button" onClick={() => remove(product.id)} className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-accent hover:text-destructive" aria-label={`Remover ${product.name}`}><Trash2 className="h-4 w-4" /></button>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">{formatBRL(product.price)} cada</p>
                                <div className="mt-3 flex items-center justify-between gap-2">
                                  <div className="inline-flex h-9 items-center rounded-xl bg-secondary">
                                    <button type="button" onClick={() => setQty(product.id, qty - 1)} className="flex h-full w-9 items-center justify-center" aria-label={`Diminuir ${product.name}`}><Minus className="h-3.5 w-3.5" /></button>
                                    <span className="min-w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                                    <button type="button" onClick={() => setQty(product.id, qty + 1)} className="flex h-full w-9 items-center justify-center" aria-label={`Aumentar ${product.name}`}><Plus className="h-3.5 w-3.5" /></button>
                                  </div>
                                  <span className="font-display text-lg font-semibold text-primary">{formatBRL(product.price * qty)}</span>
                                </div>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>

                      {(bumps.pudim || bumps.caseirinho) && (
                        <div className="mt-5 rounded-2xl border border-dashed border-cherry/50 bg-accent/45 p-4">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-cherry"><Sparkles className="h-4 w-4" /> Combine com seu pedido</div>
                          <p className="mt-1 text-xs text-muted-foreground">Uma sugestão especial para deixar seu pedido ainda melhor.</p>
                          <div className="mt-3 space-y-2">
                            {bumps.pudim && <BumpRow product={bumps.pudim} checked={items.some((item) => item.product.id === bumps.pudim?.id)} onToggle={() => toggleBump(bumps.pudim)} label={`Leve ${bumps.pudim.name} por ${formatBRL(bumps.pudim.price)}`} />}
                            {bumps.caseirinho && <BumpRow product={bumps.caseirinho} checked={items.some((item) => item.product.id === bumps.caseirinho?.id)} onToggle={() => toggleBump(bumps.caseirinho)} label={`Adicione ${bumps.caseirinho.name} por ${formatBRL(bumps.caseirinho.price)}`} />}
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {step === 2 && (
                    <section aria-labelledby="delivery-details-title">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Como você quer receber?</p>
                      <h2 id="delivery-details-title" className="mt-1 font-display text-xl font-semibold">Entrega e seus dados</h2>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <ModeButton active={mode === "entrega"} onClick={() => setMode("entrega")} icon={<Bike className="h-5 w-5" />} label="Entrega" hint={selectedCity ? `${selectedCity.label} · ${formatBRL(selectedCity.fee)}` : "Escolha sua cidade"} />
                        <ModeButton active={mode === "retirada"} onClick={() => setMode("retirada")} icon={<Store className="h-5 w-5" />} label="Retirada" hint="Sem taxa" />
                      </div>

                      <div className="mt-5 space-y-4">
                        <Field label="Seu nome" id="checkout-name" error={errors.name}>
                          <input id="checkout-name" value={name} onChange={(event) => { setName(event.target.value); clearError("name"); }} placeholder="Nome e sobrenome" autoComplete="name" maxLength={120} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "checkout-name-error" : undefined} className="input" />
                        </Field>
                        <Field label="Telefone / WhatsApp" id="checkout-phone" error={errors.phone}>
                          <input id="checkout-phone" value={phone} onChange={(event) => { setPhone(formatBrazilianPhone(event.target.value)); clearError("phone"); }} placeholder="(75) 99999-9999" autoComplete="tel" inputMode="tel" maxLength={16} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "checkout-phone-error" : undefined} className="input" />
                        </Field>
                        {mode === "entrega" && (
                          <>
                            <Field label="Cidade de entrega" id="checkout-city" error={errors.cityId}>
                              <select id="checkout-city" value={cityId} onChange={(event) => { setCityId(event.target.value); clearError("cityId"); }} aria-invalid={Boolean(errors.cityId)} aria-describedby={errors.cityId ? "checkout-city-error" : undefined} className="input">
                                <option value="">Selecione sua cidade</option>
                                {DELIVERY_CITIES.map((city) => <option key={city.id} value={city.id}>{city.label} — {formatBRL(city.fee)}</option>)}
                              </select>
                            </Field>
                            <Field label="Endereço completo" id="checkout-address" error={errors.address}>
                              <textarea id="checkout-address" value={address} onChange={(event) => { setAddress(event.target.value); clearError("address"); }} placeholder="Rua, número, bairro e ponto de referência" autoComplete="street-address" maxLength={240} rows={3} aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "checkout-address-error" : undefined} className="input resize-none" />
                            </Field>
                          </>
                        )}
                        {mode === "retirada" && (
                          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
                            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                            <div><p className="text-xs font-bold">Retirada sem taxa</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{PICKUP_ADDRESS}</p></div>
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  {step === 3 && (
                    <section aria-labelledby="payment-title">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Última etapa</p>
                      <h2 id="payment-title" className="mt-1 font-display text-xl font-semibold">Como deseja pagar?</h2>
                      <div className="mt-4 space-y-3">
                        <ModeButton active={method === "pix"} onClick={() => setMethod("pix")} icon={<QrCode className="h-5 w-5" />} label="Pix" hint="Chave manual e comanda pelo WhatsApp" fullWidth />
                        <ModeButton active={method === "card"} onClick={() => setMethod("card")} icon={<CreditCard className="h-5 w-5" />} label="Cartão de crédito (PicPay)" hint="Solicite o pagamento pelo WhatsApp" fullWidth />
                      </div>
                      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-accent/55 p-4 text-xs leading-relaxed text-accent-foreground">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <p>{method === "card" ? "Seu pedido ficará aguardando pagamento. A comanda e a solicitação do cartão serão abertas prontas no WhatsApp." : "Após registrar o pedido, você verá a chave Pix e poderá enviar o comprovante com a comanda pelo WhatsApp."}</p>
                      </div>
                      <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
                        <p><span className="font-semibold text-foreground">Cliente:</span> {name}</p>
                        <p className="mt-1"><span className="font-semibold text-foreground">Recebimento:</span> {mode === "entrega" ? `Entrega em ${selectedCity?.label ?? "cidade selecionada"}` : "Retirada no local"}</p>
                      </div>
                    </section>
                  )}

                  {!storeOpen && (
                    <div className="mt-5 rounded-2xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-foreground" role="alert">
                      <p className="font-bold">Pedidos pausados</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{CLOSED_MESSAGE}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {showCart && items.length > 0 && (
          <div className="shrink-0 border-t border-border bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-soft sm:px-6">
            <OrderTotals subtotal={summary.subtotal} deliveryFee={summary.deliveryFee} total={summary.total} mode={mode} deliveryPending={mode === "entrega" && !selectedCity} compact />
            <div className="mt-3 flex gap-2">
              {step > 1 && (
                <button type="button" onClick={() => setStep((step - 1) as CheckoutStep)} disabled={submitting} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-4 text-sm font-bold text-foreground transition hover:bg-accent disabled:opacity-50"><ArrowLeft className="h-4 w-4" /><span className="hidden min-[380px]:inline">Voltar</span></button>
              )}
              <button
                type="button"
                disabled={(step === 3 && (!storeOpen || submitting)) || submitting}
                onClick={() => {
                  if (step === 1) setStep(2);
                  else if (step === 2) goToPayment();
                  else void handleCheckout();
                }}
                className="group inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-cherry px-4 py-3 text-center text-sm font-bold text-cherry-foreground shadow-glow transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                <span className="leading-snug">{submitting ? "Registrando pedido..." : step === 1 ? "Continuar" : step === 2 ? "Ir para o Pagamento" : !storeOpen ? "Pedidos suspensos" : method === "card" ? "Solicitar cartão e enviar comanda" : "Finalizar pedido com Pix"}</span>
                {!submitting && (step < 3 || storeOpen) && <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-foreground">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

function ProductThumb({ product }: { product: Product }) {
  return product.image_url ? (
    <img src={product.image_url} alt={product.name} loading="lazy" width={96} height={96} className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-24 sm:w-24" />
  ) : (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground sm:h-24 sm:w-24"><ShoppingBag className="h-6 w-6" /></div>
  );
}

function OrderTotals({ subtotal, deliveryFee, total, mode, deliveryPending = false, compact = false }: { subtotal: number; deliveryFee: number; total: number; mode: DeliveryMode; deliveryPending?: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div><dt className="text-[10px] text-muted-foreground">Subtotal</dt><dd className="mt-0.5 text-xs font-semibold tabular-nums">{formatBRL(subtotal)}</dd></div>
        <div><dt className="text-[10px] text-muted-foreground">{mode === "entrega" ? "Entrega" : "Retirada"}</dt><dd className="mt-0.5 text-xs font-semibold tabular-nums">{deliveryPending ? "A calcular" : deliveryFee === 0 ? "Grátis" : formatBRL(deliveryFee)}</dd></div>
        <div><dt className="text-[10px] text-muted-foreground">Total</dt><dd className="mt-0.5 font-display text-lg font-bold tabular-nums text-primary">{formatBRL(total)}</dd></div>
      </dl>
    );
  }
  return (
    <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
      <div className="flex justify-between gap-3 text-muted-foreground"><dt>Subtotal</dt><dd className="tabular-nums">{formatBRL(subtotal)}</dd></div>
      <div className="flex justify-between gap-3 text-muted-foreground"><dt>{mode === "entrega" ? "Taxa de entrega" : "Retirada"}</dt><dd className="tabular-nums">{deliveryPending ? "A calcular" : deliveryFee === 0 ? "Grátis" : formatBRL(deliveryFee)}</dd></div>
      <div className="flex items-end justify-between gap-3 pt-2 font-bold text-foreground"><dt>Total</dt><dd className="font-display text-2xl tabular-nums text-primary">{formatBRL(total)}</dd></div>
    </dl>
  );
}

function OrderReceipt({ info }: { info: SuccessInfo }) {
  const subtotal = info.items.reduce((sum, item) => sum + item.qty * item.product.price, 0);
  const deliveryFee = Math.max(0, info.total - subtotal);
  return (
    <section aria-label="Resumo do pedido" className="mt-5 rounded-2xl border border-border bg-card p-4 text-left shadow-soft">
      <h3 className="font-display text-lg font-semibold">Resumo do pedido</h3>
      <ul className="mt-3 space-y-2">
        {info.items.map((item) => (
          <li key={item.product.id} className="flex justify-between gap-3 text-xs">
            <span className="min-w-0 text-muted-foreground"><strong className="text-foreground">{item.qty}×</strong> {item.product.name}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formatBRL(item.product.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <OrderTotals subtotal={subtotal} deliveryFee={deliveryFee} total={info.total} mode={info.mode} />
    </section>
  );
}

function BumpRow({ product, checked, onToggle, label }: { product: Product; checked: boolean; onToggle: () => void; label: string }) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-all ${checked ? "border-cherry bg-card shadow-soft" : "border-border bg-card hover:border-cherry/50"}`}>
      <input type="checkbox" checked={checked} onChange={onToggle} className="h-5 w-5 shrink-0 accent-cherry" />
      <img src={product.image_url} alt={product.name} loading="lazy" width={56} height={56} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
      <span className="flex-1 text-xs font-medium leading-snug text-card-foreground">{label}</span>
    </label>
  );
}

function ModeButton({ active, onClick, icon, label, hint, fullWidth = false }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; hint: string; fullWidth?: boolean }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`flex min-h-[92px] flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all ${fullWidth ? "w-full" : "w-full min-w-0"} ${active ? "border-primary bg-accent shadow-soft ring-2 ring-primary/10" : "border-border bg-card hover:border-primary/40 hover:bg-accent/40"}`}>
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? "bg-brand text-brand-foreground" : "bg-secondary text-secondary-foreground"}`}>{icon}</span>
      <span className="text-sm font-extrabold leading-snug text-foreground">{label}</span>
      <span className="text-[11px] leading-relaxed text-muted-foreground">{hint}</span>
    </button>
  );
}

function phoneDigitsForOrder(value: string) {
  return value.replace(/\D/g, "").slice(0, 11);
}

function buildWhatsAppMessage(info: SuccessInfo, template: string) {
  const shortId = info.orderId ? info.orderId.slice(0, 8).toUpperCase() : "—";
  const modoLabel = info.mode === "entrega" ? "Entrega (Motoboy)" : "Retirada no Local";
  const endereco = info.mode === "entrega" ? info.address : PICKUP_ADDRESS;
  const itensTxt = info.items.map((item) => `\u{1F370} ${item.qty}x ${item.product.name} — ${formatBRL(item.product.price * item.qty)}`).join("\n");
  const vars: Record<string, string> = {
    id: shortId,
    cliente: info.name || "—",
    telefone: info.phone || "—",
    modo: modoLabel,
    endereco,
    itens: itensTxt,
    total: formatBRL(info.total),
  };
  const safeTemplate = template.includes("\uFFFD") ? DEFAULT_WHATSAPP_TEMPLATE : template;
  return safeTemplate.replace(/\{(\w+)\}/g, (_match, key: string) => Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : `{${key}}`);
}

function buildWhatsAppUrl(phone: string, message: string) {
  const params = new URLSearchParams();
  params.set("text", message.normalize("NFC"));
  return `https://wa.me/${phone}?${params.toString()}`;
}

function buildCardWhatsAppUrl(info: SuccessInfo, template: string) {
  const subtotal = info.items.reduce((sum, item) => sum + item.qty * item.product.price, 0);
  const message = `${CARD_REQUEST_LABEL}\n\n${buildWhatsAppMessage(info, template)}\n\nSubtotal: ${formatBRL(subtotal)}\nTaxa de entrega: ${formatBRL(Math.max(0, info.total - subtotal))}\nTotal: ${formatBRL(info.total)}\nPagamento: cartão de crédito — aguardando pagamento`;
  return buildWhatsAppUrl(CARD_WHATSAPP_PHONE, message);
}

function openWhatsAppOrder(info: SuccessInfo, template: string) {
  const message = buildWhatsAppMessage(info, template);
  window.open(buildWhatsAppUrl("5575991074216", message), "_blank", "noopener,noreferrer");
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M.057 24l1.687-6.163a11.867 11.867 0 01-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.82 11.82 0 018.413 3.488 11.82 11.82 0 013.48 8.414c-.003 6.554-5.338 11.89-11.893 11.89a11.9 11.9 0 01-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 001.51 5.26l-.999 3.648 3.978-.607zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.149-.174.198-.298.298-.496.099-.198.05-.372-.025-.521-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.71.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413z" />
    </svg>
  );
}
