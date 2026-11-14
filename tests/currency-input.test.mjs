import assert from "node:assert/strict";
import test from "node:test";
import { formatPriceInput, parsePriceInput } from "../lib/format.ts";

test("valor aceita milhares com ponto e centavos com vírgula sem mudar a quantia", () => {
  for (const [input, expected] of [
    ["5.000", 5000], ["5.000,90", 5000.9], ["5000,90", 5000.9],
    ["5000", 5000], ["1.234.567,89", 1234567.89], [" 5.000,90 ", 5000.9],
    ["5.000,9", 5000.9], ["0,01", 0.01], ["5", 5], ["5,50", 5.5],
    ["5000.90", 5000.9], ["5.00", 5], ["5.0", 5],
    ["9.999.999.999,99", 9999999999.99],
  ]) assert.equal(parsePriceInput(input), expected, input);
});

test("valor inválido é rejeitado sem arredondar ou remover separadores incorretos", () => {
  for (const input of ["0", "0,00", "-5", "5,000", "5.00,90", "5..000", "1,234.56",
    "5,00,90", "5.000.90", "1e3", "Infinity", "NaN", "abc", "5 000", "5,",
    "10.000.000.000,00", "9999999999999999999999999999999999"]) {
    assert.throws(() => parsePriceInput(input), /valor/, input);
  }
});

test("valor vazio continua opcional para a lista externa", () => {
  assert.equal(parsePriceInput(""), null);
  assert.equal(parsePriceInput("   "), null);
});

test("editar e salvar um valor formatado preserva os centavos e a quantia enviada à API", () => {
  assert.equal(formatPriceInput(5000.9), "5.000,90");
  assert.equal(formatPriceInput(5000), "5.000,00");
  for (const value of [0.01, 5, 1234.56, 5000, 5000.9, 9999999999.99]) {
    const price = parsePriceInput(formatPriceInput(value));
    assert.equal(price, value);
    assert.equal(JSON.parse(JSON.stringify({ price })).price, value);
  }
});
