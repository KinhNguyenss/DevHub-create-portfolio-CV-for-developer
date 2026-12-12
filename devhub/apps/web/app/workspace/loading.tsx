/** Placeholder while a workspace page loads, so navigation feels immediate. */
export default function WorkspaceLoading() {
  return (
    <div className="p-8 space-y-6 animate-pulse" role="status" aria-label="Đang tải">
      <div className="h-8 w-64 rounded-lg bg-surface-container" />
      <div className="h-4 w-96 max-w-full rounded bg-surface-container" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-32 rounded-xl bg-surface-container-low" />
        <div className="h-32 rounded-xl bg-surface-container-low" />
        <div className="h-32 rounded-xl bg-surface-container-low" />
      </div>
    </div>
  );
}
