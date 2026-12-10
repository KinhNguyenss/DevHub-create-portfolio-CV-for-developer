"use client";

import Link from "next/link";
import { initialsOf, useOnboardingDraft } from "@/lib/onboarding-draft";

const STEPS = ["Mục tiêu", "GitHub", "Hồ sơ", "Giao diện"] as const;

/** Header + progress bar shared by the four onboarding steps (step is 1-based). */
export function WizardHeader({ step }: { step: 1 | 2 | 3 | 4 }) {
  const [draft] = useOnboardingDraft();
  return (
    <>
      <header className="w-full h-16 border-b border-surface-container-low bg-surface/80 backdrop-blur flex items-center justify-between px-6 sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary font-bold">D</div>
          <span className="font-semibold tracking-tight text-on-surface">DevHub</span>
        </Link>
        <div className="flex items-center gap-4">
          {/* The draft is saved on every keystroke, so leaving never loses data. */}
          <Link href="/workspace/overview" className="text-sm text-on-surface-variant hover:text-on-surface transition-colors">
            Lưu &amp; Thoát
          </Link>
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-medium text-xs">
            {initialsOf(draft.fullName)}
          </div>
        </div>
      </header>

      <div className="w-full max-w-4xl mx-auto px-4 pt-8">
        <ol className="grid grid-cols-4 gap-2 mb-3">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "todo";
            return (
              <li
                key={label}
                aria-current={state === "current" ? "step" : undefined}
                className={`text-center text-xs font-medium ${state === "current" ? "text-primary" : state === "done" ? "text-on-surface-variant" : "text-outline"}`}
              >
                {state === "done" ? "✓ " : `${n}. `}
                {label}
              </li>
            );
          })}
        </ol>
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
          <div className="h-full bg-gradient-to-r from-primary via-primary-container to-secondary rounded-full transition-all" style={{ width: `${step * 25}%` }} />
        </div>
      </div>
    </>
  );
}
