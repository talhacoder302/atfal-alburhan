"use client";

import { useCurrentUser } from "@/hooks/use-auth";
import { hasPermission, type Permission } from "@/lib/permissions";

/**
 * `undefined` while the current user is still loading, so pages can tell
 * "not yet known" apart from "known and denied" and avoid a flash of the
 * forbidden state before `useCurrentUser` resolves.
 */
export function usePermission(permission: Permission): boolean | undefined {
  const { data: user, isLoading } = useCurrentUser();
  if (isLoading) return undefined;
  return hasPermission(user?.role, permission);
}
