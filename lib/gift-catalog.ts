const giftNameCollator = new Intl.Collator("pt-BR", {
  sensitivity: "base",
  numeric: true,
});

export function compareGiftNames(left: string, right: string) {
  return giftNameCollator.compare(left, right);
}

export function foldGiftSearch(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

export function giftMatchesQuery(name: string, query: string) {
  const folded = foldGiftSearch(query.trim());
  if (!folded) return true;
  return foldGiftSearch(name).includes(folded);
}

export function compareGifts<T extends { name: string; id: string }>(left: T, right: T) {
  return compareGiftNames(left.name, right.name) || left.id.localeCompare(right.id);
}
