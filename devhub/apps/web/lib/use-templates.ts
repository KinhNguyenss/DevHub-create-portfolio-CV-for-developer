"use client";

import { useEffect, useState } from "react";
import { fetchTemplates, TEMPLATES, type PortfolioTemplate } from "./templates";

/** Active templates; the built-in list until the API answers. */
export function useTemplates(): readonly PortfolioTemplate[] {
  const [list, setList] = useState<readonly PortfolioTemplate[]>(TEMPLATES);
  useEffect(() => {
    let active = true;
    void fetchTemplates().then((l) => active && setList(l));
    return () => {
      active = false;
    };
  }, []);
  return list;
}
