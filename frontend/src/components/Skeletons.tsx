export function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-3.5 px-2 py-2 md:px-3 md:py-2.5">
      <div className="shimmer h-[60px] w-10 shrink-0 rounded" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="shimmer h-3.5 w-3/4 rounded" />
        <div className="shimmer h-3 w-1/3 rounded" />
      </div>
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div className="px-5 pt-2 pb-10 md:px-14 md:pt-10">
      <div className="flex flex-col gap-7 lg:flex-row lg:gap-12">
        <div className="shimmer aspect-[2/3] w-[120px] shrink-0 rounded-md lg:w-[240px]" />
        <div className="flex flex-1 flex-col gap-4">
          <div className="shimmer h-8 w-2/3 rounded" />
          <div className="shimmer h-4 w-24 rounded" />
          <div className="shimmer mt-4 h-7 w-48 rounded" />
          <div className="mt-2 flex gap-3">
            <div className="shimmer h-10 w-20 rounded-lg" />
            <div className="shimmer h-10 w-36 rounded-lg" />
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <div className="shimmer h-3.5 w-full rounded" />
            <div className="shimmer h-3.5 w-full rounded" />
            <div className="shimmer h-3.5 w-4/5 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="shimmer h-12 w-8 shrink-0 rounded-[3px]" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="shimmer h-3.5 w-2/3 rounded" />
        <div className="shimmer h-3 w-1/3 rounded" />
      </div>
    </div>
  );
}
