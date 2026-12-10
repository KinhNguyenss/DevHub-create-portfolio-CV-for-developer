"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PortfolioSectionDto, SectionContent, SectionType } from "@devhub/shared-types";
import { ApiError, errorMessage } from "./api";
import { portfolioApi } from "./portfolio";

export type SaveState = "saved" | "dirty" | "saving" | "conflict" | "error";

const DEBOUNCE_MS = 2500;
const backupKey = (id: string, type: SectionType) => `devhub:pf:${id}:${type}`;

function readBackup<T>(key: string, current: unknown): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (raw === JSON.stringify(current)) {
      localStorage.removeItem(key);
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null; // storage unavailable or corrupt: nothing to restore
  }
}

/**
 * Auto-save for one section (FR-PF-06): debounced PUT with the last seen updatedAt,
 * 409 → "conflict" (never overwrite newer data), unsaved edits backed up in
 * localStorage so a dropped connection or closed tab does not lose them (UC-02).
 * Saves run one at a time so two requests never race with the same updatedAt.
 */
export function useSectionAutosave<T extends SectionType>(portfolioId: string, section: PortfolioSectionDto<T>, onSaved?: () => void) {
  const key = backupKey(portfolioId, section.type);
  const [content, setContent] = useState<SectionContent<T>>(section.content);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);
  const [backup, setBackup] = useState<SectionContent<T> | null>(() => readBackup<SectionContent<T>>(key, section.content));
  const updatedAt = useRef(section.updatedAt);
  const pending = useRef<SectionContent<T> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const savedCb = useRef(onSaved);
  useEffect(() => {
    savedCb.current = onSaved;
  }, [onSaved]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (running.current) return; // the running loop picks up the newest pending content
    running.current = true;
    try {
      while (pending.current) {
        const next = pending.current;
        pending.current = null;
        setState("saving");
        try {
          const saved = await portfolioApi.saveSection(portfolioId, section.type, updatedAt.current, next);
          updatedAt.current = saved.updatedAt;
        } catch (err) {
          pending.current ??= next;
          setState(err instanceof ApiError && err.status === 409 ? "conflict" : "error");
          setError(errorMessage(err));
          return;
        }
      }
      localStorage.removeItem(key);
      setState("saved");
      setError(null);
      savedCb.current?.();
    } finally {
      running.current = false;
    }
  }, [key, portfolioId, section.type]);

  const update = useCallback(
    (next: SectionContent<T>) => {
      setContent(next);
      pending.current = next;
      setState((s) => (s === "conflict" ? s : "dirty"));
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* quota or private mode: auto-save still works */
      }
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush, key],
  );

  // Save right away when the tab is hidden or the editor unmounts.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  const restoreBackup = useCallback(() => {
    if (backup) update(backup);
    setBackup(null);
  }, [backup, update]);

  const dismissBackup = useCallback(() => {
    localStorage.removeItem(key);
    setBackup(null);
  }, [key]);

  return { content, update, state, error, flush, backup, restoreBackup, dismissBackup };
}

/** Warn before leaving while any section still has unsaved edits. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}
