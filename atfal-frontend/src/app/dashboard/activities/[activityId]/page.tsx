import type { Metadata } from "next";
import { ActivityDetailView } from "@/components/activities/activity-detail-view";

export const metadata: Metadata = {
  title: "Activity Details | Atfal Alburhan",
};

export default async function ActivityDetailPage({
  params,
}: PageProps<"/dashboard/activities/[activityId]">) {
  const { activityId } = await params;
  return <ActivityDetailView activityId={activityId} />;
}
