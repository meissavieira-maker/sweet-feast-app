import { describe, expect, it } from "vitest";
import { checkoutDetailsSchema, formatBrazilianPhone, getCheckoutSummary, isValidBrazilianPhone } from "@/lib/checkout";

describe("telefone brasileiro do checkout", () => {
  it("aceita celular com DDD e aplica a máscara", () => {
    expect(isValidBrazilianPhone("(75) 99107-4216")).toBe(true);
    expect(formatBrazilianPhone("75991074216")).toBe("(75) 99107-4216");
  });

  it("recusa telefone incompleto antes de finalizar", () => {
    expect(isValidBrazilianPhone("12345")).toBe(false);
    const result = checkoutDetailsSchema.safeParse({ name: "Cliente", phone: "12345", mode: "retirada", cityId: "", address: "" });
    expect(result.success).toBe(false);
  });
});

describe("resumo de entrega", () => {
  it("calcula subtotal, taxa de Cachoeira e total", () => {
    expect(getCheckoutSummary(50, "entrega", "cachoeira")).toEqual({ subtotal: 50, deliveryFee: 7, total: 57 });
  });

  it("zera a taxa na retirada mesmo com uma cidade previamente escolhida", () => {
    expect(getCheckoutSummary(50, "retirada", "muritiba")).toEqual({ subtotal: 50, deliveryFee: 0, total: 50 });
  });
});
