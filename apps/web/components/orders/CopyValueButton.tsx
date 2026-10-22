"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

/**
 * Copy-to-clipboard button for long payment values (account number,
 * IBAN). 40px hit area; on success the icon swaps to a check for 2s
 * and a toast confirms. Used by the checkout bank panel and the
 * post-order PaymentInfoPanel so both behave identically.
 */
export function CopyValueButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied`);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy didn't work — press and hold the number to copy it.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={`Copy ${label.toLowerCase()}`}
      title={copied ? "Copied" : `Copy ${label.toLowerCase()}`}
      className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center text-clay transition-colors hover:text-bronze-deep"
    >
      {copied ? (
        <Check className="size-4 text-bronze-deep" />
      ) : (
        <Copy className="size-4" />
      )}
    </button>
  );
}

export default CopyValueButton;
