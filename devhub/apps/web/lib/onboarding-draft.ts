"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_TEMPLATE_ID, type TemplateId } from "./templates";

// Client-side draft for the onboarding wizard. It lives in localStorage until the
// backend profile API exists (stage 4); after that the draft is sent to the server
// and this storage only keeps unsaved edits. Never put tokens or secrets here.

export type Goal = "portfolio" | "cv" | "both";

export interface OnboardingDraft {
  goal: Goal;
  fullName: string;
  title: string;
  bio: string;
  email: string;
  linkedin: string;
  location: string;
  templateId: TemplateId;
}

export const BIO_MAX_LENGTH = 500;

const STORAGE_KEY = "devhub:onboarding-draft";

export const EMPTY_DRAFT: OnboardingDraft = {
  goal: "both",
  fullName: "",
  title: "",
  bio: "",
  email: "",
  linkedin: "",
  location: "",
  templateId: DEFAULT_TEMPLATE_ID,
};

let cached: OnboardingDraft | null = null;
const listeners = new Set<() => void>();

function readStorage(): OnboardingDraft {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DRAFT;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return EMPTY_DRAFT;
    // Keep only known string fields so a tampered value cannot inject odd types.
    const draft = { ...EMPTY_DRAFT };
    for (const key of Object.keys(EMPTY_DRAFT) as (keyof OnboardingDraft)[]) {
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === "string") (draft as Record<string, string>)[key] = value;
    }
    return draft;
  } catch {
    return EMPTY_DRAFT;
  }
}

function getSnapshot(): OnboardingDraft {
  if (cached === null) cached = readStorage();
  return cached;
}

function getServerSnapshot(): OnboardingDraft {
  return EMPTY_DRAFT;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cached = readStorage();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(patch: Partial<OnboardingDraft>): void {
  cached = { ...getSnapshot(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Storage full or disabled (private mode): keep the in-memory draft only.
  }
  listeners.forEach((l) => l());
}

/** Read and update the onboarding draft; every component using it stays in sync. */
export function useOnboardingDraft(): [OnboardingDraft, (patch: Partial<OnboardingDraft>) => void] {
  const draft = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const update = useCallback((patch: Partial<OnboardingDraft>) => write(patch), []);
  return [draft, update];
}

/** Two-letter initials for avatars, e.g. "Nguyễn Văn An" -> "NA". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}
