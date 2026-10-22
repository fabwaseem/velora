"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import type { Product } from "@/lib/data/types";
import { useStore } from "@/lib/store/use-store";
import { useMounted } from "@/lib/hooks/use-mounted";
import { formatPrice } from "@/lib/format";
import { Price } from "@/components/product/Price";
import {
  DeliveryInfo,
  type PaymentMethodLabel,
} from "./DeliveryInfo";
import { RatingStars } from "@/components/product/RatingStars";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

export interface BuyPanelProps {
  product: Product;
  categoryName?: string;
  /** Real payment methods from the public checkout endpoint (or the
   *  checkout defaults); rendered by DeliveryInfo. */
  paymentMethods?: PaymentMethodLabel[];
  /** Admin-managed store settings that the trust copy mirrors. */
  storeSettings?: { freeShipThreshold: number; returnsWindowDays: number } | null;
}

interface ColourOption {
  name: string;
  hex: string;
}

function normaliseColours(product: Product): ColourOption[] {
  return product.colors.map((colour) => ({ name: colour.name, hex: colour.hex }));
}

const SIZE_GUIDE_ROWS: [string, string, string, string][] = [
  ["XS", "4", "8", "31–32\""],
  ["S", "6", "10", "33–34\""],
  ["M", "8", "12", "35–36\""],
  ["L", "10", "14", "37–39\""],
  ["XL", "12", "16", "40–42\""],
];

export function BuyPanel({
  product,
  categoryName,
  paymentMethods = [],
  storeSettings = null,
}: BuyPanelProps) {
  const router = useRouter();
  const mounted = useMounted();
  const addToCart = useStore((state) => state.addToCart);
  const toggleWishlist = useStore((state) => state.toggleWishlist);
  const setCartOpen = useStore((state) => state.setCartOpen);
  const wishlist = useStore((state) => state.wishlist);

  const colours = useMemo(() => normaliseColours(product), [product]);
  const sizes = product.sizes;
  const inStock = product.inStock;
  const freeShipThreshold = storeSettings?.freeShipThreshold ?? 250;
  const returnsWindowDays = storeSettings?.returnsWindowDays ?? 60;

  const [selectedColour, setSelectedColour] = useState<string>(
    colours[0]?.name ?? ""
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  const wished = mounted && (wishlist ?? []).includes(product.slug);

  // Real per-variant stock (API product detail only; absent in mock mode
  // and on list payloads, where no numbers are shown at all). With a size
  // selected we total that size's rows for the chosen colour; before any
  // selection it is the total across every variant.
  const variantStock = useMemo(() => {
    const variants = product.variants;
    if (!variants || variants.length === 0) return null;
    if (selectedSize) {
      const rows = variants.filter(
        (variant) =>
          variant.size === selectedSize &&
          (colours.length === 0 || variant.colorName === selectedColour),
      );
      if (rows.length === 0) return null;
      return rows.reduce((sum, variant) => sum + variant.stock, 0);
    }
    return variants.reduce((sum, variant) => sum + variant.stock, 0);
  }, [product.variants, selectedSize, selectedColour, colours.length]);

  function validateSelection(): boolean {
    if (sizes.length > 0 && !selectedSize) {
      setSizeError("Please choose a size first.");
      toast.error("Please choose a size first.");
      return false;
    }
    setSizeError(null);
    return true;
  }

  function handleAddToBag() {
    if (!inStock || !validateSelection()) return;
    addToCart(product, selectedSize ?? "One Size", selectedColour, qty);
    toast.success(`${product.name} added to your bag.`);
    setCartOpen(true);
  }

  function handleBuyNow() {
    if (!inStock || !validateSelection()) return;
    addToCart(product, selectedSize ?? "One Size", selectedColour, qty);
    router.push("/checkout");
  }

  return (
    <div>
      <p className="kicker text-bronze-deep">
        {product.brandLine}
        {categoryName ? ` · ${categoryName}` : ""}
      </p>
      <h1 className="mt-3 font-display text-4xl leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
        {product.name}
      </h1>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <RatingStars rating={product.rating} showValue />
        <a
          href="#reviews"
          className="text-sm text-clay underline-offset-4 hover:text-ink hover:underline"
        >
          {product.reviewCount}{" "}
          {product.reviewCount === 1 ? "review" : "reviews"}
        </a>
      </div>

      <div className="mt-5">
        <Price
          price={product.price}
          compareAtPrice={product.compareAtPrice}
          size="lg"
        />
      </div>

      <p className="mt-5 leading-relaxed text-clay">{product.description}</p>

      {colours.length > 0 ? (
        <fieldset className="mt-8">
          <legend className="text-sm font-semibold text-ink">
            Colour —{" "}
            <span className="font-normal text-clay">{selectedColour}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {colours.map((colour) => {
              const selected = colour.name === selectedColour;
              return (
                <button
                  key={colour.name}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Select colour ${colour.name}`}
                  title={colour.name}
                  onClick={() => setSelectedColour(colour.name)}
                  className="group flex size-11 items-center justify-center rounded-full"
                >
                  <span
                    aria-hidden="true"
                    className={`size-10 rounded-full border transition ${
                      selected
                        ? "ring-2 ring-bronze ring-offset-2 ring-offset-ivory"
                        : "border-ink/20 group-hover:border-ink/50"
                    }`}
                    style={{ backgroundColor: colour.hex }}
                  />
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {sizes.length > 0 ? (
        <fieldset className="mt-8">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold text-ink">Size</legend>
            <Dialog>
              <DialogTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="rounded-none text-clay hover:text-ink"
                  />
                }
              >
                <Ruler className="size-4" aria-hidden="true" />
                Size guide
              </DialogTrigger>
              <DialogContent className="rounded-none sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="font-display text-xl">
                    Size guide
                  </DialogTitle>
                  <DialogDescription>
                    Measured in inches at the chest. Between sizes? We
                    recommend sizing up for tailored pieces.
                  </DialogDescription>
                </DialogHeader>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink/10 text-left text-xs tracking-wide text-clay uppercase">
                      <th scope="col" className="py-2 pr-3 font-semibold">Size</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">US</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">UK</th>
                      <th scope="col" className="py-2 font-semibold">EU / Chest</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SIZE_GUIDE_ROWS.map((row) => (
                      <tr key={row[0]} className="border-b border-ink/5">
                        <th scope="row" className="py-2 pr-3 text-left font-semibold">
                          {row[0]}
                        </th>
                        <td className="py-2 pr-3">{row[1]}</td>
                        <td className="py-2 pr-3">{row[2]}</td>
                        <td className="py-2">{row[3]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DialogContent>
            </Dialog>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const selected = size === selectedSize;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Select size ${size}`}
                  onClick={() => {
                    setSelectedSize(size);
                    setSizeError(null);
                  }}
                  className={`inline-flex h-11 min-w-12 items-center justify-center border px-3 text-sm font-semibold transition-colors ${
                    selected
                      ? "border-ink bg-ink text-ivory"
                      : "border-ink/20 bg-cream text-ink hover:border-ink"
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
          {sizeError ? (
            <p role="alert" className="mt-2.5 text-sm text-oxblood">
              {sizeError}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <p className="mt-7 flex items-center gap-2.5 text-sm" role="status">
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${inStock ? "bg-bronze" : "bg-oxblood"}`}
        />
        {inStock ? (
          <span className="text-ink">In stock — ships within 24 hours</span>
        ) : (
          <span className="text-oxblood">
            Sold out — join the waitlist in store for the next run
          </span>
        )}
      </p>

      {inStock && variantStock !== null && variantStock <= 5 ? (
        <p className="mt-1.5 text-sm font-medium text-oxblood" role="status">
          {variantStock === 0
            ? selectedSize
              ? `Sold out in size ${selectedSize} — please pick another size.`
              : "Sold out in the remaining sizes."
            : `Only ${variantStock} left${
                selectedSize ? ` in size ${selectedSize}` : ""
              } — order soon.`}
        </p>
      ) : null}

      <div
        id="buy-panel-actions"
        className="mt-6 flex flex-wrap items-stretch gap-3"
      >
        <div className="flex items-center border border-ink/20 bg-cream">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => setQty((value) => Math.max(1, value - 1))}
            disabled={qty <= 1}
            className="flex h-full w-11 items-center justify-center text-ink transition hover:bg-linen disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span
            className="w-8 text-center text-sm font-semibold"
            aria-label={`Quantity ${qty}`}
            role="status"
          >
            {qty}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQty((value) => Math.min(9, value + 1))}
            disabled={qty >= 9}
            className="flex h-full w-11 items-center justify-center text-ink transition hover:bg-linen disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <Button
          type="button"
          onClick={handleAddToBag}
          disabled={!inStock}
          className="h-12 flex-1 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2 disabled:opacity-50"
        >
          <ShoppingBag className="size-4" aria-hidden="true" />
          {inStock ? "Add to Bag" : "Sold Out"}
        </Button>

        <Button
          type="button"
          variant="outline"
          aria-pressed={wished}
          aria-label={
            wished
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          onClick={() => toggleWishlist(product.slug)}
          className="h-12 w-12 rounded-none border-ink/20 bg-transparent p-0 text-ink hover:bg-linen"
        >
          <Heart
            className={`size-5 ${wished ? "fill-oxblood text-oxblood" : ""}`}
            aria-hidden="true"
          />
        </Button>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={handleBuyNow}
        disabled={!inStock}
        className="mt-3 h-12 w-full rounded-none border-ink px-6 text-sm font-semibold text-ink hover:bg-linen disabled:opacity-50"
      >
        Buy Now
      </Button>

      <ul className="mt-7 grid grid-cols-3 gap-3 text-center">
        {[
          { icon: Truck, label: `Free over ${formatPrice(freeShipThreshold)}` },
          { icon: RotateCcw, label: `${returnsWindowDays}-day returns` },
          { icon: ShieldCheck, label: "Secure checkout" },
        ].map((item) => (
          <li
            key={item.label}
            className="flex flex-col items-center gap-1.5 border border-ink/10 bg-cream px-2 py-3 text-xs font-medium text-clay"
          >
            <item.icon className="size-4 text-bronze-deep" aria-hidden="true" />
            {item.label}
          </li>
        ))}
      </ul>

      <DeliveryInfo paymentMethods={paymentMethods} />

      <Separator className="my-8 bg-ink/10" />

      <Accordion defaultValue={["details"]} className="w-full">
        <AccordionItem value="details" className="border-ink/10">
          <AccordionTrigger className="font-semibold text-ink">
            Details & Fabric
          </AccordionTrigger>
          <AccordionContent>
            {product.details && product.details.length > 0 ? (
              <ul className="list-disc space-y-1.5 pl-5 text-clay">
                {product.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            ) : null}
            {product.fabric ? (
              <p className="mt-3 text-clay">
                <span className="font-semibold text-ink">Fabric:</span>{" "}
                {product.fabric}
              </p>
            ) : null}
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="shipping" className="border-ink/10">
          <AccordionTrigger className="font-semibold text-ink">
            Shipping & Returns
          </AccordionTrigger>
          <AccordionContent>
            <p className="text-clay">
              Orders ship within 24 hours from our atelier. Shipping is free
              worldwide on orders over {formatPrice(freeShipThreshold)}{" "}
              (otherwise a flat $12). Not quite right? Returns are free within{" "}
              {returnsWindowDays} days — pieces should be unworn with tags
              attached, and refunds land within 5 business days of arrival
              back with us.
            </p>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="care" className="border-ink/10">
          <AccordionTrigger className="font-semibold text-ink">
            Care
          </AccordionTrigger>
          <AccordionContent>
            <p className="text-clay">
              Treat this piece gently and it will return the favour for years.
              Follow the label inside the garment, favour cold washes and air
              drying, and remember — every VELORA piece includes free repairs
              for life.{" "}
              <Link href="/about" className="font-medium text-ink underline underline-offset-4">
                Learn about repairs
              </Link>
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
