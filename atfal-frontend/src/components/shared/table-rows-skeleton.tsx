import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

/**
 * Shared loading placeholder for every list-view table in the app, so the
 * skeleton rhythm (row count, cell widths, avatar+identity shape) is
 * consistent everywhere instead of each page hand-rolling its own dimensions.
 */
export function TableRowsSkeleton({
  rows = 6,
  columns,
  avatarColumn = true,
  avatarShape = "circle",
  actionColumn = true,
}: {
  /** Number of placeholder rows. */
  rows?: number;
  /** Total column count, including the avatar and action columns if present. */
  columns: number;
  /** Render column 0 as an avatar + two stacked text lines (name + subtext). */
  avatarColumn?: boolean;
  /** "circle" for a person avatar (Users/Atfal), "square" for an icon-tile (City/Park/Class/Activity). */
  avatarShape?: "circle" | "square";
  /** Render the last column as a trailing action-icon placeholder. */
  actionColumn?: boolean;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex} className="hover:bg-transparent">
          {Array.from({ length: columns }).map((__, colIndex) => {
            const isFirst = colIndex === 0;
            const isLast = colIndex === columns - 1;

            if (isFirst && avatarColumn) {
              return (
                <TableCell key={colIndex} className="py-3.5">
                  <div className="flex items-center gap-3">
                    <Skeleton className={avatarShape === "circle" ? "size-9 shrink-0 rounded-full" : "size-9 shrink-0 rounded-lg"} />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                </TableCell>
              );
            }

            if (isLast && actionColumn) {
              return (
                <TableCell key={colIndex}>
                  <Skeleton className="ml-auto size-7 rounded-md" />
                </TableCell>
              );
            }

            return (
              <TableCell key={colIndex}>
                <Skeleton className="h-4 w-20" />
              </TableCell>
            );
          })}
        </TableRow>
      ))}
    </>
  );
}
