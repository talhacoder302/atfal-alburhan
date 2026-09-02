"use client";

import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useCitiesList } from "@/hooks/use-cities";

const PAGE_SIZE = 20;

/** Any City-shaped value works here — the full `City` type or a lighter ref
 * (e.g. a Park's populated `city`) both satisfy this. */
export type SelectableCity = { _id: string; name: string };

/**
 * Searchable City field — server-side search (never preloads the whole
 * collection), scoped to whatever Cities the logged-in user can already see
 * (the backend's own RBAC-scoped `/cities` response, nothing extra here).
 */
export function CitySelector({
  value,
  onChange,
  disabled = false,
  activeOnly = true,
  placeholder = "Select city...",
  id,
  ariaInvalid,
}: {
  value: SelectableCity | null;
  onChange: (city: SelectableCity | null) => void;
  disabled?: boolean;
  /** Restrict results to active Cities — the default for "pick a City to assign into". Set false for a list-filter context. */
  activeOnly?: boolean;
  placeholder?: string;
  id?: string;
  ariaInvalid?: boolean;
}) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const { data, isLoading } = useCitiesList({
    page: 1,
    limit: PAGE_SIZE,
    status: activeOnly ? "active" : undefined,
    search: debouncedSearch || undefined,
    sortBy: "name",
    sortOrder: "asc",
  });

  return (
    <SearchSelect<SelectableCity>
      value={value}
      onChange={onChange}
      items={data?.cities ?? []}
      isLoading={isLoading}
      searchValue={searchInput}
      onSearchValueChange={setSearchInput}
      getItemId={(c) => c._id}
      getItemLabel={(c) => c.name}
      placeholder={placeholder}
      searchPlaceholder="Search city..."
      emptyMessage="No cities found."
      disabled={disabled}
      id={id}
      ariaInvalid={ariaInvalid}
    />
  );
}
