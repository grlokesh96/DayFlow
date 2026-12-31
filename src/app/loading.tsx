import { Skeleton } from "@/components/ui/loading-state";

export default function Loading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading page">
      <Skeleton className="h-44 w-full rounded-xl" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-52 rounded-xl lg:col-span-2" />
        <Skeleton className="h-52 rounded-xl" />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  );
}
