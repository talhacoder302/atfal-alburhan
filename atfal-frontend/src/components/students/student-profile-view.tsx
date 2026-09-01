"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Move, Pencil, ShieldCheck as ShieldCheckIcon, ShieldOff } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusIndicator } from "@/components/users/status-indicator";
import { ChangeGroupDialog } from "@/components/students/change-group-dialog";
import { StudentFormDialog } from "@/components/students/student-form-dialog";
import { ActivitiesTab } from "@/components/students/profile/activities-tab";
import { AttendanceTab } from "@/components/students/profile/attendance-tab";
import { GroupHistoryTab } from "@/components/students/profile/group-history-tab";
import { OverviewTab } from "@/components/students/profile/overview-tab";
import { useCurrentUser } from "@/hooks/use-auth";
import { useSetStudentStatus } from "@/hooks/use-students";
import { useStudentProfile } from "@/hooks/use-student-profile";
import { ApiError } from "@/lib/api-client";
import { getInitials } from "@/lib/utils";

export function StudentProfileView({ studentId }: { studentId: string }) {
  const router = useRouter();
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUser();

  useEffect(() => {
    if (!isLoadingCurrentUser && currentUser && currentUser.role !== "SUPER_ADMIN") {
      router.replace("/dashboard");
    }
  }, [isLoadingCurrentUser, currentUser, router]);

  const isSuperAdmin = !isLoadingCurrentUser && currentUser?.role === "SUPER_ADMIN";

  const { data, isLoading, isError } = useStudentProfile(isSuperAdmin ? studentId : undefined);
  const setStatusMutation = useSetStudentStatus();

  const [editing, setEditing] = useState(false);
  const [changingGroup, setChangingGroup] = useState(false);

  const handleToggleStatus = () => {
    if (!data) return;
    const nextActive = !data.student.isActive;
    setStatusMutation.mutate(
      { id: studentId, isActive: nextActive },
      {
        onSuccess: () => toast.success(`Student ${nextActive ? "activated" : "deactivated"} successfully.`),
        onError: (error) => {
          const message =
            error instanceof ApiError
              ? error.errors?.length
                ? error.errors.join(" ")
                : error.message
              : "Something went wrong. Please try again.";
          toast.error(message);
        },
      }
    );
  };

  if (!isSuperAdmin) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/atfal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Back to Atfal
        </Link>
        <Alert variant="destructive">
          <AlertDescription>Student not found or failed to load.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { student } = data;
  const park = student.group.park;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/atfal"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Back to Atfal
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Avatar className="size-11">
            <AvatarFallback className="bg-muted font-medium text-muted-foreground">
              {getInitials(student.name)}
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{student.name}</h1>
              <StatusIndicator active={student.isActive} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              s/o {student.fatherName} ·{" "}
              {park?.city?.name ? `${park.city.name} / ` : ""}
              {park?.name ? `${park.name} / ` : ""}
              {student.group.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" />
            Edit
          </Button>
          <Button variant="outline" size="sm" onClick={() => setChangingGroup(true)}>
            <Move className="size-3.5" />
            Change group
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={setStatusMutation.isPending}
            onClick={handleToggleStatus}
          >
            {student.isActive ? <ShieldOff className="size-3.5" /> : <ShieldCheckIcon className="size-3.5" />}
            {student.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="activities">Activities</TabsTrigger>
          <TabsTrigger value="group-history">Group History</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <OverviewTab studentId={studentId} />
        </TabsContent>
        <TabsContent value="attendance" className="mt-4">
          <AttendanceTab studentId={studentId} />
        </TabsContent>
        <TabsContent value="activities" className="mt-4">
          <ActivitiesTab studentId={studentId} />
        </TabsContent>
        <TabsContent value="group-history" className="mt-4">
          <GroupHistoryTab studentId={studentId} />
        </TabsContent>
      </Tabs>

      <StudentFormDialog open={editing} onOpenChange={setEditing} student={student} />
      <ChangeGroupDialog
        open={changingGroup}
        onOpenChange={setChangingGroup}
        studentId={studentId}
        studentName={student.name}
        currentGroup={student.group}
      />
    </div>
  );
}
