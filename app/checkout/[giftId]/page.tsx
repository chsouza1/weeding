import type { Metadata } from "next";
import { CheckoutExperience } from "@/components/site/CheckoutExperience";

export const metadata: Metadata = {
  title: "Presentear",
  description: "Envie seu presente por Pix para Annelise e Carlos.",
};

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ giftId: string }>;
}) {
  const { giftId } = await params;
  return <CheckoutExperience giftId={giftId} />;
}
