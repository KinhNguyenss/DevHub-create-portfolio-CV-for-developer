"use client";

import { useState } from "react";
import { useOnboardingDraft } from "@/lib/onboarding-draft";
import { TEMPLATE_CATEGORIES, type TemplateCategory } from "@/lib/templates";
import { useTemplates } from "@/lib/use-templates";
import { TemplatePreview } from "./template-preview";

type Filter = "Tất cả" | TemplateCategory;
const FILTERS: readonly Filter[] = ["Tất cả", ...TEMPLATE_CATEGORIES];

/** Filterable template grid; the selection is stored in the onboarding draft. */
export function TemplateGallery() {
  const [draft, update] = useOnboardingDraft();
  const [filter, setFilter] = useState<Filter>("Tất cả");
  const templates = useTemplates();
  const visible = filter === "Tất cả" ? templates : templates.filter((t) => t.categories.includes(filter));

  return (
    <div className="space-y-8">
      <div className="flex overflow-x-auto hide-scrollbar gap-1 p-2 rounded-xl bg-surface-container-low border border-surface-container" role="tablist" aria-label="Lọc mẫu">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={f === filter}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              f === filter
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-on-surface-variant text-center py-12">Chưa có mẫu nào trong nhóm này.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {visible.map((t) => {
            const selected = t.id === draft.templateId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => update({ templateId: t.id })}
                aria-pressed={selected}
                className={`text-left rounded-2xl bg-surface-container overflow-hidden transition-all shadow-md relative ${
                  selected
                    ? "border-2 border-primary ring-4 ring-primary/20 shadow-[0_0_30px_-5px_rgba(192,193,255,0.3)]"
                    : "border border-transparent hover:border-primary/50"
                }`}
              >
                {selected && (
                  <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-medium text-xs shadow-md">
                    ✓ Đã chọn
                  </span>
                )}
                <div className="relative aspect-[4/3] bg-surface-container-lowest overflow-hidden">
                  <TemplatePreview id={t.id} />
                </div>
                <div className="p-4 bg-surface-container-low border-t border-surface-container">
                  <h3 className="font-semibold text-on-surface mb-1">{t.name}</h3>
                  <p className="text-xs text-on-surface-variant">{t.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
