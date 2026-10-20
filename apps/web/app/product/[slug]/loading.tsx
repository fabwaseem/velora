import { Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <div className="bg-ivory" aria-label="Loading product" role="status">
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <Skeleton className="h-4 w-64 max-w-full bg-sand" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex gap-4">
            <div className="hidden flex-col gap-3 sm:flex">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[3/4] w-20 bg-sand" />
              ))}
            </div>
            <Skeleton className="aspect-[3/4] flex-1 bg-sand" />
          </div>
          <div>
            <Skeleton className="h-3 w-40 bg-sand" />
            <Skeleton className="mt-4 h-12 w-4/5 bg-sand" />
            <Skeleton className="mt-4 h-5 w-48 bg-sand" />
            <Skeleton className="mt-6 h-7 w-28 bg-sand" />
            <div className="mt-6 space-y-2.5">
              <Skeleton className="h-4 w-full bg-sand" />
              <Skeleton className="h-4 w-11/12 bg-sand" />
              <Skeleton className="h-4 w-3/5 bg-sand" />
            </div>
            <Skeleton className="mt-9 h-4 w-32 bg-sand" />
            <div className="mt-3 flex gap-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="size-10 rounded-full bg-sand" />
              ))}
            </div>
            <Skeleton className="mt-9 h-4 w-20 bg-sand" />
            <div className="mt-3 flex gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-12 bg-sand" />
              ))}
            </div>
            <div className="mt-8 flex gap-3">
              <Skeleton className="h-12 w-32 bg-sand" />
              <Skeleton className="h-12 flex-1 bg-sand" />
            </div>
            <Skeleton className="mt-3 h-12 w-full bg-sand" />
          </div>
        </div>
        <div className="pb-20" />
      </div>
    </div>
  );
}
