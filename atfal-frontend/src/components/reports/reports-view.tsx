"use client";

import { Loader2 } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ForbiddenState } from "@/components/shared/forbidden-state";
import { AtfalReportView } from "@/components/reports/atfal-report-view";
import { AttendanceReportView } from "@/components/reports/attendance-report-view";
import { ActivitiesReportView } from "@/components/reports/activities-report-view";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";

export function ReportsView() {
  const hasAccess = usePermission(PERMISSIONS.REPORTS_READ);

  if (hasAccess === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!hasAccess) {
    return <ForbiddenState />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Filter, review, and export Atfal, Attendance, and Activities data within your scope.
        </p>
      </div>

      <Tabs defaultValue="atfal">
        <TabsList>
          <TabsTrigger value="atfal">Atfal</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="activities">Activities</TabsTrigger>
        </TabsList>
        <TabsContent value="atfal" className="mt-4">
          <AtfalReportView />
        </TabsContent>
        <TabsContent value="attendance" className="mt-4">
          <AttendanceReportView />
        </TabsContent>
        <TabsContent value="activities" className="mt-4">
          <ActivitiesReportView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
