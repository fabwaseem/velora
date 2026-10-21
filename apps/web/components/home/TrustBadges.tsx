import { Leaf, RotateCcw, ShieldCheck, Truck } from "lucide-react";

const BADGES = [
  {
    icon: Truck,
    title: "Free shipping",
    copy: "On all orders over $250, worldwide.",
  },
  {
    icon: RotateCcw,
    title: "60-day returns",
    copy: "Changed your mind? You have two full months.",
  },
  {
    icon: ShieldCheck,
    title: "Secure checkout",
    copy: "Encrypted payment, always. No card details stored.",
  },
  {
    icon: Leaf,
    title: "Considered materials",
    copy: "Natural fibres, traced to source.",
  },
];

export function TrustBadges() {
  return (
    <section aria-label="VELORA promises" className="bg-ivory">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ul className="grid grid-cols-1 divide-y divide-ink/10 border-y border-ink/10 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {BADGES.map((badge) => (
            <li
              key={badge.title}
              className="group flex items-start gap-4 px-2 py-9 transition-colors sm:px-6 hover:bg-cream"
            >
              <badge.icon
                className="mt-0.5 size-11 shrink-0 rounded-full border border-bronze/40 bg-cream p-2.5 text-bronze-deep transition-colors duration-300 group-hover:border-gold group-hover:bg-gold group-hover:text-noir"
                aria-hidden="true"
              />
              <span>
                <span className="block font-display text-lg text-ink">
                  {badge.title}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-clay">
                  {badge.copy}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
