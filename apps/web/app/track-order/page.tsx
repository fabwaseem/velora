import type { Metadata } from "next";
import { TrackOrderClient } from "./_components/TrackOrderClient";

export const metadata: Metadata = {
  title: "Track Your Order",
  robots: { index: false, follow: false },
};

export default function TrackOrderPage() {
  return <TrackOrderClient />;
}
