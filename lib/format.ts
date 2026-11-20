export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);

export const formatPriceInput = (value: number) =>
  new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export function parsePriceInput(value: string): number | null {
  const input = value.trim();
  if (!input) return null;

  let normalized: string;
  // In Brazilian notation, 5.000 means five thousand, not five reais.
  if (/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(input)) {
    normalized = input.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+\.\d{1,2}$/.test(input)) {
    normalized = input;
  } else {
    throw new Error("Informe um valor válido, como 5.000 ou 5.000,90.");
  }

  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 999_999_999_999) {
    throw new Error("O valor deve estar entre R$ 0,01 e R$ 9.999.999.999,99.");
  }
  return cents / 100;
}

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));

export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));

export const normalizeTime = (value: string) => value.slice(0, 5);

export const statusLabel: Record<string, string> = {
  CREATING: "Criando",
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  FAILED: "Falhou",
  EXPIRED: "Expirado",
  CANCELLED: "Cancelado",
  REFUNDED: "Estornado",
};
