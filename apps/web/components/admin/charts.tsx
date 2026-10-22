"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatCents, type RevenuePoint } from "@/lib/services/admin";
import { cn } from "@/lib/utils";

/* ─────────────────────────── Revenue area chart ───────────────────────── */

const W = 720;
const H = 240;
const PAD = { top: 14, right: 10, bottom: 26, left: 8 };

function compactMoney(cents: number): string {
  const dollars = cents / 100;
  if (Math.abs(dollars) >= 1000) return `$${(dollars / 1000).toFixed(1)}k`;
  return `$${Math.round(dollars)}`;
}

/** Dependency-free SVG area chart with hover crosshair + tooltip. */
export function RevenueChart({ series }: { series: RevenuePoint[] }) {
  const gradientId = useId();
  const [hover, setHover] = useState<number | null>(null);
  // Rendered width of the chart wrapper — drives x-label thinning and the
  // tooltip clamp so both stay legible at phone widths.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [wrapW, setWrapW] = useState(W);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWrapW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { points, maxCents } = useMemo(() => {
    const max = Math.max(1, ...series.map((p) => p.revenueCents));
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const pts = series.map((p, i) => ({
      x: PAD.left + (series.length <= 1 ? innerW / 2 : (i / (series.length - 1)) * innerW),
      y: PAD.top + innerH - (p.revenueCents / max) * innerH,
      ...p,
    }));
    return { points: pts, maxCents: max };
  }, [series]);

  if (series.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-sm text-clay">
        No revenue data for this range yet.
      </div>
    );
  }

  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const lastX = points[points.length - 1]?.x ?? PAD.left;
  const area = `${PAD.left},${H - PAD.bottom} ${line} ${lastX},${H - PAD.bottom}`;
  const hovered = hover !== null ? points[hover] : null;
  const gridLines = [0.25, 0.5, 0.75, 1];

  // One picker for mouse and touch: nearest point to a client X.
  const pick = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestDist = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(p.x - x);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    setHover(best);
  };

  // Keep x labels at least ~48px apart in rendered pixels: thin them out
  // beyond the desktop stride whenever the chart renders narrow.
  const unitSpacing =
    points.length > 1 ? (points[1]!.x - points[0]!.x) * (wrapW / W) : 0;
  const labelStep = Math.max(
    1,
    Math.ceil(points.length / 5),
    unitSpacing > 0 ? Math.ceil(48 / unitSpacing) : 1,
  );

  return (
    <div className="relative" ref={wrapRef}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label="Revenue over time"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) pick(t.clientX, e.currentTarget);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) pick(t.clientX, e.currentTarget);
        }}
        onTouchEnd={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a97c50" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#a97c50" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {gridLines.map((f) => {
          const y = PAD.top + (H - PAD.top - PAD.bottom) * (1 - f);
          return (
            <g key={f}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y}
                y2={y}
                className="stroke-ink/6 dark:stroke-white/8"
                strokeDasharray="3 4"
              />
              <text
                x={W - PAD.right}
                y={y - 4}
                textAnchor="end"
                className="fill-clay text-[10px] dark:fill-zinc-500"
              >
                {compactMoney(maxCents * f)}
              </text>
            </g>
          );
        })}

        <polygon points={area} fill={`url(#${gradientId})`} />
        <polyline
          points={line}
          fill="none"
          stroke="#a97c50"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {hovered ? (
          <g>
            <line
              x1={hovered.x}
              x2={hovered.x}
              y1={PAD.top}
              y2={H - PAD.bottom}
              className="stroke-ink/20 dark:stroke-white/25"
            />
            <circle cx={hovered.x} cy={hovered.y} r="4.5" fill="#a97c50" stroke="#fff" strokeWidth="2" />
          </g>
        ) : null}

        {points
          .filter((_, i) => i === 0 || i === points.length - 1 || i % labelStep === 0)
          .map((p) => (
            <text
              key={p.date}
              x={p.x}
              y={H - 6}
              textAnchor="middle"
              className="fill-clay text-[10px] dark:fill-zinc-500"
            >
              {new Date(`${p.date}T00:00:00Z`).toLocaleDateString("en-US", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              })}
            </text>
          ))}
      </svg>

      {hovered ? (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-center shadow-lg dark:bg-zinc-100"
          style={{
            // Clamp inside the wrapper so the tooltip never spills past
            // either edge on phones (tooltip is ~120px wide).
            left: Math.min(
              Math.max((hovered.x / W) * wrapW, 64),
              Math.max(64, wrapW - 64),
            ),
          }}
        >
          <p className="text-[11px] font-semibold text-ivory/70 dark:text-zinc-500">
            {new Date(`${hovered.date}T00:00:00Z`).toLocaleDateString("en-US", {
              weekday: "short",
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })}
          </p>
          <p className="text-sm font-bold text-ivory dark:text-zinc-900">
            {formatCents(hovered.revenueCents)}
          </p>
          <p className="text-[11px] text-ivory/70 dark:text-zinc-500">
            {hovered.ordersCount} orders
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ───────────────────────────── Donut chart ────────────────────────────── */

const DONUT_COLORS = [
  "#a97c50",
  "#3f7d5a",
  "#4a6fa5",
  "#b3543f",
  "#7a6fa0",
  "#c2a15c",
  "#5a8a8a",
  "#94586e",
  "#6b7f4e",
  "#8a8a8a",
];

export function DonutChart({
  data,
  size = 168,
}: {
  data: { label: string; value: number }[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 62;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 160 160" className="size-full -rotate-90">
          <circle cx="80" cy="80" r={r} fill="none" strokeWidth="17" className="stroke-ink/6 dark:stroke-white/8" />
          {total > 0 &&
            data.map((d, i) => {
              const frac = d.value / total;
              const dash = frac * c;
              const el = (
                <circle
                  key={d.label}
                  cx="80"
                  cy="80"
                  r={r}
                  fill="none"
                  stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                  strokeWidth="17"
                  strokeDasharray={`${Math.max(0, dash - 2)} ${c - dash + 2}`}
                  strokeDashoffset={-offset}
                  className="transition-all duration-500"
                />
              );
              offset += dash;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-display text-2xl font-semibold text-ink dark:text-zinc-50">
            {total.toLocaleString()}
          </p>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-clay uppercase dark:text-zinc-500">
            Orders
          </p>
        </div>
      </div>
      <ul className="min-w-44 flex-1 space-y-2">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2.5 text-[13px]">
            <span
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }}
            />
            <span className="flex-1 text-ink dark:text-zinc-300">{d.label}</span>
            <span className="font-semibold text-ink dark:text-zinc-100">{d.value}</span>
            <span className="w-11 text-right text-clay dark:text-zinc-500">
              {total > 0 ? `${Math.round((d.value / total) * 100)}%` : "—"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────────── Bar list ─────────────────────────────── */

export function BarList({
  items,
}: {
  items: { label: string; value: number; display: string; sub?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 flex-1 truncate font-medium text-ink dark:text-zinc-200">
              {item.label}
            </span>
            <span className="font-semibold text-ink dark:text-zinc-50">{item.display}</span>
          </div>
          {item.sub ? <p className="text-xs text-clay dark:text-zinc-500">{item.sub}</p> : null}
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/6 dark:bg-white/8">
            <div
              className="h-full rounded-full bg-bronze transition-all duration-700 ease-out"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export { cn as _cn };
