import assert from "node:assert/strict";
import test from "node:test";
import { compareGifts, foldGiftSearch, giftMatchesQuery } from "../lib/gift-catalog.ts";

test("ordena nomes em português, com acentos e números", () => {
  const gifts = [
    { id: "1", name: "Máquina de Lavar" },
    { id: "2", name: "Aparelho De Jantar" },
    { id: "3", name: "Açúcar" },
    { id: "4", name: "acao" },
    { id: "5", name: "Kit 12 Potes" },
    { id: "6", name: "Kit 6 Taças" },
    { id: "7", name: "toalha de rosto" },
    { id: "8", name: "Toalha de banho" },
  ];
  assert.deepEqual(gifts.sort(compareGifts).map((gift) => gift.name), [
    "acao",
    "Açúcar",
    "Aparelho De Jantar",
    "Kit 6 Taças",
    "Kit 12 Potes",
    "Máquina de Lavar",
    "Toalha de banho",
    "toalha de rosto",
  ]);
});

test("a pesquisa ignora maiúsculas e acentos", () => {
  assert.equal(foldGiftSearch("Máquina"), "maquina");
  assert.equal(giftMatchesQuery("Máquina de Lavar Brastemp", "maquina"), true);
  assert.equal(giftMatchesQuery("Fritadeira Air Fryer", "forno"), false);
  assert.equal(giftMatchesQuery("Aspirador de Pó", "po"), true);
  assert.equal(giftMatchesQuery("Sanduicheira", "  SANDUICHEIRA "), true);
});
