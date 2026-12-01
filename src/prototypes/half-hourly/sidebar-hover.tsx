"use client";

import { createContext, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Each HalfHourlyRoot owns this store. Navigation remounts the sidebar while
 * the pointer is still over it, so the flag has to outlive the sidebar. A
 * module flag would expand every prototype on the page at once. Listeners
 * update the sidebar only, so a hover does not re-render the charts.
 */
type SidebarHoverStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => boolean;
  setHovered: (value: boolean) => void;
};

const SidebarHoverContext = createContext<SidebarHoverStore | null>(null);

function createSidebarHoverStore(): SidebarHoverStore {
  let hovered = false;
  const listeners = new Set<() => void>();

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot() {
      return hovered;
    },
    setHovered(value) {
      if (hovered === value) return;
      hovered = value;
      listeners.forEach((listener) => listener());
    },
  };
}

const getServerSnapshot = () => false;

export function SidebarHoverProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createSidebarHoverStore);

  return <SidebarHoverContext.Provider value={store}>{children}</SidebarHoverContext.Provider>;
}

export function useSidebarHover() {
  const store = useContext(SidebarHoverContext);

  const hovered = useSyncExternalStore(
    useCallback(
      (listener: () => void) => {
        if (!store) return () => {};
        return store.subscribe(listener);
      },
      [store],
    ),
    () => store?.getSnapshot() ?? false,
    getServerSnapshot,
  );

  const setHovered = useCallback(
    (value: boolean) => {
      store?.setHovered(value);
    },
    [store],
  );

  return [hovered, setHovered] as const;
}
