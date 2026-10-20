import type { Metadata } from "next";
import { ConfirmationClient } from "./_components/ConfirmationClient";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ConfirmationClient id={id} />;
}
