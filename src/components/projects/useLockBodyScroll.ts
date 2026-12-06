"use client";

import { useEffect } from "react";

/**
 * While `locked` is true, hide body overflow and restore the previous inline
 * value on cleanup. Do not clear overflow this effect did not set.
 */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}
