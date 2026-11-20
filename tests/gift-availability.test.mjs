import assert from "node:assert/strict";
import test from "node:test";
import { giftAvailability } from "../lib/gift-availability.ts";

const gift = { quantity: 1, giftedQuantity: 0, remainingQuantity: 1, soldOut: false, receiptType: "PIX" };

test("uma reserva sem pagamento é temporária, mesmo com soldOut true", () => {
  assert.equal(giftAvailability(gift), "AVAILABLE");
  assert.equal(giftAvailability({ ...gift, remainingQuantity: 0, soldOut: true }), "RESERVED");
});

test("o presente só fica presenteado quando todas as contribuições foram pagas", () => {
  assert.equal(giftAvailability({ ...gift, giftedQuantity: 1, remainingQuantity: 0, soldOut: true }), "GIFTED");
  assert.equal(giftAvailability({ ...gift, quantity: 3, giftedQuantity: 1, remainingQuantity: 0, soldOut: true }), "RESERVED");
  assert.equal(giftAvailability({ ...gift, quantity: 3, giftedQuantity: 1, remainingQuantity: 1 }), "AVAILABLE");
});

test("expirar a reserva volta a disponibilizar o presente sem alterar a contagem paga", () => {
  const pending = { ...gift, remainingQuantity: 0, soldOut: true };
  assert.equal(giftAvailability(pending), "RESERVED");
  assert.equal(giftAvailability({ ...pending, remainingQuantity: 1, soldOut: false }), "AVAILABLE");
});

test("a marcação manual de já presenteado continua bloqueando o presente", () => {
  assert.equal(giftAvailability({ ...gift, manuallyGifted: true }), "GIFTED");
});

test("listas externas usam o estoque da loja e respeitam a marcação manual", () => {
  const external = { ...gift, receiptType: "LOJA_EXTERNA", giftedQuantity: 1, remainingQuantity: 0, soldOut: true };
  assert.equal(giftAvailability(external), "AVAILABLE");
  assert.equal(giftAvailability({ ...external, manuallyGifted: true }), "GIFTED");
});

test("contagens explícitas prevalecem sobre o indicador gifted legado", () => {
  assert.equal(giftAvailability({ ...gift, gifted: true, remainingQuantity: 0, soldOut: true }), "RESERVED");
  assert.equal(giftAvailability({ ...gift, giftedQuantity: undefined, gifted: true }), "GIFTED");
});
