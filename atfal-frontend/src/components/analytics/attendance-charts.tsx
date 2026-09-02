"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { AttendanceTrendPoint, GroupComparisonEntry } from "@/types/analytics";

const COLOR_PRESENT = "var(--success)";
const COLOR_ABSENT = "var(--destructive)";
const COLOR_LEAVE = "var(--warning)";
const COLOR_BRAND = "var(--brand)";

function EmptyChartState({ label }: { label: string }) {
  return (
    <div className="flex h-full min-h-[180px] items-center justify-center text-sm text-muted-foreground">
      {label}
    </div>
  );
}

function formatChartDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label && <p className="mb-1 font-medium text-popover-foreground">{formatChartDate(label)}</p>}
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center gap-1.5 text-muted-foreground">
          <span className="inline-block size-2 rounded-full" style={{ backgroundColor: entry.color }} />
          {entry.name}: <span className="font-medium text-popover-foreground">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

export function AttendanceTrendChart({ data }: { data: AttendanceTrendPoint[] }) {
  if (data.length === 0) {
    return <EmptyChartState label="No attendance recorded in this range yet." />;
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={formatChartDate}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <Tooltip content={<ChartTooltip />} />
        <Line
          type="monotone"
          dataKey="percentage"
          name="Attendance %"
          stroke={COLOR_BRAND}
          strokeWidth={2}
          dot={{ r: 3, fill: COLOR_BRAND }}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function StatusBreakdownChart({
  present,
  absent,
  leave,
}: {
  present: number;
  absent: number;
  leave: number;
}) {
  const total = present + absent + leave;
  if (total === 0) {
    return <EmptyChartState label="No attendance recorded in this range yet." />;
  }
  const data = [
    { name: "Present", value: present, color: COLOR_PRESENT },
    { name: "Absent", value: absent, color: COLOR_ABSENT },
    { name: "Leave", value: leave, color: COLOR_LEAVE },
  ].filter((d) => d.value > 0);

  return (
    <div className="flex items-center gap-4">
      <ResponsiveContainer width="100%" height={180} className="min-w-0 flex-1">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={2}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} stroke="var(--card)" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="shrink-0 space-y-1.5">
        {data.map((entry) => (
          <div key={entry.name} className="flex items-center gap-2 text-xs">
            <span className="inline-block size-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="font-medium">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GroupComparisonChart({
  data,
  onBarClick,
}: {
  data: GroupComparisonEntry[];
  onBarClick?: (entry: GroupComparisonEntry) => void;
}) {
  if (data.length === 0) {
    return <EmptyChartState label="No group attendance recorded in this range yet." />;
  }
  const chartData = [...data].reverse();
  const height = Math.max(chartData.length * 34, 120);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={false} />
        <XAxis
          type="number"
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          type="category"
          dataKey="groupName"
          width={110}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip content={<ChartTooltip />} />
        <Bar
          dataKey="percentage"
          name="Attendance %"
          fill={COLOR_BRAND}
          radius={[0, 4, 4, 0]}
          barSize={16}
          cursor={onBarClick ? "pointer" : undefined}
          onClick={(entry) => {
            const row = (entry as { payload?: GroupComparisonEntry }).payload;
            if (row) onBarClick?.(row);
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
