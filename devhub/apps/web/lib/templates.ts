import {
  DEFAULT_TEMPLATE_KEY,
  DEFAULT_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type PortfolioTemplateKey,
  type TemplateCategory,
  type TemplateDto,
} from "@devhub/shared-types";
import { apiRequest } from "./api";

// The template catalogue (FR-TPL-01). Admins edit names, taglines, categories,
// order and visibility (FR-TPL-02); the layouts themselves are code. The
// built-in list is used for the first paint and whenever the API is unreachable.
// Every template is free: the Premium tier was dropped on 2026-12-05.

export { TEMPLATE_CATEGORIES, type TemplateCategory };

export type TemplateId = PortfolioTemplateKey;

export interface PortfolioTemplate {
  id: TemplateId;
  name: string;
  tagline: string;
  categories: readonly TemplateCategory[];
}

export const toTemplate = (t: Pick<TemplateDto, "key" | "name" | "tagline" | "categories">): PortfolioTemplate => ({ id: t.key, name: t.name, tagline: t.tagline, categories: t.categories });

export const TEMPLATES: readonly PortfolioTemplate[] = DEFAULT_TEMPLATES.map(toTemplate);

export const DEFAULT_TEMPLATE_ID: TemplateId = DEFAULT_TEMPLATE_KEY;

export function findTemplate(id: string, list: readonly PortfolioTemplate[] = TEMPLATES): PortfolioTemplate {
  return list.find((t) => t.id === id) ?? TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

let cache: Promise<PortfolioTemplate[]> | null = null;

/** Active templates from the API, in the admin's order. Cached for the page's lifetime. */
export function fetchTemplates(): Promise<PortfolioTemplate[]> {
  cache ??= apiRequest<TemplateDto[]>("/templates").then(
    (rows) => (rows.length ? rows.map(toTemplate) : [...TEMPLATES]),
    () => {
      cache = null;
      return [...TEMPLATES];
    },
  );
  return cache;
}

/** Drops the cached catalogue, e.g. after an admin edits it. */
export function invalidateTemplates(): void {
  cache = null;
}
