import assert from "node:assert/strict";
import test from "node:test";
import { cardInstallmentPlan, defaultGiftPricing, quoteGiftPrice } from "../lib/gift-pricing.ts";

test("cartão inclui 9,67% e Pix permanece exatamente no valor base", () => {
  assert.deepEqual(quoteGiftPrice(420, defaultGiftPricing), {
    cardPrice: 460.61, pixPrice: 420, interestFreeInstallments: 6, pixDiscountPercent: (46061 - 42000) / 46061 * 100,
  });
});

test("compensação da taxa é uma opção distinta e tem o mesmo arredondamento do backend", () => {
  const quote = quoteGiftPrice(420, { ...defaultGiftPricing, calculation: "COVER_FEE" });
  assert.equal(quote.cardPrice, 464.96);
  assert.equal(quote.pixPrice, 420);
});

test("abaixo de R$ 1.000 no cartão mantém só as parcelas sem juros", () => {
  const plan = cardInstallmentPlan(990, 6);
  assert.equal(plan.interestFree, 6);
  assert.equal(plan.maxInstallments, 6);
  assert.equal(plan.interestFromInstallment, null);
  assert.equal(plan.interestFreeAmount, 165);
});

test("a partir de R$ 1.000 no cartão mostra até 12x, sem aumentar as parcelas sem juros", () => {
  const plan = cardInstallmentPlan(1000, 6);
  assert.equal(plan.interestFree, 6);
  assert.equal(plan.interestFreeAmount, 1000 / 6);
  assert.equal(plan.maxInstallments, 12);
  assert.equal(plan.interestFromInstallment, 7);
  assert.equal(cardInstallmentPlan(1320, 6).maxInstallments, 12);
  assert.equal(cardInstallmentPlan(5000, 12).interestFromInstallment, null);
  assert.equal(cardInstallmentPlan(5000, 12).maxInstallments, 12);
});

test("prévia preserva centavos e não acumula acréscimos ao editar novamente", () => {
  const first = quoteGiftPrice(5000.9, defaultGiftPricing);
  assert.equal(first.cardPrice, 5484.49);
  assert.equal(first.pixPrice, 5000.9);
  assert.deepEqual(quoteGiftPrice(5000.9, defaultGiftPricing), first);
  assert.equal(quoteGiftPrice(0.05, defaultGiftPricing).pixPrice, 0.05);
});
