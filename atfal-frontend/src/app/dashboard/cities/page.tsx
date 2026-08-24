import type { Metadata } from "next";
import { CitiesView } from "@/components/cities/cities-view";

export const metadata: Metadata = {
  title: "Cities | Atfal Alburhan",
};

export default function CitiesPage() {
  return <CitiesView />;
}
