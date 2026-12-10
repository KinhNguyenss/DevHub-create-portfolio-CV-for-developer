"use client";

import { initialsOf, useOnboardingDraft } from "@/lib/onboarding-draft";

// Shows the name from the onboarding draft until real sessions exist (stage 4).
export function UserBadge() {
  const [draft] = useOnboardingDraft();
  const name = draft.fullName.trim() || "Khách";
  return (
    <div className="flex items-center gap-3 px-2 py-2">
      <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-primary font-bold text-xs">
        {initialsOf(name)}
      </div>
      <div className="flex-1 overflow-hidden">
        <div className="text-sm font-medium text-on-surface truncate">{name}</div>
        <div className="text-xs text-on-surface-variant truncate">{draft.title.trim() || "Chưa đăng nhập"}</div>
      </div>
    </div>
  );
}
