"use client";

import { useEffect } from "react";

import { useStore } from "@/lib/store/use-store";

/** Records the viewed product slug in the persisted recently-viewed list. */
export function RecordRecentlyViewed({ slug }: { slug: string }) {
  const recordRecentlyViewed = useStore((s) => s.recordRecentlyViewed);

  useEffect(() => {
    recordRecentlyViewed(slug);
  }, [slug, recordRecentlyViewed]);

  return null;
}

export default RecordRecentlyViewed;
