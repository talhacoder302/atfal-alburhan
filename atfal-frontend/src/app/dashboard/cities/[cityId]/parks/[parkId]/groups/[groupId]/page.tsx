import type { Metadata } from "next";
import { GroupDetailView } from "@/components/groups/group-detail-view";

export const metadata: Metadata = {
  title: "Group Details | Atfal Alburhan",
};

export default async function GroupDetailPage({
  params,
}: PageProps<"/dashboard/cities/[cityId]/parks/[parkId]/groups/[groupId]">) {
  const { groupId } = await params;
  return <GroupDetailView groupId={groupId} />;
}
