"use client";

import { useState } from "react";

/**
 * Returns the latest non-null value seen, holding onto it after `value` becomes
 * null. Useful for dialog content that should keep showing its last data while
 * a close animation plays out, instead of flashing blank.
 */
export function useStableValue<T>(value: T | null): T | null {
  const [prevValue, setPrevValue] = useState(value);
  const [stable, setStable] = useState<T | null>(value);

  if (value !== prevValue) {
    setPrevValue(value);
    if (value !== null) setStable(value);
  }

  return stable;
}
