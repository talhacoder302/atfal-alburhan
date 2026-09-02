"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Generic server-searched combobox: the caller owns fetching (debounced
 * search -> a small page of results, never the whole collection) and just
 * hands the current page of items in. Powers CitySelector/ParkSelector/
 * GroupSelector so every cascading City -> Park -> Group field in the app
 * shares one search/keyboard/empty/loading implementation.
 *
 * Select-like: the closed field shows the selected value (via a Trigger),
 * never a text input. The search box lives separately inside the opened
 * popup, so picking a new value never requires erasing the old one first —
 * `@base-ui/react`'s Combobox detects the Input rendered inside the Popup
 * and automatically blanks it each time the popup (re)opens.
 */
export function SearchSelect<T>({
  value,
  onChange,
  items,
  isLoading = false,
  searchValue,
  onSearchValueChange,
  getItemId,
  getItemLabel,
  placeholder,
  searchPlaceholder = "Type to search...",
  emptyMessage = "No results found.",
  disabled = false,
  disabledMessage,
  id,
  ariaInvalid,
}: {
  value: T | null;
  onChange: (value: T | null) => void;
  items: T[];
  isLoading?: boolean;
  searchValue: string;
  onSearchValueChange: (value: string) => void;
  getItemId: (item: T) => string;
  getItemLabel: (item: T) => string;
  /** Shown in the closed field when nothing is selected yet. */
  placeholder: string;
  /** Shown in the search box inside the opened popup. */
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  /** Shown in place of the field when `disabled` — e.g. "Select a City first". */
  disabledMessage?: string;
  id?: string;
  ariaInvalid?: boolean;
}) {
  if (disabled) {
    return (
      <div
        id={id}
        className="flex h-9 w-full items-center rounded-lg border border-dashed border-input bg-muted/30 px-2.5 text-sm text-muted-foreground"
      >
        {disabledMessage ?? placeholder}
      </div>
    );
  }

  return (
    <Combobox.Root<T>
      items={items}
      filter={null}
      value={value}
      onValueChange={onChange}
      inputValue={searchValue}
      onInputValueChange={onSearchValueChange}
      isItemEqualToValue={(a, b) => getItemId(a) === getItemId(b)}
      itemToStringLabel={(item) => (item ? getItemLabel(item) : "")}
    >
      <div
        className={cn(
          "flex h-9 w-full items-center rounded-lg border border-input bg-transparent pr-1 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
          ariaInvalid && "border-destructive focus-within:ring-destructive/20 dark:border-destructive/50 dark:focus-within:ring-destructive/40"
        )}
      >
        <Combobox.Trigger
          id={id}
          aria-invalid={ariaInvalid}
          className="flex h-full min-w-0 flex-1 items-center rounded-lg pl-2.5 text-left text-sm outline-none data-placeholder:text-muted-foreground"
        >
          <span className="flex-1 truncate">
            <Combobox.Value placeholder={placeholder} />
          </span>
        </Combobox.Trigger>
        {value && (
          <Combobox.Clear
            className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            aria-label="Clear selection"
          >
            <X className="size-3.5" />
          </Combobox.Clear>
        )}
        <Combobox.Icon className="flex shrink-0 items-center justify-center px-1 text-muted-foreground">
          <ChevronDown className="size-4" />
        </Combobox.Icon>
      </div>

      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} className="isolate z-50 outline-none" align="start">
          <Combobox.Popup className="w-(--anchor-width) max-h-80 overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <Combobox.InputGroup className="flex items-center gap-1.5 border-b px-2.5">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <Combobox.Input
                placeholder={searchPlaceholder}
                className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </Combobox.InputGroup>

            <div className="max-h-64 overflow-y-auto p-1">
              <Combobox.Status className="px-2 py-3 text-center text-xs text-muted-foreground empty:m-0 empty:p-0">
                {isLoading && (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" />
                    Searching...
                  </span>
                )}
              </Combobox.Status>
              {!isLoading && (
                <Combobox.Empty className="px-2 py-3 text-center text-xs text-muted-foreground empty:m-0 empty:p-0">
                  {emptyMessage}
                </Combobox.Empty>
              )}
              <Combobox.List>
                {(item: T) => (
                  <Combobox.Item
                    key={getItemId(item)}
                    value={item}
                    className="relative flex w-full cursor-default items-center gap-1.5 rounded-md py-1.5 pr-8 pl-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                  >
                    <span className="flex-1 truncate">{getItemLabel(item)}</span>
                    <Combobox.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                      <Check className="size-3.5" />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
