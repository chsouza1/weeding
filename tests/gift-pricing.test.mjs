import assert from "node:assert/strict";
import test from "node:test";
import { defaultGiftPricing, quoteGiftPrice } from "../lib/gift-pricing.ts";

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

test("prévia preserva centavos e não acumula acréscimos ao editar novamente", () => {
  const first = quoteGiftPrice(5000.9, defaultGiftPricing);
  assert.equal(first.cardPrice, 5484.49);
  assert.equal(first.pixPrice, 5000.9);
  assert.deepEqual(quoteGiftPrice(5000.9, defaultGiftPricing), first);
  assert.equal(quoteGiftPrice(0.05, defaultGiftPricing).pixPrice, 0.05);
});
