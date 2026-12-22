export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#111111] bg-white shadow-[4px_4px_0px_#111111] animate-pulse">
      <div className="aspect-square w-full bg-[#EFE8D5] border-b-2 border-[#111111]" />
      <div className="p-4 sm:p-5 space-y-3">
        <div className="h-3 w-20 rounded bg-neutral-200" />
        <div className="h-5 w-4/5 rounded bg-neutral-200" />
        <div className="flex gap-1.5 pt-2">
          <div className="h-5 w-16 rounded bg-[#DCFCE7]" />
          <div className="h-5 w-16 rounded bg-[#DCFCE7]" />
        </div>
        <div className="h-10 w-full rounded-xl bg-neutral-200 mt-3" />
      </div>
    </div>
  );
}
