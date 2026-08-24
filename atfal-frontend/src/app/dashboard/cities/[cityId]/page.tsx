import type { Metadata } from "next";
import { CityDetailView } from "@/components/cities/city-detail-view";

export const metadata: Metadata = {
  title: "City Details | Atfal Alburhan",
};

export default async function CityDetailPage({
  params,
}: PageProps<"/dashboard/cities/[cityId]">) {
  const { cityId } = await params;
  return <CityDetailView cityId={cityId} />;
}
