import type { Metadata } from "next";
import { AccountGate } from "./_components/AccountGate";
import { AccountSidebar } from "./_components/AccountSidebar";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <AccountGate>
        <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
          <AccountSidebar />
          <div className="min-w-0">{children}</div>
        </div>
      </AccountGate>
    </div>
  );
}
