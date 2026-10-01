import type { TemplateId } from "@/lib/templates";

/** Small static mock-up of a template, used as a thumbnail in galleries. */
export function TemplatePreview({ id }: { id: TemplateId }) {
  switch (id) {
    case "terminal":
      return (
        <div className="absolute inset-2 rounded-xl border border-surface-container-high bg-[#1e1e1e] shadow-xl overflow-hidden flex flex-col">
          <div className="h-6 bg-[#2d2d2d] flex items-center px-3 gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
          <div className="p-4 font-mono text-xs text-[#00ff00] opacity-80">
            <p>$ whoami</p>
            <p>alexchen</p>
            <p className="mt-2">$ ls ./skills</p>
            <p>rust  go  kubernetes</p>
          </div>
        </div>
      );
    case "swiss":
      return (
        <div className="absolute inset-2 rounded-xl border border-surface-container-high bg-white shadow-xl overflow-hidden flex flex-col p-6 items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-zinc-200 mb-3" />
          <div className="w-3/4 h-5 bg-zinc-800 rounded mb-2" />
          <div className="w-1/2 h-3 bg-zinc-400 rounded" />
        </div>
      );
    case "bento":
      return (
        <div className="absolute inset-2 rounded-xl border border-surface-container-high bg-[#12151f] shadow-xl overflow-hidden grid grid-cols-3 grid-rows-3 gap-1.5 p-3">
          <div className="col-span-2 row-span-2 rounded-lg bg-primary/25" />
          <div className="rounded-lg bg-secondary/25" />
          <div className="rounded-lg bg-tertiary/25" />
          <div className="rounded-lg bg-surface-container-highest" />
          <div className="col-span-2 rounded-lg bg-surface-container-high" />
        </div>
      );
    case "dev-dark":
    default:
      return (
        <div className="absolute inset-2 rounded-xl border border-surface-container-high bg-[#0f131d] shadow-xl overflow-hidden flex flex-col p-4">
          <div className="flex gap-3 mb-4">
            <div className="w-10 h-10 rounded bg-primary/20" />
            <div className="space-y-1.5 flex-1">
              <div className="w-1/2 h-3 bg-surface-variant rounded" />
              <div className="w-1/3 h-2 bg-surface-container-highest rounded" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="w-full h-12 bg-surface-container rounded-md" />
            <div className="w-full h-12 bg-surface-container rounded-md" />
          </div>
        </div>
      );
  }
}
