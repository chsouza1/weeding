import type { Metadata } from "next";
import { GiftCatalog } from "@/components/site/GiftCatalog";

export const metadata: Metadata = {
  title: "Lista de presentes",
  description:
    "Escolha um presente simbólico para Annelise e Carlos e envie o valor por Pix.",
};

export default function GiftsPage() {
  return <GiftCatalog />;
}
