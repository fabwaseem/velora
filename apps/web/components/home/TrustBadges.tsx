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

const ICONS = [Truck, RotateCcw, ShieldCheck, Leaf];

export interface TrustBadgeItem {
  title: string;
  text: string;
}

export function TrustBadges({ items }: { items?: TrustBadgeItem[] } = {}) {
  const badges =
    items && items.length > 0
      ? items.map((item, i) => ({
          icon: ICONS[i % ICONS.length] ?? Truck,
          title: item.title,
          copy: item.text,
        }))
      : BADGES;
  return (
    <section aria-label="VELORA promises" className="bg-ivory">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ul className="grid grid-cols-1 divide-y divide-ink/10 border-y border-ink/10 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {badges.map((badge) => (
            <li
              key={badge.title}
              className="flex items-start gap-4 px-2 py-8 sm:px-6"
            >
              <badge.icon
                className="mt-0.5 size-6 shrink-0 text-bronze-deep"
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
