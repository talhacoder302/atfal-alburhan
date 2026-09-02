"use client";

import { useState } from "react";
import { SearchSelect } from "@/components/shared/search-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useParksList } from "@/hooks/use-parks";

const PAGE_SIZE = 20;

/** Any Park-shaped value works here — the full `Park` type or a lighter ref
 * (e.g. a Group's populated `park`) both satisfy this. */
export type SelectablePark = { _id: string; name: string };

/**
 * Searchable Park field, scoped to a single City — never lists Parks from
 * other Cities, and shows a "Select a City first" placeholder until one is
 * chosen. Server-side search only; efficient even with 100+ Parks in a City.
 */
export function ParkSelector({
  value,
  onChange,
  cityId,
  disabled = false,
  activeOnly = true,
  placeholder = "Select park...",
  disabledMessage = "Select a city first",
  excludeParkIds,
  id,
  ariaInvalid,
}: {
  value: SelectablePark | null;
  onChange: (park: SelectablePark | null) => void;
  cityId: string | null | undefined;
  disabled?: boolean;
  /** Restrict results to active Parks — the default for "pick a Park to assign into". Set false for a list-filter context. */
  activeOnly?: boolean;
  placeholder?: string;
  disabledMessage?: string;
  /** Hide specific Parks from the results — e.g. ones already assigned elsewhere. */
  excludeParkIds?: string[];
  id?: string;
  ariaInvalid?: boolean;
}) {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const isDisabled = disabled || !cityId;

  const { data, isLoading } = useParksList(
    {
      page: 1,
      limit: PAGE_SIZE,
      city: cityId || undefined,
      status: activeOnly ? "active" : undefined,
      search: debouncedSearch || undefined,
      sortBy: "name",
      sortOrder: "asc",
    },
    { enabled: !!cityId }
  );

  const parks = excludeParkIds?.length
    ? (data?.parks ?? []).filter((p) => !excludeParkIds.includes(p._id))
    : data?.parks ?? [];

  return (
    <SearchSelect<SelectablePark>
      value={value}
      onChange={onChange}
      items={parks}
      isLoading={isLoading}
      searchValue={searchInput}
      onSearchValueChange={setSearchInput}
      getItemId={(p) => p._id}
      getItemLabel={(p) => p.name}
      placeholder={placeholder}
      searchPlaceholder="Search park..."
      emptyMessage="No parks found."
      disabled={isDisabled}
      disabledMessage={disabledMessage}
      id={id}
      ariaInvalid={ariaInvalid}
    />
  );
}
