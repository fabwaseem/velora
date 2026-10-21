"use client";

import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BadgeCheck, Star, ThumbsUp } from "lucide-react";
import type { Product, Review } from "@/lib/data/types";
import { formatDate } from "@/lib/format";
import { markReviewHelpful } from "@/lib/services/catalog";
import { RatingStars } from "@/components/product/RatingStars";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface ReviewsProps {
  product: Product;
  initialReviews: Review[];
}

function reviewKey(review: Review): string {
  const record = review as unknown as Record<string, unknown>;
  return typeof record.id === "string"
    ? record.id
    : `${review.author}-${review.title}`;
}

function helpfulCount(review: Review): number {
  const record = review as unknown as Record<string, unknown>;
  const value = record.helpfulCount ?? record.helpful ?? 0;
  return typeof value === "number" ? value : 0;
}

type ReviewSort = "newest" | "highest" | "lowest" | "helpful";

export function Reviews({ product, initialReviews }: ReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [helped, setHelped] = useState<Set<string>>(new Set());
  const [helpfulBoost, setHelpfulBoost] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<ReviewSort>("newest");

  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const average = useMemo(() => {
    if (reviews.length === 0) return product.rating;
    return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  }, [reviews, product.rating]);

  const distribution = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const review of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(review.rating)));
      counts[star] = (counts[star] ?? 0) + 1;
    }
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = counts[stars] ?? 0;
      return {
        stars,
        count,
        pct: reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0,
      };
    });
  }, [reviews]);

  const sortedReviews = useMemo(() => {
    const list = [...reviews];
    switch (sort) {
      case "highest":
        return list.sort((a, b) => b.rating - a.rating);
      case "lowest":
        return list.sort((a, b) => a.rating - b.rating);
      case "helpful":
        return list.sort(
          (a, b) =>
            helpfulCount(b) +
            (helpfulBoost[reviewKey(b)] ?? 0) -
            (helpfulCount(a) + (helpfulBoost[reviewKey(a)] ?? 0)),
        );
      case "newest":
      default:
        return list.sort((a, b) => b.date.localeCompare(a.date));
    }
  }, [reviews, sort, helpfulBoost]);

  function markHelpful(review: Review) {
    const key = reviewKey(review);
    if (helped.has(key)) return;
    setHelped((prev) => new Set(prev).add(key));
    setHelpfulBoost((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    // Persist the vote for real reviews (API mode POSTs /reviews/:id/helpful;
    // mock mode resolves silently). Locally composed reviews have no server
    // id, so their count stays session-local.
    if (!key.startsWith("local-")) {
      void markReviewHelpful(key).catch(() => {
        /* the optimistic count stays; a failed vote is not fatal */
      });
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = "Please enter your name.";
    if (rating < 1) nextErrors.rating = "Please choose a star rating.";
    if (title.trim().length < 3) nextErrors.title = "Please add a short headline.";
    if (body.trim().length < 10)
      nextErrors.body = "Please write a little more (10+ characters).";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const review = {
      id: `local-${Date.now()}`,
      productSlug: product.slug,
      author: name.trim(),
      rating,
      date: new Date().toISOString(),
      title: title.trim(),
      body: body.trim(),
      verified: false,
      helpful: 0,
      helpfulCount: 0,
    } as unknown as Review;

    setReviews((prev) => [review, ...prev]);
    setName("");
    setRating(0);
    setTitle("");
    setBody("");
    setErrors({});
    toast.success("Thank you — your review is live.");
  }

  return (
    <section id="reviews" aria-label={`Reviews for ${product.name}`} className="scroll-mt-28">
      <p className="kicker text-clay">
        <span className="text-bronze">Reviews</span>
      </p>
      <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
        What wearers say
      </h2>

      <div className="mt-10 grid gap-10 lg:grid-cols-[280px_1fr] lg:gap-14">
        {/* Summary */}
        <div className="border border-ink/10 bg-cream p-6 lg:self-start">
          <p className="font-display text-6xl text-ink">{average.toFixed(1)}</p>
          <div className="mt-3">
            <RatingStars rating={average} showValue />
          </div>
          <p className="mt-2 text-sm text-clay">
            Based on {reviews.length}{" "}
            {reviews.length === 1 ? "review" : "reviews"}
          </p>
          <div className="mt-6 space-y-2">
            {distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="flex w-8 items-center gap-1 font-medium text-ink">
                  {row.stars}
                  <Star className="size-3 fill-bronze text-bronze" aria-hidden="true" />
                </span>
                <span
                  className="h-1.5 flex-1 bg-linen"
                  role="img"
                  aria-label={`${row.pct}% of reviews are ${row.stars} stars`}
                >
                  <span
                    className="block h-full bg-bronze"
                    style={{ width: `${row.pct}%` }}
                  />
                </span>
                <span className="w-9 text-right text-clay">{row.pct}%</span>
              </div>
            ))}
          </div>
          {product.reviewCount > reviews.length ? (
            <p className="mt-4 text-xs text-clay">
              Breakdown from the {reviews.length} reviews shown below, of{" "}
              {product.reviewCount} in total.
            </p>
          ) : null}
        </div>

        {/* List + form */}
        <div>
          {reviews.length > 1 ? (
            <div className="mb-2 flex items-center justify-end gap-2.5">
              <label
                htmlFor="review-sort"
                className="text-xs font-medium tracking-wide text-clay uppercase"
              >
                Sort by
              </label>
              <select
                id="review-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as ReviewSort)}
                className="h-10 border border-ink/20 bg-cream px-2.5 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-bronze focus-visible:outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
                <option value="helpful">Most helpful</option>
              </select>
            </div>
          ) : null}
          {reviews.length === 0 ? (
            <div className="border border-dashed border-ink/15 bg-cream px-6 py-12 text-center">
              <h3 className="font-display text-xl text-ink">
                No reviews yet — be the first
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-clay">
                Wearing this piece already? Share how it fits, feels and
                lasts below.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-ink/10">
              {sortedReviews.map((review) => {
                const key = reviewKey(review);
                const count = helpfulCount(review) + (helpfulBoost[key] ?? 0);
                const hasHelped = helped.has(key);
                return (
                  <li key={key} className="py-7 first:pt-0">
                    <article>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-semibold text-ink">
                          {review.author}
                        </span>
                        {review.verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-bronze-deep">
                            <BadgeCheck className="size-3.5" aria-hidden="true" />
                            Verified buyer
                          </span>
                        ) : null}
                        <span className="text-xs text-clay">
                          {formatDate(review.date)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <RatingStars rating={review.rating} size={13} />
                      </div>
                      <h3 className="mt-2.5 font-display text-lg text-ink">
                        {review.title}
                      </h3>
                      <p className="mt-1.5 max-w-2xl leading-relaxed text-clay">
                        {review.body}
                      </p>
                      <button
                        type="button"
                        onClick={() => markHelpful(review)}
                        disabled={hasHelped}
                        aria-pressed={hasHelped}
                        className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium text-clay transition-colors hover:text-ink disabled:text-bronze-deep"
                      >
                        <ThumbsUp className="size-3.5" aria-hidden="true" />
                        Helpful ({count})
                        {hasHelped ? " — thanks!" : ""}
                      </button>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Write a review */}
          <form
            onSubmit={onSubmit}
            noValidate
            className="mt-12 border border-ink/10 bg-parchment p-6 sm:p-8"
          >
            <h3 className="font-display text-2xl text-ink">Write a review</h3>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="review-name">Your name</Label>
                <Input
                  id="review-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "review-name-error" : undefined}
                  className="mt-2 h-11 rounded-none border-ink/20 bg-cream"
                  placeholder="e.g. Amara S."
                />
                {errors.name ? (
                  <p id="review-name-error" role="alert" className="mt-1.5 text-sm text-oxblood">
                    {errors.name}
                  </p>
                ) : null}
              </div>
              <div>
                <span id="review-rating-label" className="text-sm font-medium text-ink">
                  Your rating
                </span>
                <div
                  className="mt-2 flex gap-1"
                  role="radiogroup"
                  aria-labelledby="review-rating-label"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} star${star === 1 ? "" : "s"}`}
                      onClick={() => setRating(star)}
                      className="p-1"
                    >
                      <Star
                        className={`size-6 transition ${
                          star <= rating
                            ? "fill-bronze text-bronze"
                            : "text-taupe hover:text-bronze"
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                {errors.rating ? (
                  <p role="alert" className="mt-1.5 text-sm text-oxblood">
                    {errors.rating}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-5">
              <Label htmlFor="review-title">Headline</Label>
              <Input
                id="review-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={errors.title ? "review-title-error" : undefined}
                className="mt-2 h-11 rounded-none border-ink/20 bg-cream"
                placeholder="Sum it up in a line"
              />
              {errors.title ? (
                <p id="review-title-error" role="alert" className="mt-1.5 text-sm text-oxblood">
                  {errors.title}
                </p>
              ) : null}
            </div>
            <div className="mt-5">
              <Label htmlFor="review-body">Your review</Label>
              <Textarea
                id="review-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                aria-invalid={errors.body ? true : undefined}
                aria-describedby={errors.body ? "review-body-error" : undefined}
                className="mt-2 min-h-28 rounded-none border-ink/20 bg-cream"
                placeholder="How does it fit? How is the cloth? Would you buy it again?"
              />
              {errors.body ? (
                <p id="review-body-error" role="alert" className="mt-1.5 text-sm text-oxblood">
                  {errors.body}
                </p>
              ) : null}
            </div>
            <Button
              type="submit"
              className="mt-6 h-11 rounded-none bg-ink px-6 text-sm font-semibold text-ivory hover:bg-ink-2"
            >
              Submit review
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
