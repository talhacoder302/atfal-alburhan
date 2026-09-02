"use client";

import {
  Activity as ActivityIcon,
  CalendarCheck,
  CheckCircle2,
  CircleCheck,
  FolderKanban,
  GraduationCap,
  ShieldOff,
  Trees,
  UserCog,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/dashboard/stat-card";
import { useStudentAnalytics } from "@/hooks/use-analytics";
import { useStudentProfile } from "@/hooks/use-student-profile";

export function OverviewTab({ studentId }: { studentId: string }) {
  const { data: profileData, isLoading: isLoadingProfile } = useStudentProfile(studentId);
  const { data: analyticsData, isLoading: isLoadingAnalytics } = useStudentAnalytics(studentId, {});

  if (isLoadingProfile || isLoadingAnalytics || !profileData || !analyticsData) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-[74px] rounded-xl" />
        ))}
      </div>
    );
  }

  const { student, team, activitiesCount } = profileData;
  const { summary } = analyticsData;
  const park = student.group?.park;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="Current Park" value={park?.name ?? "—"} icon={Trees} />
      <StatCard label="Current Group" value={student.group?.name ?? "—"} icon={FolderKanban} />
      <StatCard label="Murabbi" value={team.murabbi?.name ?? "Not assigned"} icon={GraduationCap} />
      <StatCard
        label="Muawin(s)"
        value={team.muawins.length > 0 ? team.muawins.map((m) => m.name).join(", ") : "Not assigned"}
        icon={UserCog}
      />
      <StatCard
        label="Attendance %"
        value={`${summary.percentage}%`}
        hint={`${summary.totalSessions} total sessions`}
        icon={CalendarCheck}
      />
      <StatCard label="Classes attended" value={summary.present} icon={CheckCircle2} />
      <StatCard label="Activities participated" value={activitiesCount} icon={ActivityIcon} />
      <StatCard
        label="Status"
        value={student.isActive ? "Active" : "Inactive"}
        icon={student.isActive ? CircleCheck : ShieldOff}
      />
    </div>
  );
}
