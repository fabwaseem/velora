"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Panel, RatingStars, ReviewStatusBadge } from "@/components/admin/bits";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminQuery } from "@/components/admin/use-admin-query";
import { adminApi, formatDateTime } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { ReviewDto } from "@repo/contracts";

const PAGE_LIMIT = 12;
const TABS = ["PENDING", "APPROVED", "REJECTED", "ALL"];

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-sm text-clay">Loading…</p>}>
      <ReviewsInner />
    </Suspense>
  );
}

function ReviewsInner() {
  const searchParams = useSearchParams();
  const initial = searchParams.get("status");
  const [status, setStatus] = useState(
    initial && TABS.includes(initial) ? initial : "PENDING",
  );
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const list = useAdminQuery(
    () =>
      adminApi.reviews({
        page,
        limit: PAGE_LIMIT,
        status: status === "ALL" ? undefined : status,
      }),
    [page, status],
  );

  const act = async (review: ReviewDto, action: "approve" | "reject") => {
    setBusyId(review.id);
    try {
      if (action === "approve") await adminApi.approveReview(review.id);
      else await adminApi.rejectReview(review.id);
      toast.success(action === "approve" ? "Review approved" : "Review rejected");
      list.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const columns: Column<ReviewDto>[] = [
    {
      key: "review",
      header: "Review",
      cell: (r) => (
        <span className="block max-w-md">
          <span className="flex items-center gap-2">
            <RatingStars rating={r.rating} />
            <span className="font-semibold text-ink dark:text-zinc-100">{r.title}</span>
          </span>
          <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-clay dark:text-zinc-400">
            {r.body}
          </span>
        </span>
      ),
    },
    {
      key: "author",
      header: "Author",
      cell: (r) => (
        <span className="flex items-center gap-2.5">
          <Avatar className="size-8">
            <AvatarFallback className="bg-parchment text-[10px] font-bold text-bronze-deep dark:bg-white/8 dark:text-bronze-soft">
              {r.authorName
                .split(" ")
                .map((p) => p.charAt(0))
                .slice(0, 2)
                .join("")}
            </AvatarFallback>
          </Avatar>
          <span>
            <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-200">
              {r.authorName}
              {r.verified ? (
                <BadgeCheck className="size-3.5 text-emerald-700 dark:text-emerald-400" />
              ) : null}
            </span>
            <span className="block text-xs text-clay dark:text-zinc-500">
              {formatDateTime(r.createdAt)}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "product",
      header: "Product",
      cell: (r) => (
        <Link
          href={`/admin/products/${r.productSlug}`}
          className="font-medium whitespace-nowrap text-bronze-deep hover:underline dark:text-bronze-soft"
        >
          {r.productSlug}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <ReviewStatusBadge status={r.status} />,
    },
    {
      key: "helpful",
      header: "Helpful",
      align: "right",
      cell: (r) => r.helpfulCount ?? 0,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) => (
        <span className="flex items-center justify-end gap-1.5">
          {busyId === r.id ? (
            <Loader2 className="size-4 animate-spin text-clay" />
          ) : (
            <>
              {r.status !== "APPROVED" ? (
                <button
                  type="button"
                  onClick={() => act(r, "approve")}
                  className="flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  <Check className="size-3.5" /> Approve
                </button>
              ) : null}
              {r.status !== "REJECTED" ? (
                <button
                  type="button"
                  onClick={() => act(r, "reject")}
                  className="flex items-center gap-1 rounded-lg border border-oxblood/30 px-2.5 py-1.5 text-xs font-semibold text-oxblood transition-colors hover:bg-oxblood/6"
                >
                  <X className="size-3.5" /> Reject
                </button>
              ) : null}
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => {
              setStatus(t);
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold capitalize transition-all",
              status === t
                ? "border-ink bg-ink text-ivory dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-ink/12 bg-white text-ink hover:border-ink/35 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-300",
            )}
          >
            {t === "ALL" ? "All reviews" : `${t.charAt(0)}${t.slice(1).toLowerCase()}`}
          </button>
        ))}
      </div>

      <Panel>
        <DataTable
          rows={list.data?.items ?? []}
          columns={columns}
          rowKey={(r) => r.id}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyTitle="No reviews in this queue"
          emptySub={
            status === "APPROVED"
              ? "Reviews you approve appear here and on their product pages."
              : status === "REJECTED"
                ? "Rejected reviews are kept here for reference; they never appear on the storefront."
                : "New customer reviews land in Pending for moderation before they appear on product pages."
          }
          pagination={
            list.data
              ? {
                  page: list.data.page,
                  totalPages: list.data.totalPages,
                  total: list.data.total,
                  limit: list.data.limit,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      </Panel>
    </div>
  );
}
