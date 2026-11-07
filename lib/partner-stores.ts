import type { PartnerStore } from "./types";

export const partnerStores: { value: PartnerStore; label: string; action: string }[] = [
  { value: "MAGAZINE_LUIZA", label: "Magazine Luiza", action: "Ver na Magalu" },
  { value: "HAVAN", label: "Havan", action: "Ver na Havan" },
  { value: "CAMICADO", label: "Camicado", action: "Ver na Camicado" },
  { value: "MERCADO_LIVRE", label: "Mercado Livre", action: "Ver no Mercado Livre" },
  { value: "SHOPEE", label: "Shopee", action: "Ver na Shopee" },
  { value: "AMAZON", label: "Amazon", action: "Ver na Amazon" },
  { value: "OUTRA", label: "Outra", action: "Ver na loja" },
];

export function partnerStoreDetails(store: PartnerStore | null | undefined) {
  return partnerStores.find((item) => item.value === store) ?? { value: "OUTRA" as const, label: "Loja externa", action: "Ver na loja" };
}
