import { Skeleton } from "@/components/ui/skeleton";

export default function CategoryLoading() {
  return (
    <div className="bg-ivory" aria-label="Loading category" role="status">
      <div className="flex min-h-[46dvh] items-end bg-linen">
        <div className="mx-auto w-full max-w-7xl px-4 pt-28 pb-12 sm:px-6 lg:px-8">
          <Skeleton className="h-4 w-40 bg-sand" />
          <Skeleton className="mt-5 h-16 w-80 max-w-full bg-sand" />
          <Skeleton className="mt-4 h-4 w-[28rem] max-w-full bg-sand" />
          <Skeleton className="mt-3 h-4 w-52 bg-sand" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
          <div className="hidden space-y-5 lg:block">
            <Skeleton className="h-5 w-24 bg-sand" />
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3 border-t border-ink/10 pt-5">
                <Skeleton className="h-4 w-28 bg-sand" />
                <Skeleton className="h-4 w-full bg-sand" />
                <Skeleton className="h-4 w-4/5 bg-sand" />
              </div>
            ))}
          </div>
          <div>
            <div className="mb-8 flex justify-end">
              <Skeleton className="h-10 w-48 bg-sand" />
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i}>
                  <Skeleton className="aspect-[3/4] w-full bg-sand" />
                  <Skeleton className="mt-4 h-4 w-3/4 bg-sand" />
                  <Skeleton className="mt-2 h-4 w-1/3 bg-sand" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
