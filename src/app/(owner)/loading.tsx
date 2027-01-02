/** The shape of a page while it loads. */
export default function Loading() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-4 pt-[calc(env(safe-area-inset-top)+20px)] md:pt-0">
      <span className="sr-only">Loading</span>
      <span className="h-9 w-44 rounded-control bg-line" />
      <span className="h-12 rounded-control bg-line/70" />
      <span className="h-80 rounded-panel bg-line/70" />
    </div>
  );
}
