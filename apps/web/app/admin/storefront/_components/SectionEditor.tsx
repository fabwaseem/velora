"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "@/components/admin/ImageField";
import type { HomeSection } from "@/lib/services/admin";

export const SECTION_LABELS: Record<string, string> = {
  hero: "Hero slider",
  categories: "Category tiles",
  featured_collections: "Featured collections",
  bestsellers: "Bestsellers",
  promo_band: "Promotional band",
  new_arrivals: "New arrivals",
  brand_story: "Brand story",
  testimonials: "Testimonials",
  social: "Social strip",
  newsletter: "Newsletter",
  trust_badges: "Trust badges",
  custom: "Custom content",
};

export const DATA_DRIVEN = [
  "categories",
  "featured_collections",
  "bestsellers",
  "new_arrivals",
  "social",
];

type Config = Record<string, unknown>;

function str(config: Config, key: string): string {
  const v = config[key];
  return typeof v === "string" ? v : "";
}

function TF({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
        {label}
      </span>
      <Input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-lg bg-white dark:bg-zinc-900"
      />
    </label>
  );
}

function TA({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
        {label}
      </span>
      <Textarea
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg bg-white dark:bg-zinc-900"
      />
    </label>
  );
}

interface Slide {
  image: string;
  kicker: string;
  title: string;
  sub: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
}

const EMPTY_SLIDE: Slide = {
  image: "",
  kicker: "",
  title: "",
  sub: "",
  primaryLabel: "",
  primaryHref: "",
  secondaryLabel: "",
  secondaryHref: "",
};

function asSlides(config: Config): Slide[] {
  const raw = config.slides;
  if (!Array.isArray(raw)) return [];
  return raw.map((s) => {
    const r = (s ?? {}) as Record<string, unknown>;
    const get = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
    return {
      image: get("image"),
      kicker: get("kicker"),
      title: get("title"),
      sub: get("sub"),
      primaryLabel: get("primaryLabel"),
      primaryHref: get("primaryHref"),
      secondaryLabel: get("secondaryLabel"),
      secondaryHref: get("secondaryHref"),
    };
  });
}

interface Testimonial {
  quote: string;
  author: string;
  role: string;
  rating: number;
}

function asTestimonials(config: Config): Testimonial[] {
  const raw = config.items;
  if (!Array.isArray(raw)) return [];
  return raw.map((t) => {
    const r = (t ?? {}) as Record<string, unknown>;
    return {
      quote: typeof r.quote === "string" ? r.quote : "",
      author: typeof r.author === "string" ? r.author : "",
      role: typeof r.role === "string" ? r.role : "",
      rating: typeof r.rating === "number" ? r.rating : 5,
    };
  });
}

interface Badge {
  title: string;
  text: string;
}

function asBadges(config: Config): Badge[] {
  const raw = config.items;
  if (!Array.isArray(raw)) return [];
  return raw.map((t) => {
    const r = (t ?? {}) as Record<string, unknown>;
    return {
      title: typeof r.title === "string" ? r.title : "",
      text: typeof r.text === "string" ? r.text : "",
    };
  });
}

/** Per-type configuration form for a homepage section. */
export function SectionConfigForm({
  section,
  config,
  onChange,
}: {
  section: HomeSection;
  config: Config;
  onChange: (config: Config) => void;
}) {
  const set = (key: string, value: unknown) => onChange({ ...config, [key]: value });

  if (DATA_DRIVEN.includes(section.type)) {
    return (
      <p className="text-sm text-zinc-500">
        This section is data-driven — it renders live catalog data (products,
        categories or collections) automatically. Use the toggle and ordering
        controls to manage it; there is nothing else to configure.
      </p>
    );
  }

  if (section.type === "hero") {
    const slides = asSlides(config);
    return (
      <div className="grid gap-4">
        <p className="text-sm text-zinc-500">
          Leave the slide list empty to build slides automatically from your
          categories and collections (the current behaviour), or define exact
          slides here.
        </p>
        {slides.map((slide, i) => (
          <div
            key={i}
            className="grid gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Slide {i + 1}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  set(
                    "slides",
                    slides.filter((_, j) => j !== i),
                  )
                }
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
                Image
              </span>
              <ImageField
                value={slide.image}
                onChange={(url) => {
                  const next = [...slides];
                  next[i] = { ...slide, image: url };
                  set("slides", next);
                }}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <TF
                label="Kicker"
                value={slide.kicker}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, kicker: v };
                  set("slides", next);
                }}
              />
              <TF
                label="Headline"
                value={slide.title}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, title: v };
                  set("slides", next);
                }}
              />
            </div>
            <TA
              label="Sub copy"
              rows={2}
              value={slide.sub}
              onChange={(v) => {
                const next = [...slides];
                next[i] = { ...slide, sub: v };
                set("slides", next);
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TF
                label="Primary button label"
                value={slide.primaryLabel}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, primaryLabel: v };
                  set("slides", next);
                }}
              />
              <TF
                label="Primary button link"
                value={slide.primaryHref}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, primaryHref: v };
                  set("slides", next);
                }}
              />
              <TF
                label="Secondary button label"
                value={slide.secondaryLabel}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, secondaryLabel: v };
                  set("slides", next);
                }}
              />
              <TF
                label="Secondary button link"
                value={slide.secondaryHref}
                onChange={(v) => {
                  const next = [...slides];
                  next[i] = { ...slide, secondaryHref: v };
                  set("slides", next);
                }}
              />
            </div>
          </div>
        ))}
        <Button
          variant="outline"
          className="h-9 w-fit rounded-lg"
          onClick={() => set("slides", [...slides, EMPTY_SLIDE])}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add slide
        </Button>
      </div>
    );
  }

  if (section.type === "promo_band" || section.type === "brand_story" || section.type === "custom") {
    return (
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TF label="Kicker" value={str(config, "kicker")} onChange={(v) => set("kicker", v)} />
          <TF label="Title" value={str(config, "title")} onChange={(v) => set("title", v)} />
        </div>
        <TA
          label={section.type === "custom" ? "Body" : "Text"}
          rows={4}
          value={str(config, section.type === "custom" ? "body" : "text")}
          onChange={(v) => set(section.type === "custom" ? "body" : "text", v)}
        />
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium tracking-wide text-zinc-500 uppercase">
            Image
          </span>
          <ImageField
            value={str(config, "image")}
            onChange={(url) => set("image", url)}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <TF label="Button label" value={str(config, "ctaLabel")} onChange={(v) => set("ctaLabel", v)} />
          <TF label="Button link" value={str(config, "ctaHref")} onChange={(v) => set("ctaHref", v)} />
        </div>
      </div>
    );
  }

  if (section.type === "testimonials") {
    const items = asTestimonials(config);
    return (
      <div className="grid gap-4">
        {items.map((t, i) => (
          <div
            key={i}
            className="grid gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Testimonial {i + 1}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  set(
                    "items",
                    items.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <TA
              label="Quote"
              rows={2}
              value={t.quote}
              onChange={(v) => {
                const next = [...items];
                next[i] = { ...t, quote: v };
                set("items", next);
              }}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <TF
                label="Author"
                value={t.author}
                onChange={(v) => {
                  const next = [...items];
                  next[i] = { ...t, author: v };
                  set("items", next);
                }}
              />
              <TF
                label="Role / location"
                value={t.role}
                onChange={(v) => {
                  const next = [...items];
                  next[i] = { ...t, role: v };
                  set("items", next);
                }}
              />
              <TF
                label="Rating (1–5)"
                value={String(t.rating)}
                onChange={(v) => {
                  const next = [...items];
                  next[i] = { ...t, rating: Math.min(5, Math.max(1, Number(v) || 5)) };
                  set("items", next);
                }}
              />
            </div>
          </div>
        ))}
        <Button
          variant="outline"
          className="h-9 w-fit rounded-lg"
          onClick={() =>
            set("items", [...items, { quote: "", author: "", role: "", rating: 5 }])
          }
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add testimonial
        </Button>
      </div>
    );
  }

  if (section.type === "newsletter") {
    return (
      <div className="grid gap-4">
        <TF label="Title" value={str(config, "title")} onChange={(v) => set("title", v)} />
        <TA label="Text" rows={2} value={str(config, "text")} onChange={(v) => set("text", v)} />
      </div>
    );
  }

  if (section.type === "trust_badges") {
    const items = asBadges(config);
    return (
      <div className="grid gap-4">
        <p className="text-sm text-zinc-500">
          Leave empty to use the built-in badges (free shipping, returns,
          secure checkout, support).
        </p>
        {items.map((b, i) => (
          <div key={i} className="grid gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-[1fr_1fr_auto]">
            <TF
              label="Title"
              value={b.title}
              onChange={(v) => {
                const next = [...items];
                next[i] = { ...b, title: v };
                set("items", next);
              }}
            />
            <TF
              label="Text"
              value={b.text}
              onChange={(v) => {
                const next = [...items];
                next[i] = { ...b, text: v };
                set("items", next);
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              className="self-end"
              onClick={() =>
                set(
                  "items",
                  items.filter((_, j) => j !== i),
                )
              }
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          className="h-9 w-fit rounded-lg"
          onClick={() => set("items", [...items, { title: "", text: "" }])}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add badge
        </Button>
      </div>
    );
  }

  return (
    <p className="text-sm text-zinc-500">No configuration for this section type.</p>
  );
}

export function MoveButtons({
  index,
  total,
  onMove,
}: {
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-col">
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-1"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        aria-label="Move up"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-1"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
        aria-label="Move down"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
