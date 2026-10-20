"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      toast.error("Copying did not work here — you can type the code at the bag instead.");
      return;
    }
    setCopied(true);
    toast.success(`Code ${code} copied — it will apply at your bag.`);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex items-center gap-2 border border-ivory/30 px-3 py-1.5 text-xs font-semibold tracking-[0.14em] text-ivory uppercase transition-colors hover:bg-ivory hover:text-ink"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : "Copy code"}
    </button>
  );
}
