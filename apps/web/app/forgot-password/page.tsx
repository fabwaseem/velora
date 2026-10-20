import type { Metadata } from "next";
import { ForgotPasswordClient } from "./_components/ForgotPasswordClient";

export const metadata: Metadata = {
  title: "Reset Password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
