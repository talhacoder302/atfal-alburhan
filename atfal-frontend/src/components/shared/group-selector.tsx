"use client";

import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGroupsList } from "@/hooks/use-groups";

const PAGE_SIZE = 20;

/** Any Group-shaped value works here — the full `Group` type or a lighter
 * ref (e.g. a Student's populated `group`) both satisfy this. */
export type SelectableGroup = { _id: string; name: string };

/**
 * Searchable Group field, scoped to a single Park — never lists Groups from
 * other Parks, and shows a "Select a Park first" placeholder until one is
 * chosen. Server-side search only; efficient even with 100+ Groups in a Park.
 */
export function GroupSelector({
  value,
  onChange,
  parkId,
  disabled = false,
  activeOnly = true,
  placeholder = "Select group...",
  disabledMessage = "Select a park first",
  excludeGroupId,
  id,
  ariaInvalid,
}: {
  value: SelectableGroup | null;
  onChange: (group: SelectableGroup | null) => void;
  parkId: string | null | undefined;
  disabled?: boolean;
  /** Restrict results to active Groups — the default for "pick a Group to assign into". Set false for a list-filter context. */
  activeOnly?: boolean;
  placeholder?: string;
  disabledMessage?: string;
  /** Hide one Group from the results — e.g. a student's current Group when reassigning. */
  excludeGroupId?: string;
  id?: string;
  ariaInvalid?: boolean;
}) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const isDisabled = disabled || !parkId;

  const { data, isLoading } = useGroupsList(
    {
      page: 1,
      limit: PAGE_SIZE,
      park: parkId || undefined,
      status: activeOnly ? "active" : undefined,
      search: debouncedSearch || undefined,
      sortBy: "name",
      sortOrder: "asc",
    },
    { enabled: !!parkId }
  );

  const groups = (data?.groups ?? []).filter((g) => g._id !== excludeGroupId);

  return (
    <SearchSelect<SelectableGroup>
      value={value}
      onChange={onChange}
      items={groups}
      isLoading={isLoading}
      searchValue={searchInput}
      onSearchValueChange={setSearchInput}
      getItemId={(g) => g._id}
      getItemLabel={(g) => g.name}
      placeholder={placeholder}
      searchPlaceholder="Search group..."
      emptyMessage="No groups found."
      disabled={isDisabled}
      disabledMessage={disabledMessage}
      id={id}
      ariaInvalid={ariaInvalid}
    />
  );
}
