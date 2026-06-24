"use client";

import { useCallback, useEffect, useState } from "react";
import {
  buildOpsNavigationUrl,
  defaultOpsNavigationState,
  normalizeOpsNavigationState,
  parseOpsNavigationState,
  type OpsNavigationState
} from "@/lib/ops-navigation-state";

type NavigationHistoryMode = "push" | "replace";

function currentNavigationState() {
  if (typeof window === "undefined") return defaultOpsNavigationState;
  return parseOpsNavigationState(window.location.search);
}

export function useOpsNavigationState() {
  const [navigation, setNavigationState] = useState<OpsNavigationState>(defaultOpsNavigationState);

  const updateNavigation = useCallback((next: Partial<OpsNavigationState>, mode: NavigationHistoryMode = "push") => {
    const normalized = normalizeOpsNavigationState(next);
    setNavigationState(normalized);
    const url = buildOpsNavigationUrl(normalized, window.location.pathname);
    window.history[mode === "push" ? "pushState" : "replaceState"]({ opsNavigation: normalized }, "", url);
  }, []);

  useEffect(() => {
    const initial = currentNavigationState();
    setNavigationState(initial);
    const canonicalUrl = buildOpsNavigationUrl(initial, window.location.pathname);
    if (`${window.location.pathname}${window.location.search}` !== canonicalUrl) {
      window.history.replaceState({ opsNavigation: initial }, "", canonicalUrl);
    }

    const onPopState = () => setNavigationState(currentNavigationState());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return { navigation, updateNavigation };
}
