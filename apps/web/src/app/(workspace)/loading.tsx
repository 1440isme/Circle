export default function WorkspaceLoading() {
  return (
    <div className="flex-1 flex flex-col h-full w-full p-4 sm:p-6 gap-4 bg-white dark:bg-circle-dark-surface animate-pulse">
      <div className="flex items-center justify-between border-b border-circle-hairline/60 dark:border-circle-dark-hairline/60 pb-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-circle-hairline/70 dark:bg-circle-dark-hairline/70" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-32 rounded-md bg-circle-hairline/70 dark:bg-circle-dark-hairline/70" />
            <div className="h-2.5 w-20 rounded-md bg-circle-hairline/50 dark:bg-circle-dark-hairline/50" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-circle-hairline/60 dark:bg-circle-dark-hairline/60" />
          <div className="h-8 w-8 rounded-full bg-circle-hairline/60 dark:bg-circle-dark-hairline/60" />
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-end gap-3 py-2">
        <div className="flex items-end gap-2.5 max-w-md">
          <div className="h-7 w-7 rounded-full bg-circle-hairline/60 dark:bg-circle-dark-hairline/60 shrink-0" />
          <div className="h-12 w-56 rounded-2xl bg-circle-canvas dark:bg-circle-dark-canvas" />
        </div>
        <div className="flex items-end justify-end gap-2.5">
          <div className="h-10 w-44 rounded-2xl bg-circle-wash/80 dark:bg-circle-dark-wash/80" />
        </div>
        <div className="flex items-end gap-2.5 max-w-md">
          <div className="h-7 w-7 rounded-full bg-circle-hairline/60 dark:bg-circle-dark-hairline/60 shrink-0" />
          <div className="h-16 w-72 rounded-2xl bg-circle-canvas dark:bg-circle-dark-canvas" />
        </div>
      </div>

      <div className="h-11 w-full rounded-full bg-circle-canvas dark:bg-circle-dark-canvas border border-circle-hairline/60 dark:border-circle-dark-hairline/60" />
    </div>
  );
}
