"use client";

import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useMurabbiOptions } from "@/hooks/use-reports";

/** Any Murabbi-shaped value works here. */
export type SelectableMurabbi = { _id: string; name: string };

/**
 * Searchable Murabbi field for the Atfal report — unlike Group, it's usable
 * at any scope level (city/park/group/no filter at all), since narrowing by
 * Murabbi is an independent report filter, not a cascade dependency. Backed
 * by /reports/atfal/murabbi-options rather than /users, since the generic
 * user list is SUPER_ADMIN-only.
 */
export function MurabbiSelector({
  value,
  onChange,
  cityId,
  parkId,
  groupId,
  disabled = false,
  placeholder = "All murabbis",
  id,
}: {
  value: SelectableMurabbi | null;
  onChange: (murabbi: SelectableMurabbi | null) => void;
  cityId?: string | null;
  parkId?: string | null;
  groupId?: string | null;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
}) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const { data, isLoading } = useMurabbiOptions({
    city: cityId ?? undefined,
    park: parkId ?? undefined,
    group: groupId ?? undefined,
  });

  const murabbis = (data?.murabbis ?? []).filter((m) =>
    debouncedSearch ? m.name.toLowerCase().includes(debouncedSearch.toLowerCase()) : true
  );

  return (
    <SearchSelect<SelectableMurabbi>
      value={value}
      onChange={onChange}
      items={murabbis}
      isLoading={isLoading}
      searchValue={searchInput}
      onSearchValueChange={setSearchInput}
      getItemId={(m) => m._id}
      getItemLabel={(m) => m.name}
      placeholder={placeholder}
      searchPlaceholder="Search murabbi..."
      emptyMessage="No murabbis found."
      disabled={disabled}
      id={id}
    />
  );
}
