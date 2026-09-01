import type { Metadata } from "next";
import { StudentProfileView } from "@/components/students/student-profile-view";

export const metadata: Metadata = {
  title: "Atfal Profile | Atfal Alburhan",
};

export default async function StudentProfilePage({
  params,
}: PageProps<"/dashboard/atfal/[studentId]">) {
  const { studentId } = await params;
  return <StudentProfileView studentId={studentId} />;
}
