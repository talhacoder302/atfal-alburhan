import type { Metadata } from "next";
import { ParkDetailView } from "@/components/parks/park-detail-view";

export const metadata: Metadata = {
  title: "Park Details | Atfal Alburhan",
};

export default async function ParkDetailPage({
  params,
}: PageProps<"/dashboard/cities/[cityId]/parks/[parkId]">) {
  const { parkId } = await params;
  return <ParkDetailView parkId={parkId} />;
}
