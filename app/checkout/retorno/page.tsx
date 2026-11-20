import { PaymentReturn } from "@/components/site/PaymentReturn";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirmação do presente",
  description: "Acompanhe a confirmação do seu presente.",
};

export default async function CheckoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ transactionId?: string; resultado?: string; slug?: string; transaction_nsu?: string }>;
}) {
  const { transactionId, resultado, slug, transaction_nsu } = await searchParams;
  return <PaymentReturn transactionId={transactionId} result={resultado} infinitePaySlug={slug} infinitePayNsu={transaction_nsu} />;
}
