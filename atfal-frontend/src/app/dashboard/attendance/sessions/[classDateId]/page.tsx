import type { Metadata } from "next";
import { AttendanceSessionView } from "@/components/attendance/attendance-session-view";

export const metadata: Metadata = {
  title: "Attendance Session | Atfal Alburhan",
};

export default async function AttendanceSessionPage({
  params,
}: PageProps<"/dashboard/attendance/sessions/[classDateId]">) {
  const { classDateId } = await params;
  return <AttendanceSessionView classDateId={classDateId} />;
}
