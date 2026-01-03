import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-10 w-48" />
      </div>
      
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-[140px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
      </div>
      
      <div className="grid gap-4 md:grid-cols-7">
        <Skeleton className="h-[300px] md:col-span-4 rounded-xl" />
        <Skeleton className="h-[300px] md:col-span-3 rounded-xl" />
      </div>
      
      <div className="space-y-2">
        <Skeleton className="h-10 w-[400px]" />
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    </div>
  );
} 