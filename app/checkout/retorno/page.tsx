import { PaymentReturn } from "@/components/site/PaymentReturn";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirmação do presente",
  description: "Acompanhe a confirmação do seu presente.",
};

export default async function CheckoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ transactionId?: string; resultado?: string }>;
}) {
  const { transactionId, resultado } = await searchParams;
  return <PaymentReturn transactionId={transactionId} result={resultado} />;
}
