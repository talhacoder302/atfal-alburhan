"use client";

import { useState } from "react";
import { Building2, FolderKanban, Info, Loader2, Trees, TriangleAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CitySelector, type SelectableCity } from "@/components/shared/city-selector";
import { ParkSelector, type SelectablePark } from "@/components/shared/park-selector";
import { GroupSelector, type SelectableGroup } from "@/components/shared/group-selector";
import { useGroup } from "@/hooks/use-groups";
import { ApiError } from "@/lib/api-client";
import { groupsApi } from "@/lib/groups-api";
import { masoolApi } from "@/lib/masool-api";
import { parkAdminApi } from "@/lib/park-admin-api";
import type { Role } from "@/lib/roles";
import { cn } from "@/lib/utils";

/**
 * Optional assignments picked while *creating* a user. Nothing is saved while
 * picking — `applyNewUserAssignments` runs them once the user exists (every
 * assignment endpoint needs the new user's id). All of them can equally be
 * done later (Edit user for Park Admin/Masool, the Group page for Murabbi/Muawin).
 */

export type PendingAssignment = {
  /** City, Park or Group id, depending on the role. */
  _id: string;
  /** "City", "City / Park" or "City / Park / Group". */
  label: string;
  /** Extra context shown under the chip, e.g. which Murabbi gets replaced. */
  note?: string;
};

export type NewUserAssignments = {
  cities: PendingAssignment[];
  parks: PendingAssignment[];
  murabbiGroups: PendingAssignment[];
  muawinGroup: PendingAssignment | null;
};

export const EMPTY_NEW_USER_ASSIGNMENTS: NewUserAssignments = {
  cities: [],
  parks: [],
  murabbiGroups: [],
  muawinGroup: null,
};

/** Roles that can be attached to something while being created. */
export function roleHasCreateAssignments(role: Role) {
  return role === "MASOOL" || role === "PARK_ADMIN" || role === "MURABBI" || role === "MUAWIN";
}

/** Murabbi/Muawin assignments require an active user (server rule). */
function roleNeedsActiveUser(role: Role) {
  return role === "MURABBI" || role === "MUAWIN";
}

function pendingFor(role: Role, value: NewUserAssignments): PendingAssignment[] {
  if (role === "MASOOL") return value.cities;
  if (role === "PARK_ADMIN") return value.parks;
  if (role === "MURABBI") return value.murabbiGroups;
  if (role === "MUAWIN") return value.muawinGroup ? [value.muawinGroup] : [];
  return [];
}

export type AssignmentOutcome = {
  assigned: string[];
  failed: { label: string; reason: string }[];
};

/**
 * Runs the picked assignments for a just-created user, one at a time (each
 * is a separate endpoint with its own validation), collecting what failed
 * rather than stopping at the first problem.
 */
export async function applyNewUserAssignments(
  role: Role,
  userId: string,
  value: NewUserAssignments,
  { isActive }: { isActive: boolean }
): Promise<AssignmentOutcome> {
  const outcome: AssignmentOutcome = { assigned: [], failed: [] };
  if (roleNeedsActiveUser(role) && !isActive) return outcome;

  for (const item of pendingFor(role, value)) {
    try {
      if (role === "MASOOL") await masoolApi.assignCity(userId, item._id);
      else if (role === "PARK_ADMIN") await parkAdminApi.assignPark(userId, item._id);
      else if (role === "MURABBI") await groupsApi.assignMurabbi(item._id, userId);
      else if (role === "MUAWIN") await groupsApi.assignMuawin(item._id, userId);
      outcome.assigned.push(item.label);
    } catch (error) {
      const reason =
        error instanceof ApiError
          ? error.errors?.length
            ? error.errors.join(" ")
            : error.message
          : "Something went wrong.";
      outcome.failed.push({ label: item.label, reason });
    }
  }
  return outcome;
}

// =============================== Field UI ===============================

type FieldProps = {
  role: Role;
  value: NewUserAssignments;
  onChange: (value: NewUserAssignments) => void;
  /** The form's "Active on creation" switch. */
  isActive: boolean;
  disabled?: boolean;
};

const COPY: Partial<Record<Role, { title: string; help: string }>> = {
  MASOOL: {
    title: "Assigned cities",
    help: "This Masool will be able to view all parks and data in these cities. They cannot make changes.",
  },
  PARK_ADMIN: {
    title: "Assigned parks",
    help: "This Park Admin will manage only these parks.",
  },
  MURABBI: {
    title: "Groups",
    help: "Make this user the Murabbi of these groups.",
  },
  MUAWIN: {
    title: "Group",
    help: "A Muawin supports the Murabbi of one group.",
  },
};

export function NewUserAssignmentsField({ role, value, onChange, isActive, disabled }: FieldProps) {
  const copy = COPY[role];
  if (!copy) return null;

  const needsActive = roleNeedsActiveUser(role) && !isActive;

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <div>
        <p className="text-sm font-medium">
          {copy.title} <span className="font-normal text-muted-foreground">(optional)</span>
        </p>
        <p className="text-xs text-muted-foreground">{copy.help} You can also do this later.</p>
      </div>

      {needsActive ? (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-px size-3.5 shrink-0" />
          Inactive users can&apos;t be added to a group. Turn on &ldquo;Active on creation&rdquo;, or assign a group later.
        </p>
      ) : (
        <>
          {role === "MASOOL" && (
            <>
              <Chips
                items={value.cities}
                icon={Building2}
                disabled={disabled}
                onRemove={(id) => onChange({ ...value, cities: value.cities.filter((c) => c._id !== id) })}
              />
              <CityPicker
                disabled={disabled}
                excludeIds={value.cities.map((c) => c._id)}
                onAdd={(item) => onChange({ ...value, cities: [...value.cities, item] })}
              />
            </>
          )}

          {role === "PARK_ADMIN" && (
            <>
              <Chips
                items={value.parks}
                icon={Trees}
                disabled={disabled}
                onRemove={(id) => onChange({ ...value, parks: value.parks.filter((p) => p._id !== id) })}
              />
              <ParkPicker
                disabled={disabled}
                excludeIds={value.parks.map((p) => p._id)}
                onAdd={(item) => onChange({ ...value, parks: [...value.parks, item] })}
              />
            </>
          )}

          {role === "MURABBI" && (
            <>
              <Chips
                items={value.murabbiGroups}
                icon={FolderKanban}
                disabled={disabled}
                onRemove={(id) =>
                  onChange({ ...value, murabbiGroups: value.murabbiGroups.filter((g) => g._id !== id) })
                }
              />
              <GroupPicker
                mode="murabbi"
                disabled={disabled}
                excludeIds={value.murabbiGroups.map((g) => g._id)}
                onAdd={(item) => onChange({ ...value, murabbiGroups: [...value.murabbiGroups, item] })}
              />
            </>
          )}

          {role === "MUAWIN" &&
            (value.muawinGroup ? (
              <Chips
                items={[value.muawinGroup]}
                icon={FolderKanban}
                disabled={disabled}
                onRemove={() => onChange({ ...value, muawinGroup: null })}
              />
            ) : (
              <GroupPicker
                mode="muawin"
                disabled={disabled}
                excludeIds={[]}
                onAdd={(item) => onChange({ ...value, muawinGroup: item })}
              />
            ))}
        </>
      )}
    </div>
  );
}

function Chips({
  items,
  icon: Icon,
  onRemove,
  disabled,
}: {
  items: PendingAssignment[];
  icon: React.ComponentType<{ className?: string }>;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <div key={item._id} className="space-y-0.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 py-1 pr-1 pl-2.5 text-xs font-medium text-brand">
            <Icon className="size-3" />
            {item.label}
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(item._id)}
              className="rounded-full p-0.5 hover:bg-brand/20 disabled:opacity-50"
              aria-label={`Remove ${item.label}`}
            >
              <X className="size-3" />
            </button>
          </span>
          {item.note && <p className="px-1 text-[11px] text-warning">{item.note}</p>}
        </div>
      ))}
    </div>
  );
}

function CityPicker({
  onAdd,
  excludeIds,
  disabled,
}: {
  onAdd: (item: PendingAssignment) => void;
  excludeIds: string[];
  disabled?: boolean;
}) {
  const [city, setCity] = useState<SelectableCity | null>(null);
  const alreadyAdded = !!city && excludeIds.includes(city._id);

  return (
    <div className="grid grid-cols-[1fr_auto] items-end gap-1.5">
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">City</Label>
        <CitySelector value={city} onChange={setCity} disabled={disabled} />
      </div>
      <Button
        type="button"
        size="sm"
        className="h-9"
        disabled={!city || alreadyAdded || disabled}
        onClick={() => {
          if (!city) return;
          onAdd({ _id: city._id, label: city.name });
          setCity(null);
        }}
      >
        Add
      </Button>
    </div>
  );
}

function ParkPicker({
  onAdd,
  excludeIds,
  disabled,
}: {
  onAdd: (item: PendingAssignment) => void;
  excludeIds: string[];
  disabled?: boolean;
}) {
  const [city, setCity] = useState<SelectableCity | null>(null);
  const [park, setPark] = useState<SelectablePark | null>(null);

  return (
    <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-1.5">
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">City</Label>
        <CitySelector
          value={city}
          disabled={disabled}
          onChange={(next) => {
            setCity(next);
            setPark(null);
          }}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px] text-muted-foreground">Park</Label>
        <ParkSelector value={park} onChange={setPark} cityId={city?._id} excludeParkIds={excludeIds} disabled={disabled} />
      </div>
      <Button
        type="button"
        size="sm"
        className="h-9"
        disabled={!city || !park || disabled}
        onClick={() => {
          if (!city || !park) return;
          onAdd({ _id: park._id, label: `${city.name} / ${park.name}` });
          setCity(null);
          setPark(null);
        }}
      >
        Add
      </Button>
    </div>
  );
}

/**
 * City → Park → Group cascade. Once a Group is chosen its current Murabbi is
 * looked up, because the rules differ by role:
 *  - murabbi: allowed, but an existing Murabbi will be REPLACED (and their
 *    Muawin team removed from the group) — shown as a warning on the chip.
 *  - muawin: the group must already have a Murabbi to support.
 */
function GroupPicker({
  mode,
  onAdd,
  excludeIds,
  disabled,
}: {
  mode: "murabbi" | "muawin";
  onAdd: (item: PendingAssignment) => void;
  excludeIds: string[];
  disabled?: boolean;
}) {
  const [city, setCity] = useState<SelectableCity | null>(null);
  const [park, setPark] = useState<SelectablePark | null>(null);
  const [group, setGroup] = useState<SelectableGroup | null>(null);

  const { data: detail, isFetching } = useGroup(group?._id);
  const currentMurabbi = group && detail?.group._id === group._id ? detail.group.murabbi ?? null : undefined;
  const teamKnown = currentMurabbi !== undefined && !isFetching;

  const alreadyAdded = !!group && excludeIds.includes(group._id);
  const blockedNoMurabbi = mode === "muawin" && teamKnown && !currentMurabbi;
  const canAdd = !!city && !!park && !!group && teamKnown && !alreadyAdded && !blockedNoMurabbi && !disabled;

  let hint: { text: string; tone: "muted" | "warning" | "destructive" } | null = null;
  if (group && !teamKnown) hint = { text: "Checking this group's team…", tone: "muted" };
  else if (group && alreadyAdded) hint = { text: "Already added.", tone: "muted" };
  else if (group && mode === "murabbi" && currentMurabbi)
    hint = {
      text: `${currentMurabbi.name} is this group's Murabbi now. They'll be replaced, and their Muawin removed from this group.`,
      tone: "warning",
    };
  else if (group && mode === "muawin" && currentMurabbi)
    hint = { text: `Will support ${currentMurabbi.name} (Murabbi).`, tone: "muted" };
  else if (blockedNoMurabbi)
    hint = { text: "This group has no Murabbi yet. Assign a Murabbi to it before adding a Muawin.", tone: "destructive" };

  const reset = () => {
    setCity(null);
    setPark(null);
    setGroup(null);
  };

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">City</Label>
          <CitySelector
            value={city}
            disabled={disabled}
            onChange={(next) => {
              setCity(next);
              setPark(null);
              setGroup(null);
            }}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Park</Label>
          <ParkSelector
            value={park}
            cityId={city?._id}
            disabled={disabled}
            onChange={(next) => {
              setPark(next);
              setGroup(null);
            }}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Group</Label>
          <GroupSelector value={group} onChange={setGroup} parkId={park?._id} disabled={disabled} />
        </div>
      </div>

      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            "min-h-4 text-[11px]",
            hint?.tone === "warning" && "text-warning",
            hint?.tone === "destructive" && "text-destructive",
            (!hint || hint.tone === "muted") && "text-muted-foreground"
          )}
        >
          {hint?.tone === "warning" && <TriangleAlert className="mr-1 inline size-3 -translate-y-px" />}
          {hint?.text}
        </p>
        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0"
          disabled={!canAdd}
          onClick={() => {
            if (!city || !park || !group) return;
            onAdd({
              _id: group._id,
              label: `${city.name} / ${park.name} / ${group.name}`,
              note:
                mode === "murabbi" && currentMurabbi ? `Replaces ${currentMurabbi.name} as Murabbi` : undefined,
            });
            reset();
          }}
        >
          {group && !teamKnown ? <Loader2 className="size-3.5 animate-spin" /> : "Add"}
        </Button>
      </div>
    </div>
  );
}
