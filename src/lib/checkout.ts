import { z } from "zod";

export const DELIVERY_CITIES = [
  { id: "cachoeira", label: "Cachoeira", fee: 7 },
  { id: "sao-felix", label: "São Félix", fee: 8 },
  { id: "capoeirucu", label: "Capoeiruçu", fee: 20 },
  { id: "muritiba", label: "Muritiba", fee: 20 },
] as const;

export type DeliveryMode = "entrega" | "retirada";

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, 11);
}

export function isValidBrazilianPhone(value: string) {
  const digits = phoneDigits(value);
  if (![10, 11].includes(digits.length)) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (digits.startsWith("00") || digits[0] === "0" || digits[1] === "0") return false;
  return digits.length === 11 ? digits[2] === "9" : /[2-9]/.test(digits[2] ?? "");
}

export function formatBrazilianPhone(value: string) {
  const digits = phoneDigits(value);
  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (digits.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4, 8)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5, 9)}`;
}

export const checkoutDetailsSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo.").max(120, "O nome deve ter até 120 caracteres."),
  phone: z.string().refine(isValidBrazilianPhone, "Informe um telefone brasileiro com DDD."),
  mode: z.enum(["entrega", "retirada"]),
  cityId: z.string(),
  address: z.string().trim().max(240, "O endereço deve ter até 240 caracteres."),
}).superRefine((value, ctx) => {
  if (value.mode !== "entrega") return;
  if (!DELIVERY_CITIES.some((city) => city.id === value.cityId)) {
    ctx.addIssue({ code: "custom", path: ["cityId"], message: "Selecione a cidade de entrega." });
  }
  if (value.address.length < 5) {
    ctx.addIssue({ code: "custom", path: ["address"], message: "Informe rua, número e bairro para a entrega." });
  }
});

export function getDeliveryFee(mode: DeliveryMode, cityId: string) {
  if (mode === "retirada") return 0;
  return DELIVERY_CITIES.find((city) => city.id === cityId)?.fee ?? 0;
}

export function getCheckoutSummary(subtotal: number, mode: DeliveryMode, cityId: string) {
  const deliveryFee = getDeliveryFee(mode, cityId);
  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
}
